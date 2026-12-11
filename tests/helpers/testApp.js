import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../../src/app.js';
import { createPhotoStore } from '../../src/storage/photoStore.js';
import { createFakeRepo } from './fakeRepo.js';

export async function startTestApp(overrides = {}) {
  const photosDir = await fs.mkdtemp(path.join(os.tmpdir(), 'lab7-photos-'));
  const repo = overrides.repo ?? createFakeRepo();
  const photoStore = overrides.photoStore ?? createPhotoStore(photosDir);
  const app = createApp({ ...overrides, repo, photoStore });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const { port } = server.address();
  return {
    url: `http://127.0.0.1:${port}`,
    repo,
    photosDir,
    async close() {
      await new Promise((resolve) => server.close(resolve));
      await fs.rm(photosDir, { recursive: true, force: true });
    },
  };
}
