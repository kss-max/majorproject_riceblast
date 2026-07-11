// backend/rag/evaluate.js
// RAG Evaluation Script — generates metrics for your research paper
// Usage: node rag/evaluate.js
//
// Measures:
// - Retrieval Precision@K (are retrieved chunks relevant?)
// - Source Diversity (how many different papers are used?)
// - Query-Specific Accuracy (does the retrieval adapt to different queries?)
// - Response Time

require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const mongoose = require('mongoose');
const { retrieveChunks } = require('./ragService');

// ─── Ground Truth Test Cases ──────────────────────────────────────────────
// Each test case has: query params, expected topics, and expected sources
const TEST_CASES = [
  {
    id: 1,
    name: 'Blast + High Risk + N Excess',
    params: {
      disease: 'Rice Leaf Blast',
      npkStatus: { N: 'excess', P: 'optimal', K: 'optimal' },
      riskLevel: 'High Risk',
      humidity: 92,
    },
    expectedTopics: ['blast', 'nitrogen', 'urea', 'fertilizer', 'management'],
    description: 'Should retrieve blast management + nitrogen reduction advice',
  },
  {
    id: 2,
    name: 'Blast + Medium Risk + K Deficient',
    params: {
      disease: 'Rice Leaf Blast',
      npkStatus: { N: 'optimal', P: 'optimal', K: 'deficient' },
      riskLevel: 'Medium Risk',
      humidity: 80,
    },
    expectedTopics: ['blast', 'potassium', 'mop', 'deficiency', 'fertilizer'],
    description: 'Should retrieve potassium correction advice for blast',
  },
  {
    id: 3,
    name: 'Blast + Low Risk + All Optimal',
    params: {
      disease: 'Rice Leaf Blast',
      npkStatus: { N: 'optimal', P: 'optimal', K: 'optimal' },
      riskLevel: 'Low Risk',
      humidity: 60,
    },
    expectedTopics: ['blast', 'prevention', 'management', 'nutrient'],
    description: 'Should retrieve general blast prevention and nutrient balance',
  },
  {
    id: 4,
    name: 'Blast + High Risk + P Deficient',
    params: {
      disease: 'Rice Leaf Blast',
      npkStatus: { N: 'optimal', P: 'deficient', K: 'optimal' },
      riskLevel: 'High Risk',
      humidity: 88,
    },
    expectedTopics: ['blast', 'phosphorus', 'ssp', 'deficiency'],
    description: 'Should retrieve phosphorus correction for blast conditions',
  },
  {
    id: 5,
    name: 'Healthy Prevention',
    params: {
      disease: 'Prevention of Rice Diseases',
      npkStatus: 'Unknown',
      riskLevel: 'Low Risk',
      humidity: 65,
    },
    expectedTopics: ['prevention', 'management', 'nutrient', 'variety'],
    description: 'Should retrieve general prevention and good practices',
  },
  {
    id: 6,
    name: 'Tungro Disease',
    params: {
      disease: 'Tungro',
      npkStatus: 'Unknown',
      riskLevel: 'Not Applicable',
      humidity: 75,
    },
    expectedTopics: ['tungro', 'virus', 'management'],
    description: 'Should retrieve tungro-specific management advice',
  },
  {
    id: 7,
    name: 'Brown Spot Disease',
    params: {
      disease: 'Brown Spot',
      npkStatus: { N: 'deficient', P: 'deficient', K: 'optimal' },
      riskLevel: 'Not Applicable',
      humidity: 70,
    },
    expectedTopics: ['brown spot', 'disease', 'management', 'nutrient'],
    description: 'Should retrieve brown spot management advice',
  },
  {
    id: 8,
    name: 'Blast + All Deficient',
    params: {
      disease: 'Rice Leaf Blast',
      npkStatus: { N: 'deficient', P: 'deficient', K: 'deficient' },
      riskLevel: 'High Risk',
      humidity: 95,
    },
    expectedTopics: ['blast', 'fertilizer', 'nitrogen', 'phosphorus', 'potassium', 'deficiency'],
    description: 'Should retrieve comprehensive fertilizer correction under blast',
  },
  {
    id: 9,
    name: 'Blast + Weather Focus',
    params: {
      disease: 'Rice Leaf Blast',
      npkStatus: { N: 'optimal', P: 'optimal', K: 'optimal' },
      riskLevel: 'High Risk',
      humidity: 95,
    },
    expectedTopics: ['blast', 'humidity', 'weather', 'temperature', 'risk'],
    description: 'High humidity should pull weather-related blast chunks',
  },
  {
    id: 10,
    name: 'Bacterial Leaf Blight',
    params: {
      disease: 'Bacterial Leaf Blight',
      npkStatus: 'Unknown',
      riskLevel: 'Not Applicable',
      humidity: 82,
    },
    expectedTopics: ['bacterial', 'blight', 'management', 'disease'],
    description: 'Should retrieve bacterial blight management info',
  },
];

