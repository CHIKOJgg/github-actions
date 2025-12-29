// backend/services/scanBinance.js
const axios = require('axios');
const { median, sleep } = require('../utils/helpers');
const { FUNDING_HISTORY_LIMIT } = require('../config/constants');

const BINANCE_BASE = 'https://fapi.binance.com';

// Простейший семафор для ограничения concurrency
async function mapWithConcurrency(arr, maxConcurrency, worker) {
  const results = [];
  let i = 0;
  const runners = new Array(Math.min(maxConcurrency, arr.length))
    .fill(0)
    .map(async () => {
      while (i < arr.length) {
        const idx = i++;
        try {
          results[idx] = await worker(arr[idx], idx);
        } catch (err) {
          results[idx] = null;
        }
      }
    });
  await Promise.all(runners);
  return results;
}

// Retry с экспоненциальным backoff
async function retryRequest(fn, attempts = 3, baseDelay = 300) {
  let lastErr;
  for (let a = 0; a < attempts; a++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const delay = baseDelay * Math.pow(2, a);
      await sleep(delay);
    }
  }
  throw lastErr;
}

// Получаем все 24h тикеры (один запрос)
async function fetchAllTickers() {
  const url = `${BINANCE_BASE}/fapi/v1/ticker/24hr`;
  const res = await retryRequest(
    () => axios.get(url, { timeout: 30000 }),
    3,
    300
  );
  return res.data || [];
}

// Получаем premiumIndex для символа (current funding)
async function fetchPremiumIndex(symbol) {
  const url = `${BINANCE_BASE}/fapi/v1/premiumIndex`;
  const res = await retryRequest(
    () =>
      axios.get(url, {
        params: { symbol },
        timeout: 15000,
      }),
    2,
    300
  );
  return res.data || null;
}

// Получаем историю funding (только как fallback)
async function fetchFundingHistory(
  symbol,
  limit = FUNDING_HISTORY_LIMIT || 20
) {
  const url = `${BINANCE_BASE}/fapi/v1/fundingRate`;
  const res = await retryRequest(
    () =>
      axios.get(url, {
        params: { symbol, limit },
        timeout: 15000,
      }),
    2,
    400
  );
  return res.data || [];
}

async function scanBinance() {
  try {
    console.log('Starting Binance scan (optimized)...');

    const tickersAll = await fetchAllTickers();
    console.log(`Binance: Found ${tickersAll.length} tickers total`);

    // Фильтруем USDT/BUSD пары (без undefined)
    const usdtTickers = tickersAll.filter(
      (t) =>
        t &&
        t.symbol &&
        (t.symbol.endsWith('USDT') || t.symbol.endsWith('BUSD'))
    );
    console.log(`Binance: Processing ${usdtTickers.length} USDT/BUSD pairs`);

    const results = [];

    // Параметры: ограничение параллельных запросов для premiumIndex/fundingHistory
    const CONCURRENCY = 6;
    const BATCH_SLEEP_MS = 500;

    const processed = await mapWithConcurrency(
      usdtTickers,
      CONCURRENCY,
      async (t) => {
        try {
          const symbol = t.symbol;
          // данные из /ticker/24hr
          const vol24 = parseFloat(t.quoteVolume || t.volume || 0) || 0;
          const mark = parseFloat(t.lastPrice || t.last || 0) || 0;

          // сначала пробуем получить premiumIndex (быстрое текущее значение)
          let currentFunding = 0;
          let funding_next_apply = 0;
          try {
            const prem = await fetchPremiumIndex(symbol);
            if (
              prem &&
              (prem.lastFundingRate !== undefined ||
                prem.lastFundingRate !== null)
            ) {
              currentFunding = parseFloat(prem.lastFundingRate) || 0;
              funding_next_apply = Number(prem.nextFundingTime) || 0;
            } else if (
              prem &&
              prem.lastFundingRate === undefined &&
              prem.lastFundingRate === null &&
              prem.hasOwnProperty('lastFundingRate')
            ) {
              currentFunding = parseFloat(prem.lastFundingRate) || 0;
              funding_next_apply = Number(prem.nextFundingTime) || 0;
            }
          } catch (e) {
            // premiumIndex failed — попробуем получить funding history (ограниченно)
            try {
              const histRaw = await fetchFundingHistory(symbol, 5); // короткая история
              if (Array.isArray(histRaw) && histRaw.length) {
                const last = histRaw[histRaw.length - 1];
                currentFunding = parseFloat(last?.fundingRate) || 0;
                funding_next_apply = Number(last?.fundingTime) || 0;
              }
            } catch (errInner) {
              // неудача fallback — оставляем 0
            }
          }

          // фильтруем явные невалидные значения
          if (!isFinite(currentFunding)) currentFunding = 0;
          if (!isFinite(funding_next_apply)) funding_next_apply = 0;

          // Собираем результат
          return {
            exchange: 'binance',
            contract: symbol,
            currentFunding,
            med_seconds: null, // не всегда доступно без глубокой истории
            med_hours: null,
            funding_interval: null,
            funding_next_apply,
            mark_price: mark,
            volume_24h_settle: vol24,
          };
        } catch (err) {
          console.log(
            `Binance: Error processing ${t.symbol} - ${err.message || err}`
          );
          return null;
        } finally {
          // небольшой throttle, чтобы не бомбить
          await sleep(50);
        }
      }
    );

    const valid = processed.filter(Boolean);
    results.push(...valid);

    console.log(
      `Binance scan completed: ${results.length} total results from ${usdtTickers.length} pairs`
    );
    return results;
  } catch (error) {
    console.error('Error scanning Binance:', error.message || error);
    return [];
  }
}

module.exports = { scanBinance };
