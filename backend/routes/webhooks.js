const express = require('express');
const {
  updateOrderFromWebhook,
  verifyWebhookToken,
  verifyCryptoPaySignature,
  handleCryptoPayWebhook,
} = require('../services/paymentService');

const router = express.Router();

router.post('/payment', (req, res) => {
  const token =
    req.headers['x-webhook-token'] ||
    req.headers['x-webhook-token'.toLowerCase()];

  if (!token || !verifyWebhookToken(token)) {
    console.warn('Invalid webhook token', token);
    return res.status(401).json({ ok: false, error: 'invalid token' });
  }

  const { orderId, status, tx } = req.body || {};
  if (!orderId) {
    return res.status(400).json({ ok: false, error: 'orderId required' });
  }

  const order = updateOrderFromWebhook(orderId, status, tx);
  if (!order) {
    return res.status(404).json({ ok: false, error: 'order not found' });
  }

  console.log('Order updated via webhook', orderId, 'status=', order.status);
  return res.json({ ok: true, order });
});

router.post('/crypto-pay', (req, res) => {
  try {
    const rawBody = JSON.stringify(req.body);
    const signature = req.headers['crypto-pay-api-signature'];

    if (!verifyCryptoPaySignature(rawBody, signature)) {
      console.warn('Invalid Crypto Pay webhook signature');
      return res.status(401).json({ ok: false, error: 'Invalid signature' });
    }

    console.log('Crypto Pay webhook received:', req.body);
    const result = handleCryptoPayWebhook(req.body);

    if (result.success) {
      res.json({ ok: true, message: 'Webhook processed successfully', orderId: result.orderId });
    } else {
      res.status(400).json({ ok: false, error: result.error });
    }
  } catch (e) {
    console.error('Crypto Pay webhook error:', e);
    res.status(500).json({ ok: false, error: e.message || String(e) });
  }
});

module.exports = router;
