import { resolveDevices } from './devices.js';
import { readUrlList, collectTargets } from './urls.js';
import { planJobs } from './plan.js';
import { runPool, withRetries } from './pool.js';
import { launchBrowser, captureJob, loadPlaywright } from './capture.js';

/**
 * Take every screenshot described by the options.
 *
 * @param {object} options  output of parseCli (or the same shape built by hand)
 * @param {{ onStart?: Function, onDone?: Function, onRetry?: Function, playwright?: object }} [hooks]
 * @returns {Promise<{ ok: boolean, results: object[], startedAt: string, durationMs: number }>}
 */
export async function takeScreenshots(options, hooks = {}) {
  const started = Date.now();
  const playwright = hooks.playwright ?? (await loadPlaywright());
  const devices = resolveDevices(options.devices ?? [], { playwrightDevices: playwright.devices });

  const listed = options.file ? await readUrlList(options.file) : [];
  const targets = collectTargets(options.urls ?? [], listed);
  if (targets.length === 0) throw new Error('No URLs to capture');

  const jobs = planJobs(targets, devices, {
    theme: options.theme ?? 'light',
    formats: options.formats ?? ['png'],
    outDir: options.outDir ?? 'screenshots',
    nameTemplate: options.nameTemplate,
  });

  const browser = await launchBrowser({ browser: options.browser, channel: options.channel }, playwright);
  let pooled;
  let finished = 0;
  try {
    pooled = await runPool(jobs, options.concurrency ?? 3, async (job, i) => {
      hooks.onStart?.(job, i, jobs.length);
      const t0 = Date.now();
      try {
        const result = await withRetries(
          () => captureJob(browser, job, options),
          options.retries ?? 0,
          (err, attempt) => hooks.onRetry?.(job, err, attempt)
        );
        const done = { ...summary(job), ok: true, ...result, durationMs: Date.now() - t0 };
        hooks.onDone?.(done, finished++, jobs.length);
        return done;
      } catch (err) {
        const failed = { ...summary(job), ok: false, error: cleanError(err), files: [], durationMs: Date.now() - t0 };
        hooks.onDone?.(failed, finished++, jobs.length);
        return failed;
      }
    });
  } finally {
    await browser.close().catch(() => {});
  }

  const results = pooled.map((p) => p.value);
  return {
    ok: results.every((r) => r.ok),
    results,
    startedAt: new Date(started).toISOString(),
    durationMs: Date.now() - started,
  };
}

function summary(job) {
  return {
    url: job.url,
    name: job.name,
    device: job.device.name,
    viewport: `${job.device.viewport.width}x${job.device.viewport.height}`,
    theme: job.dark ? 'dark' : 'light',
  };
}

/** Playwright errors carry a long "Call log"; keep the first useful line. */
export function cleanError(err) {
  const msg = String(err?.message ?? err)
    .split('\n')[0]
    .replace(/^\w+\.\w+:\s*/, '')
    .trim();
  return msg || 'Unknown error';
}
