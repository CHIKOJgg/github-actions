function median(arr) {
  if (!arr || !arr.length) return null;
  const a = arr.slice().sort((x, y) => x - y);
  const m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function recommendSizePct(absFunding, volume24) {
  if (absFunding >= 0.005) return 3.0;
  if (absFunding >= 0.002) return 2.0;
  if (absFunding >= 0.0008) return 1.5;
  return volume24 >= 5_000_000 ? 1.0 : 0.7;
}

function liquidityLabel(volume24) {
  if (volume24 >= 50_000_000) return 'очень высокая';
  if (volume24 >= 10_000_000) return 'высокая';
  if (volume24 >= 2_000_000) return 'средняя';
  return 'низкая';
}

function volatilityProxyLabel(med_hours) {
  if (med_hours <= 1) return 'высокая (hourly cycles)';
  if (med_hours <= 2) return 'умеренная (2h)';
  return 'ниже среднего';
}

// Функция рекомендаций перенесена сюда из основного файла
function generateRecommendationsForBot(list, capital = 1000) {
  if (!Array.isArray(list) || list.length === 0)
    return 'Нет кандидатов для рекомендаций.';

  const sorted = list
    .slice()
    .sort((a, b) => Math.abs(b.currentFunding) - Math.abs(a.currentFunding));
  const top = sorted.slice(0, 3);

  return top
    .map((x, idx) => {
      const ticker = `${x.exchange.toUpperCase()}:${x.contract}`;
      const fundingPct = x.currentFunding * 100;
      const fundingSign =
        x.currentFunding > 0
          ? 'положительный'
          : x.currentFunding < 0
          ? 'отрицательный'
          : 'нейтральный';
      const earnSide =
        x.currentFunding > 0
          ? 'шорты получают funding (short perp)'
          : 'лонги получают funding (long perp)';
      const volLabel = volatilityProxyLabel(Number(x.med_hours) || 0);
      const liqLabel = liquidityLabel(Number(x.volume_24h_settle) || 0);
      const absFunding = Math.abs(Number(x.currentFunding) || 0);
      const sizePct = recommendSizePct(
        absFunding,
        Number(x.volume_24h_settle) || 0
      );
      const notional = Math.round(((capital * sizePct) / 100) * 100) / 100;
      const recSide =
        x.currentFunding > 0
          ? 'SHORT perp + LONG spot (дельта-нейтрально)'
          : 'LONG perp + SHORT spot (или long perp с хеджем)';
      return (
        `${idx + 1}. **${ticker}** — Funding: ${fundingPct.toFixed(
          4
        )}% (${fundingSign}).\n` +
        `   🔁 Кто получает: ${earnSide}.\n` +
        `   💰 Объём 24ч: ${Number(
          x.volume_24h_settle
        ).toLocaleString()} USD (${liqLabel}).  ⏱ Частота: ${
          x.med_hours
        }h (${volLabel}).  Цена: ${x.mark_price}\n` +
        `   ⚖️ Рекомендация: ${recSide}. Размер: ≈ ${sizePct}% от капитала (≈ ${notional}).\n` +
        `   ⚠️ Риски: проскальзываение, basis-risk, волатильность.\n`
      );
    })
    .join('\n');
}

module.exports = {
  median,
  sleep,
  recommendSizePct,
  liquidityLabel,
  volatilityProxyLabel,
  generateRecommendationsForBot,
};
