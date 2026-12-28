import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {createContext, runInContext} from 'node:vm';
import './public/plan.js';

const {parse, compare} = globalThis.BenchPlan;
const sample = 'start,end\n15:15,16:05\n16:15,16:50';

function windowsFor(lengths) {
  let cursor = 0;
  return lengths.map(length => {
    const window = {start: cursor, end: cursor + length};
    cursor = window.end + 1;
    return window;
  });
}

function jobsFor(runs) {
  // IDs run in the opposite order to queue age.
  return runs.map((run, index) => ({id: `T${runs.length - index}`, run}));
}

test('CSV produces ordered same-day minute ranges and accepts adjacent openings', () => {
  const windows = [{start: 915, end: 965}, {start: 975, end: 1010}];
  assert.deepEqual(parse(sample), windows);
  assert.deepEqual(parse(`${sample.replaceAll('\n', '\r\n')}\r\n`), windows);
  assert.deepEqual(parse('start,end\n00:00,00:01\n00:01,23:59\n'), [
    {start: 0, end: 1}, {start: 1, end: 1439}
  ]);
  const rows = Array.from({length: 24}, (_, hour) => {
    const prefix = String(hour).padStart(2, '0');
    return `${prefix}:00,${prefix}:01`;
  });
  assert.equal(parse(['start,end', ...rows].join('\n')).length, 24);
  assert.throws(() => parse(['start,end', ...rows, '23:02,23:03'].join('\n')), /24 openings/);
});

test('CSV rejects malformed, overlapping, descending, overnight and oversized input', () => {
  for (const input of [null, 1, [], new String(sample)]) {
    assert.throws(() => parse(input), /CSV text/);
  }
  for (const input of ['', 'end,start\n15:15,16:05', `\ufeff${sample}`, sample.replace('start', ' start')]) {
    assert.throws(() => parse(input), /start,end/);
  }
  for (const row of ['5:15,16:05', '15:60,16:05', '15:15,24:00', '15:15, 16:05',
    '15:15,16:05,comment', '15:15\t16:05', '15:15,16:05\r', '"15:15","16:05"']) {
    assert.throws(() => parse(`start,end\n${row}`), /HH:MM/, row);
  }
  assert.throws(() => parse('start,end'), /1 to 24/);
  assert.throws(() => parse(`${sample}\n\n`), /HH:MM/);
  assert.throws(() => parse('start,end\n23:59,00:00'), /same day/);
  assert.throws(() => parse('start,end\n01:00,01:00'), /same day/);
  assert.throws(() => parse('start,end\n10:00,11:00\n10:59,12:00'), /previous opening/);
  assert.throws(() => parse('start,end\n10:00,11:00\n08:00,09:00'), /previous opening/);
  assert.throws(() => parse('x'.repeat(4097)), /4096 bytes/);
  assert.throws(() => parse('é'.repeat(2049)), /4096 bytes/);
  assert.throws(() => parse('é'.repeat(2048)), /start,end/);
});

