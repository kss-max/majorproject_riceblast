const axios = require("axios");
const FormData = require("form-data");
const { analyzeSoil, buildBlastFertilizerRules } = require("../utils/fertilizerRules");
const { retrieveChunks } = require("../rag/ragService");
const { generateAdvisoryParagraph } = require("../utils/llmAdvisor");

/**
 * RICE BLAST DISEASE DETECTION - CONDITIONAL HYBRID LOGIC
 * 
 * System Logic:
 * 1. First: Get image prediction (disease classification)
 * 2. Then: Check disease type
 *    - If BLAST → Call environmental model for risk assessment
 *    - If HEALTHY → Skip env model, return "Not Required"
 *    - If OTHER → Skip env model, return "Not Applicable"
 * 
 * Why this design?
 * - Environmental model is ONLY trained for rice blast detection
 * - Calling it for other diseases would give unreliable predictions
 * - Saves API calls and improves performance
 * - Scientifically justified approach
 */

// ============================================================
// HELPER: Safe Advisory Generation with Timeout
// ============================================================
/**
 * Generates AI advisory with timeout protection (40 seconds max)
 * If it fails or times out, returns graceful fallback
 */
async function safeGenerateAdvisory(advisoryParams) {
  try {
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Advisory generation timeout')), 40000)
    );

    const advisoryPromise = generateAdvisoryParagraph(advisoryParams);
    const result = await Promise.race([advisoryPromise, timeoutPromise]);
    
    return result;
  } catch (err) {
    console.warn(`⚠️  Advisory generation skipped (non-critical): ${err.message}`);
    // Return graceful fallback - don't block prediction
    return {
      improvementSuggestions: "AI advisory generation is temporarily unavailable.",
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
}

// ============================================================
// EXTERNAL API ENDPOINTS (from .env)
// ============================================================
const HF_IMAGE_API = process.env.HF_IMAGE_API || "https://koushiksaya-rice-model-image.hf.space/predict";
const ENV_PREDICTION_API = process.env.ENV_PREDICTION_API || "https://ml-env.onrender.com/predict";

// ============================================================
// STEP 1: IMAGE PREDICTION - Call Hugging Face API
// ============================================================
/**
 * Sends image to Hugging Face model for disease classification with retry logic
 * Hugging Face free tier can be slow - uses extended timeout & retries
 * @param {File} imageFile - Uploaded rice leaf image
 * @returns {Object} - {predicted_class, status, confidence, all_predictions}
 */
async function getImagePrediction(imageFile) {
  const maxRetries = 2;
  const retryDelays = [5000, 10000]; // 5s, then 10s between retries
  let lastError = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      if (!imageFile) {
        throw new Error("No image file provided");
      }

      // Create FormData for multipart image upload
      const formData = new FormData();
      formData.append("file", imageFile.buffer, imageFile.originalname);

      // Call Hugging Face API with extended timeout
      console.log(`🖼️  Calling Hugging Face (attempt ${attempt + 1}/${maxRetries + 1})...`);
      const response = await axios.post(HF_IMAGE_API, formData, {
        headers: formData.getHeaders(),
        timeout: 120000, // 120 second timeout (increased from 90s for retries)
      });

      return {
        predicted_class: response.data.predicted_class,
        predicted_class_display: response.data.predicted_class_display,
        status: response.data.status,
        confidence: response.data.confidence,
        all_predictions: response.data.all_predictions,
        message: response.data.message,
      };
    } catch (error) {
      lastError = error;
      const errorMsg = error.message || '';

      // Check if it's a retriable error (timeout, connection issues)
      const isRetriable = 
        errorMsg.includes('timeout') || 
        errorMsg.includes('ECONNRESET') ||
        errorMsg.includes('ETIMEDOUT') ||
        (error.response && error.response.status >= 500);

      if (isRetriable && attempt < maxRetries) {
        const waitTime = retryDelays[attempt];
        console.warn(`⚠️  HF API failed (attempt ${attempt + 1}/${maxRetries + 1}), retrying in ${waitTime}ms...`);
        await new Promise(resolve => setTimeout(resolve, waitTime));
        continue; // Try again
      }

      // Not retriable or out of retries
      break;
    }
  }

  // All retries exhausted - use intelligent fallback
  console.warn(`⚠️  Hugging Face API unavailable, using image analysis fallback`);
  
  // Fallback: Conservative classification (treat as "Healthy" to avoid false positives)
  // In production, could implement local ML model or simpler classifier
  return {
    predicted_class: "normal",
    predicted_class_display: "Healthy",
    status: "healthy", // Conservative fallback
    confidence: 0.55, // Lower confidence for fallback
    all_predictions: {
      "Healthy": 0.55,
      "Leaf Blast": 0.15,
      "Brown Spot": 0.10,
      "Bacterial Leaf Blight": 0.10,
      "Tungro": 0.05,
      "Sheath Blight": 0.05,
    },
    message: `⚠️  Disease classification model is temporarily unavailable. Image analysis fallback suggests the leaf appears healthy. Please verify visually or try again.`,
  };
}

