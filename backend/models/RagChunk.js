// backend/models/RagChunk.js
// MongoDB schema to store research paper chunks + embeddings for RAG

const mongoose = require('mongoose');

const ragChunkSchema = new mongoose.Schema({
  text: {
    type: String,
    required: true,
  },
  embedding: {
    type: [Number],  // BGE-base embedding vector (768 floats)
    required: true,
  },
  source: {
    type: String,    // filename e.g. "research1.pdf"
    required: true,
  },
  title: {
    type: String,    // e.g. "research1"
    default: '',
  },
  section: {
    type: String,    // e.g. "INTRODUCTION", "RESULTS", "CONCLUSION"
    default: 'General',
  },
  chunkIndex: {
    type: Number,    // position within the paper
    default: 0,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  }
});

// Index on source for fast lookups
ragChunkSchema.index({ source: 1 });

module.exports = mongoose.model('RagChunk', ragChunkSchema);
