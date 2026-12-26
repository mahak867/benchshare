# BenchShare | Makerspace standby desk

**[Live demo on AWS Amplify](https://benchshare.amplify.app/)** - fictional, browser-only planning desk. No login required.

**[Competition demo video (2:11)](https://youtu.be/n6edAx30BSE)** - edited live application captures, disclosed synthetic narration and fictional cases.

Open public/index.html in a modern browser. No installation, login, server, AWS account or internet connection is required. Keep the four public files together. Run `node --test match.test.js desk.test.js` from the project directory with Node 24 to reproduce the logic checks.

## Try a 45-minute gap

The fictional vinyl cutter reservation begins at 14:00. Staff confirm a no-show at 14:15. The next reservation is at 15:00. Five minutes each for setup and cleanup leave 35 minutes for work. T1 needs 40. T2 has pending checks. T3 fits and finishes by 14:50. Press Hard stop +5 min to move the stop to 15:05 and T1 returns to first place. Press Review 1 min earlier to move the snapshot to 14:14 and the reservation stays on hold. Switch machines and readiness clears. Save a text decision locally to inspect the reasoning.

## Scope

This single-device planning tool uses an editable time snapshot. It never checks a live clock, contacts customers, verifies credentials, reserves equipment or operates a machine. Staff must recheck time, authority, local rules and the official schedule before acting. Use only for one same-day window where the host permits reassignment and first-fit order. Use anonymous tickets. Enter setup and cleanup allowances appropriate to all jobs in the queue. Invalid estimates cannot qualify. A job skipped for fit retains its order. Each station change requires fresh checks. The queue holds up to 50 tickets. Reset clears the example edits. Exported files remain on the device.

## Verification

Run npm test and npm run build. The receipt test exercises the browser controller with a simulated download and checks each pinned queue against later changes. View receipt text shows exactly what Download decision exports. Use Pin comparison before changing the hard stop to keep the old queue reasons. Local browser checks covered T3, the T1 extension, grace hold and reset. The live AWS deployment was browser-tested on 26 Dec 2026: initial T3, one-minute overdue cutoff, T1 extension, pinned receipt isolation, grace hold and reset. The refined release was verified live: T3 through 14:25, no fit at 14:26 while the actual recommendation remains T3, and T1 through 14:15 with T3 from 14:16 after extending the hard stop. Human pilot outcomes remain unverified.

## Hosting boundary

Production is deployed on AWS Amplify Gen 3 (us-east-1) via a prebuilt ZIP of `dist`, deployment `rc1c818pcb`, on Basic with overages disabled. The demo has no backend, database, authentication, external integration, or environment variables. Production and preview access log delivery are off. A separate Vercel preview is not the competition host.

## Astro static build

The desk layout and two components live in src. Edit those templates and run node check-source.mjs --sync to refresh the standalone HTML. Both versions use the same desk.css, match.js and desk.js. Motion runs only when the device allows it. Run npm test for markup parity and 30 behavior, fixture and independent-oracle test groups. With npm registry access run npm ci then npm run build. The command compiles Astro into dist, checks desk control IDs and script order, and copies the shared assets. Only use dist after a successful build and browser check. The standalone public folder remains usable without dependencies.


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
