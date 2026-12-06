const closetCategories = [
  { id: 'tops', label: 'Tops' },
  { id: 'bottoms', label: 'Bottoms' },
  { id: 'one-pieces', label: 'Dresses & Jumpsuits' },
  { id: 'outerwear', label: 'Outerwear' },
  { id: 'shoes', label: 'Shoes' },
  { id: 'bags', label: 'Bags' },
  { id: 'accessories', label: 'Accessories' },
];

const samplePieces = [
  { name: 'Cream baby tee', category: 'tops', artwork: 'tee', tone: '#f8e5c6' },
  { name: 'Graphite one-shoulder', category: 'tops', artwork: 'one-shoulder', tone: '#3e343c' },
  { name: 'Olive cargos', category: 'bottoms', artwork: 'trousers', tone: '#666043' },
  { name: 'Denim jumpsuit', category: 'one-pieces', artwork: 'jumpsuit', tone: '#465771' },
  { name: 'Plum track jacket', category: 'outerwear', artwork: 'jacket', tone: '#762947' },
  { name: 'Cream trainers', category: 'shoes', artwork: 'shoe', tone: '#f3d6ad' },
  { name: 'Silver shoulder bag', category: 'bags', artwork: 'bag', tone: '#9a939e' },
  { name: 'Silver hoops', category: 'accessories', artwork: 'hoops', tone: '#786d79' },
];

const closetStorageKey = 'build-a-fit.closet.v1';

function closetProductUrl(value) {
  try {
    const url = new URL(value);
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
  } catch {
    return '';
  }
}

function readCloset() {
  try {
    const items = JSON.parse(localStorage.getItem(closetStorageKey));
    return Array.isArray(items) ? items.filter(item => item && typeof item.id === 'string' &&
      typeof item.name === 'string' && (closetProductUrl(item.url) || (item.url === '' && item.garment?.assetId)) &&
      closetCategories.some(category => category.id === item.category)) : [];
  } catch {
    return [];
  }
}

function closetCategoryOptions() {
  return closetCategories.map(({ id, label }) => `<option value="${id}">${label}</option>`).join('');
}

function makeClosetPiece({ name, url, category, price = '', retailer = '', garment = null }) {
  name = name.trim();
  url = url.trim();
  if (!name || name.length > 100 || url.length > 4096 ||
      (url ? !closetProductUrl(url) : !garment?.id) ||
      !closetCategories.some(entry => entry.id === category)) return null;
  const piece = { id: garment ? garmentClosetId(garment.dedupeKey) : crypto.randomUUID(),
    name, url, category, price: price.trim().slice(0, 100), retailer: retailer.trim().slice(0, 160) };
  if (garment) piece.garment = { assetId: garment.id, status: garment.status, subcategory: garment.classification.subcategory ?? null };
  if (garment?.vectorFit) piece.garment.vectorFit = garment.vectorFit;
  return piece;
}

function writeCloset(items) {
  localStorage.setItem(closetStorageKey, JSON.stringify(items));
}

function createCloudCloset(client, userId) {
  const table = () => client.from('closet_pieces');
  const columns = '*';
  return {
    async list() {
      const items = [];
      const pageSize = 100;
      for (let start = 0; ; start += pageSize) {
        const { data, error } = await table().select(columns).eq('user_id', userId)
          .order('id').range(start, start + pageSize - 1);
        if (error) throw error;
        items.push(...data);
        if (data.length < pageSize) return items;
      }
    },
    async add(piece) {
      const { error } = await table().insert({ ...piece, user_id: userId });
      if (error) throw error;
    },
    async move(id, category) {
      const { error } = await table().update({ category }).eq('user_id', userId).eq('id', id).select('id').single();
      if (error) throw error;
    },
    async remove(id) {
      const { error } = await table().delete().eq('user_id', userId).eq('id', id);
      if (error) throw error;
    },
    async import(items) {
      for (let start = 0; start < items.length; start += 100) {
        const rows = items.slice(start, start + 100).map(piece => ({
          id: piece.id, name: piece.name, url: piece.url, category: piece.category,
          price: piece.price ?? '', retailer: piece.retailer ?? '', user_id: userId,
          wearable: validWearableSpec(piece.wearable) ? piece.wearable : null,
          garment: piece.garment ?? null,
        }));
        const { error } = await table().upsert(rows, { onConflict: 'user_id,id', ignoreDuplicates: true });
        if (error) throw error;
      }
    },
  };
}
