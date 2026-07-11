const express = require("express");
const multer = require("multer");
const { predictHandler, getPredictionHistory } = require("../controllers/envController");

const router = express.Router();

// Configure multer for image uploads
const upload = multer({
  storage: multer.memoryStorage(), // Store in memory for faster processing
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
  fileFilter: (req, file, cb) => {
    // Only accept image files
    if (file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("Only image files are allowed"));
    }
  },
});

/**
 * POST /api/env/predict
 * 
 * Comprehensive disease prediction with conditional hybrid logic
 * 
 * Request:
 * - file: rice leaf image (multipart/form-data)
 * - latitude: user's location latitude
 * - longitude: user's location longitude
 * 
 * Response (Example for BLAST):
 * {
 *   "disease": "Rice Leaf Blast",
 *   "disease_confidence": 95.88,
 *   "risk": "High Risk",
 *   "risk_confidence": 100,
 *   "source": "ML Model",
 *   "message": "⚠️ HIGH RISK",
 *   "weather_data": {
 *     "MaxT": 32.5,
 *     "MinT": 26.3,
 *     "RH": 92,
 *     "RF": 8.5
 *   },
 *   "status": "success"
 * }
 * 
 * Response (Example for HEALTHY):
 * {
 *   "disease": "Healthy",
 *   "disease_confidence": 99.5,
 *   "risk": "Not Required",
 *   "source": "Rule-Based",
 *   "message": "🌾 Your rice plant is HEALTHY!",
 *   "status": "success"
 * }
 * 
 * Response (Example for OTHER DISEASE):
 * {
 *   "disease": "Tungro",
 *   "disease_confidence": 95.88,
 *   "risk": "Not Applicable",
 *   "source": "Rule-Based",
 *   "message": "Environmental model is only trained for rice blast",
 *   "status": "success"
 * }
 */
router.post("/predict", upload.single("file"), predictHandler);

/**
 * GET /api/env/history
 * 
 * Retrieve all past predictions from MongoDB
 * Optional query parameter: ?type=image or ?type=environment
 * 
 * Response:
 * {
 *   "status": "success",
 *   "count": 5,
 *   "predictions": [
 *     {
 *       "_id": "...",
 *       "type": "environment",
 *       "disease": "Rice Leaf Blast",
 *       "disease_confidence": 95.88,
 *       "risk": "High Risk",
 *       "risk_confidence": 100,
 *       "weather_data": {...},
 *       "createdAt": "2026-04-23T...",
 *     },
 *     ...
 *   ]
 * }
 */
router.get("/history", getPredictionHistory);

module.exports = router;
