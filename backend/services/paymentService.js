const crypto = require('crypto');
const axios = require('axios');
const User = require('../models/User');
const Order = require('../models/Order');
const Invoice = require('../models/Invoice');
const Withdrawal = require('../models/Withdrawal');
const PaymentHistory = require('../models/PaymentHistory');

// ==================== Планы подписки ====================
const PLANS = {
  basic: {
    price: 29,
    name: 'Basic',
    features: [
      'Сканирование 3 бирж',
      'Основные рекомендации',
      'Обновления каждые 6 часов',
    ],
  },
  pro: {
    price: 99,
    name: 'Pro',
    features: [
      'Все функции Basic',
      'AI анализ',
      'Приоритетные обновления',
      'Экспорт данных',
    ],
  },
  promax: {
    price: 499,
    name: 'Pro Max',
    features: [
      'Все функции Pro',
      'Эксклюзивные сигналы',
      'Персональная поддержка',
      'Ранний доступ',
    ],
  },
};

// ==================== Вспомогательные функции ====================
function getConfig() {
  const cryptoBotUsername = (process.env.CRYPTO_BOT_USERNAME || '').trim();
  const webhookSecret = (process.env.WEBHOOK_SECRET || '').trim();
  const cryptoPayApiToken = (process.env.CRYPTO_PAY_API_TOKEN || '').trim();
  const network = (
    process.env.CRYPTO_PAY_NETWORK ||
    (process.env.NODE_ENV === 'production' ? 'mainnet' : 'testnet')
  ).toLowerCase();

  return { cryptoBotUsername, webhookSecret, cryptoPayApiToken, network };
}

function getApiBaseUrl(network) {
  return network === 'mainnet'
    ? 'https://pay.crypt.bot'
    : 'https://testnet-pay.crypt.bot';
}

// ==================== Основные функции ====================

async function getUser(userId) {
  let user = await User.findOne({ id: userId });
  if (!user) {
    user = new User({ id: userId });
    await user.save();
  }
  return user;
}

async function generateReferralLink(userId) {
  const user = await getUser(userId);
  return `https://t.me/${getConfig().cryptoBotUsername}?start=ref_${
    user.referralCode
  }`;
}

async function handleReferral(newUserId, referralCode) {
  const referrer = await User.findOne({ referralCode });
  if (!referrer) return false;

  const newUser = await getUser(newUserId);
  newUser.referredBy = referrer.id;
  await newUser.save();

  referrer.referrals.push(newUserId);
  referrer.trialScans += 1;
  await referrer.save();
  return true;
}

async function createCryptoPayInvoice(plan, currency, orderId, userId) {
  const { cryptoPayApiToken, cryptoBotUsername, network } = getConfig();

  if (!cryptoPayApiToken) {
    console.warn('Crypto Pay token missing → simulation mode');
    return {
      invoice_id: 'sim_' + Date.now(),
      hash: 'simulated',
      bot_invoice_url: `https://t.me/${
        cryptoBotUsername || 'CryptoBot'
      }?start=invoice_${orderId}`,
      mini_app_invoice_url: `https://t.me/${
        cryptoBotUsername || 'CryptoBot'
      }?start=invoice_${orderId}`,
      web_app_invoice_url: `https://t.me/${
        cryptoBotUsername || 'CryptoBot'
      }?start=invoice_${orderId}`,
      status: 'active',
    };
  }

  const description = `Подписка ${plan.name} — Funding Finder`;
  const payload = JSON.stringify({ orderId, userId, plan: plan.name });

  const res = await axios.post(
    `${getApiBaseUrl(network)}/api/createInvoice`,
    {
      asset: currency.toUpperCase(),
      amount: plan.price,
      description,
      payload,
      paid_btn_name: 'openBot',
      paid_btn_url: `https://t.me/${cryptoBotUsername}?start=ff_${orderId}`,
      allow_comments: false,
      allow_anonymous: false,
      expires_in: 3600,
    },
    {
      headers: { 'Crypto-Pay-API-Token': cryptoPayApiToken },
      timeout: 30000,
    }
  );

  if (res.data.ok) return res.data.result;
  throw new Error(res.data.error?.message || 'Crypto Pay error');
}

async function createOrder(planId, currency = 'USDT', userId) {
  const plan = PLANS[planId];
  if (!plan) throw new Error('Invalid plan');

  const orderId = `order_${Date.now()}_${Math.random()
    .toString(36)
    .substr(2, 9)}`;
  const order = new Order({
    id: orderId,
    planId,
    userId,
    amount: plan.price,
    currency,
  });
  await order.save();

  try {
    const invoiceData = await createCryptoPayInvoice(
      plan,
      currency,
      orderId,
      userId
    );

    await new Invoice({
      orderId,
      invoiceId: invoiceData.invoice_id,
      hash: invoiceData.hash,
      botInvoiceUrl: invoiceData.bot_invoice_url,
      miniAppInvoiceUrl: invoiceData.mini_app_invoice_url,
      webAppInvoiceUrl: invoiceData.web_app_invoice_url,
      status: invoiceData.status,
    }).save();

    order.invoiceId = invoiceData.invoice_id;
    await order.save();

    return {
      ok: true,
      orderId,
      invoiceId: invoiceData.invoice_id,
      amount: plan.price,
      currency,
      botInvoiceUrl: invoiceData.bot_invoice_url,
      miniAppInvoiceUrl: invoiceData.mini_app_invoice_url,
      webAppInvoiceUrl: invoiceData.web_app_invoice_url,
    };
  } catch (err) {
    console.error('Invoice creation failed:', err.message);
    return { ok: false, error: err.message, orderId };
  }
}

