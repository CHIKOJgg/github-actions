const express = require('express');
const {
  createArbitrageAlert,
  getUserArbitrageAlerts,
  deleteArbitrageAlert,
  toggleArbitrageAlert,
  detectArbitrageOpportunities,
} = require('../services/arbitrageService');
const { runScanFor } = require('../services/scanService');

const router = express.Router();

// Создать арбитражное оповещение
router.post('/alerts/arbitrage', (req, res) => {
  try {
    const {
      userId,
      pair,
      exchangeA,
      exchangeB,
      condition,
      threshold,
      direction,
      cooldown,
    } = req.body;

    if (!userId || !pair || !exchangeA || !exchangeB) {
      return res.status(400).json({
        ok: false,
        error: 'Missing required fields: userId, pair, exchangeA, exchangeB',
      });
    }

    const alert = createArbitrageAlert(userId, {
      pair,
      exchangeA,
      exchangeB,
      condition,
      threshold: parseFloat(threshold),
      direction,
      cooldown: cooldown ? parseInt(cooldown) * 60000 : 300000,
    });

    console.log(
      `Created arbitrage alert for user ${userId}: ${pair} ${exchangeA} vs ${exchangeB}`
    );

    res.json({
      ok: true,
      alert,
      message: 'Арбитражное оповещение создано успешно',
    });
  } catch (e) {
    console.error('create arbitrage alert error', e);
    res.status(500).json({ ok: false, error: e.message || String(e) });
  }
});

// Получить мои арбитражные оповещения
router.get('/alerts/arbitrage/:userId', (req, res) => {
  try {
    const { userId } = req.params;
    const alerts = getUserArbitrageAlerts(userId);

    res.json({ ok: true, alerts });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message || String(e) });
  }
});

// Удалить арбитражное оповещение
router.delete('/alerts/arbitrage/:userId/:alertId', (req, res) => {
  try {
    const { userId, alertId } = req.params;
    const success = deleteArbitrageAlert(userId, alertId);

    if (success) {
      res.json({ ok: true, message: 'Оповещение удалено' });
    } else {
      res.status(404).json({ ok: false, error: 'Оповещение не найдено' });
    }
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message || String(e) });
  }
});

// Включить/выключить оповещение
router.post('/alerts/arbitrage/:userId/:alertId/toggle', (req, res) => {
  try {
    const { userId, alertId } = req.params;
    const alert = toggleArbitrageAlert(userId, alertId);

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

// Получить текущие арбитражные возможности
router.get('/arbitrage/opportunities', async (req, res) => {
  try {
    const exchanges = ['gate', 'binance', 'bybit'];
    const scanResults = await runScanFor(exchanges);
    const opportunities = detectArbitrageOpportunities(scanResults);

    res.json({ ok: true, opportunities });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message || String(e) });
  }
});

module.exports = router;

// Добавляем после существующих эндпоинтов

// Расчет прибыли для конкретной возможности с разным капиталом
router.post('/arbitrage/calculate-profit', (req, res) => {
  try {
    const { opportunity, capital } = req.body;

    if (!opportunity || !capital) {
      return res.status(400).json({
        ok: false,
        error: 'opportunity and capital are required',
      });
    }

    const profit = calculateRealProfit(opportunity, parseFloat(capital));
    const risk = assessRisk(opportunity);

    res.json({
      ok: true,
      profit,
      risk,
      calculation: {
        capital,
        netHourly: profit.netHourly,
        netDaily: profit.netDaily,
        netAnnual: profit.netAnnual,
        hourlyROI: profit.hourlyReturn,
        annualROI: profit.annualReturn,
      },
    });
  } catch (e) {
    console.error('Profit calculation error:', e);
    res.status(500).json({ ok: false, error: e.message || String(e) });
  }
});
