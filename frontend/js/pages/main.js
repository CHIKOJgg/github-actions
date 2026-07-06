export function initMainPage() {
  const mainPage = document.getElementById('main-page');
  if (!mainPage) {
    console.warn('main-page not found in DOM yet');
    return;
  }
  // КЛЮЧЕВАЯ ЗАЩИТА: инициализируем ТОЛЬКО ОДИН РАЗ
  if (mainPage.dataset.inited === 'true') {
    console.log('Profile page already initialized — skipping render');
    return;
  }
  mainPage.dataset.inited = 'true';
  // HTML структура главной страницы
  mainPage.innerHTML = `
        <div class="card">
            <h1>Funding Finder</h1>
            <p>Сканируйте биржи для поиска лучших ставок финансирования</p>
        </div>

        <div class="card">
            <h2>Выберите биржи</h2>
            <div class="exchange-selector">
                <button class="exchange-btn active" data-exchange="gate">Gate.io</button>
                <button class="exchange-btn active" data-exchange="binance">Binance</button>
                <button class="exchange-btn active" data-exchange="bybit">Bybit</button>
                <button class="exchange-btn active" data-exchange="mexc">Mexc</button>
                <button class="exchange-btn active" data-exchange="okx">OKX</button>
            </div>
            
            <div class="form-group">
                <label class="form-label" for="capital">Капитал (USDT):</label>
                <input type="number" id="capital" class="capital-input" value="1000" min="100">
            </div>
            
            <button id="scan-btn" class="btn">🔎 Сканировать</button>
        </div>

        <div id="status" class="status">Готов к сканированию</div>

        <div id="results-container" class="card hidden">
            <h2>Результаты сканирования</h2>
            <div id="hourly-results">
                <h3>Ежечасное финансирование</h3>
                <div id="hourly-list"></div>
            </div>
            <div id="twohour-results">
                <h3>Двухчасовое финансирование</h3>
                <div id="twohour-list"></div>
            </div>
            
            <button id="ai-analysis-btn" class="btn hidden">🧠 AI Анализ</button>
            <button id="bot-recommendations-btn" class="btn hidden">🤖 Рекомендации</button>
        </div>

        <div id="ai-output" class="card hidden">
            <h2>AI Анализ</h2>
            <pre id="ai-text"></pre>
        </div>

        <div id="recommendations-output" class="card hidden">
            <h2>Рекомендации</h2>
            <pre id="recommendations-text"></pre>
        </div>
    `;

  // Инициализация функционала главной страницы
  initMainPageFunctionality();
}

