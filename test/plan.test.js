import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { planJobs } from '../src/plan.js';
import { resolveDevices } from '../src/devices.js';
import { COOKIE_BANNER_SELECTORS, cookieBannerCss } from '../src/cookie-banners.js';

const targets = [{ url: 'https://example.com/' }, { url: 'https://example.com/pricing', name: 'plans' }];

test('one job per target, device and theme', () => {
  const jobs = planJobs(targets, resolveDevices(['iphone,desktop']), {
    theme: 'light',
    formats: ['png'],
    outDir: 'shots',
  });
  assert.equal(jobs.length, 4);
  assert.deepEqual(
    jobs.map((j) => j.outputs[0].file),
    ['example.com-iphone.png', 'example.com-desktop.png', 'plans-iphone.png', 'plans-desktop.png']
  );
  assert.equal(jobs[0].outputs[0].path, path.join('shots', 'example.com-iphone.png'));
  assert.equal(jobs[0].dark, false);
});

test('theme both adds {theme} to the name automatically', () => {
  const jobs = planJobs([targets[0]], resolveDevices(['desktop']), {
    theme: 'both',
    formats: ['png', 'pdf'],
    outDir: 'out',
  });
  assert.equal(jobs.length, 2);
  assert.deepEqual(
    jobs.flatMap((j) => j.outputs.map((o) => o.file)),
    ['example.com-desktop-light.png', 'example.com-desktop-light.pdf', 'example.com-desktop-dark.png', 'example.com-desktop-dark.pdf']
  );
});

test('clashing names get counters', () => {
  const jobs = planJobs(
    [{ url: 'https://example.com/' }, { url: 'https://www.example.com/' }],
    resolveDevices(['desktop']),
    { theme: 'dark', formats: ['jpeg'], outDir: 'o' }
  );
  assert.deepEqual(
    jobs.map((j) => j.outputs[0].file),
    ['example.com-desktop.jpg', 'example.com-desktop-2.jpg']
  );
  assert.equal(jobs[1].dark, true);
});


test('cookie banner CSS covers the main consent platforms', () => {
  for (const s of ['#onetrust-consent-sdk', '#CybotCookiebotDialog', '.cky-consent-container', '#cmplz-cookiebanner-container']) {
    assert.ok(COOKIE_BANNER_SELECTORS.includes(s), s);
  }
  assert.match(cookieBannerCss(), /display: none !important/);
  assert.equal(new Set(COOKIE_BANNER_SELECTORS).size, COOKIE_BANNER_SELECTORS.length);
});
