import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startTestApp } from './helpers/testApp.js';

let ctx;
before(async () => { ctx = await startTestApp(); });
after(async () => { await ctx.close(); });

test('GET /RegisterForm.html serves the registration form', async () => {
  const res = await fetch(`${ctx.url}/RegisterForm.html`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/html/);
  const body = await res.text();
  assert.match(body, /enctype="multipart\/form-data"/);
  assert.match(body, /action="\/inventory"/);
});

test('GET /SearchForm.html serves the search form', async () => {
  const res = await fetch(`${ctx.url}/SearchForm.html`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/html/);
  const body = await res.text();
  assert.match(body, /action="\/search"/);
  assert.match(body, /name="includePhoto"/);
});

for (const form of ['RegisterForm.html', 'SearchForm.html']) {
  test(`POST /${form} gives 405 with Allow`, async () => {
    const res = await fetch(`${ctx.url}/${form}`, { method: 'POST' });
    assert.equal(res.status, 405);
    assert.equal(res.headers.get('allow'), 'GET, HEAD');
    const body = await res.json();
    assert.equal(body.error.code, 'METHOD_NOT_ALLOWED');
  });
}

test('GET /nope gives 404 NOT_FOUND', async () => {
  const res = await fetch(`${ctx.url}/nope`);
  assert.equal(res.status, 404);
  const body = await res.json();
  assert.equal(body.error.code, 'NOT_FOUND');
  assert.equal(typeof body.error.message, 'string');
});

test('malformed JSON gives 400 VALIDATION_ERROR', async () => {
  const res = await fetch(`${ctx.url}/nope`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{bad',
  });
  assert.equal(res.status, 400);
  assert.equal((await res.json()).error.code, 'VALIDATION_ERROR');
});

test('SearchForm has numeric id input and link to registration form', async () => {
  const body = await (await fetch(`${ctx.url}/SearchForm.html`)).text();
  assert.match(body, /<html lang="uk">/);
  assert.match(body, /<meta charset="utf-8">/);
  assert.match(body, /type="number" min="1"/);
  assert.match(body, /href="\/RegisterForm\.html"/);
  assert.match(body, /Додати посилання на фото/);
});
