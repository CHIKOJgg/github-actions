// backend/services/scanGate.js
const axios = require('axios');
const { median, sleep } = require('../utils/helpers');
const { SETTLE, FUNDING_HISTORY_LIMIT } = require('../config/constants');

const GATE_BASE = 'https://fx-api.gateio.ws/api/v4';

// ограничение параллельных запросов
async function mapWithConcurrency(arr, maxConcurrency, worker) {
  const results = new Array(arr.length);
  let i = 0;

  async function runner() {
    while (i < arr.length) {
      const idx = i++;
      try {
        results[idx] = await worker(arr[idx], idx);
      } catch (err) {
        results[idx] = null;
      }
    }
  }

  const runners = Array.from(
    { length: Math.min(maxConcurrency, arr.length) },
    runner
  );
  await Promise.all(runners);
  return results;
}

async function retry(fn, attempts = 3, delay = 300) {
  let last;
  for (let a = 0; a < attempts; a++) {
    try {
      return await fn();
    } catch (err) {
      last = err;
      await sleep(delay * Math.pow(2, a));
    }
  }
  throw last;
}

// Основной сканер Gate.io
async function scanGate() {
  try {
    console.log('Starting Gate.io scan (optimized)...');

    // 1. Получаем тикеры (один запрос)
    const tickersRes = await retry(() =>
      axios.get(`${GATE_BASE}/futures/${SETTLE}/tickers`, { timeout: 30000 })
    );
    const tickers = tickersRes.data || [];

    console.log(`Gate: Found ${tickers.length} tickers`);

    const candidates = tickers
      .filter((t) => t && t.contract)
      .sort(
        (a, b) => Number(b.volume_24h_settle) - Number(a.volume_24h_settle)
      );

    console.log(`Gate: Processing ${candidates.length} contracts`);

    // ограничим параллельность
    const CONCURRENCY = 6;

    const results = await mapWithConcurrency(
      candidates,
      CONCURRENCY,
      async (t) => {
        const contract = t.contract;

        try {
          const vol24 =
            parseFloat(t.volume_24h_settle || t.volume_24h || 0) || 0;
          const mark = parseFloat(t.mark_price || t.last || 0) || 0;

          // 2. Быстрый путь: контракт info содержит funding_rate и funding_next_apply
          let fundingRate = parseFloat(t.funding_rate) || 0;
          let nextFunding = Number(t.funding_next_apply) || 0;

          // Если значения отсутствуют — делаем fallback на /contracts/{id}
          if (!fundingRate || !nextFunding) {
            try {
              const info = await retry(() =>
                axios.get(
                  `${GATE_BASE}/futures/${SETTLE}/contracts/${contract}`,
                  {
                    timeout: 10000,
                  }
                )
              );
              const d = info.data || {};
              fundingRate = parseFloat(fundingRate || d.funding_rate || 0);
              nextFunding = Number(nextFunding || d.funding_next_apply || 0);
            } catch (e) {
              console.log(`Gate: Info fallback failed for ${contract}`);
            }
          }

          // fallback 2: funding history, чтобы получить med (interval)
          let med = null;

          try {
            const histRes = await retry(() =>
              axios.get(`${GATE_BASE}/futures/${SETTLE}/funding_rate`, {
                params: { contract, limit: 20 },
                timeout: 12000,
              })
            );
            const hist = histRes.data || [];
            if (hist.length > 1) {
              const times = hist.map((x) => Number(x.t)).sort((a, b) => a - b);
              const deltas = [];
              for (let i = 1; i < times.length; i++)
                deltas.push(times[i] - times[i - 1]);
              med = median(deltas);
            }
          } catch {}

          return {
            exchange: 'gate',
            contract,
            currentFunding: fundingRate,
            med_seconds: med,
            med_hours: med ? +(med / 3600).toFixed(3) : null,
            funding_interval: med,
            funding_next_apply: nextFunding,
            mark_price: mark,
            volume_24h_settle: vol24,
          };
        } catch (err) {
          console.log(`Gate: Error for ${contract} — ${err.message}`);
          return null;
        } finally {
          await sleep(40);
        }
      }
    );

    const valid = results.filter(Boolean);

    console.log(`Gate scan complete: ${valid.length} results`);
    return valid;
  } catch (err) {
    console.error('Error scanning Gate.io:', err.message || err);
    return [];
  }
}

module.exports = { scanGate };
