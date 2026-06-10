import { detectArbitrageOpportunities } from '../services/arbitrageService.js';
import { ExchangeResult } from '../types/index.js';

jest.mock('../services/prisma.js', () => ({
  prisma: {},
}));

function createMockExchangeResult(overrides: Partial<ExchangeResult> = {}): ExchangeResult {
  return {
    exchange: 'binance',
    contract: 'BTC-USDT',
    currentFunding: 0.0001,
    funding_interval_seconds: 28800,
    funding_interval_hours: 8,
    funding_interval_source: 'default',
    funding_rate_per_hour: 0.0000125,
    funding_rate_per_day: 0.0003,
    annualized_rate: 0.1095,
    funding_next_apply: Date.now() + 3600000,
    time_until_next_funding_seconds: 3600,
    mark_price: 50000,
    volume_24h_settle: 10000000,
    med_seconds: 28800,
    med_hours: 8,
    ...overrides,
  };
}

describe('detectArbitrageOpportunities', () => {
  it('should return empty for less than 2 results', () => {
    const results = [createMockExchangeResult()];
    const opportunities = detectArbitrageOpportunities(results);
    expect(opportunities).toHaveLength(0);
  });

  it('should detect arbitrage between different exchanges', () => {
    const results = [
      createMockExchangeResult({
        exchange: 'binance',
        funding_rate_per_hour: 0.0001,
        funding_rate_per_day: 0.0024,
      }),
      createMockExchangeResult({
        exchange: 'gate',
        funding_rate_per_hour: 0.00005,
        funding_rate_per_day: 0.0012,
      }),
    ];
    const opportunities = detectArbitrageOpportunities(results);
    expect(opportunities.length).toBeGreaterThan(0);
    expect(opportunities[0].pair).toBe('BTC-USDT');
  });

  it('should not detect arbitrage for same exchange', () => {
    const results = [
      createMockExchangeResult({ exchange: 'binance', funding_rate_per_hour: 0.0001 }),
      createMockExchangeResult({ exchange: 'binance', funding_rate_per_hour: 0.0001 }),
    ];
    const opportunities = detectArbitrageOpportunities(results);
    expect(opportunities).toHaveLength(0);
  });

  it('should flag interval mismatch', () => {
    const results = [
      createMockExchangeResult({
        exchange: 'binance',
        funding_rate_per_hour: 0.0001,
        funding_interval_hours: 8,
      }),
      createMockExchangeResult({
        exchange: 'gate',
        funding_rate_per_hour: 0.00005,
        funding_interval_hours: 1,
      }),
    ];
    const opportunities = detectArbitrageOpportunities(results);
    expect(opportunities.length).toBeGreaterThan(0);
    expect(opportunities[0].intervalMismatch).toBe(true);
  });

  it('should sort by score (best first)', () => {
    const results = [
      createMockExchangeResult({
        exchange: 'binance',
        contract: 'ETH-USDT',
        funding_rate_per_hour: 0.00005,
        volume_24h_settle: 5000000,
      }),
      createMockExchangeResult({
        exchange: 'gate',
        contract: 'ETH-USDT',
        funding_rate_per_hour: 0.0001,
        volume_24h_settle: 5000000,
      }),
      createMockExchangeResult({
        exchange: 'binance',
        contract: 'BTC-USDT',
        funding_rate_per_hour: 0.0002,
        volume_24h_settle: 5000000,
      }),
      createMockExchangeResult({
        exchange: 'gate',
        contract: 'BTC-USDT',
        funding_rate_per_hour: 0.00005,
        volume_24h_settle: 5000000,
      }),
    ];
    const opportunities = detectArbitrageOpportunities(results);
    if (opportunities.length >= 2) {
      expect(opportunities[0].score).toBeGreaterThanOrEqual(opportunities[1].score);
    }
  });
});
