import {readFileSync,copyFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const read = name => readFileSync(name,'utf8');
const built = read('dist/index.html');
const fallback = read('public/index.html');
const ids = html => [...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
assert.deepEqual(ids(built), ids(fallback));
for (const name of ['desk.css','match.js','desk.js']) {
  assert.ok(built.includes('"'+name+'"'));
  copyFileSync('public/'+name,'dist/'+name);
}
assert.ok(built.indexOf('match.js')<built.indexOf('desk.js'));
console.log('Verified desk IDs and script order. Shared assets copied.');
