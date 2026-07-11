import React, { useState } from "react";
import { predictDiseaseAndRisk, getErrorMessage, savePredictionForChat } from "../services/api";
import ResultCard from "../components/ResultCard";
import "../styles/PredictDisease.css";

function PredictDisease() {
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [locationName, setLocationName] = useState("");
  const [N, setN] = useState("");
  const [P, setP] = useState("");
  const [K, setK] = useState("");
  const [useCurrentLocation, setUseCurrentLocation] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  // Image Upload
  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setImageFile(file);

      const reader = new FileReader();
      reader.onloadend = () => setImagePreview(reader.result);
      reader.readAsDataURL(file);
    }
  };

  // Get Location
  const handleGetCurrentLocation = () => {
    setIsLoading(true);

    if (!navigator.geolocation) {
      setError("Geolocation is not supported by your browser.");
      setIsLoading(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLatitude(position.coords.latitude.toFixed(4));
        setLongitude(position.coords.longitude.toFixed(4));
        setUseCurrentLocation(true);
        setError(null);
        setIsLoading(false);
      },
      () => {
        setError("Unable to get location. Please enable location access.");
        setIsLoading(false);
      }
    );
  };

  // Submit
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setResult(null);

    if (!imageFile) return setError("Please upload an image");
    if (!latitude || !longitude)
      return setError("Please enter or select location coordinates");

    try {
      setIsLoading(true);

      const response = await predictDiseaseAndRisk(
        imageFile,
        parseFloat(latitude),
        parseFloat(longitude),
        locationName,
        N,
        P,
        K
      );

      setResult(response.data);

      // Save prediction context for the RAG chatbot
      savePredictionForChat(response.data);

      setImageFile(null);
      setImagePreview(null);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="predict-page">
      <div className="container">
        <h1>🔬 Disease Detection & Risk Assessment</h1>
        <p className="page-intro">
          Upload a rice leaf image and provide your location to detect disease
          and assess blast risk.
        </p>

        {result && <ResultCard result={result} />}

        {!result && (
          <form className="prediction-form" onSubmit={handleSubmit}>
            
            {/* IMAGE UPLOAD */}
            <div className="form-section">
              <h2>📸 Step 1: Upload Leaf Image</h2>

              <div className="image-upload-container">
                {imagePreview ? (
                  <div className="image-preview">
                    <img src={imagePreview} alt="Leaf preview" />
                    <button
                      type="button"
                      className="btn-remove"
                      onClick={() => {
                        setImageFile(null);
                        setImagePreview(null);
                      }}
                    >
                      ✕ Remove
                    </button>
                  </div>
                ) : (
                  <label className="image-upload-label">
                    <div className="upload-icon">🖼️</div>
                    <p>Click to upload or drag and drop</p>
                    <p className="upload-hint">PNG, JPG up to 5MB</p>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageChange}
                      required
                    />
                  </label>
                )}
              </div>
            </div>

            {/* LOCATION */}
            <div className="form-section">
              <h2>📍 Step 2: Provide Your Location</h2>

              <div className="location-options">
                <div className="location-option">
                  <button
                    type="button"
                    className="btn btn-location"
                    onClick={handleGetCurrentLocation}
                    disabled={isLoading}
                  >
                    📍 Use Current Location
                  </button>

                  {useCurrentLocation && (
                    <p className="location-status">✅ Location obtained</p>
                  )}
                </div>

                <p className="or-text">OR</p>

                <div className="location-option">
                  <div className="input-group">
                    <label>Latitude</label>
                    <input
                      type="number"
                      step="0.0001"
                      value={latitude}
                      onChange={(e) => setLatitude(e.target.value)}
                    />
                  </div>

                  <div className="input-group">
                    <label>Longitude</label>
                    <input
                      type="number"
                      step="0.0001"
                      value={longitude}
                      onChange={(e) => setLongitude(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <div className="input-group" style={{ marginTop: '15px' }}>
                <label>City / State Name (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g., Vizag, Andhra Pradesh"
                  value={locationName}
                  onChange={(e) => setLocationName(e.target.value)}
                />
              </div>

              {latitude && longitude && (
                <p className="location-display">
                  📍 {latitude}, {longitude}
                </p>
              )}
            </div>

            {/* NPK INPUTS */}
            <div className="form-section">
              <h2>🧪 Step 3: Soil Nutrients (NPK in kg/ha)</h2>
              <div className="location-option" style={{ gap: '15px' }}>
                <div className="input-group">
                  <label>Nitrogen (N)</label>
                  <input
                    type="number"
                    placeholder="e.g. 120"
                    value={N}
                    onChange={(e) => setN(e.target.value)}
                  />
                </div>
                <div className="input-group">
                  <label>Phosphorus (P)</label>
                  <input
                    type="number"
                    placeholder="e.g. 40"
                    value={P}
                    onChange={(e) => setP(e.target.value)}
                  />
                </div>
                <div className="input-group">
                  <label>Potassium (K)</label>
                  <input
                    type="number"
                    placeholder="e.g. 60"
                    value={K}
                    onChange={(e) => setK(e.target.value)}
                  />
                </div>
              </div>
            </div>

            {/* ERROR */}
            {error && <div className="error-message">⚠️ {error}</div>}

            {/* SUBMIT */}
            <button
              type="submit"
              className="btn btn-submit"
              disabled={isLoading || !imageFile || !latitude || !longitude}
            >
              {isLoading ? "Analyzing..." : "🚀 Predict Disease & Risk"}
            </button>
          </form>
        )}

        {result && (
          <button
            className="btn btn-reset"
            onClick={() => {
              setResult(null);
              setImageFile(null);
              setImagePreview(null);
              setLatitude("");
              setLongitude("");
              setLocationName("");
              setN("");
              setP("");
              setK("");
            }}
          >
            ↺ Reset
          </button>
        )}
      </div>
    </div>
  );
}

export default PredictDisease;