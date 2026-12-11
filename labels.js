(() => {
  const grid = document.querySelector('main .max-w-7xl.py-8 > .grid:has(> a > .block-p-6)');
  if (!grid) return;

  const labels = {
    '/dashboard/moodle': 'СДО (дистант)',
    '/dashboard/schedule/': 'Расписание ИМИТ',
    '/dashboard/dean/': 'Написать в деканат',
    '/support': 'Поддержка'
  };

  for (const [href, label] of Object.entries(labels)) {
    const title = grid.querySelector(`a[href="${href}"] h3`);
    if (title) title.textContent = label;
  }
})();