test('compare validates limits, timestamps, anonymous tickets and whole-minute durations', () => {
  const windows = parse(sample);
  const jobs = jobsFor([25, 40]);
  for (const invalid of [null, {}, windowsFor(Array(25).fill(1))]) {
    assert.throws(() => compare(invalid, jobs, 5, 5), /24 openings/);
  }
  for (const invalid of [[null], Array(1), [{start: -1, end: 10}], [{start: 0, end: 1440}],
    [{start: 1.25, end: 10}], [{start: 0, end: '10'}], [{start: 1, end: 1}]]) {
    assert.throws(() => compare(invalid, jobs, 5, 5), /Opening 1/);
  }
  assert.throws(() => compare([windows[1], windows[0]], jobs, 5, 5), /previous opening/);
  for (const invalid of [null, {}, jobsFor(Array(51).fill(1))]) {
    assert.throws(() => compare(windows, invalid, 5, 5), /50 ready jobs/);
  }
  for (const invalid of [[null], Array(1), [{id: 1, run: 25}], [{id: 'T2\n', run: 25}],
    [{id: 'Name', run: 25}], [{id: 'T02', run: 25}]]) {
    assert.throws(() => compare(windows, invalid, 5, 5), /anonymous ticket IDs/);
  }
  assert.throws(() => compare(windows, [jobs[0], {...jobs[0]}], 5, 5), /different ID/);
  for (const run of [0, 1441, -1, NaN, Infinity, 0.5, '25']) {
    assert.throws(() => compare(windows, [{id: 'T2', run}], 5, 5), /run minutes/);
  }
  for (const invalid of [undefined, -1, 121, NaN, 0.5, '5']) {
    assert.throws(() => compare(windows, jobs, invalid, 5), /setup and cleanup/);
    assert.throws(() => compare(windows, jobs, 5, invalid), /setup and cleanup/);
  }
  assert.doesNotThrow(() => compare(windows, [{id: 'T2', run: 1440}], 0, 120));
});

test('the fictional two-opening example improves 25 to 65 run minutes with one bypass', () => {
  const windows = Object.freeze(parse(sample).map(Object.freeze));
  const jobs = Object.freeze([{id: 'T2', run: 25}, {id: 'T3', run: 40}].map(Object.freeze));
  assert.deepEqual(compare(windows, jobs, 5, 5), {
    baseline: {slots: [
      {start: 915, end: 965, id: 'T2', run: 25, bypassed: []},
      {start: 975, end: 1010, id: null, run: 0, bypassed: []}
    ], count: 1, minutes: 25, bypasses: 0},
    optimal: {slots: [
      {start: 915, end: 965, id: 'T3', run: 40, bypassed: ['T2']},
      {start: 975, end: 1010, id: 'T2', run: 25, bypassed: []}
    ], count: 2, minutes: 65, bypasses: 1}
  });
});

test('age resolves ties and bypasses count repeated feasible tickets in queue order', () => {
  const ageTie = compare(windowsFor([5, 5]), jobsFor([5, 5, 5]), 0, 0);
  assert.deepEqual(ageTie.optimal, ageTie.baseline);
  assert.deepEqual(ageTie.optimal.slots.map(slot => slot.id), ['T3', 'T2']);

  const minuteTie = compare(windowsFor([10, 10]), jobsFor([2, 5, 5]), 0, 0);
  assert.deepEqual(minuteTie.optimal.slots.map(slot => slot.id), ['T2', 'T1']);
  assert.deepEqual(minuteTie.optimal.slots.map(slot => slot.bypassed), [['T3'], ['T3']]);
  assert.equal(minuteTie.optimal.bypasses, 2);

  const forced = compare(windowsFor([8, 4, 3]), jobsFor([3, 4, 8, 2]), 0, 0);
  assert.deepEqual(forced.optimal.slots.map(slot => slot.id), ['T2', 'T3', 'T4']);
  assert.deepEqual(forced.optimal.slots.map(slot => slot.bypassed), [['T4', 'T3'], ['T4'], []]);
  assert.equal(forced.optimal.bypasses, 3);
});

test('overhead exhausts short openings and a free opening stays empty when no ticket fits', () => {
  const windows = windowsFor([4, 5, 6, 3]);
  const jobs = jobsFor([2, 1]);
  const result = compare(windows, jobs, 2, 3);
  assert.deepEqual(result.optimal, result.baseline);
  assert.deepEqual(result.optimal.slots.map(slot => slot.id), [null, null, 'T1', null]);
  assert.equal(result.optimal.bypasses, 0);
});

function sequences(limit) {
  const result = [[]];
  let current = [[]];
  for (let length = 1; length <= limit; length += 1) {
    current = current.flatMap(sequence => [1, 2, 3].map(value => [...sequence, value]));
    result.push(...current);
  }
  return result;
}

