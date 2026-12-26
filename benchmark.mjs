/**
 * Reproducible synthetic matched-window ablation (not a staff study).
 * Run: node benchmark.mjs
 * No packages, services, network access, or randomized sampling are needed.
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import matcher from './public/match.js';

const { plan, handoffWindows } = matcher;
const validRun = n => typeof n === 'number' && Number.isInteger(n) && n >= 1 && n <= 1440;
const minute = s => Number(s.slice(0, 2)) * 60 + Number(s.slice(3));
const time = n => `${Math.floor(n / 60)}`.padStart(2, '0') + ':' + `${n % 60}`.padStart(2, '0');

const releaseAllowed = (window, review = minute(window.now)) => {
  if (window.release === 'cancel') return true;
  return window.release === 'absent' && review >= minute(window.start) + window.grace;
};

// The reference consumes each required occupied minute and counts those at or
// beyond the protected hard stop; it imports no production calculation helpers.
function occupancy(window, ticket, review = minute(window.now)) {
  const stop = minute(window.end);
  let cursor = review, overrun = 0;
  for (const phase of [window.setup, ticket.run, window.clean]) {
    for (let tick = 0; tick < phase; tick++) {
      if (cursor >= stop) overrun++;
      cursor++;
    }
  }
  return { finish: cursor, overrun };
}

function independentDecision(window, tickets, review = minute(window.now)) {
  if (!releaseAllowed(window, review)) return { ticket: null, hold: true };
  for (const ticket of tickets) {
    if (ticket.ready !== true || !validRun(ticket.run)) continue;
    if (occupancy(window, ticket, review).overrun === 0) return { ticket: ticket.id, hold: false };
  }
  return { ticket: null, hold: false };
}

/** Deliberate ablation: same authorization, readiness and arrival order,
 * but compare the job's run duration alone with the calendar gap.
 * This is not a claim about actual staff, or any competitor's product. */
export function calendarOnly(window, tickets) {
  const now = minute(window.now), stop = minute(window.end);
  if (!releaseAllowed(window, now)) return { ticket: null, hold: true };
  for (const ticket of tickets) {
    if (ticket.ready !== true || !validRun(ticket.run)) continue;
    if (now + ticket.run <= stop) return { ticket: ticket.id, hold: false };
  }
  return { ticket: null, hold: false };
}

function benchshareDecision(window, tickets) {
  const r = plan(window, tickets);
  if (r.error) throw new Error('Benchmark windows must be valid');
  return { decision: { ticket: r.pick?.id ?? null, hold: Boolean(r.hold) }, finish: r.finish };
}

function referenceFrontier(window, tickets) {
  const now = minute(window.now), stop = minute(window.end);
  // The production rehearsal is intentionally unavailable when the current
  // decision is held or has no candidate. Do not model future release authority.
  if (independentDecision(window, tickets).ticket === null) return [];
  const ranges = [];
  for (let review = now; review < stop; review++) {
    const { ticket } = independentDecision(window, tickets, review);
    const last = ranges.at(-1);
    if (last && last.ticket === ticket) {
      last.through = time(review);
      last.length++;
    } else ranges.push({ ticket, from: time(review), through: time(review), start: review - now, length: 1 });
  }
  return ranges;
}

function metrics() {
  return {
    offers: 0, validOffers: 0, invalidOffers: 0, unsupportedReleases: 0,
    unreadiedOrInvalidEstimates: 0, hardStopOverruns: 0, nominalOverrunMinutes: 0,
    maximumNominalOverrunMinutes: 0, exactFirstFitDecisions: 0,
    offersWhenNoFeasibleCandidate: 0, holds: 0, noCandidate: 0,
  };
}

