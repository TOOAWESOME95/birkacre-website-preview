/* Motion helpers: scroll reveals, image fade-in and the compact header.
   Does nothing for people who prefer reduced motion. Only content below the
   first screen is ever prepared for a reveal, so the page is complete at rest. */
(() => {
  if (!window.matchMedia('(prefers-reduced-motion: no-preference)').matches) return;
  if (!('IntersectionObserver' in window)) return;

  /* ---------- Compact header on scroll ---------- */
  const header = document.querySelector('.site-header[data-sticky]');
  if (header) {
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        // Separate on/off points so it doesn't flicker at the threshold
        if (window.scrollY > 120) header.classList.add('is-scrolled');
        else if (window.scrollY < 40) header.classList.remove('is-scrolled');
        ticking = false;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---------- Scroll reveals ---------- */
  const REVEAL = [
    '.section-head',
    '.departments__grid > li', '.product-grid > li', '.slider__track > li',
    '.visit__grid > li', '.events__list > li', '.blog__grid > li', '.menus__list > li',
    '.visit-info__cards > li', '.timeline__item',
    '.image-text__media', '.image-text__content', '.story__media', '.story__content',
    '.look__media', '.look__content', '.set__media', '.set__builder',
    '.newsletter__panel', '.rich-text__inner', '.faq__list', '.gift-voucher__media', '.gift-voucher__buy',
    '.footer__newsletter-frame'
  ].join(',');

  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-revealed');
      revealObserver.unobserve(entry.target);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });

  function prepare(root) {
    const fold = window.innerHeight;
    root.querySelectorAll(REVEAL).forEach((el) => {
      if (el.classList.contains('reveal') || el.closest('dialog, .mega__panel')) return;
      const rect = el.getBoundingClientRect();
      if (rect.top < fold) return; // already on screen: leave it alone
      // Stagger siblings in a row (cards, tiles) a little
      const index = el.parentElement ? [...el.parentElement.children].indexOf(el) : 0;
      el.style.setProperty('--reveal-delay', `${Math.min(index % 4, 3) * 80}ms`);
      el.classList.add('reveal');
      revealObserver.observe(el);
    });
  }

  // Belt and braces: anything that has reached the screen is shown, even if the
  // observer is late (slow devices, background tabs). Never leaves content hidden.
  let pendingCheck = false;
  const revealInView = () => {
    if (pendingCheck) return;
    pendingCheck = true;
    requestAnimationFrame(() => {
      pendingCheck = false;
      const limit = window.innerHeight * 0.95;
      document.querySelectorAll('.reveal:not(.is-revealed)').forEach((el) => {
        if (el.getBoundingClientRect().top < limit) {
          el.classList.add('is-revealed');
          revealObserver.unobserve(el);
        }
      });
    });
  };
  window.addEventListener('scroll', revealInView, { passive: true });
  window.addEventListener('resize', revealInView, { passive: true });

  /* ---------- Images fade in as they load ---------- */
  function fadeImages(root) {
    root.querySelectorAll('img[loading="lazy"]:not(.img-fade)').forEach((img) => {
      if (img.complete && img.naturalWidth) return; // already loaded: no fade
      img.classList.add('img-fade');
      const done = () => img.classList.add('is-loaded');
      img.addEventListener('load', done, { once: true });
      img.addEventListener('error', done, { once: true });
    });
  }

  const run = () => { prepare(document); fadeImages(document); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run);
  else run();

  // Content loaded later (recommendations, filters, basket) gets the same treatment
  new MutationObserver((mutations) => {
    mutations.forEach((m) => m.addedNodes.forEach((node) => {
      if (node.nodeType === 1) fadeImages(node);
    }));
  }).observe(document.body, { childList: true, subtree: true });

  // Safety net: never leave anything hidden if the observer misses it
  window.addEventListener('beforeprint', () => document.querySelectorAll('.reveal').forEach((el) => el.classList.add('is-revealed')));
})();