function exhaustive(windows, jobs, overhead) {
  const candidatePlans = [];
  const chronology = [];
  const used = new Set();
  function visit(index, minutes) {
    if (index === windows.length) {
      candidatePlans.push({
        assignment: [...chronology],
        score: [used.size, minutes, ...jobs.map((_, job) => Number(used.has(job))),
          ...chronology.map(job => jobs.length - job)]
      });
      return;
    }
    const {start, end} = windows[index];
    for (const [job, {run}] of jobs.entries()) {
      if (used.has(job) || start + overhead + run > end) continue;
      used.add(job);
      chronology.push(job);
      visit(index + 1, minutes + run);
      chronology.pop();
      used.delete(job);
    }
    chronology.push(jobs.length);
    visit(index + 1, minutes);
    chronology.pop();
  }
  visit(0, 0);
  candidatePlans.sort((a, b) => {
    const pivot = a.score.findIndex((value, index) => value !== b.score[index]);
    return pivot < 0 ? 0 : b.score[pivot] - a.score[pivot];
  });
  return candidatePlans[0].assignment;
}

function referenceReport(windows, jobs, overhead, assignment) {
  const available = jobs.map((_, index) => index);
  const slots = [];
  for (const [index, {start, end}] of windows.entries()) {
    const canStart = job => start + overhead + jobs[job].run <= end;
    const job = assignment ? assignment[index] : available.find(canStart);
    if (job === undefined || job === jobs.length) {
      slots.push({start, end, id: null, run: 0, bypassed: []});
      continue;
    }
    const bypassed = [];
    for (const older of available) {
      if (older === job) break;
      if (canStart(older)) bypassed.push(jobs[older].id);
    }
    available.splice(available.indexOf(job), 1);
    slots.push({start, end, ...jobs[job], bypassed});
  }
  return {
    slots,
    count: slots.filter(slot => slot.id !== null).length,
    minutes: slots.reduce((total, slot) => total + slot.run, 0),
    bypasses: slots.reduce((total, slot) => total + slot.bypassed.length, 0)
  };
}

test('14,641 small shifts match independent enumeration of all valid assignments', () => {
  let verified = 0;
  const inputs = sequences(4);
  for (const capacities of inputs) {
    for (const runs of inputs) {
      const setup = verified % 2;
      const clean = verified % 3;
      const overhead = setup + clean;
      const windows = windowsFor(capacities.map(capacity => capacity + overhead));
      const jobs = jobsFor(runs);
      const assignment = exhaustive(windows, jobs, overhead);
      assert.deepEqual(compare(windows, jobs, setup, clean), {
        baseline: referenceReport(windows, jobs, overhead),
        optimal: referenceReport(windows, jobs, overhead, assignment)
      }, `lengths ${capacities.join(',')} and runs ${runs.join(',')}`);
      verified += 1;
    }
  }
  assert.equal(verified, 14641);
});

test('fills the full 24-opening, 50-ticket limit deterministically', () => {
  const windows = windowsFor(Array.from({length: 24}, (_, index) => 24 - index));
  const jobs = jobsFor([...Array(26).fill(1), ...Array.from({length: 24}, (_, index) => index + 1)]);
  const result = compare(windows, jobs, 0, 0);
  assert.deepEqual(result, compare(windows, jobs, 0, 0));
  assert.equal(result.baseline.minutes, 24);
  assert.equal(result.optimal.count, 24);
  assert.equal(result.optimal.minutes, 300);
  assert.deepEqual(result.optimal.slots.map(slot => slot.run), windows.map(window => window.end - window.start));
});

test('can run as a classic script and exports only BenchPlan', () => {
  const source = readFileSync(new URL('./public/plan.js', import.meta.url), 'utf8');
  const context = createContext({TextEncoder});
  runInContext(source, context);
  assert.deepEqual(Object.keys(context), ['TextEncoder', 'BenchPlan']);
  assert.deepEqual(Object.keys(context.BenchPlan), ['parse', 'compare']);
  assert.equal(context.BenchPlan.parse(sample).length, 2);
});
