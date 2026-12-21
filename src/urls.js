import { readFile } from 'node:fs/promises';

/**
 * Normalise a URL typed by a person: adds https:// when no scheme is given,
 * keeps http(s) and file URLs, rejects anything else.
 */
export function normalizeUrl(input) {
  let raw = String(input ?? '').trim();
  if (!raw) throw new Error('URL is empty');
  if (raw.startsWith('//')) raw = `https:${raw}`;
  // "example.com:8080" and "localhost:3000" look like a scheme to the URL
  // parser, so a host name followed by a port is treated as having no scheme.
  const hostWithPort = /^(localhost|[a-z0-9-]+(\.[a-z0-9-]+)+):\d+([/?#]|$)/i.test(raw);
  if (!/^[a-z][a-z0-9+.-]*:/i.test(raw) || hostWithPort) {
    raw = /^(localhost|127\.|\[::1\])/i.test(raw) ? `http://${raw}` : `https://${raw}`;
  }
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`Not a valid URL: ${input}`);
  }
  if (!['http:', 'https:', 'file:'].includes(url.protocol)) {
    throw new Error(`Unsupported URL scheme "${url.protocol}" in ${input}`);
  }
  if (url.protocol !== 'file:' && !url.hostname) throw new Error(`URL has no host: ${input}`);
  return url.href;
}

/**
 * Split one list line into its fields, without the trailing comment. Fields
 * in double quotes are kept whole, so a quoted URL or name can contain
 * commas, spaces and " #" ("" inside quotes is one quote, as in CSV).
 */
function splitFields(line) {
  const quoted = [];
  const masked = line.replace(/(^|[\s,])"((?:[^"]|"")*)"(?=[\s,]|$)/g, (_, before, value) => {
    quoted.push(value.replace(/""/g, '"').trim());
    return `${before}\u0000${quoted.length - 1}\u0000`;
  });
  const bare = masked.replace(/(^|\s)#.*$/, '').trim();
  return (bare.includes(',') ? bare.split(',') : bare.split(/\s+/))
    .map((part) => part.trim().replace(/\u0000(\d+)\u0000/g, (_, i) => quoted[i]))
    .filter(Boolean);
}

/**
 * Parse the text of a URL list file.
 *
 * One URL per line. Blank lines and lines starting with # are ignored, and
 * so is anything after " #" on a line. An optional name can follow the URL,
 * separated by whitespace, and is used for the file name:
 *
 *     https://example.com           home
 *     https://example.com/pricing   pricing   # main plans page
 *
 * CSV exports work too: "url,name" with or without a header row.
 * A URL that contains a comma has to be in double quotes, as spreadsheets
 * write it.
 *
 * @returns {{ url: string, name?: string, line: number }[]}
 */
export function parseUrlList(text) {
  const out = [];
  const errors = [];
  const lines = String(text).replace(/^﻿/, '').split(/\r?\n/);
  lines.forEach((rawLine, i) => {
    const parts = splitFields(rawLine);
    if (parts.length === 0) return;
    if (i === 0 && /^url$/i.test(parts[0])) return; // CSV header
    const [first, name] = parts;
    try {
      const entry = { url: normalizeUrl(first), line: i + 1 };
      if (name) entry.name = name;
      out.push(entry);
    } catch (err) {
      errors.push(`line ${i + 1}: ${err.message}`);
    }
  });
  if (errors.length) {
    const e = new Error(`Invalid entries in URL list:\n  ${errors.join('\n  ')}`);
    e.details = errors;
    throw e;
  }
  return out;
}

export async function readUrlList(file) {
  let text;
  try {
    text = await readFile(file, 'utf8');
  } catch (err) {
    throw new Error(`Cannot read URL list ${file}: ${err.code ?? err.message}`);
  }
  return parseUrlList(text);
}

/** Merge URLs from the command line and the list file, dropping exact duplicates. */
export function collectTargets(cliUrls = [], listEntries = []) {
  const seen = new Set();
  const out = [];
  for (const entry of [...cliUrls.map((u) => ({ url: normalizeUrl(u) })), ...listEntries]) {
    const key = `${entry.url}\u0000${entry.name ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(entry);
  }
  return out;
}
