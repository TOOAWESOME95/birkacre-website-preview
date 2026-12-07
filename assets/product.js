/* Product page: gallery, zoom, variant picker, quantity, add to basket, recommendations. */

const onReady = (fn) => (document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', fn) : fn());

/* ---------- Gallery ---------- */
if (!customElements.get('product-gallery')) {
  class ProductGallery extends HTMLElement {
    connectedCallback() {
      this.track = this.querySelector('.gallery__track');
      this.thumbs = [...this.querySelectorAll('[data-thumb-for]')];
      this.counter = this.querySelector('[data-gallery-current]');
      if (!this.track) return;

      this.thumbs.forEach((thumb) => thumb.addEventListener('click', () => this.show(thumb.dataset.thumbFor)));

      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => { if (entry.isIntersecting) this.mark(entry.target); });
      }, { root: this.track, threshold: 0.6 });
      [...this.track.children].forEach((slide) => observer.observe(slide));

      // Zoom
      const lightbox = document.getElementById(`Lightbox-${this.dataset.sectionId}`);
      if (lightbox) {
        this.addEventListener('click', (event) => {
          const button = event.target.closest('[data-zoom-index]');
          if (!button) return;
          window.Birkacre?.openDialog(lightbox, button);
          const item = lightbox.querySelector(`[data-lightbox-index="${button.dataset.zoomIndex}"]`);
          item?.scrollIntoView({ block: 'start' });
        });
        lightbox.addEventListener('click', (event) => {
          const img = event.target.closest('.lightbox__image');
          if (!img) return;
          if (img.classList.toggle('is-zoomed')) this.pan(img, event);
        });
        lightbox.addEventListener('pointermove', (event) => {
          const img = event.target.closest('.lightbox__image.is-zoomed');
          if (img) this.pan(img, event);
        });
        lightbox.addEventListener('close', () => lightbox.querySelectorAll('.is-zoomed').forEach((i) => i.classList.remove('is-zoomed')));
      }
    }

    mark(slide) {
      const index = [...this.track.children].indexOf(slide);
      if (this.counter) this.counter.textContent = index + 1;
      this.thumbs.forEach((t) => t.setAttribute('aria-current', String(t.dataset.thumbFor === slide.dataset.mediaId)));
    }

    pan(img, event) {
      const rect = img.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * 100;
      const y = ((event.clientY - rect.top) / rect.height) * 100;
      img.style.transformOrigin = `${x}% ${y}%`;
    }

    show(mediaId) {
      const slide = this.track.querySelector(`[data-media-id="${mediaId}"]`);
      if (!slide) return;
      const target = slide.offsetLeft - this.track.firstElementChild.offsetLeft;
      this.mark(slide);
      if (Math.abs(this.track.scrollLeft - target) < 2) return;
      // Glide when the gallery is on screen; jump when it isn't (e.g. scrolled down on a phone)
      const rect = this.track.getBoundingClientRect();
      const onScreen = rect.bottom > 0 && rect.top < window.innerHeight;
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.track.scrollTo({ left: target, behavior: onScreen && !reduce ? 'smooth' : 'auto' });
      // Safety net: if a smooth scroll is interrupted, finish the move.
      clearTimeout(this.settle);
      this.settle = setTimeout(() => {
        if (Math.abs(this.track.scrollLeft - target) > 2) this.track.scrollTo({ left: target, behavior: 'auto' });
      }, 700);
    }
  }
  customElements.define('product-gallery', ProductGallery);
}

/* ---------- Quantity ---------- */
if (!customElements.get('quantity-input')) {
  class QuantityInput extends HTMLElement {
    connectedCallback() {
      this.input = this.querySelector('input');
      this.addEventListener('click', (event) => {
        const step = event.target.closest('[data-qty-step]');
        if (!step) return;
        const min = Number(this.input.min) || 1;
        this.input.value = Math.max(min, (Number(this.input.value) || min) + Number(step.dataset.qtyStep));
        this.input.dispatchEvent(new Event('change', { bubbles: true }));
      });
    }
  }
  customElements.define('quantity-input', QuantityInput);
}

