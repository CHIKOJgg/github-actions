const mongoose = require('mongoose');

const alertSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  userId: { type: String, required: true, index: true },
  type: { type: String, enum: ['general', 'arbitrage'], required: true },
  pair: { type: String, required: true },
  exchange: String,
  exchangeA: String,
  exchangeB: String,
  condition: { type: String, default: 'above' },
  threshold: { type: Number, default: 0.001 },
  direction: { type: String, default: 'both' },
  isActive: { type: Boolean, default: true },
  cooldown: { type: Number, default: 300000 },
  lastTriggered: Date,
  triggerCount: { type: Number, default: 0 },
}, { timestamps: true });

alertSchema.index({ userId: 1, type: 1 });

module.exports = mongoose.model('Alert', alertSchema);
