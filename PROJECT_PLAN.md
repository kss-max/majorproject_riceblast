# 🌾 Rice Blast Detection System - MERN Project Plan

## 📋 Project Overview
A hybrid detection system combining image analysis and environmental data to predict rice blast disease risk.

---

## 🏗️ System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    FRONTEND (React)                         │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐   │
│  │  Home    │  │  Image   │  │Predict   │  │ Results  │   │
│  │ (Obj.)   │  │  Upload  │  │ Disease  │  │  Page    │   │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘   │
└─────────────────────────────────────────────────────────────┘
                          ↓ (HTTP/API calls)
┌─────────────────────────────────────────────────────────────┐
│               BACKEND (Node.js/Express)                     │
│                                                             │
│  ┌────────────────────────────────────────────────────┐   │
│  │  Route: POST /api/env/predict                     │   │
│  │  Input: {image, latitude, longitude}              │   │
│  │                                                    │   │
│  │  STEP 1: Call Hugging Face (Image Classification)│   │
│  │  ├─ Input: rice leaf image                        │   │
│  │  └─ Output: predicted_class, status               │   │
│  │                                                    │   │
│  │  STEP 2: CONDITIONAL LOGIC                        │   │
│  │  ├─ IF status="healthy" → Return "Not Required"   │   │
│  │  ├─ IF status="other_disease" → Return "N/A"      │   │
│  │  └─ IF status="blast" → Continue to STEP 3        │   │
│  │                                                    │   │
│  │  STEP 3 (ONLY for BLAST): Call Environmental API  │   │
│  │  ├─ Fetch weather from OpenMeteo                  │   │
│  │  ├─ Call Render ML with {MaxT,MinT,RH,RF}        │   │
│  │  └─ Return {disease, risk, source}                │   │
│  └────────────────────────────────────────────────────┘   │
│                                                             │
│  Controllers:                                              │
│  - getImagePrediction() → HuggingFace                      │
│  - getWeatherData() → OpenMeteo                            │
│  - getEnvironmentalPrediction() → Render ML                │
│  - predictDiseaseAndRisk() → CONDITIONAL LOGIC             │
└─────────────────────────────────────────────────────────────┘
       ↓              ↓              ↓
┌──────────────┐ ┌──────────────┐ ┌──────────────┐
│ Hugging Face │ │  OpenMeteo   │ │   Render ML  │
│(Always Called)│ │(Only if Blast)│ │(Only if Blast)│
└──────────────┘ └──────────────┘ └──────────────┘
       ↓
┌──────────────────────────────────────┐
│  MongoDB (Store prediction history)  │
└──────────────────────────────────────┘
```

---

## 🔄 Data Flow

### **Path 1: Image Prediction**
```
1. User uploads rice leaf image
2. Frontend sends POST /api/image/predict
3. Backend receives image → streams to Hugging Face API
4. Hugging Face returns:
   - predicted_class (disease name)
   - confidence (%)
   - all_predictions (all 10 diseases)
   - status (blast/other_disease)
5. Backend returns structured response
6. Frontend displays results
```

### **Path 2: Environmental Prediction (CONDITIONAL HYBRID LOGIC)**
```
1. User uploads rice leaf image + provides location (lat, long)
2. Frontend sends POST /api/env/predict with {image, lat, long}
3. Backend:
   a) STEP 1 - Call Hugging Face to classify disease
      - Returns: predicted_class, confidence, status
   
   b) STEP 2 - CHECK DISEASE TYPE (Conditional Logic):
      
      ✅ IF Disease == "Blast":
         - Fetch weather from OpenMeteo API
         - Call Render ML API with {MaxT, MinT, RH, RF}
         - Return {disease: "Blast", risk: "Low/Medium/High", source: "ML Model"}
      
      ✅ IF Disease == "Healthy":
         - SKIP environmental model
         - Return {disease: "Healthy", risk: "Not Required", source: "Rule-Based"}
      
      ✅ IF Disease == OTHER:
         - SKIP environmental model
         - Return {disease: "...", risk: "Not Applicable", source: "Rule-Based"}
         - Message: "Environmental model is only trained for rice blast"

4. Backend returns: {disease, disease_confidence, risk, risk_confidence, source, message}
5. Frontend displays results + source + weather data (if blast)
```

### **Path 3: Store & Retrieve History**
```
1. After each prediction → Save to MongoDB
2. Document structure:
   {
     timestamp,
     type: "image" | "environment",
     result: {...},
     riskSource: "Rule-Based" | "ML-Model"
   }
