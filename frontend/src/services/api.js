/**
 * API SERVICE - Axios configuration and API calls
 * Centralized location for all backend API requests
 */

import axios from "axios";

// Base URL for backend API
const API_BASE_URL = process.env.REACT_APP_API_URL || "http://localhost:5000";

// Create axios instance with base configuration
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 90000,
  headers: {
    "Content-Type": "application/json",
  },
});

// ============================================================
// PREDICTION ENDPOINTS
// ============================================================

/**
 * POST /api/env/predict
 * Send image + location for disease and risk prediction
 * 
 * @param {File} imageFile - Rice leaf image
 * @param {number} latitude - User location latitude
 * @param {number} longitude - User location longitude
 * @returns {Promise} - Prediction result with disease, risk, confidence
 */
export const predictDiseaseAndRisk = async (imageFile, latitude, longitude, locationName, N, P, K) => {
  const formData = new FormData();
  formData.append("file", imageFile);
  formData.append("latitude", latitude);
  formData.append("longitude", longitude);
  if (locationName) formData.append("locationName", locationName);
  if (N !== undefined) formData.append("N", N);
  if (P !== undefined) formData.append("P", P);
  if (K !== undefined) formData.append("K", K);

  return apiClient.post("/api/env/predict", formData, {
    headers: {
      "Content-Type": "multipart/form-data",
    },
  });
};

/**
 * GET /api/env/history
 * Fetch prediction history from database
 * 
 * @param {string} type - Filter by prediction type: "image" or "environment"
 * @returns {Promise} - List of all predictions
 */
export const getPredictionHistory = async (type = null) => {
  const params = type ? { type } : {};
  return apiClient.get("/api/env/history", { params });
};

/**
 * POST /api/chat/ask
 * Ask the RAG system a question with optional prediction context
 * @param {string} question - The farmer's question
 * @param {Object} predictionContext - Optional context from last prediction {disease, risk, npk}
 */
export const askChatQuestion = async (question, predictionContext = null) => {
  const payload = { question };
  if (predictionContext) {
    payload.predictionContext = predictionContext;
  }
  return apiClient.post("/api/chat/ask", payload);
};

/**
 * Save prediction result to localStorage for chat context
 * @param {Object} result - The prediction result from the backend
 */
export const savePredictionForChat = (result) => {
  try {
    localStorage.setItem("lastPrediction", JSON.stringify(result));
  } catch (e) {
    // Ignore storage errors
  }
};

/**
 * GET /
 * Health check - verify backend is running
 * 
 * @returns {Promise} - Status response
 */
export const healthCheck = async () => {
  return apiClient.get("/");
};

// ============================================================
// ERROR HANDLING
// ============================================================

/**
 * Format error messages from API responses
 * @param {Error} error - Axios error object
 * @returns {string} - User-friendly error message
 */
export const getErrorMessage = (error) => {
  if (error.response?.data?.message) {
    return error.response.data.message;
  }
  if (error.message) {
    return error.message;
  }
  return "An unexpected error occurred. Please try again.";
};

export default apiClient;
