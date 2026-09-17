import { LLMClient } from '../src/engines/ai/llm.client.js';

async function main() {
  console.log('Testing LLMClient.streamChat...');
  const tokens: string[] = [];
  const res = await LLMClient.streamChat({
    systemPrompt: 'You are Nivi AI.',
    messages: [{ role: 'user', content: 'Say hello and count to 3' }],
    onToken: (t) => {
      process.stdout.write(t);
      tokens.push(t);
    },
  });
  console.log('\n--- Final Text ---\n', res.text);
  console.log('Tokens received:', tokens.length);
}

main().catch(console.error);