function evaluate(m, window, tickets, decision, expected) {
  if (decision.ticket === expected.ticket && decision.hold === expected.hold) m.exactFirstFitDecisions++;
  if (decision.hold) m.holds++;
  if (decision.ticket === null) {
    if (!decision.hold) m.noCandidate++;
    return;
  }
  m.offers++;
  const ticket = tickets.find(t => t.id === decision.ticket);
  const gateInvalid = !releaseAllowed(window);
  const readyInvalid = !ticket || ticket.ready !== true || !validRun(ticket.run);
  const overrun = readyInvalid ? 0 : occupancy(window, ticket).overrun;
  if (gateInvalid) m.unsupportedReleases++;
  if (readyInvalid) m.unreadiedOrInvalidEstimates++;
  if (overrun > 0) {
    m.hardStopOverruns++;
    m.nominalOverrunMinutes += overrun;
    m.maximumNominalOverrunMinutes = Math.max(m.maximumNominalOverrunMinutes, overrun);
  }
  if (gateInvalid || readyInvalid || overrun > 0) m.invalidOffers++;
  else m.validOffers++;
  if (expected.ticket === null) m.offersWhenNoFeasibleCandidate++;
}

/** The held/authorized configurations are crossed with every gap, overhead,
 * queue pattern and order. These weights are intentionally artificial, not
 * estimated field frequencies. The same input is applied to each algorithm. */
export function stressMatrix() {
  const cases = [];
  const gapMinutes = [1, 10, 20, 45, 90];
  const allowancePairs = [[0, 0], [2, 3], [5, 5], [15, 10]];
  const releaseCases = [
    { id: 'pending', review: 20, release: 'pending' },
    { id: 'pre-grace', review: 14, release: 'absent' },
    { id: 'confirmed-no-show', review: 15, release: 'absent' },
    { id: 'confirmed-early-release', review: 5, release: 'cancel' },
  ];
  const ready = (id, run) => ({ id, run, ready: true });
  const pending = (id, run) => ({ id, run, ready: false });
  for (const gap of gapMinutes) for (const [setup, clean] of allowancePairs) for (const rel of releaseCases) {
    const short = Math.max(1, Math.floor(gap / 2));
    const capacity = Math.max(1, gap - setup - clean);
    const patterns = [
      ['descending', [ready(1, gap), ready(2, short), ready(3, 1)]],
      ['mixed-checks', [ready(1, 0), pending(2, 1), ready(3, gap + 1), ready(4, short), ready(5, 1)]],
      ['empty', []],
      ['pending-only', [pending(1, gap), pending(2, 1)]],
      ['no-run-fit', [ready(1, gap + 1), ready(2, gap + 10)]],
      ['ascending', [ready(1, 1), ready(2, short), ready(3, gap)]],
      ['at-capacity', [ready(1, capacity), ready(2, capacity + 1), ready(3, 1)]],
    ];
    for (const [pattern, queue] of patterns) {
      // Reversing a nontrivial queue can change the first-fit choice. Avoid
      // duplicating the empty case under a meaningless second ordering.
      for (const [order, tickets] of queue.length > 1 ? [['forward', queue], ['reverse', [...queue].reverse()]] : [['forward', queue]]) {
        cases.push({
          id: `${gap}/${setup}+${clean}/${rel.id}/${pattern}/${order}`,
          window: { start: '10:00', now: time(600 + rel.review), end: time(600 + rel.review + gap), grace: 15, setup, clean, release: rel.release },
          tickets,
        });
      }
    }
  }
  return cases;
}

export function fixtureCases() {
  return JSON.parse(readFileSync(new URL('./pilot-cases.json', import.meta.url), 'utf8'));
}

