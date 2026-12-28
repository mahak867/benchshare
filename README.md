# BenchShare | The minute that decides a workshop shift

A vinyl cutter is free for 45 minutes. The first job in line needs 50. BenchShare helps a makerspace operator choose a ready ticket, explain the decision and find another opening for the person still waiting.

**[Production on AWS Amplify](https://benchshare.amplify.app/)** runs [V11](V11-RELEASE-EVIDENCE.json). This branch contains the **V14 static build**. The last confirmed live deployment at packaging time is listed above. Use the shift comparison below to identify V14. Both versions use fictional data.

## Compare an entire shift

Open the [local example](public/index.html?demo=shift) in a browser, or choose **Compare a shift** then **Try two-job example**. When served locally or on Amplify the shortcut is [the shift demo](https://benchshare.amplify.app/?demo=shift) after V14 deployment. The example has its own fictional queue. The current offer is protected. An unconfirmed or invalid desk cannot open the comparison.

T2 needs 25 run minutes, T3 needs 40, and each needs ten minutes for setup and cleanup. At 15:15 the oldest ticket fits, but taking it leaves T3 with no opening. Moving T2 to 16:15 makes both jobs possible. The screen names the cost of those 40 additional run minutes. T2 waits an extra hour.

Use **Import schedule** to load [workshop.csv](workshop.csv), or paste up to 24 ordered, same-day openings with a start,end header. The first opening must be at or after the current hard stop. Choose **Use desk line** before importing to plan from your own ready tickets. No release or queue is changed. A saved comparison includes inputs for replay with `node shift-replay.mjs benchshare-shift-comparison.txt`. Replay checks consistency only.

### Reproducible evidence

`npm run benchmark:shift` enumerates every combination of four ordered tickets and three ordered gaps, each with 10, 20, 30 or 40 usable minutes after five minutes each for setup and cleanup. In 16,384 fictional shifts, 1,674 fit more jobs, 5,114 fit the same count with more run minutes and 9,596 tie on both. An earlier feasible ticket was bypassed in 6,788 shifts. This model allows one job per opening. It cannot predict real utilization, future readiness or fairness over multiple days.

`node --test v14-plan.test.mjs` cross-checks the optimizer against independent exhaustive search on 14,641 small shifts. See [AWS integration and verification](V14-TOOLKIT.md) for the optional, separately tested schedule exporter and the limits of installation proof.

## Try the one-minute test

Open `public/index.html` in a browser. Choose **Load an example → One-minute test**. No account, installation or network connection is required. On a locally served copy, `/?demo=minute` opens the same example. The URL accepts only fixed examples and contains no queue data.

The staff member has confirmed a no-show after grace. T1 needs 40 minutes to run and another 10 for setup and cleanup. T2 is the oldest ready job that fits now. T3 could use the 15:15 opening. T1 could use the full 16:00 opening, down to the minute.

| Try one change | 14:15 now | 15:15 gap A | 16:00 gap B | Planned run time |
| --- | --- | --- | --- | ---: |
| Start on time | T2 | T3 | T1 | 80 min |
| Delay A by 1 min | T2 | No fit | T1 | 55 min |
| Delay B by 1 min | T2 | T3 | No fit | 40 min |

The two delays are independent. **Restore 16:00** returns to the on-time plan. **Download shift preview** gives the next operator the exact reason for the change. **Download decision** always describes the current decision and any deliberately pinned comparisons.

Try **Review 1 min earlier**. At 14:14 the original booker still has a minute of grace. The offer and future rehearsal disappear. Staff keep authority over the machine.

## Why queue order matters

A longer job can use more machine time at someone else's expense. BenchShare keeps the first ready ticket that fits, including setup and cleanup. Overlong tickets keep their place. The comparison below uses the same **1,040 synthetic windows** in all three columns. Of 520 authorized windows, 224 have a feasible ready job.

| Result | Strict ready FIFO | BenchShare | Longest fit |
| --- | ---: | ---: | ---: |
| Valid offers | 160 | 224 | 224 |
| Earlier feasible tickets bypassed | 0 | 0 | 114 |
| Nominal run minutes | 1,818 | 3,214 | 6,204 |

This rule trades run time for queue order. No policy can make a 50-minute job fit a series of 45-minute gaps. A long job may need a dedicated booking. None of these numbers measures a real workshop, time saved or long-term fairness.

## Reproduce the evidence

Use Node 24 and npm from the repository root. The seven standalone files under `public/` also work without a build.

```sh
npm ci
npm test
npm run build
npm run verify:v14
npm run verify:candidate-v14
npm run benchmark
npm run judge:replay
```

| Evidence | How to reproduce |
| --- | --- |
| 110 source tests, including release holds, input errors and startup faults | `npm test` |
| 2,400 fictional previews, including 1,200 paired B delays | `node --test v12-gaps.test.mjs` |
| 1,296 additional fictional projections against a separate calendar reference, including ticket swaps | `node --test v13-impact.test.mjs` |
| Seven static checks and 29 controller tests repeated on built files | `npm run verify:v14` |
| Seven release file hashes, 17,861 bytes gzip at startup and 5,718 on demand | [V14 inventory](V14-CANDIDATE-EVIDENCE.json) and `npm run verify:candidate-v14` |

The test matrix totals describe separate checks. The 29 packaged tests repeat source tests. They are not additional independent studies. [Original queue replay](JUDGE-QUICKSTART.md) · [Policy analysis](V11-JUDGE-REVIEW.md) · [Later-gap assumptions](V12-SHIFT.md)

## Operating limits and architecture

- Use anonymous tickets, one station and same-day local times. The limit is 50 tickets. Check training, presence, equipment, materials, permissions and the official schedule before acting. All jobs use the entered setup and cleanup allowances.
- The preview assumes any current offer runs and readiness stays constant. It selects one job per later gap. Staff must reconfirm release and readiness. No booking, message or machine command is issued. Reloading clears edits. Downloaded files remain on the device.
- The Astro layout and components under `src/` produce a static desk. Run `node check-source.mjs --sync` after template or CSS changes to refresh the offline fallback. The deterministic planner is in `public/match.js`. The controller is in `public/desk.js`.
- The build uses the locked Rolldown and Lightning CSS tools. It copies the tested matcher unchanged and ships four startup files plus three on-demand assets. No outgoing data requests, analytics, hosted database or stored session. The policy blocks outgoing connections.
- The existing Amplify Gen 3 production site uses Basic with overages disabled. No final bill was verified. [Toolkit proof](TOOLKIT-PROOF.md) records the manual installation, pinned files and how they informed the build. The upstream installation is intentionally absent from this source repository. The local hash check requires those files. Contest acceptance of manual proof is unconfirmed.

[MIT license](LICENSE) · [Research notes](RESEARCH.md) · [Earlier release notes](RELEASE-HISTORY.md)
