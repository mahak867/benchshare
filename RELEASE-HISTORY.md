# Earlier BenchShare release notes through V12

Archived for reproducibility. The current run instructions and evidence are in [README.md](README.md). Counts, videos and deployment descriptions below belong to earlier checkpoints.

## V12 review build | What happens to the ticket we skipped?

In the fictional workshop, the first job needs 50 minutes with setup and cleanup. The current window has 45. A shorter job can go now. The staff member still owes the first person a useful answer.

1. Open **public/index.html** locally and mark T2 ready. T2 can run now. T1 keeps its place.
2. Open **Find a later gap**. T3 fits at 15:15, then T1 fits exactly at 16:00. Three jobs total 80 planned run minutes.
3. Click **Delay B by 1 min**. The 16:50 stop stays fixed. T1 no longer fits. Two jobs total 40 planned run minutes. The original offer and receipt stay intact.
4. Download the separate **shift preview**. It lists pending tickets and the time they need. Undo the delay or edit the times to test another shift.

The preview assumes staff can release each future opening and readiness stays unchanged. Staff must check both again. This is a same-day, one-job-per-gap rehearsal with fictional data. It neither reserves time nor ensures every long job will be served. [Reproduce the independent checks](V12-SHIFT.md) or [inspect the local build inventory](V12-CANDIDATE-EVIDENCE.json).

> **V11 production (27 Dec 2026).** The staff-release basis and read-only strict ready FIFO / oldest feasible / max-run comparison are live at the public AWS Amplify URL. [V11 release evidence](V11-RELEASE-EVIDENCE.json) records production deployment `y9ah9vphif` and the reviewed source. The [judge replay](V11-JUDGE-REVIEW.md) explains the policy trade-off.

> Historical V10 design review: [V10 Obsidian Workshop](V10-DESIGN-REVIEW.md) was the undeployed intermediate design; included in V11.

