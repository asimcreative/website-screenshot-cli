import { mkdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { contextOptionsFor } from './devices.js';
import { cookieBannerCss } from './cookie-banners.js';

export class BrowserMissingError extends Error {}

const DISABLE_ANIMATIONS_CSS = `*, *::before, *::after {
  animation-duration: 0s !important;
  animation-delay: 0s !important;
  transition-duration: 0s !important;
  transition-delay: 0s !important;
  caret-color: transparent !important;
  scroll-behavior: auto !important;
}\n`;

/** Load Playwright lazily so the pure modules (and --help) work without it. */
export async function loadPlaywright() {
  try {
    return await import('playwright');
  } catch (err) {
    throw new BrowserMissingError(`Playwright is not installed (${err.message}). Run: npm install`);
  }
}

/**
 * Launch the browser engine. Missing browser downloads are turned into a
 * BrowserMissingError with the command that fixes it.
 */
export async function launchBrowser({ browser = 'chromium', channel } = {}, playwright) {
  const pw = playwright ?? (await loadPlaywright());
  const type = pw[browser];
  if (!type) throw new BrowserMissingError(`Unknown browser engine "${browser}"`);
  try {
    return await type.launch({ headless: true, ...(channel ? { channel } : {}) });
  } catch (err) {
    const msg = String(err.message);
    if (/Executable doesn't exist|install|not found|Chromium distribution/i.test(msg)) {
      const hint = channel
        ? `The "${channel}" browser was not found on this computer.`
        : `Playwright's ${browser} is not downloaded yet. Run: npx playwright install ${browser}` +
          (browser === 'chromium' ? '\nOr use a browser you already have: --channel chrome (or msedge)' : '');
      throw new BrowserMissingError(hint);
    }
    throw err;
  }
}

/**
 * True when url belongs to the same site as siteUrl, so custom headers such
 * as Authorization may be sent to it: the same origin, or the usual redirect
 * targets of a URL (http to https, with or without "www.") on the default
 * ports. Never from https down to http.
 */
export function isSameSite(siteUrl, url) {
  let a;
  let b;
  try {
    a = new URL(siteUrl);
    b = new URL(url);
  } catch {
    return false;
  }
  if (a.origin === b.origin) return true;
  if (a.port || b.port || (a.protocol === 'https:' && b.protocol === 'http:')) return false;
  const bare = (host) => host.replace(/^www\./, '');
  return bare(a.hostname) === bare(b.hostname);
}

/**
 * Send the --header values only to the site being captured. The browser adds
 * them to every request (extraHTTPHeaders, which keeps the browser's own rules
 * for redirects and cookies), so they are removed again from requests to
 * other hosts: analytics, fonts, CDNs and other third parties
 * must never see an Authorization header or a token. User-Agent is kept, as
 * removing it would send no User-Agent at all.
 */
async function limitHeadersToSite(context, siteUrl, headers) {
  const names = Object.keys(headers)
    .map((name) => name.toLowerCase())
    .filter((name) => name !== 'user-agent');
  if (!names.length) return;
  await context.route('**/*', (route, request) => {
    if (isSameSite(siteUrl, request.url())) return route.continue();
    const stripped = { ...request.headers() };
    for (const name of names) stripped[name] = undefined;
    return route.continue({ headers: stripped });
  });
}

/** Build the CSS that is injected before capturing. */
export function buildInjectedCss(options) {
  let css = '';
  if (options.hide?.length) css += `${options.hide.join(',\n')} { visibility: hidden !important; }\n`;
  if (options.remove?.length) css += `${options.remove.join(',\n')} { display: none !important; }\n`;
  if (options.hideCookieBanners) css += cookieBannerCss();
  if (options.disableAnimations) css += DISABLE_ANIMATIONS_CSS;
  for (const extra of options.css ?? []) css += `${extra}\n`;
  return css;
}

/** Scroll down in steps so lazy loaded images and sections render, then back to the top. */
async function autoScroll(page, timeout) {
  await page.evaluate(async (maxMs) => {
    const started = Date.now();
    const step = Math.max(200, Math.floor(window.innerHeight * 0.8));
    let last = -1;
    while (Date.now() - started < maxMs) {
      window.scrollBy(0, step);
      await new Promise((r) => setTimeout(r, 120));
      const bottom = Math.ceil(window.scrollY + window.innerHeight);
      const height = document.documentElement.scrollHeight;
      if (bottom >= height || window.scrollY === last) break;
      last = window.scrollY;
    }
    window.scrollTo(0, 0);
    await new Promise((r) => setTimeout(r, 120));
  }, Math.min(timeout, 20000));
}

/**
 * Load one page and write every output of the job.
 * @returns {Promise<{status:number|null, title:string, files:{format:string,path:string,file:string,bytes:number}[], warnings:string[]}>}
 */
export async function captureJob(browser, job, options) {
  const browserName = browser.browserType?.().name?.() ?? options.browser ?? 'chromium';
  const contextOptions = {
    ...contextOptionsFor(job.device, browserName),
    colorScheme: job.dark ? 'dark' : 'light',
    bypassCSP: true,
    ignoreHTTPSErrors: Boolean(options.ignoreHttpsErrors),
  };
  if (options.disableAnimations) contextOptions.reducedMotion = 'reduce';
  if (options.userAgent) contextOptions.userAgent = options.userAgent;
  if (options.headers && Object.keys(options.headers).length) contextOptions.extraHTTPHeaders = options.headers;

  const context = await browser.newContext(contextOptions);
  const warnings = [];
  try {
    if (contextOptions.extraHTTPHeaders) await limitHeadersToSite(context, job.url, contextOptions.extraHTTPHeaders);
    const page = await context.newPage();
    page.setDefaultTimeout(options.timeout);
    const response = await page.goto(job.url, { waitUntil: options.waitUntil, timeout: options.timeout });
    const status = response ? response.status() : null;
    if (status && status >= 400) warnings.push(`HTTP ${status}`);

    if (options.waitFor) {
      await page.locator(options.waitFor).first().waitFor({ state: 'visible', timeout: options.timeout });
    }

    for (const selector of options.click ?? []) {
      try {
        await page.locator(selector).first().click({ timeout: Math.min(5000, options.timeout) });
      } catch {
        warnings.push(`click target not found: ${selector}`);
      }
    }

    if (options.scroll) await autoScroll(page, options.timeout);

    const css = buildInjectedCss(options);
    if (css) await page.addStyleTag({ content: css });

    if (options.delay) await page.waitForTimeout(options.delay);

    const files = [];
    for (const out of job.outputs) {
      await mkdir(path.dirname(out.path), { recursive: true });
      if (out.format === 'pdf') {
        await page.emulateMedia({ media: options.pdf?.media ?? 'screen' });
        await page.pdf({
          path: out.path,
          format: options.pdf?.format ?? 'A4',
          landscape: Boolean(options.pdf?.landscape),
          printBackground: true,
        });
        await page.emulateMedia({ media: 'screen' });
      } else {
        const shotOptions = {
          path: out.path,
          type: out.format,
          animations: options.disableAnimations ? 'disabled' : 'allow',
          omitBackground: out.format === 'png' && Boolean(options.omitBackground),
          timeout: options.timeout,
        };
        if (out.format === 'jpeg' && options.quality !== undefined) shotOptions.quality = options.quality;
        if (options.element) {
          await page.locator(options.element).first().screenshot(shotOptions);
        } else {
          await page.screenshot({ ...shotOptions, fullPage: Boolean(options.fullPage) });
        }
      }
      const { size } = await stat(out.path);
      files.push({ format: out.format, file: out.file, path: out.path, bytes: size });
    }

    const title = await page.title().catch(() => '');
    return { status, title, files, warnings };
  } finally {
    await context.close().catch(() => {});
  }
}
