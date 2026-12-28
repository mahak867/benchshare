# BenchShare V14 | AWS build evidence

## Installation, source and date

On 28 December 2026 we checked the project's manually installed AWS Amplify package against [the official AWS toolkit tree](https://github.com/aws/agent-toolkit-for-aws/tree/554ab0a7d67c5f12181c09873c1cf19afa3b270a/skills/core-skills/aws-amplify). The upstream recursive tree was complete. Its 99 package entries and the repository LICENSE and NOTICE matched the 101 entries in [the project manifest](SKILL-EVIDENCE.json). The local files were compared with those exact Git blob IDs.

AWS documents [local installation](https://docs.aws.amazon.com/agent-toolkit/latest/userguide/skills.html). Its [installation table](https://github.com/aws/agent-toolkit-for-aws/blob/main/skills/README.md) names `.agents/skills/` for a Codex project. Our local AWS CLI 2.34.32 lacked the agent-toolkit command. We used the manual method. An earlier release used a subset. See [the original inventory and chronology](TOOLKIT-PROOF.md).

```text
node verify-evidence.mjs toolkit
expected 101    matched 101    rootPresent true
missing []    mismatched []    unexpected []    pass true
```

This command requires the local package. To reproduce, check out the pinned upstream commit, copy its skills/core-skills/aws-amplify directory under .agents/skills, and place the root LICENSE and NOTICE in the copied aws-amplify directory. Run the command from this repository. The package is excluded from Git and the site archive. File verification documents the installation. Organizers decide eligibility.

## How we applied the guidance

| Official local reference | Decision | Reproducible check |
| --- | --- | --- |
| core-routes.md and deployment-deploy.md | Use exact rewrites for /training and /shift in the source deployment configuration. A catch-all would serve HTML for missing scripts. A prebuilt ZIP uses the query shortcuts /?demo=minute and /?demo=shift, independent of rewrites. | See amplify.jsonc and v14-desk.test.mjs. The packaged controller tests exercise /training. No claim that a console ZIP installs source configuration. |
| backend-endpoint.md, backend-auth-data-api.md and backend-auth-keys.md | Separate operator export from the browser. Read only the two time columns using a publishable key and /rest, forbid redirects and reject malformed times. | Run `node --test v14-native.test.mjs` with mocked responses and `node native/export-windows.mjs --fixture`. |
| backend-auth-grants-rls.md and backend-migrations-create.md | Limit anonymous access to published fictional openings using column grants and a row policy. Keep the optional migration separate from the release. | Review [the migration](native/migrations.sql) and [setup notes](native/README.md). SQL, Docker and live API calls have not been executed. |
| core-app.md | Build Astro to dist and exclude local configuration, access material, inputs and evidence from hosting. | `npm run build` and `npm run verify:v14` check seven allowed files, gated startup and the offline policy. |

## Deployment boundary

[Last verified production receipt before V14](V11-RELEASE-EVIDENCE.json) · [Static build inventory](V14-CANDIDATE-EVIDENCE.json) · [Amplify Basic limits](https://docs.aws.amazon.com/amplify/latest/userguide/pricing.html).

Only the seven static files belong in the release ZIP. Neither a database nor customer data is required. Imported calendars, queued tickets and saved receipts stay local. The optional operator feed is off. No external API calls were used in its tests. No measured pilot benefit or AWS endorsement is implied.

