# AWS Amplify Agent Toolkit — installation and build evidence

This project used the official **aws-amplify v3** skill from the Agent Toolkit for AWS. The installation is local to the Codex project, not claimed as an AWS CLI invocation.

## Installation and independent verification

AWS documents [locally installed skills](https://docs.aws.amazon.com/agent-toolkit/latest/userguide/skills.html), including downloading an official skill and adding it to the agent's skill directory. The [official repository guide](https://github.com/aws/agent-toolkit-for-aws/blob/main/skills/README.md) specifies `.agents/skills/` for Codex projects. Before implementing the production packaging, we copied an original 85-file subset of the official skill (and two root license/notice files) into `.agents/skills/aws-amplify/`. The 14 remaining references were added and separately verified on December 27. The vendor files are not bundled with the deployed application.

- [SKILL-EVIDENCE.json](SKILL-EVIDENCE.json) preserves the original 87-file inventory and separately records the complete 101-file inventory, verified upstream commit and completion date.
- Install from [pinned AWS commit 554ab0a](https://github.com/aws/agent-toolkit-for-aws/tree/554ab0a7d67c5f12181c09873c1cf19afa3b270a/skills/core-skills/aws-amplify): copy the entire 99-file skill directory to `.agents/skills/aws-amplify/`, with the same commit’s root LICENSE and NOTICE. Run `npm run verify:toolkit` from the project root. The script checks all 101 raw Git blob hashes, including missing, modified or extra files, with no credential, network or cloud access.
- On 26 December, the original subset matched its 87-entry manifest. On 27 December, all 87 hashes were independently matched against the pinned upstream tree. The tree contained 14 additional references, which were fetched from that exact commit and added to the local installation without modifying the original files. The complete current installation now matches all 101 files; this does not retroactively claim all 101 were present when the original application was built.
- The local AWS CLI 2.34.32 did not offer the required newer toolkit/Amplify Gen 3 commands; no claim is made that they ran. The local install is documented by AWS, but organizer acceptance of this evidence for the competition has not been confirmed.

## How the official skill informed the actual implementation

| Official skill reference | Applied project decision / verifiable artifact |
|---|---|
| [SKILL.md](https://github.com/aws/agent-toolkit-for-aws/blob/main/skills/core-skills/aws-amplify/SKILL.md) | Use Gen 3 hosting for the original web app; verify the build locally before releasing. |
| [getting-started.md](https://github.com/aws/agent-toolkit-for-aws/blob/main/skills/core-skills/aws-amplify/references/getting-started.md) | Use a standalone HTML fallback and static Astro export without an SSR adapter. `public/`, `src/`, and `build-astro.mjs` demonstrate the two paths. |
| [deployment-deploy.md](https://github.com/aws/agent-toolkit-for-aws/blob/main/skills/core-skills/aws-amplify/references/deployment-deploy.md) | Package only the prebuilt static output. `verify-build.mjs` explicitly allowlists the four deployable assets. We used the Gen 3 console to upload the verified prebuilt archive rather than misrepresenting the missing CLI. |
| [Official pricing and spend limits](https://docs.aws.amazon.com/amplify/latest/userguide/pricing.html) | Existing Basic hosting with overages disabled; no hosted database, model invocation, login service, or unnecessary cloud resources. No final billing statement was checked. |

## Release verification

The live application is [benchshare.amplify.app](https://benchshare.amplify.app/). `RELEASE-EVIDENCE.json` preserves the **production v7** deployment and inventory. `CANDIDATE-EVIDENCE.json` separately records the undeployed v8 archive and four-file SHA-256 inventory. The separate `V9-CANDIDATE-EVIDENCE.json` records the newer v9 review build. To reproduce the current candidate locally, run `npm ci`, `npm run build`, then `npm run verify:candidate-v9`. The v8 verifier requires the original v8 build. Use `npm run verify:release` only against v7 build files. This verifies local bytes; it is not an AWS-signed attestation of remote deployment contents. The candidate workflow was verified in a local browser, separately from the previously verified public v7. `npm run verify:production-snapshot` verifies the exact four files extracted from the archived v7 ZIP at `releases/v7/`, without rebuilding or claiming a remote-byte attestation.

The tool is planning-only, with anonymous fictional inputs and an independent synthetic correctness benchmark. See the [README](README.md) for tests, limitations, and the video.
