// backend/services/scanMEXC.js
const axios = require('axios');
const { sleep } = require('../utils/helpers');

const MEXC_BASE = 'https://contract.mexc.com';

const MAX_CONCURRENCY = 4;
const RETRY_ATTEMPTS = 3;
const RETRY_DELAY = 300;

// Retry wrapper
async function retry(fn, attempts = RETRY_ATTEMPTS, delay = RETRY_DELAY) {
  let last;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (err) {
      last = err;
      await sleep(delay * 2 ** i);
    }
  }
  throw last;
}

// Concurrency limiter
async function mapWithConcurrency(items, concurrency, worker) {
  const results = new Array(items.length);
  let idx = 0;

  async function runner() {
    while (idx < items.length) {
      const myIndex = idx++;
      try {
        results[myIndex] = await worker(items[myIndex], myIndex);
      } catch (e) {
        results[myIndex] = null;
      }
    }
  }

  const threads = Array.from(
    { length: Math.min(concurrency, items.length) },
    runner
  );
  await Promise.all(threads);
  return results;
}

async function scanMEXC() {
  try {
    console.log('Starting MEXC scan (optimized)...');

    // 1. Get all contract details (1 request)
    const r = await retry(() =>
      axios.get(`${MEXC_BASE}/api/v1/contract/detail`, { timeout: 20000 })
    );

    const contracts = r.data.data || [];
    console.log(`MEXC: Found ${contracts.length} total contracts`);

    // Only USDT contracts
    const usdtContracts = contracts.filter(
      (c) =>
        c.symbol &&
        c.symbol.includes('USDT') &&
        !c.symbol.includes('1_USDT') &&
        !c.symbol.includes('1000')
    );

    console.log(`MEXC: Processing ${usdtContracts.length} USDT contracts`);

    const results = [];

    const processed = await mapWithConcurrency(
      usdtContracts,
      MAX_CONCURRENCY,
      async (contract) => {
        const symbol = contract.symbol;

        try {
          // Fetch funding + ticker in parallel
          const [fundingR, tickerR] = await Promise.allSettled([
            retry(() =>
              axios.get(`${MEXC_BASE}/api/v1/contract/funding_rate/${symbol}`, {
                timeout: 10000,
              })
            ),
            retry(() =>
              axios.get(`${MEXC_BASE}/api/v1/contract/ticker`, {
                params: { symbol },
                timeout: 10000,
              })
            ),
          ]);

          const fundingInfo =
            fundingR.status === 'fulfilled' ? fundingR.value.data.data : null;

          const ticker =
            tickerR.status === 'fulfilled' ? tickerR.value.data.data : null;

          if (!ticker) return null;

          const currentFunding =
            fundingInfo && fundingInfo.fundingRate !== undefined
              ? parseFloat(fundingInfo.fundingRate)
              : 0;

          const mark =
            parseFloat(ticker.fairPrice) || parseFloat(ticker.lastPrice) || 0;

          const vol24 = parseFloat(ticker.volume24) || 0;
          const nextFunding = fundingInfo?.nextSettleTime
            ? Number(fundingInfo.nextSettleTime)
            : 0;

          // Skip totally broken values
          if (!isFinite(currentFunding)) return null;

          return {
            exchange: 'mexc',
            contract: symbol,
            currentFunding,
            med_seconds: 28800,
            med_hours: 8,
            funding_interval: 28800,
            funding_next_apply: nextFunding,
            mark_price: mark,
            volume_24h_settle: vol24,
          };
        } catch (err) {
          console.log(`MEXC: Error ${symbol} — ${err.message}`);
          return null;
        } finally {
          await sleep(40);
        }
      }
    );

    const valid = processed.filter(Boolean);

    console.log(`MEXC scan complete: ${valid.length} valid results`);

    return valid;
  } catch (err) {
    console.error('Error scanning MEXC:', err.message);
    return [];
  }
}

module.exports = { scanMEXC };
