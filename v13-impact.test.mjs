import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import vm from 'node:vm';

const read = name => readFileSync(new URL('./public/' + name + '.js', import.meta.url), 'utf8');
const ctx = vm.createContext({document: {getElementById: () => ({value: '08:00'})}});
vm.runInContext(read('match') + '\n' + read('desk').split('\nfunction update(')[0], ctx);

const fields = Object.freeze({
  start: '08:00', now: '08:10', end: '08:20', grace: 10, setup: 2, clean: 1, release: 'absent'
});
const ready = (id, run) => ({id, run, ready: true});
const ticketIds = plan => Array.from(plan.slots, slot => slot?.ticket?.id ?? null);
const waitingIds = plan => Array.from(plan.line, ticket => ticket.id);

function decide(options, tickets) {
  const current = ctx.plan(options, tickets);
  current.rows.forEach(Object.freeze);
  Object.freeze(current.rows);
  return Object.freeze(current);
}

test('a one-minute A delay moves the oldest ticket to B with zero net impact', () => {
  const tickets = [ready(1, 12), {id: 2, run: 5, ready: false}, ready(3, 7), ready(4, 11), ready(5, 18)];
  const times = Object.freeze(['08:20', '08:35', '08:35', '08:55']);
  const current = decide(fields, tickets);
  const onTime = ctx.projectGaps(fields, current, times);
  const delayed = ctx.projectGaps(fields, current, times, 'A');

  assert.equal(current.pick.id, 3);
  assert.equal(current.finish, '08:20');
  assert.deepEqual(ticketIds(onTime), [1, 4]);
  assert.deepEqual(ticketIds(delayed), [4, 1]);
  assert.deepEqual(waitingIds(delayed), [2, 5]);
  assert.deepEqual([delayed.run, delayed.count], [30, 3]);
  assert.deepEqual([delayed.run, delayed.count], [onTime.run, onTime.count]);
  assert.deepEqual(Array.from(delayed.slots, slot => [slot.setupAt, slot.to, slot.size]), [
    ['08:21', '08:35', 14],
    ['08:35', '08:55', 20]
  ]);
});

test('delaying B leaves A intact and preserves the skipped ticket ahead of later jobs', () => {
  const tickets = [ready(1, 12), ready(2, 7), ready(3, 10), ready(4, 11), ready(5, 11)];
  const times = Object.freeze(['08:20', '08:33', '08:33', '08:48']);
  const current = decide(fields, tickets);
  const onTime = ctx.projectGaps(fields, current, times, false);
  const delayed = ctx.projectGaps(fields, current, times, 'B');

  assert.deepEqual(ticketIds(onTime), [3, 1]);
  assert.deepEqual(ticketIds(delayed), [3, 4]);
  assert.deepEqual(waitingIds(delayed), [1, 5]);
  assert.deepEqual([delayed.run - onTime.run, delayed.count - onTime.count], [-1, 0]);
  assert.equal(delayed.slots[0].setupAt, '08:20');
  assert.equal(delayed.slots[1].setupAt, '08:34');
  assert.equal(delayed.slots[1].to, '08:48');
  assert.equal(delayed.slots[1].spare, 0);
  assert.deepEqual(ctx.projectGaps(fields, current, times, true), delayed);
});

test('delay applies only to a populated named gap, even when exactly one minute remains', () => {
  const options = Object.freeze({...fields, setup: 0, clean: 0});
  const current = decide(options, [ready(1, 10), ready(2, 1)]);
  const singleGap = ['08:20', '08:21'];

  for (const [index, letter, absent] of [[0, 'A', 'B'], [1, 'B', 'A']]) {
    const times = Object.freeze(index === 0 ? [...singleGap, '', ''] : ['', '', ...singleGap]);
    const onTime = ctx.projectGaps(options, current, times, false);
    const delayed = ctx.projectGaps(options, current, times, letter);

    assert.deepEqual(ctx.projectGaps(options, current, times, absent), onTime);
    assert.equal(delayed.slots[1 - index], null);
    assert.equal(onTime.slots[index].ticket.id, 2);
    assert.deepEqual(ticketIds(delayed), [null, null]);
    assert.equal(delayed.slots[index].size, 0);
    assert.equal(delayed.slots[index].setupAt, delayed.slots[index].to);
    assert.deepEqual([delayed.run, delayed.count], [10, 1]);
    assert.deepEqual(waitingIds(delayed), [2]);
  }
});

