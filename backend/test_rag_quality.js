// Test RAG retrieval quality with various queries
require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const mongoose = require('mongoose');
const { retrieveChunks } = require('./rag/ragService');

const TEST_QUERIES = [
  {
    name: 'Blast + High Risk + N Deficient',
    params: { disease: 'Rice Leaf Blast', npkStatus: { N: 'deficient', P: 'optimal', K: 'optimal' }, riskLevel: 'High Risk', humidity: 90 }
  },
  {
    name: 'Blast + Low Risk + All Optimal',
    params: { disease: 'Rice Leaf Blast', npkStatus: { N: 'optimal', P: 'optimal', K: 'optimal' }, riskLevel: 'Low Risk', humidity: 60 }
  },
  {
    name: 'Blast + Medium Risk + K Deficient',
    params: { disease: 'Rice Leaf Blast', npkStatus: { N: 'optimal', P: 'optimal', K: 'deficient' }, riskLevel: 'Medium Risk', humidity: 80 }
  },
  {
    name: 'Prevention / Healthy',
    params: { disease: 'Prevention of Rice Diseases', npkStatus: 'Unknown', riskLevel: 'Low Risk', humidity: 65 }
  },
  {
    name: 'Tungro (Non-blast disease)',
    params: { disease: 'Tungro', npkStatus: 'Unknown', riskLevel: 'Not Applicable', humidity: 75 }
  },
];

async function testRetrieval() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected to MongoDB\n');

  for (const test of TEST_QUERIES) {
    console.log('═'.repeat(70));
    console.log(`TEST: ${test.name}`);
    console.log('═'.repeat(70));

    const startTime = Date.now();
    const chunks = await retrieveChunks(test.params);
    const elapsed = Date.now() - startTime;

    console.log(`Retrieved ${chunks.length} chunks in ${elapsed}ms\n`);

    if (chunks.length === 0) {
      console.log('  ❌ NO CHUNKS RETRIEVED!\n');
      continue;
    }

    // Analyze retrieval quality
    const FERTILIZER_KEYWORDS = ['fertilizer', 'nitrogen', 'phosphorus', 'potassium', 'urea', 'npk', 'ssp', 'mop', 'nutrient', 'deficien'];
    const BLAST_KEYWORDS = ['blast', 'magnaporthe', 'pyricularia', 'fungal', 'fungicide', 'disease'];
    const WEATHER_KEYWORDS = ['humidity', 'temperature', 'rainfall', 'weather', 'climate', 'moisture'];

    let fertilizerRelevant = 0;
    let blastRelevant = 0;
    let weatherRelevant = 0;

    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      const textLower = (chunk.text || '').toLowerCase();
      const titleLower = (chunk.title || '').toLowerCase();
      const combined = textLower + ' ' + titleLower;

      const hasFertilizer = FERTILIZER_KEYWORDS.some(k => combined.includes(k));
      const hasBlast = BLAST_KEYWORDS.some(k => combined.includes(k));
      const hasWeather = WEATHER_KEYWORDS.some(k => combined.includes(k));

      if (hasFertilizer) fertilizerRelevant++;
      if (hasBlast) blastRelevant++;
      if (hasWeather) weatherRelevant++;

      const tags = [];
      if (hasFertilizer) tags.push('FERT');
      if (hasBlast) tags.push('BLAST');
      if (hasWeather) tags.push('WEATHER');

      console.log(`  [${i + 1}] Score: ${chunk.score ? chunk.score.toFixed(4) : 'N/A'} | Source: ${chunk.source} | Tags: [${tags.join(', ') || 'NONE'}]`);
      console.log(`      Text: "${chunk.text ? chunk.text.substring(0, 120) : 'EMPTY'}..."`);
      console.log(`      Reason: ${chunk.retrieval_reason ? chunk.retrieval_reason.substring(0, 80) : 'N/A'}`);
      console.log('');
    }

    console.log('  --- RELEVANCE SUMMARY ---');
    console.log(`  Fertilizer-related chunks: ${fertilizerRelevant}/${chunks.length}`);
    console.log(`  Blast-related chunks: ${blastRelevant}/${chunks.length}`);
    console.log(`  Weather-related chunks: ${weatherRelevant}/${chunks.length}`);
    
    // Score distribution
    const scores = chunks.map(c => c.score || 0);
    console.log(`  Score range: ${Math.min(...scores).toFixed(4)} - ${Math.max(...scores).toFixed(4)}`);
    console.log(`  Avg score: ${(scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(4)}`);
    console.log('');
  }

  await mongoose.disconnect();
}

testRetrieval().catch(e => { console.error('Error:', e.message); process.exit(1); });
