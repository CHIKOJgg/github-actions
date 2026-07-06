const express = require('express');
const {
  detectArbitrageOpportunities,
  calculateRealProfit,
  assessRisk,
} = require('../services/arbitrageService');
const {
  createArbitrageAlert,
  getUserArbitrageAlerts,
  deleteArbitrageAlert,
  toggleArbitrageAlert,
} = require('../services/alertService');
const { runScanFor } = require('../services/scanService');
const { getUserId } = require('../middleware/auth');

const router = express.Router();

router.post('/alerts/arbitrage', (req, res) => {
  try {
    const userId = getUserId(req);
    const { pair, exchangeA, exchangeB, condition, threshold, direction, cooldown } = req.body;

    if (!userId || !pair || !exchangeA || !exchangeB) {
      return res.status(400).json({
        ok: false,
        error: 'Missing required fields: pair, exchangeA, exchangeB',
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

    res.json({ ok: true, alert, message: 'Арбитражное оповещение создано успешно' });
  } catch (e) {
    console.error('create arbitrage alert error', e);
    res.status(500).json({ ok: false, error: e.message || String(e) });
  }
});

router.get('/alerts/arbitrage', (req, res) => {
  try {
    const userId = getUserId(req);
    const alerts = getUserArbitrageAlerts(userId);

    res.json({ ok: true, alerts });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message || String(e) });
  }
});

router.delete('/alerts/arbitrage/:alertId', (req, res) => {
  try {
    const userId = getUserId(req);
    const { alertId } = req.params;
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

router.post('/alerts/arbitrage/:alertId/toggle', (req, res) => {
  try {
    const userId = getUserId(req);
    const { alertId } = req.params;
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

module.exports = router;