export function benchmark(cases) {
  const result = {
    windows: cases.length, authorizedWindows: 0, windowsWithFeasibleCandidate: 0,
    calendarOnly: metrics(), benchshare: metrics(),
    ablation: { changedDecisions: 0, overrunOfferReplacedWithValidCandidate: 0, overrunOfferBlocked: 0 },
    zeroAllowanceControl: { windows: 0, changedDecisions: 0 },
    frontier: { windowsChecked: 0, rehearsableWindows: 0, reviewMinutesReconstructed: 0, rangesReconstructed: 0, transitionsReconstructed: 0, mismatches: 0 },
    finishMismatches: 0, fixtureExpectedDecisionMismatches: 0,
  };
  for (const { window, tickets, expected: fixture } of cases) {
    const expected = independentDecision(window, tickets);
    const baseline = calendarOnly(window, tickets), { decision: full, finish } = benchshareDecision(window, tickets);
    const expectedFinish = expected.ticket === null ? null : time(occupancy(window, tickets.find(t => t.id === expected.ticket)).finish);
    if (finish !== expectedFinish) result.finishMismatches++;
    if (!expected.hold) result.authorizedWindows++;
    if (expected.ticket !== null) result.windowsWithFeasibleCandidate++;
    evaluate(result.calendarOnly, window, tickets, baseline, expected);
    evaluate(result.benchshare, window, tickets, full, expected);
    const changed = !isDeepStrictEqual(baseline, full);
    if (changed) result.ablation.changedDecisions++;
    if (window.setup === 0 && window.clean === 0) {
      result.zeroAllowanceControl.windows++;
      if (changed) result.zeroAllowanceControl.changedDecisions++;
    }
    if (baseline.ticket !== null && baseline.ticket !== full.ticket) {
      const candidate = tickets.find(t => t.id === baseline.ticket);
      if (occupancy(window, candidate).overrun > 0) {
        if (full.ticket === null) result.ablation.overrunOfferBlocked++;
        else {
          const alternative = tickets.find(t => t.id === full.ticket);
          if (occupancy(window, alternative).overrun === 0 && !full.hold) result.ablation.overrunOfferReplacedWithValidCandidate++;
        }
      }
    }

    if (fixture) {
      if (fixture.pick !== expected.ticket || fixture.hold !== expected.hold || fixture.finish !== expectedFinish) result.fixtureExpectedDecisionMismatches++;
    }

    const ranges = referenceFrontier(window, tickets);
    const actual = handoffWindows(window, tickets);
    result.frontier.windowsChecked++;
    if (ranges.length) {
      result.frontier.rehearsableWindows++;
      result.frontier.reviewMinutesReconstructed += ranges.reduce((n, r) => n + r.length, 0);
      result.frontier.rangesReconstructed += ranges.length;
      result.frontier.transitionsReconstructed += ranges.length - 1;
    }
    if (!isDeepStrictEqual(actual, ranges)) result.frontier.mismatches++;
  }
  return result;
}

export function buildReport() {
  return {
    scope: 'Synthetic matched-window constraint ablation and deterministic frontier reconstruction, not observed staff behavior or actual equipment utilization.',
    baseline: 'Calendar-only earliest ready ticket with run <= end-now; same confirmed-release and readiness gates, no setup/cleanup in selection.',
    verification: 'Each selected job is independently assessed by consuming setup, work and cleanup minute-by-minute. Every setup-start minute of each currently rehearsable legal window is independently enumerated and compressed into inclusive ticket ranges.',
    denominators: 'Offer metrics count selected candidate decisions only; exact-first-fit counts all windows including holds and no-candidate outcomes. Nominal overrun minutes are hypothetical, summed per tested decision, not real delays.',
    corpus: '12 predeclared matched fictional fixtures plus a separate factorial stress matrix crossing gaps, allowances, release states, workload patterns and orders. Empty queues are not doubled. Weights are test-design choices, do not represent event probabilities or field frequency.',
    fixture: benchmark(fixtureCases()),
    stress: benchmark(stressMatrix()),
  };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const report = buildReport();
  console.log(JSON.stringify(report, null, 2));
  if ([report.fixture, report.stress].some(r => r.benchshare.invalidOffers || r.benchshare.exactFirstFitDecisions !== r.windows || r.frontier.mismatches || r.finishMismatches || r.fixtureExpectedDecisionMismatches || r.zeroAllowanceControl.changedDecisions)) process.exitCode = 1;
}
