// frontend/pages/profile.js
export function initProfilePage() {
  const page = document.getElementById('profile-page');
  if (!page) {
    console.warn('profile-page not found in DOM yet');
    return;
  }

  // КЛЮЧЕВАЯ ЗАЩИТА: инициализируем ТОЛЬКО ОДИН РАЗ
  if (page.dataset.inited === 'true') {
    console.log('Profile page already initialized — skipping render');
    return;
  }

  // Помечаем как инициализированную ДО вставки HTML
  page.dataset.inited = 'true';

  // Теперь безопасно вставляем HTML
  page.innerHTML = `
    <div class="card">
      <h2>Реферальная программа</h2>
      <p>Приглашайте друзей — +1 пробный скан за каждого!</p>
      <button id="generate-ref-link" class="btn">Получить ссылку</button>
      <div id="ref-link" style="margin:10px 0; word-break:break-all; color:#229ed9;"></div>
      <div id="ref-stats" style="color:#666;"></div>
    </div>

    <div class="card">
      <h1>Профиль</h1>
      <p id="user-plan">План: <strong>Загрузка...</strong></p>
      <p id="user-id">ID: <strong>Загрузка...</strong></p>
      <p id="user-balance">Баланс: <strong>0 USDT</strong></p>
    </div>

    <div class="card">
      <h2>Вывод средств</h2>
      <input type="number" id="withdraw-amount" placeholder="Сумма (мин. 10)" min="10" step="0.01">
      <input type="text" id="withdraw-address" placeholder="Адрес кошелька">
      <select id="withdraw-network">
        <option>TRC20</option><option>ERC20</option><option>BEP20</option>
      </select>
      <button id="withdraw-btn" class="btn">Вывести</button>
      <p style="font-size:0.9em;color:#666;">Минимум 10 USDT</p>
    </div>

    <div class="card">
      <h2>Подписка</h2>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:15px;">
        <div class="plan-card"><h3>Basic</h3><div class="plan-price">$29/мес</div>
          <ul class="plan-features"><li>3 биржи</li><li>Базовые рекомендации</li></ul>
          <button class="btn pay-btn" data-plan="basic">Выбрать</button>
        </div>
        <div class="plan-card featured"><div class="plan-badge">Хит</div><h3>Pro</h3><div class="plan-price">$99/мес</div>
          <ul class="plan-features"><li>Всё из Basic</li><li>AI-анализ</li><li>Экспорт</li></ul>
          <button class="btn pay-btn" data-plan="pro">Выбрать</button>
        </div>
        <div class="plan-card"><h3>Pro Max</h3><div class="plan-price">$499/мес</div>
          <ul class="plan-features"><li>Всё из Pro</li><li>Сигналы</li><li>Поддержка</li></ul>
          <button class="btn pay-btn" data-plan="promax">Выбрать</button>
        </div>
      </div>
    </div>

    <div class="card"><h2>История платежей</h2><div id="payment-history"><p class="text-muted">Загрузка...</p></div></div>
    <div class="card"><h2>История выводов</h2><div id="withdraw-history"><p class="text-muted">Загрузка...</p></div></div>
  `;

  // Теперь инициализируем логику (кнопки, загрузка данных и т.д.)
  initProfileFunctionality();
}
function initProfileFunctionality() {
  // === Профиль ===
  const updateInfo = () => {
    if (!window.appState?.user) return;
    const set = (id, text) =>
      document
        .getElementById(id)
        ?.querySelector('strong')
        ?.replaceWith(document.createTextNode(text));
    set(
      'user-plan',
      (window.appState.user.subscription || 'free').replace(/^\w/, (c) =>
        c.toUpperCase()
      )
    );
    set('user-id', window.appState.user.id || '—');
    set('user-balance', (window.appState.user.balance || 0) + ' USDT');
  };
  updateInfo();

  // === Платежи ===
  document
    .querySelectorAll('.pay-btn')
    .forEach(
      (b) => (b.onclick = () => processPaymentWithCryptoPay(b.dataset.plan))
    );

  // === Вывод ===
  document
    .getElementById('withdraw-btn')
    ?.addEventListener('click', processWithdrawal);

  // === Рефералка ===
  document
    .getElementById('generate-ref-link')
    ?.addEventListener('click', async () => {
      try {
        const r = await window.apiFetch('/api/referral/link?userId=' + window.appState.user.id);
        const d = await r.json();
        if (d.ok) {
          document.getElementById(
            'ref-link'
          ).innerHTML = `<a href="${d.link}" target="_blank">${d.link}</a>`;
        }
      } catch (e) {
        console.error(e);
      }
    });

  const loadStats = async () => {
    try {
      const r = await window.apiFetch('/api/referral/list?userId=' + window.appState.user.id);
      const d = await r.json();
      if (d.ok && document.getElementById('ref-stats')) {
        document.getElementById('ref-stats').textContent = `Рефералов: ${
          d.referrals || 0
        } | Бонусов: ${d.bonusScans || 0}`;
      }
    } catch (e) {
      console.error(e);
    }
  };
  loadStats();

  loadPaymentHistory();
  loadWithdrawalHistory();
}

