// frontend/components/navigation.js
export function initNavigation() {
  const tabs = document.querySelectorAll('.tab');

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const targetPage = tab.getAttribute('data-page');

      // 1. Активируем вкладку
      tabs.forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');

      // 2. Показываем нужную страницу
      document.querySelectorAll('.page').forEach((page) => {
        page.classList.remove('active');
      });
      const pageElement = document.getElementById(targetPage);
      if (pageElement) {
        pageElement.classList.add('active');
      }

      // 3. ←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←
      // ВОТ ГЛАВНОЕ — инициализируем страницу!
      window.initPage(targetPage);
      // ←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←←

      window.appState.currentPage = targetPage;
      console.log('Switched to page:', targetPage);
    });
  });

  // При загрузке приложения — сразу открываем главную вкладку
  const mainTab = document.querySelector('.tab[data-page="main-page"]');
  if (mainTab) {
    mainTab.click(); // Это автоматически вызовет initMainPage()
  }

  console.log('Navigation initialized');
}
