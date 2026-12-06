async function receiveSnipHandoff() {
  const { id } = await chrome.windows.getCurrent();
  const key = 'snip-' + id;
  const frame = document.querySelector('iframe');
  let last;

  function openImport(link) {
    if (!link || link === last) return;
    last = link;
    const target = new URL('http://127.0.0.1:3000/?surface=extension#closet');
    target.searchParams.set('snip', link);
    frame.src = target.href;
    void chrome.storage.session.remove(key);
  }

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'session' || !changes[key]) return;
    if (!changes[key].newValue) last = undefined;
    else openImport(changes[key].newValue);
  });
  const state = await chrome.storage.session.get(key);
  openImport(state[key]);
}

void receiveSnipHandoff().catch(error => console.error('Could not load garment handoff.', error));