// ─── Evaluation Metrics ───────────────────────────────────────────────────

function computeTopicPrecision(chunks, expectedTopics) {
  if (chunks.length === 0) return 0;
  
  let relevantCount = 0;
  for (const chunk of chunks) {
    const text = (chunk.text + ' ' + (chunk.title || '')).toLowerCase();
    const isRelevant = expectedTopics.some(topic => text.includes(topic.toLowerCase()));
    if (isRelevant) relevantCount++;
  }
  
  return relevantCount / chunks.length;
}

function computeSourceDiversity(chunks) {
  const sources = new Set(chunks.map(c => c.source));
  return sources.size;
}

function computeMRR(chunks, expectedTopics) {
  // Mean Reciprocal Rank: rank of first relevant chunk
  for (let i = 0; i < chunks.length; i++) {
    const text = (chunks[i].text + ' ' + (chunks[i].title || '')).toLowerCase();
    const isRelevant = expectedTopics.some(topic => text.includes(topic.toLowerCase()));
    if (isRelevant) return 1 / (i + 1);
  }
  return 0;
}

function computeNDCG(chunks, expectedTopics, k = 5) {
  // Normalized Discounted Cumulative Gain at K
  let dcg = 0;
  let idealDCG = 0;
  
  const relevanceScores = chunks.slice(0, k).map(chunk => {
    const text = (chunk.text + ' ' + (chunk.title || '')).toLowerCase();
    let score = 0;
    for (const topic of expectedTopics) {
      if (text.includes(topic.toLowerCase())) score++;
    }
    return score;
  });
  
  // DCG
  for (let i = 0; i < relevanceScores.length; i++) {
    dcg += relevanceScores[i] / Math.log2(i + 2);
  }
  
  // Ideal DCG (best possible ordering)
  const idealScores = [...relevanceScores].sort((a, b) => b - a);
  for (let i = 0; i < idealScores.length; i++) {
    idealDCG += idealScores[i] / Math.log2(i + 2);
  }
  
  return idealDCG === 0 ? 0 : dcg / idealDCG;
}

// ─── Main Evaluation ──────────────────────────────────────────────────────

