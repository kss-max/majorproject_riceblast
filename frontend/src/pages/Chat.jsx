import React, { useState, useRef, useEffect } from "react";
import { askChatQuestion } from "../services/api";

function Chat() {
  const [question, setQuestion] = useState("");
  const [chatHistory, setChatHistory] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [predictionContext, setPredictionContext] = useState(null);
  const chatEndRef = useRef(null);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatHistory, isLoading]);

  // Load prediction context from localStorage if available
  useEffect(() => {
    try {
      const stored = localStorage.getItem("lastPrediction");
      if (stored) {
        const parsed = JSON.parse(stored);
        setPredictionContext({
          disease: parsed.disease,
          risk: parsed.risk,
          npk: parsed.soil_data ? {
            N: parsed.soil_data.N,
            P: parsed.soil_data.P,
            K: parsed.soil_data.K,
          } : null,
        });
      }
    } catch (e) {
      // Ignore parse errors
    }
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!question.trim()) return;

    const userMsg = { role: "user", content: question };
    setChatHistory((prev) => [...prev, userMsg]);
    setQuestion("");
    setIsLoading(true);

    try {
      const response = await askChatQuestion(userMsg.content, predictionContext);
      const aiMsg = {
        role: "ai",
        content: response.data.answer,
        sources: response.data.sources,
        sourceTitles: response.data.sourceTitles,
        chunks_used: response.data.chunks_used,
        retrieval_scores: response.data.retrieval_scores,
      };
      setChatHistory((prev) => [...prev, aiMsg]);
    } catch (error) {
      setChatHistory((prev) => [
        ...prev,
        { role: "error", content: "Failed to connect to the Agricultural Expert API. Please check if the backend is running." },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const clearContext = () => {
    setPredictionContext(null);
    localStorage.removeItem("lastPrediction");
  };

  // Suggested questions
  const suggestions = [
    "What is the best fungicide for severe rice blast?",
    "How does nitrogen affect blast severity?",
    "What are the recommended NPK ratios for rice?",
    "How does humidity influence rice blast development?",
    "What resistant varieties are available for rice blast?",
  ];

  return (
    <div className="container" style={{ maxWidth: "850px", marginTop: "40px", padding: "20px" }}>
      <h1>💬 Ask the Agricultural Expert</h1>
      <p style={{ color: "#64748b", marginBottom: "15px" }}>
        Ask any question about rice blast management, fungicide sprays, or fertilizers.
        Our AI expert answers using knowledge <strong>strictly extracted from published research papers</strong>.
      </p>

      {/* Prediction Context Banner */}
      {predictionContext && (
        <div style={{
          backgroundColor: "#f0fdf4",
          border: "1px solid #bbf7d0",
          borderRadius: "8px",
          padding: "12px 16px",
          marginBottom: "15px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}>
          <div>
            <span style={{ fontWeight: "600", color: "#166534" }}>🔗 Context from last prediction:</span>{" "}
            <span style={{ color: "#15803d" }}>
              {predictionContext.disease}
              {predictionContext.risk && predictionContext.risk !== "Not Required" && predictionContext.risk !== "Not Applicable"
                ? ` | ${predictionContext.risk}`
                : ""}
              {predictionContext.npk ? ` | NPK: ${predictionContext.npk.N}/${predictionContext.npk.P}/${predictionContext.npk.K}` : ""}
            </span>
          </div>
          <button
            onClick={clearContext}
            style={{
              background: "none",
              border: "1px solid #bbf7d0",
              borderRadius: "4px",
              cursor: "pointer",
              padding: "4px 8px",
              color: "#166534",
              fontSize: "0.8rem",
            }}
          >
            ✕ Clear
          </button>
        </div>
      )}

      <div style={{
        backgroundColor: "#ffffff",
        border: "1px solid #e2e8f0",
        borderRadius: "8px",
        height: "500px",
        display: "flex",
        flexDirection: "column",
        boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.1)"
      }}>
        
        {/* Chat History */}
        <div style={{ flex: 1, overflowY: "auto", padding: "20px", display: "flex", flexDirection: "column", gap: "15px" }}>
          {chatHistory.length === 0 ? (
            <div style={{ margin: "auto", color: "#94a3b8", textAlign: "center", maxWidth: "500px" }}>
              <span style={{ fontSize: "3rem" }}>🌾</span>
              <p style={{ marginBottom: "20px" }}>Type your question below or try a suggestion:</p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", justifyContent: "center" }}>
                {suggestions.map((s, i) => (
                  <button
                    key={i}
                    onClick={() => setQuestion(s)}
                    style={{
                      backgroundColor: "#f1f5f9",
                      border: "1px solid #e2e8f0",
                      borderRadius: "16px",
                      padding: "6px 12px",
                      fontSize: "0.8rem",
                      cursor: "pointer",
                      color: "#475569",
                      transition: "all 0.2s",
                    }}
                    onMouseOver={(e) => { e.target.style.backgroundColor = "#e2e8f0"; }}
                    onMouseOut={(e) => { e.target.style.backgroundColor = "#f1f5f9"; }}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            chatHistory.map((msg, idx) => (
              <div key={idx} style={{
                alignSelf: msg.role === "user" ? "flex-end" : "flex-start",
                backgroundColor: msg.role === "user" ? "#16a34a" : msg.role === "error" ? "#fef2f2" : "#f1f5f9",
                color: msg.role === "user" ? "#ffffff" : msg.role === "error" ? "#ef4444" : "#1e293b",
                padding: "12px 16px",
                borderRadius: "8px",
                maxWidth: "85%"
              }}>
                <div style={{ whiteSpace: "pre-wrap", lineHeight: "1.6" }}>{msg.content}</div>
                {msg.sources && msg.sources.length > 0 && (
                  <div style={{
                    marginTop: "10px",
                    fontSize: "0.8rem",
                    color: "#64748b",
                    borderTop: "1px solid #cbd5e1",
                    paddingTop: "8px"
                  }}>
                    <strong>📄 Sources:</strong> {msg.sources.join(", ")}
                    {msg.chunks_used && (
                      <span style={{ marginLeft: "10px", color: "#94a3b8" }}>
                        ({msg.chunks_used} chunks used)
                      </span>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
          {isLoading && (
            <div style={{
              alignSelf: "flex-start",
              backgroundColor: "#f1f5f9",
              padding: "12px 16px",
              borderRadius: "8px",
              color: "#64748b",
              display: "flex",
              alignItems: "center",
              gap: "8px",
            }}>
              <span className="loading-dots">Searching research papers and analyzing</span> 🔍
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Input Box */}
        <form onSubmit={handleSubmit} style={{
          borderTop: "1px solid #e2e8f0",
          padding: "15px",
          display: "flex",
          gap: "10px",
          backgroundColor: "#f8fafc",
          borderBottomLeftRadius: "8px",
          borderBottomRightRadius: "8px"
        }}>
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="E.g., What is the best fungicide for severe blast?"
            style={{
              flex: 1,
              padding: "12px",
              border: "1px solid #cbd5e1",
              borderRadius: "6px",
              fontSize: "1rem",
              outline: "none",
              transition: "border-color 0.2s",
            }}
            onFocus={(e) => { e.target.style.borderColor = "#16a34a"; }}
            onBlur={(e) => { e.target.style.borderColor = "#cbd5e1"; }}
            disabled={isLoading}
          />
          <button 
            type="submit" 
            disabled={isLoading || !question.trim()}
            style={{
              backgroundColor: "#16a34a",
              color: "white",
              border: "none",
              padding: "0 20px",
              borderRadius: "6px",
              cursor: isLoading || !question.trim() ? "not-allowed" : "pointer",
              fontWeight: "600",
              opacity: isLoading || !question.trim() ? 0.7 : 1,
              transition: "opacity 0.2s",
            }}
          >
            Ask
          </button>
        </form>
      </div>
    </div>
  );
}

export default Chat;
