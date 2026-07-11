# 🌾 Rice Blast Disease Detection System

A MERN (MongoDB, Express, React, Node.js) application that uses AI to detect rice blast disease from leaf images and assess environmental risk factors.

---

## 🎯 Features

✅ **Image-Based Disease Detection**
- Upload rice leaf images
- CNN model classifies into 10 paddy disease categories
- Confidence scores for each prediction

✅ **Conditional Environmental Analysis**
- Auto-fetches weather data from user location (OpenMeteo API - free, no key needed)
- ML model predicts risk: Low, Medium, or High
- **Smart logic**: Only analyzes environment for blast predictions

✅ **Prediction History**
- MongoDB stores all predictions
- Track trends over time
- Filter by prediction type

✅ **User-Friendly Interface**
- Clean, responsive React UI (CSS, no Tailwind)
- Real-time geolocation support
- Visual result cards with confidence bars

---

## 🏗️ Architecture

```
Frontend (React) → Backend (Express) → External APIs (HF, OpenMeteo, Render) & MongoDB
```

### Backend Endpoints
- `POST /api/env/predict` - Disease detection + risk assessment
- `GET /` - Health check

### External APIs
- **Hugging Face**: Image classification (10 disease categories)
- **OpenMeteo**: Weather data (free, no API key)
- **Render**: Environmental risk ML model

---

## 🚀 Setup Instructions

### Prerequisites
- **Node.js** 16+ 
- **MongoDB** (Atlas cloud or local)
- Git

### Step 1: Clone or Setup Project

```bash
cd c:\MAJORPROJECT\MAIN_MERGE
```

### Step 2: Backend Setup

#### 2.1 Install Dependencies
```bash
cd backend
npm install
```

#### 2.2 Create `.env` File
Copy `.env.example` to `.env` and update values:

```bash
cp .env.example .env
```

Edit `.env`:
```
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/rice-blast
HF_IMAGE_API=https://koushiksaya-rice-model-image.hf.space/predict
ENV_PREDICTION_API=https://ml-env.onrender.com/predict
FRONTEND_URL=http://localhost:3000
```

#### 2.3 Start Backend Server
```bash
# Development (with nodemon)
npm run dev

# OR production
npm start
```

✅ Backend running on `http://localhost:5000`

---

### Step 3: Frontend Setup

#### 3.1 Install Dependencies
```bash
cd frontend
npm install
```

#### 3.2 Create `.env` File
```bash
cp .env.example .env
```

Edit `.env`:
```
REACT_APP_API_URL=http://localhost:5000
```

#### 3.3 Start Frontend
```bash
npm start
```

✅ Frontend running on `http://localhost:3000`

---

## 📊 How to Use

### 1. Home Page
- Read about the system objectives
- Understand the disease and risk factors
- View workflow steps

### 2. Predict Page
- **Upload** a rice leaf image
- **Enter** location (use current location or manual coordinates)
- **Submit** for prediction
- View **disease** + **risk** + **confidence** + **weather data**

### 3. History Page
- View all past predictions
- Filter by type (image/environment)
- Track trends over time

---

## 🔧 Hybrid Logic Explained

```
┌─────────────────────────────────────┐
│  User uploads image + location       │
└──────────────┬──────────────────────┘
               │
               ▼
        ┌─────────────────┐
        │  Classify Image │ (Hugging Face)
        │  Into 10 Classes │
        └────────┬────────┘
                 │
                 ▼
    ┌────────────────────────────┐
    │ What's the disease?         │
    └────────────────────────────┘
         │          │          │
         ▼          ▼          ▼
     HEALTHY    BLAST      OTHER
        │          │          │
        ▼          ▼          ▼
   Not Req'd   CONTINUE   Not App.
              (STEP 2)
                 │
                 ▼
        ┌──────────────────┐
        │ Fetch Weather    │ (OpenMeteo)
        │ from Location    │
        └────────┬─────────┘
                 │
                 ▼
        ┌──────────────────┐
        │ Assess Risk      │ (Render ML)
        │ Low/Med/High     │
        └────────┬─────────┘
                 │
                 ▼
        ┌──────────────────┐
        │ Return Results   │
        │ Disease + Risk   │
        └──────────────────┘
```

**Why This Design?**
- ✅ **Performance**: Only calls environment API for blast predictions
- ✅ **Accuracy**: Environment model only trained for blast
- ✅ **Intelligence**: Conditional execution based on disease type

---

## 📁 Project Structure

