require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

let extractor = null;
let transformersLoaded = false;

/**
 * Safe import of transformers with experimental warning suppression
 */
async function loadTransformers() {
  const originalWarn = process.emitWarning;
  process.emitWarning = () => {}; // Temporarily suppress warnings
  
  try {
    const transformers = await import('@xenova/transformers');
    process.emitWarning = originalWarn;
    return transformers;
  } catch (err) {
    process.emitWarning = originalWarn;
    console.error('⚠️  Failed to load transformers:', err.message);
    return null;
  }
}

const RagChunk = require('../models/RagChunk');

// ─── Domain keyword lists for scoring ─────────────────────────────────────

const BLAST_TERMS = ['blast', 'leaf blast', 'rice blast', 'magnaporthe', 'pyricularia'];

const FERTILIZER_TERMS = [
  'fertilizer', 'fertiliser', 'nutrient', 'npk', 'nitrogen', 'phosphorus',
  'potassium', 'urea', 'ssp', 'single super phosphate', 'mop',
  'muriate of potash', 'split dose', 'top-dressing', 'top dressing',
  'basal dose', 'foliar', 'micronutrient', 'zinc', 'silicon',
];

const DISEASE_MGMT_TERMS = [
  'fungicide', 'spray', 'treatment', 'management', 'control', 'prevention',
  'resistant variety', 'biocontrol', 'integrated pest', 'ipm',
];

const WEATHER_TERMS = [
  'humidity', 'temperature', 'rainfall', 'weather', 'climate', 'moisture',
  'dew point', 'leaf wetness', 'monsoon',
];

function normalizeText(value) {
  return String(value || '').toLowerCase();
}

function includesAny(text, keywords) {
  const normalized = normalizeText(text);
  return keywords.some((k) => normalized.includes(k));
}

function isBlastDisease(disease) {
  const normalized = normalizeText(disease);
  return BLAST_TERMS.some((term) => normalized.includes(term));
}

// ─── BM25-style Keyword Scoring ───────────────────────────────────────────
// Adds keyword-based relevance scoring on top of vector similarity.
// This helps when the query uses specific technical terms that embeddings
// might not capture well.

function computeBM25Score(chunkText, queryTerms) {
  const normalized = normalizeText(chunkText);
  const words = normalized.split(/\s+/);
  const docLength = words.length;
  const avgDocLength = 100; // Approximate average
  const k1 = 1.2;
  const b = 0.75;

  let score = 0;
  for (const term of queryTerms) {
    const termLower = term.toLowerCase();
    // Term frequency in document
    const tf = words.filter(w => w.includes(termLower)).length;
    if (tf === 0) continue;

    // BM25 TF component (IDF is approximated since we don't have corpus stats)
    const tfNorm = (tf * (k1 + 1)) / (tf + k1 * (1 - b + b * (docLength / avgDocLength)));
    score += tfNorm;
  }

  return score;
}

// ─── Lexical Boost (domain-aware) ─────────────────────────────────────────

function domainLexicalBoost(chunk, queryContext) {
  const combined = `${chunk.title || ''} ${chunk.text || ''}`;
  const normalized = normalizeText(combined);

  let boost = 0;

  // Fertilizer term matches
  for (const term of FERTILIZER_TERMS) {
    if (normalized.includes(term)) boost += 0.008;
  }

  // Disease management term matches
  for (const term of DISEASE_MGMT_TERMS) {
    if (normalized.includes(term)) boost += 0.005;
  }

  // Weather term matches (if query context involves weather)
  if (queryContext === 'weather') {
    for (const term of WEATHER_TERMS) {
      if (normalized.includes(term)) boost += 0.01;
    }
  }

  // Cap lexical contribution to avoid overpowering embeddings.
  return Math.min(boost, 0.12);
}

