import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveDevice,
  resolveDevices,
  contextOptionsFor,
  listPresets,
  slugifyDevice,
  PRESETS,
} from '../src/devices.js';

test('resolves presets and aliases', () => {
  const iphone = resolveDevice('iPhone');
  assert.equal(iphone.name, 'iphone');
  assert.deepEqual(iphone.viewport, { width: 393, height: 852 });
  assert.equal(iphone.isMobile, true);
  assert.equal(resolveDevice('mobile').name, 'iphone');
  assert.equal(resolveDevice('android').name, 'pixel');
  assert.equal(resolveDevice('tablet').name, 'ipad');
  assert.equal(resolveDevice('desktop').isMobile, false);
});

test('returns a copy, so callers cannot change the presets', () => {
  const d = resolveDevice('desktop');
  d.viewport.width = 1;
  assert.equal(PRESETS.desktop.viewport.width, 1440);
});

test('parses custom sizes with an optional scale', () => {
  assert.deepEqual(resolveDevice('1280x720').viewport, { width: 1280, height: 720 });
  const retina = resolveDevice('1280x800@2x');
  assert.equal(retina.deviceScaleFactor, 2);
  assert.equal(retina.name, '1280x800@2x');
  assert.throws(() => resolveDevice('20x20'), /out of range/);
  assert.throws(() => resolveDevice('800x600@9x'), /Scale/);
});

test('falls back to Playwright device names', () => {
  const playwrightDevices = {
    'Galaxy S9+': {
      viewport: { width: 320, height: 658 },
      deviceScaleFactor: 4.5,
      isMobile: true,
      hasTouch: true,
      userAgent: 'UA',
    },
  };
  const d = resolveDevice('galaxy s9+', { playwrightDevices });
  assert.equal(d.name, 'galaxy-s9-plus');
  assert.equal(d.userAgent, 'UA');
  assert.throws(() => resolveDevice('nokia 3310', { playwrightDevices }), /Unknown device/);
});

test('resolveDevices splits commas and drops duplicates', () => {
  const list = resolveDevices(['iphone,desktop', 'mobile', 'ipad']);
  assert.deepEqual(
    list.map((d) => d.name),
    ['iphone', 'desktop', 'ipad']
  );
  assert.deepEqual(resolveDevices([]).map((d) => d.name), ['desktop']);
});

test('contextOptionsFor leaves out isMobile for Firefox', () => {
  const d = resolveDevice('pixel');
  assert.equal(contextOptionsFor(d, 'chromium').isMobile, true);
  assert.equal('isMobile' in contextOptionsFor(d, 'firefox'), false);
  assert.equal(contextOptionsFor(resolveDevice('desktop')).userAgent, undefined);
});

test('listPresets and slugifyDevice', () => {
  assert.ok(listPresets().some((p) => p.name === 'desktop-hd' && p.width === 1920));
  assert.equal(slugifyDevice('iPad Pro 11 landscape'), 'ipad-pro-11-landscape');
});
