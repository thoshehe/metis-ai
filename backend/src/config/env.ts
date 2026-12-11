import dotenv from 'dotenv';

dotenv.config();

export const KNOWN_INSECURE_JWT_SECRETS = new Set<string>([
  'default_jwt_access_secret_for_development_mode',
  'default_jwt_refresh_secret_for_development_mode',
  'placeholder_redacted',
  'placeholder_redacted',
  'replace_with_a_strong_random_access_secret',
  'replace_with_a_strong_random_refresh_secret',
]);

const WEAK_SECRET_PATTERNS = [
  /^change[-_]?me/i,
  /^replace[-_]?with/i,
  /^your[-_]/i,
  /^dev[-_]?secret/i,
  /^test[-_]?secret/i,
  /^default[-_]/i,
  /^secret$/i,
  /^password/i,
];

const MIN_PRODUCTION_JWT_SECRET_LENGTH = 32;

export function validateProductionJwtSecret(value: string | undefined, varName: string): string {
  const trimmed = (value || '').trim();
  if (!trimmed) {
    throw new Error(`Invalid production configuration: ${varName} is required and cannot be empty.`);
  }
  if (trimmed.length < MIN_PRODUCTION_JWT_SECRET_LENGTH) {
    throw new Error(
      `Invalid production configuration: ${varName} must be at least ${MIN_PRODUCTION_JWT_SECRET_LENGTH} characters.`
    );
  }
  if (
    KNOWN_INSECURE_JWT_SECRETS.has(trimmed) ||
    WEAK_SECRET_PATTERNS.some((pattern) => pattern.test(trimmed))
  ) {
    throw new Error(
      `Invalid production configuration: ${varName} must not use a known development default or placeholder value.`
    );
  }
  return trimmed;
}

export function parseAllowedOrigins(raw?: string): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0 && origin !== '*');
}

export function buildConfig(env: NodeJS.ProcessEnv = process.env) {
  const nodeEnv = env.NODE_ENV || 'development';
  const isProduction = nodeEnv === 'production';
  const isDevelopment = nodeEnv === 'development';

  const accessSecret = isProduction
    ? validateProductionJwtSecret(env.JWT_ACCESS_SECRET, 'JWT_ACCESS_SECRET')
    : (env.JWT_ACCESS_SECRET || '').trim() || 'default_jwt_access_secret_for_development_mode';

  const refreshSecret = isProduction
    ? validateProductionJwtSecret(env.JWT_REFRESH_SECRET, 'JWT_REFRESH_SECRET')
    : (env.JWT_REFRESH_SECRET || '').trim() || 'default_jwt_refresh_secret_for_development_mode';

  if (isProduction && accessSecret === refreshSecret) {
    throw new Error(
      'Invalid production configuration: JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be distinct.'
    );
  }

  return {
    port: parseInt(env.PORT || '4000', 10),
    nodeEnv,
    isProduction,
    isDevelopment,

    databaseUrl:
      env.DATABASE_URL || 'postgresql://USER:PASSWORD@localhost:5432/zeitplan?schema=public',

    jwt: {
      accessSecret,
      refreshSecret,
      accessExpiresIn: env.JWT_ACCESS_EXPIRES_IN || '15m',
      refreshExpiresIn: env.JWT_REFRESH_EXPIRES_IN || '7d',
    },

    auth: {
      enableDemoAuth: isDevelopment && env.ENABLE_DEMO_AUTH === 'true',
    },

    cors: {
      allowedOrigins: parseAllowedOrigins(env.CORS_ORIGINS || env.CORS_ORIGIN),
    },

    rateLimit: {
      windowMs: parseInt(env.RATE_LIMIT_WINDOW_MS || '900000', 10),
      maxRequests: parseInt(env.RATE_LIMIT_MAX_REQUESTS || '100', 10),
      authMaxRequests: parseInt(env.AUTH_RATE_LIMIT_MAX_REQUESTS || '20', 10),
    },

    calendar: {
      enableMockSync: isDevelopment && env.ENABLE_MOCK_CALENDAR === 'true',
      googleClientId: env.GOOGLE_CLIENT_ID || '',
      googleClientSecret: env.GOOGLE_CLIENT_SECRET || '',
      googleRedirectUri:
        env.GOOGLE_REDIRECT_URI || 'http://localhost:4000/api/v1/calendar/callback/google',
      outlookClientId: env.OUTLOOK_CLIENT_ID || '',
      outlookClientSecret: env.OUTLOOK_CLIENT_SECRET || '',
      outlookRedirectUri:
        env.OUTLOOK_REDIRECT_URI || 'http://localhost:4000/api/v1/calendar/callback/outlook',
    },

    ai: {
      provider: (env.AI_PROVIDER ||
        (env.GEMINI_API_KEY ? 'gemini' : env.DEEPSEEK_API_KEY ? 'deepseek' : 'mock')) as
        | 'mock'
        | 'deepseek'
        | 'gemini'
        | 'openai'
        | 'anthropic',
      geminiApiKey: env.GEMINI_API_KEY || '',
      geminiModel: env.AI_MODEL || 'gemini-3.8-flash',
      geminiFallbackModels: (
        env.GEMINI_FALLBACK_MODELS || 'gemini-3.5-flash,gemini-3.1-flash-lite'
      ).split(','),
      deepseekApiKey: env.DEEPSEEK_API_KEY || env.OPENAI_API_KEY || '',
      deepseekBaseUrl: env.DEEPSEEK_BASE_URL || 'https://integrate.api.nvidia.com/v1',
      deepseekModel: env.DEEPSEEK_MODEL || 'deepseek-ai/deepseek-v4-flash-0731',
      openaiApiKey: env.OPENAI_API_KEY || '',
      openaiBaseUrl: env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
      anthropicApiKey: env.ANTHROPIC_API_KEY || '',
      model: env.AI_MODEL || 'gemini-3.8-flash',
    },
  };
}

export const config = buildConfig(process.env);
