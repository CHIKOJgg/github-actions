// Хранилище арбитражных оповещений (в памяти)
const arbitrageAlerts = new Map();
const arbitrageHistory = [];

class ArbitrageAlert {
  constructor(userId, config) {
    this.id =
      'arb_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9);
    this.userId = userId;
    this.pair = config.pair;
    this.exchangeA = config.exchangeA;
    this.exchangeB = config.exchangeB;
    this.condition = config.condition || 'difference';
    this.threshold = config.threshold || 0.002;
    this.direction = config.direction || 'both';
    this.isActive = config.isActive !== false;
    this.cooldown = config.cooldown || 300000; // 5 минут по умолчанию
    this.createdAt = new Date();
    this.lastTriggered = null;
    this.triggerCount = 0;
  }
}

function detectArbitrageOpportunities(scanResults) {
  const opportunities = [];

  // Группируем данные по парам
  const pairsMap = new Map();

  scanResults.forEach((item) => {
    if (!pairsMap.has(item.contract)) {
      pairsMap.set(item.contract, []);
    }
    pairsMap.get(item.contract).push(item);
  });

  // Ищем арбитражные возможности
  pairsMap.forEach((items, pair) => {
    if (items.length < 2) return;

    // Сравниваем каждую биржу с каждой
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i];
        const b = items[j];
        const difference = Math.abs(a.currentFunding - b.currentFunding);
        const percentageDiff =
          (difference /
            Math.min(Math.abs(a.currentFunding), Math.abs(b.currentFunding))) *
          100;

        if (difference > 0.001) {
          // Минимальная разница 0.1%
          opportunities.push({
            pair,
            exchangeA: a.exchange,
            exchangeB: b.exchange,
            fundingA: a.currentFunding,
            fundingB: b.currentFunding,
            difference,
            percentageDiff,
            volumeA: a.volume_24h_settle,
            volumeB: b.volume_24h_settle,
            opportunity:
              a.currentFunding > b.currentFunding
                ? `SHORT on ${a.exchange}, LONG on ${b.exchange}`
                : `LONG on ${a.exchange}, SHORT on ${b.exchange}`,
            timestamp: Date.now(),
          });
        }
      }
    }
  });

  return opportunities;
}

function createArbitrageAlert(userId, config) {
  const alert = new ArbitrageAlert(userId, config);

  if (!arbitrageAlerts.has(userId)) {
    arbitrageAlerts.set(userId, []);
  }
  arbitrageAlerts.get(userId).push(alert);

  return alert;
}

function getUserArbitrageAlerts(userId) {
  return arbitrageAlerts.get(userId) || [];
}

function deleteArbitrageAlert(userId, alertId) {
  const userAlerts = arbitrageAlerts.get(userId);
  if (!userAlerts) return false;

  const initialLength = userAlerts.length;
  arbitrageAlerts.set(
    userId,
    userAlerts.filter((alert) => alert.id !== alertId)
  );

  return arbitrageAlerts.get(userId).length !== initialLength;
}

function toggleArbitrageAlert(userId, alertId) {
  const userAlerts = arbitrageAlerts.get(userId);
  if (!userAlerts) return null;

  const alert = userAlerts.find((a) => a.id === alertId);
  if (alert) {
    alert.isActive = !alert.isActive;
    return alert;
  }

  return null;
}
function calculateRealProfit(opportunity, capital = 1000) {
  // Комиссии бирж (taker fees)
  const fees = {
    binance: 0.04 / 100, // 0.04%
    gate: 0.05 / 100, // 0.05%
    bybit: 0.055 / 100, // 0.055%
    okx: 0.06 / 100, // 0.06%
  };

  // Расчет проскальзывания на основе объема
  const slippage = calculateSlippage(opportunity.volumeA, opportunity.volumeB);

  // Ежечасная прибыль
  const hourlyProfit = capital * opportunity.difference;

  // Вычитаем комиссии (открытие + закрытие позиции)
  const totalFees =
    capital * (fees[opportunity.exchangeA] + fees[opportunity.exchangeB]) * 2;

  // Вычитаем проскальзывание
  const totalSlippage = capital * slippage;

  // Чистая ежечасная прибыль
  const netHourlyProfit = hourlyProfit - totalFees - totalSlippage;

  // Годовая доходность (APY)
  const apy = (netHourlyProfit / capital) * 24 * 365 * 100;

  return {
    grossHourly: hourlyProfit,
    netHourly: netHourlyProfit,
    fees: totalFees,
    slippage: totalSlippage,
    apy: apy,
    dailyProfit: netHourlyProfit * 24,
    weeklyProfit: netHourlyProfit * 24 * 7,
  };
}

