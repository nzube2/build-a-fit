function studioSnapshot(value) {
  if (!value?.completed) return null;
  return {
    version: 1,
    name: typeof value.name === 'string' ? value.name.trim().slice(0, 50) : '',
    avatar: normalizeAvatar(value.avatar),
    wardrobe: value.wardrobe ? normalizeWardrobeHair(value.wardrobe) : null,
  };
}

function parseStudioSnapshot(value) {
  if (value?.version !== 1 || typeof value.name !== 'string' ||
      !value.avatar || typeof value.avatar !== 'object' || Array.isArray(value.avatar)) return null;
  return studioSnapshot({ ...value, completed: true });
}

function createBackupStore(client) {
  const table = () => client.from('studio_backups');
  const fields = 'snapshot,revision,updated_at';
  return {
    async read(userId) {
      const { data, error } = await table().select(fields).eq('user_id', userId).maybeSingle();
      if (error) throw error;
      return data;
    },
    async write(userId, snapshot, revision) {
      const changes = { snapshot, revision: (revision ?? 0) + 1, updated_at: new Date().toISOString() };
      const query = revision == null
        ? table().insert({ ...changes, user_id: userId })
        : table().update(changes).eq('user_id', userId).eq('revision', revision);
      const { data, error } = await query.select(fields).maybeSingle();
      if (error && error.code !== '23505') throw error;
      return data;
    },
  };
}
