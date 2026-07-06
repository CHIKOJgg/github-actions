const { getUser } = require('../services/paymentService');

const SUBSCRIPTION_HIERARCHY = {
  free: 0,
  basic: 1,
  pro: 2,
  promax: 3,
};

function requireSubscription(minPlan = 'basic') {
  return async (req, res, next) => {
    try {
      const userId =
        req.telegramUser?.id || req.body?.userId || req.query?.userId;
      if (!userId) {
        return res.status(401).json({ ok: false, error: 'Authentication required' });
      }

      const user = await getUser(String(userId));

      const userLevel = SUBSCRIPTION_HIERARCHY[user.subscription] ?? 0;
      const requiredLevel = SUBSCRIPTION_HIERARCHY[minPlan] ?? 1;

      if (userLevel >= requiredLevel) {
        req.userSubscription = user;
        return next();
      }

      return res.status(403).json({
        ok: false,
        error: `This feature requires ${minPlan} subscription or higher`,
        requiredPlan: minPlan,
        currentPlan: user.subscription,
      });
    } catch (e) {
      console.error('Subscription check error:', e);
      return res.status(500).json({ ok: false, error: 'Subscription check failed' });
    }
  };
}

async function checkScanLimit(req, res, next) {
  try {
    const userId =
      req.telegramUser?.id || req.body?.userId || req.query?.userId;
    if (!userId) {
      return res.status(401).json({ ok: false, error: 'Authentication required' });
    }

    const user = await getUser(String(userId));
    const userLevel = SUBSCRIPTION_HIERARCHY[user.subscription] ?? 0;

    if (userLevel >= 1) {
      req.userSubscription = user;
      return next();
    }

    if (user.trialScans > 0) {
      user.trialScans -= 1;
      await user.save();
      req.userSubscription = user;
      return next();
    }

    return res.status(403).json({
      ok: false,
      error: 'Trial scans exhausted. Please upgrade your subscription.',
      requiredPlan: 'basic',
      currentPlan: 'free',
      trialScansLeft: 0,
    });
  } catch (e) {
    console.error('Scan limit check error:', e);
    return res.status(500).json({ ok: false, error: 'Scan limit check failed' });
  }
}

module.exports = { requireSubscription, checkScanLimit, SUBSCRIPTION_HIERARCHY };
