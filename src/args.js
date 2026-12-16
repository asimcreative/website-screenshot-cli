import { parseArgs } from 'node:util';

export const FORMATS = ['png', 'jpeg', 'pdf'];
export const WAIT_UNTIL = ['load', 'domcontentloaded', 'networkidle', 'commit'];
export const BROWSERS = ['chromium', 'firefox', 'webkit'];
export const THEMES = ['light', 'dark', 'both'];

const OPTIONS = {
  file: { type: 'string', short: 'f' },
  device: { type: 'string', short: 'd', multiple: true },
  out: { type: 'string', short: 'o' },
  name: { type: 'string', short: 'n' },
  'full-page': { type: 'boolean', short: 'F' },
  dark: { type: 'boolean' },
  theme: { type: 'string' },
  delay: { type: 'string' },
  'wait-until': { type: 'string' },
  'wait-for': { type: 'string' },
  hide: { type: 'string', multiple: true },
  'hide-cookie-banners': { type: 'boolean' },
  remove: { type: 'string', multiple: true },
  click: { type: 'string', multiple: true },
  css: { type: 'string', multiple: true },
  scroll: { type: 'boolean' },
  'disable-animations': { type: 'boolean' },
  element: { type: 'string' },
  format: { type: 'string', multiple: true },
  pdf: { type: 'boolean' },
  quality: { type: 'string' },
  'omit-background': { type: 'boolean' },
  'pdf-paper': { type: 'string' },
  'pdf-landscape': { type: 'boolean' },
  'pdf-media': { type: 'string' },
  concurrency: { type: 'string', short: 'c' },
  timeout: { type: 'string', short: 't' },
  retries: { type: 'string' },
  browser: { type: 'string', short: 'b' },
  channel: { type: 'string' },
  'user-agent': { type: 'string' },
  header: { type: 'string', short: 'H', multiple: true },
  'ignore-https-errors': { type: 'boolean' },
  json: { type: 'boolean' },
  quiet: { type: 'boolean', short: 'q' },
  'list-devices': { type: 'boolean' },
  help: { type: 'boolean', short: 'h' },
  version: { type: 'boolean', short: 'v' },
};

export class UsageError extends Error {}

function int(value, flag, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  if (value === undefined) return undefined;
  if (!/^\d+$/.test(String(value).trim())) throw new UsageError(`${flag} must be a whole number, got "${value}"`);
  const n = Number(value);
  if (n < min || n > max) throw new UsageError(`${flag} must be between ${min} and ${max}, got ${n}`);
  return n;
}

/** Parse a duration like 1500, "1500ms", "2s" into milliseconds. */
export function parseDuration(value, flag) {
  if (value === undefined) return undefined;
  const m = /^(\d+(?:\.\d+)?)\s*(ms|s)?$/i.exec(String(value).trim());
  if (!m) throw new UsageError(`${flag} must be a duration like 1500, 1500ms or 2s, got "${value}"`);
  const n = Number(m[1]) * (m[2]?.toLowerCase() === 's' ? 1000 : 1);
  if (n > 10 * 60 * 1000) throw new UsageError(`${flag} cannot be more than 10 minutes`);
  return Math.round(n);
}

function oneOf(value, flag, allowed) {
  if (value === undefined) return undefined;
  const v = String(value).toLowerCase();
  if (!allowed.includes(v)) throw new UsageError(`${flag} must be one of ${allowed.join(', ')}, got "${value}"`);
  return v;
}

function splitList(values = []) {
  return values
    .flatMap((v) => String(v).split(','))
    .map((v) => v.trim())
    .filter(Boolean);
}

