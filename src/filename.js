/**
 * File names for captures.
 *
 * The default template is "{name}-{device}" where {name} is the URL turned
 * into a safe slug (host + path), so
 *   https://www.example.com/blog/post-1?page=2  on  iphone
 * becomes
 *   example.com_blog_post-1_page-2-iphone.png
 *
 * Available placeholders:
 *   {name}    list name if given, otherwise the URL slug
 *   {host}    host name without "www."
 *   {path}    path slug ("home" for /)
 *   {device}  device preset name
 *   {theme}   "light" or "dark"
 *   {index}   1-based position in the URL list, zero padded
 *   {date}    YYYY-MM-DD (local time)
 */

export const DEFAULT_TEMPLATE = '{name}-{device}';

const MAX_SEGMENT = 120;

export function slug(value, fallback = 'page') {
  const s = String(value ?? '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '');
  return (s || fallback).slice(0, MAX_SEGMENT).replace(/[-.]+$/, '') || fallback;
}

/** decodeURIComponent, but a stray % ("/sale-100%") or a non UTF-8 escape is kept as typed. */
function safeDecode(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function urlParts(href) {
  const url = new URL(href);
  if (url.protocol === 'file:') {
    const file = safeDecode(url.pathname.split('/').filter(Boolean).pop() ?? 'file');
    return { host: 'file', path: slug(file.replace(/\.html?$/i, ''), 'file') };
  }
  const host = url.hostname.replace(/^www\./, '') + (url.port ? `-${url.port}` : '');
  const pathBits = url.pathname
    .split('/')
    .filter(Boolean)
    .map((p) => slug(safeDecode(p).replace(/\.(html?|php|aspx?)$/i, '')));
  const query = url.search ? slug(url.search.slice(1).replace(/[=&]/g, '-')) : '';
  const path = [...pathBits, query].filter(Boolean).join('_') || 'home';
  return { host: slug(host, 'site'), path };
}

export function urlSlug(href) {
  const { host, path } = urlParts(href);
  return path === 'home' ? host : `${host}_${path}`;
}

function pad(n, width) {
  return String(n).padStart(width, '0');
}

function today(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1, 2)}-${pad(date.getDate(), 2)}`;
}

/**
 * Build a file name (without folder) for one capture.
 * @param {object} job  { url, name?, device: {name}, dark, index, total }
 * @param {string} ext  "png" | "jpeg" | "pdf"
 */
export function buildFileName(job, ext, template = DEFAULT_TEMPLATE, now = new Date()) {
  const { host, path } = urlParts(job.url);
  const width = String(job.total ?? 1).length;
  const values = {
    name: job.name ? slug(job.name) : urlSlug(job.url),
    host,
    path,
    device: job.device?.name ?? 'desktop',
    theme: job.dark ? 'dark' : 'light',
    index: pad((job.index ?? 0) + 1, Math.max(2, width)),
    date: today(now),
  };
  const unknown = [...template.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).filter((k) => !(k in values));
  if (unknown.length) throw new Error(`Unknown placeholder {${unknown[0]}} in file name template`);
  let base = template.replace(/\{(\w+)\}/g, (_, k) => values[k]);
  // Templates may contain "/" to make sub folders; keep each segment safe.
  base = base
    .split(/[\\/]+/)
    .map((seg) => slug(seg, 'capture'))
    .join('/');
  const extension = ext === 'jpeg' ? 'jpg' : ext;
  return `${base}.${extension}`;
}

/**
 * Make every name in the list unique by adding -2, -3, ... before the
 * extension. Two URLs can slug to the same name (for example with and
 * without "www.").
 */
export function dedupeFileNames(names) {
  const counts = new Map();
  const used = new Set();
  return names.map((n) => {
    const key = n.toLowerCase();
    if (!used.has(key)) {
      used.add(key);
      return n;
    }
    const dot = n.lastIndexOf('.');
    const stem = dot > 0 ? n.slice(0, dot) : n;
    const ext = dot > 0 ? n.slice(dot) : '';
    let i = counts.get(key) ?? 1;
    let candidate;
    do {
      i += 1;
      candidate = `${stem}-${i}${ext}`;
    } while (used.has(candidate.toLowerCase()));
    counts.set(key, i);
    used.add(candidate.toLowerCase());
    return candidate;
  });
}
