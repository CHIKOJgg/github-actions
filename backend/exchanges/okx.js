// backend/services/scanOKX.js
const axios = require('axios');
const { sleep } = require('../utils/helpers');

const OKX_BASE = 'https://www.okx.com';
const MAX_CONCURRENCY = 5; // умеренный параллелизм
const RETRY_ATTEMPTS = 3;
const RETRY_DELAY_MS = 300;

// ---- retry wrapper ----
async function retry(fn, attempts = RETRY_ATTEMPTS, delay = RETRY_DELAY_MS) {
  let last;
  for (let a = 0; a < attempts; a++) {
    try {
      return await fn();
    } catch (err) {
      last = err;
      await sleep(delay * 2 ** a); // backoff
    }
  }
  throw last;
}

// ---- limited concurrency ----
async function mapWithConcurrency(items, concurrency, worker) {
  const results = new Array(items.length);
  let idx = 0;

  async function runner() {
    while (idx < items.length) {
      const myIndex = idx++;
      try {
        results[myIndex] = await worker(items[myIndex], myIndex);
      } catch (err) {
        results[myIndex] = null;
      }
    }
  }

  const threads = Array.from({ length: concurrency }, runner);
  await Promise.all(threads);
  return results;
}

// ---- MAIN ----
async function scanOKX() {
  try {
    console.log('Starting OKX scan (optimized)...');

    // STEP 1 — Instruments list
    const instrumentsRes = await retry(() =>
      axios.get(`${OKX_BASE}/api/v5/public/instruments`, {
        params: { instType: 'SWAP' },
        timeout: 30000,
      })
    );

    const instruments = instrumentsRes.data.data || [];
    console.log(`OKX: Found ${instruments.length} SWAP instruments`);

    // filter USDT SWAP
    const usdtInstruments = instruments.filter(
      (i) => i.instId && i.instId.includes('-USDT-') && i.state === 'live'
    );

    console.log(`OKX: Processing ${usdtInstruments.length} USDT instruments`);

    // STEP 2 — tickers (1 request)
    const tickersRes = await retry(() =>
      axios.get(`${OKX_BASE}/api/v5/market/tickers`, {
        params: { instType: 'SWAP' },
        timeout: 30000,
      })
    );

    const tickers = tickersRes.data.data || [];
    const tickerMap = new Map();
    for (const t of tickers) {
      tickerMap.set(t.instId, t);
    }

    // STEP 3 — fetch funding rate per instrument (limited concurrency)
    const results = await mapWithConcurrency(
      usdtInstruments,
      MAX_CONCURRENCY,
      async (instr) => {
        const symbol = instr.instId;
        try {
          const ticker = tickerMap.get(symbol);
          if (!ticker) return null;

          // MAIN API CALL — fundingRate
          const fundingRes = await retry(() =>
            axios.get(`${OKX_BASE}/api/v5/public/funding-rate`, {
              params: { instId: symbol },
              timeout: 15000,
            })
          );

          const fr = fundingRes.data.data?.[0];
          const currentFunding = parseFloat(fr?.fundingRate) || 0;
          const nextFundingMs = fr?.fundingTime
            ? new Date(fr.fundingTime).getTime()
            : 0;

          const mark = parseFloat(ticker.last) || 0;
          const vol24 = parseFloat(ticker.vol24h) || 0;

          return {
            exchange: 'okx',
            contract: symbol,
            currentFunding,
            med_seconds: 28800,
            med_hours: 8,
            funding_interval: 28800,
            funding_next_apply: nextFundingMs,
            mark_price: mark,
            volume_24h_settle: vol24,
          };
        } catch (err) {
          console.log(`OKX: Error processing ${symbol} — ${err.message}`);
          return null;
        } finally {
          await sleep(40); // gentle throttle
        }
      }
    );

    const valid = results.filter(Boolean);
    console.log(`OKX scan complete: ${valid.length} valid results`);

    return valid;
  } catch (err) {
    console.error('Error scanning OKX:', err.message);
    return [];
  }
}

module.exports = { scanOKX };
