require('dotenv').config();

module.exports = {
  PORT: process.env.PORT || 3000,
  SETTLE: process.env.SETTLE || 'usdt',
  BATCH_SIZE: parseInt(process.env.BATCH_SIZE || '8', 10),
  FUNDING_HISTORY_LIMIT: parseInt(
    process.env.FUNDING_HISTORY_LIMIT || '10',
    10
  ),
  MIN_FUNDING_ABS: parseFloat(process.env.MIN_FUNDING_ABS || '0.01'),
  MIN_VOLUME_24H: parseFloat(process.env.MIN_VOLUME_24H || '1000000'),
  HOURLY_SEC: 3600 * 1,
  TWO_HOUR_SEC: 3600 * 2,
  DEEPSEEK_API_KEY: process.env.DEEPSEEK_API_KEY,
  OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY,
  AI_MODEL: process.env.AI_MODEL || 'mistralai/mistral-nemo',
  CRYPTO_BOT_USERNAME: process.env.CRYPTO_BOT_USERNAME || 'CryptoBot',
  WEBHOOK_SECRET: process.env.WEBHOOK_SECRET || 'changeme',
  // CRYPTO_PAY_API_TOKEN больше не экспортируем здесь, используем напрямую из process.env
};
