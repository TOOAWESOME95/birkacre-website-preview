/* Content section components: carousel, hero video, shoppable hotspots. */

if (!customElements.get('slider-component')) {
  class SliderComponent extends HTMLElement {
    connectedCallback() {
      this.track = this.querySelector('.slider__track');
      this.prev = this.querySelector('[data-slider-prev]');
      this.next = this.querySelector('[data-slider-next]');
      if (!this.track) return;

      this.prev?.addEventListener('click', () => this.page(-1));
      this.next?.addEventListener('click', () => this.page(1));
      this.track.addEventListener('scroll', () => this.update(), { passive: true });
      this.observer = new ResizeObserver(() => this.update());
      this.observer.observe(this.track);
      this.update();
    }

    disconnectedCallback() { this.observer?.disconnect(); }

    page(direction) {
      this.track.scrollBy({ left: direction * this.track.clientWidth * 0.9 });
    }

    update() {
      const { scrollLeft, scrollWidth, clientWidth } = this.track;
      const scrollable = scrollWidth > clientWidth + 4;
      this.toggleAttribute('data-scrollable', scrollable);
      if (this.prev) this.prev.disabled = scrollLeft <= 4;
      if (this.next) this.next.disabled = scrollLeft + clientWidth >= scrollWidth - 4;
    }
  }
  customElements.define('slider-component', SliderComponent);
}

if (!customElements.get('hero-video')) {
  class HeroVideo extends HTMLElement {
    connectedCallback() {
      this.video = this.querySelector('video');
      this.button = this.querySelector('.hero__video-toggle');
      if (!this.video) return;
      this.video.muted = true;
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!reduced) this.video.play().catch(() => this.sync());
      this.video.addEventListener('play', () => this.sync());
      this.video.addEventListener('pause', () => this.sync());
      this.button?.addEventListener('click', () => (this.video.paused ? this.video.play() : this.video.pause()));
      this.sync();
    }

    sync() {
      if (!this.button) return;
      const paused = this.video.paused;
      this.button.setAttribute('aria-label', paused ? this.button.dataset.labelPlay : this.button.dataset.labelPause);
      this.button.querySelector('[data-icon-pause]').hidden = paused;
      this.button.querySelector('[data-icon-play]').hidden = !paused;
    }
  }
  customElements.define('hero-video', HeroVideo);
}

if (!customElements.get('map-embed')) {
  /* Loads the Google map only when the visitor asks for it. */
  class MapEmbed extends HTMLElement {
    connectedCallback() {
      this.querySelector('[data-map-load]')?.addEventListener('click', () => {
        const iframe = document.createElement('iframe');
        iframe.src = this.dataset.src;
        iframe.title = this.dataset.title || 'Map';
        iframe.loading = 'lazy';
        iframe.referrerPolicy = 'no-referrer-when-downgrade';
        iframe.allowFullscreen = true;
        this.replaceChildren(iframe);
        iframe.focus();
      });
    }
  }
  customElements.define('map-embed', MapEmbed);
}

if (!customElements.get('look-hotspots')) {
  class LookHotspots extends HTMLElement {
    connectedCallback() {
      this.buttons = [...this.querySelectorAll('.hotspot__button')];
      this.buttons.forEach((button) => {
        button.addEventListener('click', () => {
          const open = button.getAttribute('aria-expanded') === 'true';
          this.closeAll();
          if (!open) this.open(button);
        });
      });
      this.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape') return;
        const open = this.buttons.find((b) => b.getAttribute('aria-expanded') === 'true');
        if (open) { this.closeAll(); open.focus(); }
      });
      this.onDocClick = (event) => { if (!this.contains(event.target)) this.closeAll(); };
      document.addEventListener('click', this.onDocClick);
    }

    disconnectedCallback() { document.removeEventListener('click', this.onDocClick); }

    open(button) {
      button.setAttribute('aria-expanded', 'true');
      document.getElementById(button.getAttribute('aria-controls')).hidden = false;
    }

    closeAll() {
      this.buttons.forEach((b) => {
        b.setAttribute('aria-expanded', 'false');
        document.getElementById(b.getAttribute('aria-controls')).hidden = true;
      });
    }
  }
  customElements.define('look-hotspots', LookHotspots);
}
