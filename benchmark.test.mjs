import assert from 'node:assert/strict';
import { test } from 'node:test';
import { benchmark, buildReport, calendarOnly, fixtureCases, safePolicyComparison, stressMatrix } from './benchmark.mjs';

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

test('all-safe policy controls honor gates and exact-fit, FIFO blocks an overlong head, and max-run ties retain queue order', () => {
  const window = { start: '14:00', now: '14:15', end: '15:00', grace: 15, setup: 5, clean: 5, release: 'absent' };
  const tickets = [{ id: 1, run: 40, ready: true }, { id: 2, run: 1, ready: false },
    { id: 3, run: 0, ready: true }, { id: 4, run: 10, ready: true },
    { id: 5, run: 35, ready: true }, { id: 6, run: 35, ready: true }];
  const result = safePolicyComparison([{ window, tickets }, { window: { ...window, release: 'pending' }, tickets },
    { window: { ...window, now: '14:14' }, tickets }, { window, tickets: [] }]);
  assert.equal(result.authorizedWindows, 2);
  assert.equal(result.authorizedWithReadyValidTicket, 1);
  assert.equal(result.feasibleOpportunityWindows, 1);
  assert.equal(result.strictReadyFifo.offers, 0);
  assert.equal(result.oldestFeasible.validOffers, 1);
  assert.equal(result.oldestFeasible.nominalRunMinutes, 10);
  assert.equal(result.oldestFeasible.earlierReadyValidTicketSkips, 1);
  assert.equal(result.oldestFeasible.earlierFeasibleTicketBypasses, 0);
  assert.equal(result.maxRun.nominalRunMinutes, 35);
  assert.equal(result.maxRun.nominalOccupiedMinutes, 45);
  // If max-run had selected the later equal-size T6, it would also bypass T5.
  assert.equal(result.maxRun.earlierFeasibleTicketBypasses, 1);
  assert.equal(result.maxRun.earlierReadyValidTicketSkips, 2);
  assert.deepEqual(result.tradeoff, { additionalValidOffersVsStrictReadyFifo: 1, maxRunDifferentOfferWindows: 1, maxRunAdditionalNominalRunMinutes: 25 });
});

test('same fixed corpora quantify safe policy trade-off and authorized strata without mutating inputs', () => {
  const cases = stressMatrix(), before = structuredClone(cases);
  const stress = safePolicyComparison(cases), fixture = safePolicyComparison(fixtureCases());
  assert.deepEqual(cases, before);
  const r = buildReport().safePolicyComparison;
  assert.deepEqual(stress, r.stress); assert.deepEqual(fixture, r.fixture);
  for (const result of [stress, fixture]) {
    for (const p of [result.strictReadyFifo, result.oldestFeasible, result.maxRun]) assert.equal(p.invalidOffers, 0);
    assert.equal(result.oldestFeasible.validOffers, result.feasibleOpportunityWindows);
    assert.equal(result.maxRun.validOffers, result.feasibleOpportunityWindows);
    assert.equal(result.oldestFeasible.earlierFeasibleTicketBypasses, 0);
    assert.equal(result.strictReadyFifo.earlierReadyValidTicketSkips, 0);
    assert.equal(result.tradeoff.additionalValidOffersVsStrictReadyFifo, result.oldestFeasible.validOffers - result.strictReadyFifo.validOffers);
    assert.equal(result.tradeoff.maxRunAdditionalNominalRunMinutes, result.maxRun.nominalRunMinutes - result.oldestFeasible.nominalRunMinutes);
    assert.equal(result.tradeoff.maxRunDifferentOfferWindows, result.maxRun.offerWindowsBypassingEarlierFeasibleTicket);
    for (const strata of [result.authorizedStrataByGap, result.authorizedStrataByTotalAllowance]) {
      const values = Object.values(strata);
      for (const [key, count] of [['authorizedWindows', result.authorizedWindows], ['feasibleOpportunityWindows', result.feasibleOpportunityWindows],
        ['strictReadyFifoOffers', result.strictReadyFifo.offers], ['oldestFeasibleOffers', result.oldestFeasible.offers], ['maxRunOffers', result.maxRun.offers]]) {
        assert.equal(values.reduce((sum, s) => sum + s[key], 0), count);
      }
    }
  }
  assert.equal(stress.windows, 1040);
  assert.equal(stress.authorizedWindows, 520);
  assert.equal(stress.authorizedWithReadyValidTicket, 400);
  assert.equal(stress.feasibleOpportunityWindows, 224);
  assert.deepEqual([stress.strictReadyFifo.validOffers, stress.oldestFeasible.validOffers, stress.maxRun.validOffers], [160, 224, 224]);
  assert.deepEqual([stress.strictReadyFifo.nominalRunMinutes, stress.oldestFeasible.nominalRunMinutes, stress.maxRun.nominalRunMinutes], [1818, 3214, 6204]);
  assert.deepEqual([stress.strictReadyFifo.nominalOccupiedMinutes, stress.oldestFeasible.nominalOccupiedMinutes, stress.maxRun.nominalOccupiedMinutes], [2818, 4814, 7804]);
  assert.deepEqual([stress.strictReadyFifo.earlierFeasibleTicketBypasses, stress.oldestFeasible.earlierFeasibleTicketBypasses, stress.maxRun.earlierFeasibleTicketBypasses], [0, 0, 114]);
  assert.deepEqual(stress.tradeoff, { additionalValidOffersVsStrictReadyFifo: 64, maxRunDifferentOfferWindows: 98, maxRunAdditionalNominalRunMinutes: 2990 });
  assert.deepEqual(Object.values(stress.authorizedStrataByGap).map(s => [s.strictReadyFifoOffers, s.oldestFeasibleOffers]), [[14,16],[24,32],[34,48],[44,64],[44,64]]);
  assert.deepEqual(Object.values(stress.authorizedStrataByTotalAllowance).map(s => [s.strictReadyFifoOffers, s.oldestFeasibleOffers]), [[70,80],[40,64],[30,48],[20,32]]);
  assert.deepEqual([fixture.strictReadyFifo.validOffers, fixture.oldestFeasible.validOffers, fixture.maxRun.validOffers], [4, 6, 6]);
  assert.deepEqual([fixture.strictReadyFifo.nominalRunMinutes, fixture.oldestFeasible.nominalRunMinutes, fixture.maxRun.nominalRunMinutes], [96, 145, 145]);
});
