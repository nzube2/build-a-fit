chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(error => {
    console.error('Could not configure the Build a Fit side panel.', error);
  });
});

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (message?.type !== 'open-garment-snip' || sender.origin !== 'http://127.0.0.1:3000' ||
      sender.frameId !== 0 || !Number.isInteger(sender.tab?.windowId)) return;
  let url;
  try { url = new URL(message.url); } catch { return; }
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.href.length > 4096) return;
  const windowId = sender.tab.windowId;
  chrome.sidePanel.open({ windowId }).then(async () => {
    await chrome.storage.session.set({ ['snip-' + windowId]: url.href });
    await chrome.tabs.create({ windowId, url: url.href });
    respond({ ok: true });
  }).catch(() => respond({ ok: false }));
  return true;
});
