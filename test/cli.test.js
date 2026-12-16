import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const bin = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'bin', 'website-screenshot.js');
const cli = (...args) => spawnSync(process.execPath, [bin, ...args], { encoding: 'utf8' });

test('--help prints usage', () => {
  const r = cli('--help');
  assert.equal(r.status, 0);
  assert.match(r.stdout, /Usage/);
  assert.match(r.stdout, /--hide-cookie-banners/);
});

test('--version prints the package version', () => {
  assert.match(cli('--version').stdout, /^\d+\.\d+\.\d+\n$/);
});

test('--list-devices prints the presets', () => {
  const r = cli('--list-devices');
  assert.equal(r.status, 0);
  assert.match(r.stdout, /iphone\s+iPhone 15\s+393x852/);
});

test('usage errors exit with 2', () => {
  const r = cli('example.com', '--format', 'gif');
  assert.equal(r.status, 2);
  assert.match(r.stderr, /--format must be one of/);
  assert.equal(cli().status, 2);
});

test('a missing URL list exits with 2', () => {
  const r = cli('--file', 'does-not-exist.txt');
  assert.equal(r.status, 2);
  assert.match(r.stderr, /Cannot read URL list/);
});
