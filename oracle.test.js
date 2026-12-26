'use strict';

// Synthetic differential verification only; not a human pilot or utilization study.
// The reference deliberately consumes each occupied minute instead of using the
// production matcher's capacity arithmetic. It imports no production helpers.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { plan, delayPreview } = require('./public/match.js');

const SEED = 0x42534c31;
const digit = c => c >= '0' && c <= '9';
function readTime(value) {
  if (typeof value !== 'string' || value.length !== 5 || value[2] !== ':' ||
      ![0, 1, 3, 4].every(i => digit(value[i]))) return null;
  const hour = Number(value.slice(0, 2)), min = Number(value.slice(3));
  return hour < 24 && min < 60 ? hour * 60 + min : null;
}
function showTime(value) {
  const hour = Math.trunc(value / 60), min = value - hour * 60;
  return `${hour < 10 ? '0' : ''}${hour}:${min < 10 ? '0' : ''}${min}`;
}
function wholeIn(value, low, high) {
  return typeof value === 'number' && Number.isFinite(value) &&
    Math.trunc(value) === value && low <= value && value <= high;
}

function occupy(start, stop, phases) {
  let finish = start, overflow = 0;
  for (const duration of phases) {
    for (let i = 0; i < duration; i++) {
      if (finish >= stop) overflow++;
      finish++;
    }
  }
  return { finish, overflow };
}

function reference(fields, queue) {
  const a = readTime(fields.start), b = readTime(fields.now), c = readTime(fields.end);
  if ([a, b, c].some(v => v === null) || b < a || c <= b ||
      ![fields.grace, fields.setup, fields.clean].every(v => wholeIn(v, 0, 120))) {
    return { invalid: true };
  }

  let left = 0, graceEnd = a;
  for (let m = b; m < c; m++) left++;
  for (let i = 0; i < fields.grace; i++) graceEnd++;
  let hold = '';
  if (fields.release !== 'cancel') {
    if (fields.release !== 'absent') hold = 'Wait for staff to confirm release.';
    else if (graceEnd >= c) hold = 'Grace period covers the remaining slot.';
    else if (b < graceEnd) hold = 'Keep the reservation until ' + showTime(graceEnd) + '.';
  }

  const overhead = occupy(b, c, [fields.setup, fields.clean]);
  let available = 0;
  if (overhead.overflow) available = -overhead.overflow;
  else for (let m = overhead.finish; m < c; m++) available++;

  const rows = [];
  let pick = hold ? null : undefined, finish = null, latestSetup = null;
  for (const job of queue) {
    let reason, placement;
    if (job.ready !== true) reason = 'Staff checks pending';
    else if (!wholeIn(job.run, 1, 1440)) reason = 'Check estimate';
    else {
      placement = occupy(b, c, [fields.setup, job.run, fields.clean]);
      reason = placement.overflow ? `${placement.overflow} min over` : 'Fits';
    }
    const row = { ...job, reason };
    rows.push(row);
    if (!hold && pick === undefined && placement?.overflow === 0) {
      pick = row;
      finish = showTime(placement.finish);
      let last = c;
      // Walk backwards over cleanup, work and setup; each minute is reserved.
      for (const phase of [fields.clean, job.run, fields.setup]) {
        for (let i = 0; i < phase; i++) last--;
      }
      latestSetup = showTime(last);
    }
  }
  return { left, available, hold, rows, pick, latestSetup, finish };
}

function referenceDelay(fields, jobs, delay) {
  const original = reference(fields, jobs);
  if (!original.pick || !wholeIn(delay, 0, original.left - 1)) return null;
  let cursor = readTime(fields.now);
  for (let i = 0; i < delay; i++) cursor++;
  const now = showTime(cursor), next = reference({ ...fields, now }, jobs);
  return { now, ticket: next.pick?.id ?? null, finish: next.finish };
}

const base = { start: '14:00', now: '14:15', end: '15:00', grace: 15,
  setup: 5, clean: 5, release: 'absent' };
const baseJobs = [{ id: 8, run: 40, ready: true }, { id: 2, run: 15, ready: false },
  { id: 5, run: 25, ready: true }];

function compare(fields, jobs, delays, counts, label) {
  const before = structuredClone({ fields, jobs });
  const expected = reference(fields, jobs), observed = plan(fields, jobs);
  if (expected.invalid) {
    assert.equal(typeof observed.error, 'string', `${label} invalid window rejected`);
    assert.ok(observed.error.length > 0 && !observed.pick, `${label} invalid window cannot offer`);
  } else assert.deepEqual(observed, expected, `${label} plan`);
  counts.plans++;
  for (const d of delays) {
    assert.deepEqual(delayPreview(fields, jobs, d), referenceDelay(fields, jobs, d), `${label} delay ${d}`);
    counts.delays++;
  }
  assert.deepEqual({ fields, jobs }, before, `${label} inputs remain unchanged`);
}

