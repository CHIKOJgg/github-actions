const express = require('express');
const {
  createOrder,
  getOrder,
  getInvoice,
  updateOrderFromWebhook,
  verifyWebhookToken,
  verifyCryptoPaySignature,
  handleCryptoPayWebhook,
  createWithdrawal,
  getWithdrawalHistory,
  getPaymentHistory,
  getUserBalance,
  updateUserBalance,
  getInvoiceStatus,
} = require('../services/paymentService');

const router = express.Router();

// Создать заказ с инвойсом Crypto Pay
router.post('/createOrder', async (req, res) => {
  try {
    const { planId, currency = 'USDT', userId } = req.body || {};

    if (!planId || !userId) {
      return res.status(400).json({
        ok: false,
        error: 'planId and userId are required',
      });
    }

    const result = await createOrder(planId, currency, userId);
    res.json(result);
  } catch (e) {
    console.error('createOrder error', e);
    res.status(500).json({
      ok: false,
      error: e.message || String(e),
    });
  }
});

// Получить статус заказа
router.get('/orderStatus/:orderId', async (req, res) => {
  try {
    const orderId = req.params.orderId;
    const order = getOrder(orderId);

    if (!order) {
      return res.status(404).json({
        ok: false,
        error: 'Order not found',
      });
    }

    // Если есть invoiceId, получаем актуальный статус из Crypto Pay
    if (order.invoiceId) {
      const invoiceStatus = await getInvoiceStatus(order.invoiceId);
      if (invoiceStatus) {
        order.cryptoPayStatus = invoiceStatus.status;
      }
    }

    return res.json({
      ok: true,
      order,
    });
  } catch (e) {
    console.error('orderStatus error', e);
    res.status(500).json({
      ok: false,
      error: e.message || String(e),
    });
  }
});

// Создать вывод средств
router.post('/withdraw', async (req, res) => {
  try {
    const { userId, amount, currency, address, network } = req.body;

    if (!userId || !amount || !currency || !address) {
      return res.status(400).json({
        ok: false,
        error: 'Missing required fields: userId, amount, currency, address',
      });
    }

    // Проверяем баланс пользователя
    const userBalance = getUserBalance(userId);
    if (userBalance < amount) {
      return res.status(400).json({
        ok: false,
        error: 'Insufficient balance',
      });
    }

    const result = await createWithdrawal(
      userId,
      amount,
      currency,
      address,
      network
    );

    if (result.ok) {
      // Списываем сумму с баланса пользователя
      updateUserBalance(userId, -amount);
      res.json({
        ok: true,
        transactionId: result.transactionId,
      });
    } else {
      res.status(400).json({
        ok: false,
        error: result.error,
      });
    }
  } catch (e) {
    console.error('withdraw error', e);
    res.status(500).json({
      ok: false,
      error: e.message || String(e),
    });
  }
});

// Получить историю выводов
router.get('/withdrawalHistory', (req, res) => {
  try {
    const { userId } = req.query;

    if (!userId) {
      return res.status(400).json({
        ok: false,
        error: 'userId is required',
      });
    }

    const withdrawals = getWithdrawalHistory(userId);
    res.json({
      ok: true,
      withdrawals,
    });
  } catch (e) {
    console.error('withdrawalHistory error', e);
    res.status(500).json({
      ok: false,
      error: e.message || String(e),
    });
  }
});

// Получить историю платежей
router.get('/paymentHistory', (req, res) => {
  try {
    const { userId } = req.query;

    if (!userId) {
      return res.status(400).json({
        ok: false,
        error: 'userId is required',
      });
    }

    const payments = getPaymentHistory(userId);
    res.json({
      ok: true,
      payments,
    });
  } catch (e) {
    console.error('paymentHistory error', e);
    res.status(500).json({
      ok: false,
      error: e.message || String(e),
    });
  }
});

// Получить баланс пользователя
router.get('/balance', (req, res) => {
  try {
    const { userId } = req.query;

    if (!userId) {
      return res.status(400).json({
        ok: false,
        error: 'userId is required',
      });
    }

    const balance = getUserBalance(userId);
    res.json({
      ok: true,
      balance,
    });
  } catch (e) {
    console.error('balance error', e);
    res.status(500).json({
      ok: false,
      error: e.message || String(e),
    });
  }
});

// Вебхук для подтверждения платежа (наш собственный формат)
router.post('/webhook/payment', (req, res) => {
  const token =
    req.headers['x-webhook-token'] ||
    req.headers['x-webhook-token'.toLowerCase()];

  if (!token || !verifyWebhookToken(token)) {
    console.warn('Invalid webhook token', token);
    return res.status(401).json({
      ok: false,
      error: 'invalid token',
    });
  }

  const { orderId, status, tx } = req.body || {};
  if (!orderId) {
    return res.status(400).json({
      ok: false,
      error: 'orderId required',
    });
  }

  const order = updateOrderFromWebhook(orderId, status, tx);
  if (!order) {
    return res.status(404).json({
      ok: false,
      error: 'order not found',
    });
  }

  console.log('Order updated via webhook', orderId, 'status=', order.status);
  return res.json({
    ok: true,
    order,
  });
});

// Вебхук для Crypto Pay API
router.post('/webhook/crypto-pay', (req, res) => {
  try {
    const signature = req.headers['crypto-pay-api-signature'];

    // Проверяем подпись
    if (!verifyCryptoPaySignature(req.body, signature)) {
      console.warn('Invalid Crypto Pay webhook signature');
      return res.status(401).json({
        ok: false,
        error: 'Invalid signature',
      });
    }

    console.log('Crypto Pay webhook received:', req.body);

    // Обрабатываем вебхук
    const result = handleCryptoPayWebhook(req.body);

    if (result.success) {
      res.json({
        ok: true,
        message: 'Webhook processed successfully',
        orderId: result.orderId,
      });
    } else {
      res.status(400).json({
        ok: false,
        error: result.error,
      });
    }
  } catch (e) {
    console.error('Crypto Pay webhook error:', e);
    res.status(500).json({
      ok: false,
      error: e.message || String(e),
    });
  }
});

// Получить информацию о инвойсе
router.get('/invoice/:orderId', (req, res) => {
  try {
    const orderId = req.params.orderId;
    const invoice = getInvoice(orderId);

    if (!invoice) {
      return res.status(404).json({
        ok: false,
        error: 'Invoice not found',
      });
    }

    res.json({
      ok: true,
      invoice,
    });
  } catch (e) {
    console.error('getInvoice error', e);
    res.status(500).json({
      ok: false,
      error: e.message || String(e),
    });
  }
});

module.exports = router;
