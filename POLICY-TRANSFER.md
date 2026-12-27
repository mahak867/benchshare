# Policy transfer: evidence of a real operational problem

BenchShare is a local, staff-controlled planning tool for a single same-day equipment gap. It does not integrate with institutional scheduling systems or implement their full policies. The following public workshop guides document real requirements that motivated configurable controls. **None of the institutions was consulted, tested BenchShare, or endorsed it.** The numerical scenarios and tickets below are fictional. Staff remain responsible for interpreting their policy, training, approvals and the official schedule.

| Public operating policy (accessed 27 December 2026) | Relevant design decision | Fictional test, not an institutional deployment |
|---|---|---|
| [Princeton StudioLab — Trainings and Reservations](https://cst.princeton.edu/studiolab/trainings-and-reservations): training is required before booking; laser and craft cutters may be reassigned after 15 minutes of non-arrival. Other machine start windows differ. | Editable grace, readiness and independent staff confirmation. | At 14:14 hold; at 14:15 a fitting ticket may be offered only with staff-confirmed release. |
| [Harvard GSD FabLab — Laser Cutter Policies](https://fablab.gsd.harvard.edu/places/laser-cutter/laser-cutter-policies/): arriving **more than** ten minutes late can forfeit the reservation; supervision, access and cleanup rules also apply. | Distinguish inclusive minute thresholds, retain staff confirmation. | In a conservative whole-minute snapshot, use 11 minutes rather than 10 if staff interpret “more than 10” literally. Hold at 14:10; after 14:11, only staff-confirmed release permits candidate selection. |
| [University of Delaware MakerGym — Reservations](https://www.udel.edu/research-innovation/maker/spaces/makerspace/reservations/): staff confirm training and calendar bookings; equipment use ends 30 minutes before closing for cleanup. | Hard stop is the earliest staff-verified operational cutoff or next reservation; setup and cleanup are independently configurable. | With an illustrative 18:00 closing and a 17:30 use cutoff, a 17:00 review can fit a 15-minute task plus ten minutes of allowances, finishing by 17:25. If a new booking begins at 17:20, no ready task fits. |
| [Utah Tech Innovation Plaza — Policies](https://innovation.utahtech.edu/makerspace/policies/): equipment is appointment-only, with full training and time for checkout/tidying; without advance late notice a reservation can be forfeited after 15 minutes. | Preserve the release gate and reserve a staff-entered checkout allowance. The tool never makes appointments. | A fictional 15-minute cleanup/checkout allowance reduces run capacity to 25 minutes. Keep release on hold unless staff confirm local authorization; even then there is no actual reservation. |

The institution-specific wording is not a substitute for local staff policy. For example, late-notice exceptions, daily usage limits, personal eligibility, appointment booking and machine-specific restrictions are outside the planner. Some facilities may prohibit reassignment entirely: do not use a pending slot as though it were released. A human operator must determine and enter the applicable grace and hard-stop rules.

## Reproduce the policy-inspired checks

From either the v7 or v8 source, run:

```sh
node --test policy-transfer.test.mjs
```

These four synthetic checks cover real policy *shapes*, not observed user behavior or actual institutional compliance. They complement the separate 1,040-window constraint and priority comparison. All four examples exercise the same planner with different authorized inputs, not a customized workflow for a named school.
