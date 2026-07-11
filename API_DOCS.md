# 📡 API Documentation

## Base URL
```
http://localhost:5000
```

---

## Endpoints

### 1. Health Check
Check if API is running

**Endpoint:**
```
GET /
```

**Response (200 OK):**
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

## 2. Predict Disease & Risk

**Endpoint:**
```
POST /api/env/predict
```

**Content-Type:**
```
multipart/form-data
```

### Request

**Form Parameters:**

| Parameter | Type | Required | Description | Example |
|-----------|------|----------|-------------|---------|
| `file` | File | Yes | Rice leaf image (max 5MB, image format) | image.jpg |
| `latitude` | number | Yes | Geographic latitude | 28.7041 |
| `longitude` | number | Yes | Geographic longitude | 77.1025 |

**cURL Example:**
```bash
curl -X POST http://localhost:5000/api/env/predict \
  -H "Accept: application/json" \
  -F "file=@rice-leaf.jpg" \
  -F "latitude=28.7041" \
  -F "longitude=77.1025"
```

**JavaScript/Fetch Example:**
```javascript
const formData = new FormData();
formData.append('file', imageFile);
formData.append('latitude', '28.7041');
formData.append('longitude', '77.1025');

const response = await fetch('http://localhost:5000/api/env/predict', {
  method: 'POST',
  body: formData
});

const result = await response.json();
console.log(result);
```

**Python/Requests Example:**
```python
import requests

files = {'file': open('rice-leaf.jpg', 'rb')}
data = {
    'latitude': '28.7041',
    'longitude': '77.1025'
}

response = requests.post(
    'http://localhost:5000/api/env/predict',
    files=files,
    data=data
)

print(response.json())
```

---

### Responses

#### ✅ Response 1: BLAST Detected (200 OK)

When the image shows rice leaf blast disease:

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
  "all_probabilities": {
    "disease": {
      "Bacterial Leaf Blight": 0.55,
      "Bacterial Leaf Streak": 0.42,
      "Bacterial Panicle Blight": 0.43,
      "Leaf Blast": 95.88,
      "Brown Spot": 0.24,
      "Dead Heart": 0.48,
      "Downy Mildew": 0.22,
      "Hispa": 0.49,
      "Normal (Healthy)": 0.46,
      "Tungro": 0.83
    },
    "risk": {
      "Low Risk": 0,
      "Medium Risk": 0,
      "High Risk": 100
    }
  },
  "status": "success"
}
```

---

#### ✅ Response 2: HEALTHY (200 OK)

When the leaf is healthy:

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

---

#### ✅ Response 3: OTHER DISEASE (200 OK)

When it's a disease other than blast:

```json
{
  "disease": "Tungro",
  "disease_confidence": 95.88,
  "risk": "Not Applicable",
  "source": "Rule-Based",
  "message": "🔍 Detected: Tungro. The environmental model is trained specifically for Rice Blast. For other diseases, please consult agricultural experts.",
  "all_predictions": {
    "Bacterial Leaf Blight": 0.55,
    "Bacterial Leaf Streak": 0.42,
    "Bacterial Panicle Blight": 0.43,
    "Leaf Blast": 0.83,
    "Brown Spot": 0.24,
    "Dead Heart": 0.48,
    "Downy Mildew": 0.22,
    "Hispa": 0.49,
    "Normal (Healthy)": 0.46,
    "Tungro": 95.88
  },
  "status": "success"
}
```

---

#### ❌ Error Response 1: No File (400 Bad Request)

```json
{
  "status": "error",
  "message": "No image file provided"
}
```

---

#### ❌ Error Response 2: Missing Location (400 Bad Request)

```json
{
  "status": "error",
  "message": "Location coordinates (latitude, longitude) required for blast risk assessment"
}
```

---

#### ❌ Error Response 3: Invalid File (400 Bad Request)

```json
{
  "status": "error",
  "message": "Only image files are allowed"
}
```

---

#### ❌ Error Response 4: Server Error (500 Internal Server Error)

```json
{
  "status": "error",
  "message": "Hugging Face API Error: Connection timeout"
}
```

---

## Response Field Descriptions

### Top Level Fields

| Field | Type | Description |
|-------|------|-------------|
| `status` | string | "success" or "error" |
| `disease` | string | Detected disease name |
| `disease_confidence` | number | Confidence of disease detection (0-100) |
| `risk` | string | Risk level: "Low Risk", "Medium Risk", "High Risk", "Not Required", "Not Applicable" |
| `risk_confidence` | number | Confidence of risk prediction (0-100) |
| `source` | string | "Rule-Based" or "ML Model" |
| `message` | string | Human-readable explanation |
| `weather_data` | object | Weather information (if blast detected) |
| `all_probabilities` | object | All disease & risk probabilities |

### Weather Data Fields

| Field | Type | Unit | Description |
|-------|------|------|-------------|
| `MaxT` | number | °C | Maximum temperature |
| `MinT` | number | °C | Minimum temperature |
| `RH` | number | % | Relative Humidity |
| `RF` | number | mm | Rainfall |

---

## HTTP Status Codes

| Code | Meaning | Reason |
|------|---------|--------|
| 200 | OK | Prediction successful |
| 400 | Bad Request | Missing file, invalid coordinates, etc. |
| 422 | Unprocessable Entity | Invalid request format |
| 500 | Internal Server Error | API or database error |

---

## Rate Limiting & Performance

- **Timeout**: 30 seconds for image processing
- **File Size**: Max 5MB
- **Supported Formats**: JPG, PNG, GIF, WEBP
- **Response Time**: 5-15 seconds (depends on external API latency)

---

## External API Dependencies

### Hugging Face Image Model
- **Always called** for every request
- **Response Time**: 3-8 seconds
- **Accuracy**: 95%+ for rice leaf diseases

### OpenMeteo Weather API
- **Called only for BLAST predictions**
- **Response Time**: < 1 second
- **Availability**: 99.9% uptime

### Render ML Model
- **Called only for BLAST predictions**
- **Response Time**: 1-3 seconds
- **Risk Predictions**: Low, Medium, High

---

## Example Request/Response Flow

```
1. User uploads image: rice_leaf.jpg
   latitude: 28.7041
   longitude: 77.1025

