import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

export const config = {
  port: parseInt(process.env.PORT || '4000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  isDevelopment: process.env.NODE_ENV === 'development',
  
  databaseUrl: process.env.DATABASE_URL || 'postgresql://USER:PASSWORD@localhost:5432/zeitplan?schema=public',
  
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET || 'default_jwt_access_secret_for_development_mode',
    refreshSecret: process.env.JWT_REFRESH_SECRET || 'default_jwt_refresh_secret_for_development_mode',
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  },
  
  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000', 10),
    maxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100', 10),
    authMaxRequests: parseInt(process.env.AUTH_RATE_LIMIT_MAX_REQUESTS || '20', 10),
  },

  calendar: {
    googleClientId: process.env.GOOGLE_CLIENT_ID || '',
    googleClientSecret: process.env.GOOGLE_CLIENT_SECRET || '',
    googleRedirectUri: process.env.GOOGLE_REDIRECT_URI || 'http://localhost:4000/api/v1/calendar/callback/google',
    outlookClientId: process.env.OUTLOOK_CLIENT_ID || '',
    outlookClientSecret: process.env.OUTLOOK_CLIENT_SECRET || '',
    outlookRedirectUri: process.env.OUTLOOK_REDIRECT_URI || 'http://localhost:4000/api/v1/calendar/callback/outlook',
  },

  ai: {
    provider: (process.env.AI_PROVIDER || (process.env.GEMINI_API_KEY ? 'gemini' : process.env.DEEPSEEK_API_KEY ? 'deepseek' : 'mock')) as 'mock' | 'deepseek' | 'gemini' | 'openai' | 'anthropic',
    geminiApiKey: process.env.GEMINI_API_KEY || '',
    geminiModel: process.env.AI_MODEL || 'gemini-3.8-flash',
    geminiFallbackModels: (process.env.GEMINI_FALLBACK_MODELS || 'gemini-3.5-flash,gemini-3.1-flash-lite').split(','),
    deepseekApiKey: process.env.DEEPSEEK_API_KEY || process.env.OPENAI_API_KEY || '',
    deepseekBaseUrl: process.env.DEEPSEEK_BASE_URL || 'https://integrate.api.nvidia.com/v1',
    deepseekModel: process.env.DEEPSEEK_MODEL || 'deepseek-ai/deepseek-v4-flash-0731',
    openaiApiKey: process.env.OPENAI_API_KEY || '',
    openaiBaseUrl: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
    anthropicApiKey: process.env.ANTHROPIC_API_KEY || '',
    model: process.env.AI_MODEL || 'gemini-3.8-flash',
  }
};