async function processPaymentWithCryptoPay(plan) {
  try {
    const userId = window.appState.user?.id || 'unknown';

    const response = await window.apiFetch('/api/createOrder', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        planId: plan,
        currency: 'USDT',
      }),
    });

    const data = await response.json();

    if (data.ok) {
      console.log('Invoice created successfully:', data);

      // Используем botInvoiceUrl вместо webAppInvoiceUrl для избежания ошибки
      const invoiceUrl =
        data.botInvoiceUrl || data.miniAppInvoiceUrl || data.webAppInvoiceUrl;

      if (!invoiceUrl) {
        throw new Error('No invoice URL received');
      }

      console.log('Opening invoice URL:', invoiceUrl);

      // Открываем инвойс в Crypto Pay
      if (window.Telegram && window.Telegram.WebApp) {
        // В Telegram Mini App используем openLink для bot_invoice_url
        window.Telegram.WebApp.openLink(invoiceUrl);
      } else {
        // В браузере открываем в новом окне
        window.open(invoiceUrl, '_blank', 'noopener,noreferrer');
      }

      // Показываем сообщение об ожидании
      showPaymentModal(
        'Платежный инвойс создан. Завершите оплату в открывшемся окне.'
      );

      // Начинаем отслеживать статус платежа
      checkPaymentStatus(data.orderId);
    } else {
      // Если создание инвойса не удалось, используем fallback
      const errorMsg = data.error || 'Unknown error';
      console.error('Invoice creation failed:', errorMsg);

      if (data.fallbackUrl) {
        showPaymentModal(
          'Используется резервный метод оплаты. Нажмите OK для перехода к оплате.'
        );
        if (window.Telegram && window.Telegram.WebApp) {
          window.Telegram.WebApp.openLink(data.fallbackUrl);
        } else {
          window.open(data.fallbackUrl, '_blank', 'noopener,noreferrer');
        }
      } else {
        alert('Ошибка при создании платежа: ' + errorMsg);
      }
    }
  } catch (error) {
    console.error('Payment processing error:', error);
    alert('Ошибка сети: ' + error.message);
  }
}

