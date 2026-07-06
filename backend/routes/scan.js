const express = require('express');
const scanService = require('../services/scanService');
const { checkScanLimit } = require('../middleware/subscription');

const router = express.Router();

router.post('/scan', checkScanLimit, async (req, res) => {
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
