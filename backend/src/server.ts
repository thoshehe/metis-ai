import { createApp } from './app.js';
import { config } from './config/env.js';
import { prisma } from './core/database/prisma.js';

const app = createApp();

async function bootstrap() {
  try {
    // Test database connection (soft check)
    await prisma.$connect()
      .then(() => {
        console.log('✅ Connected to database via Prisma ORM');
      })
      .catch((err) => {
        console.warn('⚠️ Database connection deferred or unavailable:', err.message);
      });

    const server = app.listen(config.port, () => {
      console.log(`🚀 ZeitPlan Backend running on http://localhost:${config.port}`);
      console.log(`📡 Health Check: http://localhost:${config.port}/health`);
      console.log(`🌍 Environment: ${config.nodeEnv}`);
      console.log(`🤖 AI Provider: ${config.ai.provider} | Model: ${config.ai.model || '(default)'} | Gemini key configured: ${Boolean(config.ai.geminiApiKey)}`);
    });

    // Graceful Shutdown
    const shutdown = async (signal: string) => {
      console.log(`\nReceived ${signal}. Shutting down gracefully...`);
      server.close(async () => {
        await prisma.$disconnect();
        console.log('Database disconnected. Process terminated.');
        process.exit(0);
      });
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

bootstrap();
