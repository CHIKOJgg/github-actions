import dotenv from 'dotenv';
import path from 'path';

dotenv.config({
  path: path.resolve(__dirname, '../../.env'),
});

function requireEnv(name: string, fallback?: string): string {
  const value = process.env[name] || fallback;
  if (!value) {
    throw new Error(`Required environment variable ${name} is not set`);
  }
  return value;
}

function requireSecureEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Required environment variable ${name} is not set. ` +
      `This variable MUST be set in production. ` +
      `Generate a secure value with: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
    );
  }
  return value;
}

const isProduction = (process.env.NODE_ENV || 'development') === 'production';

export const config = {
  port: parseInt(process.env.PORT || '3000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: isProduction
    ? requireSecureEnv('DATABASE_URL')
    : requireEnv('DATABASE_URL', 'postgresql://postgres:postgres@localhost:5432/funding_finder'),

  telegram: {
    botToken: isProduction ? requireSecureEnv('TELEGRAM_BOT_TOKEN') : requireEnv('TELEGRAM_BOT_TOKEN', ''),
  },

  ai: {
    openrouterApiKey: process.env.OPENROUTER_API_KEY || '',
    model: process.env.AI_MODEL || 'x-ai/grok-4.1-fast:free',
  },

  exchange: {
    settle: process.env.SETTLE || 'usdt',
    minFundingAbs: parseFloat(process.env.MIN_FUNDING_ABS || '0.0005'),
    minVolume24h: parseFloat(process.env.MIN_VOLUME_24H || '1000'),
  },

  cryptoPay: {
    apiToken: process.env.CRYPTO_PAY_API_TOKEN || '',
    botUsername: process.env.CRYPTO_BOT_USERNAME || 'CryptoBot',
    network: (process.env.CRYPTO_PAY_NETWORK || 'testnet') as 'mainnet' | 'testnet',
  },

  webhook: {
    secret: isProduction ? requireSecureEnv('WEBHOOK_SECRET') : requireEnv('WEBHOOK_SECRET', 'changeme'),
  },

  cors: {
    origins: (process.env.CORS_ORIGINS || 'https://t.me').split(','),
  },

  jwt: {
    secret: isProduction ? requireSecureEnv('JWT_SECRET') : requireEnv('JWT_SECRET', 'dev-secret-change-in-production'),
    expiresIn: '24h',
  },

  email: {
    smtp: {
      host: process.env.SMTP_HOST || '',
      port: parseInt(process.env.SMTP_PORT || '587', 10),
      secure: process.env.SMTP_SECURE === 'true',
      user: process.env.SMTP_USER || '',
      pass: process.env.SMTP_PASS || '',
    },
    from: process.env.EMAIL_FROM || 'Funding Finder <noreply@fundingfinder.app>',
  },
} as const;

export type Config = typeof config;
