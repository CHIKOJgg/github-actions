const express = require('express');
const { askAIForTop3 } = require('../services/aiService');
const { generateRecommendationsForBot } = require('../utils/helpers');
const { requireSubscription } = require('../middleware/subscription');

const router = express.Router();

router.post('/ai', requireSubscription('pro'), async (req, res) => {
  const listText = req.body.listText;
  if (!listText)
    return res.status(400).json({ ok: false, error: 'listText required' });

  try {
    const ai = await askAIForTop3(listText);
    if (ai && ai.text) return res.json({ ok: true, ai });

    return res.json({
      ok: true,
      ai: { text: null, note: 'AI returned no text or not configured' },
    });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message || String(e) });
  }
});

router.post('/recommend', requireSubscription('pro'), (req, res) => {
  try {
    const list = req.body.list || [];
    const capital = Number(req.body.capital) || 1000;

    if (!Array.isArray(list) || list.length === 0)
      return res.status(400).json({ ok: false, error: 'list array required' });

    const text = generateRecommendationsForBot(list, capital);
    res.json({ ok: true, text });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message || String(e) });
  }
});

module.exports = router;
