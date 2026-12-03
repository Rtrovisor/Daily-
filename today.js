const WEEK_LETTERS = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
const STRIP_PAST = 3; // días hacia atrás en la tira
const STRIP_FUTURE = 13; // y hacia delante, para planificar

let selectedDay = dayKey();
let quickListId = null; // la lista que usa el campo de añadir rápido

function greeting(hour = new Date().getHours()) {
  if (hour >= 6 && hour < 14) return 'Buenos días';
  if (hour >= 14 && hour < 21) return 'Buenas tardes';
  return 'Buenas noches';
}

// Pendientes primero, en el orden en que se apuntaron; las hechas al final.
function sortTasks(tasks) {
  return [...tasks].sort((a, b) => Boolean(a.doneOn) - Boolean(b.doneOn));
}

function taskCaption(task, showDay) {
  const parts = [store.list(task.listId).name];
  if (showDay) parts.push(`Del ${longDate(task.day)}`);
  if (task.items.length) {
    parts.push(`${task.items.filter((item) => item.done).length} de ${task.items.length}`);
  }
  if (task.note) parts.push('📝');
  return parts.join(' · ');
}

// Fila de tarea. viewedDay decide qué día cuenta como hecha (ver store.toggleTask).
function taskRow(task, index, { viewedDay, showDay = false, onToggle } = {}) {
  const list = store.list(task.listId);
  const check = h('button', {
    class: 'task-check',
    type: 'button',
    onclick() {
      store.toggleTask(task.id, viewedDay);
      paint();
      onToggle?.();
    },
  }, h('span', { class: 'task-check-circle' }, icon('check')));

  const row = h('li', { class: 'task', style: { '--accent': list.color, '--i': index } },
    h('button', { class: 'task-open', type: 'button', onclick: () => pushScreen('task', { id: task.id }) },
      h('span', { class: 'task-emoji', 'aria-hidden': 'true' }, list.emoji),
      h('span', { class: 'task-text' },
        h('span', { class: 'task-name' }, task.title),
        h('span', { class: 'task-caption' }, taskCaption(task, showDay)))),
    check);

  function paint() {
    const done = Boolean(task.doneOn);
    check.setAttribute('aria-pressed', String(done));
    check.setAttribute('aria-label', `${done ? 'Desmarcar' : 'Marcar'} ${task.title}`);
    row.classList.toggle('is-done', done);
  }
  paint();
  return row;
}

// Campo para apuntar una tarea sin salir de Hoy. El emoji cambia de lista.
function quickAdd(onAdd) {
  const lists = store.data.lists;
  if (quickListId !== null && !lists.some((list) => list.id === quickListId)) quickListId = null;
  if (quickListId === null && lists.length) quickListId = lists[0].id;

  const listButton = h('button', { class: 'quick-list', type: 'button' });
  function paintList() {
    const list = store.list(quickListId);
    listButton.textContent = list.emoji;
    listButton.style.setProperty('--accent', list.color);
    listButton.setAttribute('aria-label', `Lista: ${list.name}. Toca para cambiar`);
  }
  listButton.addEventListener('click', () => {
    const ids = [...lists.map((list) => list.id), null];
    quickListId = ids[(ids.indexOf(quickListId) + 1) % ids.length];
    paintList();
  });
  paintList();

  const input = h('input', {
    class: 'quick-input',
    placeholder: 'Añadir tarea…',
    'aria-label': 'Nueva tarea',
    maxlength: 80,
    autocapitalize: 'sentences',
    enterkeyhint: 'done',
  });

  return h('form', {
    class: 'quick-add',
    style: { '--accent': store.list(quickListId).color },
    onsubmit(event) {
      event.preventDefault();
      const title = input.value.trim();
      if (!title) return;
      store.addTask({ title, listId: quickListId, day: selectedDay });
      input.value = '';
      onAdd();
    },
  }, listButton, input);
}

