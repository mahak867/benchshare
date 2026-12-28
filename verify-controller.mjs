// Invoked after build. Re-run the same browser-controller tests on dist/.
import { createRequire } from 'node:module';
process.env.BENCHSHARE_CHECK_DIST='1';
createRequire(import.meta.url)('./desk.test.js');