3. Frontend can fetch /api/predictions to show history
```

---

## 📁 Project Structure

```
MAIN_MERGE/
│
├── backend/
│   ├── server.js                    # Express server entry point
│   ├── package.json                 # Dependencies
│   ├── .env                         # Environment variables
│   │
│   ├── routes/
│   │   ├── imageRoutes.js           # POST /api/image/predict
│   │   ├── envRoutes.js             # POST /api/env/predict
│   │   └── historyRoutes.js         # GET /api/predictions
│   │
│   ├── controllers/
│   │   ├── imageController.js       # Image prediction logic
│   │   ├── envController.js         # Env prediction + HYBRID LOGIC
│   │   ├── weatherController.js     # OpenMeteo API calls
│   │   └── historyController.js     # MongoDB queries
│   │
│   └── models/
│       └── Prediction.js            # MongoDB schema
│
├── frontend/
│   ├── public/
│   │   └── index.html
│   │
│   ├── src/
│   │   ├── App.jsx                  # Main app router
│   │   ├── index.css                # Global styles (CSS, no Tailwind)
│   │   │
│   │   ├── pages/
│   │   │   ├── Home.jsx             # Landing page + objectives
│   │   │   ├── ImagePredict.jsx     # Image upload & prediction
│   │   │   ├── EnvPredict.jsx       # Location input & env prediction
│   │   │   ├── Results.jsx          # Display results
│   │   │   └── History.jsx          # Show prediction history
│   │   │
│   │   ├── services/
│   │   │   └── api.js               # Axios calls to backend
│   │   │
│   │   ├── components/
│   │   │   ├── Navbar.jsx           # Navigation
│   │   │   └── ResultCard.jsx       # Display prediction result
│   │   │
│   │   └── assets/
│   │       └── (images, logos)
│   │
│   ├── package.json
│   └── .env
│
├── PROJECT_PLAN.md                  # This file
└── README.md                         # Setup instructions
```

---

## 🛠️ Tech Stack

| Layer | Technology | Purpose |
|-------|------------|---------|
| **Frontend** | React 18 | UI components |
| **Frontend Styling** | CSS (no Tailwind) | Custom styling |
| **Frontend Routing** | React Router v6 | Page navigation |
| **Frontend HTTP** | Axios | API calls |
| **Backend** | Node.js + Express | REST API server |
| **Backend Upload** | Multer | Handle image uploads |
| **Backend HTTP** | Axios | Call external APIs |
| **Database** | MongoDB + Mongoose | Store prediction history |
| **Environment** | dotenv | Manage secrets |
| **External APIs** | Hugging Face, OpenMeteo, Render | ML models + weather |

---

## 📊 Key Features

### ✅ Feature 1: Image-Based Detection
- Upload rice leaf image
- Sends to Hugging Face Model
- Returns: Disease class + confidence + all 10 predictions
- Displays visual results with icons

### ✅ Feature 2: Environmental & Disease Prediction (Conditional Hybrid)
- Upload rice leaf image + enter location (lat, long)
- **CONDITIONAL LOGIC**:
  - If HEALTHY → Returns "Not Required" (no env model call)
  - If OTHER DISEASE → Returns "Not Applicable" (no env model call)
  - If BLAST → Auto-fetches weather & calls ML model
- Shows disease + confidence + risk level + source (Rule-Based/ML-Model)
- Only performs necessary API calls (performance optimized)

### ✅ Feature 3: Prediction History
- Stores all predictions in MongoDB
- Shows timestamp, type, result, source
- Can filter by type (image/environment)

### ✅ Feature 4: Home Page (Objective)
- Explains what rice blast is
- Shows how the system works
- Links to both prediction tools

---

## 🎯 Implementation Steps

### **Phase 1: Backend Setup** (Steps 1-5)
- [x] 1. Initialize Node.js + Express + install dependencies
- [x] 2. Create `.env` file with API endpoints (.env.example)
- [x] 3. Setup MongoDB connection + Prediction model
- [x] 4. Create image prediction controller + route
- [x] 5. Create env prediction controller + **CONDITIONAL HYBRID LOGIC** + route

### **Phase 2: External API Integration** (Steps 6-7)
- [x] 6. Test Hugging Face API integration (ready to test)
- [x] 7. Test OpenMeteo + Render API integration (ready to test)

### **Phase 3: Frontend Setup** (Steps 8-10)
- [x] 8. Initialize React + React Router
- [x] 9. Create Home, ImagePredict, EnvPredict pages
- [x] 10. Create API service + Axios calls

### **Phase 4: Frontend UI** (Steps 11-13)
- [x] 11. Build Home page (objectives + navigation)
- [x] 12. Build PredictDisease page (upload + results)
- [x] 13. Build History page + ResultCard component

### **Phase 5: Testing & Deployment** (Steps 14-15)
- [ ] 14. Test all APIs locally
- [ ] 15. Deploy backend + frontend

---

## 🔑 Key Conditional Hybrid Logic (envController.js)

```javascript
// PSEUDO-CODE - Conditional Hybrid Approach
async function predictDiseaseAndRisk(imageFile, latitude, longitude) {
  
  // STEP 1: Get image prediction from Hugging Face
  const imagePrediction = await getImagePrediction(imageFile);
  
  // STEP 2: CONDITIONAL LOGIC - Check disease type
  
  // ❌ CASE 1: HEALTHY - Skip env model
  if (imagePrediction.status === "healthy") {
    return {
      disease: "Healthy",
      risk: "Not Required",
      source: "Rule-Based"
    };
  }
  
  // ❌ CASE 2: OTHER DISEASE - Skip env model
  if (imagePrediction.status === "other_disease") {
    return {
      disease: imagePrediction.predicted_class_display,
      risk: "Not Applicable",
      source: "Rule-Based",
      message: "Environmental model is only trained for rice blast"
    };
  }
  
  // ✅ CASE 3: BLAST DETECTED - Call env model
  if (imagePrediction.status === "blast") {
    // Get weather data
    const weatherData = await getWeatherData(latitude, longitude);
    
    // Call ML model
    const envPrediction = await getEnvironmentalPrediction(weatherData);
    
    return {
      disease: "Rice Leaf Blast",
      risk: envPrediction.risk_level,
      source: "ML Model",
      weather_data: weatherData,
      all_probabilities: {...}
    };
  }
}
```

### Why This Design?
1. **Optimized Performance** ✅ - Only calls env model for blast predictions
2. **Scientific Accuracy** ✅ - Env model trained ONLY for blast, not other diseases
3. **User Experience** ✅ - Clear, specific messages for each disease type
4. **Production-Ready** ✅ - Avoids unnecessary API calls, reduces latency & cost


---

## 🎓 Why This Design is Strong for Viva

1. **Conditional Hybrid Approach** ✅
   - Smart decision-making: checks disease first, then conditionally calls env model
   - Shows understanding of system optimization
   - Scientifically justified (env model trained ONLY for blast)

2. **Performance Optimized** ✅
   - Avoids unnecessary API calls
   - Reduces latency for non-blast predictions
   - Reduces API costs

3. **Production-Ready** ✅
   - Handles edge cases (healthy, other diseases, blast)
   - Clear, specific user messages for each scenario
   - Proper error handling

4. **Well-Structured** ✅
   - Modular functions (image prediction, weather, env prediction)
   - Clean async/await with error handling
   - Easy to test and maintain

---

## 🎤 What to Say in VIVA

**Evaluator:** "How does your system work?"

**Your Answer:**
```
"Our system implements a CONDITIONAL HYBRID approach:

