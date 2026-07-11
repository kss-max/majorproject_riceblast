// backend/controllers/chatController.js
// RAG-powered agricultural chatbot with prediction context awareness

require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const axios = require('axios');
const RagChunk = require('../models/RagChunk');

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY || process.env.GROK_API_KEY;
const OPENROUTER_API_URL = 'https://openrouter.ai/api/v1/chat/completions';

let extractor = null;

// ─── Safe Transformers Import ─────────────────────────────────────────────
async function loadExtractor() {
  if (extractor) return extractor;
  try {
    const originalWarn = process.emitWarning;
    process.emitWarning = () => {};
    const transformers = await import('@xenova/transformers');
    process.emitWarning = originalWarn;
    extractor = await transformers.pipeline('feature-extraction', 'Xenova/bge-base-en-v1.5');
    return extractor;
  } catch (err) {
    console.error('⚠️  Failed to load transformers:', err.message);
    return null;
  }
}

async function getQueryEmbedding(text) {
  const ext = await loadExtractor();
  if (!ext) return null;
  const output = await ext(text, { pooling: 'mean', normalize: true });
  return Array.from(output.data);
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

// ─── BM25 Keyword Scoring ─────────────────────────────────────────────────
function computeBM25Score(text, queryTerms) {
  const normalized = text.toLowerCase();
  const words = normalized.split(/\s+/);
  const k1 = 1.2, b = 0.75, avgDocLength = 100;
  let score = 0;

  for (const term of queryTerms) {
    const tf = words.filter(w => w.includes(term.toLowerCase())).length;
    if (tf === 0) continue;
    score += (tf * (k1 + 1)) / (tf + k1 * (1 - b + b * (words.length / avgDocLength)));
  }
  return score;
}

// ─── LLM via OpenRouter ───────────────────────────────────────────────────

// ─── Route Handler ────────────────────────────────────────────────────────
async function askQuestion(req, res) {
  try {
    const { question, predictionContext } = req.body;
    if (!question) {
      return res.status(400).json({ status: 'error', message: 'Question is required' });
    }

    // 1. Build enriched query using prediction context if available
    let enrichedQuery = question;
    if (predictionContext) {
      const ctx = predictionContext;
      const contextParts = [];
      if (ctx.disease) contextParts.push(`Disease: ${ctx.disease}`);
      if (ctx.risk) contextParts.push(`Risk: ${ctx.risk}`);
      if (ctx.npk) contextParts.push(`NPK: N=${ctx.npk.N}, P=${ctx.npk.P}, K=${ctx.npk.K}`);
      if (contextParts.length > 0) {
        enrichedQuery = `[Context: ${contextParts.join(', ')}] ${question}`;
      }
    }

    // 2. Embed the question LOCALLY
    const queryEmbedding = await getQueryEmbedding(enrichedQuery);

    // 3. Fetch chunks and find top matches using hybrid scoring
    const allChunks = await RagChunk.find({}, { text: 1, embedding: 1, source: 1, title: 1, section: 1 }).lean();
    if (allChunks.length === 0) {
      return res.status(500).json({ status: 'error', message: 'No documents in database. Run ingest script first.' });
    }

    // Extract keywords from question for BM25
    const queryKeywords = question.toLowerCase()
      .replace(/[^\w\s]/g, '')
      .split(/\s+/)
      .filter(w => w.length > 2);

    const scored = allChunks.map(chunk => {
      // Vector similarity
      const vectorScore = (queryEmbedding && chunk.embedding)
        ? cosineSimilarity(queryEmbedding, chunk.embedding)
        : 0;

      // BM25 keyword match
      const bm25Raw = computeBM25Score(chunk.text || '', queryKeywords);
      const bm25Normalized = Math.min(bm25Raw * 0.05, 0.15);

      // Hybrid: 80% vector + 20% BM25
      const hybridScore = queryEmbedding
        ? (vectorScore * 0.8) + (bm25Normalized * 0.2)
        : bm25Raw; // Pure BM25 if no embeddings

      return {
        text: chunk.text,
        source: chunk.source,
        title: chunk.title,
        section: chunk.section || 'General',
        score: hybridScore,
      };
    });

    scored.sort((a, b) => b.score - a.score);

    // Source diversity: max 3 from same paper
    const sourceCounts = {};
    const diverseChunks = [];
    for (const chunk of scored) {
      const src = chunk.source || 'unknown';
      sourceCounts[src] = (sourceCounts[src] || 0) + 1;
      if (sourceCounts[src] <= 3) {
        diverseChunks.push(chunk);
      }
      if (diverseChunks.length >= 7) break;
    }

    // 4. Construct prompt for Gemini
    const context = diverseChunks
      .map((c, i) => `[Source ${i + 1}: ${c.title}${c.section !== 'General' ? ` — ${c.section}` : ''}]\n${c.text}`)
      .join('\n\n');

    let systemInstruction = `You are an AI agricultural assistant specializing in rice diseases, pest management, and fertilizer recommendations.

RULES:
1. Answer ONLY based on the context retrieved from research papers below.
2. If the answer is not in the context, say: "I cannot find this information in the provided research papers."
3. Do NOT use outside knowledge. Only cite from the given context.
4. Cite your sources using [Source N] format where appropriate.
5. Keep your answer clear, practical, and farmer-friendly.
6. Use bullet points for recommendations.`;

    if (predictionContext) {
      systemInstruction += `\n\nThe farmer just received a prediction result:
- Disease Detected: ${predictionContext.disease || 'Unknown'}
- Risk Level: ${predictionContext.risk || 'Unknown'}
- NPK Status: ${predictionContext.npk ? `N=${predictionContext.npk.N}, P=${predictionContext.npk.P}, K=${predictionContext.npk.K}` : 'Unknown'}
Consider this context when answering their follow-up question.`;
    }

    const prompt = `${systemInstruction}

Context from Research Papers:
${context}

Farmer's Question: ${question}`;

    // 5. Generate answer via OpenRouter
    const llmResponse = await axios.post(OPENROUTER_API_URL, {
      model: 'openai/gpt-3.5-turbo',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.5,
      max_tokens: 800,
    }, {
      headers: {
        'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'http://localhost:5000',
        'X-Title': 'Rice Blast RAG Chatbot',
      },
      timeout: 30000,
    });

    const answer = llmResponse.data.choices[0].message.content.trim();

    // Extract unique sources
    const uniqueSources = [...new Set(diverseChunks.map(c => c.source))];
    const sourceTitles = [...new Set(diverseChunks.map(c => c.title))];

    return res.status(200).json({
      status: 'success',
      answer,
      sources: uniqueSources,
      sourceTitles,
      chunks_used: diverseChunks.length,
      retrieval_scores: diverseChunks.map(c => ({
        source: c.source,
        section: c.section,
        score: parseFloat(c.score.toFixed(4)),
      })),
    });

  } catch (err) {
    console.error('❌ Chat API Error:', err.message);
    return res.status(500).json({ status: 'error', message: err.message });
  }
}

module.exports = { askQuestion };