// ─── Cosine Similarity ────────────────────────────────────────────────────
function cosineSimilarity(vecA, vecB) {
  let dot = 0, normA = 0, normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dot += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

// ─── Local Embeddings (Xenova / Hugging Face) ──────────────────────────────

async function getQueryEmbedding(text) {
  try {
    if (!extractor && !transformersLoaded) {
      const transformers = await loadTransformers();
      if (!transformers) {
        console.warn('⚠️  Embeddings unavailable, using fallback retrieval');
        return null;
      }
      extractor = await transformers.pipeline('feature-extraction', 'Xenova/bge-base-en-v1.5');
      transformersLoaded = true;
    }
    
    if (!extractor) return null;
    
    const output = await extractor(text, { pooling: 'mean', normalize: true });
    return Array.from(output.data);
  } catch (err) {
    console.warn(`⚠️  Embedding error for "${text.substring(0, 30)}...": ${err.message}`);
    return null;
  }
}

// ─── Source Diversity Re-Ranking ──────────────────────────────────────────
// Ensures results come from multiple papers, not just one dominant source.

function applySourceDiversity(rankedChunks, maxPerSource = 4) {
  const sourceCounts = {};
  const diverseResults = [];

  for (const chunk of rankedChunks) {
    const src = chunk.source || 'unknown';
    sourceCounts[src] = (sourceCounts[src] || 0) + 1;

    if (sourceCounts[src] <= maxPerSource) {
      diverseResults.push(chunk);
    }
  }

  return diverseResults;
}

// ─── Maximal Marginal Relevance (MMR) ─────────────────────────────────────
// Balances relevance and diversity in results.

function mmrRerank(candidates, queryEmbedding, lambda = 0.7, topK = 10) {
  if (!queryEmbedding || candidates.length === 0) return candidates.slice(0, topK);

  const selected = [];
  const remaining = [...candidates];

  // Always pick the highest-scored first
  selected.push(remaining.shift());

  while (selected.length < topK && remaining.length > 0) {
    let bestIdx = -1;
    let bestMMR = -Infinity;

    for (let i = 0; i < remaining.length; i++) {
      const candidate = remaining[i];

      // Relevance to query (already computed as score)
      const relevance = candidate.score || 0;

      // Maximum similarity to any already-selected chunk
      let maxSim = 0;
      if (candidate._embedding) {
        for (const sel of selected) {
          if (sel._embedding) {
            const sim = cosineSimilarity(candidate._embedding, sel._embedding);
            maxSim = Math.max(maxSim, sim);
          }
        }
      }

      // MMR score = λ * relevance - (1-λ) * max_similarity_to_selected
      const mmrScore = lambda * relevance - (1 - lambda) * maxSim;
      if (mmrScore > bestMMR) {
        bestMMR = mmrScore;
        bestIdx = i;
      }
    }

    if (bestIdx >= 0) {
      selected.push(remaining.splice(bestIdx, 1)[0]);
    } else {
      break;
    }
  }

  return selected;
}

// ─── Main Retrieve Function ───────────────────────────────────────────────
// Input:  { disease, npkStatus, riskLevel, humidity }
// Output: top chunks combined from targeted queries with hybrid scoring

async function retrieveChunks({ disease, npkStatus, riskLevel, humidity }) {
  try {
    const blastContext = isBlastDisease(disease);
    const safeNpk = npkStatus && typeof npkStatus === 'object'
      ? npkStatus
      : { N: 'unknown', P: 'unknown', K: 'unknown' };

    // Build targeted queries with weights and keyword context
    const queries = blastContext
      ? [
          {
            text: `Rice ${disease} fertilizer recommendation with Nitrogen ${safeNpk.N}, Phosphorus ${safeNpk.P}, Potassium ${safeNpk.K}.`,
            weight: 1.35,
            context: 'fertilizer',
            keywords: ['fertilizer', 'nitrogen', 'phosphorus', 'potassium', safeNpk.N, safeNpk.P, safeNpk.K],
          },
          {
            text: `Rice blast nitrogen management, urea split dose guidance, and top-dressing avoidance under disease pressure.`,
            weight: 1.4,
            context: 'fertilizer',
            keywords: ['nitrogen', 'urea', 'split', 'dose', 'top-dressing', 'blast'],
          },
          {
            text: `SSP and MOP recommendation for rice blast with phosphorus and potassium deficiency correction.`,
            weight: 1.35,
            context: 'fertilizer',
            keywords: ['ssp', 'mop', 'phosphorus', 'potassium', 'deficiency'],
          },
          {
            text: `Humidity ${humidity}%, disease risk level ${riskLevel}. Weather-based prevention for rice ${disease}.`,
            weight: 1.1,
            context: 'weather',
            keywords: ['humidity', 'temperature', 'weather', 'risk', 'prevention'],
          },
          {
            text: `Rice ${disease} integrated disease management practices, fungicide treatment, and biological control.`,
            weight: 1.0,
            context: 'management',
            keywords: ['management', 'fungicide', 'treatment', 'control', 'spray'],
          },
          {
            text: `Field irrigation, drainage, and water management for rice ${disease}.`,
            weight: 0.85,
            context: 'management',
            keywords: ['irrigation', 'drainage', 'water', 'field'],
          },
          {
            text: `Resistant variety seed selection and general prevention for rice ${disease}.`,
            weight: 0.8,
            context: 'management',
            keywords: ['resistant', 'variety', 'seed', 'prevention'],
          },
        ]
      : [
          {
            text: `Rice ${disease} disease management practices and treatment.`,
            weight: 1.0,
            context: 'management',
            keywords: ['management', 'treatment', disease.toLowerCase()],
          },
          {
            text: `Nitrogen ${safeNpk.N}, Phosphorus ${safeNpk.P}, Potassium ${safeNpk.K} fertilizer recommendation for rice ${disease}.`,
            weight: 1.0,
            context: 'fertilizer',
            keywords: ['fertilizer', 'nitrogen', 'phosphorus', 'potassium'],
          },
          {
            text: `Humidity ${humidity}%, disease risk level ${riskLevel}. Weather-based prevention for rice ${disease}.`,
            weight: 1.0,
            context: 'weather',
            keywords: ['humidity', 'weather', 'prevention'],
          },
          {
            text: `Field irrigation, drainage, and water management for rice ${disease}.`,
            weight: 0.9,
            context: 'management',
            keywords: ['irrigation', 'drainage', 'water'],
          },
          {
            text: `Resistant variety seed selection and general prevention for rice ${disease}.`,
            weight: 0.9,
            context: 'management',
            keywords: ['resistant', 'variety', 'prevention'],
          },
        ];

    // Fetch all chunks from MongoDB
    const allChunks = await RagChunk.find({}, { text: 1, embedding: 1, source: 1, title: 1, section: 1 }).lean();

    if (allChunks.length === 0) {
      console.warn('⚠️  RAG: No chunks in DB. Run: node rag/ingest.js first.');
      return [];
    }

    // Embed all queries in parallel locally (with timeout)
    const embeddingTimeout = new Promise((_, reject) => 
      setTimeout(() => reject(new Error('Embedding generation timeout')), 15000)
    );
    
    const embeddingPromises = queries.map((q) => getQueryEmbedding(q.text));
    
    let queryEmbeddings;
    try {
      queryEmbeddings = await Promise.race([
        Promise.all(embeddingPromises),
        embeddingTimeout
      ]);
    } catch (err) {
      console.warn('⚠️  RAG: Embedding failed, using keyword-only fallback:', err.message);
      // Fallback: BM25-only retrieval
      return bm25FallbackRetrieval(allChunks, queries, blastContext);
    }

    // Filter out null embeddings
    const validEmbeddings = queryEmbeddings.filter(e => e !== null);
    
    if (validEmbeddings.length === 0) {
      console.warn('⚠️  RAG: No valid embeddings, using keyword-only fallback');
      return bm25FallbackRetrieval(allChunks, queries, blastContext);
    }

    // To store deduplicated results
    const uniqueChunks = new Map();

    // For each valid query embedding, score all chunks with HYBRID scoring
    validEmbeddings.forEach((qEmbedding, idx) => {
      const queryMeta = queries[idx] || { text: '', weight: 1, context: 'general', keywords: [] };
      
      const scored = allChunks.map(chunk => {
        // Vector similarity score
        const vectorScore = chunk.embedding ? cosineSimilarity(qEmbedding, chunk.embedding) : 0;

        // BM25 keyword score
        const bm25Score = computeBM25Score(chunk.text || '', queryMeta.keywords || []);
        const normalizedBM25 = Math.min(bm25Score * 0.05, 0.15); // Scale and cap

        // Domain-aware lexical boost
        const lexicalBoost = domainLexicalBoost(chunk, queryMeta.context);

        // Combined hybrid score: 75% vector + 15% BM25 + 10% lexical
        const hybridScore = (vectorScore * 0.75) + (normalizedBM25 * 0.15) + (lexicalBoost * 0.10);
        const weightedScore = hybridScore * queryMeta.weight;

        return {
          id: chunk._id.toString(),
          text: chunk.text,
          source: chunk.source,
          title: chunk.title,
          section: chunk.section || 'General',
          score: weightedScore,
          vectorScore,
          bm25Score: normalizedBM25,
          lexicalBoost,
          _embedding: chunk.embedding, // Keep for MMR re-ranking
          retrieval_reason: queryMeta.text,
        };
      });

      // Sort descending by score
      scored.sort((a, b) => b.score - a.score);
      const topK = blastContext && queryMeta.weight >= 1.3 ? 5 : 3;
      const topResults = scored.slice(0, topK);

      // Add to unique map (keep highest score per chunk)
      topResults.forEach(chunk => {
        if (!uniqueChunks.has(chunk.id) || uniqueChunks.get(chunk.id).score < chunk.score) {
          uniqueChunks.set(chunk.id, chunk);
        }
      });
    });

    // Convert map to sorted array
    let combinedChunks = Array.from(uniqueChunks.values())
      .sort((a, b) => b.score - a.score);

    // Apply source diversity (max 4 chunks from same paper)
    combinedChunks = applySourceDiversity(combinedChunks, 4);

    // Apply MMR re-ranking for diversity within top results
    const avgQueryEmbedding = validEmbeddings[0]; // Use first query embedding for MMR
    combinedChunks = mmrRerank(combinedChunks, avgQueryEmbedding, 0.7, 10);

    // Clean up internal fields before returning
    const finalChunks = combinedChunks.map(chunk => ({
      id: chunk.id,
      text: chunk.text,
      source: chunk.source,
      title: chunk.title,
      section: chunk.section,
      score: chunk.score,
      retrieval_reason: chunk.retrieval_reason,
    }));

    console.log(`📚 RAG: Retrieved ${finalChunks.length} chunks via hybrid search (vector + BM25 + MMR).`);
    return finalChunks;

  } catch (err) {
    console.warn('⚠️  RAG retrieval warning (non-critical):', err.message);
    return [];  // Fail gracefully - return empty chunks but don't crash
  }
}

// ─── BM25-only Fallback ──────────────────────────────────────────────────
// Used when embedding model is unavailable

function bm25FallbackRetrieval(allChunks, queries, blastContext) {
  const uniqueChunks = new Map();

  for (const query of queries) {
    const keywords = query.keywords || query.text.split(/\s+/);
    
    const scored = allChunks.map(chunk => ({
      id: chunk._id.toString(),
      text: chunk.text,
      source: chunk.source,
      title: chunk.title,
      section: chunk.section || 'General',
      score: computeBM25Score(chunk.text || '', keywords) * query.weight,
      retrieval_reason: `${query.text} (keyword-only fallback)`,
    }));

    scored.sort((a, b) => b.score - a.score);
    const top = scored.slice(0, 3);

    top.forEach(chunk => {
      if (!uniqueChunks.has(chunk.id) || uniqueChunks.get(chunk.id).score < chunk.score) {
        uniqueChunks.set(chunk.id, chunk);
      }
    });
  }

  const results = Array.from(uniqueChunks.values())
    .sort((a, b) => b.score - a.score);
  
  return applySourceDiversity(results, 4).slice(0, 10);
}

module.exports = { retrieveChunks };
