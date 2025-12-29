// routes/history.js
const express = require('express');
const FundingHistory = require('../models/FundingHistory');

const router = express.Router();

router.get('/history/:exchange/:contract', async (req, res) => {
  try {
    const { exchange, contract } = req.params;
    const key = `${exchange}:${contract}`;
    const doc = await FundingHistory.findOne({ key });
    res.json({ ok: true, history: doc ? doc.records : [] });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

module.exports = router;