function stamp(minute) {
  return new Date(minute * 60_000).toISOString().slice(11, 16);
}

// Work against the original queue and an independent calendar of usable minutes.
function reference(tickets, [setup, clean], currentWindow, windows) {
  const waiting = new Map(tickets.map(job => [job.id, job]));
  function reserve([begin, stop]) {
    const minutes = Array.from({length: stop - begin}, (_, offset) => begin + offset);
    for (const job of waiting.values()) {
      if (job.ready !== true || !Number.isInteger(job.run) || job.run < 1 || job.run > 1440) continue;
      const afterSetup = minutes.slice(setup);
      if (afterSetup.slice(job.run).length < clean || afterSetup.length < job.run) continue;
      waiting.delete(job.id);
      return {ticket: job.id, run: job.run, spare: afterSetup.slice(job.run + clean).length};
    }
    return {ticket: null, run: 0, spare: minutes.length};
  }

  const current = reserve(currentWindow);
  const slots = windows.map(([begin, stop]) => {
    const {ticket, run, spare} = reserve([begin, stop]);
    return {ticket, run, spare, setupAt: stamp(begin), to: stamp(stop), size: stop - begin};
  });
  const scheduled = [current, ...slots].filter(slot => slot.ticket !== null);
  return {
    current: current.ticket,
    slots,
    line: [...waiting.keys()],
    count: scheduled.length,
    run: scheduled.reduce((sum, slot) => sum + slot.run, 0)
  };
}

test('on-time and both delayed plans agree with an independent boundary matrix', t => {
  let checked = 0;
  for (const allowances of [[0, 0], [1, 2], [2, 1]]) {
    const [setup, clean] = allowances;
    const overhead = setup + clean;
    for (const liveRoom of [2, 7, 10]) {
      const liveWindow = [680, 680 + liveRoom + overhead];
      const options = Object.freeze({...fields, now: stamp(liveWindow[0]), end: stamp(liveWindow[1]), setup, clean});
      for (const durations of [[8, 7, 3, 6], [7, 8, 6, 3], [6, 3, 8, 7]]) {
        const tickets = [{id: 1, run: 1, ready: false}, ready(2, 2.5), ...durations.map((run, i) => ready(i + 3, run))];
        const current = decide(options, tickets);
        for (const roomA of [3, 6, 7, 8]) {
          const startA = liveWindow[1], stopA = startA + roomA + overhead;
          for (const roomB of [3, 6, 7, 8]) {
            const startB = stopA, stopB = startB + roomB + overhead;
            const times = Object.freeze([startA, stopA, startB, stopB].map(stamp));
            const scenarios = [
              [false, [[startA, stopA], [startB, stopB]]],
              ['A', [[startA + 1, stopA], [startB, stopB]]],
              ['B', [[startA, stopA], [startB + 1, stopB]]]
            ];
            for (const [delay, windows] of scenarios) {
              const expected = reference(tickets, allowances, liveWindow, windows);
              const actual = ctx.projectGaps(options, current, times, delay);
              const label = JSON.stringify({allowances, liveRoom, durations, roomA, roomB, delay});
              assert.deepEqual({
                current: current.pick?.id ?? null,
                slots: Array.from(actual.slots, ({ticket, spare, setupAt, to, size}) => ({
                  ticket: ticket?.id ?? null, run: ticket?.run ?? 0, spare, setupAt, to, size
                })),
                line: waitingIds(actual),
                count: actual.count,
                run: actual.run
              }, expected, label);
              assert.equal(actual.total, expected.count + ' of ' + tickets.length + ' tickets / ' + expected.run + ' planned run min', label);
              checked++;
            }
          }
        }
      }
    }
  }
  t.diagnostic(checked + ' fictional projections matched the calendar reference.');
});