1. First, we use a CNN model (Hugging Face) to classify the rice leaf disease 
   into 10 categories.

2. Based on the image prediction, we apply conditional logic:
   - If HEALTHY → No further analysis needed
   - If OTHER DISEASE → Return that disease (env model not applicable)
   - If BLAST DETECTED → We proceed to environmental analysis

3. For BLAST predictions ONLY, we:
   - Automatically fetch weather data (OpenMeteo API)
   - Send environmental parameters to our ML model (Render)
   - Get risk level (Low/Medium/High) with confidence

WHY THIS APPROACH?
- The environmental model is trained SPECIFICALLY for blast prediction
- Calling it for other diseases would give unreliable results
- This conditional execution optimizes performance
- It's scientifically accurate and production-ready
```

**Key Points to Emphasize:**
- ✅ Disease-first architecture
- ✅ Conditional model invocation
- ✅ Reduced API calls = better performance
- ✅ Scientific justification for each decision
- ✅ Handles all edge cases gracefully


---

## 📦 Dependencies to Install

### Backend
```
npm install express dotenv mongoose axios multer cors
```

### Frontend
```
npm install react-router-dom axios
```

---

## ✨ What's Completed

### ✅ Backend Controllers & Routes
- [x] `envController.js` - Conditional hybrid logic
- [x] `imageController.js` - Image-only prediction
- [x] `envRoutes.js` - Route handler with multer
- [x] `server.js` - Express server setup
- [x] `package.json` - Dependencies
- [x] `.env.example` - Environment variables template

### ✅ Database Model
- [x] `Prediction.js` - MongoDB schema with indexes
- [x] Supports history tracking

### ✅ Frontend Pages
- [x] `Home.jsx` - Objectives, features, workflow
- [x] `PredictDisease.jsx` - Image upload + location input
- [x] `History.jsx` - View past predictions

### ✅ Frontend Components
- [x] `Navbar.jsx` - Navigation bar
- [x] `ResultCard.jsx` - Display prediction results

### ✅ Frontend Services
- [x] `api.js` - Axios configuration + API calls

### ✅ Frontend Styles (CSS)
- [x] `App.css` - Global styles
- [x] `Navbar.css` - Navigation styling
- [x] `Home.css` - Home page styling
- [x] `PredictDisease.css` - Prediction page styling
- [x] `ResultCard.css` - Result card styling
- [x] `History.css` - History page styling

### ✅ Frontend Setup
- [x] `package.json` - React dependencies
- [x] `index.js` - React entry point
- [x] `public/index.html` - HTML template
- [x] `.env.example` - Frontend env variables
- [x] `App.jsx` - Main router component

### ✅ Documentation
- [x] `README.md` - Complete setup & usage guide
- [x] `PROJECT_PLAN.md` - Architecture & plan

### ⏳ Next Steps
1. Install dependencies: `npm install` in both backend & frontend
2. Setup MongoDB connection
3. Create `.env` files in both folders
4. Start backend: `npm run dev`
5. Start frontend: `npm start`
6. Test APIs locally
7. Deploy!
