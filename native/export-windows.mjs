import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

import '../public/plan.js';
const fixture = 'start,end\n15:15,16:05\n16:15,16:50\n';

function endpoint(value) {
  let url;
  try { url = new URL(value); } catch { throw new Error('AMPLIFY_BACKEND_URL must be a valid HTTPS Amplify backend URL.'); }
  if (url.protocol !== 'https:' || !/^[a-z0-9-]+\.backend\.amplify\.app$/i.test(url.hostname) || url.port || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error('AMPLIFY_BACKEND_URL must be a bare HTTPS *.backend.amplify.app origin.');
  }
  return url.origin;
}
function minutes(value) {
  if (typeof value !== 'string' || !/^\d{2}:\d{2}:\d{2}$/.test(value)) throw new Error('Invalid time returned by backend.');
  const [h,m,s] = value.split(':').map(Number);
  if (h > 23 || m > 59 || s !== 0) throw new Error('Invalid time returned by backend.');
  return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`;
}
function rowsToCsv(rows) {
  if (!Array.isArray(rows) || rows.length < 1 || rows.length > 24) throw new Error('Backend must return 1 to 24 schedule windows.');
  const csv = 'start,end\n' + rows.map(row => `${minutes(row.starts_at)},${minutes(row.ends_at)}`).join('\n') + '\n';
  globalThis.BenchPlan.parse(csv);
  return csv;
}
async function exportWindows({ env = process.env, fetchImpl = fetch, fixtureMode = process.argv.includes('--fixture') } = {}) {
  if (fixtureMode) {globalThis.BenchPlan.parse(fixture);return fixture;}
  const api = endpoint(env.AMPLIFY_BACKEND_URL);
  const key = env.AMPLIFY_BACKEND_PUBLISHABLE_KEY;
  if (typeof key !== 'string' || key.length < 16 || key.length > 4096 || /[\r\n]/.test(key)) throw new Error('Set a valid AMPLIFY_BACKEND_PUBLISHABLE_KEY environment variable.');
  const url = `${api}/rest/schedule_windows?select=starts_at%2Cends_at&order=starts_at.asc&limit=25`;
  const response = await fetchImpl(url, { method: 'GET', redirect: 'error', headers: { apikey: key, accept: 'application/json', prefer:'count=exact' }, signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error(`Amplify Data API returned HTTP ${response.status}.`);
  const range=response.headers.get('content-range');
  if(range && /\/\d+$/.test(range) && Number(range.split('/')[1])>24) throw new Error('Schedule exceeds 24 openings.');
  const body = await response.json();
  return rowsToCsv(body);
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try { process.stdout.write(await exportWindows()); }
  catch (error) { process.stderr.write(`${error.message}\n`); process.exitCode = 1; }
}
export { endpoint, rowsToCsv, exportWindows };
