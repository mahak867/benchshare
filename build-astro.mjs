import {spawnSync} from 'node:child_process';
const env = {...process.env, ASTRO_TELEMETRY_DISABLED: '1'};
for (const step of ['check-source.mjs', 'node_modules/astro/bin/astro.mjs', 'verify-build.mjs']) {
  const args = [step, ...(step.includes('/astro.mjs') ? ['build'] : [])];
  const result = spawnSync(process.execPath, args, {stdio:'inherit', env});
  if (result.error || result.status !== 0) process.exit(result.status || 1);
}
