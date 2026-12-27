# V11 judge-policy review — local release candidate

V11 is a narrow, safety-preserving enhancement to the existing single-window planning desk. It builds upon V10's visual and engineering improvements; the last independently observed production release is v9. No cloud app is created or changed by these commands.

## The decision we make visible

The core matching engine is byte-identical to v9. Staff release authority comes first; setup, run and cleanup must fit before the existing hard stop. The decision instrument now makes the entered staff assessment visible. The read-only policy lens evaluates three policies against the same current authorized window. Strict ready FIFO waits if its first ready valid-estimate ticket is too long; oldest feasible is the actual BenchShare recommendation; max-run chooses the longest feasible run, retaining queue order on a tie. Earlier ready skips count valid ready tickets, whether feasible or too long. Earlier feasible bypasses count only earlier feasible tickets. No comparison represents a booking, actual utilization or measured fairness.

In the default example, FIFO waits while oldest feasible and max-run choose T3. Mark T2 ready: T2 becomes the actual offer (15 nominal run minutes); max-run favors T3 (25 nominal minutes) and bypasses one earlier feasible ticket. Review at 14:14 or set assessment to pending: the comparison disappears. Invalid inputs also hide it and clear rows. During setup-start rehearsal, policy results and the original decision receipt remain unchanged. The lens does not give staff new release authority or change a recommendation.

## Verification and limitation

- npm test — existing tests plus policy lens, release cue, error/hold, ties and comparison isolation checks.
- npm run build; npm run verify:v11; npm run verify:candidate-v11 — static inventory, asset budget, history and evidence; exact four-file artifact. V10 candidate and v9 historical release records are retained, not rewritten as V11.
- node judge-replay.mjs; npm run benchmark — reproducible fictional independent and ablation results, not staff time saved.
- npm run verify:toolkit — verify pinned local installation; no fabricated official CLI transcript. AWS competition acceptance of manual installation remains pending.
- Browser checks and final artifact results are recorded separately in the candidate manifest. No production field Web Vitals, full accessibility certification, real pilot, login, shared queue, cloud booking integration or on-device actual clock are claimed.

## Release boundary

Review source and candidate. Promote only to existing Basic after explicit approval. Verify live production workflow and source/artifact, refresh the public video and article, and check required fields and team before separate submission. No automatic GitHub Actions or Vercel production deployment.
