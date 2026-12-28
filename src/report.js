/** Human readable output for the CLI. */

export function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  // Just under 1 MB rounds to 1024 KB: show it as 1.0 MB instead.
  if (bytes < 1024 * 1024 && Math.round(bytes / 1024) < 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function formatMs(ms) {
  return ms < 1000 ? `${ms}ms` : `${(ms / 1000).toFixed(1)}s`;
}

/** One line per finished capture. */
export function progressLine(result, index, total) {
  const pos = `[${String(index + 1).padStart(String(total).length)}/${total}]`;
  const what = `${result.device} ${result.theme}`;
  if (!result.ok) return `${pos} FAIL  ${what}  ${result.url}\n        ${result.error}`;
  const files = result.files.map((f) => `${f.path} (${formatBytes(f.bytes)})`).join(', ');
  const warn = result.warnings?.length ? `  [${result.warnings.join('; ')}]` : '';
  return `${pos} OK    ${what}  ${result.url} -> ${files} in ${formatMs(result.durationMs)}${warn}`;
}

export function summaryLine(run) {
  const ok = run.results.filter((r) => r.ok);
  const failed = run.results.length - ok.length;
  const files = ok.reduce((n, r) => n + r.files.length, 0);
  const bytes = ok.reduce((n, r) => n + r.files.reduce((m, f) => m + f.bytes, 0), 0);
  let line = `${files} file${files === 1 ? '' : 's'} saved (${formatBytes(bytes)}) from ${run.results.length} capture${run.results.length === 1 ? '' : 's'} in ${formatMs(run.durationMs)}`;
  if (failed) line += `, ${failed} failed`;
  return line;
}

export function devicesTable(presets) {
  const rows = presets.map((p) => [
    p.name,
    p.label,
    `${p.width}x${p.height}`,
    `@${p.scale}x`,
    p.mobile ? 'mobile' : 'desktop',
  ]);
  const head = ['NAME', 'DEVICE', 'VIEWPORT', 'SCALE', 'TYPE'];
  const widths = head.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i].length)));
  return [head, ...rows].map((r) => r.map((c, i) => c.padEnd(widths[i])).join('  ').trimEnd()).join('\n');
}
