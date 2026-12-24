# BenchShare | Release gates

## Local development evidence

The [AWS Toolkit installation guide](https://github.com/aws/agent-toolkit-for-aws/blob/main/skills/README.md) explicitly supports copying into the Codex project .agents/skills directory. The [official version 3 Amplify skill](https://github.com/aws/agent-toolkit-for-aws/blob/main/skills/core-skills/aws-amplify/SKILL.md) and references were retrieved through the read-only GitHub connector. The shell could not resolve GitHub hosts. The local manual install lives under .agents/skills/aws-amplify. SKILL-EVIDENCE.json lists all 87 copied files and their Git blob IDs. The local git hash-object --no-filters comparison found no mismatches. This inventory documents provenance, not CLI installation or organizer acceptance. Vendor files stay outside the public app.

Before implementation the agent read SKILL.md and references/getting-started.md. The plain HTML guidance determined the four-file public directory, no package.json and prebuilt deployment. Tests and evidence live outside public. A database would add unnecessary student data exposure. The local CLI 2.34.32 lacks agent-toolkit. No AWS login, resource creation, preview, production deployment, registration or submission occurred.

## Before any public release

1. In a real browser repeat the README workflow at 360 px and desktop, 200% zoom and keyboard only. Test empty estimates, invalid time, early release, a station change, adding and removing tickets, the 50-ticket cap, reset and saved text. Inspect storage and network for private data. Check the newest operator input is reflected in the receipt. Review every local policy with staff.
2. Confirm the [event rules](https://builder.aws.com/build/hackathons/f6996585-e410-3e91-911c-cffaf779e7ae?tab=rules), eligibility, originality, permitted installation evidence and registration. If a CLI install is required, obtain organizer guidance on previous development before claiming eligibility. Save genuine screenshots and commit evidence of further skill-assisted development.
3. The machine owner can update [AWS CLI v2 for Windows](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html), reopen PowerShell and run these [AWS setup](https://docs.aws.amazon.com/amplify/latest/userguide/deploy-with-ai-agents.html) checks. The install command changes the user's Codex skills globally. Check for an existing copy before installing and restart Codex afterward. Validate which skill version loads.

~~~powershell
Get-Command aws -All
aws --version
node --version
aws agent-toolkit add-skill help
aws amplifygen3 help
aws agent-toolkit add-skill --skill-name aws-amplify --agent codex
aws agent-toolkit list-installed-skills
~~~

4. Only the account owner should sign in. Use the project root with public/ underneath. Confirm chosen region, rights, [Basic plan and limits](https://docs.aws.amazon.com/amplify/latest/userguide/pricing.html) and approval for resource and role creation. Check for a name collision. Stop on an unrelated existing app, ambiguous result or permissions error.

~~~powershell
aws login
aws amplifygen3 app list
aws amplifygen3 app get --app benchshare
~~~

5. Only for a confirmed new app without amplify.jsonc, after authorization, run the first command. Inspect the generated configuration. With preview publication authorized, run the second.

~~~powershell
aws amplifygen3 create --name benchshare
aws amplifygen3 deploy --prebuilt public
~~~

6. Test the returned preview URL signed out. Verify only the four public assets are present and errors do not expose internals. After explicit production approval use `aws amplifygen3 deploy -e production --prebuilt public`. Record only the URL actually returned. Repeat tests. Do not expose credentials, personal information or account identifiers.
7. The [event overview](https://builder.aws.com/build/hackathons/f6996585-e410-3e91-911c-cffaf779e7ae) lists 15 January 2027, 11:59 pm PST. Prepare a working URL, accessible repository, genuine skill evidence, sub-three-minute video, Builder Center article of at least 500 words and one category, #workplace-efficiency. Show the T3-to-T1 boundary, the protected grace period, tested impact if available, a development discovery, community resource, costs and next improvement. Check official rules again before publication.

## Desk regression check

Ran node --check public/desk.js and node --test match.test.js desk.test.js with Node 24.13.0. All 12 tests passed. The two simulated-document tests exercised the five-minute extension, earlier review, grace hold, in-place reset, station change, readiness clearing, ticket limit and disabled receipt on invalid time. These checks do not render pixels or verify file downloads. Browser preview verified initial T3, hard stop +5 minutes selecting T1, earlier review triggering hold, and reset restoring T3. Screenshot reviewed. Mobile, accessibility, receipt download and public deployment remain unverified. Complete the remaining checks in step 1. The optional Vercel static configuration is separate from the Amplify deployment commands. Neither service was deployed during this check.
The later Astro 7.5.3 upgrade passed npm test and npm run build on Node 24.13.0. Source parity, all 12 tests, generated IDs and script order passed. Vercel now builds dist. Use --prebuilt dist for an authorized Amplify release of this version after checking it in a browser. The earlier public directory remains the standalone fallback.

### 24 Dec product-quality upgrade
- [x] Three fictional scenario presets, preserve pinned session comparisons across preset changes.
- [x] Fit/ready count is based on current specimen queue; hold explicitly indicated.
- [x] Pin up to three valid decisions; invalid input blocks pinning; reset/clear clears session pins.
- [x] Automated scenario and comparison regressions (14 total), Astro build and source parity verified.
- [ ] Browser mobile, screen-reader and file download checks; performance metrics require a real browser run.
- [ ] Pilot and official Amplify deployment remain pending.
