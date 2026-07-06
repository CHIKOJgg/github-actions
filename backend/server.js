const path = require('path');
require('dotenv').config({
  path: path.resolve(__dirname, '.env'),
});

const { validateEnv } = require('./config/env');
validateEnv();

const mongoose = require('mongoose');
mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => console.log('MongoDB connected'))
  .catch((err) => console.error('MongoDB error:', err));

const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const { PORT } = require('./config/constants');
const { authMiddleware } = require('./middleware/auth');

const app = express();

// Security headers
app.use(helmet());

// CORS
const CORS_ORIGINS = (process.env.CORS_ORIGINS || 'https://fundingfinder.app,https://t.me')
  .split(',')
  .map(s => s.trim());
app.use(cors({
  origin: process.env.NODE_ENV === 'production' ? CORS_ORIGINS : '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'x-telegram-init-data', 'crypto-pay-api-signature'],
  credentials: true,
}));

app.set('trust proxy', 1);
app.use(bodyParser.json({ limit: '1mb' }));

// Rate limiting
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { ok: false, error: 'Too many requests, please try again later' },
});

const scanLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { ok: false, error: 'Scan rate limit exceeded. Please wait before scanning again.' },
});

app.use('/api', apiLimiter);
app.use('/api/scan', scanLimiter);

// Request logging
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${duration}ms`);
  });
  next();
});

// Webhooks и health check — без аутентификации
app.use('/api/webhook', require('./routes/webhooks'));
app.get('/api/health', (req, res) => res.json({ ok: true }));

// Аутентификация для всех остальных /api роутов
app.use('/api', authMiddleware);

// Routes
app.use('/api', require('./routes/referrals'));
app.use('/api', require('./routes/scan'));
app.use('/api', require('./routes/ai'));
app.use('/api', require('./routes/alerts'));
app.use('/api', require('./routes/arbitrage'));
app.use('/api', require('./routes/payments'));
app.use('/api', require('./routes/profile'));
app.use('/api', require('./routes/history'));

// 404 handler
app.use('/api', require('./middleware/errorHandler').notFoundHandler);

// Global error handler (must be last)
app.use(require('./middleware/errorHandler').errorHandler);

// Serve frontend
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

app.use(express.static(path.join(__dirname, '../frontend')));

const server = app.listen(PORT, () => {
  console.log(`Funding Finder MiniApp listening at http://localhost:${PORT}`);
  console.log('Backend modules loaded:');
  console.log('- Scan service ✓');
  console.log('- AI service ✓');
  console.log('- Alert service ✓');
  console.log('- Arbitrage service ✓');
  console.log('- Payment service ✓');
});

// Graceful shutdown
function gracefulShutdown(signal) {
  console.log(`\n${signal} received. Shutting down gracefully...`);
  server.close(async () => {
    console.log('HTTP server closed.');
    try {
      await mongoose.connection.close();
      console.log('MongoDB connection closed.');
    } catch (e) {
      console.error('MongoDB close error:', e);
    }
    process.exit(0);
  });

  setTimeout(() => {
    console.error('Forced shutdown after timeout');
    process.exit(1);
  }, 10000);
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

process.on('uncaughtException', (err) => {
  console.error('Uncaught exception:', err);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled rejection at:', promise, 'reason:', reason);
});
