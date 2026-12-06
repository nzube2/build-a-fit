const garmentSnips = new WeakMap();

function bindGarmentSnip(form, onCrop) {
  const canvas = form.querySelector('[data-snip-canvas]');
  const apply = form.querySelector('[data-apply-snip]');
  const context = canvas.getContext('2d');
  let bitmap, start, selection, pointer, revision = 0;

  async function loadScreenshot(source) {
    const current = ++revision;
    selection = null;
    pointer = null;
    apply.disabled = true;
    canvas.hidden = true;
    garmentSnips.delete(form);
    bitmap?.close();
    bitmap = null;
    try {
      const file = await ingestGarmentImage({ file: source });
      if (!file) return;
      const decoded = await createImageBitmap(file);
      if (current !== revision || !form.isConnected) {
        decoded.close();
        return;
      }
      bitmap = decoded;
      const scale = Math.min(1, 2048 / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas.hidden = false;
      draw();
    } catch (error) {
      if (current === revision) form.querySelector('[data-wearable-status]').textContent = error.message;
    }
  }

  form.elements.screenshot.addEventListener('change', event => void loadScreenshot(event.target.files[0]));
  form.querySelector('[data-capture-snip]')?.addEventListener('click', async event => {
    const button = event.currentTarget;
    const status = form.querySelector('[data-wearable-status]');
    button.disabled = true;
    try {
      const screenshot = await captureGarmentTab();
      await loadScreenshot(screenshot);
    } catch {
      status.textContent = 'Could not capture the tab. Try again or upload a screenshot to crop.';
    } finally {
      button.disabled = false;
    }
  });

  function point(event) {
    const bounds = canvas.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(canvas.width, Math.round((event.clientX - bounds.left) * canvas.width / bounds.width))),
      y: Math.max(0, Math.min(canvas.height, Math.round((event.clientY - bounds.top) * canvas.height / bounds.height))),
    };
  }

  function draw() {
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    if (!selection) return;
    context.strokeStyle = '#fff';
    context.lineWidth = 5;
    context.strokeRect(...selection);
    context.strokeStyle = '#bd0052';
    context.lineWidth = 2;
    context.strokeRect(...selection);
  }

  canvas.addEventListener('pointerdown', event => {
    if (!bitmap || event.button !== 0 || pointer != null) return;
    pointer = event.pointerId;
    canvas.setPointerCapture(pointer);
    start = point(event);
    selection = null;
    apply.disabled = true;
    draw();
  });
  function updateSelection(event) {
    if (event.pointerId !== pointer) return;
    const end = point(event);
    selection = [Math.min(start.x, end.x), Math.min(start.y, end.y), Math.abs(start.x - end.x), Math.abs(start.y - end.y)];
    draw();
  }
  canvas.addEventListener('pointermove', updateSelection);
  canvas.addEventListener('pointerup', event => {
    if (event.pointerId !== pointer) return;
    updateSelection(event);
    pointer = null;
    apply.disabled = selection[2] < 12 || selection[3] < 12;
  });
  canvas.addEventListener('pointercancel', () => {
    pointer = null;
    selection = null;
    draw();
  });
  apply.addEventListener('click', () => {
    const crop = document.createElement('canvas');
    const [x, y, width, height] = selection;
    crop.width = width;
    crop.height = height;
    const sx = bitmap.width / canvas.width, sy = bitmap.height / canvas.height;
    crop.getContext('2d').drawImage(bitmap, x * sx, y * sy, width * sx, height * sy, 0, 0, width, height);
    const current = revision;
    crop.toBlob(blob => {
      if (!blob || revision !== current || !form.isConnected) return;
      garmentSnips.set(form, blob);
      form.elements.photo.value = '';
      onCrop(form);
    });
  });
}

async function captureGarmentTab() {
  const stream = await navigator.mediaDevices.getDisplayMedia({
    video: { displaySurface: 'browser' }, audio: false, selfBrowserSurface: 'exclude',
    monitorTypeSurfaces: 'exclude', surfaceSwitching: 'exclude',
  });
  try {
    const [track] = stream.getVideoTracks();
    if (track.getSettings().displaySurface !== 'browser') throw new Error('Choose a shopping tab.');
    const frame = await new ImageCapture(track).grabFrame();
    try {
      const scale = Math.min(1, 2048 / Math.max(frame.width, frame.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(frame.width * scale));
      canvas.height = Math.max(1, Math.round(frame.height * scale));
      canvas.getContext('2d').drawImage(frame, 0, 0, canvas.width, canvas.height);
      return await new Promise((resolve, reject) => canvas.toBlob(blob => {
        if (blob) resolve(blob);
        else reject(new Error('Could not read the screenshot.'));
      }));
    } finally {
      frame.close();
    }
  } finally {
    stream.getTracks().forEach(track => track.stop());
  }
}
