import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { startTestApp } from './helpers/testApp.js';

const fixture = (name) => fs.readFile(new URL(`./fixtures/${name}`, import.meta.url));

let app;
before(async () => {
  app = await startTestApp();
});
after(() => app.close());

async function clean() {
  for (const f of await fs.readdir(app.photosDir)) await fs.rm(`${app.photosDir}/${f}`);
}

function post(form) {
  return fetch(`${app.url}/inventory`, { method: 'POST', body: form });
}

function formOf(fields) {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) {
    if (Array.isArray(v)) form.append(k, ...v);
    else form.append(k, v);
  }
  return form;
}

function assertValidation(body) {
  assert.equal(body.error.code, 'VALIDATION_ERROR');
}

test('creates an item with a photo', async () => {
  await clean();
  const res = await post(
    formOf({
      name: 'Ноутбук',
      description: 'Dell',
      photo: [new Blob([await fixture('photo.png')], { type: 'image/png' }), 'photo.png'],
    }),
  );
  assert.equal(res.status, 201);
  assert.equal(res.headers.get('location'), '/inventory/1');
  const body = await res.json();
  assert.equal(body.id, 1);
  assert.equal(body.name, 'Ноутбук');
  assert.equal(body.description, 'Dell');
  assert.equal(body.photoUrl, `${app.url}/inventory/1/photo`);
  const files = await fs.readdir(app.photosDir);
  assert.equal(files.length, 1);
  assert.match(files[0], /\.png$/);
});

test('creates an item without a photo', async () => {
  const res = await post(formOf({ name: 'Стіл' }));
  assert.equal(res.status, 201);
  const body = await res.json();
  assert.equal(body.photoUrl, null);
  assert.equal(body.description, '');
});

test('rejects blank and missing name', async () => {
  for (const fields of [{ name: '   ' }, { description: 'x' }]) {
    const res = await post(formOf(fields));
    assert.equal(res.status, 400);
    assertValidation(await res.json());
  }
});

test('rejects a 101-character name', async () => {
  const res = await post(formOf({ name: 'a'.repeat(101) }));
  assert.equal(res.status, 400);
  assertValidation(await res.json());
});

test('JSON body (no multipart) is a 400, not a crash', async () => {
  const res = await fetch(`${app.url}/inventory`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'x' }),
  });
  assert.equal(res.status, 400);
  const body = await res.json();
  assertValidation(body);
  assert.match(body.error.message, /multipart\/form-data/);
});

test('rejects NUL byte in name and description', async () => {
  for (const fields of [{ name: 'a\u0000b' }, { name: 'ok', description: 'a\u0000b' }]) {
    const res = await post(formOf(fields));
    assert.equal(res.status, 400);
    assertValidation(await res.json());
  }
});

test('missing name with a photo leaves no file on disk', async () => {
  await clean();
  const res = await post(formOf({ photo: [new Blob([await fixture('photo.png')], { type: 'image/png' }), 'photo.png'] }));
  assert.equal(res.status, 400);
  assert.deepEqual(await fs.readdir(app.photosDir), []);
});

test('rejects a non-image disguised as image/png', async () => {
  await clean();
  const res = await post(
    formOf({ name: 'Fake', photo: [new Blob([await fixture('not-image.txt')], { type: 'image/png' }), 'x.png'] }),
  );
  assert.equal(res.status, 400);
  assertValidation(await res.json());
  assert.deepEqual(await fs.readdir(app.photosDir), []);
});

test('rejects a file in the wrong field', async () => {
  const res = await post(
    formOf({ name: 'X', image: [new Blob([await fixture('photo.png')], { type: 'image/png' }), 'photo.png'] }),
  );
  assert.equal(res.status, 400);
  assertValidation(await res.json());
});

test('rejects two files in photo', async () => {
  const png = await fixture('photo.png');
  const form = formOf({ name: 'X' });
  form.append('photo', new Blob([png], { type: 'image/png' }), 'a.png');
  form.append('photo', new Blob([png], { type: 'image/png' }), 'b.png');
  const res = await post(form);
  assert.equal(res.status, 400);
  assertValidation(await res.json());
});

test('rejects a file over 5 MB with 413', async () => {
  await clean();
  const res = await post(
    formOf({ name: 'Big', photo: [new Blob([await fixture('too-big.jpg')], { type: 'image/jpeg' }), 'too-big.jpg'] }),
  );
  assert.equal(res.status, 413);
  assert.equal((await res.json()).error.code, 'PAYLOAD_TOO_LARGE');
  assert.deepEqual(await fs.readdir(app.photosDir), []);
});

test('PUT /inventory is 405 with Allow', async () => {
  const res = await fetch(`${app.url}/inventory`, { method: 'PUT' });
  assert.equal(res.status, 405);
  assert.equal(res.headers.get('allow'), 'GET, HEAD, POST');
});

test('multipart without a boundary is a 400', async () => {
  const res = await fetch(`${app.url}/inventory`, {
    method: 'POST',
    headers: { 'Content-Type': 'multipart/form-data' },
    body: 'x',
  });
  assert.equal(res.status, 400);
  assertValidation(await res.json());
});

test('truncated multipart body is a 400', async () => {
  const res = await fetch(`${app.url}/inventory`, {
    method: 'POST',
    headers: { 'Content-Type': 'multipart/form-data; boundary=XYZ' },
    body: '--XYZ\r\nContent-Disposition: form-data; name="name"\r\n\r\nabc',
  });
  assert.equal(res.status, 400);
  assertValidation(await res.json());
});
