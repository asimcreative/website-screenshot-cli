#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { parseCli, HELP, UsageError } from '../src/args.js';
import { takeScreenshots } from '../src/run.js';
import { BrowserMissingError } from '../src/capture.js';
import { listPresets } from '../src/devices.js';
import { progressLine, summaryLine, devicesTable } from '../src/report.js';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

async function main(argv) {
  let options;
  try {
    options = parseCli(argv);
  } catch (err) {
    if (err instanceof UsageError) {
      process.stderr.write(`Error: ${err.message}\nRun "website-screenshot --help" for usage.\n`);
      return 2;
    }
    throw err;
  }

  if (options.help) {
    process.stdout.write(HELP);
    return 0;
  }
  if (options.version) {
    process.stdout.write(`${pkg.version}\n`);
    return 0;
  }
  if (options.listDevices) {
    process.stdout.write(`${devicesTable(listPresets())}\n`);
    return 0;
  }

  const log = options.quiet || options.json ? () => {} : (line) => process.stderr.write(`${line}\n`);

  let run;
  try {
    run = await takeScreenshots(options, {
      onDone: (result, i, total) => {
        if (!result.ok && options.quiet && !options.json) {
          process.stderr.write(`${progressLine(result, i, total)}\n`);
        } else {
          log(progressLine(result, i, total));
        }
      },
      onRetry: (job, err, attempt) => log(`  retry ${attempt} for ${job.url} (${job.device.name}): ${String(err.message).split('\n')[0]}`),
    });
  } catch (err) {
    process.stderr.write(`Error: ${err.message}\n`);
    return 2;
  }

  if (options.json) {
    process.stdout.write(`${JSON.stringify(run, null, 2)}\n`);
  } else if (!options.quiet) {
    process.stdout.write(`${summaryLine(run)}\n`);
  }
  return run.ok ? 0 : 1;
}

main(process.argv.slice(2)).then(
  (code) => {
    process.exitCode = code;
  },
  (err) => {
    if (err instanceof BrowserMissingError) process.stderr.write(`Error: ${err.message}\n`);
    else process.stderr.write(`Unexpected error: ${err.stack ?? err}\n`);
    process.exitCode = 2;
  }
);
