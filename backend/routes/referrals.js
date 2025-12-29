// routes/referrals.js
const express = require('express');
const {
  generateReferralLink,
  handleReferral,
  getUser,
} = require('../services/paymentService');

const router = express.Router();

// Получить реферальную ссылку
router.get('/referral/link/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const link = await generateReferralLink(userId);
    res.json({ ok: true, link });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// Получить список рефералов и статистику
router.get('/referral/list/:userId', async (req, res) => {
  try {
    const { userId } = req.params;
    const user = await getUser(userId);
    res.json({
      ok: true,
      referrals: user.referrals.length,
      bonusScans: user.trialScans,
    });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// Обработка реферала
router.post('/referral/apply', async (req, res) => {
  try {
    const { newUserId, referralCode } = req.body;
    const success = await handleReferral(newUserId, referralCode);
    res.json({
      ok: success,
      message: success ? 'Реферал применен' : 'Неверный код',
    });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

module.exports = router;
