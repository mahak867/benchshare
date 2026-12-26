import assert from 'node:assert/strict';
import { test } from 'node:test';
import { benchmark, buildReport, calendarOnly, fixtureCases, stressMatrix } from './benchmark.mjs';

test('calendar-only control honors readiness and release but intentionally ignores allowance', () => {
  const fields = { start: '14:00', now: '14:15', end: '15:00', grace: 15,
    setup: 5, clean: 5, release: 'absent' };
  const tickets = [{ id: 1, run: 40, ready: false }, { id: 2, run: 0, ready: true },
    { id: 3, run: 40, ready: true }, { id: 4, run: 25, ready: true }];
  assert.deepEqual(calendarOnly(fields, tickets), { ticket: 3, hold: false });
  assert.deepEqual(calendarOnly({ ...fields, release: 'pending' }, tickets), { ticket: null, hold: true });
  assert.deepEqual(calendarOnly({ ...fields, now: '14:14' }, tickets), { ticket: null, hold: true });
  const result = benchmark([{ window: fields, tickets }]);
  assert.equal(result.calendarOnly.invalidOffers, 1);
  assert.equal(result.calendarOnly.nominalOverrunMinutes, 5);
  assert.equal(result.benchshare.validOffers, 1);
  assert.equal(result.ablation.overrunOfferReplacedWithValidCandidate, 1);
});

test('controlled matrix has immutable reproducible inputs and no divergence in zero-allowance control', () => {
  const cases = stressMatrix();
  assert.deepEqual(cases, stressMatrix());
  assert.equal(cases.length, 1040);
  assert.equal(new Set(cases.map(c => c.id)).size, 1040);
  const control = cases.filter(({ window }) => window.setup === 0 && window.clean === 0);
  assert.equal(control.length, 260);
  const before = structuredClone(control), result = benchmark(control);
  assert.deepEqual(control, before);
  assert.deepEqual(result.zeroAllowanceControl, { windows: 260, changedDecisions: 0 });
  assert.deepEqual(result.calendarOnly, result.benchshare);
});

test('matched fixtures and stress matrix reproduce counts and independent minute frontier', () => {
  const report = buildReport();
  assert.equal(fixtureCases().length, 12);
  for (const r of [report.fixture, report.stress]) {
    assert.equal(r.benchshare.invalidOffers, 0);
    assert.equal(r.calendarOnly.unsupportedReleases, 0);
    assert.equal(r.calendarOnly.unreadiedOrInvalidEstimates, 0);
    assert.equal(r.benchshare.exactFirstFitDecisions, r.windows);
    assert.equal(r.benchshare.validOffers, r.windowsWithFeasibleCandidate);
    assert.equal(r.finishMismatches, 0);
    assert.equal(r.fixtureExpectedDecisionMismatches, 0);
    assert.equal(r.frontier.mismatches, 0);
    assert.equal(r.ablation.changedDecisions, r.ablation.overrunOfferBlocked + r.ablation.overrunOfferReplacedWithValidCandidate);
    assert.equal(r.ablation.changedDecisions, r.calendarOnly.invalidOffers);
  }
  assert.equal(report.fixture.calendarOnly.offers, 8);
  assert.equal(report.fixture.calendarOnly.invalidOffers, 4);
  assert.equal(report.fixture.calendarOnly.nominalOverrunMinutes, 8);
  assert.equal(report.fixture.frontier.reviewMinutesReconstructed, 212);
  assert.equal(report.stress.calendarOnly.offers, 320);
  assert.equal(report.stress.calendarOnly.invalidOffers, 134);
  assert.equal(report.stress.calendarOnly.nominalOverrunMinutes, 1594);
  assert.equal(report.stress.frontier.reviewMinutesReconstructed, 9936);
  assert.equal(report.stress.frontier.transitionsReconstructed, 258);
});
