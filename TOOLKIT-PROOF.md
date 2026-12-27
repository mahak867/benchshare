# AWS Amplify Agent Toolkit — installation and build evidence

This project used the official **aws-amplify v3** skill from the Agent Toolkit for AWS. The installation is local to the Codex project, not claimed as an AWS CLI invocation.

## Installation and independent verification

AWS documents [locally installed skills](https://docs.aws.amazon.com/agent-toolkit/latest/userguide/skills.html), including downloading an official skill and adding it to the agent's skill directory. The [official repository guide](https://github.com/aws/agent-toolkit-for-aws/blob/main/skills/README.md) specifies `.agents/skills/` for Codex projects. We copied the official skill directory (and license/notice) into `.agents/skills/aws-amplify/` before implementing the production packaging. The vendor files are not bundled with the deployed application.

- [SKILL-EVIDENCE.json](SKILL-EVIDENCE.json) records the installation method, upstream repository and Git blob SHA-1 for all 87 files.
- Run `npm run verify:toolkit` from the project root after installing the recorded skill revision into the local path. The script checks exact raw bytes against the Git blob content IDs and reports missing, modified or extra files. It does not access credentials, network, or cloud resources.
- On 26 December 2026, and rechecked during this quality pass, the installed copy matched all 87 entries: zero missing, mismatched or unexpected files. The three principal files also matched their upstream blob IDs.
- The local AWS CLI 2.34.32 did not offer the required newer toolkit/Amplify Gen 3 commands; no claim is made that they ran. The local install is documented by AWS, but organizer acceptance of this evidence for the competition has not been confirmed.

## How the official skill informed the actual implementation

| Official skill reference | Applied project decision / verifiable artifact |
|---|---|
| [SKILL.md](https://github.com/aws/agent-toolkit-for-aws/blob/main/skills/core-skills/aws-amplify/SKILL.md) | Use Gen 3 hosting for the original web app; verify the build locally before releasing. |
| [getting-started.md](https://github.com/aws/agent-toolkit-for-aws/blob/main/skills/core-skills/aws-amplify/references/getting-started.md) | Use a standalone HTML fallback and static Astro export without an SSR adapter. `public/`, `src/`, and `build-astro.mjs` demonstrate the two paths. |
| [deployment-deploy.md](https://github.com/aws/agent-toolkit-for-aws/blob/main/skills/core-skills/aws-amplify/references/deployment-deploy.md) | Package only the prebuilt static output. `verify-build.mjs` explicitly allowlists the four deployable assets. We used the Gen 3 console to upload the verified prebuilt archive rather than misrepresenting the missing CLI. |
| [Official pricing and spend limits](https://docs.aws.amazon.com/amplify/latest/userguide/pricing.html) | Existing Basic hosting with overages disabled; no hosted database, model invocation, login service, or unnecessary cloud resources. No final billing statement was checked. |

## Release verification

The live application is [benchshare.amplify.app](https://benchshare.amplify.app/). `RELEASE-EVIDENCE.json` preserves the **production v7** deployment and inventory. `CANDIDATE-EVIDENCE.json` separately records the undeployed v8 archive and four-file SHA-256 inventory. To reproduce the current candidate locally, run `npm ci`, `npm run build`, then `npm run verify:candidate`. Use `npm run verify:release` only against v7 build files. This verifies local bytes; it is not an AWS-signed attestation of remote deployment contents. The candidate workflow was verified in a local browser, separately from the previously verified public v7.

The tool is planning-only, with anonymous fictional inputs and an independent synthetic correctness benchmark. See the [README](README.md) for tests, limitations, and the video.
