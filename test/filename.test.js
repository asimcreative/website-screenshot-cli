import { test } from 'node:test';
import assert from 'node:assert/strict';
import { slug, urlParts, urlSlug, buildFileName, dedupeFileNames } from '../src/filename.js';

test('slug keeps names safe for every file system', () => {
  assert.equal(slug('Hello World!'), 'hello-world');
  assert.equal(slug('Café Déjà vu'), 'cafe-deja-vu');
  assert.equal(slug('../../etc/passwd'), 'etc-passwd');
  assert.equal(slug(''), 'page');
  assert.equal(slug('a'.repeat(300)).length, 120);
});

test('urlParts and urlSlug', () => {
  assert.deepEqual(urlParts('https://www.example.com/'), { host: 'example.com', path: 'home' });
  assert.deepEqual(urlParts('https://example.com/blog/post-1.html?page=2'), {
    host: 'example.com',
    path: 'blog_post-1_page-2',
  });
  assert.equal(urlSlug('http://localhost:3000/about'), 'localhost-3000_about');
  assert.equal(urlSlug('https://example.com'), 'example.com');
  assert.equal(urlSlug('file:///tmp/site/Landing%20Page.html'), 'file_landing-page');
});

test('a path with a stray % or a non UTF-8 escape still gives a name', () => {
  assert.equal(urlSlug('https://example.com/shop/sale-100%'), 'example.com_shop_sale-100');
  assert.equal(urlSlug('https://example.com/caf%C3%A9/men%FC'), 'example.com_cafe_men-fc');
  assert.equal(urlSlug('file:///tmp/50%.html'), 'file_50');
});

test('buildFileName fills the default template', () => {
  const job = { url: 'https://www.example.com/pricing', device: { name: 'iphone' }, index: 0, total: 3 };
  assert.equal(buildFileName(job, 'png'), 'example.com_pricing-iphone.png');
  assert.equal(buildFileName({ ...job, name: 'Plans Page' }, 'jpeg'), 'plans-page-iphone.jpg');
});

test('buildFileName supports every placeholder and sub folders', () => {
  const job = { url: 'https://example.com/a', device: { name: 'desktop' }, dark: true, index: 4, total: 120 };
  const now = new Date(2026, 11, 16);
  assert.equal(
    buildFileName(job, 'pdf', '{date}/{index}-{host}-{path}-{theme}-{device}', now),
    '2026-12-16/005-example.com-a-dark-desktop.pdf'
  );
  assert.throws(() => buildFileName(job, 'png', '{nope}'), /Unknown placeholder \{nope\}/);
});

test('buildFileName does not allow escaping the output folder', () => {
  const job = { url: 'https://example.com/', name: '../../secret', device: { name: 'desktop' } };
  assert.equal(buildFileName(job, 'png', '../{name}'), 'capture/secret.png');
});

test('dedupeFileNames adds counters', () => {
  assert.deepEqual(dedupeFileNames(['a.png', 'b.png', 'a.png', 'A.png', 'a-2.png']), [
    'a.png',
    'b.png',
    'a-2.png',
    'A-3.png',
    'a-2-2.png',
  ]);
});
