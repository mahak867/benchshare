# BenchShare design contract

Operate / workshop standby desk. The decision—not the app's chrome—is the visual centerpiece. Warm paper, dark forest, lime reserved for eligible capacity and action; clay focus/attention; tabular figures for time. Use system UI, measured line lengths, clear label association, visible focus, 44px primary controls. The booking timeline is a measurement, not decoration: setup, run, cleanup and spare are labeled. It never claims a reservation or unlocks equipment.

Motion: short user-triggered decision or timeline feedback, static ordinary reading, hover effects only on supported inputs, honor reduced motion. Announce only meaningful decision changes. Grid collapses naturally on narrow screens. Keep semantic Astro layout and canonical JS/CSS parity. No heavy animated backgrounds, generic marketing hero, external fonts, or broad framework hydration.

References: Incluud Astro skills (4b4355e), Impeccable (3c761b6), Struq (3ab0b52), Emil motion (82d613b), Argus (18a0bf1), applied as guidance; not copied templates.

## v9 decision ticket
Keep the actual dark decision ticket and the lighter hypothetical rehearsal visually distinct; the fixed review and hard-stop times anchor both. Booking and standby controls begin directly below, with minimum touch targets and no decorative motion. Ticket removal returns keyboard focus to a neighboring ticket or Add. The 320px order follows the desktop reading sequence, without horizontal scrolling.


## V10 candidate — Obsidian Workshop
The geometry is a stationary decision instrument: connected decision and rehearsal surfaces (8:4), authorization and standby ledger (5:7) where screen space permits, then one-column mobile flow. Use a restrained all-dark surface system with lime eligibility, copper hold and high-contrast timing segments. Avoid sidebar navigation or ornamental WebGL. The existing matcher and decision receipt remain authoritative. System typography (Bahnschrift / Segoe UI / system UI, technical monospace) stays entirely local; no font download, SSR, client framework or paid resource. Foreground colors and scales are declared in src/styles/tokens-base.css.
Static Astro subcomponents flatten into the same offline fallback through check-source.mjs; style modules are concatenated into public/desk.css by the same command. Initial neutral markup never claims an offer and leaves operator controls inert until the controller initializes; startup failures clear computed output and retain locked controls. User-triggered decision highlights and pins use short opacity/transform motion, and reduced motion disables it. A rehearsal changes only hypothetical time, never the decision or a pin. Read V10-DESIGN-REVIEW.md before promotion.
