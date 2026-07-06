const express = require('express');
const {
  createGeneralAlert,
  getUserGeneralAlerts,
  deleteGeneralAlert,
  toggleGeneralAlert,
} = require('../services/alertService');
const { getUserId } = require('../middleware/auth');

const router = express.Router();

router.post('/alerts', (req, res) => {
  try {
    const userId = getUserId(req);
    const { pair, exchange, condition, threshold, cooldown } = req.body;

    if (!userId || !pair || !exchange || !condition || threshold === undefined) {
      return res.status(400).json({
        ok: false,
        error: 'Missing required fields: pair, exchange, condition, threshold',
      });
    }

    const alert = createGeneralAlert(userId, {
      pair,
      exchange,
      condition,
      threshold: parseFloat(threshold),
      cooldown: cooldown ? parseInt(cooldown) * 60000 : 300000,
    });

    res.json({ ok: true, alert, message: 'Оповещение создано успешно' });
  } catch (e) {
    console.error('create alert error', e);
    res.status(500).json({ ok: false, error: e.message || String(e) });
  }
});

router.get('/alerts', (req, res) => {
  try {
    const userId = getUserId(req);
    const alerts = getUserGeneralAlerts(userId);

    res.json({ ok: true, alerts });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message || String(e) });
  }
});

router.delete('/alerts/:alertId', (req, res) => {
  try {
    const userId = getUserId(req);
    const { alertId } = req.params;
    const success = deleteGeneralAlert(userId, alertId);

    if (success) {
      res.json({ ok: true, message: 'Оповещение удалено' });
    } else {
      res.status(404).json({ ok: false, error: 'Оповещение не найдено' });
    }
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message || String(e) });
  }
});

router.post('/alerts/:alertId/toggle', (req, res) => {
  try {
    const userId = getUserId(req);
    const { alertId } = req.params;
    const alert = toggleGeneralAlert(userId, alertId);

    if (alert) {
      res.json({
        ok: true,
        alert,
        message: `Оповещение ${alert.isActive ? 'включено' : 'выключено'}`,
      });
    } else {
      res.status(404).json({ ok: false, error: 'Оповещение не найдено' });
    }
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message || String(e) });
  }
});

module.exports = router;