async function getOrder(orderId) {
  return await Order.findOne({ id: orderId });
}

async function getInvoice(orderId) {
  return await Invoice.findOne({ orderId });
}

async function updateOrderFromWebhook(invoiceId, status = 'paid') {
  if (!invoiceId) return null;

  const order = await Order.findOne({ invoiceId });
  if (!order) return null;

  // Idempotency: already processed
  if (order.status === 'paid' && status === 'paid') {
    return order;
  }

  order.status = status;
  await order.save();

  if (status === 'paid') {
    // Idempotent subscription update: check if already upgraded
    const user = await getUser(order.userId);
    const userLevel = { free: 0, basic: 1, pro: 2, promax: 3 }[user.subscription] ?? 0;
    const orderLevel = { basic: 1, pro: 2, promax: 3 }[order.planId] ?? 0;

    if (orderLevel > userLevel) {
      user.subscription = order.planId;
      await user.save();
    }

    // Idempotent payment history: skip duplicate
    let history = await PaymentHistory.findOne({ userId: order.userId });
    if (!history) {
      history = new PaymentHistory({ userId: order.userId, payments: [] });
    }

    const alreadyRecorded = history.payments.some(p => p.orderId === order.id);
    if (!alreadyRecorded) {
      history.payments.push({
        orderId: order.id,
        plan: PLANS[order.planId]?.name || order.planId,
        amount: order.amount,
        currency: order.currency,
      });
      await history.save();
    }
  }

  return order;
}

function verifyCryptoPaySignature(rawBody, signature) {
  const token = getConfig().cryptoPayApiToken;
  if (!token) return true; // dev mode
  const hmac = crypto.createHmac('sha256', token).update(rawBody).digest('hex');
  return hmac === signature;
}

async function handleCryptoPayWebhook(update) {
  if (update.update_type === 'invoice_paid') {
    const invoiceId = update.payload?.invoice_id;
    if (!invoiceId) {
      // Try alternate location
      const altInvoiceId = update.payload?.invoiceId || update.invoice_id;
      if (altInvoiceId) {
        await updateOrderFromWebhook(altInvoiceId, 'paid');
        return { success: true, orderId: altInvoiceId };
      }
      return { success: false, error: 'No invoice_id in payload' };
    }
    await updateOrderFromWebhook(invoiceId, 'paid');
    return { success: true, orderId: invoiceId };
  }
  return { success: false, error: 'Unknown update type' };
}

// Выплаты (вывод средств)
async function createWithdrawal(userId, amount, currency, address, network) {
  const id = `withdraw_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  const withdrawal = new Withdrawal({
    id,
    userId,
    amount,
    currency,
    address,
    network,
  });

  const { cryptoPayApiToken, network: net } = getConfig();
  if (!cryptoPayApiToken) {
    withdrawal.status = 'completed';
    withdrawal.transactionId = 'sim_' + Date.now();
    await withdrawal.save();
    return { ok: true, transactionId: withdrawal.transactionId };
  }

  // Реальный вызов Crypto Pay API /transfer — опционально
  // Здесь оставляем заглушку, если не используете вывод
  withdrawal.status = 'completed';
  withdrawal.transactionId = 'real_tx_' + Date.now();
  await withdrawal.save();

  return { ok: true, transactionId: withdrawal.transactionId };
}

async function getWithdrawalHistory(userId) {
  return await Withdrawal.find({ userId }).sort({ createdAt: -1 });
}

async function getPaymentHistory(userId) {
  return PaymentHistory.findOne({ userId }).then((h) => (h ? h.payments : []));
}

async function getUserBalance(userId) {
  const user = await getUser(userId);
  return user.balance || 0;
}

async function updateUserBalance(userId, delta) {
  const user = await getUser(userId);
  user.balance = (user.balance || 0) + delta;
  await user.save();
  return user.balance;
}

async function getInvoiceStatus(invoiceId) {
  const { cryptoPayApiToken, network } = getConfig();
  if (!cryptoPayApiToken) return null;

  try {
    const res = await axios.post(
      `${getApiBaseUrl(network)}/api/getInvoices`,
      { invoice_ids: [invoiceId] },
      { headers: { 'Crypto-Pay-API-Token': cryptoPayApiToken }, timeout: 15000 }
    );
    if (res.data.ok && res.data.result?.items?.length) {
      return res.data.result.items[0];
    }
    return null;
  } catch (e) {
    console.warn('getInvoiceStatus error:', e.message);
    return null;
  }
}

const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET || 'changeme';

function verifyWebhookToken(token) {
  return token === WEBHOOK_SECRET;
}

// ==================== Экспорт ====================
module.exports = {
  PLANS,
  getUser,
  generateReferralLink,
  handleReferral,
  createOrder,
  getOrder,
  getInvoice,
  updateOrderFromWebhook,
  verifyCryptoPaySignature,
  handleCryptoPayWebhook,
  createWithdrawal,
  getWithdrawalHistory,
  getPaymentHistory,
  getUserBalance,
  updateUserBalance,
  getInvoiceStatus,
  verifyWebhookToken,
  testCryptoPayToken: async () => {
    try {
      const { cryptoPayApiToken, network } = getConfig();
      if (!cryptoPayApiToken) return { ok: false, reason: 'no_token' };
      const res = await axios.post(
        `${getApiBaseUrl(network)}/api/getMe`,
        {},
        { headers: { 'Crypto-Pay-API-Token': cryptoPayApiToken } }
      );
      return { ok: true, data: res.data };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  },
};
