const express = require('express');
const { getUser } = require('../services/paymentService');
const { getUserId } = require('../middleware/auth');
const { SUBSCRIPTION_HIERARCHY } = require('../middleware/subscription');

const router = express.Router();

router.get('/profile', async (req, res) => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      return res.status(400).json({ ok: false, error: 'userId required' });
    }

    const user = await getUser(userId);

    res.json({
      ok: true,
      user: {
        id: user.id,
        subscription: user.subscription,
        trialScans: user.trialScans,
        balance: user.balance || 0,
        referrals: user.referrals?.length || 0,
      },
    });
  } catch (e) {
    console.error('Profile error:', e);
    res.status(500).json({ ok: false, error: e.message });
  }
});

router.get('/trial/status', async (req, res) => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      return res.status(400).json({ ok: false, error: 'userId required' });
    }

    const user = await getUser(userId);
    const userLevel = SUBSCRIPTION_HIERARCHY[user.subscription] ?? 0;

    res.json({
      ok: true,
      trial: {
        isActive: userLevel < 1,
        scansLeft: user.trialScans,
        isUpgraded: userLevel >= 1,
        currentPlan: user.subscription,
      },
    });
  } catch (e) {
    console.error('Trial status error:', e);
    res.status(500).json({ ok: false, error: e.message });
  }
});

module.exports = router;
