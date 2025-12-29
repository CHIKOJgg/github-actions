// services/scanService.js (полный код)
const { scanGate } = require('../exchanges/gate');
const { scanBinance } = require('../exchanges/binance');
const { scanBybit } = require('../exchanges/bybit');
const { scanMEXC } = require('../exchanges/mexc');
const { scanOKX } = require('../exchanges/okx');
const { sleep } = require('../utils/helpers');
const FundingHistory = require('../models/FundingHistory');

async function runScanFor(exchanges = ['gate']) {
  const out = [];

  for (const ex of exchanges) {
    try {
      console.log(`\n=== Starting scan for ${ex} ===`);
      let results = [];

      if (ex === 'gate') {
        results = await scanGate();
      } else if (ex === 'binance') {
        results = await scanBinance();
      } else if (ex === 'bybit') {
        results = await scanBybit();
      } else if (ex === 'mexc') {
        results = await scanMEXC();
      } else if (ex === 'okx') {
        results = await scanOKX();
      }

      console.log(`${ex.toUpperCase()}: ${results.length} results`);
      out.push(...results);

      await sleep(1000);
    } catch (e) {
      console.error(`Scan error for ${ex}:`, e.message);
    }
  }

  console.log(`\nTotal results from all exchanges: ${out.length}`);
  return out;
}

async function saveToHistory(results) {
  try {
    for (const item of [...results.hourly, ...results.twohour]) {
      const key = `${item.exchange}:${item.contract}`;
      let doc = await FundingHistory.findOne({ key });
      if (!doc) {
        doc = new FundingHistory({ key, records: [] });
      }
      doc.records.push({ timestamp: new Date(), funding: item.currentFunding });
      if (doc.records.length > 1000) doc.records.shift();
      await doc.save();
    }
  } catch (e) {
    console.error('Error saving history:', e);
  }
}

// Ваша существующая функция processScanResults остается без изменений
async function processScanResults(all) {
  // Сделал async для await
  console.log(`Processing ${all.length} total records from all exchanges`);

  const cleaned = all.filter(
    (x) =>
      x &&
      x.currentFunding !== undefined &&
      x.currentFunding !== null &&
      !isNaN(x.currentFunding) &&
      Math.abs(x.currentFunding) >= 0 &&
      (x.volume_24h_settle || 0) >= 0
  );

  console.log(`After cleaning: ${cleaned.length} valid records`);

  // Рассчитываем динамические пороги на основе всех данных
  const fundingRates = cleaned
    .map((x) => Math.abs(x.currentFunding))
    .filter((rate) => rate > 0);
  const medianFunding =
    fundingRates.length > 0
      ? fundingRates.sort((a, b) => a - b)[Math.floor(fundingRates.length / 2)]
      : 0.0001;

  // Используем более низкие пороги для включения большего количества данных
  const dynamicMinFunding = Math.max(0.00001, medianFunding * 0.3); // Еще более низкий порог

  console.log(
    `Dynamic min funding: ${dynamicMinFunding}, Median: ${medianFunding}`
  );

  // Расширяем временные интервалы чтобы включить больше данных
  const HOURLY_SEC = 3600 * 12; // 12 часов
  const TWO_HOUR_SEC = 3600 * 36; // 36 часов

  const hourly = cleaned.filter(
    (x) =>
      (x.med_seconds <= HOURLY_SEC || !x.med_seconds) && // Включаем те, у которых нет данных о времени
      Math.abs(x.currentFunding) >= dynamicMinFunding &&
      x.volume_24h_settle >= 1000 // Очень низкий минимальный объем
  );

  const twohour = cleaned.filter(
    (x) =>
      x.med_seconds > HOURLY_SEC &&
      x.med_seconds <= TWO_HOUR_SEC &&
      Math.abs(x.currentFunding) >= dynamicMinFunding &&
      x.volume_24h_settle >= 1000
  );

  // Если категории пустые, показываем все результаты с положительным funding rate
  let fallbackResults = [];
  if (hourly.length === 0 && twohour.length === 0) {
    console.log(
      'Using fallback results - showing all opportunities with significant funding'
    );
    fallbackResults = cleaned
      .filter((x) => Math.abs(x.currentFunding) >= 0.00001) // Очень низкий порог
      .sort((a, b) => Math.abs(b.currentFunding) - Math.abs(a.currentFunding));
  }

  console.log(`Hourly opportunities: ${hourly.length}`);
  console.log(`Two-hour opportunities: ${twohour.length}`);
  console.log(`Fallback opportunities: ${fallbackResults.length}`);

  // Сортируем по абсолютному значению funding rate (убывание)
  hourly.sort(
    (a, b) => Math.abs(b.currentFunding) - Math.abs(a.currentFunding)
  );
  twohour.sort(
    (a, b) => Math.abs(b.currentFunding) - Math.abs(a.currentFunding)
  );
  fallbackResults.sort(
    (a, b) => Math.abs(b.currentFunding) - Math.abs(a.currentFunding)
  );

  const result = {
    hourly: hourly.slice(0, 100), // Ограничиваем количество для производительности
    twohour: twohour.slice(0, 100),
    fallback: fallbackResults.slice(0, 100),
    scanned: cleaned.length,
    metrics: {
      minFundingUsed: dynamicMinFunding,
      totalOpportunities:
        hourly.length + twohour.length + fallbackResults.length,
      exchanges: [...new Set(cleaned.map((x) => x.exchange))], // Список бирж с данными
    },
  };

  // Запуск сохранения в фоне (не ждём)
  saveToHistory(result).catch((e) => console.error('History save failed:', e));

  return result;
}

module.exports = {
  runScanFor,
  processScanResults,
};
