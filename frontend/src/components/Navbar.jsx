/**
 * NAVBAR COMPONENT
 * Navigation bar with links to all pages
 */

import React from "react";
import { Link, useLocation } from "react-router-dom";
import "../styles/Navbar.css";

function Navbar() {
  const location = useLocation();

  return (
    <nav className="navbar">
      <div className="navbar-container">
        {/* Logo */}
        <Link to="/" className="navbar-logo">
          <span className="logo-icon">🌾</span>
          Rice Blast Detection
        </Link>

        {/* Navigation Links */}
        <ul className="nav-menu">
          <li className="nav-item">
            <Link
              to="/"
              className={`nav-link ${location.pathname === "/" ? "active" : ""}`}
            >
              Home
            </Link>
          </li>
          <li className="nav-item">
            <Link
              to="/predict"
              className={`nav-link ${location.pathname === "/predict" ? "active" : ""}`}
            >
              Predict
            </Link>
          </li>
          <li className="nav-item">
            <Link
              to="/history"
              className={`nav-link ${location.pathname === "/history" ? "active" : ""}`}
            >
              History
            </Link>
          </li>
          <li className="nav-item">
            <Link
              to="/chat"
              className={`nav-link ${location.pathname === "/chat" ? "active" : ""}`}
            >
              Ask Expert
            </Link>
          </li>
        </ul>
      </div>
    </nav>
  );
}

export default Navbar;