function calculateSlippage(volumeA, volumeB) {
  const minVolume = Math.min(volumeA, volumeB);
  if (minVolume > 10000000) return 0.0001; // 0.01% для высоколиквидных
  if (minVolume > 1000000) return 0.0003; // 0.03% для средних
  if (minVolume > 100000) return 0.0008; // 0.08% для низких
  return 0.0015; // 0.15% для очень низких
}

function assessRisk(opportunity) {
  let riskScore = 0;
  const reasons = [];

  // Риск по объему
  if (opportunity.volumeA < 500000 || opportunity.volumeB < 500000) {
    riskScore += 3;
    reasons.push('Очень низкая ликвидность');
  } else if (opportunity.volumeA < 2000000 || opportunity.volumeB < 2000000) {
    riskScore += 1;
    reasons.push('Низкая ликвидность');
  }

  // Риск по волатильности funding rate
  if (opportunity.percentageDiff > 100) {
    riskScore += 2;
    reasons.push('Высокая волатильность ставок');
  }

  // Риск по разнице в периодах финансирования
  // ... можно добавить логику

  return {
    score: riskScore,
    level: riskScore >= 4 ? 'HIGH' : riskScore >= 2 ? 'MEDIUM' : 'LOW',
    reasons: reasons,
  };
}

function detectArbitrageOpportunities(scanResults) {
  const opportunities = [];

  // Группируем данные по парам
  const pairsMap = new Map();

  scanResults.forEach((item) => {
    if (!pairsMap.has(item.contract)) {
      pairsMap.set(item.contract, []);
    }
    pairsMap.get(item.contract).push(item);
  });

  // Ищем арбитражные возможности
  pairsMap.forEach((items, pair) => {
    if (items.length < 2) return;

    // Сравниваем каждую биржу с каждой
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i];
        const b = items[j];
        const difference = Math.abs(a.currentFunding - b.currentFunding);
        const percentageDiff =
          (difference /
            Math.min(Math.abs(a.currentFunding), Math.abs(b.currentFunding))) *
          100;

        // Минимальная разница 0.05% для фильтрации шума
        if (difference > 0.0005) {
          const opportunity = {
            pair,
            exchangeA: a.exchange,
            exchangeB: b.exchange,
            fundingA: a.currentFunding,
            fundingB: b.currentFunding,
            difference,
            percentageDiff,
            volumeA: a.volume_24h_settle,
            volumeB: b.volume_24h_settle,
            markPriceA: a.mark_price,
            markPriceB: b.mark_price,
            opportunity:
              a.currentFunding > b.currentFunding
                ? `SHORT on ${a.exchange}, LONG on ${b.exchange}`
                : `LONG on ${a.exchange}, SHORT on ${b.exchange}`,
            timestamp: Date.now(),
          };

          // Добавляем расчет прибыли и рисков
          opportunity.profit = calculateRealProfit(opportunity);
          opportunity.risk = assessRisk(opportunity);
          opportunity.score = calculateOpportunityScore(opportunity);

          opportunities.push(opportunity);
        }
      }
    }
  });

  // Сортируем по score (прибыльность/риск)
  return opportunities.sort((a, b) => b.score - a.score);
}

// Расчет комиссий для разных бирж
const EXCHANGE_FEES = {
  binance: { taker: 0.04 / 100, maker: 0.02 / 100 },
  gate: { taker: 0.05 / 100, maker: 0.025 / 100 },
  bybit: { taker: 0.055 / 100, maker: 0.02 / 100 },
  okx: { taker: 0.06 / 100, maker: 0.03 / 100 },
};