test('independent minute-occupancy oracle: invalid times and allowances', t => {
  const counts = { plans: 0, delays: 0 };
  for (const patch of [
    { start: '24:00' }, { start: '9:00' }, { now: '' }, { now: '14:60' },
    { now: '13:59' }, { now: '15:00' }, { end: '00:01' }, { end: '15:0' },
    { grace: -1 }, { grace: 121 }, { setup: 1.25 }, { setup: Infinity },
    { clean: NaN }, { clean: '5' }, { clean: -1 },
  ]) compare({ ...base, ...patch }, baseJobs, [-1, 0, 1, NaN], counts, JSON.stringify(patch));
  t.diagnostic(`invalid windows: ${counts.plans} plan comparisons, ${counts.delays} preview comparisons`);
});

test('independent minute-occupancy oracle: release rules, queue priority and every boundary minute', t => {
  const counts = { plans: 0, delays: 0 };
  const jobs = [{ id: 9, run: Infinity, ready: true }, { id: 7, run: -1, ready: false },
    { id: 42, run: 0, ready: true }, { id: 3, run: 8, ready: 'true' },
    { id: 20, run: 40, ready: true }, { id: 2, run: 19, ready: true },
    { id: 6, run: 8, ready: true }, { id: 1, run: 1, ready: true }];
  for (const release of ['pending', 'absent', 'cancel', 'unknown']) {
    for (const grace of [0, 15, 60, 120]) {
      for (const now of ['14:00', '14:14', '14:15', '14:59']) {
        const fields = { ...base, release, grace, now };
        const gap = readTime(fields.end) - readTime(fields.now);
        const delays = [-1, ...Array.from({ length: gap + 1 }, (_, i) => i), 0.5, NaN];
        compare(fields, jobs, delays, counts, `${release}/${grace}/${now}`);
      }
    }
  }
  // Actually exercise a sequence of first-fit changes, including a zero-buffer
  // last-minute job, and equivalent scenarios where queue priority is reversed.
  for (const queue of [jobs.slice(4), jobs.slice(4).reverse(), [], [{ id: 10, run: 1, ready: true }]]) {
    for (const fields of [base, { ...base, now: '14:59', setup: 0, clean: 0 },
      { ...base, end: '14:22', setup: 5, clean: 5 }, { ...base, end: '15:05' }]) {
      const gap = readTime(fields.end) - readTime(fields.now);
      compare(fields, queue, Array.from({ length: gap + 1 }, (_, i) => i), counts, 'all minute boundaries');
    }
  }
  t.diagnostic(`release and boundary matrix: ${counts.plans} plan comparisons, ${counts.delays} preview comparisons`);
});

test('independent minute-occupancy oracle: deterministic randomized windows and queue orders', t => {
  let state = SEED >>> 0;
  function rnd(n) {
    state ^= state << 13; state ^= state >>> 17; state ^= state << 5;
    return (state >>> 0) % n;
  }
  const counts = { plans: 0, delays: 0 };
  const malformed = [0, -1, 1.5, NaN, Infinity, 1441, '15'];
  for (let i = 0; i < 1600; i++) {
    const start = rnd(1439), stop = start + 1 + rnd(Math.min(240, 1439 - start));
    const review = start + rnd(stop - start), gap = stop - review;
    const setup = rnd(Math.min(120, gap) + 1), clean = rnd(Math.min(120, gap) + 1);
    const release = ['cancel', 'absent', 'pending'][rnd(3)];
    const fields = { start: showTime(start), now: showTime(review), end: showTime(stop),
      setup, clean, grace: rnd(121), release };
    const jobs = [];
    for (let j = 0, n = rnd(16); j < n; j++) {
      const run = rnd(5) === 0 ? malformed[rnd(malformed.length)] : 1 + rnd(gap + 25);
      jobs.push({ id: j + 1, run, ready: rnd(4) !== 0 });
    }
    // IDs cease to correspond to arrival order after this deterministic shuffle.
    for (let j = jobs.length - 1; j > 0; j--) {
      const k = rnd(j + 1); [jobs[j], jobs[k]] = [jobs[k], jobs[j]];
    }
    // Every fourth case deliberately creates at least one exact-fit/near-fit job
    // in a released window, preventing a random hold-heavy dataset.
    if (i % 4 === 0 && gap >= 1) {
      fields.release = 'cancel'; fields.setup = 0; fields.clean = 0;
      jobs.unshift({ id: 90, run: gap, ready: true });
      if (gap > 1) jobs.push({ id: 91, run: gap - 1, ready: true });
    }
    const delays = [-1, 0, 1, gap - 1, gap, gap + 1, rnd(gap), 0.25];
    compare(fields, jobs, delays, counts, `seed ${SEED.toString(16)} sample ${i}`);
  }
  t.diagnostic(`seed 0x${SEED.toString(16)}: ${counts.plans} plan comparisons, ${counts.delays} preview comparisons`);
});
