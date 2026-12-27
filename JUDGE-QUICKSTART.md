# BenchShare — reproduce the decision, not just the demo

**Workplace Efficiency | Planning-only workshop standby desk**

[Open production v11](https://benchshare.amplify.app/) · [MIT source](https://github.com/mahak867/benchshare) · [v11 production manifest](https://github.com/mahak867/benchshare/blob/main/V11-RELEASE-EVIDENCE.json) · [toolkit proof](https://github.com/mahak867/benchshare/blob/main/TOOLKIT-PROOF.md)

## V11 review-only policy comparison

In the live V11 release, expand **Compare queue rules (read-only)** on the default example. Strict ready FIFO makes no offer because T1 is overlong; oldest feasible and max-run both choose T3 (25 minutes). Mark T2 ready after the fictional staff checks: actual oldest feasible becomes T2 (15 minutes), max-run stays T3 (25 minutes) and bypasses one earlier feasible ticket. Inspect the current decision receipt. No alternative commits, changes account state, or authorizes a booking. Review one minute earlier; the comparison disappears because the release is not authorized. Reset before replaying the original walkthrough below. This is a single-window comparison, not utilization or long-run fairness evidence. V11 is active on Amplify.

## See the difference in a suggested 90-second walkthrough

| Action in the fictional desk | Expected result to inspect |
|---|---|
| Open the default vinyl-cutter example. | Staff-confirmed 14:15 release; 45 minutes until the hard stop. T1 is five minutes too long, T2 needs checks, T3 fits. |
| Pin the current recommendation; choose **Hard stop +5 min**. | T1 now fits exactly at 15:05, but original T3 snapshot remains. The change is hypothetical and must be authorized by staff. |
| Rehearse a one-minute delay. | T3 is the preview fallback; actual T1 remains unchanged. |
| Review one minute earlier (14:14). | Hold; a ticket fitting the time does not authorize early release. |
| View receipt text or download decision. | Anonymous input, reasons, and pinned comparisons; no booking or real person is contacted. |
| Load Staged handoffs. | T1 at 14:15; T2 14:16–14:30; T3 14:31–14:45; no fit 14:46–15:04. |

## Replay the engineering evidence (production v11)

From the project root with Node 24:

```sh
node judge-replay.mjs
node --test judge-replay.test.mjs policy-transfer.test.mjs oracle.test.js benchmark.test.mjs
```

Both commands need no npm install, network, AWS credentials, or provider calls. `judge-replay.mjs` generates the comparison report directly from the matcher and fixed synthetic cases. It does not hard-code success counts. Existing `npm test`, `npm run verify:toolkit` and `npm run verify:candidate-v11` have separate scopes; the last two require the documented local skill/build files. The [v7 production inventory](RELEASE-EVIDENCE.json) remains separate from the [v8 candidate inventory](CANDIDATE-EVIDENCE.json) and [v9 candidate inventory](V9-CANDIDATE-EVIDENCE.json).

### One policy decision, three honest alternatives

Of 1,040 independently generated stress windows, **520 held, 296 authorized with no feasible ticket, 224 authorized with a feasible ticket**. The comparison uses identical input for each safe policy, and every policy respects release, staffing checks, setup and cleanup.

| Metric | Strict ready FIFO | BenchShare | Max-run |
|---|---:|---:|---:|
| Valid offers out of 224 feasible windows | 160 | 224 | 224 |
| Feasible-window selection | 71.4% | 100% | 100% |
| Invalid offers | 0 | 0 | 0 |
| Earlier feasible ticket bypass instances | 0 | 0 | 114 |
| Nominal run minutes, summed independent cases | 1,818 | 3,214 | 6,204 |

The 64 additional valid opportunities relative to strict FIFO are a synthetic difference of 40% relative to FIFO's 160. Max-run selects the same number and gains 2,990 nominal run minutes versus BenchShare, but bypasses earlier feasible tickets across 98 windows. The objective is oldest **feasible** order, not maximizing run minutes or proving long-term fairness. The separate intentionally limited calendar-only baseline (no setup/cleanup) overran 134 of 320 offers versus zero of 224 for BenchShare. That baseline is not an actual competitor.

### New envelope and carryover checks

Two 50-ticket cases exercise the app's maximum documented queue. They matched **1,499/1,499** independent preview comparisons and 102 total inclusive ranges, including final no-fit, with unchanged inputs. The 1,439-minute same-day case and 60-minute successive-exact-fit case are deliberately extreme, not actual workshop schedules. Four additional held controls produced no offer or preview.

| Fictional carryover scenario | Strict FIFO | BenchShare | Max-run |
|---|---|---|---|
| 20, 20, 40 minute work capacities, queue L40/S10/M20 | — / — / L | S / M / L | M / S / L |
| Five 15-minute capacities, long L40 + arriving short jobs | 0 offers; L and shorts remain | 5 offers; L remains | 5 offers; L remains |
| 20, 15, 20 minute capacities, A10/B20/C15 | A / — / B | A / C / B | B / C / A |
| Held / pre-grace / confirmed / readiness changed | — / — / R / P | — / — / R / P | — / — / R / P |

45 actual matcher decisions, assessed against an independent reference across the three diverging queue histories, covered 15 chronological synthetic windows per policy. Zero invalid offers. This harness **assumes each offered job completes and removes it**; carryover is evaluation only, not an implemented shared-queue or booking feature. The long job remains unresolved with persistently short gaps. Staff scheduling, actual task duration and user feedback would be needed to study repeated deferral or productivity in practice.

## Release boundary

- Current [v11 production deployment](V11-RELEASE-EVIDENCE.json) `y9ah9vphif`; local ZIP SHA-256 `d1d4c1b55102153cf586775578faacdc7a1f0f5623c3f1200f1ffdfc88291596`. Previous [v9](V9-RELEASE-EVIDENCE.json) remains archived as evidence.
- Archived production v7 deployment `rc1c818pcb`; archive SHA-256 `4421a052839c9139616a470d777b24fef96e893a3b0be5688d4a00d7d59ced89`.
- Matcher tested here: `9496b17235da1837e0a0f9a6d5e4467140367fa9179e9c53d3d14fa98ab282bc` (byte-identical to the separately inspected v7 archive entry). The v11 deployment is active; no remote-byte attestation is claimed. The four archived v7 files are available in [releases/v7](releases/v7/); `npm run verify:production-snapshot` checks them against the original v7 manifest without a build.
- V11 has **71** automated test groups passing in one `npm test` run, including four policy-transfer groups. These include three new judge-replay groups; v9 was verified live on December 27; v8 was not deployed. The original 17,671 independent plan/preview checks are a separate corpus; the new checks are not silently folded into that historical count.
- Refreshed review video uses captured live v9 states and disclosed synthetic narration. Final public video link is not yet available; use the verified public URL after review/publication.
- Existing Basic hosting, overages disabled; no final billing statement verified. Original 87/87 skill files matched their manifest and the pinned upstream tree; the completed 101/101 installation was separately verified December 27. Specific organizer acceptance of manual installation and use proof remains pending.

No staff pilot, field experiment, real-world utilization result, institutional endorsement or automated reservation is claimed.
