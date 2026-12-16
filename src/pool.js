/**
 * Run async tasks with a concurrency limit, keeping results in input order.
 * A failing task does not stop the others: its error is stored in the result.
 *
 * @template T, R
 * @param {T[]} items
 * @param {number} limit
 * @param {(item: T, index: number) => Promise<R>} worker
 * @returns {Promise<({ ok: true, value: R } | { ok: false, error: Error })[]>}
 */
export async function runPool(items, limit, worker) {
  const results = new Array(items.length);
  let next = 0;
  const size = Math.max(1, Math.min(limit, items.length));

  async function lane() {
    while (next < items.length) {
      const i = next++;
      try {
        results[i] = { ok: true, value: await worker(items[i], i) };
      } catch (error) {
        results[i] = { ok: false, error };
      }
    }
  }

  await Promise.all(Array.from({ length: size }, lane));
  return results;
}

/**
 * Call fn, and call it again up to `retries` more times if it throws.
 * onRetry(error, attempt) is called before each new attempt.
 */
export async function withRetries(fn, retries = 0, onRetry = () => {}) {
  let attempt = 0;
  for (;;) {
    try {
      return await fn(attempt);
    } catch (err) {
      if (attempt >= retries) throw err;
      attempt += 1;
      await onRetry(err, attempt);
    }
  }
}