/** CSS selectors can contain commas, so --hide is only split on top-level commas. */
export function splitSelectors(values = []) {
  const out = [];
  for (const value of values) {
    let depth = 0;
    let quote = null;
    let cur = '';
    for (const ch of String(value)) {
      if (quote) {
        if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'") quote = ch;
      else if (ch === '(' || ch === '[') depth += 1;
      else if (ch === ')' || ch === ']') depth -= 1;
      else if (ch === ',' && depth === 0) {
        if (cur.trim()) out.push(cur.trim());
        cur = '';
        continue;
      }
      cur += ch;
    }
    if (cur.trim()) out.push(cur.trim());
  }
  return out;
}

export function parseHeaders(values = []) {
  const headers = {};
  for (const h of values) {
    const i = h.indexOf(':');
    if (i < 1) throw new UsageError(`--header must look like "Name: value", got "${h}"`);
    const name = h.slice(0, i).trim();
    if (!/^[A-Za-z0-9!#$%&'*+.^_`|~-]+$/.test(name)) throw new UsageError(`Invalid header name "${name}"`);
    headers[name] = h.slice(i + 1).trim();
  }
  return headers;
}

/**
 * Turn argv into a validated options object.
 * @param {string[]} argv  process.argv.slice(2)
 */
export function parseCli(argv) {
  let parsed;
  try {
    parsed = parseArgs({ args: argv, options: OPTIONS, allowPositionals: true, strict: true });
  } catch (err) {
    throw new UsageError(err.message);
  }
  const v = parsed.values;

  let formats = splitList(v.format).map((f) => (f.toLowerCase() === 'jpg' ? 'jpeg' : f.toLowerCase()));
  // --pdf adds a PDF to whatever images were asked for (PNG by default).
  if (formats.length === 0) formats = ['png'];
  if (v.pdf) formats.push('pdf');
  formats = [...new Set(formats)];
  for (const f of formats) oneOf(f, '--format', FORMATS);

  let theme = oneOf(v.theme, '--theme', THEMES) ?? 'light';
  if (v.dark) {
    if (v.theme && theme !== 'dark') throw new UsageError('--dark cannot be combined with --theme ' + theme);
    theme = 'dark';
  }

  const browser = oneOf(v.browser, '--browser', BROWSERS) ?? 'chromium';
  if (formats.includes('pdf') && browser !== 'chromium') {
    throw new UsageError('PDF output needs --browser chromium (Firefox and WebKit cannot print to PDF)');
  }
  if (v.channel && browser !== 'chromium') throw new UsageError('--channel only works with --browser chromium');

  const quality = int(v.quality, '--quality', { min: 0, max: 100 });
  if (quality !== undefined && !formats.includes('jpeg')) {
    throw new UsageError('--quality only applies to --format jpeg');
  }

  const options = {
    urls: parsed.positionals,
    file: v.file,
    devices: splitList(v.device),
    outDir: v.out ?? 'screenshots',
    nameTemplate: v.name,
    fullPage: Boolean(v['full-page']),
    theme,
    delay: parseDuration(v.delay, '--delay') ?? 0,
    waitUntil: oneOf(v['wait-until'], '--wait-until', WAIT_UNTIL) ?? 'load',
    waitFor: v['wait-for'],
    hide: splitSelectors(v.hide),
    hideCookieBanners: Boolean(v['hide-cookie-banners']),
    remove: splitSelectors(v.remove),
    click: v.click ?? [],
    css: v.css ?? [],
    scroll: Boolean(v.scroll),
    disableAnimations: Boolean(v['disable-animations']),
    element: v.element,
    formats,
    quality,
    omitBackground: Boolean(v['omit-background']),
    pdf: {
      format: v['pdf-paper'] ?? 'A4',
      landscape: Boolean(v['pdf-landscape']),
      media: oneOf(v['pdf-media'], '--pdf-media', ['screen', 'print']) ?? 'screen',
    },
    concurrency: int(v.concurrency, '--concurrency', { min: 1, max: 32 }) ?? 3,
    timeout: parseDuration(v.timeout, '--timeout') ?? 30000,
    retries: int(v.retries, '--retries', { min: 0, max: 5 }) ?? 1,
    browser,
    channel: v.channel,
    userAgent: v['user-agent'],
    headers: parseHeaders(v.header),
    ignoreHttpsErrors: Boolean(v['ignore-https-errors']),
    json: Boolean(v.json),
    quiet: Boolean(v.quiet),
    listDevices: Boolean(v['list-devices']),
    help: Boolean(v.help),
    version: Boolean(v.version),
  };

  if (options.element && options.fullPage) {
    throw new UsageError('--element and --full-page cannot be used together');
  }
  if (options.element && formats.includes('pdf')) {
    throw new UsageError('--element cannot be used with PDF output');
  }
  if (!/^(A[0-6]|Letter|Legal|Tabloid|Ledger)$/i.test(options.pdf.format)) {
    throw new UsageError(`--pdf-paper must be A0 to A6, Letter, Legal, Tabloid or Ledger, got "${options.pdf.format}"`);
  }
  if (options.timeout < 1000) throw new UsageError('--timeout must be at least 1s');

  const needsTargets = !options.help && !options.version && !options.listDevices;
  if (needsTargets && options.urls.length === 0 && !options.file) {
    throw new UsageError('Give at least one URL, or a list file with --file');
  }
  return options;
}

export const HELP = `website-screenshot: take screenshots of one or many web pages with Playwright

Usage
  website-screenshot <url...> [options]
  website-screenshot --file urls.txt [options]

Targets
  -f, --file <path>          URL list: one URL per line, optional name after it, # comments
  -d, --device <list>        iphone, iphone-se, iphone-pro-max, pixel, galaxy, ipad,
                             ipad-landscape, laptop, desktop (default), desktop-hd,
                             a size like 1280x720 or 1280x720@2x, or a Playwright device
                             name. Repeat or comma separate for several devices.

Capture
  -F, --full-page            Capture the whole scrollable page, not only the viewport
      --dark                 Emulate prefers-color-scheme: dark
      --theme <t>            light (default), dark or both (one capture per theme)
      --delay <time>         Wait after the page loads, e.g. 1500 or 2s
      --wait-until <event>   load (default), domcontentloaded, networkidle, commit
      --wait-for <selector>  Wait until this element is visible
      --hide <selectors>     Hide elements (visibility: hidden), e.g. "#cookie-banner,.chat"
      --hide-cookie-banners  Hide common cookie consent banners (OneTrust, Cookiebot, ...)
      --remove <selectors>   Remove elements from the layout (display: none)
      --click <selector>     Click an element before capturing, e.g. an "Accept" button
      --css <css>            Extra CSS to inject before capturing
      --scroll               Scroll to the bottom first so lazy images load
      --disable-animations   Stop CSS animations and transitions
      --element <selector>   Capture a single element instead of the page

Output
  -o, --out <dir>            Output folder (default: screenshots)
  -n, --name <template>      File name template (default: {name}-{device}). Placeholders:
                             {name} {host} {path} {device} {theme} {index} {date}
      --format <list>        png (default), jpeg, pdf. Comma separate for several.
      --pdf                  Same as adding pdf to --format
      --quality <0-100>      JPEG quality
      --omit-background      Transparent background for PNG
      --pdf-paper <size>     A4 (default), Letter, Legal, A3, ...
      --pdf-landscape        Landscape PDF pages
      --pdf-media <type>     screen (default, looks like the site) or print

Browser
  -c, --concurrency <n>      Pages captured at the same time (default 3)
  -t, --timeout <time>       Navigation timeout (default 30s)
      --retries <n>          Retries per capture on failure (default 1)
  -b, --browser <name>       chromium (default), firefox or webkit
      --channel <name>       Use an installed browser: chrome, msedge, chrome-beta, ...
      --user-agent <ua>      Override the user agent
  -H, --header <h>           Extra request header "Name: value" (repeatable)
      --ignore-https-errors  Accept self-signed and expired certificates

Other
      --json                 Print results as JSON
  -q, --quiet                Only print errors
      --list-devices         Show the device presets
  -h, --help                 Show this help
  -v, --version              Show the version

Exit codes: 0 all captures saved, 1 some captures failed, 2 usage or browser error.
`;
