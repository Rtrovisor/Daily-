// Las métricas se calculan siempre a partir de las fechas, no se guardan.
// "Hechas" cuenta el día en que se completó la tarea; "planificadas", el día
// para el que estaba apuntada.

function weekStart(date) {
  return addDays(date, -((date.getDay() + 6) % 7)); // la semana empieza en lunes
}

function weekKeys(mondayKey) {
  return Array.from({ length: 7 }, (_, offset) => shiftDay(mondayKey, offset));
}

function weekStats(tasks, mondayKey, today = dayKey()) {
  const keys = weekKeys(mondayKey);
  const inWeek = (key) => key !== null && key >= keys[0] && key <= keys[6];

  const days = keys.map((key) => {
    const planned = tasks.filter((task) => task.day === key);
    return {
      key,
      done: tasks.filter((task) => task.doneOn === key).length,
      planned: planned.length,
      plannedDone: planned.filter((task) => task.doneOn).length,
    };
  });

  const planned = tasks.filter((task) => inWeek(task.day));
  const plannedDone = planned.filter((task) => task.doneOn).length;

  const byList = new Map();
  const entry = (listId) => {
    if (!byList.has(listId)) byList.set(listId, { listId, done: 0, planned: 0, plannedDone: 0 });
    return byList.get(listId);
  };
  tasks.forEach((task) => {
    if (inWeek(task.doneOn)) entry(task.listId).done += 1;
    if (inWeek(task.day)) {
      entry(task.listId).planned += 1;
      if (task.doneOn) entry(task.listId).plannedDone += 1;
    }
  });

  return {
    days,
    done: days.reduce((sum, day) => sum + day.done, 0),
    planned: planned.length,
    pending: planned.length - plannedDone,
    completion: planned.length ? Math.round((plannedDone / planned.length) * 100) : null,
    // Días al día: tenían tareas y se hicieron todas. Hoy cuenta si ya está.
    perfectDays: days.filter((day) => day.key <= today && day.planned > 0 && day.plannedDone === day.planned).length,
    bestDay: days.reduce((best, day) => (day.done > (best?.done ?? 0) ? day : best), null),
    byList: [...byList.values()],
  };
}

// Racha de días al día: días con tareas en los que se hicieron todas.
// Los días sin tareas ni suman ni la rompen, y hoy no la rompe hasta que acaba.
function dayStreak(tasks, today = dayKey()) {
  const byDay = new Map();
  tasks.forEach((task) => {
    if (task.day > today) return;
    const day = byDay.get(task.day) ?? { planned: 0, done: 0 };
    day.planned += 1;
    if (task.doneOn) day.done += 1;
    byDay.set(task.day, day);
  });

  let run = 0;
  let best = 0;
  [...byDay.keys()].sort().forEach((key) => {
    const day = byDay.get(key);
    if (day.done === day.planned) {
      run += 1;
      best = Math.max(best, run);
    } else if (key !== today) {
      run = 0;
    }
  });
  return { current: run, best };
}

// Hechas por semana en las últimas `count` semanas, de la más antigua a la actual.
function weeklyHistory(tasks, today = dayKey(), count = 8) {
  const thisMonday = weekStart(parseDay(today));
  return Array.from({ length: count }, (_, index) => {
    const monday = dayKey(addDays(thisMonday, (index - count + 1) * 7));
    const sunday = shiftDay(monday, 6);
    return {
      monday,
      done: tasks.filter((task) => task.doneOn && task.doneOn >= monday && task.doneOn <= sunday).length,
    };
  });
}

// Total y media por semana desde la primera semana con alguna tarea hecha.
function allTimeStats(tasks, today = dayKey()) {
  const done = tasks.filter((task) => task.doneOn && task.doneOn <= today);
  if (done.length === 0) return { total: 0, perWeek: 0 };
  const first = done.map((task) => task.doneOn).sort()[0];
  const weeks = Math.round((weekStart(parseDay(today)) - weekStart(parseDay(first))) / (7 * 86400000)) + 1;
  return { total: done.length, perWeek: Math.round((done.length / weeks) * 10) / 10 };
}

function tasksLabel(amount) {
  return `${amount} ${amount === 1 ? 'tarea' : 'tareas'}`;
}

function daysLabel(days) {
  return `${days} ${days === 1 ? 'día' : 'días'}`;
}

function shortDate(key) {
  return parseDay(key).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }).replace('.', '');
}

function longDate(key) {
  return parseDay(key).toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
}

// "Hoy", "Mañana", "Ayer" o la fecha.
function relativeDay(key, today = dayKey()) {
  if (key === today) return 'Hoy';
  if (key === shiftDay(today, 1)) return 'Mañana';
  if (key === shiftDay(today, -1)) return 'Ayer';
  return longDate(key);
}