```
MAIN_MERGE/
├── backend/
│   ├── controllers/
│   │   ├── envController.js (Conditional hybrid logic)
│   │   └── imageController.js
│   ├── routes/
│   │   └── envRoutes.js
│   ├── models/
│   │   └── Prediction.js (MongoDB schema)
│   ├── server.js (Express entry point)
│   ├── package.json
│   └── .env.example
│
├── frontend/
│   ├── public/
│   │   └── index.html
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Home.jsx (Objectives)
│   │   │   ├── PredictDisease.jsx (Main prediction)
│   │   │   └── History.jsx (Past predictions)
│   │   ├── components/
│   │   │   ├── Navbar.jsx
│   │   │   └── ResultCard.jsx
│   │   ├── services/
│   │   │   └── api.js (Axios calls)
│   │   ├── styles/
│   │   │   ├── App.css (Global)
│   │   │   ├── Navbar.css
│   │   │   ├── Home.css
│   │   │   ├── PredictDisease.css
│   │   │   ├── ResultCard.css
│   │   │   └── History.css
│   │   ├── App.jsx
│   │   └── index.js
│   ├── package.json
│   └── .env.example
│
└── PROJECT_PLAN.md
```

---

## 🎤 What to Say in VIVA

**Evaluator:** "How does your system work?"

**Your Answer:**
```
"Our system implements a CONDITIONAL HYBRID approach:

1. First, we use a CNN model (Hugging Face) to classify 
   the rice leaf disease into 10 categories.

2. Based on the image prediction, we apply conditional logic:
   - If HEALTHY → No further analysis needed
   - If OTHER DISEASE → Return that disease (env model not applicable)
   - If BLAST DETECTED → We proceed to environmental analysis

3. For BLAST predictions ONLY, we:
   - Automatically fetch weather data (OpenMeteo API)
   - Send environmental parameters to our ML model (Render)
   - Get risk level (Low/Medium/High) with confidence

WHY THIS APPROACH?
- The environmental model is trained SPECIFICALLY for blast
- Calling it for other diseases would give unreliable results
- This conditional execution optimizes performance
- It's scientifically accurate and production-ready
```

---

## 🔑 Key Technologies

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, React Router, Axios |
| Backend | Node.js, Express, Multer |
| Database | MongoDB + Mongoose |
| ML Models | Hugging Face, Render |
| Weather | OpenMeteo (Free API) |
| Styling | CSS (No Tailwind) |

---

## 📦 Dependencies

### Backend
```json
{
  "express": "^4.18.2",
  "mongoose": "^7.0.0",
  "axios": "^1.6.0",
  "multer": "^1.4.5-lts.1",
  "cors": "^2.8.5",
  "dotenv": "^16.0.3"
}
```

### Frontend
```json
{
  "react": "^18.2.0",
  "react-dom": "^18.2.0",
  "react-router-dom": "^6.8.0",
  "axios": "^1.3.0"
}
```

---

## 🧪 Testing

### Test Backend Endpoints

1. **Health Check**
```bash
curl http://localhost:5000
```

2. **Predict Endpoint** (using curl/Postman)
```bash
curl -X POST http://localhost:5000/api/env/predict \
  -F "file=@path/to/image.jpg" \
  -F "latitude=28.7041" \
  -F "longitude=77.1025"
```

---

## 🌐 Deployment

### Backend (Render, Heroku, or similar)
1. Push to GitHub
2. Connect repository to Render/Heroku
3. Set environment variables
4. Deploy

### Frontend (Vercel, Netlify)
1. Build: `npm run build`
2. Deploy build folder to Vercel/Netlify

---

## 🐛 Troubleshooting

### MongoDB Connection Failed
- Ensure MongoDB service is running
- Check `MONGODB_URI` in `.env`
- For Atlas, verify IP whitelist

### Image Upload Not Working
- Check file size (max 5MB)
- Verify file is image format
- Check CORS settings in backend

### Location Not Fetching
- Enable location permissions in browser
- Check OpenMeteo API availability
- Verify latitude/longitude format

### Models Not Responding
- Check external API URLs in `.env`
- Verify network connectivity
- Check API rate limits

---

## 📝 License

MIT License - Free to use for educational purposes

---

## 👨‍💼 Author

Created as a capstone project for Agricultural Technology

---

## 📞 Support

For issues or questions:
1. Check troubleshooting section
2. Review PROJECT_PLAN.md for architecture details
3. Check API documentation for external services

---

## ✨ Future Enhancements

- [ ] User authentication & login
- [ ] Email notifications for high-risk predictions
- [ ] Mobile app (React Native)
- [ ] Batch prediction for multiple images
- [ ] Custom rule configuration
- [ ] Real-time monitoring dashboard
- [ ] SMS alerts for farmers
- [ ] Multiple language support

---

**Happy farming! 🌾**
