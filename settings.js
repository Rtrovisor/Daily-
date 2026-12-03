async function exportData() {
  const name = `daily-${dayKey()}.json`;
  const file = new File([store.exportText()], name, { type: 'application/json' });

  // En el iPhone instalado, compartir es lo que funciona para guardar en Archivos.
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (error) {
      if (error.name === 'AbortError') return;
    }
  }

  const url = URL.createObjectURL(file);
  const link = h('a', { href: url, download: name });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function importData(file) {
  if (!confirm('Esto sustituirá todos los datos actuales por los de la copia. ¿Continuar?')) return;
  try {
    store.importText(await file.text());
  } catch (error) {
    alert(error instanceof SyntaxError ? 'El archivo no se puede leer.' : error.message);
    return;
  }
  startApp();
}

screens.settings = function renderSettings() {
  const nameInput = h('input', {
    class: 'row-input',
    value: store.data.profile.name,
    'aria-label': 'Tu nombre',
    maxlength: 40,
    autocomplete: 'given-name',
    autocapitalize: 'words',
    enterkeyhint: 'done',
    onchange() {
      const name = nameInput.value.trim();
      if (name) store.setName(name);
      nameInput.value = store.data.profile.name;
    },
  });

  const manageList = h('ul', { class: 'group' });

  function moveButton(list, direction, iconName, label, disabled) {
    return h('button', {
      class: 'icon-button',
      type: 'button',
      'aria-label': `${label} ${list.name}`,
      disabled,
      onclick() {
        store.moveList(list.id, direction);
        renderManageList();
      },
    }, icon(iconName));
  }

  function renderManageList() {
    const { lists } = store.data;
    manageList.replaceChildren(
      ...lists.map((list, index) => h('li', { class: 'manage-row' },
        h('button', { class: 'row', type: 'button', onclick: () => pushScreen('list', { id: list.id }) },
          h('span', { 'aria-hidden': 'true' }, list.emoji),
          h('span', { class: 'manage-name' }, list.name)),
        moveButton(list, -1, 'up', 'Subir', index === 0),
        moveButton(list, 1, 'down', 'Bajar', index === lists.length - 1))),
      h('li', {}, h('button', { class: 'row', type: 'button', onclick: () => pushScreen('list') }, 'Nueva lista')),
    );
  }
  renderManageList();

  const fileInput = h('input', {
    type: 'file',
    accept: '.json,application/json',
    hidden: true,
    onchange() {
      const [file] = fileInput.files;
      fileInput.value = '';
      if (file) importData(file);
    },
  });

  // Las hechas antiguas solo sirven para las métricas; se pueden quitar.
  const cutoff = shiftDay(dayKey(), -90);
  const oldDone = store.data.tasks.filter((task) => task.doneOn && task.doneOn < cutoff);

  return h('main', { class: 'screen' },
    h('h1', { class: 'title page-title' }, 'Ajustes'),
    h('div', { class: 'group' },
      h('div', { class: 'row' }, h('span', {}, 'Nombre'), nameInput)),
    h('h2', { class: 'section-title' }, 'Listas'),
    manageList,
    h('p', { class: 'settings-note' }, 'En «Añadir tarea…», toca el emoji para cambiar de lista.'),
    h('h2', { class: 'section-title' }, 'Copia de seguridad'),
    h('div', { class: 'group' },
      h('button', { class: 'row', type: 'button', onclick: exportData }, 'Exportar datos'),
      h('button', { class: 'row', type: 'button', onclick: () => fileInput.click() }, 'Importar datos')),
    fileInput,
    h('p', { class: 'settings-note' }, 'Tus datos solo están en este dispositivo. Exporta una copia de vez en cuando.'),
    oldDone.length > 0 && [
      h('h2', { class: 'section-title' }, 'Limpieza'),
      h('div', { class: 'group' },
        h('button', {
          class: 'row button-danger',
          type: 'button',
          onclick() {
            if (!confirm(`¿Borrar ${tasksLabel(oldDone.length)} hechas hace más de 3 meses? Dejarán de contar en las métricas.`)) return;
            oldDone.forEach((task) => store.deleteTask(task.id));
            showRootScreen('settings');
          },
        }, `Borrar hechas de hace más de 3 meses (${oldDone.length})`)),
    ],
    h('h2', { class: 'section-title' }, 'Intro'),
    h('div', { class: 'group' },
      h('button', {
        class: 'row',
        type: 'button',
        onclick() {
          store.restartOnboarding();
          showOnboarding();
        },
      }, 'Repetir intro')));
};
