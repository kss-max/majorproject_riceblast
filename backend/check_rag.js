// Diagnostic script to check RAG database status
require('dotenv').config({ path: require('path').join(__dirname, '.env') });
const mongoose = require('mongoose');
const RagChunk = require('./models/RagChunk');

async function check() {
  await mongoose.connect(process.env.MONGODB_URI);
  
  const count = await RagChunk.countDocuments();
  const sources = await RagChunk.distinct('source');
  
  console.log('=== RAG DATABASE STATUS ===');
  console.log('Total chunks:', count);
  console.log('Unique sources:', sources.length);
  console.log('Source list:', JSON.stringify(sources, null, 2));
  
  if (count > 0) {
    // Check a sample chunk
    const sample = await RagChunk.findOne({}).lean();
    console.log('\n=== SAMPLE CHUNK ===');
    console.log('Source:', sample.source);
    console.log('Title:', sample.title);
    console.log('Text (first 300 chars):', sample.text ? sample.text.substring(0, 300) : 'EMPTY');
    console.log('Has embedding:', !!(sample.embedding && sample.embedding.length > 0));
    console.log('Embedding dimensions:', sample.embedding ? sample.embedding.length : 0);
    
    // Check for empty/bad chunks
    const emptyText = await RagChunk.countDocuments({ text: { $in: ['', null] } });
    const noEmbedding = await RagChunk.countDocuments({ $or: [{ embedding: { $exists: false } }, { embedding: { $size: 0 } }] });
    const shortChunks = await RagChunk.countDocuments({ $expr: { $lt: [{ $strLenCP: '$text' }, 50] } });
    
    console.log('\n=== DATA QUALITY ===');
    console.log('Empty text chunks:', emptyText);
    console.log('Missing embeddings:', noEmbedding);
    console.log('Very short chunks (<50 chars):', shortChunks);
    
    // Check chunk length distribution
    const allChunks = await RagChunk.find({}, { text: 1 }).lean();
    const lengths = allChunks.map(c => c.text ? c.text.length : 0);
    const avgLen = lengths.reduce((a, b) => a + b, 0) / lengths.length;
    const minLen = Math.min(...lengths);
    const maxLen = Math.max(...lengths);
    
    console.log('\n=== CHUNK LENGTH STATS ===');
    console.log('Average length:', Math.round(avgLen), 'chars');
    console.log('Min length:', minLen, 'chars');
    console.log('Max length:', maxLen, 'chars');
    
    // Per-source stats
    console.log('\n=== PER-SOURCE BREAKDOWN ===');
    for (const src of sources) {
      const srcCount = await RagChunk.countDocuments({ source: src });
      console.log(`  ${src}: ${srcCount} chunks`);
    }
  }
  
  await mongoose.disconnect();
}

check().catch(e => { console.error('Error:', e.message); process.exit(1); });
