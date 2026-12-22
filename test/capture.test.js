/**
 * End to end tests: start a local HTTP server with a fixture page and take
 * real screenshots with Playwright. They are skipped (not failed) when no
 * browser is available, e.g. before "npx playwright install chromium".
 *
 * Set SCREENSHOT_TEST_CHANNEL=chrome to use an installed Google Chrome.
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { readFile, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { takeScreenshots } from '../src/run.js';
import { launchBrowser, isSameSite } from '../src/capture.js';
import { parseCli } from '../src/args.js';
import { decodePng } from './helpers/png.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const bin = path.join(here, '..', 'bin', 'website-screenshot.js');
const channel = process.env.SCREENSHOT_TEST_CHANNEL || undefined;

let skip = false;
try {
  const browser = await launchBrowser({ browser: 'chromium', channel });
  await browser.close();
} catch (err) {
  skip = `no browser available (${String(err.message).split('\n')[0]})`;
}

let server;
let base;
let outDir;

before(async () => {
  const html = await readFile(path.join(here, 'fixtures', 'page.html'));
  server = http.createServer((req, res) => {
    if (req.url === '/missing') {
      res.writeHead(404, { 'content-type': 'text/html' });
      res.end('<!DOCTYPE html><title>Not found</title><h1>404</h1>');
      return;
    }
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(html);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
  outDir = await mkdtemp(path.join(os.tmpdir(), 'website-screenshot-test-'));
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await rm(outDir, { recursive: true, force: true });
});

function opts(argv) {
  const o = parseCli([...argv, '-o', outDir, '--retries', '0']);
  if (channel) o.channel = channel;
  return o;
}

async function png(file) {
  return decodePng(await readFile(path.join(outDir, file)));
}

const isRed = ([r, g, b]) => r > 200 && g < 60 && b < 60;
const isDark = ([r, g, b]) => r < 40 && g < 40 && b < 40;
const isLight = ([r, g, b]) => r > 215 && g > 215 && b > 215;

test('viewport screenshot uses the device size and scale', { skip }, async () => {
  const run = await takeScreenshots(opts([base, '-d', 'iphone,desktop', '-n', 'size-{device}']));
  assert.equal(run.ok, true, JSON.stringify(run.results));
  const phone = await png('size-iphone.png');
  assert.equal(phone.width, 393 * 3);
  assert.equal(phone.height, 852 * 3);
  const desktop = await png('size-desktop.png');
  assert.equal(desktop.width, 1440);
  assert.equal(desktop.height, 900);
  assert.equal(run.results[0].status, 200);
  assert.equal(run.results[0].title, 'Fixture page');
});

test('full page screenshot is taller than the viewport', { skip }, async () => {
  const run = await takeScreenshots(opts([base, '-d', '800x600', '-F', '-n', 'full']));
  assert.equal(run.ok, true);
  const img = await png('full.png');
  assert.equal(img.width, 800);
  assert.ok(img.height > 2400, `height ${img.height}`);
});

test('dark mode emulates prefers-color-scheme', { skip }, async () => {
  await takeScreenshots(opts([base, '-d', '800x600', '--theme', 'both', '-n', 'theme-{theme}']));
  assert.ok(isLight((await png('theme-light.png')).pixel(400, 300)));
  assert.ok(isDark((await png('theme-dark.png')).pixel(400, 300)));
});

test('cookie banners and other elements can be hidden', { skip }, async () => {
  await takeScreenshots(opts([base, '-d', '800x600', '-n', 'banner-shown']));
  await takeScreenshots(opts([base, '-d', '800x600', '-n', 'banner-hidden', '--hide-cookie-banners', '--hide', '.chat-bubble']));
  const shown = await png('banner-shown.png');
  const hidden = await png('banner-hidden.png');
  assert.ok(isRed(shown.pixel(400, 30)), 'banner visible by default');
  assert.ok(!isRed(hidden.pixel(400, 30)), 'banner hidden');
  assert.deepEqual(shown.pixel(790, 590), [0, 255, 0]);
  assert.ok(isLight(hidden.pixel(790, 590)), 'chat bubble hidden');
});

test('--click can dismiss a banner', { skip }, async () => {
  await takeScreenshots(opts([base, '-d', '800x600', '-n', 'clicked', '--click', '#accept']));
  assert.ok(!isRed((await png('clicked.png')).pixel(400, 30)));
});

test('a missing click target is a warning, not a failure', { skip }, async () => {
  const run = await takeScreenshots(opts([base, '-d', '800x600', '-n', 'noclick', '--click', '#nope', '-t', '5s']));
  assert.equal(run.ok, true);
  assert.match(run.results[0].warnings.join(), /click target not found/);
});

test('element screenshot', { skip }, async () => {
  await takeScreenshots(opts([base, '-d', '800x600', '-n', 'element', '--element', '.chat-bubble']));
  const img = await png('element.png');
  assert.equal(img.width, 80);
  assert.equal(img.height, 80);
});

test('PDF and JPEG output', { skip }, async () => {
  const run = await takeScreenshots(opts([base, '-n', 'doc', '--format', 'jpeg', '--quality', '60', '--pdf']));
  assert.deepEqual(run.results[0].files.map((f) => f.file), ['doc.jpg', 'doc.pdf']);
  const pdf = await readFile(path.join(outDir, 'doc.pdf'));
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  const jpg = await readFile(path.join(outDir, 'doc.jpg'));
  assert.equal(jpg.subarray(0, 3).toString('hex'), 'ffd8ff');
});

test('URL list file with names, concurrency and HTTP errors', { skip }, async () => {
  const list = path.join(outDir, 'urls.txt');
  await writeFile(list, `# test list\n${base}/ home\n${base}/about about\n${base}/missing missing\n`);
  const run = await takeScreenshots(opts(['-f', list, '-c', '3', '-d', 'galaxy']));
  assert.equal(run.ok, true);
  assert.deepEqual(
    run.results.map((r) => r.files[0].file),
    ['home-galaxy.png', 'about-galaxy.png', 'missing-galaxy.png']
  );
  assert.deepEqual(run.results[2].warnings, ['HTTP 404']);
});

test('an unreachable URL fails only its own capture', { skip }, async () => {
  const closed = http.createServer();
  await new Promise((r) => closed.listen(0, '127.0.0.1', r));
  const deadUrl = `http://127.0.0.1:${closed.address().port}/`;
  await new Promise((r) => closed.close(r));
  const run = await takeScreenshots(opts([base, deadUrl, '-n', '{index}', '-t', '5s']));
  assert.equal(run.ok, false);
  assert.equal(run.results[0].ok, true);
  assert.equal(run.results[1].ok, false);
  assert.match(run.results[1].error, /ERR_CONNECTION_REFUSED/);
});

test('CLI prints JSON and sets the exit code', { skip }, async () => {
  const run = promisify(execFile);
  const args = [bin, base, '-o', outDir, '-n', 'cli', '--json'];
  if (channel) args.push('--channel', channel);
  const { stdout } = await run(process.execPath, args);
  const parsed = JSON.parse(stdout);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.results[0].files[0].file, 'cli.png');
});

test('--header values go only to the site being captured, not to third-party hosts', { skip }, async () => {
  const seen = [];
  const record = (host) => (req, res) => {
    seen.push({ host, url: req.url, authorization: req.headers.authorization, token: req.headers['x-token'] });
  };
  const thirdParty = http.createServer((req, res) => {
    record('third-party')(req, res);
    res.writeHead(200, { 'content-type': 'image/svg+xml' });
    res.end('<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>');
  });
  await new Promise((r) => thirdParty.listen(0, '127.0.0.1', r));
  const other = `http://127.0.0.1:${thirdParty.address().port}`;
  const site = http.createServer((req, res) => {
    record('site')(req, res);
    if (req.url === '/') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      res.end(`<!DOCTYPE html><title>Headers</title><img src="/own.svg"><img src="${other}/pixel.svg">`);
      return;
    }
    res.writeHead(200, { 'content-type': 'image/svg+xml' });
    res.end('<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>');
  });
  await new Promise((r) => site.listen(0, '127.0.0.1', r));
  try {
    const run = await takeScreenshots(
      opts([`http://127.0.0.1:${site.address().port}/`, '-n', 'headers', '-H', 'Authorization: Bearer secret', '-H', 'X-Token: t1'])
    );
    assert.equal(run.ok, true, JSON.stringify(run.results));
    const own = seen.filter((r) => r.host === 'site');
    const theirs = seen.filter((r) => r.host === 'third-party');
    assert.deepEqual(own.map((r) => r.url).sort(), ['/', '/own.svg']);
    for (const r of own) assert.deepEqual([r.authorization, r.token], ['Bearer secret', 't1'], r.url);
    assert.deepEqual(theirs.map((r) => [r.url, r.authorization, r.token]), [['/pixel.svg', undefined, undefined]]);
  } finally {
    await new Promise((r) => site.close(r));
    await new Promise((r) => thirdParty.close(r));
  }
});

test('isSameSite allows the site and its http/https and www variants only', () => {
  assert.equal(isSameSite('https://example.com/', 'https://example.com/a.css'), true);
  assert.equal(isSameSite('http://example.com/', 'https://www.example.com/'), true);
  assert.equal(isSameSite('https://www.example.com/', 'https://example.com/'), true);
  assert.equal(isSameSite('https://example.com/', 'http://example.com/'), false);
  assert.equal(isSameSite('https://example.com/', 'https://cdn.example.com/x.js'), false);
  assert.equal(isSameSite('https://example.com/', 'https://www.google-analytics.com/g/collect'), false);
  assert.equal(isSameSite('http://127.0.0.1:8000/', 'http://127.0.0.1:5173/'), false);
  assert.equal(isSameSite('https://example.com/', 'data:image/png;base64,AA=='), false);
});
