import test from 'node:test';
import assert from 'node:assert/strict';
import { detectImageType } from '../src/utils/imageType.js';

const pad = (bytes) => Buffer.concat([Buffer.from(bytes), Buffer.alloc(16)]);

test('detects JPEG', () => {
  assert.deepEqual(detectImageType(pad([0xff, 0xd8, 0xff, 0xe0])), { mime: 'image/jpeg', ext: 'jpg' });
});

test('detects PNG', () => {
  const buf = pad([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.deepEqual(detectImageType(buf), { mime: 'image/png', ext: 'png' });
});

test('detects GIF', () => {
  assert.deepEqual(detectImageType(Buffer.from('GIF89a......')), { mime: 'image/gif', ext: 'gif' });
});

test('detects WebP', () => {
  const buf = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBPVP8 ')]);
  assert.deepEqual(detectImageType(buf), { mime: 'image/webp', ext: 'webp' });
});

test('RIFF that is not WebP is rejected', () => {
  const buf = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WAVEfmt ')]);
  assert.equal(detectImageType(buf), null);
});

test('returns null for text and empty buffers', () => {
  assert.equal(detectImageType(Buffer.from('hello')), null);
  assert.equal(detectImageType(Buffer.alloc(0)), null);
});
