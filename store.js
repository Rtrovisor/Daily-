// Todo lo que lee o escribe datos pasa por este archivo.
const STORAGE_KEY = 'daily-v1';
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const COLOR_PATTERN = /^#[0-9a-f]{6}$/i;
const NO_LIST = { id: null, name: 'Sin lista', emoji: '📌', color: '#8e8e93' };

// Fechas siempre en hora local del dispositivo, nunca en UTC.
function dayKey(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function parseDay(key) {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function addDays(date, amount) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + amount);
}

function shiftDay(key, amount) {
  return dayKey(addDays(parseDay(key), amount));
}

function isValidDay(key) {
  return typeof key === 'string' && DAY_PATTERN.test(key) && dayKey(parseDay(key)) === key;
}

function emptyData() {
  return { profile: { name: '', onboardingDone: false }, lists: [], tasks: [] };
}

function isText(value) {
  return typeof value === 'string' && value.trim() !== '';
}

// Comprueba una copia antes de usarla. Lanza un error si algo no cuadra.
function normalizeData(raw) {
  if (!raw || typeof raw !== 'object' || !raw.profile || !Array.isArray(raw.lists) || !Array.isArray(raw.tasks)) {
    throw new Error('El archivo no es una copia de seguridad de Daily!');
  }
  if (typeof raw.profile.name !== 'string') throw new Error('El perfil no es válido.');

  const listIds = new Set();
  const lists = raw.lists.map((list) => {
    const valid = list
      && isText(list.id)
      && !listIds.has(list.id)
      && isText(list.name)
      && typeof list.emoji === 'string'
      && COLOR_PATTERN.test(list.color);
    if (!valid) throw new Error('Hay una lista con datos incorrectos.');
    listIds.add(list.id);
    return { id: list.id, name: list.name, emoji: list.emoji, color: list.color };
  });

  const taskIds = new Set();
  const tasks = raw.tasks.map((task) => {
    const items = task?.items ?? [];
    const valid = task
      && isText(task.id)
      && !taskIds.has(task.id)
      && isText(task.title)
      && (task.listId === null || listIds.has(task.listId))
      && isValidDay(task.day)
      && isValidDay(task.createdAt)
      && (task.doneOn === null || isValidDay(task.doneOn))
      && Array.isArray(items)
      && items.every((item) => item && isText(item.id) && isText(item.text));
    if (!valid) throw new Error('Hay una tarea con datos incorrectos.');
    taskIds.add(task.id);
    return {
      id: task.id,
      title: task.title,
      listId: task.listId,
      day: task.day,
      doneOn: task.doneOn,
      items: items.map((item) => ({ id: item.id, text: item.text, done: Boolean(item.done) })),
      note: typeof task.note === 'string' ? task.note : '',
      createdAt: task.createdAt,
    };
  });

  return {
    profile: { name: raw.profile.name, onboardingDone: Boolean(raw.profile.onboardingDone) },
    lists,
    tasks,
  };
}

function loadData() {
  let saved = null;
  try {
    saved = localStorage.getItem(STORAGE_KEY);
    return saved === null ? emptyData() : normalizeData(JSON.parse(saved));
  } catch {
    // Datos dañados: se apartan para no pisarlos con el primer guardado.
    if (saved !== null) localStorage.setItem(`${STORAGE_KEY}-corrupt`, saved);
    return emptyData();
  }
}

function createId() {
  // crypto.randomUUID no existe fuera de https, y aquí basta con esto.
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

const store = {
  data: loadData(),

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      alert('No se han podido guardar los cambios. Exporta una copia desde Ajustes.');
    }
  },

  // Listas

  list(id) {
    return this.data.lists.find((list) => list.id === id) ?? NO_LIST;
  },

  addList({ name, emoji, color }) {
    const list = { id: createId(), name, emoji, color };
    this.data.lists.push(list);
    this.save();
    return list;
  },

  updateList(id, changes) {
    Object.assign(this.data.lists.find((list) => list.id === id), changes);
    this.save();
  },

  // Sus tareas no se borran: pasan a "Sin lista".
  deleteList(id) {
    this.data.lists = this.data.lists.filter((list) => list.id !== id);
    this.data.tasks.forEach((task) => {
      if (task.listId === id) task.listId = null;
    });
    this.save();
  },

  moveList(id, direction) {
    const { lists } = this.data;
    const from = lists.findIndex((list) => list.id === id);
    const to = from + direction;
    if (to < 0 || to >= lists.length) return;
    [lists[from], lists[to]] = [lists[to], lists[from]];
    this.save();
  },

  // Tareas

  task(id) {
    return this.data.tasks.find((task) => task.id === id);
  },

  tasksOn(day) {
    return this.data.tasks.filter((task) => task.day === day);
  },

  // Sin hacer y de días que ya pasaron.
  overdue(today = dayKey()) {
    return this.data.tasks.filter((task) => !task.doneOn && task.day < today);
  },

  addTask({ title, listId = null, day = dayKey(), items = [], note = '' }) {
    const task = {
      id: createId(),
      title,
      listId,
      day,
      doneOn: null,
      items: items.map((text) => ({ id: createId(), text, done: false })),
      note,
      createdAt: dayKey(),
    };
    this.data.tasks.push(task);
    this.save();
    return task;
  },

  updateTask(id, changes) {
    Object.assign(this.task(id), changes);
    this.save();
  },

  deleteTask(id) {
    this.data.tasks = this.data.tasks.filter((task) => task.id !== id);
    this.save();
  },

  // Se apunta como hecha el día que estás mirando (por si se te olvidó
  // marcarla), salvo que sea futuro: entonces cuenta hoy.
  toggleTask(id, viewedDay = dayKey()) {
    const task = this.task(id);
    const today = dayKey();
    task.doneOn = task.doneOn ? null : (viewedDay > today ? today : viewedDay);
    this.save();
    return Boolean(task.doneOn);
  },

  moveTask(id, day) {
    this.updateTask(id, { day });
  },

  moveOverdueTo(day) {
    this.overdue(day).forEach((task) => { task.day = day; });
    this.save();
  },

  // Artículos dentro de una tarea (por ejemplo, la lista de la compra)

  addItem(taskId, text) {
    this.task(taskId).items.push({ id: createId(), text, done: false });
    this.save();
  },

  toggleItem(taskId, itemId) {
    const item = this.task(taskId).items.find((entry) => entry.id === itemId);
    item.done = !item.done;
    this.save();
    return item.done;
  },

  deleteItem(taskId, itemId) {
    const task = this.task(taskId);
    task.items = task.items.filter((item) => item.id !== itemId);
    this.save();
  },

  // Perfil

  setName(name) {
    this.data.profile.name = name;
    this.save();
  },

  // Al repetir la intro no se duplican las listas que ya existen.
  finishOnboarding(name, suggestions) {
    this.data.profile.name = name;
    this.data.profile.onboardingDone = true;
    const existing = new Set(this.data.lists.map((list) => list.name));
    suggestions
      .filter((list) => !existing.has(list.name))
      .forEach((list) => this.addList(list));
    this.save();
  },

  restartOnboarding() {
    this.data.profile.onboardingDone = false;
    this.save();
  },

  exportText() {
    return JSON.stringify(this.data, null, 2);
  },

  // Lanza un error, sin tocar nada, si el archivo no es válido.
  importText(text) {
    this.data = normalizeData(JSON.parse(text));
    this.save();
  },
};
