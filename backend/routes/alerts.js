const express = require('express');
const {
  createGeneralAlert,
  getUserGeneralAlerts,
  deleteGeneralAlert,
  toggleGeneralAlert,
} = require('../services/alertService');

const router = express.Router();

// Создать общее оповещение
router.post('/alerts', (req, res) => {
  try {
    const { userId, pair, exchange, condition, threshold, cooldown } = req.body;

    if (
      !userId ||
      !pair ||
      !exchange ||
      !condition ||
      threshold === undefined
    ) {
      return res.status(400).json({
        ok: false,
        error:
          'Missing required fields: userId, pair, exchange, condition, threshold',
      });
    }

    const alert = createGeneralAlert(userId, {
      pair,
      exchange,
      condition,
      threshold: parseFloat(threshold),
      cooldown: cooldown ? parseInt(cooldown) * 60000 : 300000,
    });

    console.log(
      `Created general alert for user ${userId}: ${pair} on ${exchange}`
    );

    res.json({
      ok: true,
      alert,
      message: 'Оповещение создано успешно',
    });
  } catch (e) {
    console.error('create alert error', e);
    res.status(500).json({ ok: false, error: e.message || String(e) });
  }
});

// Получить мои общие оповещения
router.get('/alerts/:userId', (req, res) => {
  try {
    const { userId } = req.params;
    const alerts = getUserGeneralAlerts(userId);

    res.json({ ok: true, alerts });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message || String(e) });
  }
});

// Удалить общее оповещение
router.delete('/alerts/:userId/:alertId', (req, res) => {
  try {
    const { userId, alertId } = req.params;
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

// Включить/выключить общее оповещение
router.post('/alerts/:userId/:alertId/toggle', (req, res) => {
  try {
    const { userId, alertId } = req.params;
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