screens.today = function renderToday() {
  const today = dayKey();
  const first = shiftDay(today, -STRIP_PAST);
  const last = shiftDay(today, STRIP_FUTURE);
  if (selectedDay < first || selectedDay > last) selectedDay = today;

  const dateLabel = h('p', { class: 'date' });
  const progressSlot = h('div', {});
  const listSlot = h('div', {});
  const addSlot = h('div', {});
  const overdueSlot = h('div', {});

  function paintProgress() {
    const tasks = store.tasksOn(selectedDay);
    const done = tasks.filter((task) => task.doneOn).length;
    if (!tasks.length) {
      progressSlot.replaceChildren();
      return;
    }
    const percent = Math.round((done / tasks.length) * 100);
    progressSlot.replaceChildren(h('div', { class: 'progress' },
      h('div', { class: 'progress-text' },
        h('span', {}, done === tasks.length ? 'Todo hecho 🎉' : `${done} de ${tasks.length} hechas`),
        h('span', { class: 'progress-percent' }, `${percent}%`)),
      h('span', { class: 'meter', 'aria-hidden': 'true', style: { '--accent': 'var(--text)' } },
        h('span', { style: { '--value': `${percent}%` } }))));
  }

  function afterToggle() {
    paintProgress();
    paintDots();
  }

  function renderList() {
    const tasks = sortTasks(store.tasksOn(selectedDay));
    dateLabel.textContent = longDate(selectedDay);
    paintProgress();

    if (tasks.length) {
      listSlot.replaceChildren(h('ul', { class: 'task-list' },
        tasks.map((task, index) => taskRow(task, index, { viewedDay: selectedDay, onToggle: afterToggle }))));
    } else {
      listSlot.replaceChildren(h('div', { class: 'empty' },
        selectedDay === today ? 'Nada apuntado para hoy.' : `Nada apuntado para el ${longDate(selectedDay)}.`));
    }
    addSlot.replaceChildren(quickAdd(() => {
      renderList();
      paintDots();
    }));

    // Las atrasadas solo salen en el día de hoy.
    const overdue = selectedDay === today ? store.overdue(today) : [];
    overdueSlot.replaceChildren(overdue.length ? h('section', { class: 'overdue' },
      h('div', { class: 'overdue-head' },
        h('h2', { class: 'section-title' }, `Atrasadas · ${overdue.length}`),
        h('button', {
          class: 'text-button',
          type: 'button',
          onclick() {
            store.moveOverdueTo(today);
            renderList();
            paintDots();
          },
        }, 'Pasar a hoy')),
      h('ul', { class: 'task-list' }, overdue.map((task, index) => taskRow(task, index, {
        viewedDay: today,
        showDay: true,
        onToggle() {
          setTimeout(renderList, 350); // deja ver el check antes de quitarla
          paintDots();
        },
      })))) : '');
  }

  // Punto bajo los días con tareas pendientes.
  function paintDots() {
    strip.querySelectorAll('.week-day').forEach((button) => {
      const pending = store.tasksOn(button.dataset.day).some((task) => !task.doneOn);
      button.classList.toggle('has-pending', pending);
    });
  }

  function selectDay(key) {
    selectedDay = key;
    dateLabel.closest('.screen').classList.remove('enter-fade'); // sin repetir la entrada escalonada
    strip.querySelectorAll('.week-day').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.day === key));
    });
    renderList();
  }

  const days = Array.from({ length: STRIP_PAST + STRIP_FUTURE + 1 }, (_, index) => shiftDay(first, index));
  const strip = h('div', { class: 'week day-strip' }, days.map((key) => {
    const date = parseDay(key);
    return h('button', {
      class: key === today ? 'week-day is-today' : 'week-day',
      type: 'button',
      'data-day': key,
      'aria-pressed': String(key === selectedDay),
      'aria-label': longDate(key),
      onclick: () => selectDay(key),
    },
    h('span', { class: 'week-letter' }, WEEK_LETTERS[date.getDay()]),
    h('span', { class: 'week-number' }, date.getDate()),
    h('span', { class: 'week-dot', 'aria-hidden': 'true' }));
  }));

  renderList();
  paintDots();

  // Al abrir, el día elegido queda a la vista dentro de la tira.
  requestAnimationFrame(() => {
    const button = strip.querySelector('[aria-pressed="true"]');
    if (button) strip.scrollLeft = button.offsetLeft - strip.clientWidth / 2 + button.offsetWidth / 2;
  });

  return h('main', { class: 'screen' },
    h('header', { class: 'header' },
      h('div', {},
        dateLabel,
        h('h1', { class: 'title' }, `${greeting()}, ${store.data.profile.name}`)),
      h('button', {
        class: 'icon-button',
        type: 'button',
        'aria-label': 'Nueva tarea',
        onclick: () => pushScreen('task', { day: selectedDay }),
      }, icon('plus'))),
    strip,
    progressSlot,
    listSlot,
    addSlot,
    overdueSlot);
};

// La app puede quedarse abierta en segundo plano hasta el día siguiente.
let shownStamp = dayKey() + greeting();
document.addEventListener('visibilitychange', () => {
  const stamp = dayKey() + greeting();
  if (document.hidden || stamp === shownStamp) return;
  shownStamp = stamp;
  selectedDay = dayKey();
  if (screenStack.at(-1)?.name === 'today') showRootScreen('today');
});
