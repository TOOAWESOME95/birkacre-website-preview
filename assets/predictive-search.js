/* Predictive search: products, departments, pages and garden advice as you type. */
class PredictiveSearch extends HTMLElement {
  connectedCallback() {
    this.input = this.querySelector('input[type="search"]');
    this.results = this.querySelector('[data-search-results]');
    this.popular = this.querySelector('[data-search-popular]');
    this.status = this.querySelector('[data-search-status]');
    this.cache = new Map();
    if (!this.input || !this.results) return;

    const run = window.Birkacre?.debounce ? window.Birkacre.debounce(() => this.search(), 250) : () => this.search();
    this.input.addEventListener('input', run);
  }

  async search() {
    const terms = this.input.value.trim();
    if (terms.length < 2) {
      this.results.innerHTML = '';
      if (this.popular) this.popular.hidden = false;
      return;
    }

    const url = `${this.dataset.url}?q=${encodeURIComponent(terms)}` +
      '&resources[type]=product,collection,page,article,query' +
      '&resources[limit]=4&resources[limit_scope]=each' +
      '&section_id=predictive-search';

    try {
      this.controller?.abort();
      this.controller = new AbortController();
      let html = this.cache.get(url);
      if (!html) {
        const response = await fetch(url, { signal: this.controller.signal });
        if (!response.ok) throw new Error(response.status);
        const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
        html = doc.querySelector('#shopify-section-predictive-search')?.innerHTML || '';
        this.cache.set(url, html);
      }
      this.results.innerHTML = html;
      if (this.popular) this.popular.hidden = true;
      const summary = this.results.querySelector('[data-results-label]');
      if (this.status && summary) this.status.textContent = summary.dataset.resultsLabel;
    } catch (error) {
      if (error.name !== 'AbortError') this.results.innerHTML = '';
    }
  }
}
customElements.define('predictive-search', PredictiveSearch);
