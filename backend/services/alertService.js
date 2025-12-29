// Хранилище общих оповещений (в памяти)
const generalAlerts = new Map();

class GeneralAlert {
  constructor(userId, config) {
    this.id =
      'alert_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    this.userId = userId;
    this.pair = config.pair;
    this.exchange = config.exchange;
    this.condition = config.condition; // 'above' или 'below'
    this.threshold = config.threshold;
    this.isActive = config.isActive !== false;
    this.cooldown = config.cooldown || 300000;
    this.createdAt = new Date();
    this.lastTriggered = null;
    this.triggerCount = 0;
  }
}

function createGeneralAlert(userId, config) {
  const alert = new GeneralAlert(userId, config);

  if (!generalAlerts.has(userId)) {
    generalAlerts.set(userId, []);
  }
  generalAlerts.get(userId).push(alert);

  return alert;
}

function getUserGeneralAlerts(userId) {
  return generalAlerts.get(userId) || [];
}

function deleteGeneralAlert(userId, alertId) {
  const userAlerts = generalAlerts.get(userId);
  if (!userAlerts) return false;

  const initialLength = userAlerts.length;
  generalAlerts.set(
    userId,
    userAlerts.filter((alert) => alert.id !== alertId)
  );

  return generalAlerts.get(userId).length !== initialLength;
}

function toggleGeneralAlert(userId, alertId) {
  const userAlerts = generalAlerts.get(userId);
  if (!userAlerts) return null;

  const alert = userAlerts.find((a) => a.id === alertId);
  if (alert) {
    alert.isActive = !alert.isActive;
    return alert;
  }

  return null;
}
async function sendProfitAlert(userId, opportunity, positionSize) {
  const profit = opportunity.profit;
  const risk = opportunity.risk;

  const message = `💰 АРБИТРАЖ ВЫСОКОЙ ДОХОДНОСТИ

🎯 ${opportunity.pair}
🏦 ${opportunity.exchangeA} → ${(opportunity.fundingA * 100).toFixed(4)}%
🏦 ${opportunity.exchangeB} → ${(opportunity.fundingB * 100).toFixed(4)}%

📊 Разница: ${(opportunity.difference * 100).toFixed(4)}%
💵 Рек. размер позиции: $${Math.round(positionSize)}

📈 Доходность:
   Час: +$${profit.netHourly.toFixed(2)} (${(
    (profit.netHourly / positionSize) *
    100
  ).toFixed(3)}%)
   День: +$${profit.dailyProfit.toFixed(2)}
   Год: ${profit.apy.toFixed(1)}% APY

⚡ Объемы: ${formatNumber(opportunity.volumeA)} / ${formatNumber(
    opportunity.volumeB
  )}
⚠️ Риск: ${risk.level} (${risk.score}/5)
${risk.reasons.map((r) => `   • ${r}`).join('\n')}

🎯 Стратегия: ${opportunity.opportunity}`;

  await sendTelegramNotification(userId, message);
}

module.exports = {
  GeneralAlert,
  createGeneralAlert,
  getUserGeneralAlerts,
  deleteGeneralAlert,
  toggleGeneralAlert,
};
