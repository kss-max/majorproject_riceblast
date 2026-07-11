/**
 * HISTORY PAGE
 * Shows all past predictions
 */

import React, { useState, useEffect } from "react";
import { getPredictionHistory, getErrorMessage } from "../services/api";
import "../styles/History.css";

function History() {
  const [predictions, setPredictions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    loadPredictions();
  }, []);

  const loadPredictions = async () => {
    try {
      setIsLoading(true);
      setError(null);
      const response = await getPredictionHistory();
      setPredictions(response.data.predictions || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  // Filter predictions
  const filteredPredictions =
    filter === "all"
      ? predictions
      : predictions.filter((p) => p.type === filter);

  return (
    <div className="history-page">
      <div className="container">
        <h1>📊 Prediction History</h1>
        <p className="page-intro">
          View all your past disease detection and risk assessment predictions.
        </p>

        {/* Filter */}
        <div className="filter-section">
          <button
            className={`filter-btn ${filter === "all" ? "active" : ""}`}
            onClick={() => setFilter("all")}
          >
            All Predictions
          </button>
          <button
            className={`filter-btn ${filter === "image" ? "active" : ""}`}
            onClick={() => setFilter("image")}
          >
            Image Only
          </button>
          <button
            className={`filter-btn ${filter === "environment" ? "active" : ""}`}
            onClick={() => setFilter("environment")}
          >
            With Environment
          </button>
        </div>

        {/* Loading State */}
        {isLoading && (
          <div className="loading">
            <span className="spinner"></span> Loading history...
          </div>
        )}

        {/* Error State */}
        {error && <div className="error-message">⚠️ {error}</div>}

        {/* Empty State */}
        {!isLoading && filteredPredictions.length === 0 && (
          <div className="empty-state">
            <p className="empty-icon">📭</p>
            <h3>No Predictions Found</h3>
            <p>Start by making a prediction to see history here.</p>
          </div>
        )}

        {/* Predictions List */}
        {!isLoading && filteredPredictions.length > 0 && (
          <div className="predictions-list">
            {filteredPredictions.map((prediction, index) => (
              <div key={index} className="prediction-item">
                <div className="prediction-header">
                  <h3>{prediction.disease}</h3>
                  <span className="prediction-type">
                    {prediction.type === "image" ? "📸 Image" : "📍 Environment"}
                  </span>
                </div>

                <div className="prediction-details">
                  <div className="detail-row">
                    <span className="label">Confidence:</span>
                    <span className="value">
                      {prediction.disease_confidence.toFixed(2)}%
                    </span>
                  </div>

                  {prediction.risk && (
                    <div className="detail-row">
                      <span className="label">Risk:</span>
                      <span className="value">{prediction.risk}</span>
                    </div>
                  )}

                  <div className="detail-row">
                    <span className="label">Source:</span>
                    <span className="value badge">{prediction.source}</span>
                  </div>

                  <div className="detail-row">
                    <span className="label">Date:</span>
                    <span className="value">
                      {new Date(prediction.timestamp).toLocaleString()}
                    </span>
                  </div>
                </div>

                {prediction.weather_data && (
                  <div className="prediction-weather">
                    <h4>🌍 Weather:</h4>
                    <div className="weather-mini">
                      <span>
                        Max: {prediction.weather_data.MaxT}°C | Min:{" "}
                        {prediction.weather_data.MinT}°C
                      </span>
                      <span>
                        RH: {prediction.weather_data.RH}% | RF:{" "}
                        {prediction.weather_data.RF}mm
                      </span>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Refresh Button */}
        {!isLoading && (
          <button className="btn btn-refresh" onClick={loadPredictions}>
            🔄 Refresh History
          </button>
        )}
      </div>
    </div>
  );
}

export default History;
