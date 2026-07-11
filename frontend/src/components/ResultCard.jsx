/**
 * RESULT CARD COMPONENT
 * Displays prediction results in a formatted card
 */

import React from "react";
import "../styles/ResultCard.css";

function ResultCard({ result }) {
  // Determine risk color based on risk level
  const getRiskColor = (risk) => {
    if (risk.includes("High")) return "risk-high";
    if (risk.includes("Medium")) return "risk-medium";
    if (risk.includes("Low")) return "risk-low";
    return "risk-neutral";
  };

  // Get emoji for risk level
  const getRiskEmoji = (risk) => {
    if (risk.includes("High")) return "🔴";
    if (risk.includes("Medium")) return "🟡";
    if (risk.includes("Low")) return "🟢";
    return "⚪";
  };

  const getTrackingBadgeClass = (basis = "ai-only") => {
    if (basis === "rag-only") return "tracking-badge tracking-rag";
    if (basis === "hybrid") return "tracking-badge tracking-hybrid";
    return "tracking-badge tracking-ai";
  };

  const advisoryTracking = result.ai_advisory?.sourceTracking || {
    overallBasis: result.rag_chunks?.length ? "hybrid" : "ai-only",
    improvementSuggestions: {
      basis: result.rag_chunks?.length ? "hybrid" : "ai-only",
      label: result.rag_chunks?.length ? "RAG + AI Hybrid" : "AI-Generated",
      citations: result.rag_chunks?.length
        ? [...new Set(result.rag_chunks.map((c) => c.source).filter(Boolean))]
        : [],
    },
    locationHistoricalContext: {
      basis: "ai-only",
      label: "AI-Generated",
      citations: [],
    },
  };

  return (
    <div className="result-card">
      {/* ============================================================ */}
      {/* Disease Information */}
      {/* ============================================================ */}
      <div className="result-section disease-section">
        <h2>🔬 Disease Detection</h2>
        <div className="disease-info">
          <h3>{result.disease}</h3>
          <div className="confidence-bar">
            <div
              className="confidence-fill"
              style={{ width: `${result.disease_confidence}%` }}
            ></div>
          </div>
          <p className="confidence-text">
            Confidence: {result.disease_confidence.toFixed(2)}%
          </p>
        </div>
      </div>

      {/* ============================================================ */}
      {/* Risk Assessment */}
      {/* ============================================================ */}
      {result.risk && result.risk !== "Not Required" && result.risk !== "Not Applicable" && (
        <div className={`result-section risk-section ${getRiskColor(result.risk)}`}>
          <h2>🌡️ Risk Assessment</h2>
          <div className="risk-info">
            <p className="risk-level">
              {getRiskEmoji(result.risk)} {result.risk}
            </p>
            <div className="confidence-bar">
              <div
                className="confidence-fill"
                style={{ width: `${result.risk_confidence}%` }}
              ></div>
            </div>
            <p className="confidence-text">
              Confidence: {result.risk_confidence.toFixed(2)}%
            </p>
          </div>
        </div>
      )}

      {/* Risk Not Required / Not Applicable */}
      {(result.risk === "Not Required" || result.risk === "Not Applicable") && (
        <div className={`result-section risk-section ${getRiskColor(result.risk)}`}>
          <h2>📊 Status</h2>
          <div className="risk-info">
            <p className="risk-level">{getRiskEmoji(result.risk)} {result.risk}</p>
            <p className="status-text">No environmental risk assessment needed</p>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* Source Information */}
      {/* ============================================================ */}
      <div className="result-section source-section">
        <h3>📡 Prediction Source</h3>
        <p className={`source-badge ${result.source.toLowerCase()}`}>
          {result.source === "Rule-Based" ? "🔧" : "🤖"} {result.source}
        </p>
      </div>

      {/* ============================================================ */}
      {/* Message */}
      {/* ============================================================ */}
      {result.message && (
        <div className="result-section message-section">
          <h3>📝 Message</h3>
          <p>{result.message}</p>
        </div>
      )}

      {/* ============================================================ */}
      {/* Weather Data */}
      {/* ============================================================ */}
      {result.weather_data && (
        <div className="result-section weather-section">
          <h3>🌍 Weather Data</h3>
          <div className="weather-grid">
            <div className="weather-item">
              <span className="weather-label">Max Temperature</span>
              <span className="weather-value">{result.weather_data.MaxT}°C</span>
            </div>
            <div className="weather-item">
              <span className="weather-label">Min Temperature</span>
              <span className="weather-value">{result.weather_data.MinT}°C</span>
            </div>
            <div className="weather-item">
              <span className="weather-label">Relative Humidity</span>
              <span className="weather-value">{result.weather_data.RH}%</span>
            </div>
            <div className="weather-item">
              <span className="weather-label">Rainfall</span>
              <span className="weather-value">{result.weather_data.RF}mm</span>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* Soil Data & Fertilizer Rules */}
      {/* ============================================================ */}
      {result.soil_data && (
        <div className="result-section">
          <h3>🧪 Soil & Fertilizer Analysis</h3>
          
          <div style={{ marginBottom: "10px" }}>
            <strong>NPK Inputs:</strong> N: {result.soil_data.N || 0}, P: {result.soil_data.P || 0}, K: {result.soil_data.K || 0}
          </div>

          <div style={{ marginBottom: "15px" }}>
            <strong>Soil Analysis:</strong>
            <ul style={{ paddingLeft: "20px", margin: "5px 0" }}>
              {result.soil_data.analysis.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          </div>

          {Array.isArray(result.soil_data.recommendations) && result.soil_data.recommendations.length > 0 && (
            <div style={{ marginBottom: "15px" }}>
              <strong>Rule Engine Fertilizer Recommendation:</strong>
              <ul style={{ paddingLeft: "20px", margin: "5px 0" }}>
                {result.soil_data.recommendations.map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          )}

          {result.soil_data.blast_rule_engine && (
            <div style={{ fontSize: "0.9rem", color: "#334155" }}>
              <p style={{ margin: "4px 0" }}>
                <strong>Blast Condition Gate:</strong> {result.soil_data.blast_rule_engine.gate}
              </p>
              <p style={{ margin: "4px 0" }}>
                <strong>Rule Applied:</strong> {result.soil_data.blast_rule_engine.ruleApplied ? "Yes" : "No"}
              </p>
            </div>
          )}
        </div>
      )}

      {/* ============================================================ */}
      {/* AI Advisory & RAG */}
      {/* ============================================================ */}
      {result.ai_advisory && (
        <div className="result-section" style={{ backgroundColor: "#f8fafc", border: "1px solid #cbd5e1" }}>
          <h3>🤖 Intelligent Advisory</h3>

          <div className="tracking-overview">
            <span className={getTrackingBadgeClass(advisoryTracking.overallBasis)}>
              {advisoryTracking.overallBasis === "rag-only" && "✅ RAG-Based"}
              {advisoryTracking.overallBasis === "ai-only" && "🤖 AI-Generated"}
              {advisoryTracking.overallBasis === "hybrid" && "🔀 RAG + AI Hybrid"}
            </span>
          </div>
          
          <div style={{ marginBottom: "15px" }}>
            <h4 style={{ color: "#334155", margin: "0 0 5px 0" }}>💡 Improvement Suggestions</h4>
            <div className="section-tracking-meta">
              <span className={getTrackingBadgeClass(advisoryTracking.improvementSuggestions?.basis)}>
                {advisoryTracking.improvementSuggestions?.label || "AI-Generated"}
              </span>
              {Array.isArray(advisoryTracking.improvementSuggestions?.citations) &&
                advisoryTracking.improvementSuggestions.citations.length > 0 && (
                  <span className="tracking-citations">
                    From: {advisoryTracking.improvementSuggestions.citations.join(", ")}
                  </span>
                )}
            </div>
            <p style={{ lineHeight: "1.5" }}>{result.ai_advisory.improvementSuggestions}</p>
          </div>

          <div style={{ marginBottom: "15px" }}>
            <h4 style={{ color: "#334155", margin: "0 0 5px 0" }}>📜 Location Historical Context</h4>
            <div className="section-tracking-meta">
              <span className={getTrackingBadgeClass(advisoryTracking.locationHistoricalContext?.basis)}>
                {advisoryTracking.locationHistoricalContext?.label || "AI-Generated"}
              </span>
              {Array.isArray(advisoryTracking.locationHistoricalContext?.citations) &&
                advisoryTracking.locationHistoricalContext.citations.length > 0 && (
                  <span className="tracking-citations">
                    From: {advisoryTracking.locationHistoricalContext.citations.join(", ")}
                  </span>
                )}
            </div>
            <p style={{ lineHeight: "1.5" }}>{result.ai_advisory.locationHistoricalContext}</p>
          </div>

          {result.rag_chunks && result.rag_chunks.length > 0 && (
            <div style={{ fontSize: "0.85rem", color: "#64748b", marginTop: "10px", borderTop: "1px solid #e2e8f0", paddingTop: "10px" }}>
              <strong>Scientific Sources Used: </strong>
              {[...new Set(result.rag_chunks.map(c => c.source))].join(', ')}
            </div>
          )}
        </div>
      )}

      {/* ============================================================ */}
      {/* Probability Breakdown */}
      {/* ============================================================ */}
      {result.all_probabilities && (
        <div className="result-section probabilities-section">
          <h3>📊 Detailed Predictions</h3>

          {/* Disease Probabilities */}
          {result.all_probabilities.disease && (
            <div className="probability-group">
              <h4>Disease Classification</h4>
              <div className="probability-list">
                {Object.entries(result.all_probabilities.disease)
                  .sort(([, a], [, b]) => b - a)
                  .map(([disease, prob]) => (
                    <div key={disease} className="probability-item">
                      <span className="probability-label">{disease}</span>
                      <div className="probability-bar">
                        <div
                          className="probability-fill"
                          style={{ width: `${prob}%` }}
                        ></div>
                      </div>
                      <span className="probability-value">
                        {prob.toFixed(2)}%
                      </span>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* Risk Probabilities */}
          {result.all_probabilities.risk && (
            <div className="probability-group">
              <h4>Risk Classification</h4>
              <div className="probability-list">
                {Object.entries(result.all_probabilities.risk).map(
                  ([risk, prob]) => (
                    <div key={risk} className="probability-item">
                      <span className="probability-label">{risk}</span>
                      <div className="probability-bar">
                        <div
                          className="probability-fill"
                          style={{ width: `${prob}%` }}
                        ></div>
                      </div>
                      <span className="probability-value">
                        {prob.toFixed(2)}%
                      </span>
                    </div>
                  )
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ============================================================ */}
      {/* Timestamp */}
      {/* ============================================================ */}
      <div className="result-footer">
        <p className="timestamp">
          ⏰ Prediction made: {new Date().toLocaleString()}
        </p>
      </div>
    </div>
  );
}

export default ResultCard;
