import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';
import { startTestApp } from './helpers/testApp.js';

const openapiPath = fileURLToPath(new URL('../openapi.yaml', import.meta.url));
const spec = parse(fs.readFileSync(openapiPath, 'utf8'));
const METHODS = ['get', 'post', 'put', 'patch', 'delete'];

let app;

before(async () => {
  app = await startTestApp({ openapiPath });
});
after(() => app.close());

const concretePath = (p) => p.replaceAll('{id}', '1');

test('Swagger UI is served at /api-docs/', async () => {
  const res = await fetch(`${app.url}/api-docs/`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /^text\/html/);
});

test('POST /api-docs/ gives 405 with Allow: GET, HEAD', async () => {
  const res = await fetch(`${app.url}/api-docs/`, { method: 'POST' });
  assert.equal(res.status, 405);
  assert.equal(res.headers.get('allow'), 'GET, HEAD');
  assert.equal((await res.json()).error.code, 'METHOD_NOT_ALLOWED');
});

test('spec declares at least the known paths', () => {
  assert.deepEqual(
    Object.keys(spec.paths).sort(),
    ['/RegisterForm.html', '/SearchForm.html', '/inventory', '/inventory/{id}', '/inventory/{id}/photo', '/search'].sort(),
  );
});

for (const path of Object.keys(spec.paths)) {
  test(`${path}: methods missing from the spec give 405 with a matching Allow`, async () => {
    const declared = METHODS.filter((m) => spec.paths[path][m]);
    for (const method of METHODS.filter((m) => !declared.includes(m))) {
      const res = await fetch(`${app.url}${concretePath(path)}`, { method: method.toUpperCase() });
      assert.equal(res.status, 405, `${method.toUpperCase()} ${path}`);
      const allow = res.headers.get('allow').split(',').map((s) => s.trim().toLowerCase());
      for (const m of declared) assert.ok(allow.includes(m), `Allow "${allow}" must include ${m} for ${path}`);
      for (const m of allow.filter((x) => x !== 'head')) assert.ok(declared.includes(m), `Allow lists undeclared ${m} for ${path}`);
      assert.equal((await res.json()).error.code, 'METHOD_NOT_ALLOWED');
    }
  });

  test(`${path}: every declared operation is implemented (not 405/unknown route)`, async () => {
    for (const method of METHODS.filter((m) => spec.paths[path][m])) {
      const url = `${app.url}${concretePath(path)}${path === '/search' ? '?id=1' : ''}`;
      const res = await fetch(url, { method: method.toUpperCase() });
      assert.notEqual(res.status, 405, `${method.toUpperCase()} ${path}`);
      if (res.status === 404) {
        const body = await res.json();
        assert.doesNotMatch(body.error.message, /^Route /, `${method.toUpperCase()} ${path} hits the 404 fallback`);
      }
    }
  });
}