/* ---------- Variant picker ---------- */
if (!customElements.get('variant-picker')) {
  class VariantPicker extends HTMLElement {
    connectedCallback() {
      this.sectionId = this.dataset.sectionId;
      this.addEventListener('change', () => this.onChange());
    }

    get variants() {
      try { return JSON.parse(this.querySelector('[data-variants]').textContent); } catch (e) { return []; }
    }

    selectedOptions() {
      return [...this.querySelectorAll('fieldset')].map((fieldset) => fieldset.querySelector('input:checked')?.value);
    }

    async onChange() {
      const options = this.selectedOptions();
      const variant = this.variants.find((v) => v.options.every((o, i) => o === options[i]));
      const buy = document.getElementById(`BuyButtons-${this.sectionId}`);
      const submit = buy?.querySelector('[type="submit"]');

      if (!variant) {
        if (submit) {
          submit.disabled = true;
          submit.textContent = window.theme?.strings?.unavailable || 'Unavailable';
        }
        return;
      }

      const url = new URL(window.location.href);
      url.searchParams.set('variant', variant.id);
      history.replaceState({}, '', url);

      if (variant.media) document.querySelector(`[data-section-id="${this.sectionId}"] product-gallery`)?.show(variant.media);

      const focused = document.activeElement?.id;
      try {
        const response = await fetch(`${this.dataset.url}?variant=${variant.id}&section_id=${this.sectionId}`);
        const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
        ['Price', 'Badges', 'BuyButtons', 'Delivery', 'VariantPicker'].forEach((prefix) => {
          const id = `${prefix}-${this.sectionId}`;
          const target = document.getElementById(id);
          const source = doc.getElementById(id);
          if (target && source) target.innerHTML = source.innerHTML;
        });
        if (focused) document.getElementById(focused)?.focus();
      } catch (e) {
        // Keep the id in step even if the refresh fails.
        const idInput = buy?.querySelector('input[name="id"]');
        if (idInput) idInput.value = variant.id;
      }
    }
  }
  customElements.define('variant-picker', VariantPicker);
}

/* ---------- Add to basket ---------- */
if (!customElements.get('product-form')) {
  class ProductForm extends HTMLElement {
    connectedCallback() {
      this.addEventListener('submit', (event) => this.onSubmit(event));
    }

    async onSubmit(event) {
      const form = event.target;
      if (!window.Birkacre?.cart) return; // fall back to a normal form post
      event.preventDefault();
      const submit = form.querySelector('[type="submit"]');
      const error = form.querySelector('[data-form-error]');
      // FormData includes fields outside the form that use form="..." (quantity, gift recipient).
      const data = new FormData(form);
      const id = Number(data.get('id'));
      const quantity = Math.max(1, Number(data.get('quantity')) || 1);
      const properties = {};
      data.forEach((value, key) => {
        const match = key.match(/^properties\[(.+)\]$/);
        if (match && value !== '') properties[match[1]] = value;
      });

      // Check required fields (e.g. recipient email) before sending.
      const invalid = [...form.elements].find((el) => !el.disabled && el.willValidate && !el.checkValidity());
      if (invalid) {
        invalid.reportValidity();
        invalid.focus();
        return;
      }

      submit.setAttribute('aria-busy', 'true');
      submit.disabled = true;
      if (error) error.hidden = true;
      try {
        const item = { id, quantity };
        if (Object.keys(properties).length) item.properties = properties;
        await window.Birkacre.cart.add([item], submit);
      } catch (e) {
        if (error) {
          error.textContent = e.message;
          error.hidden = false;
        }
      } finally {
        submit.removeAttribute('aria-busy');
        submit.disabled = false;
        // Disabling the button drops focus; put it back unless the basket drawer took it.
        if (document.activeElement === document.body) submit.focus();
      }
    }
  }
  customElements.define('product-form', ProductForm);
}

/* ---------- Gift card recipient ---------- */
if (!customElements.get('gift-card-recipient')) {
  class GiftCardRecipient extends HTMLElement {
    connectedCallback() {
      this.toggle = this.querySelector('[data-recipient-toggle]');
      this.fields = this.querySelector('[data-recipient-fields]');
      this.offset = this.querySelector('[data-recipient-offset]');
      if (this.offset) this.offset.value = new Date().getTimezoneOffset().toString();
      this.toggle?.addEventListener('change', () => this.sync());
      this.sync();
    }

    sync() {
      const on = this.toggle.checked;
      this.fields.hidden = !on;
      this.fields.querySelectorAll('input, textarea').forEach((el) => { el.disabled = !on; });
      if (on) this.fields.querySelector('input')?.focus();
    }
  }
  customElements.define('gift-card-recipient', GiftCardRecipient);
}

