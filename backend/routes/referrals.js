const express = require('express');
const {
  generateReferralLink,
  handleReferral,
  getUser,
} = require('../services/paymentService');
const { getUserId } = require('../middleware/auth');

const router = express.Router();

router.get('/referral/link', async (req, res) => {
  try {
    const userId = getUserId(req);
    const link = await generateReferralLink(userId);
    res.json({ ok: true, link });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

router.get('/referral/list', async (req, res) => {
  try {
    const userId = getUserId(req);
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

router.post('/referral/apply', async (req, res) => {
  try {
    const userId = getUserId(req);
    const { referralCode } = req.body;
    const success = await handleReferral(userId, referralCode);
    res.json({
      ok: success,
      message: success ? 'Реферал применен' : 'Неверный код',
    });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

module.exports = router;
