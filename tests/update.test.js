import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestApp } from './helpers/testApp.js';

let app;
before(async () => {
  app = await startTestApp();
});
after(() => app.close());

const seed = () => app.repo.create({ name: 'Старий', description: 'опис', photoFilename: null, photoMime: null });
const patch = (id, body, headers = { 'Content-Type': 'application/json' }) =>
  fetch(`${app.url}/inventory/${id}`, {
    method: 'PATCH',
    headers,
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

test('PATCH name only keeps description and bumps updatedAt', async () => {
  const item = await seed();
  const res = await patch(item.id, { name: '  Новий ' });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.name, 'Новий');
  assert.equal(body.description, 'опис');
  assert.ok(new Date(body.updatedAt) > new Date(body.createdAt));
});

test('PATCH description "" clears the description', async () => {
  const item = await seed();
  const res = await patch(item.id, { description: '' });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.description, '');
  assert.equal(body.name, 'Старий');
});

for (const [label, payload] of [
  ['empty object', {}],
  ['empty name', { name: '' }],
  ['unknown key id', { id: 5, name: 'x' }],
  ['photoUrl key', { photoUrl: 'x', name: 'x' }],
  ['array body', []],
  ['null body', null],
  ['non-string description', { description: 5 }],
]) {
  test(`PATCH ${label} is 400`, async () => {
    const item = await seed();
    const res = await patch(item.id, payload);
    assert.equal(res.status, 400);
    assert.equal((await res.json()).error.code, 'VALIDATION_ERROR');
  });
}

test('PATCH without Content-Type is 400', async () => {
  const item = await seed();
  const res = await patch(item.id, '{"name":"x"}', {});
  assert.equal(res.status, 400);
});

test('PATCH malformed JSON is 400', async () => {
  const item = await seed();
  const res = await patch(item.id, '{"name":', { 'Content-Type': 'application/json' });
  assert.equal(res.status, 400);
});

test('PATCH /inventory/999 is 404', async () => {
  const res = await patch(999, { name: 'x' });
  assert.equal(res.status, 404);
  assert.equal((await res.json()).error.code, 'NOT_FOUND');
});

test('PATCH /inventory/abc is 400', async () => {
  const res = await patch('abc', { name: 'x' });
  assert.equal(res.status, 400);
});

test('PATCH with oversized JSON is 413 PAYLOAD_TOO_LARGE and logs no stack trace', async (t) => {
  const item = await seed();
  const errorLog = t.mock.method(console, 'error', () => {});
  const res = await patch(item.id, { name: 'x', description: 'y'.repeat(200 * 1024) });
  assert.equal(res.status, 413);
  assert.equal((await res.json()).error.code, 'PAYLOAD_TOO_LARGE');
  assert.equal(errorLog.mock.callCount(), 0);
});

test('PATCH with unsupported charset is 400 VALIDATION_ERROR, not 500', async (t) => {
  const item = await seed();
  const errorLog = t.mock.method(console, 'error', () => {});
  const res = await patch(item.id, { name: 'x' }, { 'Content-Type': 'application/json; charset=klingon' });
  assert.equal(res.status, 400);
  assert.equal((await res.json()).error.code, 'VALIDATION_ERROR');
  assert.equal(errorLog.mock.callCount(), 0);
});
