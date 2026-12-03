const HELLOS = [
  ['Hola', 'es'],
  ['Hello', 'en'],
  ['Bonjour', 'fr'],
  ['Ciao', 'it'],
  ['こんにちは', 'ja'],
  ['Olá', 'pt'],
  ['Hallo', 'de'],
  ['안녕하세요', 'ko'],
];

const SUGGESTIONS = [
  { name: 'Deberes', emoji: '📚', color: '#ffd60a' },
  { name: 'Compra', emoji: '🛒', color: '#30d158' },
  { name: 'Casa', emoji: '🧹', color: '#64d2ff' },
  { name: 'Recados', emoji: '📦', color: '#ff9f0a' },
  { name: 'Trabajo', emoji: '💼', color: '#0a84ff' },
  { name: 'Citas', emoji: '📅', color: '#ff453a' },
  { name: 'Pagos', emoji: '💸', color: '#ff6482' },
  { name: 'Personal', emoji: '✨', color: '#bf5af2' },
];

const HELLO_INTERVAL = 2400;
const HELLO_FADE = 450;

function renderOnboarding(onFinish) {
  const state = { name: store.data.profile.name, selected: new Set() };
  const stage = h('div', { class: 'ob-stage' });
  const dots = h('div', { class: 'ob-dots', 'aria-hidden': 'true' },
    [0, 1, 2, 3].map(() => h('span')));
  let stopHello = () => {};

  function goTo(step) {
    stopHello();
    [...dots.children].forEach((dot, index) => dot.classList.toggle('is-active', index === step));
    const next = STEPS[step]();
    swapScreen(stage, next);
    next.querySelector('[data-autofocus]')?.focus({ preventScroll: true });
  }

  function welcomeStep() {
    let index = 0;
    const title = h('h1', { class: 'ob-hello', lang: HELLOS[0][1], 'aria-label': 'Hola' }, HELLOS[0][0]);
    const timer = setInterval(() => {
      title.classList.add('is-fading');
      setTimeout(() => {
        index = (index + 1) % HELLOS.length;
        title.textContent = HELLOS[index][0];
        title.lang = HELLOS[index][1];
        title.classList.remove('is-fading');
      }, HELLO_FADE);
    }, HELLO_INTERVAL);
    stopHello = () => clearInterval(timer);

    return h('div', { class: 'ob-step' },
      h('div', { class: 'ob-center' }, title),
      h('button', { class: 'button', type: 'button', onclick: () => goTo(1) }, 'Continuar'));
  }

  function nameStep() {
    const button = h('button', { class: 'button', type: 'submit', disabled: !state.name.trim() }, 'Continuar');
    const input = h('input', {
      class: 'ob-input',
      value: state.name,
      placeholder: 'Tu nombre',
      'aria-label': 'Tu nombre',
      maxlength: 40,
      autocomplete: 'given-name',
      autocapitalize: 'words',
      enterkeyhint: 'next',
      'data-autofocus': true,
      oninput() {
        state.name = input.value;
        button.disabled = !input.value.trim();
      },
    });
    // El botón va pegado al campo para que el teclado del iPhone no lo tape.
    return h('form', {
      class: 'ob-step ob-step-top',
      onsubmit(event) {
        event.preventDefault();
        if (state.name.trim()) goTo(2);
      },
    },
    h('h1', { class: 'ob-title' }, '¿Cómo te llamas?'),
    input,
    button);
  }

  function listsStep() {
    const button = h('button', { class: 'button', type: 'button', onclick: () => goTo(3) }, 'Empezar sin listas');
    const cards = SUGGESTIONS.map((list) => {
      const card = h('button', {
        class: 'ob-card',
        type: 'button',
        'aria-pressed': 'false',
        style: { '--accent': list.color },
        onclick() {
          const selected = !state.selected.has(list);
          if (selected) state.selected.add(list);
          else state.selected.delete(list);
          card.setAttribute('aria-pressed', String(selected));
          button.textContent = state.selected.size ? 'Continuar' : 'Empezar sin listas';
        },
      },
      h('span', { class: 'ob-card-emoji', 'aria-hidden': 'true' }, list.emoji),
      h('span', {}, list.name));
      return card;
    });

    return h('div', { class: 'ob-step ob-step-habits' },
      h('h1', { class: 'ob-title' }, 'Elige tus listas'),
      h('p', { class: 'ob-subtitle' }, 'Para ordenar tus tareas. Puedes cambiarlas cuando quieras.'),
      h('div', { class: 'ob-grid' }, cards),
      button);
  }

  function finalStep() {
    return h('div', { class: 'ob-step' },
      h('div', { class: 'ob-center ob-final' },
        h('div', { class: 'ob-final-mark' }, icon('check')),
        h('h1', { class: 'ob-title' }, `Todo listo, ${state.name.trim()}`)),
      h('button', {
        class: 'button',
        type: 'button',
        onclick() {
          store.finishOnboarding(state.name.trim(), [...state.selected]);
          onFinish();
        },
      }, 'Entrar'));
  }

  const STEPS = [welcomeStep, nameStep, listsStep, finalStep];
  goTo(0);
  return h('div', { class: 'ob' }, stage, dots);
}
