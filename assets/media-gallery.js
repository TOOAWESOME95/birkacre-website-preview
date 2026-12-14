/* Photo and video gallery: topic filter and full-screen viewer. */

if (!customElements.get('media-gallery')) {
  class MediaGallery extends HTMLElement {
    connectedCallback() {
      this.items = [...this.querySelectorAll('[data-gallery-item]')];
      this.viewer = this.querySelector('[data-viewer]');
      this.body = this.querySelector('[data-viewer-body]');
      this.topics = this.querySelector('[data-topics]');

      if (this.topics) {
        this.topics.hidden = false;
        this.topics.addEventListener('click', (event) => {
          const button = event.target.closest('[data-topic]');
          if (button) this.filter(button.dataset.topic);
        });
        // A link such as #dining opens on that topic
        const linked = decodeURIComponent(location.hash.slice(1));
        if (linked && [...this.topics.children].some((b) => b.dataset.topic === linked)) this.filter(linked);
      }

      this.items.forEach((item) => {
        const link = item.querySelector('[data-gallery-open]');
        link.setAttribute('aria-haspopup', 'dialog');
        link.addEventListener('click', (event) => {
          if (event.ctrlKey || event.metaKey || event.shiftKey) return;
          event.preventDefault();
          this.show(item);
          this.viewer.showModal();
        });
      });

      this.querySelector('[data-viewer-prev]').addEventListener('click', () => this.step(-1));
      this.querySelector('[data-viewer-next]').addEventListener('click', () => this.step(1));
      this.viewer.addEventListener('keydown', (event) => {
        if (event.target.closest('video, iframe')) return;
        if (event.key === 'ArrowLeft') this.step(-1);
        if (event.key === 'ArrowRight') this.step(1);
      });
      this.viewer.addEventListener('close', () => {
        if (this.viewer.open) return; // already opened again
        this.body.textContent = ''; // stops any video
        this.current?.querySelector('[data-gallery-open]').focus();
      });
      this.swipe();
    }

    visible() { return this.items.filter((item) => !item.hidden); }

    filter(topic) {
      [...this.topics.children].forEach((button) => {
        const on = button.dataset.topic === topic;
        button.classList.toggle('chip--active', on);
        button.setAttribute('aria-pressed', String(on));
      });
      this.items.forEach((item) => { item.hidden = !!topic && item.dataset.topic !== topic; });
      const count = this.visible().length;
      this.querySelector('[data-gallery-status]').textContent = (count === 1 ? this.dataset.shownOne : this.dataset.shown).replace('[count]', count);
    }

    show(item) {
      this.current = item;
      const list = this.visible();
      this.body.replaceChildren(item.querySelector('template').content.cloneNode(true));
      this.viewer.scrollTop = 0;
      this.viewer.querySelector('[data-viewer-count]').textContent = this.dataset.count
        .replace('[number]', list.indexOf(item) + 1)
        .replace('[total]', list.length);
      this.viewer.querySelector('.viewer__nav').hidden = list.length < 2;
    }

    step(by) {
      const list = this.visible();
      this.show(list[(list.indexOf(this.current) + by + list.length) % list.length]);
    }

    swipe() {
      let start = null;
      this.body.addEventListener('touchstart', (event) => {
        const onPhoto = event.target.closest('.viewer__stage') && !event.target.closest('video, iframe');
        start = onPhoto && event.touches.length === 1 ? event.touches[0] : null;
      }, { passive: true });
      this.body.addEventListener('touchend', (event) => {
        if (!start || window.visualViewport?.scale > 1) return; // leave pinch-zoomed photos alone
        const end = event.changedTouches[0];
        const x = end.clientX - start.clientX;
        const y = end.clientY - start.clientY;
        start = null;
        if (Math.abs(x) > 50 && Math.abs(x) > Math.abs(y) * 1.5) this.step(x < 0 ? 1 : -1);
      }, { passive: true });
    }
  }
  customElements.define('media-gallery', MediaGallery);
}
