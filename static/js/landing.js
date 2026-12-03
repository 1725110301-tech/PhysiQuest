(() => {
  const body = document.querySelector('[data-ranking-rows]');
  if (!body) return;

  const rows = Array.from(body.querySelectorAll('[data-ranking-row]'));
  const search = document.querySelector('[data-ranking-search]');
  const sort = document.querySelector('[data-ranking-sort]');
  const count = document.querySelector('[data-ranking-count]');
  const pageLabel = document.querySelector('[data-page-current]');
  const previous = document.querySelector('[data-page-prev]');
  const next = document.querySelector('[data-page-next]');
  const groupButtons = Array.from(document.querySelectorAll('[data-group-filter]'));
  let emptyRow = body.querySelector('[data-ranking-empty]');
  if (!emptyRow) {
    emptyRow = document.createElement('tr');
    emptyRow.hidden = true;
    emptyRow.dataset.rankingEmpty = '';
    emptyRow.innerHTML = '<td colspan="5" class="ranking-no-results">No hay alumnos que coincidan con esos filtros.</td>';
    body.appendChild(emptyRow);
  }

  let selectedGroup = 'all';
  let page = 0;
  const pageSize = 8;
  const normalize = (value) => (value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  const update = () => {
    const query = normalize(search && search.value);
    const matching = rows.filter((row) => {
      const rowGroups = normalize(row.dataset.groups).split(' · ');
      const groupMatch = selectedGroup === 'all' || rowGroups.includes(normalize(selectedGroup));
      return groupMatch && normalize(row.dataset.name).includes(query);
    });

    const sortBy = sort ? sort.value : 'xp';
    matching.sort((a, b) => {
      if (sortBy === 'nombre') return a.dataset.name.localeCompare(b.dataset.name, 'es');
      const property = sortBy === 'practicas' ? 'practicas' : 'xp';
      return Number(b.dataset[property]) - Number(a.dataset[property]) || a.dataset.name.localeCompare(b.dataset.name, 'es');
    });

    const pages = Math.max(1, Math.ceil(matching.length / pageSize));
    page = Math.min(page, pages - 1);
    const first = page * pageSize;
    const visibleRows = new Set(matching.slice(first, first + pageSize));
    rows.forEach((row) => {
      const index = matching.indexOf(row);
      row.hidden = !visibleRows.has(row);
      if (index >= 0) row.querySelector('[data-position]').textContent = String(index + 1);
    });
    matching.forEach((row) => body.appendChild(row));
    body.appendChild(emptyRow);
    emptyRow.hidden = matching.length !== 0;

    if (count) count.textContent = `${matching.length} ${matching.length === 1 ? 'alumno' : 'alumnos'}`;
    if (pageLabel) pageLabel.textContent = `${page + 1} / ${pages}`;
    if (previous) previous.disabled = page === 0;
    if (next) next.disabled = page >= pages - 1;
  };

  if (search) search.addEventListener('input', () => { page = 0; update(); });
  if (sort) sort.addEventListener('change', () => { page = 0; update(); });
  groupButtons.forEach((button) => button.addEventListener('click', () => {
    selectedGroup = button.dataset.groupFilter;
    page = 0;
    groupButtons.forEach((item) => item.classList.toggle('is-active', item === button));
    update();
  }));
  if (previous) previous.addEventListener('click', () => { page = Math.max(0, page - 1); update(); });
  if (next) next.addEventListener('click', () => { page += 1; update(); });
  update();
})();
