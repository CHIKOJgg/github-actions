const Alert = require('../models/Alert');

async function createGeneralAlert(userId, config) {
  const alert = new Alert({
    id: 'alert_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
    userId,
    type: 'general',
    pair: config.pair,
    exchange: config.exchange,
    condition: config.condition,
    threshold: config.threshold,
    isActive: config.isActive !== false,
    cooldown: config.cooldown || 300000,
  });
  await alert.save();
  return alert;
}

async function getUserGeneralAlerts(userId) {
  return Alert.find({ userId, type: 'general' }).sort({ createdAt: -1 });
}

async function deleteGeneralAlert(userId, alertId) {
  const result = await Alert.deleteOne({ id: alertId, userId, type: 'general' });
  return result.deletedCount > 0;
}

async function toggleGeneralAlert(userId, alertId) {
  const alert = await Alert.findOne({ id: alertId, userId, type: 'general' });
  if (!alert) return null;
  alert.isActive = !alert.isActive;
  await alert.save();
  return alert;
}

async function createArbitrageAlert(userId, config) {
  const alert = new Alert({
    id: 'arb_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
    userId,
    type: 'arbitrage',
    pair: config.pair,
    exchangeA: config.exchangeA,
    exchangeB: config.exchangeB,
    condition: config.condition || 'difference',
    threshold: config.threshold || 0.002,
    direction: config.direction || 'both',
    isActive: config.isActive !== false,
    cooldown: config.cooldown || 300000,
  });
  await alert.save();
  return alert;
}

async function getUserArbitrageAlerts(userId) {
  return Alert.find({ userId, type: 'arbitrage' }).sort({ createdAt: -1 });
}

async function deleteArbitrageAlert(userId, alertId) {
  const result = await Alert.deleteOne({ id: alertId, userId, type: 'arbitrage' });
  return result.deletedCount > 0;
}

async function toggleArbitrageAlert(userId, alertId) {
  const alert = await Alert.findOne({ id: alertId, userId, type: 'arbitrage' });
  if (!alert) return null;
  alert.isActive = !alert.isActive;
  await alert.save();
  return alert;
}

module.exports = {
  createGeneralAlert,
  getUserGeneralAlerts,
  deleteGeneralAlert,
  toggleGeneralAlert,
  createArbitrageAlert,
  getUserArbitrageAlerts,
  deleteArbitrageAlert,
  toggleArbitrageAlert,
};
