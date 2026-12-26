# BenchShare shadow evaluation (protocol, not study results)

## Purpose
Evaluate whether an operator can make accurate release/hold and first-fit decisions faster than their normal paper or digital calendar method, while preserving staff authority and the protected hard stop. No equipment is unlocked and no actual booking is made. Obtain site permission and voluntary participant consent; no names, real tickets, phone numbers, equipment credentials or raw recordings.

## Facilitator setup
- Ask a makerspace staff lead to independently review the proposed 12 fictional cases in `pilot-cases.json`. Confirm the local policy allows oldest-ready-first-fit without bypassing station-specific checks. Revise the cases/gold if necessary before collecting data. The gold answers are design fixtures, not observed participant results.
- Print the case ID, description, window and ticket inputs without the `expected` field. Explain that `absent` means staff confirmed no-show, `pending` means release not confirmed, `cancel` means staff confirmed early release. Use one same-day gap, safe setup/cleanup allowances and anonymous tickets.
- Recruit 2–4 willing staff or lab volunteers. Assign anonymous participant codes. Use the following four sequences in order: (1) manual A then BenchShare B; (2) BenchShare A then manual B; (3) manual B then BenchShare A; (4) BenchShare B then manual A. With two participants use sequences 1 and 2. The matched sets contain the same six decision types. Use the participant's usual calendar/paper workflow for manual condition. No coaching or revealing the key; allow one separate practice case.
- Start stopwatch on case reveal, stop when operator states a candidate/hold/no candidate and cleanup finish if applicable. Log actual response and seconds for every attempt; record skips, interruptions and errors. Do not record fabricated or retimed results. Ask an open-ended feedback question after both workflows.
- Keep completed forms private; the public repository contains only synthetic cases and a blank results template. Before sharing anonymized aggregate results, get site permission and review for identifiers.

## Outcome definitions
- Exact decision: candidate ticket or Hold/None matches the independently reviewed key; if a candidate is selected, cleanup finish must match. An unsupported release or finish beyond protected hard stop is a safety-policy error even if the time is fast.
- Per workflow: count correct decisions/attempts and policy errors/attempts; median elapsed seconds with n. Report per-participant paired median difference and the raw count for matched pairs. Show failed/unfinished attempts in the denominator and mark missing duration separately. Small samples are descriptive, not generalizable productivity claims.
- Record no actual impact on machine utilization in this tabletop exercise. A real shadow shift is separate and requires site approval. Do not infer utilization gains from projected runtime.

## Run the fixture check
`node --test pilot.test.js` verifies that the predetermined answers are consistent with the local planner. It does not test human decision speed or validate site policy.
