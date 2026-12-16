import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCli, parseDuration, splitSelectors, parseHeaders, UsageError } from '../src/args.js';

test('defaults', () => {
  const o = parseCli(['example.com']);
  assert.deepEqual(o.urls, ['example.com']);
  assert.deepEqual(o.formats, ['png']);
  assert.equal(o.theme, 'light');
  assert.equal(o.outDir, 'screenshots');
  assert.equal(o.concurrency, 3);
  assert.equal(o.timeout, 30000);
  assert.equal(o.fullPage, false);
  assert.equal(o.browser, 'chromium');
  assert.equal(o.waitUntil, 'load');
  assert.deepEqual(o.devices, []);
});

test('reads every option', () => {
  const o = parseCli([
    '-f', 'urls.txt', '-d', 'iphone,pixel', '--device', 'desktop', '-F', '--dark',
    '--delay', '2s', '--hide', '#cookie, .chat-widget', '--hide-cookie-banners',
    '--format', 'png,jpg', '--pdf', '--quality', '80', '-c', '5', '-t', '45s',
    '-H', 'Authorization: Bearer abc', '--wait-until', 'networkidle', '-o', 'out',
    '--name', '{index}-{name}', '--click', 'button.accept', '--scroll',
  ]);
  assert.equal(o.file, 'urls.txt');
  assert.deepEqual(o.devices, ['iphone', 'pixel', 'desktop']);
  assert.equal(o.fullPage, true);
  assert.equal(o.theme, 'dark');
  assert.equal(o.delay, 2000);
  assert.deepEqual(o.hide, ['#cookie', '.chat-widget']);
  assert.equal(o.hideCookieBanners, true);
  assert.deepEqual(o.formats, ['png', 'jpeg', 'pdf']);
  assert.equal(o.quality, 80);
  assert.equal(o.concurrency, 5);
  assert.equal(o.timeout, 45000);
  assert.deepEqual(o.headers, { Authorization: 'Bearer abc' });
  assert.equal(o.waitUntil, 'networkidle');
  assert.equal(o.outDir, 'out');
  assert.equal(o.nameTemplate, '{index}-{name}');
  assert.deepEqual(o.click, ['button.accept']);
  assert.equal(o.scroll, true);
});

test('rejects bad values with a usage error', () => {
  const bad = [
    [],
    ['x.com', '--format', 'gif'],
    ['x.com', '--concurrency', '0'],
    ['x.com', '--concurrency', 'many'],
    ['x.com', '--delay', 'soon'],
    ['x.com', '--theme', 'sepia'],
    ['x.com', '--dark', '--theme', 'light'],
    ['x.com', '--pdf', '--browser', 'firefox'],
    ['x.com', '--quality', '80'],
    ['x.com', '--element', 'main', '--full-page'],
    ['x.com', '--pdf-paper', 'B5', '--pdf'],
    ['x.com', '--timeout', '10'],
    ['x.com', '--unknown-flag'],
    ['x.com', '-H', 'no-colon'],
  ];
  for (const argv of bad) {
    assert.throws(() => parseCli(argv), UsageError, `expected a usage error for ${argv.join(' ')}`);
  }
});

test('help, version and list-devices do not need URLs', () => {
  assert.equal(parseCli(['--help']).help, true);
  assert.equal(parseCli(['-v']).version, true);
  assert.equal(parseCli(['--list-devices']).listDevices, true);
});

test('--theme both', () => {
  assert.equal(parseCli(['x.com', '--theme', 'both']).theme, 'both');
});

test('parseDuration', () => {
  assert.equal(parseDuration('1500', '--delay'), 1500);
  assert.equal(parseDuration('250ms', '--delay'), 250);
  assert.equal(parseDuration('1.5s', '--delay'), 1500);
  assert.throws(() => parseDuration('20m', '--delay'));
  assert.throws(() => parseDuration('900s', '--delay'), /10 minutes/);
});

test('splitSelectors keeps commas inside brackets and quotes', () => {
  assert.deepEqual(splitSelectors(['#a, .b', ':is(.c, .d) > p', '[aria-label="a, b"]']), [
    '#a',
    '.b',
    ':is(.c, .d) > p',
    '[aria-label="a, b"]',
  ]);
});

test('parseHeaders', () => {
  assert.deepEqual(parseHeaders(['X-Test: a:b', 'Accept-Language:ur-PK']), {
    'X-Test': 'a:b',
    'Accept-Language': 'ur-PK',
  });
  assert.throws(() => parseHeaders(['Bad Name: x']), /Invalid header name/);
});

test('--pdf adds a PDF next to the default PNG', () => {
  assert.deepEqual(parseCli(['x.com', '--pdf']).formats, ['png', 'pdf']);
  assert.deepEqual(parseCli(['x.com', '--format', 'pdf']).formats, ['pdf']);
  assert.deepEqual(parseCli(['x.com', '--format', 'jpeg', '--pdf']).formats, ['jpeg', 'pdf']);
});
