// backend/utils/llmAdvisor.js
// Generates AI advisory using OpenRouter API (supports Grok, Claude, etc)
// USING: guaranteed rules + RAG scientific context + location context

require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const axios = require('axios');

// Try Grok first, fall back to other models if needed
const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY || process.env.GROK_API_KEY;
const OPENROUTER_API_URL = 'https://openrouter.ai/api/v1/chat/completions';

// Verify API key is loaded
if (!OPENROUTER_API_KEY) {
  console.warn('⚠️  WARNING: OPENROUTER_API_KEY or GROK_API_KEY not set in .env file');
}

function buildRuleEngineBlock(fertilizerRecommendation) {
  const lines = Array.isArray(fertilizerRecommendation)
    ? fertilizerRecommendation.filter(Boolean)
    : [];

  if (lines.length === 0) {
    return '';
  }

  return [
    'Rule Engine Fertilizer Recommendation (Authoritative - Do Not Change):',
    ...lines.map((line, idx) => `${idx + 1}. ${line}`),
  ].join('\n');
}

function enforceRuleVerbatimInSuggestions(suggestions, fertilizerRecommendation) {
  const base = String(suggestions || '').trim();
  const ruleLines = Array.isArray(fertilizerRecommendation)
    ? fertilizerRecommendation.filter(Boolean)
    : [];

  if (ruleLines.length === 0) {
    return base;
  }

  const lowerBase = base.toLowerCase();
  const hasAllRules = ruleLines.every((line) => lowerBase.includes(String(line).toLowerCase()));

  if (hasAllRules) {
    return base;
  }

  const ruleBlock = buildRuleEngineBlock(ruleLines);
  if (!base) {
    return ruleBlock;
  }

  return `${ruleBlock}\n\n${base}`;
}

/**
 * Generates the AI advisory paragraphs using Grok API with retry logic
 * If Grok fails or times out, returns graceful fallback.
 */
