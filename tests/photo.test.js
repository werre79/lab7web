import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { startTestApp } from './helpers/testApp.js';
import { createPhotoStore } from '../src/storage/photoStore.js';

let app;
const png = await fs.readFile(new URL('./fixtures/photo.png', import.meta.url));
const txt = await fs.readFile(new URL('./fixtures/not-image.txt', import.meta.url));
const big = await fs.readFile(new URL('./fixtures/too-big.jpg', import.meta.url));

before(async () => {
  app = await startTestApp();
});
after(() => app.close());

const seedPlain = () => app.repo.create({ name: 'Без фото', description: '', photoFilename: null, photoMime: null });
async function seedWithPhoto() {
  const filename = await (await import('../src/storage/photoStore.js')).createPhotoStore(app.photosDir).save(png, 'png');
  return app.repo.create({ name: 'З фото', description: '', photoFilename: filename, photoMime: 'image/png' });
}
const put = (id, blob, name = 'p.png') => {
  const form = new FormData();
  if (blob) form.append('photo', blob, name);
  return fetch(`${app.url}/inventory/${id}/photo`, { method: 'PUT', body: form });
};
const files = () => fs.readdir(app.photosDir);

test('GET photo serves image inline', async () => {
  const item = await seedWithPhoto();
  const res = await fetch(`${app.url}/inventory/${item.id}/photo`);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'image/png');
  assert.ok(!(res.headers.get('content-disposition') ?? '').includes('attachment'));
  assert.match(res.headers.get('cache-control'), /no-cache/);
  assert.deepEqual(Buffer.from(await res.arrayBuffer()), png);
});

test('GET photo with unsatisfiable Range is 416 JSON, not 500', async () => {
  const item = await seedWithPhoto();
  const res = await fetch(`${app.url}/inventory/${item.id}/photo`, { headers: { Range: 'bytes=999999-' } });
  assert.equal(res.status, 416);
  assert.match(res.headers.get('content-type'), /^application\/json/);
  assert.equal((await res.json()).error.code, 'VALIDATION_ERROR');
});

test('GET photo of item without photo is 404 PHOTO_NOT_FOUND', async () => {
  const item = await seedPlain();
  const res = await fetch(`${app.url}/inventory/${item.id}/photo`);
  assert.equal(res.status, 404);
  assert.equal((await res.json()).error.code, 'PHOTO_NOT_FOUND');
});

test('GET photo of unknown item is 404 NOT_FOUND', async () => {
  const res = await fetch(`${app.url}/inventory/999999/photo`);
  assert.equal(res.status, 404);
  assert.equal((await res.json()).error.code, 'NOT_FOUND');
});

test('GET photo with file missing on disk is 404 PHOTO_NOT_FOUND, PUT still works', async () => {
  const item = await seedWithPhoto();
  await fs.unlink(path.join(app.photosDir, item.photo_filename));
  const res = await fetch(`${app.url}/inventory/${item.id}/photo`);
  assert.equal(res.status, 404);
  assert.match(res.headers.get('content-type'), /^application\/json/);
  assert.equal(res.headers.get('cache-control'), null);
  assert.equal((await res.json()).error.code, 'PHOTO_NOT_FOUND');
  const res2 = await put(item.id, new Blob([png], { type: 'image/png' }));
  assert.equal(res2.status, 200);
  const res3 = await fetch(`${app.url}/inventory/${item.id}/photo`);
  assert.equal(res3.status, 200);
});

test('PUT replaces photo and removes the old file', async () => {
  const item = await seedWithPhoto();
  const old = item.photo_filename;
  const res = await put(item.id, new Blob([png], { type: 'image/png' }));
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.id, item.id);
  assert.ok(body.photoUrl);
  const list = await files();
  assert.ok(!list.includes(old));
  const row = await app.repo.findById(item.id);
  assert.notEqual(row.photo_filename, old);
  assert.ok(list.includes(row.photo_filename));
  const get = await fetch(`${app.url}/inventory/${item.id}/photo`);
  assert.deepEqual(Buffer.from(await get.arrayBuffer()), png);
});

test('PUT without file is 400', async () => {
  const item = await seedWithPhoto();
  const res = await put(item.id, null);
  assert.equal(res.status, 400);
  assert.equal((await res.json()).error.code, 'VALIDATION_ERROR');
});

test('PUT with non-image is 400 and keeps old photo', async () => {
  const item = await seedWithPhoto();
  const before = await files();
  const res = await put(item.id, new Blob([txt], { type: 'image/png' }), 'x.png');
  assert.equal(res.status, 400);
  assert.deepEqual(await files(), before);
  assert.equal((await app.repo.findById(item.id)).photo_filename, item.photo_filename);
});

test('PUT too big is 413', async () => {
  const item = await seedWithPhoto();
  const res = await put(item.id, new Blob([big], { type: 'image/jpeg' }), 'b.jpg');
  assert.equal(res.status, 413);
});

test('PUT to unknown item is 404 and writes nothing', async () => {
  const before = await files();
  const res = await put(999999, new Blob([png], { type: 'image/png' }));
  assert.equal(res.status, 404);
  assert.deepEqual(await files(), before);
});

test('DELETE photo is 405 with Allow', async () => {
  const item = await seedPlain();
  const res = await fetch(`${app.url}/inventory/${item.id}/photo`, { method: 'DELETE' });
  assert.equal(res.status, 405);
  assert.equal(res.headers.get('allow'), 'GET, HEAD, PUT');
});

test('photoStore.pathOf is absolute for a relative dir', () => {
  const store = createPhotoStore('./photos');
  assert.ok(path.isAbsolute(store.pathOf('a.png')));
});
