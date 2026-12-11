import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseArgs } from '../src/cli.js';

const quiet = { writeErr: () => {} };
const expected = { host: '0.0.0.0', port: 8080, photosDir: '/tmp/x' };

test('parses short options', () => {
  const argv = ['node', 's', '-H', '0.0.0.0', '-p', '8080', '-d', '/tmp/x'];
  assert.deepEqual(parseArgs(argv, quiet), expected);
});

test('parses long options', () => {
  const argv = ['node', 's', '--host', '0.0.0.0', '--port', '8080', '--photos-dir', '/tmp/x'];
  assert.deepEqual(parseArgs(argv, quiet), expected);
});

test('fails when a required option is missing', () => {
  const missing = { code: 'commander.missingMandatoryOptionValue' };
  assert.throws(() => parseArgs(['node', 's', '-p', '8080', '-d', '/tmp/x'], quiet), missing);
  assert.throws(() => parseArgs(['node', 's', '-H', 'h', '-d', '/tmp/x'], quiet), missing);
  assert.throws(() => parseArgs(['node', 's', '-H', 'h', '-p', '8080'], quiet), missing);
});

test('rejects invalid ports', () => {
  const invalid = { code: 'commander.invalidArgument' };
  assert.throws(() => parseArgs(['node', 's', '-H', 'h', '-p', 'abc', '-d', 'd'], quiet), invalid);
  assert.throws(() => parseArgs(['node', 's', '-H', 'h', '-p', '70000', '-d', 'd'], quiet), invalid);
});