2. Backend receives request
   ↓
3. Calls Hugging Face API
   ← Returns: Leaf Blast (95.88% confidence)
   ↓
4. Checks disease type
   → Is BLAST? YES → Continue
   ↓
5. Calls OpenMeteo API
   ← Returns: MaxT: 32.5°C, MinT: 26.3°C, RH: 92%, RF: 8.5mm
   ↓
6. Calls Render ML API
   ← Returns: High Risk (100% confidence)
   ↓
7. Returns combined response
   {
     "disease": "Rice Leaf Blast",
     "disease_confidence": 95.88,
     "risk": "High Risk",
     "risk_confidence": 100,
     "source": "ML Model",
     "weather_data": {...},
     "status": "success"
   }
```

---

## Testing with Postman

### Setup

1. Import collection (optional):
   - Method: POST
   - URL: {{BASE_URL}}/api/env/predict
   - Headers: Content-Type: multipart/form-data
   - Body: form-data
     - file: (File)
     - latitude: (Text)
     - longitude: (Text)

2. Set environment variable:
   - BASE_URL = http://localhost:5000

### Steps to Test

1. Open Postman
2. Create new POST request
3. Enter URL: `http://localhost:5000/api/env/predict`
4. Go to Body tab → Select "form-data"
5. Add:
   - file (Key) → Select file → Choose rice leaf image
   - latitude (Key) → Value: 28.7041
   - longitude (Key) → Value: 77.1025
6. Click "Send"
7. View response in "Body" tab

---

## Troubleshooting API Calls

### Issue: CORS Error
**Solution**: Ensure FRONTEND_URL in backend .env matches your frontend origin

### Issue: 400 Bad Request
**Solution**: 
- Check all required fields are present
- Image file is in correct format
- Coordinates are valid numbers

### Issue: 500 Internal Server Error
**Solution**:
- Check external API status (HF, OpenMeteo, Render)
- Verify MongoDB connection
- Check backend console logs

### Issue: Timeout (30 seconds)
**Solution**:
- External API might be slow
- Try again
- Check network connectivity

---

## Best Practices

✅ **DO:**
- Always send images in multipart/form-data
- Validate coordinates before sending
- Handle errors gracefully in frontend
- Cache responses to reduce API calls

❌ **DON'T:**
- Send raw image data as base64 in JSON (use multipart)
- Send multiple requests rapidly
- Hardcode API URLs in frontend code
- Ignore error responses

---

For more information, see:
- [README.md](README.md) - Setup & usage
- [QUICKSTART.md](QUICKSTART.md) - Quick start guide
- [PROJECT_PLAN.md](PROJECT_PLAN.md) - Architecture
