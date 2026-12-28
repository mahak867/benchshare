import test from 'node:test';
import assert from 'node:assert/strict';
import { endpoint, rowsToCsv, exportWindows } from './native/export-windows.mjs';

const base = 'https://demo.backend.amplify.app';
const env = { AMPLIFY_BACKEND_URL: base, AMPLIFY_BACKEND_PUBLISHABLE_KEY: 'publishable-test-key-123456' };
test('fixture emits canonical exact windows and is local', async () => {
  assert.equal(await exportWindows({ fixtureMode: true, fetchImpl: () => assert.fail('network') }), 'start,end\n15:15,16:05\n16:15,16:50\n');
});
test('accepts only bare HTTPS Amplify backend endpoints', () => {
  assert.equal(endpoint(base), base);
  for (const bad of ['http://demo.backend.amplify.app','https://evil.test','https://demo.backend.amplify.app.evil.test','https://u:p'+'@demo.backend.amplify.app','https://demo.backend.amplify.app:444','https://demo.backend.amplify.app/path']) assert.throws(() => endpoint(bad));
});
test('fetches only fixed read-only resource and validates CSV with BenchPlan', async () => {
  let call;
  const csv = await exportWindows({ env, fetchImpl: async (url, options) => { call = {url, options}; return new Response(JSON.stringify([{starts_at:'15:15:00',ends_at:'16:05:00'},{starts_at:'16:15:00',ends_at:'16:50:00'}]), {status:200}); } });
  assert.equal(csv, 'start,end\n15:15,16:05\n16:15,16:50\n');
  assert.match(call.url, /\/rest\/schedule_windows\?/);
  assert.equal(call.options.method, 'GET');
  assert.equal(call.options.headers.apikey, env.AMPLIFY_BACKEND_PUBLISHABLE_KEY);
  assert.equal(call.options.redirect, 'error');
});
test('rejects malformed order, ranges, rows, and invalid response', () => {
  for (const rows of [[], Array(25).fill({starts_at:'09:00:00',ends_at:'10:00:00'}), [{starts_at:'17:00:00',ends_at:'18:00:00'},{starts_at:'16:00:00',ends_at:'17:00:00'}], [{starts_at:'24:00:00',ends_at:'25:00:00'}]]) assert.throws(() => rowsToCsv(rows));
});
test('reports missing credentials and HTTP errors', async () => {
  await assert.rejects(exportWindows({ env: {}, fixtureMode: false }), /AMPLIFY_BACKEND_URL/);
  await assert.rejects(exportWindows({ env, fetchImpl: async () => new Response('', {status:403}), fixtureMode:false }), /HTTP 403/);
});

test('Reject a truncated response and never expose a partial schedule',async()=>{
  await assert.rejects(exportWindows({env,fetchImpl: async url=>{
    assert.match(url,/limit=25$/);
    return new Response('[]',{headers:{'content-range':'0-23/25'}});
  }}),/exceeds 24/);
});
