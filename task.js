const LIST_COLORS = [
  '#0a84ff', '#bf5af2', '#ff453a', '#64d2ff', '#ffd60a',
  '#30d158', '#7d7aff', '#ff9f0a', '#ff6482', '#ac8e68',
];

// En el campo de emoji se puede escribir cualquier otro.
const LIST_EMOJIS = [
  '📚', '🛒', '🧹', '📦', '💼', '✨', '📅', '💸', '🏠', '🚗', '🐶', '🎁', '💊', '📞',
  '✈️', '🍳', '🧺', '🛠️', '🎓', '💻', '🏋️', '🎸', '🌱', '❤️', '📝', '📌', '🏥', '✂️',
];

function lastGrapheme(text) {
  return [...new Intl.Segmenter('es').segment(text)].at(-1)?.segment ?? '';
}

function chip(label, pressed, onclick, accent) {
  return h('button', {
    class: 'chip',
    type: 'button',
    'aria-pressed': String(pressed),
    style: accent ? { '--accent': accent } : {},
    onclick,
  }, label);
}

// Marca un solo botón pulsado dentro de un grupo.
function pressOnly(buttons, chosen) {
  buttons.forEach((button) => button.setAttribute('aria-pressed', String(button === chosen)));
}

// Crear (con { day }) o ver y editar (con { id }). Una tarea existente se
// guarda sola con cada cambio; una nueva, al pulsar "Añadir".
screens.task = function renderTask({ id, day } = {}) {
  const existing = id ? store.task(id) : null;
  const today = dayKey();
  const state = {
    title: existing?.title ?? '',
    listId: existing ? existing.listId : (quickListId ?? store.data.lists[0]?.id ?? null),
    day: existing?.day ?? day ?? today,
    items: existing ? existing.items.map((item) => ({ ...item })) : [],
    note: existing?.note ?? '',
  };

  function persist(changes) {
    Object.assign(state, changes);
    if (existing) store.updateTask(id, changes);
    addButton.disabled = !state.title.trim();
  }

  const addButton = h('button', { class: 'button', type: 'submit', disabled: true }, 'Añadir');

  const titleInput = h('input', {
    class: 'text-input title-input',
    value: state.title,
    placeholder: 'Por ejemplo, hacer la compra',
    'aria-label': 'Tarea',
    maxlength: 80,
    autocapitalize: 'sentences',
    enterkeyhint: 'done',
    'data-autofocus': !existing,
    oninput() {
      if (titleInput.value.trim() || !existing) persist({ title: titleInput.value.trim() });
    },
    onblur() {
      titleInput.value = state.title; // una tarea guardada no se queda sin nombre
    },
  });

  // Listas
  const listOptions = [...store.data.lists, NO_LIST];
  const listChips = listOptions.map((list) => chip(`${list.emoji} ${list.name}`, list.id === state.listId, (event) => {
    pressOnly(listChips, event.currentTarget);
    persist({ listId: list.id });
    screen.style.setProperty('--accent', list.color);
  }, list.color));

  // Día
  const dayLabel = h('p', { class: 'field-hint' });
  const dateInput = h('input', {
    class: 'date-input',
    type: 'date',
    value: state.day,
    'aria-label': 'Elegir fecha',
    onchange() {
      if (isValidDay(dateInput.value)) setDay(dateInput.value);
    },
  });
  const dayOptions = [['Hoy', today], ['Mañana', shiftDay(today, 1)], ['Pasado', shiftDay(today, 2)]];
  const dayChips = dayOptions.map(([label, key]) => chip(label, key === state.day, () => setDay(key)));
  const dateChip = h('label', { class: 'chip date-chip' }, '📅 Otra fecha', dateInput);

  function setDay(key) {
    persist({ day: key });
    dateInput.value = key;
    paintDay();
  }

  function paintDay() {
    const match = dayChips.find((_, index) => dayOptions[index][1] === state.day);
    pressOnly(dayChips, match);
    dateChip.setAttribute('aria-pressed', String(!match));
    dayLabel.textContent = `Para el ${longDate(state.day)}`;
  }
  paintDay();

  // Artículos o pasos dentro de la tarea
  const itemList = h('ul', { class: 'group items' });

  function saveItems() {
    persist({ items: state.items.map((item) => ({ ...item })) });
    paintItems();
  }

  function paintItems() {
    const itemInput = h('input', {
      class: 'row-input item-input',
      placeholder: 'Añadir artículo o paso…',
      'aria-label': 'Nuevo artículo',
      maxlength: 80,
      autocapitalize: 'sentences',
      enterkeyhint: 'done',
      onkeydown(event) {
        if (event.key !== 'Enter') return;
        event.preventDefault();
        const text = itemInput.value.trim();
        if (!text) return;
        state.items.push({ id: createId(), text, done: false });
        saveItems();
        itemList.querySelector('.item-input')?.focus();
      },
    });

    itemList.replaceChildren(
      ...state.items.map((item) => h('li', { class: `item${item.done ? ' is-done' : ''}` },
        h('button', {
          class: 'item-toggle',
          type: 'button',
          'aria-pressed': String(item.done),
          onclick() {
            item.done = !item.done;
            saveItems();
          },
        },
        h('span', { class: 'item-check' }, icon('check')),
        h('span', { class: 'item-text' }, item.text)),
        h('button', {
          class: 'item-remove',
          type: 'button',
          'aria-label': `Quitar ${item.text}`,
          onclick() {
            state.items = state.items.filter((entry) => entry !== item);
            saveItems();
          },
        }, icon('close')))),
      h('li', { class: 'item item-new' }, h('span', { class: 'item-plus' }, icon('plus')), itemInput),
    );
  }
  paintItems();

  const noteInput = h('textarea', {
    class: 'text-input note-input',
    placeholder: 'Nota (opcional)',
    'aria-label': 'Nota',
    rows: 3,
    maxlength: 500,
    oninput() {
      persist({ note: noteInput.value });
    },
  }, state.note);

  function save(event) {
    event.preventDefault();
    if (existing || !state.title.trim()) return;
    const task = store.addTask({ title: state.title.trim(), listId: state.listId, day: state.day, note: state.note });
    if (state.items.length) store.updateTask(task.id, { items: state.items });
    goBack();
  }

  const actions = existing ? [
    h('button', {
      class: 'button',
      type: 'button',
      onclick() {
        store.toggleTask(id, today); // desde aquí cuenta hoy; para otro día, usa la tira de Hoy
        goBack();
      },
    }, existing.doneOn ? 'Marcar como pendiente' : 'Marcar como hecha'),
    existing.doneOn && h('p', { class: 'settings-note' }, `Hecha el ${longDate(existing.doneOn)}.`),
    !existing.doneOn && h('button', {
      class: 'button button-secondary',
      type: 'button',
      onclick() {
        setDay(shiftDay(state.day < today ? today : state.day, 1));
      },
    }, 'Pasar al día siguiente'),
    h('button', {
      class: 'button button-secondary button-danger',
      type: 'button',
      onclick() {
        if (!confirm(`¿Eliminar «${existing.title}»?`)) return;
        store.deleteTask(id);
        goBack();
      },
    }, 'Eliminar tarea'),
  ] : [addButton];

  const screen = h('form', {
    class: 'screen task-screen',
    style: { '--accent': store.list(state.listId).color },
    onsubmit: save,
  },
  h('nav', { class: 'nav' },
    h('button', { class: 'icon-button', type: 'button', 'aria-label': 'Volver', onclick: goBack }, icon('back'))),
  h('h1', { class: 'title form-title' }, existing ? 'Tarea' : 'Nueva tarea'),
  h('div', { class: 'field' }, titleInput),
  h('div', { class: 'field' },
    h('span', { class: 'field-label' }, 'Lista'),
    h('div', { class: 'chips' }, listChips)),
  h('div', { class: 'field' },
    h('span', { class: 'field-label' }, 'Día'),
    h('div', { class: 'chips' }, dayChips, dateChip),
    dayLabel),
  h('div', { class: 'field' },
    h('span', { class: 'field-label' }, 'Artículos o pasos'),
    itemList),
  h('div', { class: 'field' },
    h('span', { class: 'field-label' }, 'Nota'),
    noteInput),
  actions);

  // En el iPhone el teclado solo sale si el foco llega tras la animación.
  if (!existing) setTimeout(() => titleInput.focus({ preventScroll: true }), 350);
  return screen;
};

