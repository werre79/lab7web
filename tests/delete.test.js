import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { startTestApp } from './helpers/testApp.js';
import { createPhotoStore } from '../src/storage/photoStore.js';

let app;
const png = await fs.readFile(new URL('./fixtures/photo.png', import.meta.url));

before(async () => {
  app = await startTestApp();
});
after(() => app.close());

const del = (id) => fetch(`${app.url}/inventory/${id}`, { method: 'DELETE' });
const seedPlain = () => app.repo.create({ name: 'Без фото', description: '', photoFilename: null, photoMime: null });
async function seedWithPhoto() {
  const filename = await createPhotoStore(app.photosDir).save(png, 'png');
  return app.repo.create({ name: 'З фото', description: '', photoFilename: filename, photoMime: 'image/png' });
}

test('DELETE removes item and its photo file, 204 with empty body', async () => {
  const item = await seedWithPhoto();
  const res = await del(item.id);
  assert.equal(res.status, 204);
  assert.equal(await res.text(), '');
  assert.ok(!(await fs.readdir(app.photosDir)).includes(item.photo_filename));
  assert.equal((await fetch(`${app.url}/inventory/${item.id}`)).status, 404);
});

test('repeated DELETE is 404 NOT_FOUND', async () => {
  const item = await seedPlain();
  assert.equal((await del(item.id)).status, 204);
  const res = await del(item.id);
  assert.equal(res.status, 404);
  assert.equal((await res.json()).error.code, 'NOT_FOUND');
});

test('DELETE item without photo is 204', async () => {
  const item = await seedPlain();
  assert.equal((await del(item.id)).status, 204);
});

test('DELETE when photo file already missing is still 204', async () => {
  const item = await seedWithPhoto();
  await fs.unlink(path.join(app.photosDir, item.photo_filename));
  assert.equal((await del(item.id)).status, 204);
  assert.equal((await fetch(`${app.url}/inventory/${item.id}`)).status, 404);
});

test('DELETE with invalid id is 400', async () => {
  const res = await del('abc');
  assert.equal(res.status, 400);
});
