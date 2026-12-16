import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setTimeout as sleep } from 'node:timers/promises';
import { runPool, withRetries } from '../src/pool.js';

test('runPool never runs more than the limit at once and keeps order', async () => {
  let running = 0;
  let peak = 0;
  const results = await runPool([30, 5, 20, 1, 10, 2], 2, async (ms, i) => {
    running += 1;
    peak = Math.max(peak, running);
    await sleep(ms);
    running -= 1;
    return i * 10;
  });
  assert.equal(peak, 2);
  assert.deepEqual(
    results.map((r) => r.value),
    [0, 10, 20, 30, 40, 50]
  );
});

test('runPool stores errors without stopping other tasks', async () => {
  const results = await runPool([1, 2, 3], 3, async (n) => {
    if (n === 2) throw new Error('boom');
    return n;
  });
  assert.equal(results[0].ok, true);
  assert.equal(results[1].ok, false);
  assert.equal(results[1].error.message, 'boom');
  assert.equal(results[2].value, 3);
});

test('runPool handles an empty list', async () => {
  assert.deepEqual(await runPool([], 4, async () => 1), []);
});

test('withRetries retries and then gives up', async () => {
  let calls = 0;
  const seen = [];
  const value = await withRetries(
    async () => {
      calls += 1;
      if (calls < 3) throw new Error(`fail ${calls}`);
      return 'done';
    },
    2,
    (err, attempt) => seen.push([err.message, attempt])
  );
  assert.equal(value, 'done');
  assert.deepEqual(seen, [
    ['fail 1', 1],
    ['fail 2', 2],
  ]);
  await assert.rejects(
    withRetries(async () => {
      throw new Error('always');
    }, 1),
    /always/
  );
});
