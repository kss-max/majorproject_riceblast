// backend/rag/ingest.js
// Run this ONE TIME to read all PDFs and store chunks + embeddings in MongoDB
// Usage: node rag/ingest.js
// Flags: --noClear  --skipExistingSources  --startIndex=N

require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const pdfParse = require('pdf-parse');
const { pipeline } = require('@xenova/transformers');
const { spawnSync } = require('child_process');
const RagChunk = require('../models/RagChunk');

function parseArgs(argv) {
  const args = {
    startIndex: 1,
    noClear: false,
    skipExistingSources: false,
    singleFile: null,
  };

  for (const token of argv) {
    if (token.startsWith('--startIndex=')) {
      const value = Number(token.split('=')[1]);
      if (!Number.isNaN(value) && value >= 1) {
        args.startIndex = Math.floor(value);
      }
    } else if (token.startsWith('--single-file=')) {
      args.singleFile = token.split('=')[1].replace(/^["']|["']$/g, '');
    } else if (token === '--noClear') {
      args.noClear = true;
    } else if (token === '--skipExistingSources') {
      args.skipExistingSources = true;
    }
  }

  return args;
}

// ─── Config ────────────────────────────────────────────────────────────────
const PAPERS_DIR = process.env.RESEARCH_PAPERS_PATH || 'C:\\MAJORPROJECT\\RESEARCH_PAPERS';
const CHUNK_SIZE = 600;       // tokens-approx per chunk (increased from 500 for more context)
const CHUNK_OVERLAP = 100;    // characters overlap (increased from 60 for better continuity)
const BATCH_SIZE = 5;         // process 5 chunks at a time

// ─── Local Embeddings (Xenova / Hugging Face) ──────────────────────────────
let extractor = null;

async function getEmbedding(text) {
  if (!extractor) {
    console.log("📥 Loading local AI model (Xenova/bge-base-en-v1.5)... This might take a minute the first time.");
    extractor = await pipeline('feature-extraction', 'Xenova/bge-base-en-v1.5');
  }
  const output = await extractor(text, { pooling: 'mean', normalize: true });
  return Array.from(output.data);
}

// ─── Junk Detection ───────────────────────────────────────────────────────
// Filters out non-informative chunks (headers, references, metadata)
const JUNK_PATTERNS = [
  /^(ISSN|e-ISSN|DOI|ISBN|Available Online|Received:|Accepted:|Published)/i,
  /^\s*(vol\.|volume)\s*\d+/i,
  /^[A-Z\s,\.]+\d{4}\s*$/,  // Author list + year only
  /©\s*\d{4}/,              // Copyright lines
  /^(Abstract|Keywords|Acknowledgment|ACKNOWLEDGMENT)/i,
];

const JUNK_CONTENT_PATTERNS = [
  /^\s*\d+\s*$/,             // Page numbers only
  /^[\s\n\r]*$/,             // Whitespace only
];

/**
 * Returns true if a chunk is likely junk metadata (not useful for retrieval).
 */
function isJunkChunk(text) {
  const trimmed = text.trim();

  // Too short to be useful
  if (trimmed.length < 80) return true;

  // Too long to be a junk metadata line (prevents ReDoS/catastrophic backtracking on large texts)
  if (trimmed.length > 1000) return false;

  // Mostly numbers / special characters (tables of numbers, page numbers)
  const alphaRatio = (trimmed.match(/[a-zA-Z]/g) || []).length / trimmed.length;
  if (alphaRatio < 0.4) return true;

  // Starts with a known junk pattern
  for (const pattern of JUNK_PATTERNS) {
    if (pattern.test(trimmed)) return true;
  }

  // Entirely junk content
  for (const pattern of JUNK_CONTENT_PATTERNS) {
    if (pattern.test(trimmed)) return true;
  }

  return false;
}

// ─── Section Detection ────────────────────────────────────────────────────
// Detects section headers to enable semantic chunking

const SECTION_HEADERS = /^(?:(?:\d+\.?\s*)?(?:ABSTRACT|INTRODUCTION|BACKGROUND|LITERATURE\s*REVIEW|RELATED\s*WORK|MATERIALS?\s*AND\s*METHODS?|METHODOLOGY|METHODS?|RESULTS?\s*AND\s*DISCUSSION|RESULTS?|DISCUSSION|CONCLUSION|CONCLUSIONS?|RECOMMENDATIONS?|FUTURE\s*WORK|ACKNOWLEDGMENT|REFERENCES))\s*$/im;

function detectSection(line) {
  const trimmed = line.trim();
  if (SECTION_HEADERS.test(trimmed)) {
    return trimmed.replace(/^\d+\.?\s*/, '').trim();
  }
  return null;
}

// ─── Semantic Text Chunker ────────────────────────────────────────────────
// Splits at paragraph/section boundaries rather than arbitrary character counts
function splitIntoSemanticChunks(text, chunkSize = CHUNK_SIZE, overlap = CHUNK_OVERLAP) {
  const chunks = [];
  
  // Split into paragraphs first
  const paragraphs = text.split(/\n\s*\n/).filter(p => p.trim().length > 0);
  
  let currentChunk = '';
  let currentSection = 'General';
  
  for (const para of paragraphs) {
    // If a single paragraph is too large (e.g. no double newlines in a section),
    // split it using fixed chunking to avoid giant chunks.
    if (para.length > chunkSize * 2) {
      if (currentChunk.trim().length > 80) {
        chunks.push({ text: currentChunk.trim(), section: currentSection });
        currentChunk = '';
      }
      const subChunks = splitIntoFixedChunks(para, chunkSize, overlap);
      for (const sc of subChunks) {
        chunks.push({ text: sc.text, section: currentSection });
      }
      continue;
    }

    // Check if paragraph is a section header
    const section = detectSection(para.trim());
    if (section) {
      // Save current chunk before starting new section
      if (currentChunk.trim().length > 80) {
        chunks.push({ text: currentChunk.trim(), section: currentSection });
      }
      currentSection = section;
      currentChunk = '';
      continue;
    }
    
    // Skip references section entirely
    if (currentSection.toUpperCase() === 'REFERENCES') continue;
    
    // If adding this paragraph would exceed chunk size, save current and start new
    if (currentChunk.length + para.length > chunkSize && currentChunk.length > 0) {
      if (currentChunk.trim().length > 80) {
        chunks.push({ text: currentChunk.trim(), section: currentSection });
      }
      // Keep overlap from end of previous chunk
      const overlapText = currentChunk.slice(-overlap);
      currentChunk = overlapText + '\n\n' + para;
    } else {
      currentChunk += (currentChunk ? '\n\n' : '') + para;
    }
  }
  
  // Don't forget the last chunk
  if (currentChunk.trim().length > 80) {
    chunks.push({ text: currentChunk.trim(), section: currentSection });
  }
  
  // If semantic chunking produced too few chunks (e.g., PDF has no paragraph breaks),
  // fall back to character-based chunking
  if (chunks.length < 3 && text.length > chunkSize * 2) {
    return splitIntoFixedChunks(text, chunkSize, overlap);
  }
  
  return chunks;
}

// Fallback: Fixed-size character chunking (original method, improved)
function splitIntoFixedChunks(text, chunkSize = CHUNK_SIZE, overlap = CHUNK_OVERLAP) {
  const chunks = [];
  let start = 0;
  while (start < text.length) {
    let end = Math.min(start + chunkSize, text.length);
    
    // Try to break at a sentence boundary
    if (end < text.length) {
      const lastPeriod = text.lastIndexOf('.', end);
      const lastNewline = text.lastIndexOf('\n', end);
      const breakPoint = Math.max(lastPeriod, lastNewline);
      if (breakPoint > start + chunkSize * 0.5) {
        end = breakPoint + 1;
      }
    }
    
    const chunk = text.slice(start, end).trim();
    if (chunk.length > 80) {
      chunks.push({ text: chunk, section: 'General' });
    }
    
    if (end >= text.length) {
      break;
    }
    
    const nextStart = end - overlap;
    if (nextStart <= start) {
      break; // Safety guard to guarantee forward progress
    }
    start = nextStart;
  }
  return chunks;
}

// ─── Text Cleaner (Enhanced) ──────────────────────────────────────────────
function cleanText(rawText) {
  let text = rawText;

  // Remove "References" section at the end (usually last 20% of paper)
  const refIdx = text.toLowerCase().lastIndexOf('\nreferences\n');
  if (refIdx > text.length * 0.5) {
    text = text.substring(0, refIdx);
  }

  // Also try "REFERENCES" and "Bibliography"
  const refIdx2 = text.toUpperCase().lastIndexOf('\nREFERENCES');
  if (refIdx2 > text.length * 0.5 && refIdx2 > refIdx) {
    text = text.substring(0, refIdx2);
  }

  // Remove page headers/footers (common patterns)
  text = text
    .replace(/\n\s*\d+\s*\n/g, '\n')             // Standalone page numbers
    .replace(/\n.*(?:Vol\.|Volume)\s*\d+.*\n/gi, '\n') // Volume headers
    .replace(/\n{3,}/g, '\n\n')                   // Max 2 newlines
    .replace(/[ \t]{2,}/g, ' ')                   // Collapse spaces
    .replace(/-\n(\w)/g, '$1')                    // Fix hyphenated line breaks
    .replace(/\f/g, '\n\n')                       // Form feeds to paragraph breaks
    .trim();

  return text;
}

// ─── Worker Function ──────────────────────────────────────────────────────
async function runWorker(file) {
  const filePath = path.join(PAPERS_DIR, file);
  const title = file.replace('.pdf', '');

  try {
    // Extract text from PDF
    const buffer = fs.readFileSync(filePath);
    const pdfData = await pdfParse(buffer);
    const cleanedText = cleanText(pdfData.text);

    if (cleanedText.length < 100) {
      console.log(`  ⚠️  Skipping ${file} — looks like scanned/image PDF\n`);
      return;
    }

    // Split into semantic chunks
    let rawChunks = splitIntoSemanticChunks(cleanedText);
    
    // Filter out junk chunks
    let validChunks = rawChunks.filter(c => !isJunkChunk(c.text));
    const junkCount = rawChunks.length - validChunks.length;

    // Cap chunks per PDF to prevent OOM on large papers
    const MAX_CHUNKS_PER_PDF = 120;
    if (validChunks.length > MAX_CHUNKS_PER_PDF) {
      console.log(`  ⚠️  Large PDF: capping from ${validChunks.length} to ${MAX_CHUNKS_PER_PDF} chunks`);
      validChunks = validChunks.slice(0, MAX_CHUNKS_PER_PDF);
    }
    
    console.log(`  📝 ${rawChunks.length} raw chunks → ${validChunks.length} valid (${junkCount} junk filtered)`);

    // Free raw chunks memory
    rawChunks = null;

    // Embed + save in small batches (3 at a time to save memory)
    const SMALL_BATCH = 3;
    for (let i = 0; i < validChunks.length; i += SMALL_BATCH) {
      const batch = validChunks.slice(i, i + SMALL_BATCH);
      const docs = [];

      for (let j = 0; j < batch.length; j++) {
        try {
          const embedding = await getEmbedding(batch[j].text);
          docs.push({
            text: batch[j].text,
            embedding,
            source: file,
            title,
            section: batch[j].section || 'General',
            chunkIndex: i + j,
          });
        } catch (embErr) {
          console.log(`  ⚠️  Embedding failed for chunk ${i + j}: ${embErr.message}`);
        }
      }

      if (docs.length > 0) {
        await RagChunk.insertMany(docs);
      }

      process.stdout.write(`  💾 Stored chunks ${i + 1}–${Math.min(i + SMALL_BATCH, validChunks.length)} / ${validChunks.length}\r`);
    }

    // Free chunk memory after each PDF
    validChunks = null;

    console.log(`\n  ✅ Done: ${file}\n`);

    // Trigger garbage collection if available (run with --expose-gc)
    if (global.gc) {
      global.gc();
    }

  } catch (err) {
    console.error(`  ❌ Error processing ${file}: ${err.message}\n`);
    throw err;
  }
}

// ─── Main Ingest Function (Memory-Efficient Coordinator) ─────────────────
async function ingest() {
  const cli = parseArgs(process.argv.slice(2));

  // Connect to MongoDB
  await mongoose.connect(process.env.MONGODB_URI);

  // If in worker mode, process the single file and exit
  if (cli.singleFile) {
    await runWorker(cli.singleFile);
    await mongoose.disconnect();
    return;
  }

  // Coordinator Mode
  console.log('\n🌾 RAG INGEST COORDINATOR (MULTIPROCESS v3) STARTING...\n');

  // Clear existing chunks (fresh ingest) unless incremental mode is requested.
  if (!cli.noClear) {
    const deleted = await RagChunk.deleteMany({});
    console.log(`🗑️  Cleared ${deleted.deletedCount} old chunks\n`);
  } else {
    console.log('⏭️  Running without clearing existing chunks (--noClear)\n');
  }

  // Read all PDFs from the research papers folder
  const files = fs.readdirSync(PAPERS_DIR).filter(f => f.endsWith('.pdf'));
  files.sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));

  const selectedFiles = files.slice(Math.max(0, cli.startIndex - 1));
  const existingSources = cli.skipExistingSources
    ? new Set((await RagChunk.distinct('source')).map((s) => String(s || '').trim()))
    : new Set();

  console.log(`📄 Found ${files.length} PDFs in ${PAPERS_DIR}`);
  console.log(`🎯 Start index: ${cli.startIndex} (processing ${selectedFiles.length} files from this position)`);
  if (cli.skipExistingSources) {
    console.log(`🧠 Skip existing sources enabled. Existing sources tracked: ${existingSources.size}`);
  }
  console.log('');

  // Disconnect from database in coordinator so worker children have full connection pool access
  await mongoose.disconnect();

  let processedCount = 0;
  let skippedExistingCount = 0;

  for (let fileIdx = 0; fileIdx < selectedFiles.length; fileIdx++) {
    const file = selectedFiles[fileIdx];

    if (cli.skipExistingSources && existingSources.has(file)) {
      skippedExistingCount += 1;
      console.log(`[${fileIdx + 1}/${selectedFiles.length}] ⏭️  Skipping already ingested source: ${file}`);
      continue;
    }

    console.log(`[${fileIdx + 1}/${selectedFiles.length}] Processing in worker process: ${file}`);

    // Spawn a child process to run ingest.js with worker flags
    const child = spawnSync(
      process.execPath,
      [
        __filename,
        `--single-file=${file}`,
        '--noClear' // worker must never clear database
      ],
      {
        stdio: 'inherit',
        env: process.env
      }
    );

    if (child.status === 0) {
      processedCount += 1;
    } else {
      console.error(`❌ Worker exited with status code ${child.status} for file: ${file}\n`);
    }
  }

  console.log('═'.repeat(50));
  console.log(`✅ INGEST COMPLETE (v3 - Multi-Process Coordinator)`);
  console.log(`   Papers detected  : ${files.length}`);
  console.log(`   Papers selected  : ${selectedFiles.length}`);
  console.log(`   Papers processed : ${processedCount}`);
  console.log(`   Skipped existing : ${skippedExistingCount}`);
  console.log('═'.repeat(50));
}

ingest().catch(err => {
  console.error('❌ Fatal error:', err);
  process.exit(1);
});
