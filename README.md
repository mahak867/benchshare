# BenchShare | Makerspace standby desk

Open public/index.html in a modern browser. No installation, login, server, AWS account or internet connection is required. Keep the four public files together. Run `node --test match.test.js desk.test.js` from the project directory with Node 24 to reproduce the logic checks.

## Try a 45-minute gap

The fictional vinyl cutter reservation begins at 14:00. Staff confirm a no-show at 14:15. The next reservation is at 15:00. Five minutes each for setup and cleanup leave 35 minutes for work. T1 needs 40. T2 has pending checks. T3 fits and finishes by 14:50. Press Hard stop +5 min to move the stop to 15:05 and T1 returns to first place. Press Review 1 min earlier to move the snapshot to 14:14 and the reservation stays on hold. Switch machines and readiness clears. Save a text decision locally to inspect the reasoning.

## Scope

This single-device planning tool uses an editable time snapshot. It never checks a live clock, contacts customers, verifies credentials, reserves equipment or operates a machine. Staff must recheck time, authority, local rules and the official schedule before acting. Use only for one same-day window where the host permits reassignment and first-fit order. Use anonymous tickets. Enter setup and cleanup allowances appropriate to all jobs in the queue. Invalid estimates cannot qualify. A job skipped for fit retains its order. Each station change requires fresh checks. The queue holds up to 50 tickets. Reset clears the example edits. Exported files remain on the device.

## Verification

Node v24.13.0 passed all 12 tests. Two use a simulated document to check controls and reset. Ten cover scheduling logic, including 4,554 duration and allowance combinations. The UI script passed node --check. Browser preview verified initial T3, hard stop +5 minutes selecting T1, earlier review triggering hold, and reset restoring T3. Screenshot reviewed. Mobile, accessibility, receipt download and public deployment remain unverified. See BUILD-CHECKLIST.md. No real user or impact figures have been collected.

## Hosting boundary

For a separately authorized Vercel preview, use this directory as the project root. vercel.json selects public as static output. No build step or environment variables are needed. Keep any preview private until competition publication terms are confirmed. The required competition host is AWS Amplify. A Vercel preview cannot satisfy that requirement.

## Astro static build

The desk layout and two components live in src. Edit those templates and run node check-source.mjs --sync to refresh the standalone HTML. Both versions use the same desk.css, match.js and desk.js. Motion runs only when the device allows it. Run npm test for markup parity and 12 behavior tests. With npm registry access run npm install then npm run build. The command compiles Astro into dist, checks desk control IDs and script order, and copies the shared assets. Only use dist after a successful build and browser check. The standalone public folder remains usable without dependencies.