async function generateAdvisoryParagraph({
  disease,
  confidence,
  riskLevel,
  weatherData,
  soilAnalysis,
  fertilizerRecommendation,
  ragChunks,
  locationName,
  structuredGrounding
}) {
  // Retry configuration
  const maxRetries = 2;
  const retryDelays = [1000, 3000]; // 1s, then 3s
  
  let lastError = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      // Normalize weather data format
      const normalizedWeather = {
        maxTemp: weatherData.maxTemp || weatherData.MaxT || 0,
        minTemp: weatherData.minTemp || weatherData.MinT || 0,
        humidity: weatherData.humidity || weatherData.RH || 0,
        rainfall: weatherData.rainfall || weatherData.RF || 0
      };

      // Format RAG Context
      const ragContext = ragChunks
        .map((c, i) => `[Source ${i + 1}: ${c.title}]\n${c.text}`)
        .join('\n\n');
      const ragSourceTitles = [...new Set((ragChunks || []).map((c) => c.title).filter(Boolean))];
      const hasRagContext = ragSourceTitles.length > 0;
      const groundingPayload = structuredGrounding || {
        disease,
        confidence,
        riskLevel,
        locationName: locationName || 'Unknown Location',
        weather: normalizedWeather,
        soilAnalysis,
        fertilizerRecommendation,
        ragEvidence: (ragChunks || []).map((chunk) => ({
          title: chunk.title || chunk.source || 'Unknown Source',
          source: chunk.source || 'Unknown',
          text: chunk.text,
        })),
      };
      const authoritativeRuleBlock = buildRuleEngineBlock(fertilizerRecommendation);

      const prompt = `
You are an expert agricultural advisory assistant for rice farmers.
You MUST write a response that consists of two distinct sections: "Improvement Suggestions" and "Location Historical Context".

=== FIELD DATA ===
Disease Detected: ${disease} (Confidence: ${confidence}%)
Risk Level: ${riskLevel}
Location: ${locationName || 'Unknown Location'}
Weather: ${normalizedWeather.maxTemp}°C / ${normalizedWeather.minTemp}°C, Humidity ${normalizedWeather.humidity}%, Rainfall ${normalizedWeather.rainfall}mm
Soil Condition: ${soilAnalysis.join(', ')}

=== STRUCTURED BACKEND GROUNDING (AUTHORITATIVE JSON) ===
${JSON.stringify(groundingPayload, null, 2)}

=== MANDATORY FERTILIZER RULE (ALREADY GIVEN TO FARMER) ===
${fertilizerRecommendation && fertilizerRecommendation.length > 0 ? fertilizerRecommendation.join(', ') : "None (Fertilizer rules apply only to Blast)"}

=== VERBATIM RULE BLOCK (MUST APPEAR IN improvementSuggestions WITHOUT ANY WORD CHANGE) ===
${authoritativeRuleBlock || 'No fertilizer rule block for this case.'}

=== SCIENTIFIC RAG CONTEXT (FROM 5 TARGETED QUERIES) ===
${ragContext || "No official research papers found in the database for this specific query."}

=== YOUR TASK ===
Please output a JSON object with exactly three keys: "improvementSuggestions", "locationHistoricalContext", and "sourceTracking".
Do NOT use markdown code blocks like \`\`\`json. Return RAW JSON only.

Hard constraints:
- Do not invent, remove, or modify fertilizer recommendations from backend grounding.
- Mention fertilizer names exactly as provided (Urea, SSP, MOP when present).
- Your role is explanation only; decision authority stays with backend rule engine.
- In improvementSuggestions, include the VERBATIM RULE BLOCK exactly as-is before any free-form explanation.
- Do not replace rule text with equivalents (for example, do not replace "MOP" with "potash").

1. "improvementSuggestions" (String, 150-200 words):
   - Explain how the weather and soil conditions are affecting the ${disease}.
   - IF the SCIENTIFIC RAG CONTEXT contains information, base your advice on it.
   - FERTILIZER FALLBACK RULE: First, check if the RAG context contains specific fertilizer advice. If it does, USE IT. If the RAG context does NOT mention fertilizer or is empty, YOU MUST use the "MANDATORY FERTILIZER RULE" provided above and integrate it naturally into your advice.
   - IF the SCIENTIFIC RAG CONTEXT is empty or lacks information about this disease, YOU MUST EXPLICITLY STATE: "The official research papers do not contain information about ${disease}. However, based on general AI knowledge (not official scientific data), here is some advice..." and then give general AI advice.

2. "locationHistoricalContext" (String, 80-120 words):
   - Based on your own knowledge, briefly explain the historical prevalence or official government advice for ${disease} specifically in ${locationName || 'this region'}.
   - If the location is unknown or too vague, give a general historical context for rice ${disease} outbreaks during similar weather conditions.

3. "sourceTracking" (Object):
   - Provide exact provenance metadata in this shape:
   {
     "overallBasis": "rag-only" | "ai-only" | "hybrid",
     "improvementSuggestions": {
       "basis": "rag-only" | "ai-only" | "hybrid",
       "citations": ["title1", "title2"],
       "label": "RAG-Based" | "AI-Generated" | "RAG + AI Hybrid"
     },
     "locationHistoricalContext": {
       "basis": "rag-only" | "ai-only" | "hybrid",
       "citations": ["title1", "title2"],
       "label": "RAG-Based" | "AI-Generated" | "RAG + AI Hybrid"
     }
   }
   - citations MUST reference titles from available sources when used.
   - If no reliable scientific support exists for a section, set basis to "ai-only" with empty citations.
   - Available source titles: ${hasRagContext ? ragSourceTitles.join(', ') : 'None'}

Example Output:
{
  "improvementSuggestions": "The official research papers do not contain information about Tungro. However, based on general AI knowledge, the high humidity creates an ideal environment... [more text]",
  "locationHistoricalContext": "In Andhra Pradesh, rice blast is historically prevalent during the Kharif season's heavy monsoons... [more text]",
  "sourceTracking": {
    "overallBasis": "hybrid",
    "improvementSuggestions": {
      "basis": "hybrid",
      "citations": ["9", "10"],
      "label": "RAG + AI Hybrid"
    },
    "locationHistoricalContext": {
      "basis": "ai-only",
      "citations": [],
      "label": "AI-Generated"
    }
  }
}
      `.trim();

      // Create timeout wrapper - 30 second timeout for Grok
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Grok API timeout (30s exceeded)')), 30000)
      );

      const requestBody = {
        model: 'openai/gpt-3.5-turbo', // Using GPT-3.5 (available on OpenRouter)
        messages: [
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.7,
        max_tokens: 1000
      };

      const grokPromise = axios.post(OPENROUTER_API_URL, requestBody, {
        headers: {
          'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': 'http://localhost:5000',
          'X-Title': 'Rice Blast Detection'
        },
        timeout: 35000
      });

      const result = await Promise.race([grokPromise, timeoutPromise]);
      let text = result.data.choices[0].message.content.trim();
      
      // Clean up if the LLM wrapped it in markdown code blocks
      if (text.startsWith('\`\`\`json')) text = text.replace(/^\`\`\`json\n/, '').replace(/\n\`\`\`$/, '');
      else if (text.startsWith('\`\`\`')) text = text.replace(/^\`\`\`\n/, '').replace(/\n\`\`\`$/, '');

      const parsedData = JSON.parse(text);

      // Build provenance deterministically instead of trusting model self-reporting.
      const suggestionsText = String(parsedData.improvementSuggestions || "").toLowerCase();
      const explicitNoPaperSignal =
        suggestionsText.includes("official research papers do not contain information") ||
        suggestionsText.includes("based on general ai knowledge");

      const suggestionsBasis =
        hasRagContext && !explicitNoPaperSignal ? "hybrid" : "ai-only";

      const sourceTracking = {
        overallBasis: suggestionsBasis,
        improvementSuggestions: {
          basis: suggestionsBasis,
          citations: suggestionsBasis === "hybrid" ? ragSourceTitles.slice(0, 5) : [],
          label: suggestionsBasis === "hybrid" ? "RAG + AI Hybrid" : "AI-Generated",
        },
        // Historical context prompt explicitly asks for model knowledge.
        locationHistoricalContext: {
          basis: "ai-only",
          citations: [],
          label: "AI-Generated",
        },
      };

      const finalImprovementSuggestions = enforceRuleVerbatimInSuggestions(
        parsedData.improvementSuggestions || "No suggestions available.",
        fertilizerRecommendation
      );

      return {
        improvementSuggestions: finalImprovementSuggestions,
        locationHistoricalContext: parsedData.locationHistoricalContext || "No historical context available.",
        sourceTracking,
      };
    } catch (err) {
      lastError = err;
      const errorMsg = err.message || '';
      
      // Log detailed error info for debugging
      if (err.response) {
        console.error(`❌ Grok API Error (attempt ${attempt + 1}/${maxRetries + 1}):`, {
          status: err.response.status,
          statusText: err.response.statusText,
          data: err.response.data
        });
      }

      // Check if it's a retriable error (503, 429, connection timeout)
      const isRetriable = 
        errorMsg.includes('503') || 
        errorMsg.includes('429') || 
        errorMsg.includes('ECONNRESET') ||
        errorMsg.includes('timeout');

      if (isRetriable && attempt < maxRetries) {
        const waitTime = retryDelays[attempt];
        console.warn(`⚠️  Grok request failed (attempt ${attempt + 1}/${maxRetries + 1}), retrying in ${waitTime}ms...`);
        await new Promise(resolve => setTimeout(resolve, waitTime));
        continue; // Try again
      }

      // Not retriable or out of retries - break and use fallback
      console.warn(`⚠️  Grok API warning (non-critical): ${errorMsg}`);
      break;
    }
  }

  // Return graceful fallback instead of failing entire prediction
  return {
    improvementSuggestions: "AI advisory generation is temporarily unavailable. Please rely on the fertilizer recommendations above.",
    locationHistoricalContext: "Historical context is currently unavailable.",
    sourceTracking: {
      overallBasis: "ai-only",
      improvementSuggestions: {
        basis: "ai-only",
        citations: [],
        label: "AI-Generated",
      },
      locationHistoricalContext: {
        basis: "ai-only",
        citations: [],
        label: "AI-Generated",
      },
    },
  };
}

module.exports = { generateAdvisoryParagraph };
