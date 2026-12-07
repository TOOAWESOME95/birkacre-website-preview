/* Announcement bar, countdown and desktop mega menu. */

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

class AnnouncementBar extends HTMLElement {
  connectedCallback() {
    this.slides = [...this.querySelectorAll('.announcement__slide')];
    if (this.slides.length < 2) return;
    this.index = 0;
    this.interval = Number(this.dataset.interval) || 6000;
    this.toggle = this.querySelector('[data-announcement-toggle]');
    this.userPaused = !this.hasAttribute('data-autoplay') || prefersReducedMotion();

    this.querySelector('[data-announcement-prev]')?.addEventListener('click', () => this.go(this.index - 1));
    this.querySelector('[data-announcement-next]')?.addEventListener('click', () => this.go(this.index + 1));
    this.toggle?.addEventListener('click', () => {
      this.userPaused = !this.userPaused;
      this.updateToggle();
      this.userPaused ? this.stop() : this.start();
    });
    // Pause while someone is reading or using it.
    this.addEventListener('mouseenter', () => this.stop());
    this.addEventListener('mouseleave', () => this.start());
    this.addEventListener('focusin', () => this.stop());
    this.addEventListener('focusout', () => this.start());

    this.updateToggle();
    this.start();
  }

  disconnectedCallback() { this.stop(); }

  go(i) {
    this.slides[this.index].hidden = true;
    this.index = (i + this.slides.length) % this.slides.length;
    const slide = this.slides[this.index];
    slide.hidden = false;
    this.dataset.style = slide.dataset.style || 'standard';
  }

  start() {
    if (this.userPaused || this.timer) return;
    this.timer = window.setInterval(() => this.go(this.index + 1), this.interval);
  }

  stop() {
    window.clearInterval(this.timer);
    this.timer = null;
  }

  updateToggle() {
    if (!this.toggle) return;
    this.toggle.setAttribute('aria-label', this.userPaused ? this.toggle.dataset.labelPlay : this.toggle.dataset.labelPause);
    this.toggle.querySelector('[data-icon-pause]').hidden = this.userPaused;
    this.toggle.querySelector('[data-icon-play]').hidden = !this.userPaused;
  }
}
customElements.define('announcement-bar', AnnouncementBar);

class CountdownTimer extends HTMLElement {
  connectedCallback() {
    this.end = Number(this.dataset.end) * 1000;
    this.display = this.querySelector('[data-countdown-display]');
    if (!this.end || !this.display) return;
    this.tick();
    // Minute precision: calm, and kind to screen readers.
    this.timer = window.setInterval(() => this.tick(), 30000);
  }

  disconnectedCallback() { window.clearInterval(this.timer); }

  tick() {
    const s = window.theme?.strings || {};
    const remaining = this.end - Date.now();
    if (remaining <= 0) {
      this.hidden = true;
      window.clearInterval(this.timer);
      return;
    }
    const mins = Math.floor(remaining / 60000);
    const d = Math.floor(mins / 1440);
    const h = Math.floor((mins % 1440) / 60);
    const m = mins % 60;
    const parts = [];
    if (d) parts.push(`${d}${s.days || 'd'}`);
    if (d || h) parts.push(`${h}${s.hours || 'h'}`);
    parts.push(`${m}${s.minutes || 'm'}`);
    this.display.textContent = `${s.endsIn || 'Ends in'} ${parts.join(' ')}`;
  }
}
customElements.define('countdown-timer', CountdownTimer);

class MegaMenu extends HTMLElement {
  connectedCallback() {
    this.triggers = [...this.querySelectorAll('.mega__trigger')];
    this.canHover = window.matchMedia('(hover: hover) and (pointer: fine)');

    this.triggers.forEach((trigger) => {
      const item = trigger.closest('.mega__item');
      trigger.addEventListener('click', () => {
        trigger.getAttribute('aria-expanded') === 'true' ? this.close(trigger) : this.open(trigger);
      });
      item.addEventListener('mouseenter', () => {
        if (!this.canHover.matches) return;
        window.clearTimeout(this.leaveTimer);
        this.enterTimer = window.setTimeout(() => this.open(trigger), 120);
      });
      item.addEventListener('mouseleave', () => {
        if (!this.canHover.matches) return;
        window.clearTimeout(this.enterTimer);
        this.leaveTimer = window.setTimeout(() => this.close(trigger), 200);
      });
    });

    this.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      const open = this.current();
      if (open) {
        this.close(open);
        open.focus();
      }
    });

    // Close when focus leaves the menu (keyboard users tabbing past).
    this.addEventListener('focusout', (event) => {
      if (!this.contains(event.relatedTarget)) this.closeAll();
    });

    this.onDocumentClick = (event) => { if (!this.contains(event.target)) this.closeAll(); };
    document.addEventListener('click', this.onDocumentClick);
  }

  disconnectedCallback() { document.removeEventListener('click', this.onDocumentClick); }

  current() { return this.triggers.find((t) => t.getAttribute('aria-expanded') === 'true'); }

  open(trigger) {
    this.triggers.forEach((t) => { if (t !== trigger) this.close(t); });
    trigger.setAttribute('aria-expanded', 'true');
    document.getElementById(trigger.getAttribute('aria-controls')).hidden = false;
  }

  close(trigger) {
    trigger.setAttribute('aria-expanded', 'false');
    document.getElementById(trigger.getAttribute('aria-controls')).hidden = true;
  }

  closeAll() { this.triggers.forEach((t) => this.close(t)); }
}
customElements.define('mega-menu', MegaMenu);
