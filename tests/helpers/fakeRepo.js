// In-memory repository with the same interface and row shapes as src/db/itemsRepo.js.
export function createFakeRepo() {
  const rows = new Map();
  let nextId = 1;
  const copy = (row) => (row ? { ...row } : null);

  return {
    async create({ name, description, photoFilename, photoMime }) {
      const now = new Date();
      const row = {
        id: nextId++,
        name,
        description: description ?? '',
        photo_filename: photoFilename ?? null,
        photo_mime: photoMime ?? null,
        created_at: now,
        updated_at: now,
      };
      rows.set(row.id, row);
      return copy(row);
    },
    async findAll() {
      return [...rows.values()].sort((a, b) => a.id - b.id).map(copy);
    },
    async findById(id) {
      return copy(rows.get(id));
    },
    async update(id, { name, description }) {
      const row = rows.get(id);
      if (!row) return null;
      if (name !== undefined) row.name = name;
      if (description !== undefined) row.description = description;
      row.updated_at = new Date(Math.max(Date.now(), row.updated_at.getTime() + 1));
      return copy(row);
    },
    async setPhoto(id, { filename, mime }) {
      const row = rows.get(id);
      if (!row) return null;
      const oldFilename = row.photo_filename;
      row.photo_filename = filename;
      row.photo_mime = mime;
      row.updated_at = new Date(Math.max(Date.now(), row.updated_at.getTime() + 1));
      return { item: copy(row), oldFilename };
    },
    async remove(id) {
      const row = rows.get(id);
      if (!row) return null;
      rows.delete(id);
      return copy(row);
    },
  };
}
