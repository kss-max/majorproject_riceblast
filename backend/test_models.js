require('dotenv').config();
const { GoogleGenerativeAI } = require('@google/generative-ai');

async function testModels() {
  try {
    // You must fetch the list using REST since the SDK's getGenerativeModel doesn't list them directly, 
    // or we can use the fetch API with the key.
    const apiKey = process.env.GEMINI_API_KEY;
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`);
    const data = await response.json();
    
    if (data.error) {
      console.error("API Error:", data.error.message);
      return;
    }
    
    console.log("=== AVAILABLE MODELS FOR YOUR KEY ===");
    const generateModels = data.models.filter(m => m.supportedGenerationMethods.includes("generateContent"));
    generateModels.forEach(m => console.log(m.name));
    console.log("=====================================");
  } catch (err) {
    console.error(err);
  }
}

testModels();
