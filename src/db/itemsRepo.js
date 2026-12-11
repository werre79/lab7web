export function createItemsRepo(db) {
  return {
    create({ name, description, photoFilename, photoMime }) {
      return db.one(
        `INSERT INTO items (name, description, photo_filename, photo_mime)
         VALUES ($1, $2, $3, $4) RETURNING *`,
        [name, description ?? '', photoFilename ?? null, photoMime ?? null],
      );
    },
    findAll() {
      return db.any('SELECT * FROM items ORDER BY id');
    },
    findById(id) {
      return db.oneOrNone('SELECT * FROM items WHERE id = $1', [id]);
    },
    update(id, { name, description }) {
      return db.oneOrNone(
        `UPDATE items
         SET name = COALESCE($2, name), description = COALESCE($3, description), updated_at = NOW()
         WHERE id = $1 RETURNING *`,
        [id, name ?? null, description ?? null],
      );
    },
    setPhoto(id, { filename, mime }) {
      return db.tx(async (t) => {
        const old = await t.oneOrNone('SELECT photo_filename FROM items WHERE id = $1 FOR UPDATE', [id]);
        if (!old) return null;
        const item = await t.one(
          `UPDATE items SET photo_filename = $2, photo_mime = $3, updated_at = NOW()
           WHERE id = $1 RETURNING *`,
          [id, filename, mime],
        );
        return { item, oldFilename: old.photo_filename };
      });
    },
    remove(id) {
      return db.oneOrNone('DELETE FROM items WHERE id = $1 RETURNING *', [id]);
    },
  };
}
