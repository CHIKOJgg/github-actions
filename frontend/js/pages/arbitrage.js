export function initArbitragePage() {
  const arbitragePage = document.getElementById('arbitrage-page');
  if (!arbitragePage) {
    console.warn('arbitragePage not found in DOM yet');
    return;
  }

  // КЛЮЧЕВАЯ ЗАЩИТА: инициализируем ТОЛЬКО ОДИН РАЗ
  if (arbitragePage.dataset.inited === 'true') {
    console.log('Profile page already initialized — skipping render');
    return;
  }

  // Помечаем как инициализированную ДО вставки HTML
  arbitragePage.dataset.inited = 'true';

  arbitragePage.innerHTML = `
        <div class="card">
            <h1>Арбитраж и Оповещения</h1>
            <p>Управляйте арбитражными возможностями и оповещениями</p>
        </div>

        <div class="card">
            <div class="alert-header">
                <h2>Текущие арбитражные возможности</h2>
                <button id="refresh-arbitrage" class="btn btn-secondary">🔄 Обновить</button>
            </div>
            <div id="arbitrage-opportunities-list">
                <div class="loading">Загрузка арбитражных возможностей...</div>
            </div>
        </div>

        <div class="card">
            <h2>Мои оповещения</h2>
            <div class="exchange-selector mb-3">
                <button class="btn btn-secondary active" data-alert-type="arbitrage">Арбитражные</button>
                <button class="btn btn-secondary" data-alert-type="general">Обычные</button>
            </div>
            
            <button id="add-alert" class="btn">➕ Добавить оповещение</button>
            <div id="alerts-list" class="mt-3">
                <div class="loading">Загрузка оповещений...</div>
            </div>
        </div>

        <!-- Модальное окно для создания оповещения -->
        <div id="alert-modal" class="modal hidden">
            <div class="modal-content">
                <div class="card">
                    <h2 id="modal-title">Новое оповещение</h2>
                    <form id="alert-form">
                        <div class="form-group">
                            <label class="form-label" for="alert-type">Тип оповещения:</label>
                            <select id="alert-type" class="form-select" required>
                                <option value="general">Обычное оповещение</option>
                                <option value="arbitrage">Арбитражное оповещение</option>
                            </select>
                        </div>
                        
                        <!-- Общие поля -->
                        <div class="form-group">
                            <label class="form-label" for="alert-pair">Пара:</label>
                            <input type="text" id="alert-pair" class="form-input" placeholder="BTC/USDT" required>
                        </div>
                        
                        <!-- Поля для обычного оповещения -->
                        <div id="general-fields">
                            <div class="form-group">
                                <label class="form-label" for="alert-exchange">Биржа:</label>
                                <select id="alert-exchange" class="form-select">
                                    <option value="gate">Gate.io</option>
                                    <option value="binance">Binance</option>
                                    <option value="bybit">Bybit</option>
                                </select>
                            </div>
                            
                            <div class="form-group">
                                <label class="form-label" for="alert-condition">Условие:</label>
                                <select id="alert-condition" class="form-select">
                                    <option value="above">Funding rate ></option>
                                    <option value="below">Funding rate <</option>
                                </select>
                            </div>
                        </div>
                        
                        <!-- Поля для арбитражного оповещения -->
                        <div id="arbitrage-fields" class="hidden">
                            <div class="form-group">
                                <label class="form-label" for="arb-exchange-a">Биржа A:</label>
                                <select id="arb-exchange-a" class="form-select">
                                    <option value="gate">Gate.io</option>
                                    <option value="binance">Binance</option>
                                    <option value="bybit">Bybit</option>
                                </select>
                            </div>
                            
                            <div class="form-group">
                                <label class="form-label" for="arb-exchange-b">Биржа B:</label>
                                <select id="arb-exchange-b" class="form-select">
                                    <option value="gate">Gate.io</option>
                                    <option value="binance">Binance</option>
                                    <option value="bybit">Bybit</option>
                                </select>
                            </div>
                            
                            <div class="form-group">
                                <label class="form-label" for="arb-direction">Направление:</label>
                                <select id="arb-direction" class="form-select">
                                    <option value="both">Любое</option>
                                    <option value="a_higher">A выше B</option>
                                    <option value="b_higher">B выше A</option>
                                </select>
                            </div>
                        </div>
                        
                        <div class="form-group">
                            <label class="form-label" for="alert-threshold">Порог (%):</label>
                            <input type="number" id="alert-threshold" class="form-input" step="0.0001" required>
                        </div>
                        
                        <div class="form-group">
                            <label class="form-label" for="alert-cooldown">Cooldown (минут):</label>
                            <input type="number" id="alert-cooldown" class="form-input" value="5" min="1" required>
                        </div>
                        
                        <button type="submit" class="btn">Создать оповещение</button>
                        <button type="button" id="cancel-alert" class="btn btn-secondary mt-2">Отмена</button>
                    </form>
                </div>
            </div>
        </div>
    `;

  initArbitragePageFunctionality();
}

