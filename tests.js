// Comprobación de la lógica. Ejecutar con: TZ=Europe/Madrid node tests.js
const assert = require('node:assert');
const fs = require('node:fs');
const vm = require('node:vm');

const memory = new Map();
globalThis.localStorage = {
  getItem: (key) => (memory.has(key) ? memory.get(key) : null),
  setItem: (key, value) => memory.set(key, value),
};
globalThis.alert = () => {};

for (const file of ['store.js', 'stats.js']) {
  vm.runInThisContext(fs.readFileSync(`${__dirname}/${file}`, 'utf8'));
}

const task = (day, doneOn = null, listId = null) => ({ day, doneOn, listId });

// Fechas: el cambio de hora de Madrid (29 de marzo) no descuadra nada
assert.strictEqual(shiftDay('2026-03-28', 1), '2026-03-29');
assert.strictEqual(shiftDay('2026-03-29', 1), '2026-03-30');
assert.strictEqual(shiftDay('2025-12-31', 1), '2026-01-01');
assert.strictEqual(dayKey(weekStart(parseDay('2026-03-08'))), '2026-03-02', 'el domingo es de la semana del lunes anterior');
assert.strictEqual(dayKey(weekStart(parseDay('2026-03-02'))), '2026-03-02');

// Semana del 2 al 8 de marzo de 2026
const week = [
  task('2026-03-02', '2026-03-02', 'a'),
  task('2026-03-02', '2026-03-03', 'a'), // hecha un día tarde
  task('2026-03-03', null, 'b'),
  task('2026-03-04', '2026-03-04', 'b'),
  task('2026-03-01', '2026-03-04', 'a'), // de la semana anterior, hecha en esta
  task('2026-03-10', null, 'a'), // de la semana siguiente
];
const stats = weekStats(week, '2026-03-02', '2026-03-05');
assert.strictEqual(stats.done, 4, 'cuenta las hechas esta semana, sean de cuando sean');
assert.strictEqual(stats.planned, 4);
assert.strictEqual(stats.pending, 1);
assert.strictEqual(stats.completion, 75);
assert.deepStrictEqual(stats.days.map((day) => day.done), [1, 1, 2, 0, 0, 0, 0]);
assert.strictEqual(stats.perfectDays, 2, 'lunes y miércoles; el martes quedó una sin hacer');
assert.strictEqual(stats.bestDay.key, '2026-03-04');
const listA = stats.byList.find((entry) => entry.listId === 'a');
assert.deepStrictEqual([listA.done, listA.planned, listA.plannedDone], [3, 2, 2]);
assert.strictEqual(weekStats([], '2026-03-02', '2026-03-05').completion, null, 'sin tareas no hay porcentaje');
assert.strictEqual(weekStats([], '2026-03-02', '2026-03-05').bestDay, null);

// Racha de días al día
assert.deepStrictEqual(dayStreak([task('2026-03-02', '2026-03-02'), task('2026-03-04', '2026-03-04')], '2026-03-05'),
  { current: 2, best: 2 }, 'los días sin tareas no la rompen');
assert.strictEqual(dayStreak([task('2026-03-04', '2026-03-04'), task('2026-03-05')], '2026-03-05').current, 1,
  'hoy sin terminar aún no la rompe');
assert.strictEqual(dayStreak([task('2026-03-04', '2026-03-04'), task('2026-03-05')], '2026-03-06').current, 0,
  'un día pasado sin terminar sí la rompe');
assert.strictEqual(dayStreak([task('2026-03-04', '2026-03-04'), task('2026-03-09')], '2026-03-05').current, 1,
  'las tareas futuras no cuentan');
assert.deepStrictEqual(dayStreak([
  task('2026-03-01', '2026-03-01'), task('2026-03-02', '2026-03-02'), task('2026-03-03', '2026-03-03'),
  task('2026-03-04'), task('2026-03-05', '2026-03-05'),
], '2026-03-05'), { current: 1, best: 3 });

// Historial por semanas
const history = weeklyHistory(week, '2026-03-05', 3);
assert.deepStrictEqual(history.map((entry) => entry.monday), ['2026-02-16', '2026-02-23', '2026-03-02']);
assert.deepStrictEqual(history.map((entry) => entry.done), [0, 0, 4]);

// Totales
assert.deepStrictEqual(allTimeStats(week, '2026-03-05'), { total: 4, perWeek: 4 });
assert.deepStrictEqual(allTimeStats([task('2026-02-23', '2026-02-23'), ...week], '2026-03-05'), { total: 5, perWeek: 2.5 });
assert.deepStrictEqual(allTimeStats([], '2026-03-05'), { total: 0, perWeek: 0 });

// Almacén
const list = store.addList({ name: 'Compra', emoji: '🛒', color: '#30d158' });
const shop = store.addTask({ title: 'Hacer la compra', listId: list.id, day: dayKey(), items: ['Leche', 'Huevos'] });
assert.strictEqual(shop.items.length, 2);
store.toggleItem(shop.id, shop.items[0].id);
assert.strictEqual(store.task(shop.id).items[0].done, true);
assert.strictEqual(store.toggleTask(shop.id), true);
assert.strictEqual(store.task(shop.id).doneOn, dayKey());
store.toggleTask(shop.id);
assert.strictEqual(store.task(shop.id).doneOn, null);
store.toggleTask(shop.id, shiftDay(dayKey(), 3));
assert.strictEqual(store.task(shop.id).doneOn, dayKey(), 'hacerla antes de tiempo cuenta hoy');
store.toggleTask(shop.id);
store.toggleTask(shop.id, shiftDay(dayKey(), -2));
assert.strictEqual(store.task(shop.id).doneOn, shiftDay(dayKey(), -2), 'marcarla en un día pasado cuenta ese día');

const old = store.addTask({ title: 'Deberes', day: shiftDay(dayKey(), -3) });
assert.deepStrictEqual(store.overdue().map((entry) => entry.id), [old.id]);
store.moveOverdueTo(dayKey());
assert.strictEqual(store.overdue().length, 0);
assert.strictEqual(store.task(old.id).day, dayKey());

store.deleteList(list.id);
assert.strictEqual(store.task(shop.id).listId, null, 'al borrar una lista sus tareas pasan a Sin lista');
assert.strictEqual(store.list(null).name, 'Sin lista');

// Copias de seguridad
const backup = store.exportText();
store.importText(backup);
assert.strictEqual(store.exportText(), backup, 'exportar e importar deja todo igual');
assert.throws(() => store.importText('{"profile":{"name":""},"lists":[],"tasks":[{"id":"x"}]}'));
assert.throws(() => store.importText('{"profile":{"name":""},"lists":[],"tasks":[{"id":"x","title":"a","listId":"no","day":"2026-03-01","createdAt":"2026-03-01","doneOn":null}]}'),
  'una tarea de una lista que no existe');
assert.throws(() => store.importText('{"habits":[]}'));
assert.strictEqual(store.exportText(), backup, 'un archivo malo no toca nada');

console.log('Todo correcto');
