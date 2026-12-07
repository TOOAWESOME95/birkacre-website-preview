/* Basket: drawer, quantity changes, removal, quick add and suggestions.
   Uses Shopify's Cart AJAX API with the Section Rendering API, so the HTML always
   comes from the same Liquid as the first page load. */
(() => {
  const routes = () => window.theme?.routes || {};
  const strings = () => window.theme?.strings || {};
  const announce = (msg) => window.Birkacre?.announce(msg);

  const sectionIds = () => {
    const ids = [...document.querySelectorAll('[data-cart-section]')].map((el) => el.dataset.cartSection);
    ids.push('cart-icon-bubble');
    if (!ids.includes('cart-drawer')) ids.push('cart-drawer');
    return [...new Set(ids)];
  };

  function render(sections) {
    if (!sections) return;
    const active = document.activeElement?.id;

    Object.entries(sections).forEach(([id, html]) => {
      if (!html) return;
      const doc = new DOMParser().parseFromString(html, 'text/html');
      if (id === 'cart-icon-bubble') {
        const target = document.getElementById('cart-icon-bubble');
        const source = doc.querySelector('.shopify-section');
        if (target && source) {
          target.innerHTML = source.innerHTML;
          target.querySelector('.cart-count')?.classList.add('is-bumped');
        }
        return;
      }
      const target = document.querySelector(`[data-cart-section="${id}"]`);
      const source = doc.querySelector(`[data-cart-section="${id}"]`);
      if (target && source) target.replaceWith(source);
    });

    if (document.getElementById('CartDrawer')?.open) loadRecommendations();

    // Keep keyboard focus where it was (same control, re-rendered).
    if (active) {
      const el = document.getElementById(active);
      if (el) el.focus();
    }
  }

  function showError(message) {
    const body = document.querySelector('[data-cart-section] .cart__body');
    if (!body) { window.alert(message); return; }
    body.querySelector('.cart__error')?.remove();
    const p = document.createElement('p');
    p.className = 'field__error cart__error';
    p.setAttribute('role', 'alert');
    p.textContent = message;
    body.prepend(p);
  }

  function setBusy(busy) {
    document.querySelectorAll('[data-cart-section]').forEach((el) => {
      busy ? el.setAttribute('aria-busy', 'true') : el.removeAttribute('aria-busy');
    });
  }

  async function post(url, body) {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ ...body, sections: sectionIds(), sections_url: window.location.pathname }),
    });
    let data;
    try { data = await response.json(); } catch (e) { throw new Error(strings().cartError); }
    if (!response.ok) throw new Error(data.description || data.message || strings().cartError);
    return data;
  }

  async function change(line, quantity) {
    setBusy(true);
    try {
      const data = await post(`${routes().cartChange}.js`, { line, quantity });
      render(data.sections);
      announce(strings().cartUpdated);
    } catch (error) {
      announce(error.message || strings().cartError);
      showError(error.message || strings().cartError);
    } finally {
      setBusy(false);
    }
  }

  async function add(items, opener) {
    setBusy(true);
    try {
      const data = await post(`${routes().cartAdd}.js`, { items });
      render(data.sections);
      announce(strings().cartAdded);
      openDrawer(opener);
      return data;
    } catch (error) {
      announce(error.message || strings().cartError);
      showError(error.message || strings().cartError);
      throw error;
    } finally {
      setBusy(false);
    }
  }

  function openDrawer(opener) {
    const drawer = document.getElementById('CartDrawer');
    if (!drawer) {
      window.location.href = routes().cart;
      return;
    }
    if (!drawer.open) window.Birkacre?.openDialog(drawer, opener || document.getElementById('cart-icon-bubble'));
    loadRecommendations();
  }

  /* ---- Suggestions: complementary first, then related ---- */
  const recCache = new Map();
  async function fetchRecs(url) {
    if (recCache.has(url)) return recCache.get(url);
    const response = await fetch(url);
    const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
    const html = doc.querySelector('[data-has-recommendations]')?.outerHTML || '';
    recCache.set(url, html);
    return html;
  }
  async function loadRecommendations() {
    const el = document.querySelector('#CartDrawer cart-recommendations');
    if (!el || el.dataset.loaded) return;
    el.dataset.loaded = 'true';
    try {
      let html = await fetchRecs(`${el.dataset.url}&intent=complementary`);
      if (!html) html = await fetchRecs(`${el.dataset.url}&intent=related`);
      el.innerHTML = html;
    } catch (e) { /* suggestions are optional */ }
  }

  /* ---- Events ---- */
  const queueChange = window.Birkacre?.debounce
    ? window.Birkacre.debounce((line, qty) => change(line, qty), 350)
    : change;

  document.addEventListener('click', (event) => {
    const toggle = event.target.closest('[data-cart-toggle]');
    if (toggle && document.getElementById('CartDrawer')) {
      event.preventDefault();
      openDrawer(toggle);
      return;
    }

    const step = event.target.closest('[data-cart-section] [data-qty-step]');
    if (step) {
      const input = step.parentElement.querySelector('input[data-line]');
      const next = Math.max(0, Number(input.value) + Number(step.dataset.qtyStep));
      input.value = next;
      queueChange(Number(input.dataset.line), next);
      return;
    }

    const remove = event.target.closest('[data-remove-line]');
    if (remove) {
      event.preventDefault();
      change(Number(remove.dataset.removeLine), 0);
      return;
    }

    const quickAdd = event.target.closest('[data-quick-add]');
    if (quickAdd) {
      event.preventDefault();
      add([{ id: Number(quickAdd.dataset.quickAdd), quantity: 1 }], quickAdd).catch(() => {});
    }
  });

  document.addEventListener('change', (event) => {
    const input = event.target.closest('[data-cart-section] input[data-line]');
    if (!input) return;
    const qty = Math.max(0, parseInt(input.value, 10) || 0);
    queueChange(Number(input.dataset.line), qty);
  });

  // Submitting the basket form with Enter in a quantity box updates rather than checks out.
  document.addEventListener('submit', (event) => {
    const form = event.target.closest('[data-cart-section] form');
    if (form && event.submitter?.name !== 'checkout') event.preventDefault();
  });

  window.Birkacre = Object.assign(window.Birkacre || {}, { cart: { add, change, openDrawer } });
})();
