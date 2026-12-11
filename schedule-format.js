const volsuScheduleFormat = (() => {
  const weekOrder = ['all', 'numerator', 'denominator', null];
  const lessonTypes = ['lecture', 'practice', 'lab', null];
  const textFields = ['subject', 'teacher', 'room'];
  const dayMs = 86_400_000;

  function isObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  }

  function parseDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000-')) return null;
    const date = new Date(`${value}T00:00:00Z`);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : null;
  }

  function readWeekCycle(cycle) {
    if (!isObject(cycle) || parseDate(cycle.reference_date)?.getUTCDay() !== 1) {
      throw new Error('В week_cycle.reference_date укажите дату понедельника в формате YYYY-MM-DD.');
    }
    if (cycle.reference_type !== 'numerator' && cycle.reference_type !== 'denominator') {
      throw new Error('В week_cycle.reference_type укажите numerator или denominator.');
    }
    return { reference_date: cycle.reference_date, reference_type: cycle.reference_type };
  }

  function readLesson(lesson, index) {
    function invalid(field) {
      throw new Error(`Занятие № ${index + 1}: ${field}.`);
    }

    if (!isObject(lesson)) invalid('ожидается объект');
    const { day, time, type, week_type } = lesson;
    if (day !== null && (!Number.isInteger(day) || day < 1 || day > 7)) {
      invalid('day должен быть числом от 1 до 7 или null');
    }
    if (time !== null && (typeof time !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time))) {
      invalid('time должен быть временем в формате HH:MM или null');
    }
    if (!lessonTypes.includes(type)) invalid('type должен быть lecture, practice, lab или null');
    if (!weekOrder.includes(week_type)) invalid('week_type должен быть all, numerator, denominator или null');

    const text = {};
    for (const field of textFields) {
      const value = lesson[field];
      if (value !== null && (typeof value !== 'string' || !value.trim() || value.trim() === '?')) {
        invalid(`${field} должен быть непустой строкой или null`);
      }
      text[field] = value === null ? null : value.trim();
    }
    const { subject, teacher, room } = text;
    return { day, time, subject: subject?.replace(/\s+/g, ' ') ?? null, type, teacher, room, week_type };
  }

  function normalizeLessons(lessons) {
    const knownLessons = new Map();
    const result = [];
    for (const lesson of lessons) {
      if (Object.values(lesson).includes(null)) {
        result.push(lesson);
        continue;
      }
      const { week_type, ...details } = lesson;
      const key = JSON.stringify(details);
      if (!knownLessons.has(key)) knownLessons.set(key, { details, weeks: new Set() });
      knownLessons.get(key).weeks.add(week_type);
    }

    for (const { details, weeks } of knownLessons.values()) {
      const week_type = weeks.size > 1 ? 'all' : weeks.values().next().value;
      result.push({ ...details, week_type });
    }

    return result.sort((a, b) =>
      (a.day ?? 8) - (b.day ?? 8) ||
      (a.time ?? '24:00').localeCompare(b.time ?? '24:00') ||
      weekOrder.indexOf(a.week_type) - weekOrder.indexOf(b.week_type)
    );
  }

  function validate(data) {
    if (!isObject(data) || data.version !== 1 || !Array.isArray(data.schedule)) {
      throw new Error('В JSON должны быть version со значением 1 и массив schedule.');
    }
    const result = { version: 1, schedule: normalizeLessons(data.schedule.map(readLesson)) };
    if (Object.hasOwn(data, 'week_cycle')) result.week_cycle = readWeekCycle(data.week_cycle);
    return result;
  }

  function parse(text) {
    let data;
    try {
      data = JSON.parse(text.replace(/^\uFEFF/, ''));
    } catch {
      throw new Error('Не удалось прочитать JSON. Проверьте синтаксис файла.');
    }
    return validate(data);
  }

  function weekOnDate(cycle, value) {
    const date = parseDate(value);
    if (!date) return null;
    const weeks = Math.floor((date - parseDate(cycle.reference_date)) / (7 * dayMs));
    if (weeks % 2 === 0) return cycle.reference_type;
    return cycle.reference_type === 'numerator' ? 'denominator' : 'numerator';
  }

  return { parse, validate, weekOnDate };
})();
