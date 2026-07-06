const REQUIRED_ENV = ['MONGODB_URI', 'TELEGRAM_BOT_TOKEN'];

const OPTIONAL_ENV = [
  'PORT',
  'NODE_ENV',
  'OPENROUTER_API_KEY',
  'AI_MODEL',
  'CRYPTO_PAY_API_TOKEN',
  'CRYPTO_PAY_NETWORK',
  'CRYPTO_BOT_USERNAME',
  'WEBHOOK_SECRET',
  'CORS_ORIGINS',
  'SKIP_AUTH',
];

function validateEnv() {
  const missing = REQUIRED_ENV.filter(
    (key) => !process.env[key] || process.env[key].trim() === ''
  );

  if (missing.length > 0) {
    console.error('Missing required environment variables:');
    missing.forEach((key) => console.error(`  - ${key}`));
    if (process.env.NODE_ENV === 'production') {
      console.error('Fatal: missing required env vars in production');
      process.exit(1);
    } else {
      console.warn('Warning: running in dev mode with missing env vars');
    }
  }

  const envInfo = {
    NODE_ENV: process.env.NODE_ENV || 'development',
    MONGODB_URI: process.env.MONGODB_URI ? `${process.env.MONGODB_URI.substring(0, 20)}...` : 'missing',
    TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN ? 'present' : 'missing',
    CRYPTO_PAY_API_TOKEN: process.env.CRYPTO_PAY_API_TOKEN ? 'present' : 'missing',
    OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY ? 'present' : 'missing',
    AI_MODEL: process.env.AI_MODEL || 'default',
  };

  console.log('Environment:', JSON.stringify(envInfo, null, 2));
}

module.exports = { validateEnv };
