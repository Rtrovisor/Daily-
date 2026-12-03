// Safari en iPhone necesita un listener táctil para aplicar :active.
document.addEventListener('touchstart', () => {}, { passive: true });

document.querySelector('#tabbar').append(...TABS.map((tab) => h('button', {
  type: 'button',
  'data-tab': tab.name,
  onclick() {
    if (screenStack[0]?.name !== tab.name) showRootScreen(tab.name);
  },
}, tab.label)));

// Deslizar en horizontal cambia de pestaña, solo en las pantallas principales.
const SWIPE_MIN_DISTANCE = 60;
const SWIPE_MIN_RATIO = 1.5; // más horizontal que vertical, para no chocar con el scroll
const view = document.querySelector('#view');
let swipeStart = null;

view.addEventListener('touchstart', (event) => {
  const [touch] = event.touches;
  swipeStart = event.touches.length === 1 && !event.target.closest('input, textarea, .day-strip')
    ? { x: touch.clientX, y: touch.clientY }
    : null;
}, { passive: true });

view.addEventListener('touchend', (event) => {
  if (!swipeStart || screenStack.length !== 1) return;
  const [touch] = event.changedTouches;
  const dx = touch.clientX - swipeStart.x;
  const dy = touch.clientY - swipeStart.y;
  swipeStart = null;
  if (Math.abs(dx) < SWIPE_MIN_DISTANCE || Math.abs(dx) < Math.abs(dy) * SWIPE_MIN_RATIO) return;

  const current = TABS.findIndex((tab) => tab.name === screenStack[0].name);
  const next = TABS[current + (dx < 0 ? 1 : -1)];
  if (next) showRootScreen(next.name, dx < 0 ? 'forward' : 'back');
}, { passive: true });

function showOnboarding() {
  screenStack = [];
  syncTabbar();
  swapScreen(view, renderOnboarding(startApp), 'fade');
}

function startApp() {
  if (store.data.profile.onboardingDone) showRootScreen('today');
  else showOnboarding();
}

startApp();

// La animación de entrada se quita al terminar. Con "reducir movimiento" no hay
// animaciones que esperar y se quita al momento.
const SPLASH_FALLBACK = 3000; // por si el navegador pausa las animaciones
const splash = document.querySelector('.splash');
Promise.allSettled(splash.getAnimations({ subtree: true }).map((animation) => animation.finished))
  .then(() => splash.remove());
setTimeout(() => splash.remove(), SPLASH_FALLBACK);

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
