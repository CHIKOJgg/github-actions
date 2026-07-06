const express = require('express');
const {
  createOrder,
  getOrder,
  getInvoice,
  createWithdrawal,
  getWithdrawalHistory,
  getPaymentHistory,
  getUserBalance,
  updateUserBalance,
} = require('../services/paymentService');
const { getUserId } = require('../middleware/auth');
const { validate, required, isIn, isString } = require('../middleware/validate');

const VALID_PLANS = ['basic', 'pro', 'promax'];
const VALID_CURRENCIES = ['USDT'];

const router = express.Router();

router.post('/createOrder', validate({
  planId: [required, isIn(VALID_PLANS)],
  currency: [isIn(VALID_CURRENCIES)],
}), async (req, res) => {
  try {
    const { planId, currency = 'USDT' } = req.body || {};
    const userId = getUserId(req);

    if (!userId) {
      return res.status(401).json({ ok: false, error: 'Authentication required' });
    }

    const result = await createOrder(planId, currency, userId);
    res.json(result);
  } catch (e) {
    console.error('createOrder error', e);
    res.status(500).json({ ok: false, error: e.message || String(e) });
  }
});

router.get('/orderStatus/:orderId', async (req, res) => {
  try {
    const orderId = req.params.orderId;
    const order = await getOrder(orderId);

    if (!order) {
      return res.status(404).json({ ok: false, error: 'Order not found' });
    }

    if (order.invoiceId) {
      try {
        const { getInvoiceStatus } = require('../services/paymentService');
        const invoiceStatus = await getInvoiceStatus(order.invoiceId);
        if (invoiceStatus) {
          order.cryptoPayStatus = invoiceStatus.status;
        }
      } catch (e) {
        console.warn('Could not fetch invoice status:', e.message);
      }
    }

    return res.json({ ok: true, order });
  } catch (e) {
    console.error('orderStatus error', e);
    res.status(500).json({ ok: false, error: e.message || String(e) });
  }
});

router.post('/withdraw', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { amount, currency, address, network } = req.body;

    if (!userId || !amount || !currency || !address) {
      return res.status(400).json({ ok: false, error: 'Missing required fields: userId, amount, currency, address' });
    }

    const userBalance = await getUserBalance(userId);
    if (userBalance < amount) {
      return res.status(400).json({ ok: false, error: 'Insufficient balance' });
    }

    const result = await createWithdrawal(userId, amount, currency, address, network);

    if (result.ok) {
      await updateUserBalance(userId, -amount);
      res.json({ ok: true, transactionId: result.transactionId });
    } else {
      res.status(400).json({ ok: false, error: result.error });
    }
  } catch (e) {
    console.error('withdraw error', e);
    res.status(500).json({ ok: false, error: e.message || String(e) });
  }
});

router.get('/withdrawalHistory', async (req, res) => {
  try {
    const userId = getUserId(req);
    if (!userId) return res.status(400).json({ ok: false, error: 'userId is required' });

    const withdrawals = await getWithdrawalHistory(userId);
    res.json({ ok: true, withdrawals });
  } catch (e) {
    console.error('withdrawalHistory error', e);
    res.status(500).json({ ok: false, error: e.message || String(e) });
  }
});

router.get('/paymentHistory', async (req, res) => {
  try {
    const userId = getUserId(req);
    if (!userId) return res.status(400).json({ ok: false, error: 'userId is required' });

    const payments = await getPaymentHistory(userId);
    res.json({ ok: true, payments });
  } catch (e) {
    console.error('paymentHistory error', e);
    res.status(500).json({ ok: false, error: e.message || String(e) });
  }
});

router.get('/balance', async (req, res) => {
  try {
    const userId = getUserId(req);
    if (!userId) return res.status(400).json({ ok: false, error: 'userId is required' });

    const balance = await getUserBalance(userId);
    res.json({ ok: true, balance });
  } catch (e) {
    console.error('balance error', e);
    res.status(500).json({ ok: false, error: e.message || String(e) });
  }
});

router.get('/invoice/:orderId', async (req, res) => {
  try {
    const orderId = req.params.orderId;
    const invoice = await getInvoice(orderId);

    if (!invoice) {
      return res.status(404).json({ ok: false, error: 'Invoice not found' });
    }

    res.json({ ok: true, invoice });
  } catch (e) {
    console.error('getInvoice error', e);
    res.status(500).json({ ok: false, error: e.message || String(e) });
  }
});

module.exports = router;
