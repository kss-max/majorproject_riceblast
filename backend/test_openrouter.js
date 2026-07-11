// Simple OpenRouter API test
require('dotenv').config({ path: './.env' });
const axios = require('axios');

const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;
const OPENROUTER_API_URL = 'https://openrouter.ai/api/v1/chat/completions';

console.log('🧪 Testing OpenRouter API...\n');
console.log('Configuration:');
console.log(`  API Key: ${OPENROUTER_API_KEY ? '✅ Present' : '❌ Missing'}`);
console.log(`  URL: ${OPENROUTER_API_URL}`);
console.log(`  Model: grok-2\n`);

const testRequest = async () => {
  try {
    console.log('📤 Sending test request to OpenRouter...');
    
    const requestBody = {
      model: 'openai/gpt-3.5-turbo', // Using GPT-3.5 instead of grok-2
      messages: [
        {
          role: 'user',
          content: 'Say "Hello from OpenRouter" in exactly 3 words.'
        }
      ],
      temperature: 0.7,
      max_tokens: 50
    };

    console.log('\nRequest Body:');
    console.log(JSON.stringify(requestBody, null, 2));

    const startTime = Date.now();
    
    const response = await axios.post(OPENROUTER_API_URL, requestBody, {
      headers: {
        'Authorization': `Bearer ${OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'http://localhost:5000',
        'X-Title': 'Rice Blast Detection Test'
      },
      timeout: 30000
    });

    const elapsed = Date.now() - startTime;
    
    console.log(`\n✅ Success! (${elapsed}ms)`);
    console.log('\nResponse:');
    console.log(JSON.stringify(response.data, null, 2));
    
    if (response.data.choices && response.data.choices[0]) {
      console.log('\n📝 Message Content:');
      console.log(response.data.choices[0].message.content);
    }

  } catch (err) {
    console.error('\n❌ Error:');
    console.error(`  Message: ${err.message}`);
    
    if (err.response) {
      console.error(`  Status: ${err.response.status}`);
      console.error(`  Status Text: ${err.response.statusText}`);
      console.error(`  Response Body:`, JSON.stringify(err.response.data, null, 2));
    } else if (err.code) {
      console.error(`  Code: ${err.code}`);
    }
    
    process.exit(1);
  }
};

testRequest();
