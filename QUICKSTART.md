# 🚀 Quick Start Guide

## Installation Steps (5 minutes)

### Step 1: Backend Setup
```bash
cd backend

# Install dependencies
npm install

# Create .env file (copy from .env.example and update values)
cp .env.example .env

# Start development server
npm run dev
```

Output should show:
```
╔════════════════════════════════════════════════════════╗
║  🌾 RICE BLAST DETECTION SYSTEM                       ║
║  Backend Server Running                              ║
║  🔌 Port: 5000                                        ║
║  🗄️  MongoDB: Connected                              ║
╚════════════════════════════════════════════════════════╝
```

---

### Step 2: Frontend Setup (in a new terminal)
```bash
cd frontend

# Install dependencies
npm install

# Create .env file
cp .env.example .env

# Start development server
npm start
```

This will open `http://localhost:3000` in your browser automatically.

---

## 🧪 Test API Endpoints

### 1. Health Check
```bash
curl http://localhost:5000/
```

Expected response:
```json
{
  "status": "success",
  "message": "🌾 Rice Blast Detection API is running",
  "version": "1.0.0",
  "endpoints": {
    "predict": "POST /api/env/predict",
    "health": "GET /"
  }
}
```

---

### 2. Prediction Endpoint (with Postman or cURL)

**Using cURL:**
```bash
curl -X POST http://localhost:5000/api/env/predict \
  -H "Accept: application/json" \
  -F "file=@/path/to/rice-leaf-image.jpg" \
  -F "latitude=28.7041" \
  -F "longitude=77.1025"
```

**Using Postman:**
1. Method: `POST`
2. URL: `http://localhost:5000/api/env/predict`
3. Headers: None (multipart will be set automatically)
4. Body → form-data:
   - `file` (type: File) → Select image file
   - `latitude` (type: Text) → `28.7041`
   - `longitude` (type: Text) → `77.1025`
5. Click "Send"

---

## 📍 Example Locations & Coordinates

For testing, use these real coordinates:

| Location | Latitude | Longitude |
|----------|----------|-----------|
| New Delhi, India | 28.7041 | 77.1025 |
| Mumbai, India | 19.0760 | 72.8777 |
| Bangalore, India | 12.9716 | 77.5946 |
| Kolkata, India | 22.5726 | 88.3639 |

---

## 🖼️ Test Images

You need a rice leaf image to test. You can:

1. **Download sample images** from:
   - [Kaggle Rice Blast Dataset](https://www.kaggle.com/)
   - [Google Images](https://images.google.com/) - Search "rice leaf blast"

2. **Use any rice/plant leaf image** - System will classify it

3. **Screenshot from the Hugging Face API documentation**:
   - Go to: https://koushiksaya-rice-model-image.hf.space/docs
   - Look at the example responses to get the JSON structure

---

## 🔍 Response Examples

### Example 1: BLAST Detected
```json
{
  "disease": "Rice Leaf Blast",
  "disease_confidence": 95.88,
  "risk": "High Risk",
  "risk_confidence": 100,
  "source": "ML Model",
  "message": "⚠️ HIGH RISK (100.0% confidence). Monitor conditions.",
  "weather_data": {
    "MaxT": 32.5,
    "MinT": 26.3,
    "RH": 92,
    "RF": 8.5
  },
  "status": "success"
}
```

### Example 2: HEALTHY
```json
{
  "disease": "Healthy",
  "disease_confidence": 99.5,
  "risk": "Not Required",
  "source": "Rule-Based",
  "message": "🌾 Your rice plant is HEALTHY! No blast risk detected from image analysis.",
  "status": "success"
}
```

### Example 3: OTHER DISEASE
```json
{
  "disease": "Tungro",
  "disease_confidence": 95.88,
  "risk": "Not Applicable",
  "source": "Rule-Based",
  "message": "🔍 Detected: Tungro. The environmental model is trained specifically for Rice Blast. For other diseases, please consult agricultural experts.",
  "status": "success"
}
```

---

## ✅ Checklist Before Deployment

- [ ] Backend `.env` configured with MongoDB URI
- [ ] Frontend `.env` configured with backend URL
- [ ] Both `npm install` completed
- [ ] Both servers running without errors
- [ ] Can upload image and get prediction
- [ ] Can see prediction history (if MongoDB connected)
- [ ] All API endpoints responding correctly

---

## 🆘 Common Issues & Solutions

### Issue 1: "Cannot POST /api/env/predict"
**Solution**: Ensure backend is running on port 5000

### Issue 2: "CORS Error"
**Solution**: Check FRONTEND_URL in backend `.env`

### Issue 3: "MongoDB connection failed"
**Solution**: 
- Ensure MongoDB is running
- Check MongoDB URI in `.env`
- For Atlas: verify IP whitelist

### Issue 4: "File upload error"
**Solution**: 
- File size must be < 5MB
- Must be image format (jpg, png, gif)
- Use form-data, not raw JSON

### Issue 5: "Hugging Face API timeout"
**Solution**:
- Check internet connection
- Verify HF_IMAGE_API URL is correct
- Try again (API might be loading)

---

## 🎬 Video Tutorial (Step-by-step)

1. **Backend**
   - Open terminal → Navigate to `backend`
   - Run `npm install`
   - Create `.env` with MongoDB URI
   - Run `npm run dev`
   - Should see server running message

2. **Frontend**
   - Open new terminal → Navigate to `frontend`
   - Run `npm install`
   - Run `npm start`
   - Browser opens automatically

3. **Test**
   - Upload a rice leaf image
   - Enter location
   - Click "Predict"
   - See results!

---

## 📊 What to Verify

1. ✅ Backend responds to health check
2. ✅ Frontend loads without errors
3. ✅ Can upload image
4. ✅ Prediction returns valid response
5. ✅ Result card displays correctly
6. ✅ Weather data shows (if blast detected)
7. ✅ History page lists predictions

---

## 🎉 You're All Set!

Your Rice Blast Detection System is now ready to use! 🌾

For detailed information, see:
- [`README.md`](README.md) - Full documentation
- [`PROJECT_PLAN.md`](PROJECT_PLAN.md) - Architecture details
