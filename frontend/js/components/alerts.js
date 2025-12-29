export function initAlertsPage() {
  const alertsPage = document.getElementById('alerts-page');

  alertsPage.innerHTML = `
        <div class="card">
            <h1>Оповещения</h1>
            <p>Управляйте оповещениями о ставках финансирования</p>
        </div>

        <div class="card">
            <h2>Мои оповещения</h2>
            <button id="add-general-alert" class="btn">➕ Добавить оповещение</button>
            <div id="general-alerts-list" class="mt-3">
                <div class="loading">Загрузка оповещений...</div>
            </div>
        </div>

        <!-- Модальное окно для создания общего оповещения -->
        <div id="general-alert-modal" class="modal hidden">
            <div class="modal-content">
                <div class="card">
                    <h2>Новое оповещение</h2>
                    <form id="general-alert-form">
                        <div class="form-group">
                            <label class="form-label" for="alert-pair">Пара:</label>
                            <input type="text" id="alert-pair" class="form-input" placeholder="BTC/USDT" required>
                        </div>
                        
                        <div class="form-group">
                            <label class="form-label" for="alert-exchange">Биржа:</label>
                            <select id="alert-exchange" class="form-select" required>
                                <option value="gate">Gate.io</option>
                                <option value="binance">Binance</option>
                                <option value="bybit">Bybit</option>
                            </select>
                        </div>
                        
                        <div class="form-group">
                            <label class="form-label" for="alert-condition">Условие:</label>
                            <select id="alert-condition" class="form-select" required>
                                <option value="above">Funding rate ></option>
                                <option value="below">Funding rate <</option>
                            </select>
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
                        <button type="button" id="cancel-general-alert" class="btn btn-secondary mt-2">Отмена</button>
                    </form>
                </div>
            </div>
        </div>
    `;

  initAlertsPageFunctionality();
}

function initAlertsPageFunctionality() {
  const addAlertBtn = document.getElementById('add-general-alert');
  const alertsList = document.getElementById('general-alerts-list');
  const modal = document.getElementById('general-alert-modal');
  const cancelBtn = document.getElementById('cancel-general-alert');
  const form = document.getElementById('general-alert-form');

  // Загрузка общих оповещений
  const loadAlerts = async () => {
    if (!window.appState.user.id) {
      alertsList.innerHTML =
        '<p class="text-muted">Войдите в систему для управления оповещениями</p>';
      return;
    }

    try {
      window.showLoading(alertsList, 'Загрузка оповещений...');

      const response = await fetch(`/api/alerts/${window.appState.user.id}`);
      const data = await response.json();

      if (data.ok) {
        window.appState.generalAlerts = data.alerts;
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
    if (window.appState.generalAlerts.length === 0) {
      alertsList.innerHTML = '<p class="text-muted">У вас нет оповещений</p>';
      return;
    }

    alertsList.innerHTML = '';
    window.appState.generalAlerts.forEach((alert) => {
      const alertEl = document.createElement('div');
      alertEl.className = `alert-item ${
        alert.isActive ? 'active' : 'inactive'
      }`;
      alertEl.innerHTML = `
                <div class="alert-header">
                    <strong>${alert.pair} (${alert.exchange})</strong>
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
                    <strong>Условие:</strong> Funding rate ${
                      alert.condition === 'above' ? '>' : '<'
                    } ${(alert.threshold * 100).toFixed(4)}%<br>
                    <strong>Статус:</strong> ${
                      alert.isActive ? 'Активно' : 'Неактивно'
                    }
                </div>
            `;
      alertsList.appendChild(alertEl);
    });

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

  // Включение/выключение оповещения
  const toggleAlert = async (alertId) => {
    try {
      const response = await fetch(
        `/api/alerts/${window.appState.user.id}/${alertId}/toggle`,
        {
          method: 'POST',
        }
      );

      const data = await response.json();
      if (data.ok) {
        await loadAlerts(); // Перезагружаем список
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
      const response = await fetch(
        `/api/alerts/${window.appState.user.id}/${alertId}`,
        {
          method: 'DELETE',
        }
      );

      const data = await response.json();
      if (data.ok) {
        await loadAlerts(); // Перезагружаем список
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
      const response = await fetch('/api/alerts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          userId: window.appState.user.id,
          ...alertData,
        }),
      });

      const data = await response.json();
      if (data.ok) {
        modal.classList.add('hidden');
        form.reset();
        await loadAlerts(); // Перезагружаем список
      } else {
        alert('Ошибка при создании оповещения: ' + data.error);
      }
    } catch (error) {
      alert('Ошибка сети: ' + error.message);
    }
  };

  // Обработчики событий
  addAlertBtn.addEventListener('click', () => modal.classList.remove('hidden'));
  cancelBtn.addEventListener('click', () => modal.classList.add('hidden'));

  form.addEventListener('submit', (e) => {
    e.preventDefault();

    const formData = {
      pair: document.getElementById('alert-pair').value,
      exchange: document.getElementById('alert-exchange').value,
      condition: document.getElementById('alert-condition').value,
      threshold:
        parseFloat(document.getElementById('alert-threshold').value) / 100, // Конвертируем в десятичную дробь
      cooldown: parseInt(document.getElementById('alert-cooldown').value),
    };

    createAlert(formData);
  });

  // Закрытие модального окна при клике вне его
  modal.addEventListener('click', (e) => {
    if (e.target === modal) {
      modal.classList.add('hidden');
    }
  });

  // Инициализация загрузки данных
  loadAlerts();

  console.log('Alerts page initialized');
}