// Расчет проскальзывания на основе объема
function calculateSlippage(volumeA, volumeB) {
  const minVolume = Math.min(volumeA, volumeB);
  if (minVolume > 10000000) return 0.0001; // 0.01% для высоколиквидных
  if (minVolume > 1000000) return 0.0003; // 0.03% для средних
  if (minVolume > 100000) return 0.0008; // 0.08% для низких
  return 0.0015; // 0.15% для очень низких
}

// Расчет реальной прибыли с учетом всех затрат
function calculateRealProfit(opportunity, capital = 1000) {
  const feesA = EXCHANGE_FEES[opportunity.exchangeA]?.taker || 0.0005;
  const feesB = EXCHANGE_FEES[opportunity.exchangeB]?.taker || 0.0005;

  // Расчет проскальзывания
  const slippage = calculateSlippage(opportunity.volumeA, opportunity.volumeB);

  // Ежечасная валовая прибыль
  const grossHourlyProfit = capital * opportunity.difference;

  // Комиссии (открытие + закрытие позиции на двух биржах)
  const totalFees = capital * (feesA + feesB) * 2;

  // Проскальзывание (вход + выход)
  const totalSlippage = capital * slippage * 2;

  // Чистая ежечасная прибыль
  const netHourlyProfit = grossHourlyProfit - totalFees - totalSlippage;

  // Расчет доходности
  const hourlyReturn = (netHourlyProfit / capital) * 100;
  const dailyReturn = hourlyReturn * 24;
  const weeklyReturn = dailyReturn * 7;
  const annualReturn = dailyReturn * 365;

  return {
    grossHourly: grossHourlyProfit,
    netHourly: netHourlyProfit,
    fees: totalFees,
    slippage: totalSlippage,
    hourlyReturn: hourlyReturn,
    dailyReturn: dailyReturn,
    weeklyReturn: weeklyReturn,
    annualReturn: annualReturn,
    // Для удобства - абсолютные значения
    netDaily: netHourlyProfit * 24,
    netWeekly: netHourlyProfit * 24 * 7,
    netAnnual: netHourlyProfit * 24 * 365,
  };
}

// Оценка риска возможности
function assessRisk(opportunity) {
  let riskScore = 0;
  const reasons = [];

  // Риск по объему ликвидности
  const minVolume = Math.min(opportunity.volumeA, opportunity.volumeB);
  if (minVolume < 500000) {
    riskScore += 3;
    reasons.push('🚨 Очень низкая ликвидность');
  } else if (minVolume < 2000000) {
    riskScore += 1;
    reasons.push('⚠️ Низкая ликвидность');
  }

  // Риск по волатильности funding rate
  if (opportunity.percentageDiff > 100) {
    riskScore += 2;
    reasons.push('📈 Высокая волатильность ставок');
  } else if (opportunity.percentageDiff > 50) {
    riskScore += 1;
    reasons.push('📊 Умеренная волатильность');
  }

  // Риск по абсолютной разнице (слишком большая разница может быть временной аномалией)
  if (opportunity.difference > 0.01) {
    // 1%
    riskScore += 2;
    reasons.push('🎭 Возможная временная аномалия');
  }

  // Определение уровня риска
  let riskLevel;
  if (riskScore >= 4) {
    riskLevel = 'HIGH';
  } else if (riskScore >= 2) {
    riskLevel = 'MEDIUM';
  } else {
    riskLevel = 'LOW';
  }

  return {
    score: riskScore,
    level: riskLevel,
    reasons: reasons,
  };
}

// Расчет скоринга для сортировки (прибыльность / риск)
function calculateOpportunityScore(opportunity) {
  const profit = opportunity.profit;
  const risk = opportunity.risk;

  // Базовый score на основе годовой доходности
  let score = profit.annualReturn;

  // Корректировки на основе риска
  if (risk.level === 'HIGH') score *= 0.3;
  else if (risk.level === 'MEDIUM') score *= 0.7;
  // LOW risk оставляем как есть

  // Бонус за высокую ликвидность
  const minVolume = Math.min(opportunity.volumeA, opportunity.volumeB);
  if (minVolume > 5000000) score *= 1.2;

  return score;
}
module.exports = {
  ArbitrageAlert,
  detectArbitrageOpportunities,
  createArbitrageAlert,
  getUserArbitrageAlerts,
  deleteArbitrageAlert,
  toggleArbitrageAlert,
  arbitrageHistory,
};
