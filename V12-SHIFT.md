# When one minute costs a whole job

The workshop has a hard stop at 15:00. A machine may be free, yet its first waiting job can be too long. A staff member can now answer both questions in one place. Who fits now? When could the person we passed over fit?

## Replay the fictional shift

Reset the demo, check that T2 is ready, and open **Find a later gap**.

| Window | Total minutes | Planned run | Setup and cleanup | Decision |
| --- | ---: | ---: | ---: | --- |
| 14:15 to 15:00 | 45 | 15 | 5 + 5 | T2. The older T1 requires 50 minutes. |
| 15:15 to 15:50 | 35 | 25 | 5 + 5 | T3. T1 is 15 minutes over. |
| 16:00 to 16:50 | 50 | 40 | 5 + 5 | T1 fits exactly. |
| Alternative last gap from 16:01 | 49 | 0 | No job starts | T1 still needs a 50-minute opening. |

The first three rows give 80 planned run minutes. Substitute the final row for the third and the total is 40. This difference is specific to this example. The last job remains in line. No time saving, utilization gain, real-world validation or promise of service is inferred.

## Operating limits

Each preview starts after the protected hard stop, on the same station and day. Clear both times to omit a gap. A half-filled, reversed, overlapping or cross-midnight window invalidates the whole preview and disables its export. A current hold or input error hides it. A station or booking-start change clears the times and requires fresh confirmation. The delay applies to B only and resets when inputs change.

A valid preview assumes the current offer is accepted. It removes that ticket from a copy, then chooses the oldest ready job with a valid estimate and sufficient setup, run and cleanup time once per later opening. Remaining time is spare. The preview uses the current decision's classified rows and never grants a future release. Staff must reconfirm each gap. Frequent short windows can still exclude long jobs. In that case the export shows the minimum slot to review separately.

## Evidence

Run the commands in the README. The source suite includes 2,400 synthetic previews in V12's independent minute-by-minute reference check. The 1,200 paired shifts use queues of 0, 1, 3, 9 and 50 tickets with varied time allowances, readiness and invalid estimates. The reference compares each selected ticket, waiting order and run total. In 25 pairs the B selection changed after a minute. These generated cases test boundaries, not prevalence. Six additional held or invalid controls exercise the release guard. The original production matcher is byte-identical.

The release contains four local files with outbound connections blocked. The anonymous shift text is a separate user-initiated download. The current decision, receipt, pin comparisons and current-gap delay tool are isolated from preview edits. No appointment, calendar event, notification or station control is issued.
