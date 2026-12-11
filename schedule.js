(() => {
  const grid = document.querySelector('main .max-w-7xl.py-8 > .grid:has(> a > .block-p-6)');
  if (!grid || document.querySelector('volsu-schedule-panel')) return;

  const header = document.querySelector('header');
  const storageKey = 'volsuScheduleJson';
  const weekdays = ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'];
  const weekLabels = { numerator: 'Числитель', denominator: 'Знаменатель' };
  const typeLabels = { lecture: 'Лекция', practice: 'Практика', lab: 'Лабораторная' };
  let schedule = null;
  let currentWeek = null;
  let showFullSchedule = false;
  const host = document.createElement('volsu-schedule-panel');
  const shadow = host.attachShadow({ mode: 'closed' });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(`
    :host {
      display: block;
      margin-block-start: 20px;
      color: var(--volsu-text, #1d2733);
      font: 400 14px/1.45 Roboto, system-ui, sans-serif;
    }

    :host-context(body.dark) {
      color: var(--volsu-text, #f2f2f2);
      --schedule-accent: var(--volsu-accent, #90caf9);
      --schedule-muted: var(--volsu-muted, #bdbdbd);
      --schedule-surface: #1b2531;
      --schedule-header: #243244;
      --schedule-border: #39495c;
      --schedule-selection: #253d56;
      --schedule-week-alt: #e2c5ff;
      --schedule-week-alt-background: #3a2b50;
      --schedule-error: #ffb4a9;
    }

    h2 {
      margin: 0;
      text-align: center;
    }

    button {
      border: 0;
      border-radius: 6px;
      background: transparent;
      color: var(--schedule-accent, #1565c0);
      font: inherit;
      cursor: pointer;
    }

    .upload {
      display: inline-grid;
      justify-items: center;
      gap: 6px;
      padding-inline: 8px;
    }

    .week {
      font: 600 clamp(42px, 8vw, 72px)/1.04 "Volsu Caveat", "Segoe Print", cursive;
    }

    .date {
      color: var(--schedule-muted, #526276);
      font: 600 15px/1.35 Roboto, system-ui, sans-serif;
      font-variant-numeric: tabular-nums;
      letter-spacing: .12em;
    }

    .upload:hover:enabled .week {
      text-decoration: underline;
      text-underline-offset: 3px;
    }

    button:focus-visible {
      outline: 2px solid currentColor;
      outline-offset: 3px;
    }

    button:disabled {
      opacity: .65;
      cursor: default;
    }

    .status, .empty {
      margin: 8px 0 0;
      text-align: center;
    }

    .status {
      color: var(--schedule-error, #a12621);
    }

    .status:empty {
      margin: 0;
    }

    .schedule {
      margin: 18px 0 24px;
    }

    .view-controls {
      display: grid;
      justify-items: center;
      margin-block-end: 14px;
    }

    .view-toggle {
      padding: 7px 16px;
      border: 1px solid var(--schedule-border, #d6e0ec);
      border-radius: 999px;
      font-weight: 600;
    }

    .view-toggle:hover,
    .view-toggle[aria-pressed="true"] {
      background: var(--schedule-selection, #e8f1fb);
    }

    .view-toggle[aria-pressed="true"] {
      border-color: currentColor;
    }

    .table-frame {
      overflow-x: auto;
      border: 1px solid var(--schedule-border, #d6e0ec);
      border-radius: 12px;
      background: var(--schedule-surface, #fff);
    }

    .table-frame:focus-visible {
      outline: 2px solid var(--schedule-accent, #1565c0);
      outline-offset: 3px;
    }

    table {
      inline-size: 100%;
      min-inline-size: calc(4.5rem + var(--schedule-days, 1) * 11rem);
      table-layout: fixed;
      border-collapse: separate;
      border-spacing: 0;
    }

    th, td {
      padding: 10px 12px;
      text-align: start;
      vertical-align: top;
      overflow-wrap: anywhere;
    }

    thead th {
      background: var(--schedule-header, #edf3fa);
      font-weight: 600;
    }

    tr > :not(:first-child) {
      border-inline-start: 1px solid var(--schedule-border, #d6e0ec);
    }

    tbody tr > * {
      border-block-start: 1px solid var(--schedule-border, #d6e0ec);
    }

    .time-column, .lesson-time {
      position: sticky;
      inset-inline-start: 0;
      z-index: 1;
    }

    .time-column {
      box-sizing: border-box;
      inline-size: 4.5rem;
    }

    .lesson-time {
      background: var(--schedule-surface, #fff);
      color: var(--schedule-accent, #1565c0);
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }

    .lesson + .lesson {
      margin-block-start: 8px;
      padding-block-start: 8px;
      border-block-start: 1px solid var(--schedule-border, #d6e0ec);
    }

    .subject {
      font-weight: 600;
    }

    .lesson-details, .lesson-info {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: 4px 8px;
      margin-top: 4px;
      color: var(--schedule-muted, #526276);
      font-size: 12px;
    }

    .lesson-info {
      align-items: center;
    }

    .lesson-room, .week-tag {
      display: inline-block;
      padding: 1px 5px;
      border-radius: 4px;
      background: var(--schedule-header, #edf3fa);
      font-weight: 600;
    }

    .week-tag[data-week="numerator"] {
      color: var(--schedule-accent, #1565c0);
      background: var(--schedule-selection, #e8f1fb);
    }

    .week-tag[data-week="denominator"] {
      color: var(--schedule-week-alt, #684a8a);
      background: var(--schedule-week-alt-background, #f2eafb);
    }

    @media (max-width: 600px) {
      th, td {
        padding: 8px 10px;
      }
    }

    [hidden] {
      display: none !important;
    }
  `);
  shadow.adoptedStyleSheets = [sheet];

  const section = document.createElement('section');
  section.setAttribute('aria-labelledby', 'schedule-title');
  const title = document.createElement('h2');
  title.id = 'schedule-title';
  const week = document.createElement('span');
  week.className = 'week';
  const date = document.createElement('time');
  date.className = 'date';
  date.hidden = true;
  const upload = document.createElement('button');
  upload.className = 'upload';
  upload.type = 'button';
  upload.disabled = true;
  upload.title = 'Загрузить JSON расписания';
  upload.append(week, date);
  title.append(upload);

  const fileInput = document.createElement('input');
  fileInput.type = 'file';
  fileInput.accept = '.json,application/json';
  fileInput.hidden = true;
  const status = document.createElement('p');
  status.className = 'status';
  status.setAttribute('role', 'status');
  const timetable = document.createElement('div');
  timetable.className = 'schedule';
  timetable.hidden = true;
  const controls = document.createElement('div');
  controls.className = 'view-controls';
  const toggle = document.createElement('button');
  toggle.className = 'view-toggle';
  toggle.type = 'button';
  toggle.textContent = 'Полное расписание';
  toggle.setAttribute('aria-controls', 'schedule-table');
  toggle.addEventListener('click', () => {
    showFullSchedule = !showFullSchedule;
    renderSchedule();
  });
  controls.append(toggle);
  const empty = document.createElement('p');
  empty.className = 'empty';
  empty.setAttribute('role', 'status');
  const tableFrame = document.createElement('div');
  tableFrame.className = 'table-frame';
  tableFrame.tabIndex = 0;
  tableFrame.setAttribute('role', 'region');
  tableFrame.setAttribute('aria-label', 'Таблица расписания');
  const table = document.createElement('table');
  table.id = 'schedule-table';
  const columnHeaders = table.createTHead().insertRow();
  const timeHeader = document.createElement('th');
  timeHeader.scope = 'col';
  timeHeader.className = 'time-column';
  timeHeader.textContent = 'Время';
  const slots = table.createTBody();
  tableFrame.append(table);
  timetable.append(controls, empty, tableFrame);
  section.append(title, fileInput, status, timetable);
  shadow.append(section);
  grid.after(host);

  function localDate() {
    const today = new Date();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${today.getFullYear()}-${month}-${day}`;
  }

  function syncWeek() {
    const source = header?.querySelector('#week-number');
    const label = source?.querySelector('.block-mob')?.textContent.trim().toLowerCase();
    const parts = source?.textContent.match(/\b(\d{1,2})\.(\d{1,2})\.(\d{4})\b/);
    let isoDate = null;
    if (parts) {
      const [, day, month, year] = parts;
      isoDate = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
    }
    const portalWeek = Object.keys(weekLabels).find(value => weekLabels[value].toLowerCase() === label);
    const cycle = schedule?.week_cycle;
    currentWeek = cycle
      ? volsuScheduleFormat.weekOnDate(cycle, isoDate || localDate())
      : portalWeek ?? null;

    const displayDate = isoDate || (cycle ? localDate() : null);
    week.textContent = weekLabels[currentWeek] ?? 'Расписание';
    date.hidden = !displayDate || !currentWeek;
    if (!date.hidden) {
      const [, month, day] = displayDate.split('-');
      date.textContent = `${day}.${month}`;
      date.dateTime = displayDate;
    }
    const uploadLabel = date.hidden ? week.textContent : `${week.textContent}, ${date.textContent}`;
    upload.setAttribute('aria-label', `${uploadLabel}. Загрузить JSON расписания`);
    if (date.hidden) source?.style.removeProperty('display');
    else source?.style.setProperty('display', 'none', 'important');
  }

  function renderLesson(cell, lesson, complete) {
    const item = document.createElement('div');
    item.className = 'lesson';
    const subject = document.createElement('div');
    subject.className = 'subject';
    subject.textContent = lesson.subject ?? 'Дисциплина не указана';
    item.append(subject);

    const details = document.createElement('div');
    details.className = 'lesson-details';
    if (lesson.type) {
      const type = document.createElement('span');
      type.textContent = typeLabels[lesson.type];
      details.append(type);
    }
    if (lesson.week_type === null) {
      const unknownWeek = document.createElement('span');
      unknownWeek.textContent = 'Тип недели не указан';
      details.append(unknownWeek);
    } else if (complete && lesson.week_type !== 'all') {
      const weekTag = document.createElement('span');
      weekTag.className = 'week-tag';
      weekTag.dataset.week = lesson.week_type;
      weekTag.textContent = weekLabels[lesson.week_type];
      details.append(weekTag);
    }
    if (details.childElementCount) item.append(details);

    const info = document.createElement('div');
    info.className = 'lesson-info';
    if (lesson.teacher) {
      const teacher = document.createElement('span');
      teacher.textContent = lesson.teacher;
      info.append(teacher);
    }
    if (lesson.room) {
      const room = document.createElement('span');
      room.className = 'lesson-room';
      room.textContent = lesson.room;
      info.append(room);
    }
    if (info.childElementCount) item.append(info);
    cell.append(item);
  }

  function timeHeading(value) {
    const heading = document.createElement('th');
    heading.scope = 'row';
    heading.className = 'lesson-time';
    if (value === null) {
      heading.textContent = 'Время не указано';
    } else {
      const time = document.createElement('time');
      time.dateTime = value;
      time.textContent = value;
      heading.append(time);
    }
    return heading;
  }

  function renderSchedule() {
    if (!schedule) return;
    timetable.hidden = false;
    const complete = showFullSchedule || currentWeek === null;
    controls.hidden = !schedule.schedule.length || currentWeek === null;
    toggle.setAttribute('aria-pressed', String(complete));
    const lessons = schedule.schedule.filter(({ week_type }) =>
      complete || week_type === 'all' || week_type === null || week_type === currentWeek
    );
    empty.hidden = lessons.length > 0;
    empty.textContent = complete ? 'В расписании нет занятий.' : 'На этой неделе занятий нет.';
    tableFrame.hidden = !lessons.length;

    const days = [...new Set(lessons.map(lesson => lesson.day))];
    columnHeaders.replaceChildren(timeHeader);
    table.style.setProperty('--schedule-days', days.length);
    for (const day of days) {
      const heading = document.createElement('th');
      heading.scope = 'col';
      heading.textContent = day === null ? 'День не указан' : weekdays[day - 1];
      columnHeaders.append(heading);
    }

    const byTime = Map.groupBy(lessons, lesson => lesson.time);
    const sortedTimes = [...byTime.keys()].sort((a, b) => (a ?? '24:00').localeCompare(b ?? '24:00'));
    slots.replaceChildren();
    for (const time of sortedTimes) {
      const row = slots.insertRow();
      row.append(timeHeading(time));
      const byDay = Map.groupBy(byTime.get(time), lesson => lesson.day);
      for (const day of days) {
        const cell = row.insertCell();
        for (const lesson of byDay.get(day) ?? []) renderLesson(cell, lesson, complete);
      }
    }
  }

  function showSchedule(data) {
    schedule = data;
    syncWeek();
    renderSchedule();
  }

  function showStatus(message) {
    status.textContent = message;
  }

  upload.addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files[0];
    fileInput.value = '';
    if (!file || upload.disabled) return;

    upload.disabled = true;
    showStatus('');
    try {
      let text;
      try {
        text = await file.text();
      } catch {
        showStatus('Не удалось открыть файл расписания.');
        return;
      }
      let data;
      try {
        data = volsuScheduleFormat.parse(text);
      } catch (error) {
        showStatus(error.message);
        return;
      }
      try {
        await chrome.storage.local.set({ [storageKey]: data });
      } catch {
        showStatus('Не удалось сохранить расписание в Chrome.');
        return;
      }
      showSchedule(data);
    } finally {
      upload.disabled = false;
    }
  });

  chrome.storage.local.get(storageKey)
    .then(({ [storageKey]: data }) => {
      if (data !== undefined) showSchedule(volsuScheduleFormat.validate(data));
    })
    .catch(() => showStatus('Не удалось прочитать сохранённое расписание. Загрузите JSON ещё раз.'))
    .finally(() => { upload.disabled = false; });

  if (header) {
    const observer = new MutationObserver(() => {
      const previousWeek = currentWeek;
      syncWeek();
      if (currentWeek !== previousWeek) renderSchedule();
    });
    observer.observe(header, { childList: true, characterData: true, subtree: true });
  }
  syncWeek();

  fetch(chrome.runtime.getURL('caveat-cyrillic-600.woff2'))
    .then(response => response.arrayBuffer())
    .then(bytes => new FontFace('Volsu Caveat', bytes, { weight: '600' }).load())
    .then(font => document.fonts.add(font))
    .catch(() => {});
})();
