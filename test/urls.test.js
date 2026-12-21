import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeUrl, parseUrlList, collectTargets } from '../src/urls.js';

test('normalizeUrl adds a scheme when it is missing', () => {
  assert.equal(normalizeUrl('example.com'), 'https://example.com/');
  assert.equal(normalizeUrl('  example.com/pricing?x=1 '), 'https://example.com/pricing?x=1');
  assert.equal(normalizeUrl('//cdn.example.com/a'), 'https://cdn.example.com/a');
  assert.equal(normalizeUrl('localhost:3000'), 'http://localhost:3000/');
  assert.equal(normalizeUrl('127.0.0.1:8080/x'), 'http://127.0.0.1:8080/x');
  assert.equal(normalizeUrl('http://example.com'), 'http://example.com/');
});

test('normalizeUrl treats a host name with a port as having no scheme', () => {
  assert.equal(normalizeUrl('example.com:8080'), 'https://example.com:8080/');
  assert.equal(normalizeUrl('mysite.test:8000/about?x=1'), 'https://mysite.test:8000/about?x=1');
  assert.equal(normalizeUrl('LOCALHOST:3000/x'), 'http://localhost:3000/x');
  assert.equal(normalizeUrl('https://example.com:8443/'), 'https://example.com:8443/');
  assert.throws(() => normalizeUrl('mailto:someone@example.com'), /Unsupported URL scheme/);
});

test('normalizeUrl rejects bad input', () => {
  assert.throws(() => normalizeUrl(''), /empty/);
  assert.throws(() => normalizeUrl('javascript:alert(1)'), /Unsupported URL scheme/);
  assert.throws(() => normalizeUrl('ftp://example.com'), /Unsupported/);
  assert.throws(() => normalizeUrl('https://'), /valid URL|no host/);
});

test('parseUrlList reads names, comments and blank lines', () => {
  const list = parseUrlList(
    [
      '# my sites',
      'https://example.com   home',
      '',
      'example.com/pricing pricing # main plans page',
      '   example.org',
    ].join('\r\n')
  );
  assert.deepEqual(list, [
    { url: 'https://example.com/', name: 'home', line: 2 },
    { url: 'https://example.com/pricing', name: 'pricing', line: 4 },
    { url: 'https://example.org/', line: 5 },
  ]);
});

test('parseUrlList keeps # fragments that are part of a URL', () => {
  const [entry] = parseUrlList('https://example.com/docs#install');
  assert.equal(entry.url, 'https://example.com/docs#install');
});

test('parseUrlList accepts CSV with a header row', () => {
  const list = parseUrlList('﻿url,name\n"https://example.com",home\nexample.net,net\n');
  assert.deepEqual(
    list.map((e) => [e.url, e.name]),
    [
      ['https://example.com/', 'home'],
      ['https://example.net/', 'net'],
    ]
  );
});

test('parseUrlList keeps commas, spaces and # inside double quotes', () => {
  const list = parseUrlList(
    [
      'url,name',
      '"https://example.com/maps/@24.86,67.01,12z","Office, Karachi #1"',
      '"https://example.com/a,b"   list-b   # quoted URL, then a name',
      'https://example.com/plans,"Plans ""2027"""',
      'https://example.com/?q="x"',
    ].join('\n')
  );
  assert.deepEqual(
    list.map((e) => [e.url, e.name]),
    [
      ['https://example.com/maps/@24.86,67.01,12z', 'Office, Karachi #1'],
      ['https://example.com/a,b', 'list-b'],
      ['https://example.com/plans', 'Plans "2027"'],
      ['https://example.com/?q=%22x%22', undefined],
    ]
  );
});

test('parseUrlList reports every bad line at once', () => {
  assert.throws(
    () => parseUrlList('example.com\nmailto:a@example.com\nftp://x.example\n'),
    (err) => err.details.length === 2 && /line 2/.test(err.message) && /line 3/.test(err.message)
  );
});

test('collectTargets merges and removes duplicates', () => {
  const t = collectTargets(['example.com', 'https://example.com/'], [
    { url: 'https://example.com/', name: 'home' },
    { url: 'https://example.com/', name: 'home' },
  ]);
  assert.deepEqual(t, [
    { url: 'https://example.com/' },
    { url: 'https://example.com/', name: 'home' },
  ]);
});