// Функция для показа модального окна оплаты
function showPaymentModal(message) {
  // Создаем простое модальное окно
  const modal = document.createElement('div');
  modal.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: rgba(0,0,0,0.5);
    display: flex;
    justify-content: center;
    align-items: center;
    z-index: 1000;
  `;

  modal.innerHTML = `
    <div style="background: white; padding: 20px; border-radius: 10px; max-width: 300px; text-align: center;">
      <p>${message}</p>
      <button onclick="this.closest('div').parentElement.remove()" style="
        background: #007bff;
        color: white;
        border: none;
        padding: 10px 20px;
        border-radius: 5px;
        cursor: pointer;
        margin-top: 10px;
      ">OK</button>
    </div>
  `;

  document.body.appendChild(modal);
}

// Функция для отслеживания статуса платежа
async function checkPaymentStatus(orderId) {
  try {
    const response = await window.apiFetch(`/api/orderStatus/${orderId}`);
    const data = await response.json();

    if (data.ok) {
      if (data.order.status === 'completed') {
        showPaymentModal('Платеж успешно завершен! Ваш план активирован.');
        // Обновляем информацию о пользователе
        if (window.appState.user) {
          window.appState.user.balance =
            (window.appState.user.balance || 0) + data.order.amount;
          document.getElementById(
            'user-balance'
          ).innerHTML = `Баланс: <strong>${window.appState.user.balance} USDT</strong>`;
        }
        loadPaymentHistory();
      } else if (data.order.status === 'pending') {
        // Продолжаем проверять статус каждые 5 секунд
        setTimeout(() => checkPaymentStatus(orderId), 5000);
      }
    }
  } catch (error) {
    console.error('Error checking payment status:', error);
    // При ошибке проверки продолжаем попытки
    setTimeout(() => checkPaymentStatus(orderId), 5000);
  }
}

// Остальные функции без изменений...
async function processWithdrawal() {
  const amount = document.getElementById('withdraw-amount').value;
  const address = document.getElementById('withdraw-address').value;
  const network = document.getElementById('withdraw-network').value;

  // Валидация
  if (!amount || amount < 10) {
    alert('Минимальная сумма вывода: 10 USDT');
    return;
  }

  if (!address) {
    alert('Введите адрес кошелька');
    return;
  }

  if (!window.appState.user || (window.appState.user.balance || 0) < amount) {
    alert('Недостаточно средств на балансе');
    return;
  }

  try {
    const response = await window.apiFetch('/api/withdraw', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: parseFloat(amount),
        currency: 'USDT',
        address: address,
        network: network,
      }),
    });

    const data = await response.json();

    if (data.ok) {
      alert('Запрос на вывод средств успешно отправлен!');

      // Обновляем баланс
      if (window.appState.user) {
        window.appState.user.balance =
          (window.appState.user.balance || 0) - parseFloat(amount);
        document.getElementById(
          'user-balance'
        ).innerHTML = `Баланс: <strong>${window.appState.user.balance} USDT</strong>`;
      }

      // Очищаем форму
      document.getElementById('withdraw-amount').value = '';
      document.getElementById('withdraw-address').value = '';

      // Обновляем историю выводов
      loadWithdrawalHistory();
    } else {
      alert('Ошибка при выводе средств: ' + data.error);
    }
  } catch (error) {
    alert('Ошибка сети: ' + error.message);
  }
}

async function loadPaymentHistory() {
  try {
    const response = await window.apiFetch(
      '/api/paymentHistory?userId=' + window.appState.user.id
    );
    const data = await response.json();

    const paymentHistoryEl = document.getElementById('payment-history');

    if (data.ok && data.payments.length > 0) {
      paymentHistoryEl.innerHTML = data.payments
        .map(
          (payment) => `
        <div class="payment-item">
          <div class="payment-info">
            <strong>${payment.plan}</strong>
            <span class="payment-amount">${payment.amount} ${
            payment.currency
          }</span>
          </div>
          <div class="payment-date">${new Date(
            payment.date
          ).toLocaleDateString()}</div>
          <div class="payment-status ${payment.status}">${payment.status}</div>
        </div>
      `
        )
        .join('');
    } else {
      paymentHistoryEl.innerHTML =
        '<p class="text-muted">Платежей не найдено</p>';
    }
  } catch (error) {
    console.error('Ошибка загрузки истории платежей:', error);
  }
}

async function loadWithdrawalHistory() {
  try {
    const response = await window.apiFetch(
      '/api/withdrawalHistory?userId=' + window.appState.user.id
    );
    const data = await response.json();

    const withdrawHistoryEl = document.getElementById('withdraw-history');

    if (data.ok && data.withdrawals.length > 0) {
      withdrawHistoryEl.innerHTML = data.withdrawals
        .map(
          (withdrawal) => `
        <div class="withdrawal-item">
          <div class="withdrawal-info">
            <strong>${withdrawal.amount} ${withdrawal.currency}</strong>
            <span class="withdrawal-address">${withdrawal.address.substring(
              0,
              8
            )}...${withdrawal.address.substring(
            withdrawal.address.length - 6
          )}</span>
          </div>
          <div class="withdrawal-date">${new Date(
            withdrawal.date
          ).toLocaleDateString()}</div>
          <div class="withdrawal-status ${withdrawal.status}">${
            withdrawal.status
          }</div>
        </div>
      `
        )
        .join('');
    } else {
      withdrawHistoryEl.innerHTML =
        '<p class="text-muted">Выводов не найдено</p>';
    }
  } catch (error) {
    console.error('Ошибка загрузки истории выводов:', error);
  }
}
