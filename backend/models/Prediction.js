const mongoose = require("mongoose");

/**
 * Prediction Schema - Stores all prediction results
 * Used for:
 * - Prediction history tracking
 * - Analytics and monitoring
 * - System performance analysis
 */
const predictionSchema = new mongoose.Schema(
  {
    // ============================================================
    // Prediction Type
    // ============================================================
    type: {
      type: String,
      enum: ["image", "environment"],
      required: true,
      description: "Type of prediction - image-only or image+environment",
    },

    // ============================================================
    // Image Prediction Data
    // ============================================================
    disease: {
      type: String,
      required: true,
      description: "Detected disease or health status",
      // Examples: "Rice Leaf Blast", "Healthy", "Tungro", etc.
    },

    disease_confidence: {
      type: Number,
      required: true,
      description: "Confidence score of disease classification (0-100)",
    },

    image_predictions: {
      type: mongoose.Schema.Types.Mixed,
      description: "All 10 disease predictions from Hugging Face",
      // Example: { "Leaf Blast": 95.88, "Tungro": 0.55, ... }
    },

    // ============================================================
    // Environmental/Risk Data (only if disease == "Blast")
    // ============================================================
    risk: {
      type: String,
      description: "Risk level - Only populated if disease is Blast",
      // Examples: "Low Risk", "Medium Risk", "High Risk", "Not Required", "Not Applicable"
    },

    risk_confidence: {
      type: Number,
      description: "Confidence of risk prediction (0-100)",
    },

    risk_probabilities: {
      type: mongoose.Schema.Types.Mixed,
      description: "All risk probabilities from ML model",
      // Example: { "Low Risk": 0, "Medium Risk": 100, "High Risk": 0 }
    },

    // ============================================================
    // Weather Data (collected for Blast predictions)
    // ============================================================
    weather_data: {
      MaxT: Number, // Maximum Temperature
      MinT: Number, // Minimum Temperature
      RH: Number, // Relative Humidity
      RF: Number, // Rainfall
    },

    // ============================================================
    // Soil & Fertilizer Data
    // ============================================================
    soil_data: {
      N: Number,
      P: Number,
      K: Number,
      status: mongoose.Schema.Types.Mixed, // { N: 'excess', P: 'optimal', K: 'deficient' }
      analysis: [String],
      recommendations: [String],
    },

    // ============================================================
    // AI Advisory Data
    // ============================================================
    ai_advisory: {
      improvementSuggestions: String,
      locationHistoricalContext: String,
    },

    // ============================================================
    // Location Information
    // ============================================================
    location: {
      latitude: Number,
      longitude: Number,
    },

    // ============================================================
    // Source & Metadata
    // ============================================================
    source: {
      type: String,
      required: true,
      description: "Whether prediction came from rules, ML model, or AI advisory",
    },

    message: {
      type: String,
      description: "Human-readable prediction message/recommendation",
    },

    // ============================================================
    // Timestamps
    // ============================================================
    timestamp: {
      type: Date,
      default: Date.now,
      description: "When prediction was made",
    },
  },
  {
    collection: "predictions",
    timestamps: true, // Adds createdAt and updatedAt
  }
);

// ============================================================
// INDEXES - For faster queries
// ============================================================
predictionSchema.index({ timestamp: -1 }); // Recent predictions first
predictionSchema.index({ type: 1 }); // Filter by type
predictionSchema.index({ disease: 1 }); // Find by disease
predictionSchema.index({ source: 1 }); // Filter by source

module.exports = mongoose.model("Prediction", predictionSchema);
