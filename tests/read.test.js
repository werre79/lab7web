import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestApp } from './helpers/testApp.js';

let app;
before(async () => {
  app = await startTestApp();
});
after(() => app.close());

test('GET /inventory returns [] when empty', async () => {
  const res = await fetch(`${app.url}/inventory`);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), []);
});

test('GET /inventory lists items with photoUrl, GET /inventory/:id returns one', async () => {
  const a = await app.repo.create({ name: 'A', description: 'a', photoFilename: 'a.png', photoMime: 'image/png' });
  const b = await app.repo.create({ name: 'B', description: '', photoFilename: null, photoMime: null });

  const list = await (await fetch(`${app.url}/inventory`)).json();
  assert.equal(list.length, 2);
  for (const item of list) assert.ok('photoUrl' in item);
  assert.equal(list[0].photoUrl, `${app.url}/inventory/${a.id}/photo`);
  assert.equal(list[1].photoUrl, null);

  const res = await fetch(`${app.url}/inventory/${b.id}`);
  assert.equal(res.status, 200);
  const item = await res.json();
  assert.equal(item.id, b.id);
  assert.equal(item.name, 'B');
});

test('GET /inventory/999 is 404 NOT_FOUND', async () => {
  const res = await fetch(`${app.url}/inventory/999`);
  assert.equal(res.status, 404);
  assert.equal((await res.json()).error.code, 'NOT_FOUND');
});

for (const bad of ['abc', '0', '-1', '1.5', '99999999999']) {
  test(`GET /inventory/${bad} is 400`, async () => {
    const res = await fetch(`${app.url}/inventory/${bad}`);
    assert.equal(res.status, 400);
    assert.equal((await res.json()).error.code, 'VALIDATION_ERROR');
  });
}

test('PUT /inventory/1 is 405 with Allow', async () => {
  const res = await fetch(`${app.url}/inventory/1`, { method: 'PUT' });
  assert.equal(res.status, 405);
  assert.equal(res.headers.get('allow'), 'GET, HEAD, PATCH, DELETE');
});
