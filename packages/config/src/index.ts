/**
 * Centralized configuration
 */

export const config = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  isDevelopment: (process.env.NODE_ENV ?? 'development') === 'development',
  isProduction: process.env.NODE_ENV === 'production',

  // Server
  server: {
    port: Number(process.env.PORT ?? 3001),
    host: process.env.HOST ?? 'localhost',
  },

  // Frontend
  frontend: {
    url: process.env.FRONTEND_URL ?? 'http://localhost:3000',
    port: Number(process.env.FRONTEND_PORT ?? 3000),
  },

  // Databases
  database: {
    postgres: {
      url: process.env.DATABASE_URL ?? 'postgresql://localhost/collab_ai_dev',
    },
    mongodb: {
      url: process.env.MONGODB_URL ?? 'mongodb://localhost:27017/collab_ai_dev',
    },
    redis: {
      url: process.env.REDIS_URL ?? 'redis://localhost:6379',
    },
  },

  // Authentication
  auth: {
    jwtSecret: process.env.JWT_SECRET ?? 'dev-secret-change-in-production',
    jwtRefreshSecret: process.env.JWT_REFRESH_SECRET ?? 'dev-refresh-secret',
  },

  // Kafka
  kafka: {
    brokers: (process.env.KAFKA_BROKERS ?? 'localhost:9092').split(','),
    clientId: process.env.KAFKA_CLIENT_ID ?? 'collab-ai-hub',
  },
};