function initMainPageFunctionality() {
  const exchangeBtns = document.querySelectorAll('.exchange-btn');
  const scanBtn = document.getElementById('scan-btn');
  const statusEl = document.getElementById('status');
  const resultsContainer = document.getElementById('results-container');
  const hourlyList = document.getElementById('hourly-list');
  const twohourList = document.getElementById('twohour-list');
  const aiAnalysisBtn = document.getElementById('ai-analysis-btn');
  const botRecommendationsBtn = document.getElementById(
    'bot-recommendations-btn'
  );
  const aiOutput = document.getElementById('ai-output');
  const aiText = document.getElementById('ai-text');
  const recommendationsOutput = document.getElementById(
    'recommendations-output'
  );
  const recommendationsText = document.getElementById('recommendations-text');
  const capitalInput = document.getElementById('capital');

  // Выбор бирж
  exchangeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const exchange = btn.getAttribute('data-exchange');

      if (btn.classList.contains('active')) {
        btn.classList.remove('active');
        window.appState.selectedExchanges =
          window.appState.selectedExchanges.filter((e) => e !== exchange);
      } else {
        btn.classList.add('active');
        if (!window.appState.selectedExchanges) {
          window.appState.selectedExchanges = [];
        }
        window.appState.selectedExchanges.push(exchange);
      }
    });
  });

  // Инициализация выбранных бирж
  window.appState.selectedExchanges = [
    'gate',
    'binance',
    'bybit',
    'mexc',
    'okx',
  ];

  // Сканирование
  scanBtn.addEventListener('click', async () => {
    if (
      !window.appState.selectedExchanges ||
      window.appState.selectedExchanges.length === 0
    ) {
      alert('Выберите хотя бы одну биржу');
      return;
    }

    statusEl.textContent = 'Сканирование... Это может занять несколько секунд';
    scanBtn.disabled = true;
    resultsContainer.classList.add('hidden');
    aiOutput.classList.add('hidden');
    recommendationsOutput.classList.add('hidden');

    try {
      const response = await window.apiFetch('/api/scan', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          exchanges: window.appState.selectedExchanges,
        }),
      });

      const data = await response.json();

      if (data.ok) {
        window.appState.scanResults = data.result;
        displayResults(data.result);
        statusEl.textContent = `Найдено ${data.result.scanned} инструментов`;
        resultsContainer.classList.remove('hidden');

        // Показываем кнопки для дополнительного анализа
        aiAnalysisBtn.classList.remove('hidden');
        botRecommendationsBtn.classList.remove('hidden');
      } else {
        statusEl.textContent = 'Ошибка при сканировании: ' + data.error;
      }
    } catch (error) {
      statusEl.textContent = 'Ошибка сети: ' + error.message;
    } finally {
      scanBtn.disabled = false;
    }
  });

  // AI анализ
  aiAnalysisBtn.addEventListener('click', async () => {
    if (!window.appState.scanResults) return;

    statusEl.textContent = 'Запрос AI анализа...';
    aiAnalysisBtn.disabled = true;
    aiOutput.classList.remove('hidden');
    aiText.textContent = 'Анализируем данные...';

    try {
      const listText = createListText(window.appState.scanResults);

      const response = await window.apiFetch('/api/ai', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          listText: listText,
        }),
      });

      const data = await response.json();

      if (data.ok && data.ai.text) {
        aiText.textContent = data.ai.text;
        statusEl.textContent = 'AI анализ завершен';
      } else {
        aiText.textContent = 'AI не вернул результатов';
        statusEl.textContent = 'AI анализ не удался';
      }
    } catch (error) {
      aiText.textContent = 'Ошибка при запросе AI: ' + error.message;
      statusEl.textContent = 'Ошибка при запросе AI';
    } finally {
      aiAnalysisBtn.disabled = false;
    }
  });

  // Рекомендации бота
  botRecommendationsBtn.addEventListener('click', async () => {
    if (!window.appState.scanResults) return;

    statusEl.textContent = 'Генерация рекомендаций...';
    botRecommendationsBtn.disabled = true;
    recommendationsOutput.classList.remove('hidden');
    recommendationsText.textContent = 'Генерируем рекомендации...';

    try {
      const allResults = [
        ...(window.appState.scanResults.hourly || []),
        ...(window.appState.scanResults.twohour || []),
      ];
      const capital = parseFloat(capitalInput.value) || 1000;

      const response = await window.apiFetch('/api/recommend', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          list: allResults,
          capital: capital,
        }),
      });

      const data = await response.json();

      if (data.ok && data.text) {
        recommendationsText.textContent = data.text;
        statusEl.textContent = 'Рекомендации сгенерированы';
      } else {
        recommendationsText.textContent = 'Ошибка при генерации рекомендаций';
        statusEl.textContent = 'Ошибка при генерации рекомендаций';
      }
    } catch (error) {
      recommendationsText.textContent =
        'Ошибка при запросе рекомендаций: ' + error.message;
      statusEl.textContent = 'Ошибка при запросе рекомендаций';
    } finally {
      botRecommendationsBtn.disabled = false;
    }
  });

  // Функции отображения результатов
  function displayResults(results) {
    // Ежечасное финансирование
    if (results.hourly && results.hourly.length > 0) {
      hourlyList.innerHTML = '';
      results.hourly.slice(0, 10).forEach((item) => {
        const fundingClass =
          item.currentFunding > 0 ? 'funding-positive' : 'funding-negative';
        const fundingPct = window.formatFunding(item.currentFunding);

        const itemEl = document.createElement('div');
        itemEl.className = 'result-item';
        itemEl.innerHTML = `
                    <strong>${item.exchange.toUpperCase()}: ${
          item.contract
        }</strong><br>
                    Финансирование: <span class="${fundingClass}">${fundingPct}</span><br>
                    Объем: ${window.formatNumber(
                      item.volume_24h_settle
                    )} USD<br>
                    Цена: ${window.formatNumber(item.mark_price)}<br>
                    <button class="btn btn-secondary view-history" data-exchange="${
                      item.exchange
                    }" data-contract="${item.contract}">📊 История</button>
                `;
        hourlyList.appendChild(itemEl);
      });
    } else {
      hourlyList.innerHTML =
        '<p class="text-muted">Нет результатов для ежечасного финансирования</p>';
    }

    // Двухчасовое финансирование
    if (results.twohour && results.twohour.length > 0) {
      twohourList.innerHTML = '';
      results.twohour.slice(0, 10).forEach((item) => {
        const fundingClass =
          item.currentFunding > 0 ? 'funding-positive' : 'funding-negative';
        const fundingPct = window.formatFunding(item.currentFunding);

        const itemEl = document.createElement('div');
        itemEl.className = 'result-item';
        itemEl.innerHTML = `
                    <strong>${item.exchange.toUpperCase()}: ${
          item.contract
        }</strong><br>
                    Финансирование: <span class="${fundingClass}">${fundingPct}</span><br>
                    Объем: ${window.formatNumber(
                      item.volume_24h_settle
                    )} USD<br>
                    Цена: ${window.formatNumber(item.mark_price)}<br>
                    <button class="btn btn-secondary view-history" data-exchange="${
                      item.exchange
                    }" data-contract="${item.contract}">📊 История</button>
                `;
        twohourList.appendChild(itemEl);
      });
    } else {
      twohourList.innerHTML =
        '<p class="text-muted">Нет результатов для двухчасового финансирования</p>';
    }

    // Добавляем обработчики для кнопок истории (после рендеринга)
    document.querySelectorAll('.view-history').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        const exchange = e.target.getAttribute('data-exchange');
        const contract = e.target.getAttribute('data-contract');
        await showHistoryChart(exchange, contract);
      });
    });
  }

  async function showHistoryChart(exchange, contract) {
    const modal = document.createElement('div');
    modal.className = 'modal';
    modal.innerHTML = `
      <div class="modal-content">
        <div class="card">
          <h2>История Funding Rates: ${exchange.toUpperCase()}:${contract}</h2>
          <canvas id="funding-chart" height="200"></canvas>
          <button class="btn close-modal">Закрыть</button>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    try {
      const response = await window.apiFetch(`/api/history/${exchange}/${contract}`);
      const data = await response.json();
      if (data.ok && data.history.length > 0) {
        const ctx = document.getElementById('funding-chart').getContext('2d');
        new Chart(ctx, {
          type: 'line',
          data: {
            labels: data.history.map((h) =>
              new Date(h.timestamp).toLocaleString()
            ),
            datasets: [
              {
                label: 'Funding Rate (%)',
                data: data.history.map((h) => h.funding * 100),
                borderColor: 'blue',
                tension: 0.1,
              },
            ],
          },
          options: {
            scales: {
              y: { title: { display: true, text: 'Funding Rate (%)' } },
              x: { title: { display: true, text: 'Время' } },
            },
          },
        });
      } else {
        modal.querySelector('.modal-content').innerHTML +=
          '<p class="text-muted">Нет данных за период</p>';
      }
    } catch (error) {
      modal.querySelector('.modal-content').innerHTML +=
        '<p class="status">Ошибка загрузки: ' + error.message + '</p>';
    }

    modal
      .querySelector('.close-modal')
      .addEventListener('click', () => modal.remove());
    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.remove();
    });
  }

  function createListText(results) {
    let text = '';

    if (results.hourly && results.hourly.length > 0) {
      text += 'Ежечасное финансирование:\n';
      results.hourly.slice(0, 10).forEach((item) => {
        text += `${item.exchange.toUpperCase()}:${
          item.contract
        } | funding=${window.formatFunding(item.currentFunding)} | med=${
          item.med_hours
        }h | mark=${item.mark_price} | vol24=${item.volume_24h_settle}\n`;
      });
    }

    if (results.twohour && results.twohour.length > 0) {
      text += '\nДвухчасовое финансирование:\n';
      results.twohour.slice(0, 10).forEach((item) => {
        text += `${item.exchange.toUpperCase()}:${
          item.contract
        } | funding=${window.formatFunding(item.currentFunding)} | med=${
          item.med_hours
        }h | mark=${item.mark_price} | vol24=${item.volume_24h_settle}\n`;
      });
    }

    return text;
  }

  console.log('Main page initialized');
}