**[Live demo on AWS Amplify](https://benchshare.amplify.app/)** — fictional, browser-only planning desk. No login required.

**[Earlier demo draft (2:11, unlisted)](https://youtu.be/n6edAx30BSE)** - historical UI, disclosed synthetic narration and fictional cases. The matching V11 demo is being prepared for publication; this link is not V11 footage.

> [Previous production v9](V9-RELEASE-EVIDENCE.json) records deployment `3hg22hybh1`. Historical [v7 inventory](RELEASE-EVIDENCE.json) and candidate inventories remain unchanged.

### v9 safety and accessibility

Changing the booking start now clears either kind of previous staff assessment. Changing stations still clears staff assessment and all readiness. Staff must explicitly reconfirm release before any offer can reappear; hypothetical hard-stop adjustments are clearly labeled as a demo and do not make a booking. Each ticket input has an accessible reference to its specific reason, and a single polite status announces a changed reason. Closing an example or reaching the pin limit restores keyboard focus to an appropriate visible control. These checks passed in the actual local browser; the 320px viewport had no horizontal overflow.

Open public/index.html in a modern browser. No installation, login, server, AWS account or internet connection is required. Keep the four public files together. Run `node --test match.test.js desk.test.js` from the project directory with Node 24 to reproduce the logic checks.

## Try a 45-minute gap

The fictional vinyl cutter reservation begins at 14:00. Staff confirm a no-show at 14:15. The next reservation is at 15:00. Five minutes each for setup and cleanup leave 35 minutes for work. T1 needs 40. T2 has pending checks. T3 fits and finishes by 14:50. Press Hard stop +5 min to move the stop to 15:05 and T1 returns to first place. Press Review 1 min earlier to move the snapshot to 14:14 and the reservation stays on hold. Switch machines and readiness clears. Save a text decision locally to inspect the reasoning.

## Scope

This single-device planning tool uses an editable time snapshot. It never checks a live clock, contacts customers, verifies credentials, reserves equipment or operates a machine. Staff must recheck time, authority, local rules and the official schedule before acting. Use only for one same-day window where the host permits reassignment and first-fit order. Use anonymous tickets. Enter setup and cleanup allowances appropriate to all jobs in the queue. Invalid estimates cannot qualify. A job skipped for fit retains its order. Each station change requires fresh checks. The queue holds up to 50 tickets. Reset clears the example edits. Exported files remain on the device.

## Verification

Run npm test and npm run build. The receipt test exercises the browser controller with a simulated download and checks each pinned queue against later changes. View receipt text shows exactly what Download decision exports. Use Pin comparison before changing the hard stop to keep the old queue reasons. Local browser checks covered T3, the T1 extension, grace hold and reset. The live AWS deployment was browser-tested on 26 Dec 2026: initial T3, one-minute overdue cutoff, T1 extension, pinned receipt isolation, grace hold and reset. The refined release was verified live: T3 through 14:25, no fit at 14:26 while the actual recommendation remains T3, and T1 through 14:15 with T3 from 14:16 after extending the hard stop. Human pilot outcomes remain unverified.

## Hosting boundary

Production is deployed on AWS Amplify Gen 3 (us-east-1) via a prebuilt ZIP of `dist`, deployment `y9ah9vphif` (v11; previous v9: `3hg22hybh1`), on Basic with overages disabled. The demo has no backend, database, authentication, external integration, or environment variables. Production and preview access log delivery are off. A separate Vercel preview is not the competition host.

## Astro static build

Edit the layout, components and styles in `src` and run `node check-source.mjs --sync` for the standalone HTML and CSS. The public folder runs offline without installing dependencies. With Node 24 and npm, run `npm ci`, `npm test`, `npm run build`, `npm run verify:v12` and `npm run verify:candidate-v12`. Astro builds dist, which shares the same CSS and matcher with the offline desk. The build minifies the readable controller using the Rolldown version already locked by Astro. Verification checks its exact output, then replays the controller tests on dist. Motion respects device preferences.


## Product-quality comparison workflow (24 Dec)

Inspired by general product patterns in [Cal.com scheduling](https://site.cal.com/scheduling) (availability constraints), [Skedda features](https://www.skedda.com/features) (resource-specific rules) and [Linear priority](https://linear.app/docs/project-priority) (clear queue ordering). BenchShare uses its own purpose-specific layout, wording, colors and assets; it does not reproduce any provider UI.

- Use First fit, Grace period, No workable gap, and Staged handoffs to load clearly fictional examples. These replace current edits, not previously pinned comparisons.
- The queue shows actual specimen ticket counts (waiting, needs staff check, time fits). A fit count under a hold is only a time calculation; it never means staff authorized an offer.
- Pin up to three valid decisions in the current session. Compare the recommendation, review time, hard stop and rationale. Invalid inputs cannot be pinned. Download decision includes current inputs, queue reasons and pinned comparisons. Reset clears the pins; no storage or network integration.
- Custom workshop-focused styling, focus-visible controls, adaptive layout and reduced-motion CSS. The logic remains the same deterministic oldest-ready-fit rule.

## What if setup is delayed?

The desk calculates the last possible setup start for the selected job. Use the slider or Test +11 min to preview the first minute that T3 no longer fits. Move the slider one minute back to test its exact 14:25 cutoff. After Hard stop +5 min, Test +1 min shows T3 while the current recommendation stays T1. These are fictional changes. The preview cannot edit tickets, authorize release, alter the booking or replace the receipt. Changing actual inputs resets the preview; re-entering unchanged values does not. A hold hides it. The first paint marks the exact cutoff on the clock-anchored ruler, and a held receipt distinguishes pending staff checks from time fit.

30 local test groups passed including cutoff, hold, invalid input, and receipt isolation. Astro source parity, build output allowlist, 320px browser view and slider keyboard checks passed. Public deployment and the Basic plan configuration are verified; no human pilot or final billing statement has been verified.


## Pilot and license

The matched A/B case packet (`PILOT.md`, `pilot-cases.json`, `pilot-results-template.csv`) is ready for a consented tabletop exercise. The fixture checks do not constitute pilot data. Original project source is licensed under MIT; third-party dependencies retain their own licenses.

## Complete setup-start handoff rehearsal (release 7)

Load **Staged handoffs**. Three ready jobs require 40, 25 and 10 minutes. The actual 14:15 decision is T1; every possible setup-start minute has a definite first-fit outcome. T1 fits at 14:15, T2 from 14:16 through 14:30, T3 from 14:31 through 14:45, and none fits from 14:46 through 15:04. The range ruler and accessible list expose the whole handoff frontier. Scrubbing does not authorize release, change the actual recommendation, or modify the receipt. The next booking remains the hard stop.

Independent synthetic validation: an independently written minute-occupancy reference checks 1,695 planning calls and 15,976 delay-preview calls (17,671 comparisons total, zero mismatches). The separate frontier tests exercise exact inclusive boundaries and compare every minute of generated queues with a fresh plan. Run npm test or node --test oracle.test.js. The synthetic validation is not a real-world user study and makes no claim about staff time saved or utilization improvement. Local browser confirmed a persisted anonymous text receipt and 320px layout. Live production v7 verified the full handoff example, delay isolation and grace hold.

## Reproducible synthetic constraint ablation

Run `npm run benchmark` (or `node benchmark.mjs`) and `npm test`. The 12 fixed case fixtures and an independent 1,040-window factorial stress matrix use the **same fictional windows and queue order** for both methods. The calendar-only comparator honors staff release and readiness but intentionally omits setup/cleanup from its fit calculation. It is a deliberately limited baseline, not a claim about any staff member, actual booking system or competing product.

| Synthetic stress matrix | Calendar-only baseline | BenchShare |
|---|---:|---:|
| Selected offers | 320 | 224 |
| Offers exceeding protected hard stop | 134 | 0 |
| Exact first-fit / hold / no-candidate outcomes | 906/1040 | 1040/1040 |
| Hypothetical overrun minutes summed across scenarios | 1594 | 0 |

Of the baseline invalid offers, 38 were replaced with valid candidates and 96 correctly blocked. With zero setup/cleanup allowances (260 scenarios), both methods agreed exactly. An independent minute-occupancy reference reconstructed every setup-start minute of the 230 rehearsable windows in both corpora: 10,148 minutes, 498 ranges and 268 transitions, zero mismatches. These designed-case counts are **not** observed workplace outcomes, real equipment utilization, error frequencies or time saved. The 12 fixture cases are separate from the 1,040 stress windows; neither represents a measured real-world distribution.

### Compare three safe priority policies

Using the same synthetic stress corpus, all three policies preserve release, readiness and setup/cleanup allowances. Strict ready FIFO blocks if the first ready, valid job cannot fit; BenchShare chooses the earliest feasible ready job; max-run chooses the longest feasible job (ties in queue order).

| Synthetic 1,040-window corpus | Strict ready FIFO | BenchShare | Max-run |
|---|---:|---:|---:|
| Valid offers | 160 | 224 | 224 |
| Invalid offers | 0 | 0 | 0 |
| Nominal run minutes across independent scenarios | 1,818 | 3,214 | 6,204 |
| Earlier feasible ticket bypass instances | 0 | 0 | 114 |

BenchShare offers 64 additional valid opportunities versus strict ready FIFO without bypassing any **currently feasible** earlier ticket. Max-run also fills every feasible window but changes 98 offers relative to BenchShare and intentionally prioritizes duration over queue order. These are isolated designed scenarios, not measured utilization or fairness over time. Long jobs may still be passed over repeatedly when the available gaps are too short. The application does not recommend a fairness policy for repeated bookings or predict real-world behavior. Run `npm run benchmark` to examine the independently checked fixtures, stress cases, and results stratified by gap and allowances.

52 automated test groups pass in a single npm test run for the deployed v9 build, including three judge-replay and four policy-transfer groups. The archived v7 UI and evidence are preserved; the older video was captured when 30 groups had passed. The earlier 17,671 independent comparisons remain separate software correctness evidence. The tested planner bytes match the v7 archive.

### Judge quickstart and repeatable stress replay

See [JUDGE-QUICKSTART.md](JUDGE-QUICKSTART.md). Run `node judge-replay.mjs` without installing packages or accessing a network. In addition to the existing fixed corpus, it tests two 50-ticket cases (1,439-minute full same-day and 60-minute cutoff envelope), all 1,499 preview minutes against an independent occupancy reference and every inclusive range. Four carryover scenarios exercise 45 actual matcher decisions under three policy histories. The simulation assumes a selected job completes and removes it for the next opportunity; it is not a booking or live queue integration. When no long-enough gap appears, the oldest long job can remain deferred. Use this to understand the priority trade-off, not to claim staff savings or long-term fairness. Run `node --test judge-replay.test.mjs` to verify the exact results. The refreshed v9 review video has not been publicly uploaded; its URL must be updated after review.

## Toolkit and deployment evidence

The [AWS Agent Toolkit installation manifest](SKILL-EVIDENCE.json) documents the upstream Amplify skill v3 files, installed manually in the local project. On 26 Dec 2026, all 87 originally installed files matched their recorded manifest. On 27 Dec, we verified all 87 against a pinned upstream commit, found 14 additional upstream reference files, installed those from that commit, and independently verified all 101 current files (99 skill files plus root LICENSE and NOTICE). The original build-time subset remains separately recorded; no claim that all 101 were installed during the earlier build. The installed local AWS CLI 2.34.32 does not offer the new `agent-toolkit` or `amplifygen3` command; we used the skill's documented prebuilt/static hosting pattern through the AWS Amplify Gen 3 console. We do not represent manual installation as an official CLI invocation. AWS acceptance of this installation proof is pending.

See [Toolkit proof and applied skill decisions](TOOLKIT-PROOF.md). `npm run verify:toolkit` checks the local installation; `npm run verify:candidate-v11` verifies the four historical V11 files against [V11-CANDIDATE-EVIDENCE.json](V11-CANDIDATE-EVIDENCE.json). The historical v8 inventory and command remain available as [CANDIDATE-EVIDENCE.json](CANDIDATE-EVIDENCE.json) and `npm run verify:candidate`. Run the latter only against the v8 build. `npm run verify:release` verifies the documented v7 production artifact inventory in [RELEASE-EVIDENCE.json](RELEASE-EVIDENCE.json); run it only against a v7 build, not the V12 candidate. The exact four files from the archived v7 ZIP are also checked in at [releases/v7](releases/v7/), outside the Astro deployment directory. Open its index.html offline or run `npm run verify:production-snapshot` without rebuilding. The archived ZIP checksum and all four files were checked before extraction. This is an archived local deployment artifact, not a remote attestation. The current [v11 production record](V11-RELEASE-EVIDENCE.json) links the verified local v11 candidate hashes to the console-observed successful deployment and public workflow checks. No remote-byte attestation is claimed. All checks are read-only.

### V11 live release verification

71 local test groups and seven static quality gates passed. On the public production URL we verified the authority cue, T2 / T3 policy trade-off, isolated timing rehearsal, pinned decisions, early release and hold, invalid input lock, staged handoffs, keyboard skip/disclosure, responsive widths 320/390/640/768/1440, and no captured console warnings/errors. See [V11-RELEASE-EVIDENCE.json](V11-RELEASE-EVIDENCE.json). No human pilot, remote byte attestation or accessibility certification is claimed.
