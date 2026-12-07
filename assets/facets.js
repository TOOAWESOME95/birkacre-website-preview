/* Live filtering and sorting for collection and search pages.
   Re-renders the section with the Section Rendering API and keeps the URL in sync,
   so filtered pages can be shared and the back button works. */
(() => {
  const form = document.getElementById('FacetsForm');
  if (!form) return;
  const sectionId = form.dataset.sectionId;
  const debounce = window.Birkacre?.debounce || ((fn) => fn);

  function paramsFromForm() {
    const params = new URLSearchParams();
    new FormData(form).forEach((value, key) => {
      if (value !== '') params.append(key, value);
    });
    const sort = document.getElementById('SortBy');
    if (sort && !params.has('sort_by')) params.set('sort_by', sort.value);
    return params.toString();
  }

  async function render(search, { push = true } = {}) {
    const grid = document.getElementById('ProductGridContainer');
    grid?.setAttribute('aria-busy', 'true');
    try {
      const url = `${window.location.pathname}?${search}${search ? '&' : ''}section_id=${sectionId}`;
      const response = await fetch(url);
      const doc = new DOMParser().parseFromString(await response.text(), 'text/html');

      ['ProductGridContainer', 'ProductCount', 'ActiveFilters', 'FacetActiveCount'].forEach((id) => {
        const target = document.getElementById(id);
        const source = doc.getElementById(id);
        if (target && source) {
          target.innerHTML = source.innerHTML;
          target.hidden = source.hidden;
        }
      });

      // Refresh filter values and counts, keeping open panels and focus.
      const list = form.querySelector('[data-facets-list]');
      const newList = doc.querySelector('#FacetsForm [data-facets-list]');
      if (list && newList) {
        const open = new Set([...list.querySelectorAll('details[open]')].map((d) => d.id));
        const focused = document.activeElement?.id;
        list.innerHTML = newList.innerHTML;
        list.querySelectorAll('details').forEach((d) => { d.open = open.has(d.id); });
        if (focused) document.getElementById(focused)?.focus();
      }
      const applyLabel = form.querySelector('[data-facet-apply-label]');
      const newApply = doc.querySelector('[data-facet-apply-label]');
      if (applyLabel && newApply) applyLabel.textContent = newApply.textContent;

      if (push) history.pushState({ search }, '', `${window.location.pathname}${search ? `?${search}` : ''}`);
      const count = document.getElementById('ProductCount')?.textContent;
      if (count) window.Birkacre?.announce(count.trim());
    } catch (error) {
      window.location.search = search; // fall back to a normal page load
    } finally {
      document.getElementById('ProductGridContainer')?.removeAttribute('aria-busy');
    }
  }

  const onChange = debounce(() => render(paramsFromForm()), 400);
  form.addEventListener('input', (event) => {
    if (event.target.type === 'number') onChange();
  });
  form.addEventListener('change', (event) => {
    if (event.target.type !== 'number') render(paramsFromForm());
  });
  document.getElementById('SortBy')?.addEventListener('change', () => render(paramsFromForm()));

  // Apply button just closes the drawer when results are already live.
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    render(paramsFromForm());
    window.Birkacre?.closeDialog(document.getElementById('FacetDrawer'));
  });

  // Removing a filter chip, or "Clear all".
  document.addEventListener('click', (event) => {
    const link = event.target.closest('[data-facet-link]');
    if (!link) return;
    event.preventDefault();
    const search = new URL(link.href, window.location.origin).searchParams.toString();
    form.querySelectorAll('input[type="checkbox"]').forEach((i) => { i.checked = false; });
    form.querySelectorAll('input[type="number"]').forEach((i) => { i.value = ''; });
    render(search);
  });

  window.addEventListener('popstate', (event) => {
    render(event.state?.search ?? window.location.search.slice(1), { push: false });
  });
})();
