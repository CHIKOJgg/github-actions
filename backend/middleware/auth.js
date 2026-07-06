const crypto = require('crypto');

function verifyTelegramInitData(initData, botToken) {
  if (!initData || !botToken) return null;

  const params = new URLSearchParams(initData);
  const hash = params.get('hash');
  if (!hash) return null;

  params.delete('hash');

  const sortedPairs = [];
  for (const [key, value] of params.entries()) {
    sortedPairs.push([key, value]);
  }
  sortedPairs.sort((a, b) => a[0].localeCompare(b[0]));

  const dataCheckString = sortedPairs.map(([k, v]) => `${k}=${v}`).join('\n');

  const secretKey = crypto
    .createHmac('sha256', 'WebAppData')
    .update(botToken)
    .digest();

  const computedHash = crypto
    .createHmac('sha256', secretKey)
    .update(dataCheckString)
    .digest('hex');

  if (computedHash !== hash) return null;

  try {
    const userStr = params.get('user');
    return userStr ? JSON.parse(userStr) : null;
  } catch {
    return null;
  }
}

function authMiddleware(req, res, next) {
  const botToken = process.env.TELEGRAM_BOT_TOKEN;

  const initData =
    req.headers['x-telegram-init-data'] ||
    req.headers['x-telegram-init-data'.toLowerCase()];

  if (!initData) {
    if (process.env.NODE_ENV === 'development' || process.env.SKIP_AUTH === 'true') {
      req.telegramUser = req.body?.userId
        ? { id: req.body.userId, username: 'dev_user' }
        : req.query?.userId
          ? { id: req.query.userId, username: 'dev_user' }
          : null;
      if (req.telegramUser) return next();
    }
    return res.status(401).json({ ok: false, error: 'Missing x-telegram-init-data header' });
  }

  const user = verifyTelegramInitData(initData, botToken);
  if (!user) {
    return res.status(401).json({ ok: false, error: 'Invalid Telegram authentication' });
  }

  req.telegramUser = user;
  next();
}

function getUserId(req) {
  if (req.telegramUser) return String(req.telegramUser.id);
  if (req.body?.userId) return req.body.userId;
  if (req.query?.userId) return req.query.userId;
  if (req.params?.userId) return req.params.userId;
  return null;
}

module.exports = { authMiddleware, verifyTelegramInitData, getUserId };