/* ---------- Complete the set ---------- */
if (!customElements.get('complete-the-set')) {
  class CompleteTheSet extends HTMLElement {
    connectedCallback() {
      this.money = new Intl.NumberFormat('en-GB', { style: 'currency', currency: this.dataset.currency || 'GBP' });
      if (this.dataset.url && !this.querySelector('[data-set-loaded]')) {
        const observer = new IntersectionObserver((entries) => {
          if (!entries[0].isIntersecting) return;
          observer.disconnect();
          this.load();
        }, { rootMargin: '0px 0px 400px 0px' });
        observer.observe(this);
        return;
      }
      this.bind();
    }

    async load() {
      try {
        const response = await fetch(this.dataset.url);
        const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
        const loaded = doc.querySelector('complete-the-set [data-set-loaded]');
        if (!loaded) { this.remove(); return; }
        this.innerHTML = loaded.outerHTML;
        this.bind();
      } catch (e) {
        this.remove();
      }
    }

    bind() {
      if (this.bound) return;
      this.bound = true;
      this.addEventListener('change', (event) => {
        // Show the chosen colour's photo in that row
        const select = event.target.closest('select[data-set-variant]');
        const image = select?.selectedOptions[0]?.dataset.image;
        const img = select?.closest('[data-set-item]')?.querySelector('.set-item__media img');
        if (image && img) {
          img.removeAttribute('srcset');
          img.src = image;
        }
        this.update();
      });
      this.addEventListener('input', (event) => { if (event.target.matches('[data-set-qty]')) this.update(); });
      this.querySelector('[data-set-add]')?.addEventListener('click', () => this.add());
      this.update();
    }

    rows() {
      return [...this.querySelectorAll('[data-set-item]')].map((row) => {
        const check = row.querySelector('[data-set-check]');
        const variantEl = row.querySelector('[data-set-variant]');
        const option = variantEl?.tagName === 'SELECT' ? variantEl.selectedOptions[0] : variantEl;
        const qty = Math.max(1, parseInt(row.querySelector('[data-set-qty]')?.value, 10) || 1);
        return {
          row,
          on: !!check?.checked && !!option,
          id: option ? Number(option.value) : null,
          price: option ? Number(option.dataset.price) : 0,
          compare: option ? Number(option.dataset.compare) : 0,
          qty,
        };
      });
    }

    format(pence) { return this.money.format(pence / 100); }

    update() {
      let total = 0;
      let count = 0;
      this.rows().forEach((r) => {
        r.row.classList.toggle('is-off', !r.on);
        const priceEl = r.row.querySelector('[data-set-price]');
        if (priceEl && r.id) {
          const each = r.compare > r.price
            ? `<span class="price price--sale"><span class="visually-hidden">Now</span><span class="price__now">${this.format(r.price)}</span><span class="visually-hidden">Was</span><s class="price__was">${this.format(r.compare)}</s></span>`
            : `<span class="price"><span class="price__now">${this.format(r.price)}</span></span>`;
          priceEl.innerHTML = r.qty > 1 ? `${each}<span class="set-item__each"> × ${r.qty} = ${this.format(r.price * r.qty)}</span>` : each;
        }
        if (r.on) {
          total += r.price * r.qty;
          count += r.qty;
        }
      });
      const totalEl = this.querySelector('[data-set-total]');
      if (totalEl) totalEl.textContent = this.format(total);
      const button = this.querySelector('[data-set-add]');
      if (button) {
        button.disabled = count === 0;
        const label = count === 0 ? this.dataset.labelNone : count === 1 ? this.dataset.labelOne : this.dataset.labelMany;
        button.textContent = (label || '').replace('[count]', count);
      }
    }

    async add() {
      const items = this.rows().filter((r) => r.on).map((r) => ({ id: r.id, quantity: r.qty }));
      if (!items.length || !window.Birkacre?.cart) return;
      const button = this.querySelector('[data-set-add]');
      const error = this.querySelector('[data-set-error]');
      button.setAttribute('aria-busy', 'true');
      button.disabled = true;
      if (error) error.hidden = true;
      try {
        await window.Birkacre.cart.add(items, button);
      } catch (e) {
        if (error) {
          error.textContent = e.message;
          error.hidden = false;
        }
      } finally {
        button.removeAttribute('aria-busy');
        this.update();
        if (document.activeElement === document.body) button.focus();
      }
    }
  }
  customElements.define('complete-the-set', CompleteTheSet);
}

/* ---------- Recommendations (load when nearly in view) ---------- */
if (!customElements.get('product-recommendations')) {
  class ProductRecommendations extends HTMLElement {
    connectedCallback() {
      if (this.querySelector('[data-recommendations-loaded]')) return;
      const observer = new IntersectionObserver((entries) => {
        if (!entries[0].isIntersecting) return;
        observer.disconnect();
        this.load();
      }, { rootMargin: '0px 0px 400px 0px' });
      observer.observe(this);
    }

    async load() {
      try {
        const response = await fetch(this.dataset.url);
        const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
        const loaded = doc.querySelector('product-recommendations [data-recommendations-loaded]');
        if (loaded) this.innerHTML = loaded.outerHTML;
        else this.remove();
      } catch (e) {
        this.remove();
      }
    }
  }
  customElements.define('product-recommendations', ProductRecommendations);
}

onReady(() => {
  // Show the selected variant's photo on first load.
  document.querySelectorAll('variant-picker').forEach((picker) => {
    const params = new URLSearchParams(window.location.search);
    const id = Number(params.get('variant'));
    if (!id) return;
    const variant = picker.variants.find((v) => v.id === id);
    if (variant?.media) document.querySelector(`[data-section-id="${picker.dataset.sectionId}"] product-gallery`)?.show(variant.media);
  });
});
