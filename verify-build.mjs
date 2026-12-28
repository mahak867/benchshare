import {controllerBytes,styleBytes} from './controller-build.mjs';
import {readFileSync,writeFileSync,copyFileSync,readdirSync,lstatSync} from 'node:fs';
import assert from 'node:assert/strict';
const read = name => readFileSync(name,'utf8');
const built = read('dist/index.html');
const fallback = read('public/index.html');
const ids = html => [...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
assert.deepEqual(ids(built), ids(fallback));
for (const name of ['desk.css','match.js','desk.js']) {
  const url=name+'?v=13';
  assert.ok(built.includes('"'+url+'"') && fallback.includes('"'+url+'"'));
  if(name==='desk.js')writeFileSync('dist/'+name,controllerBytes(read('public/'+name)));
  else if(name==='desk.css')writeFileSync('dist/'+name,styleBytes(read('public/'+name)));
  else copyFileSync('public/'+name,'dist/'+name);
}
assert.ok(built.indexOf('match.js')<built.indexOf('desk.js'));
console.log('Verified desk IDs and script order. Controller and stylesheet minified. Matcher copied unchanged.');

const expected=['desk.css','desk.js','index.html','match.js'];
assert.deepEqual(readdirSync('dist').sort(),expected,'Only the four approved static files may ship');
for(const file of expected)assert.ok(lstatSync('dist/'+file).isFile());
assert.ok(built.includes("connect-src 'none'"));
console.log('Verified standalone offline release contents.');
