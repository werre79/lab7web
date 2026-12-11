import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

export function createPhotoStore(rawDir) {
  const dir = path.resolve(rawDir);
  return {
    async save(buffer, ext) {
      const filename = `${randomUUID()}.${ext}`;
      await fs.writeFile(path.join(dir, filename), buffer);
      return filename;
    },
    async remove(filename) {
      if (!filename) return;
      try {
        await fs.unlink(path.join(dir, filename));
      } catch (err) {
        if (err.code !== 'ENOENT') throw err;
      }
    },
    pathOf(filename) {
      return path.join(dir, filename);
    },
  };
}