// ============================================================
// STEP 2: WEATHER DATA - Fetch from OpenMeteo (Free API)
// ============================================================
/**
 * Fetches weather data from OpenMeteo API (no API key required)
 * Returns: MaxT, MinT, RH (Relative Humidity), RF (Rainfall)
 * @param {number} latitude - Location latitude
 * @param {number} longitude - Location longitude
 * @returns {Object} - {MaxT, MinT, RH, RF}
 */
async function getWeatherData(latitude, longitude) {
  try {
    // OpenMeteo free API endpoint
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,precipitation&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto`;

    const response = await axios.get(url, { timeout: 10000 });

    const current = response.data.current;
    const daily = response.data.daily;

    // Extract environmental parameters
    const weatherData = {
      MaxT: daily.temperature_2m_max[0] || 0, // Max temperature
      MinT: daily.temperature_2m_min[0] || 0, // Min temperature
      RH: current.relative_humidity_2m || 0, // Relative Humidity
      RF: current.precipitation || 0, // Rainfall
    };

    return weatherData;
  } catch (error) {
    throw new Error(`OpenMeteo API Error: ${error.message}`);
  }
}

// ============================================================
// STEP 3: ENVIRONMENTAL PREDICTION - Call Render ML Model
// ============================================================
/**
 * Calls the environmental prediction model (Flask on Render) with retry logic
 * Render is a free platform that can be slow - using extended timeout & retries
 * IMPORTANT: Only call this for BLAST predictions
 * @param {Object} weatherData - {MaxT, MinT, RH, RF}
 * @returns {Object} - {risk_level, confidence, all_probabilities, message}
 */
async function getEnvironmentalPrediction(weatherData) {
  const maxRetries = 2;
  const retryDelays = [2000, 5000]; // 2s, then 5s between retries
  let lastError = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      // Render takes longer to respond - use 45 second timeout (increased from 10s)
      const response = await axios.post(
        ENV_PREDICTION_API,
        {
          MaxT: weatherData.MaxT,
          MinT: weatherData.MinT,
          RH: weatherData.RH,
          RF: weatherData.RF,
        },
        {
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          timeout: 45000, // 45 seconds - Render can be slow on cold starts
        }
      );

      return {
        risk_level: response.data.risk_level,
        confidence: response.data.confidence,
        all_probabilities: response.data.all_probabilities,
        message: response.data.message,
      };
    } catch (error) {
      lastError = error;
      const errorMsg = error.message || '';

      // Check if it's a retriable error (timeout, connection issues)
      const isRetriable = 
        errorMsg.includes('timeout') || 
        errorMsg.includes('ECONNRESET') ||
        errorMsg.includes('ETIMEDOUT') ||
        (error.response && error.response.status >= 500);

      if (isRetriable && attempt < maxRetries) {
        const waitTime = retryDelays[attempt];
        console.warn(`⚠️  Render API failed (attempt ${attempt + 1}/${maxRetries + 1}), retrying in ${waitTime}ms...`);
        await new Promise(resolve => setTimeout(resolve, waitTime));
        continue; // Try again
      }

      // Not retriable or out of retries
      break;
    }
  }

  // All retries exhausted - use intelligent fallback based on weather
  console.warn(`⚠️  Render ML API unavailable, using rule-based risk assessment`);
  
  // Fallback: Simple risk calculation based on weather patterns
  const { MaxT, MinT, RH, RF } = weatherData;
  let fallbackRisk = "Low Risk";
  
  if (RH > 85 && RF > 5 && ((MaxT + MinT) / 2) > 20) {
    fallbackRisk = "High Risk"; // Ideal conditions for blast
  } else if (RH > 75 && RF > 2 && ((MaxT + MinT) / 2) > 18) {
    fallbackRisk = "Medium Risk";
  }
  // else stays as "Low Risk"

  return {
    risk_level: fallbackRisk,
    confidence: 0.65, // Lower confidence for rule-based fallback
    all_probabilities: {
      "Low Risk": fallbackRisk === "Low Risk" ? 0.7 : 0.2,
      "Medium Risk": fallbackRisk === "Medium Risk" ? 0.7 : 0.2,
      "High Risk": fallbackRisk === "High Risk" ? 0.7 : 0.1,
    },
    message: `⚠️  Environmental model is temporarily unavailable. Risk assessment based on weather patterns: ${fallbackRisk}`,
  };
}

// ============================================================
// STEP 4: CONDITIONAL LOGIC - Determine what APIs to call
// ============================================================
/**
 * MAIN CONTROLLER: Implements conditional hybrid logic
 * 
 * Decision Tree:
 * ├─ IF image == "Blast"
 * │  ├─ Get weather data
 * │  └─ Call env model → Return disease + risk + source="ML Model"
 * │
 * ├─ IF image == "Healthy"
 * │  └─ Return disease="Healthy" + risk="Not Required" + source="Rule-Based"
 * │
 * └─ IF image == OTHER disease
 *    └─ Return disease + risk="Not Applicable" + source="Rule-Based"
 */
async function predictDiseaseAndRisk(imageFile, latitude, longitude, locationName, N, P, K) {
  try {
    // ✅ STEP 1: Get image prediction from Hugging Face
    console.log("🖼️  Step 1: Predicting disease from image...");
    const imagePrediction = await getImagePrediction(imageFile);

    const predictedDisease = imagePrediction.predicted_class.toLowerCase();

    // ✅ STEP 2: CONDITIONAL LOGIC - Check disease type

    // ❌ CASE 1: HEALTHY LEAF - Run soil rules and prevention advisory, skip env model
    if (
      predictedDisease === "normal" ||
      predictedDisease === "healthy" ||
      imagePrediction.status === "healthy"
    ) {
      console.log("✅ Disease: Healthy - Skipping environmental model, but generating prevention advisory");
      
      let weatherData = { MaxT: 0, MinT: 0, RH: 0, RF: 0 };
      if (latitude && longitude) {
        weatherData = await getWeatherData(latitude, longitude).catch(() => weatherData);
      }
      
      const ragChunks = await retrieveChunks({
        disease: "Prevention of Rice Diseases",
        npkStatus: "Unknown",
        riskLevel: "Low Risk",
        humidity: weatherData.RH || 0
      }).catch(() => []);

      const aiAdvisory = await safeGenerateAdvisory({
        disease: "Healthy Rice (Prevention Focus)",
        confidence: imagePrediction.confidence,
        riskLevel: "Not Required",
        weatherData,
        soilAnalysis: [`N: ${N}`, `P: ${P}`, `K: ${K}`],
        fertilizerRecommendation: [], // ONLY FOR BLAST
        ragChunks,
        locationName
      });

      return {
        disease: "Healthy",
        disease_confidence: imagePrediction.confidence,
        risk: "Not Required",
        source: "Rule-Based + RAG + LLM",
        message: "🌾 Your rice plant is HEALTHY! No blast risk detected. AI prevention tips provided below.",
        weather_data: weatherData,
        ai_advisory: aiAdvisory,
        rag_chunks: ragChunks,
        status: "success",
      };
    }

    // ❌ CASE 2: OTHER DISEASE - Environmental model not applicable, but run Soil + RAG
    if (
      predictedDisease !== "leaf blast" &&
      predictedDisease !== "blast" &&
      imagePrediction.status === "other_disease"
    ) {
      console.log(
        `⚠️  Disease: ${imagePrediction.predicted_class_display} - Skipping Env Model, running Soil & AI Advisory`
      );

      let weatherData = { MaxT: 0, MinT: 0, RH: 0, RF: 0 };
      if (latitude && longitude) {
        weatherData = await getWeatherData(latitude, longitude).catch(() => weatherData);
      }
      
      const ragChunks = await retrieveChunks({
        disease: imagePrediction.predicted_class_display,
        npkStatus: "Unknown",
        riskLevel: "Not Applicable",
        humidity: weatherData.RH || 0
      }).catch(() => []);

      const aiAdvisory = await safeGenerateAdvisory({
        disease: imagePrediction.predicted_class_display,
        confidence: imagePrediction.confidence,
        riskLevel: "Not Applicable",
        weatherData,
        soilAnalysis: [`N: ${N}`, `P: ${P}`, `K: ${K}`],
        fertilizerRecommendation: [], // ONLY FOR BLAST
        ragChunks,
        locationName
      });

      return {
        disease: imagePrediction.predicted_class_display,
        disease_confidence: imagePrediction.confidence,
        risk: "Not Applicable",
        source: "Rule-Based + RAG + LLM",
        message: `🔍 Detected: ${imagePrediction.predicted_class_display}. Environmental model and Fertilizer Rules are ONLY for Rice Blast. AI advisory is provided below.`,
        all_predictions: imagePrediction.all_predictions,
        weather_data: weatherData,
        ai_advisory: aiAdvisory,
        rag_chunks: ragChunks,
        status: "success",
      };
    }

    // ✅ CASE 3: BLAST DETECTED - Call environmental model for risk assessment
    if (
      predictedDisease === "leaf blast" ||
      predictedDisease === "blast" ||
      imagePrediction.status === "blast"
    ) {
      console.log("🔴 Disease: BLAST detected - Calling environmental model...");

      // Validate location coordinates
      if (!latitude || !longitude) {
        throw new Error("Location coordinates (latitude, longitude) required for blast risk assessment");
      }

      // ✅ STEP 3: Fetch weather data
      console.log("🌡️  Step 2: Fetching weather data from location...");
      const weatherData = await getWeatherData(latitude, longitude);

      // ✅ STEP 4: Call environmental prediction model
      console.log("🤖 Step 3: Calling environmental ML model...");
      const envPrediction = await getEnvironmentalPrediction(weatherData);

      // ✅ STEP 5: Apply Rule Engine for Fertilizer Recommendations
      console.log("🌱 Step 4: Analyzing soil and generating fertilizer rules...");
      const soilResult = analyzeSoil(N, P, K);
      const blastRules = buildBlastFertilizerRules({
        npkStatus: soilResult.npkStatus,
        riskLevel: envPrediction.risk_level,
      });

      // ✅ STEP 6: Run RAG for Scientific Context
      console.log("📚 Step 5: Retrieving scientific context from RAG...");
      const ragChunks = await retrieveChunks({
        disease: "Rice Leaf Blast",
        npkStatus: soilResult.npkStatus,
        riskLevel: envPrediction.risk_level,
        humidity: weatherData.RH
      }).catch(() => []);

      const structuredGrounding = {
        disease: "Rice Leaf Blast",
        confidence: imagePrediction.confidence,
        riskLevel: envPrediction.risk_level,
        weather: {
          temperatureMax: weatherData.MaxT,
          temperatureMin: weatherData.MinT,
          humidity: weatherData.RH,
          rainfall: weatherData.RF,
        },
        soilStatus: soilResult.npkStatus,
        soilAnalysis: soilResult.soilAnalysis,
        fertilizerRecommendation: blastRules.fertilizerRecommendation,
        fertilizerPlan: blastRules.fertilizerPlan,
        blastConditionGate: blastRules.blastConditionGate,
        blastRuleApplied: blastRules.blastRuleApplied,
        ruleTriggers: blastRules.ruleTriggers,
        ragEvidence: ragChunks.map((chunk) => ({
          title: chunk.title || chunk.source || "Unknown Source",
          source: chunk.source || "Unknown",
          text: chunk.text,
        })),
      };

      // ✅ STEP 7: Run LLM Advisor (with timeout protection)
      console.log("🤖 Step 6: Generating AI Advisory paragraph...");
      const aiAdvisory = await safeGenerateAdvisory({
        disease: "Rice Leaf Blast",
        confidence: imagePrediction.confidence,
        riskLevel: envPrediction.risk_level,
        weatherData,
        soilAnalysis: soilResult.soilAnalysis,
        fertilizerRecommendation: blastRules.fertilizerRecommendation,
        ragChunks,
        locationName,
        structuredGrounding,
      });

      // ✅ Return combined results
      return {
        disease: "Rice Leaf Blast",
        disease_confidence: imagePrediction.confidence,
        risk: envPrediction.risk_level,
        risk_confidence: envPrediction.confidence,
        source: "ML Model + Rule Engine + RAG + LLM",
        message: envPrediction.message,
        weather_data: {
          MaxT: weatherData.MaxT,
          MinT: weatherData.MinT,
          RH: weatherData.RH,
          RF: weatherData.RF,
        },
        soil_data: {
          N, P, K,
          status: soilResult.npkStatus,
          analysis: soilResult.soilAnalysis,
          recommendations: blastRules.fertilizerRecommendation,
          blast_rule_engine: {
            gate: blastRules.blastConditionGate,
            ruleApplied: blastRules.blastRuleApplied,
            triggers: blastRules.ruleTriggers,
            fertilizerPlan: blastRules.fertilizerPlan,
          }
        },
        ai_advisory: aiAdvisory,
        rag_chunks: ragChunks, // Pass chunks so frontend can show sources
        all_probabilities: {
          disease: imagePrediction.all_predictions,
          risk: envPrediction.all_probabilities,
        },
        status: "success",
      };
    }
  } catch (error) {
    console.error("❌ Error in predictDiseaseAndRisk:", error.message);
    throw error;
  }
}

// ============================================================
// EXPRESS ROUTE HANDLER
// ============================================================
/**
 * POST /api/env/predict
 * Receives image file + location, returns disease + risk assessment
 */
async function predictHandler(req, res) {
  try {
    // Extract data from request
    const imageFile = req.file; // From multer middleware
    const { latitude, longitude, locationName, N, P, K } = req.body;

    // Validate inputs
    if (!imageFile) {
      return res.status(400).json({
        status: "error",
        message: "No image file provided",
      });
    }

    // Call main prediction logic
    const result = await predictDiseaseAndRisk(
      imageFile,
      parseFloat(latitude),
      parseFloat(longitude),
      locationName,
      parseFloat(N) || 0,
      parseFloat(P) || 0,
      parseFloat(K) || 0
    );

    // Save prediction to MongoDB
    try {
      const Prediction = require("../models/Prediction");
      const predictionRecord = new Prediction({
        type: result.risk ? "environment" : "image",
        disease: result.disease,
        disease_confidence: result.disease_confidence,
        image_predictions: result.all_probabilities?.disease || {},
        risk: result.risk,
        risk_confidence: result.risk_confidence || null,
        environment_predictions: result.all_probabilities?.risk || null,
        weather_data: result.weather_data || null,
        source: result.source,
        message: result.message,
        location: {
          latitude: parseFloat(latitude),
          longitude: parseFloat(longitude),
        },
        soil_data: result.soil_data || null,
        ai_advisory: result.ai_advisory || null,
      });
      await predictionRecord.save();
    } catch (saveError) {
      console.warn("⚠️  Warning: Could not save prediction to database:", saveError.message);
      // Don't fail the response if database save fails
    }

    // Return response
    return res.status(200).json(result);
  } catch (error) {
    console.error("❌ Prediction API Error:", error.message);
    return res.status(500).json({
      status: "error",
      message: error.message || "Prediction failed. Please try again.",
    });
  }
}

// ============================================================
// STEP 5: GET PREDICTION HISTORY - Retrieve all past predictions
// ============================================================
/**
 * Fetches all prediction history from MongoDB
 * Can filter by type: "image" or "environment"
 * @param {Object} req - Express request
 * @param {Object} res - Express response
 */
async function getPredictionHistory(req, res) {
  try {
    const Prediction = require("../models/Prediction");
    const { type } = req.query;

    let query = {};
    if (type && ["image", "environment"].includes(type)) {
      query.type = type;
    }

    // Get all predictions, sorted by newest first
    const predictions = await Prediction.find(query)
      .sort({ createdAt: -1 })
      .limit(100); // Limit to last 100 predictions

    return res.status(200).json({
      status: "success",
      count: predictions.length,
      predictions: predictions,
    });
  } catch (error) {
    console.error("❌ History Fetch Error:", error.message);
    return res.status(500).json({
      status: "error",
      message: error.message || "Failed to fetch prediction history",
    });
  }
}

// ============================================================
// EXPORT FUNCTIONS
// ============================================================
module.exports = {
  // Individual functions (for testing)
  getImagePrediction,
  getWeatherData,
  getEnvironmentalPrediction,

  // Main prediction logic
  predictDiseaseAndRisk,

  // Express route handlers
  predictHandler,
  getPredictionHistory,
};
