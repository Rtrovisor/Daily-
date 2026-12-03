const CHART_LETTERS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const MAX_WEEKS_AHEAD = 4; // para ver lo que ya tienes planificado

let shownMonday = null; // la semana que se está viendo, se recuerda al volver

function statTile(value, label, wide = false) {
  return h('div', { class: wide ? 'tile tile-wide' : 'tile' },
    h('span', { class: 'tile-value' }, value),
    h('span', { class: 'tile-label' }, label));
}

// Número grande y unidad pequeña, para que quepa en media tarjeta.
function amountValue(text) {
  const [number, ...unit] = text.split(' ');
  return [number, h('span', { class: 'tile-unit' }, ` ${unit.join(' ')}`)];
}

function weekTitle(monday, thisMonday) {
  if (monday === thisMonday) return 'Esta semana';
  if (monday === shiftDay(thisMonday, -7)) return 'La semana pasada';
  if (monday === shiftDay(thisMonday, 7)) return 'La semana que viene';
  return `${shortDate(monday)} – ${shortDate(shiftDay(monday, 6))}`;
}

function compareLabel(now, before) {
  const diff = now - before;
  if (before === 0 && now === 0) return 'Hechas';
  if (diff === 0) return 'Hechas · igual que la semana anterior';
  return `Hechas · ${diff > 0 ? '+' : '−'}${Math.abs(diff)} que la semana anterior`;
}

// Barras verticales con su valor encima. Solo CSS, sin librerías.
function barChart(entries, { label, highlight }) {
  const max = Math.max(1, ...entries.map((entry) => entry.value));
  return h('div', { class: 'bars', role: 'img', 'aria-label': label },
    entries.map((entry) => h('div', { class: `bar${entry.key === highlight ? ' is-current' : ''}` },
      h('span', { class: 'bar-value' }, entry.value || ''),
      h('span', { class: 'bar-track' },
        h('span', { class: 'bar-fill', style: { '--h': `${(entry.value / max) * 100}%` } })),
      h('span', { class: 'bar-label' }, entry.label))));
}

screens.week = function renderWeek() {
  const today = dayKey();
  const thisMonday = dayKey(weekStart(parseDay(today)));
  const lastAllowed = shiftDay(thisMonday, MAX_WEEKS_AHEAD * 7);
  if (!shownMonday || shownMonday > lastAllowed) shownMonday = thisMonday;

  const { tasks } = store.data;
  const content = h('div', {});
  const title = h('h2', { class: 'calendar-title week-nav-title' });
  const prev = h('button', { class: 'icon-button', type: 'button', 'aria-label': 'Semana anterior', onclick: () => change(-7) }, icon('back'));
  const next = h('button', { class: 'icon-button', type: 'button', 'aria-label': 'Semana siguiente', onclick: () => change(7) }, icon('next'));

  function change(days) {
    shownMonday = shiftDay(shownMonday, days);
    content.closest('.screen')?.classList.remove('enter-fade');
    render();
  }

  function render() {
    const stats = weekStats(tasks, shownMonday, today);
    const before = weekStats(tasks, shiftDay(shownMonday, -7), today);
    const streak = dayStreak(tasks, today);
    const history = weeklyHistory(tasks, today);
    const allTime = allTimeStats(tasks, today);
    const daysWithTasks = stats.days.filter((day) => day.key <= today && day.planned > 0).length;

    title.textContent = weekTitle(shownMonday, thisMonday);
    next.disabled = shownMonday >= lastAllowed;

    const listRows = stats.byList
      .map((entry) => ({ ...entry, list: store.list(entry.listId) }))
      .sort((a, b) => b.done - a.done || b.planned - a.planned)
      .map(({ list, done, planned, plannedDone }) => {
        const percent = planned ? Math.round((plannedDone / planned) * 100) : 100;
        return h('li', { class: 'overview-row', style: { '--accent': list.color } },
          h('span', { class: 'overview-top' },
            h('span', { class: 'task-emoji', 'aria-hidden': 'true' }, list.emoji),
            h('span', { class: 'task-text' },
              h('span', { class: 'task-name' }, list.name),
              h('span', { class: 'task-caption' },
                planned ? `${plannedDone} de ${planned} planificadas` : 'Adelantadas de otras semanas')),
            h('span', { class: 'overview-percent' }, done)),
          h('span', { class: 'meter', 'aria-hidden': 'true' }, h('span', { style: { '--value': `${percent}%` } })));
      });

    content.replaceChildren(
      h('div', { class: 'tiles' },
        statTile(amountValue(tasksLabel(stats.done)), compareLabel(stats.done, before.done), true),
        statTile(stats.completion === null ? '—' : `${stats.completion}%`, 'Completado'),
        statTile(stats.pending, stats.pending === 1 ? 'Pendiente' : 'Pendientes'),
        statTile(daysWithTasks ? `${stats.perfectDays} de ${daysWithTasks}` : '—', 'Días al día'),
        statTile(stats.bestDay ? `${CHART_LETTERS[(parseDay(stats.bestDay.key).getDay() + 6) % 7]} · ${stats.bestDay.done}` : '—', 'Mejor día')),

      h('h2', { class: 'section-title' }, 'Hechas por día'),
      h('div', { class: 'chart-card' }, barChart(stats.days.map((day, index) => ({
        key: day.key, value: day.done, label: CHART_LETTERS[index],
      })), { label: 'Tareas hechas cada día de la semana', highlight: today })),

      h('h2', { class: 'section-title' }, 'Por lista'),
      listRows.length
        ? h('ul', { class: 'overview-list' }, listRows)
        : h('p', { class: 'settings-note' }, 'Esta semana no hay tareas.'),

      h('h2', { class: 'section-title' }, 'Últimas 8 semanas'),
      h('div', { class: 'chart-card' }, barChart(history.map((entry) => ({
        key: entry.monday, value: entry.done, label: shortDate(entry.monday).split(' ')[0],
      })), { label: 'Tareas hechas cada semana', highlight: shownMonday })),
      h('p', { class: 'settings-note' }, 'Cada barra es una semana; debajo, el día en que empieza.'),

      h('h2', { class: 'section-title' }, 'Siempre'),
      h('div', { class: 'tiles' },
        statTile(streak.current ? ['🔥 ', ...amountValue(daysLabel(streak.current))] : 'Sin racha', 'Racha actual'),
        statTile(amountValue(daysLabel(streak.best)), 'Mejor racha'),
        statTile(allTime.perWeek.toLocaleString('es-ES'), 'Media por semana'),
        statTile(allTime.total, 'Total hechas')),
      h('p', { class: 'settings-note' }, 'Un día al día es uno con tareas en el que hiciste todas. Los días sin tareas no rompen la racha.'),
    );
  }

  render();

  return h('main', { class: 'screen' },
    h('h1', { class: 'title page-title' }, 'Semana'),
    h('div', { class: 'calendar-head week-nav' }, prev, title, next),
    content);
};