// Crear o editar una lista.
screens.list = function renderList({ id } = {}) {
  const list = id ? store.data.lists.find((entry) => entry.id === id) : null;
  const state = { emoji: list?.emoji ?? LIST_EMOJIS[0], color: list?.color ?? LIST_COLORS[0] };
  const saveButton = h('button', { class: 'button', type: 'submit', disabled: !list }, 'Guardar');

  function canSave() {
    return Boolean(nameInput.value.trim() && state.emoji);
  }

  const nameInput = h('input', {
    class: 'text-input',
    value: list?.name ?? '',
    placeholder: 'Por ejemplo, deberes',
    'aria-label': 'Nombre de la lista',
    maxlength: 30,
    autocapitalize: 'sentences',
    enterkeyhint: 'done',
    oninput() { saveButton.disabled = !canSave(); },
  });

  // Se queda con el último emoji escrito, para poder sustituirlo sin borrar.
  const emojiInput = h('input', {
    class: 'text-input emoji-input',
    value: state.emoji,
    'aria-label': 'Emoji',
    enterkeyhint: 'done',
    oninput() {
      state.emoji = lastGrapheme(emojiInput.value);
      emojiInput.value = state.emoji;
      saveButton.disabled = !canSave();
    },
  });

  const emojiChips = LIST_EMOJIS.map((emoji) => h('button', {
    class: 'emoji-chip',
    type: 'button',
    'aria-label': `Usar ${emoji}`,
    onclick() {
      state.emoji = emoji;
      emojiInput.value = emoji;
      saveButton.disabled = !canSave();
    },
  }, emoji));

  const swatches = LIST_COLORS.map((color, index) => h('button', {
    class: 'swatch',
    type: 'button',
    'aria-label': `Color ${index + 1}`,
    'aria-pressed': String(color === state.color),
    style: { '--accent': color },
    onclick(event) {
      state.color = color;
      pressOnly(swatches, event.currentTarget);
    },
  }, h('span')));

  function save(event) {
    event.preventDefault();
    if (!canSave()) return;
    const values = { name: nameInput.value.trim(), emoji: state.emoji, color: state.color };
    if (list) store.updateList(id, values);
    else store.addList(values);
    goBack();
  }

  return h('form', { class: 'screen', onsubmit: save },
    h('nav', { class: 'nav' },
      h('button', { class: 'icon-button', type: 'button', 'aria-label': 'Volver', onclick: goBack }, icon('back'))),
    h('h1', { class: 'title form-title' }, list ? 'Editar lista' : 'Nueva lista'),
    h('div', { class: 'field' }, h('span', { class: 'field-label' }, 'Nombre'), nameInput),
    h('div', { class: 'field' },
      h('span', { class: 'field-label' }, 'Emoji'),
      emojiInput,
      h('div', { class: 'emoji-chips' }, emojiChips)),
    h('div', { class: 'field' },
      h('span', { class: 'field-label' }, 'Color'),
      h('div', { class: 'swatches' }, swatches)),
    saveButton,
    list && h('button', {
      class: 'button button-secondary button-danger',
      type: 'button',
      onclick() {
        if (!confirm(`¿Eliminar la lista «${list.name}»? Sus tareas no se borran: pasan a «Sin lista».`)) return;
        store.deleteList(id);
        goBack();
      },
    }, 'Eliminar lista'));
};
