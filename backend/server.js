const path = require('path');
require('dotenv').config({
  path: path.resolve(__dirname, '.env'), // <-- теперь сервер точно найдёт .env
});

const mongoose = require('mongoose');
mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => console.log('MongoDB connected'))
  .catch((err) => console.error('MongoDB error:', err));

console.log('DOTENV loaded, NODE_ENV=', process.env.NODE_ENV);
console.log(
  'CRYPTO_PAY_API_TOKEN present?',
  !!process.env.CRYPTO_PAY_API_TOKEN
);

const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const helmet = require('helmet');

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

// Trust proxy for rate limiting behind nginx
app.set('trust proxy', 1);

app.use(bodyParser.json({ limit: '1mb' }));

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

// Serve frontend
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend/index.html'));
});

app.use(express.static(path.join(__dirname, '../frontend')));

// Start server
app.listen(PORT, () => {
  console.log(`Funding Finder MiniApp listening at http://localhost:${PORT}`);
  console.log('Backend modules loaded:');
  console.log('- Scan service ✓');
  console.log('- AI service ✓');
  console.log('- Alert service ✓');
  console.log('- Arbitrage service ✓');
  console.log('- Payment service ✓');
});
