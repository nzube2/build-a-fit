function createGarmentAssetStore(scope) {
  let database;
  function connect() {
    database ??= new Promise((resolve, reject) => {
      const request = indexedDB.open('build-a-fit-garments', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('assets');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(new Error('Garment storage is unavailable in this browser.'));
    });
    return database;
  }

  async function access(id, asset) {
    const db = await connect();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('assets', asset ? 'readwrite' : 'readonly');
      const store = transaction.objectStore('assets');
      const key = [scope, id];
      const request = asset ? store.put(asset, key) : store.get(key);
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(new Error('Could not save or read the garment in this browser.'));
      transaction.onerror = () => reject(new Error('Could not save or read the garment in this browser.'));
    });
  }

  return { get: id => access(id), put: asset => access(asset.id, asset) };
}
