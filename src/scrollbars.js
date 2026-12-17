// DOM scrollbar controls inherit the studio cursor, unlike native scrollbars.
(() => {
  const desktop = matchMedia('(min-width: 651px) and (any-pointer: fine)');
  const controls = new Map();
  let scheduled = false;
  const tooltip = document.createElement('div');
  tooltip.className = 'studio-category-tooltip';
  tooltip.hidden = true;
  document.body.append(tooltip);
  function showCategoryTooltip(button) {
    const source = button.nextElementSibling;
    if (!source?.classList.contains('builder-category-tip') || !desktop.matches) return;
    tooltip.textContent = source.textContent;
    tooltip.hidden = false;
    const rect = button.getBoundingClientRect();
    const width = tooltip.offsetWidth;
    tooltip.style.left = `${Math.max(8, Math.min(rect.right + 14, innerWidth - width - 8))}px`;
    tooltip.style.top = `${Math.max(8, Math.min(rect.top + (rect.height - tooltip.offsetHeight) / 2, innerHeight - tooltip.offsetHeight - 8))}px`;
  }
  document.addEventListener('pointerover', event => {
    const button = event.target.closest('.builder-category-rail button');
    if (button) showCategoryTooltip(button);
    else tooltip.hidden = true;
  });
  document.addEventListener('pointerout', event => {
    if (event.target.closest('.builder-category-rail button') && !event.relatedTarget?.closest?.('.builder-category-rail button')) tooltip.hidden = true;
  });
  document.addEventListener('focusin', event => {
    const button = event.target.closest('.builder-category-rail button');
    if (button) showCategoryTooltip(button);
    else tooltip.hidden = true;
  });
  document.addEventListener('focusout', () => { tooltip.hidden = true; });
  document.addEventListener('scroll', () => { tooltip.hidden = true; }, true);
  function refresh() {
    scheduled = false;
    for (const [host, control] of controls) {
      if (!host.isConnected || !desktop.matches) {
        control.track.remove();
        host.classList.remove('custom-scroll-host');
        controls.delete(host);
      }
    }
    if (!desktop.matches) return;
    document.querySelectorAll('.builder-category-content, .builder-category-rail').forEach(host => {
      if (controls.has(host)) return;
      const track = document.createElement('div');
      track.className = 'studio-scroll-track';
      const thumb = document.createElement('div');
      thumb.className = 'studio-scroll-thumb';
      thumb.tabIndex = 0;
      thumb.setAttribute('role', 'scrollbar');
      thumb.setAttribute('aria-label', host.matches('.builder-category-rail') ? 'Scroll categories' : 'Scroll wardrobe');
      thumb.setAttribute('aria-orientation', 'vertical');
      thumb.setAttribute('aria-valuemin', '0');
      thumb.setAttribute('aria-valuemax', '100');
      track.append(thumb);
      document.body.append(track);
      host.classList.add('custom-scroll-host');
      const control = { track, thumb, travel: 1, range: 1 };
      controls.set(host, control);
      host.addEventListener('scroll', schedule, { passive: true });
      track.addEventListener('wheel', event => {
        event.preventDefault();
        host.scrollTop += event.deltaY * (event.deltaMode === 1 ? 20 : 1);
      }, { passive: false });
      thumb.addEventListener('keydown', event => {
        const amount = { ArrowDown: 40, ArrowUp: -40, PageDown: host.clientHeight, PageUp: -host.clientHeight }[event.key];
        if (amount !== undefined || ['Home', 'End'].includes(event.key)) {
          event.preventDefault();
          host.scrollTop = event.key === 'Home' ? 0 : event.key === 'End' ? host.scrollHeight : host.scrollTop + amount;
        }
      });
      track.addEventListener('pointerdown', event => {
        event.preventDefault();
        if (event.target !== thumb) {
          host.scrollTop = (event.clientY - track.getBoundingClientRect().top - thumb.offsetHeight / 2) / control.travel * control.range;
        }
        const start = event.clientY;
        const offset = host.scrollTop;
        track.setPointerCapture(event.pointerId);
        track.onpointermove = move => { host.scrollTop = offset + (move.clientY - start) / control.travel * control.range; };
        track.onpointerup = track.onpointercancel = () => { track.onpointermove = null; };
      });
    });
    for (const [host, control] of controls) {
      const rect = host.getBoundingClientRect();
      const range = host.scrollHeight - host.clientHeight;
      const trackHeight = Math.max(0, rect.height - 16);
      const height = Math.min(trackHeight, Math.max(28, trackHeight * host.clientHeight / host.scrollHeight));
      control.range = Math.max(1, range);
      control.travel = Math.max(1, trackHeight - height);
      control.track.hidden = range <= 1 || rect.bottom <= 0 || rect.top >= innerHeight;
      Object.assign(control.track.style, { left: `${rect.right - 20}px`, top: `${rect.top + 8}px`, height: `${trackHeight}px` });
      Object.assign(control.thumb.style, { height: `${height}px`, transform: `translateY(${host.scrollTop / control.range * control.travel}px)` });
      control.thumb.setAttribute('aria-valuenow', String(Math.round(host.scrollTop / control.range * 100)));
    }
  }
  function schedule() {
    if (!desktop.matches && controls.size === 0) return;
    if (!scheduled) { scheduled = true; requestAnimationFrame(refresh); }
  }
  // Observe content replacement without observing our own scrollbar styles.
  new MutationObserver(schedule).observe(document.getElementById('view'), { childList: true, subtree: true });
  document.addEventListener('scroll', schedule, true);
  document.addEventListener('load', schedule, true);
  window.addEventListener('resize', schedule);
  desktop.addEventListener('change', schedule);
  schedule();
})();
