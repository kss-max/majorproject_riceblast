/**
 * MAIN APP COMPONENT
 * Handles routing and main layout
 */

import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Navbar from "./components/Navbar";

// Import pages
import Home from "./pages/Home";
import PredictDisease from "./pages/PredictDisease";
import History from "./pages/History";
import Chat from "./pages/Chat";

// Import styles
import "./App.css";

function App() {
  return (
    <BrowserRouter>
      <div className="App">
        <Navbar />
        
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/predict" element={<PredictDisease />} />
          <Route path="/history" element={<History />} />
          <Route path="/chat" element={<Chat />} />
          
          {/* Catch all - redirect to home */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </BrowserRouter>
  );
}

export default App;
