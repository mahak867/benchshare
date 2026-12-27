# V10 design candidate — Obsidian Workshop

**State:** Local review candidate. Production remains v9 on AWS Amplify. No deployment or submission is implied.

## Decision
- **Obsidian instrument:** surfaces use green-toned architectural charcoal, functional accents and a compact physical time ruler. Lime is reserved for eligible recommendations/actions; hold uses copper. Text always conveys the state independently of color.
- **One composition:** the output and timing rehearsal share a visual frame; booking and standby controls follow without a navigation sidebar. At constrained widths, content stacks in logical reading order.
- **Tactile restraint:** immediate semantic changes, only user-triggered short transform/opacity transitions, support for prefers-reduced-motion and forced colors, no moving control targets or decorative animation.

## Engineering
Astro remains pinned at 7.5.3, preserving the existing static build; the design uses constructs supported in Astro 6.3 too. Header, decision, rehearsal and receipt are static .astro components. The build uses the existing deferred vanilla JS; no framework islands are needed. No network calls, image downloads, WebGL, ClientRouter, SSR/server:defer or customer account service are introduced because this is a single-device offline planning desk. Fonts use system fallbacks, not unreviewed extra assets. A future content collection is useful only if scenario metadata expands; there is no duplicate fixture or matcher source.

Source markup is recursively flattened from a fixed local component allowlist and CSS is assembled from ordered style modules. Run `node check-source.mjs --sync` after template/style changes. Asset names and CSP remain unchanged (four files). Cache-busting version is 10. Existing archived evidence and matcher bytes are unchanged. Neutral initial markup and inert gates keep actions unavailable until both draw and pin initialization succeed; exceptions clear any partial decision, queue and receipt. Selection, approval, timing, receipt and pin logic remain local. Global state is discarded on reload by design.

## Reproduce
- `npm test`
- `npm run build`
- `npm run verify:v10` (after build)
- `node judge-replay.mjs`
- `npm run benchmark`
- `npm run verify:toolkit` (requires the documented installation)
- `npm run verify:candidate-v10` (after candidate archive and manifest)

The source/asset assertions do not measure field Web Vitals or certify WCAG compliance. Browser snapshots, runtime and viewport observations are separate evidence. No real user trial or outcome is claimed. Production promotion requires approval, updated demo video/contest material, and post-deployment verification.
