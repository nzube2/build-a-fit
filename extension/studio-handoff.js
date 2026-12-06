if (location.origin === 'http://127.0.0.1:3000' && window === window.top) {
  document.addEventListener('click', async event => {
    const link = event.target.closest?.('a[data-open-extension-snip]');
    if (!link || !event.isTrusted || link.dataset.toolbarFallback) return;
    event.preventDefault();
    const status = link.closest('form').querySelector('[data-wearable-status]');
    try {
      const result = await chrome.runtime.sendMessage({ type: 'open-garment-snip', url: link.href });
      if (result?.ok) return;
    } catch {
      // The toolbar remains available if Chrome declines the in-page handoff.
    }
    link.dataset.toolbarFallback = 'true';
    link.textContent = 'Open shopping page';
    status.textContent = 'Open the shopping page, then open Build a Fit from the Chrome toolbar and choose Snip shopping tab.';
  });
}
