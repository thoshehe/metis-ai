import { config } from '../src/config/env.js';

async function listModels() {
  const url = `${config.ai.deepseekBaseUrl.replace(/\/+$/, '')}/models`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${config.ai.deepseekApiKey}` },
  });
  console.log('Status:', res.status);
  const data: any = await res.json();
  const deepseekModels = (data.data || [])
    .filter((m: any) => m.id.toLowerCase().includes('deepseek'))
    .map((m: any) => m.id);
  console.log('Available DeepSeek models on NVIDIA:', deepseekModels);
}

listModels().catch(console.error);
