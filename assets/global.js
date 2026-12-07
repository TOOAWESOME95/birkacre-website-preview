/* Birkacre global helpers: dialogs (menu, search, basket) and live announcements. */
(() => {
  const openers = new WeakMap();

  function openDialog(dialog, opener) {
    if (!dialog || dialog.open) return;
    if (opener) {
      openers.set(dialog, opener);
      opener.setAttribute('aria-expanded', 'true');
    }
    dialog.showModal();
    dialog.dispatchEvent(new CustomEvent('dialog:open'));
  }

  function closeDialog(dialog) {
    if (dialog && dialog.open) dialog.close();
  }

  document.addEventListener('close', (event) => {
    const dialog = event.target;
    if (!(dialog instanceof HTMLDialogElement)) return;
    const opener = openers.get(dialog);
    if (opener) {
      opener.setAttribute('aria-expanded', 'false');
      if (document.contains(opener)) opener.focus();
      openers.delete(dialog);
    }
  }, true);

  document.addEventListener('click', (event) => {
    const opener = event.target.closest('[data-open-dialog]');
    if (opener) {
      const dialog = document.getElementById(opener.dataset.openDialog);
      if (dialog) {
        event.preventDefault();
        openDialog(dialog, opener);
      }
      return;
    }

    const closer = event.target.closest('[data-close-dialog]');
    if (closer) {
      closeDialog(closer.closest('dialog'));
      return;
    }

    // Click on the backdrop (outside the dialog box) closes it.
    if (event.target instanceof HTMLDialogElement && event.target.open) {
      const rect = event.target.getBoundingClientRect();
      const inside = event.clientX >= rect.left && event.clientX <= rect.right &&
                     event.clientY >= rect.top && event.clientY <= rect.bottom;
      if (!inside) closeDialog(event.target);
    }
  });

  function announce(message) {
    const region = document.getElementById('LiveRegion');
    if (!region) return;
    region.textContent = '';
    window.setTimeout(() => { region.textContent = message; }, 50);
  }

  function debounce(fn, wait) {
    let timer;
    return (...args) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => fn(...args), wait);
    };
  }

  window.Birkacre = Object.assign(window.Birkacre || {}, { openDialog, closeDialog, announce, debounce });
})();
