/* A-Z guides: search and position filter. Plant labels: QR codes, filter and print. */

if (!customElements.get('az-guide')) {
  class AzGuide extends HTMLElement {
    connectedCallback() {
      this.items = [...this.querySelectorAll('[data-az-item]')];
      this.search = this.querySelector('[data-az-search]');
      this.position = this.querySelector('[data-az-position]');
      this.status = this.querySelector('[data-az-status]');
      const tools = this.querySelector('[data-az-tools]');
      if (tools) tools.hidden = false;
      this.search?.addEventListener('input', () => this.filter());
      this.position?.addEventListener('change', () => this.filter());
      this.filter();
    }

    // "Rosé" and "rose" should match
    plain(text) { return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim(); }

    filter() {
      const words = this.plain(this.search?.value || '').split(/\s+/).filter(Boolean);
      const position = this.position?.value || '';
      let shown = 0;
      this.items.forEach((item) => {
        const text = this.plain(item.dataset.search);
        const positions = item.dataset.position.split(',').map((p) => p.trim());
        const match = words.every((w) => text.includes(w)) && (!position || positions.includes(position));
        item.hidden = !match;
        if (match) shown += 1;
      });
      this.querySelectorAll('[data-az-group]').forEach((group) => {
        const any = !!group.querySelector('[data-az-item]:not([hidden])');
        group.hidden = !any;
        const link = this.querySelector(`[data-az-letter="${group.dataset.azGroup}"]`);
        if (!link) return;
        link.classList.toggle('is-empty', !any);
        // An empty letter can't be followed, by mouse or keyboard
        if (any) link.setAttribute('href', `#${group.id}`);
        else link.removeAttribute('href');
      });
      if (this.status) {
        const text = shown === 0 ? this.dataset.none : shown === 1 ? this.dataset.one : this.dataset.many;
        this.status.textContent = (text || '').replace('[count]', shown);
      }
    }
  }
  customElements.define('az-guide', AzGuide);
}

if (!customElements.get('plant-labels')) {
  class PlantLabels extends HTMLElement {
    connectedCallback() {
      this.labels = [...this.querySelectorAll('[data-label]')];
      // Alphabetical, whatever order they were added in
      const sheet = this.querySelector('.labels__sheet');
      this.labels.sort((a, b) => a.dataset.search.localeCompare(b.dataset.search, 'en')).forEach((l) => sheet.append(l));
      if (window.QRCode) {
        this.querySelectorAll('[data-qr]').forEach((box) => {
          box.textContent = '';
          new window.QRCode(box, { text: box.dataset.qr, width: 240, height: 240, correctLevel: window.QRCode.CorrectLevel.M });
        });
      }
      this.guide = this.querySelector('[data-label-guide]');
      this.search = this.querySelector('[data-label-search]');
      this.guide?.addEventListener('change', () => this.filter());
      this.search?.addEventListener('input', () => this.filter());
      this.querySelector('[data-label-print]')?.addEventListener('click', () => window.print());
      this.filter();
    }

    filter() {
      const guide = this.guide?.value || '';
      const text = (this.search?.value || '').toLowerCase().trim();
      let shown = 0;
      this.labels.forEach((label) => {
        const match = (!guide || label.dataset.guide === guide) && label.dataset.search.includes(text);
        label.hidden = !match;
        if (match) shown += 1;
      });
      const status = this.querySelector('[data-label-status]');
      if (status) status.textContent = status.dataset.text.replace('[count]', shown);
      const print = this.querySelector('[data-label-print]');
      if (print) print.disabled = shown === 0;
    }
  }
  customElements.define('plant-labels', PlantLabels);
}
