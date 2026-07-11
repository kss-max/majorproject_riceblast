/**
 * RICE BLAST DETECTION SYSTEM - BACKEND SERVER
 * 
 * Entry point for Express.js server
 * Handles:
 * - Database connection (MongoDB)
 * - Express middleware setup
 * - Route registration
 * - Error handling
 * - CORS configuration
 */

require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");

// Import routes
const envRoutes = require("./routes/envRoutes");
const chatRoutes = require("./routes/chatRoutes");

// ============================================================
// INITIALIZE EXPRESS APP
// ============================================================
const app = express();
const PORT = process.env.PORT || 5000;

// ============================================================
// MIDDLEWARE SETUP
// ============================================================

// CORS - Allow requests from frontend
app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:3000",
    credentials: true,
  })
);

// Body parser - Handle JSON requests
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ============================================================
// MONGODB CONNECTION
// ============================================================
/**
 * Connects to MongoDB Atlas or local MongoDB
 * Connection string should be in .env as MONGODB_URI
 */
mongoose
  .connect(process.env.MONGODB_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  })
  .then(() => {
    console.log("✅ MongoDB connected successfully");
  })
  .catch((err) => {
    console.error("❌ MongoDB connection failed:", err.message);
    process.exit(1);
  });

// ============================================================
// ROUTE REGISTRATION
// ============================================================

// Health check endpoint
app.get("/", (req, res) => {
  res.json({
    status: "success",
    message: "🌾 Rice Blast Detection API is running",
    version: "1.0.0",
    endpoints: {
      predict: "POST /api/env/predict",
      health: "GET /",
    },
  });
});

// Disease prediction routes
app.use("/api/env", envRoutes);

// Chat/RAG routes
app.use("/api/chat", chatRoutes);

// ============================================================
// ERROR HANDLING
// ============================================================

// 404 - Not Found
app.use((req, res) => {
  res.status(404).json({
    status: "error",
    message: "Endpoint not found",
    path: req.path,
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error("❌ Server Error:", err.message);

  // Multer file upload errors
  if (err.name === "MulterError") {
    return res.status(400).json({
      status: "error",
      message: `File upload error: ${err.message}`,
    });
  }

  // Generic error response
  res.status(err.status || 500).json({
    status: "error",
    message: err.message || "Internal server error",
  });
});

// ============================================================
// START SERVER
// ============================================================
app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════════════════════╗
║                                                        ║
║  🌾 RICE BLAST DETECTION SYSTEM                       ║
║  Backend Server Running                              ║
║                                                        ║
║  🔌 Port: ${PORT}                                      ║
║  🗄️  MongoDB: Connected                              ║
║  📡 API Base: http://localhost:${PORT}                 ║
║                                                        ║
║  📚 Endpoints:                                         ║
║    • POST /api/env/predict - Predict disease + risk  ║
║    • GET  / - Health check                           ║
║                                                        ║
╚════════════════════════════════════════════════════════╝
  `);
});

module.exports = app;
