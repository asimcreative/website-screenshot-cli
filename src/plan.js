import path from 'node:path';
import { buildFileName, dedupeFileNames, DEFAULT_TEMPLATE } from './filename.js';

/**
 * Expand targets x devices x themes into capture jobs. One job is one page
 * load; it writes one file per requested format.
 *
 * @param {{url:string,name?:string}[]} targets
 * @param {object[]} devices  resolved devices
 * @param {{theme:'light'|'dark'|'both', formats:string[], outDir:string, nameTemplate?:string}} options
 */
export function planJobs(targets, devices, options, now = new Date()) {
  const themes = options.theme === 'both' ? [false, true] : [options.theme === 'dark'];
  let template = options.nameTemplate || DEFAULT_TEMPLATE;
  // Two themes would write to the same file unless the name says which one.
  if (themes.length > 1 && !template.includes('{theme}')) template += '-{theme}';

  const jobs = [];
  targets.forEach((target, index) => {
    for (const device of devices) {
      for (const dark of themes) {
        jobs.push({
          url: target.url,
          name: target.name,
          index,
          total: targets.length,
          device,
          dark,
          outputs: options.formats.map((format) => ({ format })),
        });
      }
    }
  });

  const names = [];
  for (const job of jobs) {
    for (const out of job.outputs) names.push(buildFileName(job, out.format, template, now));
  }
  const unique = dedupeFileNames(names);
  let i = 0;
  for (const job of jobs) {
    for (const out of job.outputs) {
      out.file = unique[i++];
      out.path = path.join(options.outDir, out.file);
    }
  }
  return jobs;
}
