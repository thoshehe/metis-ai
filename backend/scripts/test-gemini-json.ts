import { config } from '../src/config/env.js';

async function testGeminiJson() {
  console.log('Testing callGeminiJson directly...');
  const model = config.ai.geminiModel || 'gemini-3.8-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

  const body = {
    contents: [
      {
        role: 'user',
        parts: [{ text: 'Return a JSON object with key "status" set to "OK".' }],
      },
    ],
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: 0.1,
      maxOutputTokens: 1000,
    },
  };

  const startTime = Date.now();
  console.log('Sending request to Gemini 3.8 with responseMimeType...');
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': config.ai.geminiApiKey,
      },
      body: JSON.stringify(body),
    });
    console.log(`Received status: ${res.status} ${res.statusText} in ${Date.now() - startTime}ms`);
    const json = await res.json();
    console.log('Response JSON:', JSON.stringify(json, null, 2));
  } catch (err: any) {
    console.error('Error in testGeminiJson:', err);
  }
}

testGeminiJson();
