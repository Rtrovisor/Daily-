// Crea un elemento. Los hijos de texto nunca se interpretan como HTML.
function h(tag, props = {}, ...children) {
  const element = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith('on')) {
      element.addEventListener(key.slice(2), value);
    } else if (key === 'class') {
      element.className = value;
    } else if (key === 'style') {
      Object.entries(value).forEach(([name, css]) => element.style.setProperty(name, css));
    } else if (value === true) {
      element.setAttribute(key, '');
    } else if (value !== false && value != null) {
      element.setAttribute(key, value);
    }
  }
  element.append(...children.flat().filter((child) => child != null && child !== false));
  return element;
}

const ICONS = {
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  next: '<path d="M9 5l7 7-7 7"/>',
  up: '<path d="M5 15l7-7 7 7"/>',
  down: '<path d="M5 9l7 7 7-7"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  forward: '<path d="M4 12h14M13 6l6 6-6 6"/>',
};

function icon(name) {
  const wrapper = document.createElement('span');
  wrapper.className = 'icon';
  wrapper.setAttribute('aria-hidden', 'true');
  wrapper.innerHTML = `<svg viewBox="0 0 24 24">${ICONS[name]}</svg>`;
  return wrapper;
}

// Sustituye una pantalla por otra con fade + slide. Con reducir movimiento no
// hay animaciones que esperar y la pantalla anterior se quita al momento.
function swapScreen(container, next, direction = 'forward') {
  const current = container.lastElementChild;
  next.classList.add(`enter-${direction}`);
  container.append(next);
  if (!current) return;
  current.classList.add(`leave-${direction}`);
  Promise.allSettled(current.getAnimations().map((animation) => animation.finished))
    .then(() => current.remove());
}

const TABS = [
  { name: 'today', label: 'Hoy' },
  { name: 'week', label: 'Semana' },
  { name: 'settings', label: 'Ajustes' },
];

// Cada archivo de pantalla se registra aquí: screens.nombre = función.
const screens = {};
let screenStack = [];

// La barra solo se ve en las pantallas principales.
function syncTabbar() {
  const bar = document.querySelector('#tabbar');
  const top = screenStack.length === 1 ? screenStack[0].name : null;
  bar.dataset.hidden = String(top === null);
  [...bar.children].forEach((button) => {
    if (button.dataset.tab === top) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  });
}

function showTopScreen(direction) {
  const top = screenStack.at(-1);
  syncTabbar();
  swapScreen(document.querySelector('#view'), screens[top.name](top.params), direction);
}

function pushScreen(name, params) {
  screenStack.push({ name, params });
  showTopScreen('forward');
}

function goBack() {
  screenStack.pop();
  showTopScreen('back');
}

function showRootScreen(name, direction = 'fade') {
  screenStack = [{ name }];
  showTopScreen(direction);
}
