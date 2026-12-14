/* Month calendar: shows one month at a time, starting with today's. Growing calendar: month filter. */

const CALENDAR_MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

if (!customElements.get('month-calendar')) {
  class MonthCalendar extends HTMLElement {
    connectedCallback() {
      this.months = [...this.querySelectorAll('[data-month]')];
      this.links = [...this.querySelectorAll('[data-month-link]')];
      this.pager = this.querySelector('[data-month-pager]');
      const today = CALENDAR_MONTHS[new Date().getMonth()];
      this.links.find((l) => l.dataset.monthLink === today)?.classList.add('is-today');

      this.links.forEach((link) => link.addEventListener('click', (event) => {
        event.preventDefault();
        this.show(link.dataset.monthLink, { announce: true });
      }));
      this.pager?.querySelectorAll('a').forEach((link) => link.addEventListener('click', (event) => {
        event.preventDefault();
        // From the foot of the page, take the visitor up to the new month's heading
        this.show(link.hash.slice(1), {});
        this.current.querySelector('.month__title').focus({ preventScroll: true });
        this.scrollIntoView({ block: 'start' });
      }));
      this.onHash = () => { if (this.find(location.hash.slice(1))) this.show(location.hash.slice(1), { keepUrl: true }); };
      window.addEventListener('hashchange', this.onHash);
      // Theme editor: clicking a month in the sidebar shows it
      this.addEventListener('shopify:block:select', (event) => this.show(event.target.dataset.month, { keepUrl: true }));

      const first = [location.hash.slice(1), today].find((m) => this.find(m)) || this.months[0]?.dataset.month;
      if (first) this.show(first, { keepUrl: true });
      this.classList.add('is-ready');
    }

    disconnectedCallback() { window.removeEventListener('hashchange', this.onHash); }

    find(key) { return this.months.find((m) => m.dataset.month === key); }

    show(key, { keepUrl = false, announce = false }) {
      const month = this.find(key);
      if (!month) return;
      this.current = month;
      this.months.forEach((m) => { m.hidden = m !== month; });
      this.links.forEach((l) => {
        if (l.dataset.monthLink === key) l.setAttribute('aria-current', 'true');
        else l.removeAttribute('aria-current');
      });
      if (!keepUrl) history.replaceState(null, '', `#${key}`);
      if (announce) this.querySelector('[data-month-status]').textContent = month.querySelector('.month__title').textContent.trim();
      this.page(this.months.indexOf(month));
    }

    // Earlier and later months, going round from December to January
    page(index) {
      if (!this.pager || this.months.length < 2) return;
      const set = (selector, month) => {
        const link = this.pager.querySelector(selector);
        link.setAttribute('href', `#${month.dataset.month}`);
        link.querySelector('[data-label]').textContent = month.dataset.month.replace(/^./, (c) => c.toUpperCase());
      };
      set('[data-month-prev]', this.months.at(index - 1));
      set('[data-month-next]', this.months[(index + 1) % this.months.length]);
      this.pager.hidden = false;
    }
  }
  customElements.define('month-calendar', MonthCalendar);
}

if (!customElements.get('growing-calendar')) {
  class GrowingCalendar extends HTMLElement {
    connectedCallback() {
      this.crops = [...this.querySelectorAll('[data-crop]')];
      this.select = this.querySelector('[data-growing-month]');
      this.querySelector('[data-growing-tools]').hidden = false;
      this.select.addEventListener('change', () => this.filter());
      // A link such as #march opens on that month
      this.onHash = () => {
        const linked = location.hash.slice(1);
        if (CALENDAR_MONTHS.includes(linked)) this.select.value = linked;
        this.filter();
      };
      window.addEventListener('hashchange', this.onHash);
      this.onHash();
    }

    disconnectedCallback() { window.removeEventListener('hashchange', this.onHash); }

    filter() {
      const month = this.select.value;
      let shown = 0;
      this.crops.forEach((crop) => {
        const match = !month || crop.dataset.months.split(',').includes(month);
        crop.hidden = !match;
        if (match) shown += 1;
        crop.querySelectorAll('[data-month]').forEach((cell) => cell.classList.toggle('is-chosen', cell.dataset.month === month));
      });
      const text = shown === 0 ? this.dataset.none : month ? this.dataset.monthText : this.dataset.all;
      this.querySelector('[data-growing-status]').textContent = text
        .replace('[count]', shown)
        .replace('[month]', month.replace(/^./, (c) => c.toUpperCase()));
    }
  }
  customElements.define('growing-calendar', GrowingCalendar);
}
