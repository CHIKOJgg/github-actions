const express = require('express');
const scanService = require('../services/scanService');
const { checkScanLimit } = require('../middleware/subscription');
const { validate, isIn } = require('../middleware/validate');

const VALID_EXCHANGES = ['gate', 'binance', 'bybit', 'mexc', 'okx'];

const router = express.Router();

router.post('/scan', checkScanLimit, validate({
  exchanges: [
    (v) => {
      if (v !== undefined && !Array.isArray(v)) return 'exchanges must be an array';
      if (Array.isArray(v) && v.some(e => !VALID_EXCHANGES.includes(e))) {
        return `exchanges must be from: ${VALID_EXCHANGES.join(', ')}`;
      }
      return null;
    },
  ],
}), async (req, res) => {
  try {
    const exchanges =
      Array.isArray(req.body.exchanges) && req.body.exchanges.length
        ? req.body.exchanges
        : ['gate'];

    const all = await scanService.runScanFor(exchanges);
    const result = await scanService.processScanResults(all);

    res.json({ ok: true, result });
  } catch (e) {
    console.error('scan endpoint error', e.stack || e);
    res.status(500).json({ ok: false, error: e.message || String(e) });
  }
});

module.exports = router;
