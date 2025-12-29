// bybit.js
const axios = require('axios');
const { sleep } = require('../utils/helpers');

const BYBIT_V5 = 'https://api.bybit.com';

const safeParseFloat = (v, fieldName = '') => {
  if (v === null || v === undefined || v === '') return NaN;
  const str = String(v).trim();
  // Проверка формата для funding: ожидается ±0.00... с 4+ знаками после точки
  if (fieldName.includes('funding') && !/^-?\d*\.\d{4,}$/.test(str)) {
    console.warn(`Invalid funding format in ${fieldName}: "${str}" — skipping`);
    return NaN;
  }
  const n = parseFloat(str);
  return Number.isFinite(n) ? n : NaN;
};

const safeParseInt = (v, fallback = 0) => {
  if (v === null || v === undefined || v === '') return fallback;
  const n = parseInt(String(v), 10);
  return Number.isNaN(n) ? fallback : n;
};

async function scanBybit() {
  try {
    console.log(
      'Starting Bybit v5 funding rates scan with adjusted validation...'
    );

    const categories = ['linear', 'inverse'];
    const debugSymbols = [
      '0GUSDT',
      'NILUSDT',
      'OGUSDT',
      'SOLUSDT',
      'SPELLUSDT',
      'TRUSTUSDT',
      'WAVESUSDT',
    ];
    const allResults = [];

    for (const category of categories) {
      const url = `${BYBIT_V5}/v5/market/tickers`;
      const params = { category };

      const resp = await axios.get(url, { params, timeout: 30_000 });

      if (resp.data.retCode !== 0) {
        console.error(`Bybit ${category} error:`, resp.data.retMsg);
        continue;
      }

      const list = resp.data.result.list || [];
      console.log(`Bybit ${category}: ${list.length} tickers`);

      for (const t of list) {
        if (t.deliveryTime && t.deliveryTime !== '0') continue;
        if (t.fundingFeeExpiryTime) continue;

        const symbol = t.symbol;
        if (!symbol) continue;

        // Приоритет predicted, fallback на current
        let fundingRateStr =
          t.predictedFundingRate ??
          t.fundingRate ??
          t.predicted_funding_rate ??
          t.funding_rate ??
          '';
        if (!fundingRateStr) continue;

        const rawFunding = safeParseFloat(
          fundingRateStr,
          `fundingRate for ${symbol}`
        );
        if (!Number.isFinite(rawFunding)) continue;

        let currentFunding = rawFunding;

        // Расширенная валидация: лимит ±1% (учитывая временные корректировки Bybit до ±0.375%+)
        if (Math.abs(currentFunding) > 1) {
          console.warn(
            `Extreme anomaly for ${symbol}: raw="${fundingRateStr}", parsed=${currentFunding.toFixed(
              4
            )}% — skipping`
          );
          continue;
        }

        // Детальное логирование только для debug-символов
        if (debugSymbols.includes(symbol)) {
          console.log(
            `${symbol} DEBUG: raw="${fundingRateStr}" | parsed raw=${rawFunding.toFixed(
              8
            )} | %= ${currentFunding.toFixed(4)} | turnover=${t.turnover24h}`
          );
        }

        const nextFundingTimeStr =
          t.nextFundingTime ?? t.next_funding_time ?? '';
        const nextFundingTime = safeParseInt(nextFundingTimeStr);

        const intervalMinutes = safeParseInt(
          t.fundingInterval ?? t.funding_interval,
          480
        );
        const fundingIntervalHours = intervalMinutes / 60;
        const fundingIntervalSeconds = intervalMinutes * 60;

        const markPrice = safeParseFloat(t.markPrice ?? t.mark_price ?? 0);
        const turnover24h = safeParseFloat(
          t.turnover24h ?? t.turnover_24h ?? 0
        );

        // Смягчённый фильтр по объёму: >1M USD для включения низколиквидных, но валидных пар
        if (turnover24h < 1_000_000) continue;

        allResults.push({
          exchange: 'bybit',
          contract: symbol,
          currentFunding: Number(currentFunding.toFixed(6)),
          med_seconds: fundingIntervalSeconds,
          med_hours: fundingIntervalHours,
          funding_interval: fundingIntervalSeconds,
          funding_next_apply: nextFundingTime,
          mark_price: markPrice,
          volume_24h_settle:
            turnover24h || safeParseFloat(t.volume24h ?? 0) * markPrice,
        });
      }

      await sleep(200);
    }

    console.log(`Bybit scan completed: ${allResults.length} valid contracts`);
    return allResults;
  } catch (err) {
    console.error('Bybit scan error:', err.response?.data || err.message);
    return [];
  }
}

module.exports = { scanBybit };
