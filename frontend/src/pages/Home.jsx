/**
 * HOME PAGE
 * Explains the project objectives and how the system works
 */

import React from "react";
import { Link } from "react-router-dom";
import "../styles/Home.css";

function Home() {
  return (
    <div className="home-page">
      {/* ============================================================ */}
      {/* Hero Section */}
      {/* ============================================================ */}
      <section className="hero">
        <div className="hero-content">
          <h1>🌾 Rice Blast Disease Detection</h1>
          <p className="subtitle">
            AI-Powered Disease Detection Using Leaf Images & Environmental Data
          </p>
          <Link to="/predict" className="btn btn-primary">
            Start Prediction →
          </Link>
        </div>
      </section>

      {/* ============================================================ */}
      {/* Objectives Section */}
      {/* ============================================================ */}
      <section className="objectives">
        <div className="container">
          <h2>📋 Our Objectives</h2>
          <p className="section-intro">
            This system combines image analysis and environmental data to detect
            rice blast disease early and assess risk levels.
          </p>

          <div className="objectives-grid">
            {/* Objective 1 */}
            <div className="objective-card">
              <div className="card-icon">🔬</div>
              <h3>Early Detection</h3>
              <p>
                Identify rice blast disease from leaf images using CNN model
                trained on 10 paddy disease categories.
              </p>
            </div>

            {/* Objective 2 */}
            <div className="objective-card">
              <div className="card-icon">🌡️</div>
              <h3>Environmental Analysis</h3>
              <p>
                Assess blast risk based on environmental factors: temperature,
                humidity, and rainfall.
              </p>
            </div>

            {/* Objective 3 */}
            <div className="objective-card">
              <div className="card-icon">🤖</div>
              <h3>Intelligent Prediction</h3>
              <p>
                Combine image classification with environmental ML model for
                accurate risk assessment.
              </p>
            </div>

            {/* Objective 4 */}
            <div className="objective-card">
              <div className="card-icon">📊</div>
              <h3>Data Tracking</h3>
              <p>
                Store prediction history for monitoring trends and improving
                agricultural decisions.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* How It Works */}
      {/* ============================================================ */}
      <section className="how-it-works">
        <div className="container">
          <h2>⚙️ How It Works</h2>

          <div className="workflow">
            {/* Step 1 */}
            <div className="workflow-step">
              <div className="step-number">1</div>
              <div className="step-content">
                <h3>Upload Leaf Image</h3>
                <p>
                  Capture or upload a photo of your rice leaf. The image should
                  show the affected area clearly.
                </p>
              </div>
            </div>

            {/* Arrow */}
            <div className="workflow-arrow">↓</div>

            {/* Step 2 */}
            <div className="workflow-step">
              <div className="step-number">2</div>
              <div className="step-content">
                <h3>AI Image Classification</h3>
                <p>
                  Our CNN model analyzes the leaf and classifies it into one of
                  10 disease categories.
                </p>
              </div>
            </div>

            {/* Arrow */}
            <div className="workflow-arrow">↓</div>

            {/* Step 3 */}
            <div className="workflow-step">
              <div className="step-number">3</div>
              <div className="step-content">
                <h3>Conditional Analysis</h3>
                <p>
                  <strong>If Blast detected:</strong> We fetch weather data and
                  assess environmental risk.
                  <br />
                  <strong>If Healthy/Other:</strong> No further analysis needed.
                </p>
              </div>
            </div>

            {/* Arrow */}
            <div className="workflow-arrow">↓</div>

            {/* Step 4 */}
            <div className="workflow-step">
              <div className="step-number">4</div>
              <div className="step-content">
                <h3>Risk Assessment</h3>
                <p>
                  Get a comprehensive report with disease name, confidence,
                  risk level, and recommendations.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* Key Features */}
      {/* ============================================================ */}
      <section className="key-features">
        <div className="container">
          <h2>✨ Key Features</h2>

          <div className="features-grid">
            <div className="feature">
              <h4>🖼️ Image Analysis</h4>
              <p>
                CNN model classifies into 10 disease categories with confidence
                scores
              </p>
            </div>

            <div className="feature">
              <h4>🌍 Auto Weather Fetch</h4>
              <p>
                Automatically get weather data from user location (no API key
                needed)
              </p>
            </div>

            <div className="feature">
              <h4>🔄 Conditional Logic</h4>
              <p>
                Smart decision-making: only analyzes environment for blast
                predictions
              </p>
            </div>

            <div className="feature">
              <h4>📈 Risk Assessment</h4>
              <p>
                ML model predicts: Low Risk, Medium Risk, or High Risk with
                confidence
              </p>
            </div>

            <div className="feature">
              <h4>💾 History Tracking</h4>
              <p>
                Store all predictions for monitoring trends and pattern
                analysis
              </p>
            </div>

            <div className="feature">
              <h4>🎯 Accurate Results</h4>
              <p>
                Hybrid approach combining image + environmental data for best
                accuracy
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* CTA Section */}
      {/* ============================================================ */}
      <section className="cta">
        <div className="cta-content">
          <h2>Ready to Check Your Rice Plants?</h2>
          <p>
            Upload a leaf image and enter your location to get instant disease
            detection and risk assessment.
          </p>
          <Link to="/predict" className="btn btn-large">
            Start Prediction Now →
          </Link>
        </div>
      </section>
    </div>
  );
}

export default Home;
