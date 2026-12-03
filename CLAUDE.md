# Daily! (tareas puntuales del día a día, PWA para iPhone)

App hermana de Streak! (rtrovisor/streak): mismo estilo, misma intro y la misma
base de código (ui.js, style.css, onboarding.css son casi iguales). Streak! es
para hábitos que se repiten; Daily! es para cosas puntuales con fecha que no se
repiten: deberes, hacer la compra, recados, citas...

## Objetivo
Lista de tareas personal, minimalista, para uso propio en iPhone, con métricas
de cuántas cosas haces por semana. Sin cuentas, sin servidor, sin pagos.

## Reglas técnicas
- HTML + CSS + JavaScript puro. Sin frameworks ni dependencias externas.
- Datos en localStorage (clave "daily-v1"), solo en el dispositivo.
- PWA: manifest.json, iconos y service worker (primero la red, copia sin cobertura).
- Mobile first, pensado para iPhone (safe areas, sin zoom, toques de 44px mínimo).
- Tests de la lógica: `TZ=Europe/Madrid node tests.js`.

## Diseño (igual que Streak!)
- Tema oscuro siempre, estilo iOS, tipografía del sistema, bordes muy redondeados.
- Animaciones con muelle cubic-bezier(0.32, 0.72, 0, 1), fade + slide entre
  pantallas, scale al pulsar. Respetar prefers-reduced-motion. Sin hápticos.
- Intro: logo (círculo blanco con una lista de checks) que se aparta y sale "Daily!".
- Onboarding como Streak!: Hola en idiomas, nombre, elegir listas, "Todo listo".

## Funcionalidades
- Tareas: título, lista, día, artículos o pasos (para la compra), nota.
  Crear, editar (se guarda sola), marcar, pasar al día siguiente, eliminar.
- Listas (categorías) con emoji y color: crear, editar, ordenar, eliminar
  (sus tareas pasan a "Sin lista").
- Hoy: saludo por la hora, tira de días deslizable (3 atrás, 13 adelante) con
  punto en los días con pendientes, progreso del día, añadir rápido (el emoji
  cambia de lista) y "Atrasadas" con "Pasar a hoy".
- Semana: hechas (y comparación con la anterior), % completado, pendientes,
  días al día, mejor día, gráfico por día, por lista, últimas 8 semanas,
  racha, media por semana y total.
- Ajustes: nombre, listas, exportar/importar JSON, borrar hechas de hace más
  de 3 meses, repetir intro.
- Deslizar a izquierda o derecha cambia de pestaña (no sobre la tira de días).

## Decisiones tomadas
- Nada se repite: cada tarea es de un día.
- "Hechas" en una semana cuenta el día en que se completó (doneOn), no para
  cuándo estaba apuntada. Marcar en un día pasado de la tira cuenta ese día
  (por si se olvidó); marcar algo futuro o atrasado cuenta hoy.
- Día al día: un día con tareas en el que se hicieron todas. La racha cuenta
  días al día seguidos; los días sin tareas ni suman ni la rompen y hoy no la
  rompe hasta que acaba. Pasar atrasadas a hoy las quita de su día original.
- Las métricas se CALCULAN a partir de las fechas, no se guardan.

## Modelo de datos
- profile: { name, onboardingDone }
- lists: { id, name, emoji, color }
- tasks: { id, title, listId (o null), day, doneOn (o null), items: [{ id, text,
  done }], note, createdAt }. Fechas "YYYY-MM-DD" en hora local, nunca UTC.

## Cómo trabajar conmigo
- Soy Marcos. Quiero la app terminada, no aprender.
- Háblame en español, natural y directo. Si algo que propongo es mala idea,
  dímelo claramente.
- Avísame solo cuando haya algo que tenga que hacer yo.
- Si cambias un archivo, entrégalo completo, no fragmentos.