async function evaluate() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('✅ Connected to MongoDB\n');

  console.log('╔════════════════════════════════════════════════════════════════╗');
  console.log('║          RAG EVALUATION REPORT (For Research Paper)          ║');
  console.log('╚════════════════════════════════════════════════════════════════╝\n');

  const results = [];

  for (const testCase of TEST_CASES) {
    console.log(`─── Test ${testCase.id}: ${testCase.name} ───`);
    console.log(`    ${testCase.description}`);

    const startTime = Date.now();
    const chunks = await retrieveChunks(testCase.params);
    const elapsed = Date.now() - startTime;

    const precision = computeTopicPrecision(chunks, testCase.expectedTopics);
    const diversity = computeSourceDiversity(chunks);
    const mrr = computeMRR(chunks, testCase.expectedTopics);
    const ndcg5 = computeNDCG(chunks, testCase.expectedTopics, 5);

    const result = {
      id: testCase.id,
      name: testCase.name,
      chunksRetrieved: chunks.length,
      precisionAtK: precision,
      sourceDiversity: diversity,
      mrr,
      ndcg5,
      responseTimeMs: elapsed,
      scoreRange: chunks.length > 0
        ? `${Math.min(...chunks.map(c => c.score || 0)).toFixed(4)} - ${Math.max(...chunks.map(c => c.score || 0)).toFixed(4)}`
        : 'N/A',
    };

    results.push(result);

    console.log(`    Chunks Retrieved : ${result.chunksRetrieved}`);
    console.log(`    Precision@K      : ${(result.precisionAtK * 100).toFixed(1)}%`);
    console.log(`    Source Diversity  : ${result.sourceDiversity} papers`);
    console.log(`    MRR              : ${result.mrr.toFixed(4)}`);
    console.log(`    NDCG@5           : ${result.ndcg5.toFixed(4)}`);
    console.log(`    Response Time    : ${result.responseTimeMs}ms`);
    console.log(`    Score Range      : ${result.scoreRange}`);
    console.log('');
  }

  // ─── Aggregate Metrics ────────────────────────────────────────────────
  console.log('╔════════════════════════════════════════════════════════════════╗');
  console.log('║                  AGGREGATE METRICS SUMMARY                   ║');
  console.log('╚════════════════════════════════════════════════════════════════╝\n');

  const avgPrecision = results.reduce((s, r) => s + r.precisionAtK, 0) / results.length;
  const avgDiversity = results.reduce((s, r) => s + r.sourceDiversity, 0) / results.length;
  const avgMRR = results.reduce((s, r) => s + r.mrr, 0) / results.length;
  const avgNDCG = results.reduce((s, r) => s + r.ndcg5, 0) / results.length;
  const avgTime = results.reduce((s, r) => s + r.responseTimeMs, 0) / results.length;

  console.log(`  Average Precision@K      : ${(avgPrecision * 100).toFixed(1)}%`);
  console.log(`  Average Source Diversity  : ${avgDiversity.toFixed(1)} papers/query`);
  console.log(`  Average MRR              : ${avgMRR.toFixed(4)}`);
  console.log(`  Average NDCG@5           : ${avgNDCG.toFixed(4)}`);
  console.log(`  Average Response Time    : ${avgTime.toFixed(0)}ms`);
  console.log(`  Total Test Cases         : ${results.length}`);
  console.log(`  Total Chunks in DB       : ${await require('../models/RagChunk').countDocuments()}`);
  console.log('');

  // ─── Table for Paper ──────────────────────────────────────────────────
  console.log('╔════════════════════════════════════════════════════════════════╗');
  console.log('║           TABLE FOR PAPER (Copy-Paste Ready)                 ║');
  console.log('╚════════════════════════════════════════════════════════════════╝\n');

  console.log('| Test Case | Precision@K | MRR | NDCG@5 | Sources | Time(ms) |');
  console.log('|-----------|-------------|-----|--------|---------|----------|');
  for (const r of results) {
    console.log(`| ${r.name.padEnd(30).substring(0, 30)} | ${(r.precisionAtK * 100).toFixed(1).padStart(9)}% | ${r.mrr.toFixed(2).padStart(4)} | ${r.ndcg5.toFixed(2).padStart(6)} | ${String(r.sourceDiversity).padStart(7)} | ${String(r.responseTimeMs).padStart(8)} |`);
  }
  console.log(`| **Average** | ${(avgPrecision * 100).toFixed(1).padStart(9)}% | ${avgMRR.toFixed(2).padStart(4)} | ${avgNDCG.toFixed(2).padStart(6)} | ${avgDiversity.toFixed(1).padStart(7)} | ${avgTime.toFixed(0).padStart(8)} |`);
  console.log('');

  await mongoose.disconnect();
}

evaluate().catch(e => { console.error('Error:', e.message); process.exit(1); });
