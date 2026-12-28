import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatBytes, formatMs, progressLine, summaryLine } from '../src/report.js';
import { buildInjectedCss } from '../src/capture.js';
import { cleanError } from '../src/run.js';

test('formatBytes and formatMs', () => {
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(2048), '2 KB');
  assert.equal(formatBytes(3.5 * 1024 * 1024), '3.5 MB');
  assert.equal(formatBytes(1024 * 1024 - 1), '1.0 MB');
  assert.equal(formatBytes(1024 * 1024 - 513), '1023 KB');
  assert.equal(formatMs(850), '850ms');
  assert.equal(formatMs(1850), '1.9s');
});

test('progress and summary lines', () => {
  const ok = {
    ok: true, url: 'https://example.com/', device: 'iphone', theme: 'light', durationMs: 1200,
    files: [{ path: 'shots/example.com-iphone.png', bytes: 2048 }], warnings: ['HTTP 404'],
  };
  const bad = { ok: false, url: 'https://down.example/', device: 'desktop', theme: 'dark', error: 'net::ERR_NAME_NOT_RESOLVED', files: [] };
  assert.equal(
    progressLine(ok, 0, 12),
    '[ 1/12] OK    iphone light  https://example.com/ -> shots/example.com-iphone.png (2 KB) in 1.2s  [HTTP 404]'
  );
  assert.match(progressLine(bad, 1, 2), /FAIL {2}desktop dark {2}https:\/\/down\.example\/\n\s+net::ERR_NAME_NOT_RESOLVED/);
  assert.equal(summaryLine({ results: [ok, bad], durationMs: 3000 }), '1 file saved (2 KB) from 2 captures in 3.0s, 1 failed');
});

test('buildInjectedCss combines hide, remove, cookie banners and extra CSS', () => {
  assert.equal(buildInjectedCss({}), '');
  const css = buildInjectedCss({
    hide: ['#a', '.b'],
    remove: ['.ad'],
    hideCookieBanners: true,
    disableAnimations: true,
    css: ['body { font-size: 20px; }'],
  });
  assert.match(css, /#a,\n\.b \{ visibility: hidden !important; \}/);
  assert.match(css, /\.ad \{ display: none !important; \}/);
  assert.match(css, /#onetrust-consent-sdk/);
  assert.match(css, /animation-duration: 0s/);
  assert.match(css, /font-size: 20px/);
});

test('cleanError keeps the first useful line of Playwright errors', () => {
  const err = new Error('page.goto: net::ERR_CONNECTION_REFUSED at http://127.0.0.1:9/\nCall log:\n  - navigating');
  assert.equal(cleanError(err), 'net::ERR_CONNECTION_REFUSED at http://127.0.0.1:9/');
  assert.equal(cleanError(''), 'Unknown error');
});
