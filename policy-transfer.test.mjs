import { createRequire } from 'node:module';
import { test } from 'node:test';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { plan } = require('./public/match.js');

// All times, tickets and run/cleanup estimates below are fictional. Only the
// policy boundaries referenced in POLICY-TRANSFER.md came from public guides.
const queue = [
  { id: 1, run: 40, ready: true },
  { id: 2, run: 15, ready: true },
];
const defaults = { start: '14:00', now: '14:15', end: '15:00', grace: 15, setup: 5, clean: 5, release: 'absent' };

test('15-minute release boundary: still hold before grace and independently require staff confirmation', () => {
  assert.match(plan({ ...defaults, now: '14:14' }, queue).hold, /14:15/);
  assert.equal(plan(defaults, queue).pick.id, 2);
  const unconfirmed = plan({ ...defaults, release: 'pending' }, queue);
  assert.match(unconfirmed.hold, /confirm release/);
  assert.equal(unconfirmed.pick, null);
});

test('strictly-more-than-ten-minutes rule: a conservative 11-minute snapshot boundary', () => {
  const fields = { ...defaults, grace: 11 };
  assert.match(plan({ ...fields, now: '14:10' }, queue).hold, /14:11/);
  assert.equal(plan({ ...fields, now: '14:11' }, queue).pick.id, 2);
  // Discretionary release still belongs to staff.
  assert.equal(plan({ ...fields, now: '14:30', release: 'pending' }, queue).pick, null);
});

test('closing-time buffer and protected next booking: earliest staff-entered hard stop wins', () => {
  const fields = { ...defaults, start: '16:45', now: '17:00', end: '17:30', setup: 5, clean: 5 };
  // Fictional workshop closes at 18:00; usage ends at 17:30 by policy.
  const selected = plan(fields, queue);
  assert.equal(selected.pick.id, 2);
  assert.equal(selected.finish, '17:25');
  // Earlier actual appointment takes precedence over the closing cutoff.
  const earlierStop = plan({ ...fields, end: '17:20' }, queue);
  assert.equal(earlierStop.pick, undefined);
  assert.equal(earlierStop.available, 10);
});

test('checkout allowance and appointment-only policy: never create an unauthorized offer', () => {
  const fields = { ...defaults, clean: 15, release: 'pending' };
  const held = plan(fields, queue);
  assert.equal(held.available, 25);
  assert.equal(held.pick, null);
  // Only where local policy independently allows reassignment, after staff
  // confirm the release and all credentials, might the same arithmetic fit.
  const confirmed = plan({ ...fields, release: 'absent' }, queue);
  assert.equal(confirmed.pick.id, 2);
  assert.equal(confirmed.finish, '14:50');
});