function initArbitragePageFunctionality() {
  const refreshBtn = document.getElementById('refresh-arbitrage');
  const opportunitiesList = document.getElementById(
    'arbitrage-opportunities-list'
  );
  const addAlertBtn = document.getElementById('add-alert');
  const alertsList = document.getElementById('alerts-list');
  const alertTypeSelector = document.querySelectorAll('[data-alert-type]');
  const modal = document.getElementById('alert-modal');
  const cancelBtn = document.getElementById('cancel-alert');
  const form = document.getElementById('alert-form');
  const alertTypeSelect = document.getElementById('alert-type');
  const generalFields = document.getElementById('general-fields');
  const arbitrageFields = document.getElementById('arbitrage-fields');

  let currentAlertType = 'arbitrage'; // По умолчанию показываем арбитражные

  // Переключение типа оповещений
  alertTypeSelector.forEach((btn) => {
    btn.addEventListener('click', () => {
      alertTypeSelector.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      currentAlertType = btn.getAttribute('data-alert-type');
      loadAlerts();
    });
  });

  // Переключение полей в модальном окне
  alertTypeSelect.addEventListener('change', (e) => {
    if (e.target.value === 'general') {
      generalFields.classList.remove('hidden');
      arbitrageFields.classList.add('hidden');
      document.getElementById('modal-title').textContent =
        'Новое обычное оповещение';
    } else {
      generalFields.classList.add('hidden');
      arbitrageFields.classList.remove('hidden');
      document.getElementById('modal-title').textContent =
        'Новое арбитражное оповещение';
    }
  });

  // Загрузка арбитражных возможностей
  // В функции loadOpportunities обновляем отображение:
  const loadOpportunities = async () => {
    try {
      window.showLoading(
        opportunitiesList,
        'Поиск арбитражных возможностей...'
      );

      const response = await fetch('/api/arbitrage/opportunities');
      const data = await response.json();

      if (data.ok && data.opportunities.length > 0) {
        opportunitiesList.innerHTML = '';
        data.opportunities.slice(0, 15).forEach((opp) => {
          const opportunityEl = document.createElement('div');
          opportunityEl.className = `arbitrage-opportunity ${getRiskClass(
            opp.risk.level
          )}`;
          opportunityEl.innerHTML = `
          <div class="opportunity-header">
            <div>
              <strong>${opp.pair}</strong>
              <div class="risk-badge risk-${opp.risk.level.toLowerCase()}">${
            opp.risk.level
          }</div>
            </div>
            <div class="profit-metrics-small">
              <span class="profit-badge">${(opp.difference * 100).toFixed(
                4
              )}%</span>
              <span class="apy-badge">${opp.profit.annualReturn.toFixed(
                1
              )}% APY</span>
            </div>
          </div>
          
          <div class="exchange-comparison">
            <div class="exchange-row">
              <span class="exchange-name">${opp.exchangeA}:</span>
              <span class="funding-rate ${
                opp.fundingA > 0 ? 'positive' : 'negative'
              }">
                ${(opp.fundingA * 100).toFixed(4)}%
              </span>
              <span class="volume">${window.formatNumber(opp.volumeA)}</span>
            </div>
            <div class="exchange-row">
              <span class="exchange-name">${opp.exchangeB}:</span>
              <span class="funding-rate ${
                opp.fundingB > 0 ? 'positive' : 'negative'
              }">
                ${(opp.fundingB * 100).toFixed(4)}%
              </span>
              <span class="volume">${window.formatNumber(opp.volumeB)}</span>
            </div>
          </div>
          
          <div class="profit-details">
            <div class="profit-row">
              <span>Чистая прибыль в час:</span>
              <span class="profit-value">$${opp.profit.netHourly.toFixed(
                2
              )}</span>
            </div>
            <div class="profit-row">
              <span>В день:</span>
              <span class="profit-value">$${opp.profit.netDaily.toFixed(
                2
              )}</span>
            </div>
            <div class="profit-row">
              <span>В год:</span>
              <span class="profit-value">$${opp.profit.netAnnual.toFixed(
                2
              )}</span>
            </div>
            <div class="costs">
              <small>Комиссии: $${opp.profit.fees.toFixed(
                2
              )} | Проскальзывание: $${opp.profit.slippage.toFixed(2)}</small>
            </div>
          </div>
          
          <div class="strategy-section">
            <strong>Стратегия:</strong> ${opp.opportunity}
          </div>
          
          ${
            opp.risk.reasons.length > 0
              ? `
            <div class="risk-warnings">
              <strong>Риски:</strong>
              ${opp.risk.reasons
                .map((reason) => `<div class="risk-warning">${reason}</div>`)
                .join('')}
            </div>
          `
              : ''
          }
          
          <div class="opportunity-actions">
            <button class="btn btn-success calculate-profit" data-opportunity='${JSON.stringify(
              opp
            ).replace(/'/g, "\\'")}'>
              💰 Рассчитать с моим капиталом
            </button>
          </div>
        `;
          opportunitiesList.appendChild(opportunityEl);
        });

        // Добавляем обработчики для кнопок расчета
        document.querySelectorAll('.calculate-profit').forEach((btn) => {
          btn.addEventListener('click', (e) => {
            const opportunity = JSON.parse(
              e.target.getAttribute('data-opportunity')
            );
            showProfitCalculator(opportunity);
          });
        });
      } else {
        opportunitiesList.innerHTML =
          '<p class="text-muted">Арбитражные возможности не найдены</p>';
      }
    } catch (error) {
      window.showError(opportunitiesList, 'Ошибка загрузки: ' + error.message);
    }
  };

  // Вспомогательная функция для классов риска
  function getRiskClass(riskLevel) {
    switch (riskLevel) {
      case 'HIGH':
        return 'high-risk';
      case 'MEDIUM':
        return 'medium-risk';
      case 'LOW':
        return 'low-risk';
      default:
        return '';
    }
  }
  // Добавим секцию с метриками прибыльности
  function addProfitabilityDashboard() {
    return `
    <div class="card">
      <h2>💰 Дашборд прибыльности</h2>
      <div class="profit-metrics">
        <div class="metric">
          <div class="metric-value">${calculateTotalDailyProfit()}</div>
          <div class="metric-label">Дневная прибыль</div>
        </div>
        <div class="metric">
          <div class="metric-value">${calculateAPY()}%</div>
          <div class="metric-label">Годовая доходность</div>
        </div>
        <div class="metric">
          <div class="metric-value">${calculateWinRate()}%</div>
          <div class="metric-label">Успешных сделок</div>
        </div>
      </div>
    </div>
  `;
  }
  // Загрузка оповещений
  const loadAlerts = async () => {
    if (!window.appState.user.id) {
      alertsList.innerHTML =
        '<p class="text-muted">Войдите в систему для управления оповещениями</p>';
      return;
    }

    try {
      window.showLoading(alertsList, 'Загрузка оповещений...');

      let response;
      if (currentAlertType === 'arbitrage') {
        response = await fetch(
          `/api/alerts/arbitrage/${window.appState.user.id}`
        );
      } else {
        response = await fetch(`/api/alerts/${window.appState.user.id}`);
      }

      const data = await response.json();

      if (data.ok) {
        window.appState.alerts = data.alerts;
        renderAlerts();
      } else {
        alertsList.innerHTML =
          '<p class="text-muted">Ошибка загрузки оповещений</p>';
      }
    } catch (error) {
      window.showError(alertsList, 'Ошибка загрузки: ' + error.message);
    }
  };

  // Отображение оповещений
  const renderAlerts = () => {
    if (!window.appState.alerts || window.appState.alerts.length === 0) {
      alertsList.innerHTML = '<p class="text-muted">У вас нет оповещений</p>';
      return;
    }

    alertsList.innerHTML = '';
    window.appState.alerts.forEach((alert) => {
      const alertEl = document.createElement('div');
      alertEl.className = `alert-item ${
        alert.isActive ? 'active' : 'inactive'
      }`;

      let alertInfo = '';
      if (currentAlertType === 'arbitrage') {
        alertInfo = `
                    <strong>${alert.pair} (${alert.exchangeA} vs ${
          alert.exchangeB
        })</strong><br>
                    <strong>Условие:</strong> Разница > ${alert.threshold}<br>
                    <strong>Направление:</strong> ${getDirectionLabel(
                      alert.direction
                    )}
                `;
      } else {
        alertInfo = `
                    <strong>${alert.pair} (${alert.exchange})</strong><br>
                    <strong>Условие:</strong> Funding rate ${
                      alert.condition === 'above' ? '>' : '<'
                    } ${(alert.threshold * 100).toFixed(4)}%
                `;
      }

      alertEl.innerHTML = `
                <div class="alert-header">
                    ${alertInfo}
                    <div class="alert-actions">
                        <button class="btn btn-secondary toggle-alert" data-alert-id="${
                          alert.id
                        }">
                            ${alert.isActive ? '🔕' : '🔔'}
                        </button>
                        <button class="btn btn-danger delete-alert" data-alert-id="${
                          alert.id
                        }">🗑️</button>
                    </div>
                </div>
                <div>
                    <strong>Статус:</strong> ${
                      alert.isActive ? 'Активно' : 'Неактивно'
                    }
                </div>
            `;
      alertsList.appendChild(alertEl);
    });
    // Функция для показа калькулятора прибыли
    function showProfitCalculator(opportunity) {
      const modal = document.getElementById('profit-calculator-modal');
      const calculatorContent = document.getElementById(
        'profit-calculator-content'
      );

      if (!modal) {
        // Создаем модальное окно если его нет
        const modalHTML = `
      <div id="profit-calculator-modal" class="modal">
        <div class="modal-content">
          <div class="card">
            <h2>💰 Калькулятор прибыли</h2>
            <div id="profit-calculator-content">
              <!-- Контент будет заполнен динамически -->
            </div>
            <button id="close-profit-calculator" class="btn btn-secondary mt-3">Закрыть</button>
          </div>
        </div>
      </div>
    `;
        document.body.insertAdjacentHTML('beforeend', modalHTML);

        // Добавляем обработчик закрытия
        document
          .getElementById('close-profit-calculator')
          .addEventListener('click', () => {
            document
              .getElementById('profit-calculator-modal')
              .classList.add('hidden');
          });
      }

      // Заполняем контент калькулятора
      calculatorContent.innerHTML = `
    <div class="calculator-header">
      <h3>${opportunity.pair} - ${opportunity.exchangeA} vs ${
        opportunity.exchangeB
      }</h3>
      <p>Разница: <strong>${(opportunity.difference * 100).toFixed(
        4
      )}%</strong></p>
    </div>
    
    <div class="form-group">
      <label class="form-label" for="capital-input">Ваш капитал (USDT):</label>
      <input type="number" id="capital-input" class="form-input" value="1000" min="100" step="100">
    </div>
    
    <button id="calculate-profit-btn" class="btn btn-success">Рассчитать прибыль</button>
    
    <div id="profit-results" class="mt-3 hidden">
      <div class="profit-card">
        <h4>Результаты расчета:</h4>
        <div class="profit-grid">
          <div class="profit-item">
            <span class="profit-label">В час:</span>
            <span class="profit-value" id="hourly-profit">-</span>
          </div>
          <div class="profit-item">
            <span class="profit-label">В день:</span>
            <span class="profit-value" id="daily-profit">-</span>
          </div>
          <div class="profit-item">
            <span class="profit-label">В неделю:</span>
            <span class="profit-value" id="weekly-profit">-</span>
          </div>
          <div class="profit-item">
            <span class="profit-label">В год:</span>
            <span class="profit-value" id="annual-profit">-</span>
          </div>
        </div>
        <div class="roi-section">
          <div class="roi-item">
            <span>Годовая доходность (APY):</span>
            <strong id="apy-value">-</strong>
          </div>
        </div>
      </div>
    </div>
  `;

      // Обработчик расчета
      document
        .getElementById('calculate-profit-btn')
        .addEventListener('click', async () => {
          const capital = parseFloat(
            document.getElementById('capital-input').value
          );
          await calculateAndDisplayProfit(opportunity, capital);
        });

      // Показываем модальное окно
      modal.classList.remove('hidden');

      // Автоматически рассчитываем для текущего капитала
      setTimeout(() => {
        document.getElementById('calculate-profit-btn').click();
      }, 100);
    }

    // Функция расчета и отображения прибыли
    async function calculateAndDisplayProfit(opportunity, capital) {
      try {
        const response = await fetch('/api/arbitrage/calculate-profit', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            opportunity: opportunity,
            capital: capital,
          }),
        });

        const data = await response.json();

        if (data.ok) {
          const profit = data.profit;
          const results = document.getElementById('profit-results');

          document.getElementById(
            'hourly-profit'
          ).textContent = `$${profit.netHourly.toFixed(2)}`;
          document.getElementById(
            'daily-profit'
          ).textContent = `$${profit.netDaily.toFixed(2)}`;
          document.getElementById(
            'weekly-profit'
          ).textContent = `$${profit.netWeekly.toFixed(2)}`;
          document.getElementById(
            'annual-profit'
          ).textContent = `$${profit.netAnnual.toFixed(2)}`;
          document.getElementById(
            'apy-value'
          ).textContent = `${profit.annualReturn.toFixed(2)}%`;

          results.classList.remove('hidden');
        } else {
          alert('Ошибка расчета: ' + data.error);
        }
      } catch (error) {
        alert('Ошибка сети: ' + error.message);
      }
    }
    // Добавляем обработчики для кнопок
    document.querySelectorAll('.toggle-alert').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        const alertId = e.target
          .closest('button')
          .getAttribute('data-alert-id');
        await toggleAlert(alertId);
      });
    });

    document.querySelectorAll('.delete-alert').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        const alertId = e.target
          .closest('button')
          .getAttribute('data-alert-id');
        await deleteAlert(alertId);
      });
    });
  };

  const getDirectionLabel = (direction) => {
    switch (direction) {
      case 'both':
        return 'Любое';
      case 'a_higher':
        return 'A выше B';
      case 'b_higher':
        return 'B выше A';
      default:
        return direction;
    }
  };

  // Включение/выключение оповещения
  const toggleAlert = async (alertId) => {
    try {
      const endpoint =
        currentAlertType === 'arbitrage'
          ? `/api/alerts/arbitrage/${window.appState.user.id}/${alertId}/toggle`
          : `/api/alerts/${window.appState.user.id}/${alertId}/toggle`;

      const response = await fetch(endpoint, { method: 'POST' });
      const data = await response.json();

      if (data.ok) {
        await loadAlerts();
      } else {
        alert('Ошибка при переключении оповещения: ' + data.error);
      }
    } catch (error) {
      alert('Ошибка сети: ' + error.message);
    }
  };

  // Удаление оповещения
  const deleteAlert = async (alertId) => {
    if (!confirm('Удалить это оповещение?')) return;

    try {
      const endpoint =
        currentAlertType === 'arbitrage'
          ? `/api/alerts/arbitrage/${window.appState.user.id}/${alertId}`
          : `/api/alerts/${window.appState.user.id}/${alertId}`;

      const response = await fetch(endpoint, { method: 'DELETE' });
      const data = await response.json();

      if (data.ok) {
        await loadAlerts();
      } else {
        alert('Ошибка при удалении оповещения: ' + data.error);
      }
    } catch (error) {
      alert('Ошибка сети: ' + error.message);
    }
  };

  // Создание оповещения
  const createAlert = async (alertData) => {
    try {
      const endpoint =
        alertData.type === 'general' ? '/api/alerts' : '/api/alerts/arbitrage';
      const payload = {
        userId: window.appState.user.id,
        ...alertData,
      };

      // Убираем поле type из payload
      delete payload.type;

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await response.json();
      if (data.ok) {
        modal.classList.add('hidden');
        form.reset();
        await loadAlerts();
      } else {
        alert('Ошибка при создании оповещения: ' + data.error);
      }
    } catch (error) {
      alert('Ошибка сети: ' + error.message);
    }
  };

  // Обработчики событий
  refreshBtn.addEventListener('click', loadOpportunities);
  addAlertBtn.addEventListener('click', () => {
    modal.classList.remove('hidden');
    // Сбрасываем к общему типу по умолчанию
    alertTypeSelect.value = 'general';
    generalFields.classList.remove('hidden');
    arbitrageFields.classList.add('hidden');
    document.getElementById('modal-title').textContent =
      'Новое обычное оповещение';
  });

  cancelBtn.addEventListener('click', () => modal.classList.add('hidden'));

  form.addEventListener('submit', (e) => {
    e.preventDefault();

    const alertType = alertTypeSelect.value;
    let formData;

    if (alertType === 'general') {
      formData = {
        type: 'general',
        pair: document.getElementById('alert-pair').value,
        exchange: document.getElementById('alert-exchange').value,
        condition: document.getElementById('alert-condition').value,
        threshold:
          parseFloat(document.getElementById('alert-threshold').value) / 100,
        cooldown: parseInt(document.getElementById('alert-cooldown').value),
      };
    } else {
      formData = {
        type: 'arbitrage',
        pair: document.getElementById('alert-pair').value,
        exchangeA: document.getElementById('arb-exchange-a').value,
        exchangeB: document.getElementById('arb-exchange-b').value,
        condition: 'difference',
        threshold:
          parseFloat(document.getElementById('alert-threshold').value) / 100,
        direction: document.getElementById('arb-direction').value,
        cooldown: parseInt(document.getElementById('alert-cooldown').value),
      };
    }

    createAlert(formData);
  });

  // Закрытие модального окна при клике вне его
  modal.addEventListener('click', (e) => {
    if (e.target === modal) {
      modal.classList.add('hidden');
    }
  });

  // Инициализация загрузки данных
  loadOpportunities();
  loadAlerts();

  console.log('Arbitrage page initialized');
}
