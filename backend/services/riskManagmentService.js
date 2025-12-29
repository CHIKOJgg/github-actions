class RiskManagementService {
  constructor() {
    this.maxPositionSize = 0.02; // 2% капитала на сделку
    this.dailyLossLimit = 0.05; // 5% дневной лимит потерь
    this.maxDrawdown = 0.15; // 15% максимальная просадка
  }

  calculatePositionSize(capital, opportunity) {
    // Формула Келли для оптимального размера позиции
    const winProbability = this.estimateWinProbability(opportunity);
    const winLossRatio = this.calculateWinLossRatio(opportunity);

    // Kelly Criterion: f = p - (1-p)/b
    const kellyFraction = winProbability - (1 - winProbability) / winLossRatio;

    // Консервативный Келли (половина)
    const conservativeKelly = kellyFraction * 0.5;

    // Ограничиваем максимальный размер
    const positionSize = Math.min(conservativeKelly, this.maxPositionSize);

    return Math.max(positionSize, 0.005); // минимум 0.5%
  }

  estimateWinProbability(opportunity) {
    // На основе исторических данных и метрик
    let probability = 0.7; // базовая вероятность

    // Корректировки на основе факторов
    if (opportunity.volumeA > 5000000 && opportunity.volumeB > 5000000) {
      probability += 0.1; // Высокая ликвидность
    }

    if (opportunity.risk.level === 'LOW') {
      probability += 0.15;
    } else if (opportunity.risk.level === 'HIGH') {
      probability -= 0.2;
    }

    return Math.min(Math.max(probability, 0.3), 0.95);
  }

  calculateWinLossRatio(opportunity) {
    // Отношение потенциальной прибыли к потенциальным потерям
    const potentialProfit = opportunity.profit.dailyProfit;
    const potentialLoss = this.estimatePotentialLoss(opportunity);

    return potentialProfit / potentialLoss;
  }

  estimatePotentialLoss(opportunity) {
    // Оценка максимальных потерь (например, при развороте funding rate)
    return opportunity.profit.grossHourly * 2; // Упрощенная оценка
  }
}
