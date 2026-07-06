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

router.post('/crypto-pay', async (req, res) => {
  try {
    const rawBody = JSON.stringify(req.body);
    const signature = req.headers['crypto-pay-api-signature'];

    if (!verifyCryptoPaySignature(rawBody, signature)) {
      console.warn('Invalid Crypto Pay webhook signature');
      return res.status(401).json({ ok: false, error: 'Invalid signature' });
    }

    console.log('Crypto Pay webhook received:', req.body);
    const result = await handleCryptoPayWebhook(req.body);

    // Always return 200 to Crypto Pay (they'll retry on non-200)
    res.json({ ok: true, message: 'Webhook processed', orderId: result.orderId });
  } catch (e) {
    console.error('Crypto Pay webhook error:', e);
    // Return 200 to prevent Crypto Pay from retrying on our internal errors
    res.json({ ok: false, error: e.message || String(e) });
  }
});

module.exports = router;
