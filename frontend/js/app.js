import { initNavigation } from './components/navigation.js';
import { initMainPage } from './pages/main.js';
import { initProfilePage } from './pages/profile.js';
import { initArbitragePage } from './pages/arbitrage.js';

// Глобальное состояние приложения
window.appState = {
  user: {
    id: null,
    plan: 'basic',
  },
  currentPage: 'main-page',
  scanResults: null,
  arbitrageAlerts: [],
  generalAlerts: [],
};

// Хранилище init data для аутентификации
window.__tgInitData = null;

// Функция apiFetch — добавляет x-telegram-init-data ко всем запросам
window.apiFetch = async (url, options = {}) => {
  const headers = options.headers || {};
  if (window.__tgInitData) {
    headers['x-telegram-init-data'] = window.__tgInitData;
  }
  return fetch(url, { ...options, headers });
};

// Инициализация приложения
document.addEventListener('DOMContentLoaded', async () => {
  console.log('Initializing Funding Finder MiniApp...');

  let tg;
  if (window.Telegram && window.Telegram.WebApp) {
    tg = window.Telegram.WebApp;
    tg.expand();
    tg.enableClosingConfirmation();

    window.__tgInitData = tg.initData || null;

    const user = tg.initDataUnsafe?.user;
    if (user) {
      window.appState.user.id = user.id.toString();
      window.appState.user.firstName = user.first_name;
      window.appState.user.username = user.username;
    } else {
      window.appState.user.id = 'dev_' + Date.now();
    }

    console.log('User initialized:', window.appState.user);
  } else {
    window.appState.user.id = 'web_' + Date.now();
    console.log('Running in browser mode');
  }

  // Обработка реферала
  if (tg && tg.initDataUnsafe && tg.initDataUnsafe.start_param) {
    const referralCode = tg.initDataUnsafe.start_param.replace('ref_', '');
    try {
      const response = await window.apiFetch('/api/referral/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          newUserId: window.appState.user.id,
          referralCode,
        }),
      });
      const data = await response.json();
      if (data.ok) console.log('Referral applied');
    } catch (e) {
      console.error('Referral error:', e);
    }
  }

  // Инициализация навигации и главной страницы (остальные — по активации)
  try {
    initNavigation();
    initMainPage(); // Только главная при загрузке
    console.log('App initialized');
  } catch (e) {
    console.error('Init error:', e);
  }
});

// Функции для динамической инициализации (вызывайте из navigation при смене страницы)
window.initPage = (pageId) => {
  switch (pageId) {
    case 'profile-page':
      initProfilePage();
      break;
    case 'arbitrage-page':
      initArbitragePage();
      break;
    case 'main-page':
      initMainPage(); // ИСПРАВЛЕНО: было initArbitragePage()
      break;
    // Добавьте другие
  }
};
// Вспомогательные функции
window.formatNumber = (num) => {
  if (!num && num !== 0) return 'N/A';
  if (num >= 1000000) {
    return (num / 1000000).toFixed(2) + 'M';
  } else if (num >= 1000) {
    return (num / 1000).toFixed(2) + 'K';
  } else {
    return num.toFixed(2);
  }
};

window.formatFunding = (funding) => {
  if (funding === null || funding === undefined) return 'N/A';
  return (funding * 100).toFixed(4) + '%';
};

window.showLoading = (element, text = 'Загрузка...') => {
  if (element) element.innerHTML = `<div class="loading">${text}</div>`;
};

window.showError = (element, message) => {
  if (element)
    element.innerHTML = `<div class="status" style="background: #f8d7da; color: #721c24;">${message}</div>`;
};
