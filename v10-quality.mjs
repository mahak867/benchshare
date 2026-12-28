import { controllerBytes, styleBytes } from './controller-build.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { verifyInventory } from './verify-evidence.mjs';

export const ROOT = fileURLToPath(new URL('.', import.meta.url));
export const ASSETS = ['desk.css', 'desk.js', 'index.html', 'match.js'];
const ON_DEMAND = ['plan.js','shift.css','shift.js'];
export const BUDGET = 18_000;
export const MATCHER_SHA = '9496b17235da1837e0a0f9a6d5e4467140367fa9179e9c53d3d14fa98ab282bc';
export const GATES = ['examples', 'reset', 'desk-actions', 'window', 'line', 'comparison', 'receipt-preview', 'policy-lens', 'future'];
// Pinned historical LF-byte digests from the v9 production workspace. Manifest
// checks accept a Git CRLF checkout, without accepting changed JSON content.
// Archived executable/assets and the actual matcher are still byte-exact.
const HISTORY = {
  // [LF digest, observed historical file digest]
  'V10-CANDIDATE-EVIDENCE.json': ['2846809a6b51532408d792087fb35b549e7e57b0a7cc78f6e2fa01e8474127be','b5ada3f7d2f32371d98b3ae2a0257a786f5dc020de4f1f5b31dc847d29407da6'],
  'CANDIDATE-EVIDENCE.json': ['4bfe20e756cd0003a0f247479501caf8097a4f7cadca563fc06d8a83e79dd899','b410e18b19fb35897c40584793453e52bff8f6368700629c9d256b7acbf39749'],
  'RELEASE-EVIDENCE.json': ['c9bf335f5c74e30a7588b54f69b3568163ee265463678b5af96362f9d7554f13','c9bf335f5c74e30a7588b54f69b3568163ee265463678b5af96362f9d7554f13'],
  'SKILL-EVIDENCE.json': ['ed65442a27620ae6239c63f37f1b0cd32ebd0f9f4d45643a0ffaaa0bb1c9ce29','ed65442a27620ae6239c63f37f1b0cd32ebd0f9f4d45643a0ffaaa0bb1c9ce29'],
  'V9-CANDIDATE-EVIDENCE.json': ['50588a39a0ef7a63918afad9b293b9f527b82ff8e62925c66c45b6ff83daab2d','58f0573ce3fc68d465dac326733353f3a7833ca640053f5f5ef2a42e0d1eb70f'],
  'V9-RELEASE-EVIDENCE.json': ['420451366dbb9fcc66ade498d773221dfe79c661d4d518d75de3f4f6385cbcce','cd449aaa05bb973a5c111d3ecbe79f1c67bf791d3a9a198d66dbac87a2aad2a4'],
};
const bytes = p => readFileSync(join(ROOT, p));
const text = p => bytes(p).toString('utf8');
export const sha256 = data => createHash('sha256').update(data).digest('hex');
const voidTags = new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));
const normalizeText = s => s.replace(/\s+/g, ' ').trim();
const decode = s => s.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (_, entity) => {
  if (entity.startsWith('#x')) return String.fromCodePoint(parseInt(entity.slice(2), 16));
  if (entity.startsWith('#')) return String.fromCodePoint(Number(entity.slice(1)));
  return ({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '})[entity.toLowerCase()];
});

// A deliberately scoped parser for this app's explicit, well-formed static
// markup, not a general browser HTML parser. Browser QA remains a separate gate.
export function parseMarkup(html) {
  const root = {tag:'#document', attrs:{}, children:[]};
  const stack = [root];
  let offset = 0;
  const addText = value => {
    const t = normalizeText(decode(value));
    if (t) stack.at(-1).children.push(t);
  };
  const tokens = /<!--[^]*?-->|<![^>]*>|<\/?[a-zA-Z][\w:-]*(?:[^>"']|"[^"]*"|'[^']*')*>/g;
  for (const m of html.matchAll(tokens)) {
    addText(html.slice(offset, m.index));
    offset = m.index + m[0].length;
    const token = m[0];
    if (token.startsWith('<!')) continue;
    const tag = token.match(/^<\/?([\w:-]+)/)[1].toLowerCase();
    if (token.startsWith('</')) {
      assert.equal(stack.at(-1).tag, tag, `Unexpected closing tag ${tag}`);
      stack.pop();
      continue;
    }
    const attrText = token.slice(tag.length + 1).replace(/\/?\s*>$/, '');
    const attrs = {};
    const pattern = /([^\s"'<>/=]+)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s"'<>\x60=]+))?/g;
    for (const [, key, raw] of attrText.matchAll(pattern)) {
      const name = key.toLowerCase();
      assert.ok(!Object.hasOwn(attrs, name), `Duplicate attribute ${name} on ${tag}`);
      attrs[name] = raw === undefined ? '' : decode(/^["']/.test(raw) ? raw.slice(1, -1) : raw);
    }
    const node = {tag, attrs: Object.fromEntries(Object.entries(attrs).sort()), children:[]};
    stack.at(-1).children.push(node);
    if (!voidTags.has(tag) && !/\/\s*>$/.test(token)) stack.push(node);
  }
  addText(html.slice(offset));
  assert.equal(stack.length, 1, `Unclosed element: ${stack.at(-1).tag}`);
  return root;
}

export function *nodes(node) {
  if (typeof node === 'string') return;
  yield node;
  for (const child of node.children) yield *nodes(child);
}
export const nodeText = node => typeof node === 'string' ? node : node.children.map(nodeText).join(' ').trim();
export const hasAttr = (node, name) => Object.hasOwn(node.attrs, name);
export const classHas = (node, name) => (node.attrs.class ?? '').split(/\s+/).includes(name);
export const findId = (root, id) => [...nodes(root)].find(n => n.attrs.id === id);
function requiredId(root, id) {
  const node = findId(root, id);
  assert.ok(node, `Missing #${id}`);
  return node;
}
function parentOf(root, target) {
  return [...nodes(root)].find(n => n.children.includes(target));
}
function ancestors(root, target) {
  const result = [];
  for (let n = parentOf(root, target); n; n = parentOf(root, n)) result.push(n);
  return result;
}

export function verifySemanticMarkup(root) {
  const all = [...nodes(root)];
  const ids = all.filter(n => hasAttr(n, 'id')).map(n => n.attrs.id);
  assert.equal(new Set(ids).size, ids.length, 'IDs must be unique');
  for (const node of all) {
    for (const attr of ['aria-describedby','aria-labelledby','aria-controls','aria-errormessage','for']) {
      for (const id of (node.attrs[attr] ?? '').split(/\s+/).filter(Boolean)) {
        assert.ok(ids.includes(id), `${attr} references missing #${id}`);
      }
    }
    if (node.tag === 'a' && node.attrs.href?.startsWith('#')) {
      assert.ok(ids.includes(node.attrs.href.slice(1)), `Broken anchor ${node.attrs.href}`);
    }
    if (['input','select','textarea'].includes(node.tag) && node.attrs.type !== 'hidden') {
      const id = node.attrs.id;
      const labelled = Boolean(node.attrs['aria-label'] || node.attrs['aria-labelledby']) ||
        all.some(n => n.tag === 'label' && n.attrs.for === id && id) ||
        ancestors(root, node).some(n => n.tag === 'label' && Boolean(nodeText(n)));
      assert.ok(labelled, `Unlabelled control #${id}`);
    }
    if (node.tag === 'button') assert.ok(node.attrs['aria-label'] || nodeText(node), 'Unlabelled button');
    assert.ok(!('tabindex' in node.attrs) || Number(node.attrs.tabindex) <= 0, 'Positive tabindex prohibited');
  }
  const skip = all.find(n => classHas(n, 'skip-link'));
  assert.equal(skip?.attrs.href, '#desk-main');
  for (const id of ['desk-main','summary','window','line','comparison-heading']) {
    assert.equal(requiredId(root,id).attrs.tabindex, '-1', `#${id} must support intentional focus`);
  }
  for (const id of ['summary','queueStats','pins']) assert.equal(requiredId(root,id).attrs['aria-live'],'polite');
  for (const id of ['pin-status','delay-result','ticket-feedback','outA','outB','projection']) assert.equal(requiredId(root,id).attrs.role,'status');
  assert.equal(requiredId(root,'delay').attrs.type,'range','Native keyboard-operable rehearsal slider required');
  assert.ok(all.some(n => n.tag === 'details' && classHas(n,'receipt-preview')), 'Receipt must remain a native disclosure');
  return { staticIds: ids.length, nativeControls: all.filter(n => ['input','button','select','summary'].includes(n.tag)).length };
}

export function verifyInitialMarkup(root) {
  const summary = requiredId(root,'summary');
  const initial = [...nodes(summary)].find(n => n.attrs['data-state'] === 'initial');
  assert.ok(initial, 'Neutral pre-controller state required');
  assert.match(nodeText(initial), /not calculated|calculat|initializ|waiting|checking/i, 'Initial state must explain that calculation has not happened');
  assert.doesNotMatch(nodeText(initial), /offer\s+ticket|candidate ready|first fit|slot available/i, 'Initial state may not imply a completed decision');
  assert.ok(!hasAttr(summary,'inert'), 'Initial status must be exposed to assistive technology');
  assert.ok(hasAttr(requiredId(root,'delay-tool'),'hidden'), 'Rehearsal must be hidden until result');
  for (const id of GATES) assert.ok(hasAttr(requiredId(root,id),'inert'), `#${id} must initially be inert`);
  for (const id of ['receipt','capture','early','extend','add','clearPins','handover','stress','stressA','shift']) {
    assert.ok(hasAttr(requiredId(root,id),'disabled'), `#${id} must initially be disabled`);
  }
  for (const id of ['station','release','start','now','end','grace','setup','clean']) {
    const control = requiredId(root,id);
    assert.ok(hasAttr(control,'inert') || hasAttr(control,'disabled') || ancestors(root,control).some(n => hasAttr(n,'inert') || hasAttr(n,'disabled')), `#${id} can be edited before controller startup`);
  }
  const noscript = [...nodes(root)].find(n => n.tag === 'noscript');
  assert.ok(noscript && /javascript|script|not calculated|cannot calculate/i.test(nodeText(noscript)), 'Explain why no calculation is available when scripts are disabled');
  assert.ok(![...nodes(noscript)].some(n => hasAttr(n,'inert')), 'No-script message must remain visible');
}

export function verifyOfflinePolicy(root, css, js) {
  const all = [...nodes(root)];
  const policies = all.filter(n => n.tag === 'meta' && n.attrs['http-equiv']?.toLowerCase() === 'content-security-policy');
  assert.equal(policies.length,1);
  const policy = {};
  for (const directive of policies[0].attrs.content.split(';').map(s => s.trim()).filter(Boolean)) {
    const [key,...value] = directive.split(/\s+/);
    assert.ok(!Object.hasOwn(policy,key), `Duplicate CSP directive ${key}`);
    policy[key] = value;
  }
  assert.deepEqual(policy, {
    'default-src':["'self'"],
    'style-src-attr':["'unsafe-inline'"],
    'connect-src':["'none'"],
    'object-src':["'none'"],
    'base-uri':["'none'"],
    'form-action':["'none'"],
  }, 'V9 offline CSP must not be weakened');
  const scripts = all.filter(n => n.tag === 'script');
  assert.equal(scripts.length,2, 'Only the matcher and controller may ship as scripts');
  assert.match(scripts[0].attrs.src ?? '', /^match\.js(?:\?v=14)?$/);
  assert.match(scripts[1].attrs.src ?? '', /^desk\.js(?:\?v=14)?$/);
  assert.ok(scripts.every(n => hasAttr(n,'defer') && !hasAttr(n,'async') && !nodeText(n)), 'Ordered deferred local scripts required');
  const links = all.filter(n => n.tag === 'link');
  assert.equal(links.length,1);
  assert.equal(links[0].attrs.rel,'stylesheet');
  assert.match(links[0].attrs.href, /^desk\.css(?:\?v=14)?$/);
  for (const node of all) {
    assert.ok(!['iframe','embed','object','form','base','style'].includes(node.tag), `Unexpected element ${node.tag}`);
    for (const [name,value] of Object.entries(node.attrs)) {
      assert.ok(!/^on\w+/i.test(name), 'Inline JS event attributes violate script policy');
      if (['href','src','srcset','action','formaction','poster','xlink:href'].includes(name)) {
        assert.match(value, /^(?:#[\w-]+|(?:desk\.css|match\.js|desk\.js)(?:\?v=14)?)$/, `Unexpected URL: ${name}`);
      }
    }
  }
  assert.doesNotMatch(css, /@import\b/i, 'No extra stylesheets in the four-file edition');
  for (const [,reference] of css.matchAll(/url\s*\(\s*([^)]*)\)/gi)) {
    const value=reference.trim().replace(/^['"]|['"]$/g,'');
    assert.ok(value.startsWith('#') || ASSETS.includes(value.replace(/^\.\//,'')), `CSS asset is not in the approved inventory: ${value}`);
  }
  assert.doesNotMatch(js, /\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon)\s*\(|\b(?:localStorage|sessionStorage|indexedDB|serviceWorker)\b/, 'No additional network/storage APIs');
}

export function verifyMotionContract(css) {
  const clean = css.replace(/\/\*[^]*?\*\//g,'');
  assert.match(clean, /:focus-visible\b/);
  assert.match(clean, /@media\s*\(\s*forced-colors\s*:\s*active\s*\)/);
  assert.match(clean, /@media\s*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)/);
  // Disallow properties explicitly outside the proposal's motion budget.
  for (const [,value] of clean.matchAll(/\btransition(?:-property)?\s*:\s*([^;}]+)/g)) {
    assert.doesNotMatch(value, /\b(?:all|width|height|margin(?:-[\w-]+)?|padding(?:-[\w-]+)?|top|left|right|bottom|background(?:-color)?|border(?:-color)?|box-shadow|filter)\b/, 'Motion must not animate layout or repaint-heavy properties');
  }
  for (const rule of clean.matchAll(/@(?:-\w+-)?keyframes\s+[\w-]+\s*\{/g)) {
    let depth=1, end=rule.index+rule[0].length;
    const start=end;
    while (depth>0 && end < clean.length) {
      if (clean[end]==='{') depth++;
      if (clean[end]==='}') depth--;
      end++;
    }
    assert.equal(depth,0,'Unclosed CSS keyframe');
    for (const [,prop] of clean.slice(start,end-1).matchAll(/(?:\{|;)\s*([\w-]+)\s*:/g)) {
      assert.ok(['transform','opacity','clip-path','animation-timing-function'].includes(prop), `Non-composited keyframe property: ${prop}`);
    }
  }
}

export function verifyHistory() {
  let exactHistoricalManifests=0;
  const sibling=resolve(ROOT,'..','aws-actionlens');
  let siblingFilesCompared=0, siblingExactMatches=0;
  for (const [name,[hash,rawHash]] of Object.entries(HISTORY)) {
    const raw=bytes(name);
    const lf=raw.toString('utf8').replace(/\r\n/g,'\n');
    assert.equal(sha256(lf),hash,`Historical manifest changed: ${name}`);
    if(sha256(raw)===rawHash) exactHistoricalManifests++;
    const siblingFile=join(sibling,name);
    if(sibling!==resolve(ROOT)&&existsSync(siblingFile)){
      const previous=readFileSync(siblingFile);
      // Optional sibling observation: canonical pin, not an arbitrary sibling,
      // remains the required source of truth for portability.
      if(sha256(previous.toString('utf8').replace(/\r\n/g,'\n'))===hash){
        siblingFilesCompared++;
        if(raw.equals(previous)) siblingExactMatches++;
      }
    }
  }
  const v7 = JSON.parse(text('RELEASE-EVIDENCE.json'));
  assert.ok(verifyInventory(join(ROOT,'releases','v7'),v7.filesSha256,'sha256').pass,'Archived v7 release changed');
  assert.equal(sha256(bytes('public/match.js')),MATCHER_SHA,'Planner must remain byte-identical to verified v9');
  const production = JSON.parse(text('V9-RELEASE-EVIDENCE.json'));
  assert.equal(production.deploymentId,'3hg22hybh1');
  assert.equal(production.filesSha256['match.js'],MATCHER_SHA);
  return { historicalManifests: Object.keys(HISTORY).length, exactHistoricalManifests,
    ...(siblingFilesCompared ? {siblingFilesCompared,siblingExactMatches} : {}),
    archivedV7Files: Object.keys(v7.filesSha256).length, matcherSha256: MATCHER_SHA };
}

export function verifySourceParity() {
  const result = spawnSync(process.execPath, ['check-source.mjs'], {cwd:ROOT,encoding:'utf8'});
  assert.equal(result.status,0, result.stderr || result.stdout || 'Source parity script failed');
}

export function verifyBuilt() {
  const dist = join(ROOT,'dist');
  assert.deepEqual(readdirSync(dist).sort(),[...ASSETS,...ON_DEMAND],'Only approved desk and shift files may ship');
  const inventory = {};
  for (const name of [...ASSETS,...ON_DEMAND]) {
    const file = join(dist,name);
    const stat = lstatSync(file);
    assert.ok(stat.isFile()&&!stat.isSymbolicLink(), `${name} is not a regular file`);
    const content = readFileSync(file);
    if (name.endsWith('.js') && name!=='match.js') assert.equal(sha256(content),sha256(controllerBytes(bytes('public/'+name))),'Built controller differs from compiled source');
    else if (name.endsWith('.css')) assert.equal(sha256(content),sha256(styleBytes(bytes('public/'+name))),'Built CSS differs from compiled source');
    else if (name !== 'index.html') assert.equal(sha256(content),sha256(bytes('public/'+name)),`${name} does not match source`);
    inventory[name] = { bytes:content.length, gzipBytes:gzipSync(content).length, sha256:sha256(content) };
  }
  const rawBytes = Object.values(inventory).reduce((sum,file)=>sum+file.bytes,0);
  const sum = names => names.reduce((n,name)=>n+inventory[name].gzipBytes,0);
  const gzipBytes=sum(ASSETS), optionalGzipBytes=sum(ON_DEMAND);
  assert.ok(optionalGzipBytes<=10000,'Shift payload exceeds its separate 10 kB budget');
  const css=text('dist/shift.css'),js=text('dist/plan.js')+text('dist/shift.js');
  verifyOfflinePolicy(parseMarkup(text('dist/index.html')),css,js);
  verifyMotionContract(css);
  assert.ok(gzipBytes <= BUDGET, `Payload exceeds ${BUDGET} bytes: ${gzipBytes}`);
  const publicTree = parseMarkup(text('public/index.html'));
  const builtTree = parseMarkup(text('dist/index.html'));
  assert.deepEqual(builtTree,publicTree,'Compiled HTML differs semantically from standalone markup');
  verifySemanticMarkup(builtTree);
  verifyInitialMarkup(builtTree);
  verifyOfflinePolicy(builtTree,text('dist/desk.css'),text('dist/desk.js'));
  verifyMotionContract(text('dist/desk.css'));
  return { rawBytes, gzipBytes, optionalGzipBytes, gzipBudgetBytes:BUDGET, inventory };
}

export function audit() {
  const checks = [];
  const run = (name, fn) => {
    try { checks.push({check:name, pass:true, ...(fn() ?? {})}); }
    catch (error) { checks.push({check:name,pass:false,error:String(error.message).slice(0,800)}); }
  };
  run('historical release, skills and planner hashes',verifyHistory);
  run('Astro source and standalone markup parity',verifySourceParity);
  run('standalone static ID, ARIA and focus contract',()=>verifySemanticMarkup(parseMarkup(text('public/index.html'))));
  run('neutral and gated first paint',()=>verifyInitialMarkup(parseMarkup(text('public/index.html'))));
  run('offline CSP and script/asset restrictions',()=>verifyOfflinePolicy(parseMarkup(text('public/index.html')),text('public/desk.css'),text('public/desk.js')));
  run('focus and motion source contract',()=>verifyMotionContract(text('public/desk.css')));
  run('built artifact parity and compressed payload',verifyBuilt);
  return {
    scope:'Local source/static artifact audit; no live deployment, browser performance, field metrics, visual appearance, or runtime accessibility certification.',
    gzipMethod:'sum of per-file Node gzip default-compression lengths, not network transfer or an HTTP measurement',
    pass:checks.every(c=>c.pass),
    checks,
  };
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const report = audit();
  console.log(JSON.stringify(report,null,2));
  process.exitCode = report.pass ? 0 : 1;
}
