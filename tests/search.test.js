import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestApp } from './helpers/testApp.js';

let app;
let withPhoto;
let noPhoto;
before(async () => {
  app = await startTestApp();
  withPhoto = await app.repo.create({ name: 'P', description: '', photoFilename: 'p.png', photoMime: 'image/png' });
  noPhoto = await app.repo.create({ name: 'N', description: '', photoFilename: null, photoMime: null });
});
after(() => app.close());

const get = (qs) => fetch(`${app.url}/search${qs}`);

test('search without includePhoto omits photoUrl', async () => {
  const res = await get(`?id=${withPhoto.id}`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.id, withPhoto.id);
  assert.equal('photoUrl' in body, false);
});

test('search with includePhoto=on includes photoUrl', async () => {
  const body = await (await get(`?id=${withPhoto.id}&includePhoto=on`)).json();
  assert.equal(body.photoUrl, `${app.url}/inventory/${withPhoto.id}/photo`);
});

test('search with includePhoto and no photo gives null', async () => {
  const body = await (await get(`?id=${noPhoto.id}&includePhoto=on`)).json();
  assert.equal(body.photoUrl, null);
});

for (const [label, qs, status] of [
  ['missing id', '', 400],
  ['non-numeric id', '?id=abc', 400],
  ['repeated id', '?id=1&id=2', 400],
  ['unknown id', '?id=999', 404],
]) {
  test(`search ${label} is ${status}`, async () => {
    const res = await get(qs);
    assert.equal(res.status, status);
  });
}

test('POST /search is 405 with Allow', async () => {
  const res = await fetch(`${app.url}/search`, { method: 'POST' });
  assert.equal(res.status, 405);
  assert.equal(res.headers.get('allow'), 'GET, HEAD');
});
