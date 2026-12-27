import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import {
  ROOT, GATES, parseMarkup, nodes, hasAttr, nodeText,
  verifySemanticMarkup, verifyInitialMarkup, verifyOfflinePolicy,
  verifyMotionContract, verifyHistory, verifySourceParity,
} from './v10-quality.mjs';

const read = file => readFileSync(join(ROOT,'public',file),'utf8');
const markup = () => parseMarkup(read('index.html'));

test('v10 preserves the production matching engine, manifests, and archived v7 files',verifyHistory);
test('v10 Astro components produce the canonical standalone source',verifySourceParity);
test('v10 static controls retain unique IDs, labels, accessible anchors and live-region semantics',()=>verifySemanticMarkup(markup()));
test('v10 static first paint remains explicitly uncalculated and locks all operational controls',()=>verifyInitialMarkup(markup()));
test('v10 static runtime resources remain local under the unchanged four-file offline CSP',()=>verifyOfflinePolicy(markup(),read('desk.css'),read('desk.js')));
test('v10 CSS declares visible focus, reduced-motion and forced-colors support without layout transitions',()=>verifyMotionContract(read('desk.css')));

// Focused independent startup harness, not a rendering engine. It observes the
// actual shipped scripts, initial attributes, gate-unlock ordering, and faults.
function runController({fault}={}) {
  const els = {}, unlocked = [], downloads = [];
  let activeElement, faultInjected=false;
  const source = markup();
  function fake(name, initial={}) {
    let inert = hasAttr({attrs:initial},'inert'), html='', value=initial.value ?? '', content='', disabled = hasAttr({attrs:initial},'disabled');
    const attrs = {...initial};
    const classes = new Set((initial.class ?? '').split(/\s+/).filter(Boolean));
    return {
      id:initial.id,
      type:initial.type,
      hidden:hasAttr({attrs:initial},'hidden'),
      get disabled(){return disabled;},
      set disabled(v){disabled=Boolean(v);},
      get inert(){return inert;},
      set inert(v){
        inert=Boolean(v);
        if (!inert && GATES.includes(name)) unlocked.push({
          id:name,
          summary:els.summary.innerHTML,
          receipt:els['receipt-text'].textContent,
          count:els.count.textContent,
          pins:els.pins.innerHTML,
        });
      },
      get value(){return value;}, set value(v){value=String(v);},
      defaultValue:value,
      get valueAsNumber(){return value === '' ? NaN : Number(value);},
      get textContent(){return content;}, set textContent(v){content=String(v);html=String(v);},
      get innerHTML(){return html;},
      set innerHTML(v){
        if (fault==='pins' && name==='pins' && !faultInjected) {
          faultInjected=true;
          throw new Error('Injected pin render fault');
        }
        html=String(v);
      },
      style:{setProperty(){}},
      classList:{
        add(...names){names.forEach(n=>classes.add(n));},
        remove(...names){names.forEach(n=>classes.delete(n));},
        toggle(k,v){if(v ?? !classes.has(k)) classes.add(k); else classes.delete(k);},
        contains(k){return classes.has(k);},
      },
      getAttribute(k){return attrs[k] ?? null;},
      removeAttribute(k){delete attrs[k];},
      setAttribute(k,v){attrs[k]=String(v);},
      focus(){activeElement=this;},
    };
  }
  for (const n of nodes(source)) if (n.attrs.id) {
    const el = els[n.attrs.id] = fake(n.attrs.id,n.attrs);
    if (n.tag === 'select') {
      const values = n.children.filter(n=>typeof n!=='string' && n.tag==='option');
      const options = values.map(n=>n.attrs.value ?? nodeText(n));
      el.value = options[Math.max(0,values.findIndex(n=>hasAttr(n,'selected')))];
      Object.defineProperty(el,'selectedIndex',{set(i){el.value=options[i];}});
    }
    if (n.tag === 'input') el.value = n.attrs.value ?? '';
  }
  const bookingFields = ['start','grace','now','end','setup','clean'];
  const fields = bookingFields.map(id=>els[id]);
  Object.assign(els.queue,{
    replaceChildren(){this.lastChild=null;},
    append(row){
      if (fault === 'queue' && !faultInjected) {
        faultInjected=true;
        throw new Error('Injected queue render fault');
      }
      this.lastChild=row;
    },
  });
  const objectUrls = new Map();
  const document = {
    getElementById:id=>els[id],
    querySelectorAll(selector){
      if (selector==='[inert]') return Object.values(els).filter(n=>n.inert);
      if (selector.includes('.fields')) return fields;
      if (selector.includes('.window-panel')) return [...fields,els.station,els.release];
      throw new Error(`Harness does not implement selector ${selector}`);
    },
    createElement(tag){
      if (tag === 'a') return {click(){downloads.push({name:this.download,blob:objectUrls.get(this.href)});}};
      const row = fake('row');
      let rendered;
      Object.defineProperty(row,'innerHTML',{
        get(){return rendered;},
        set(html){
          rendered=String(html);
          const id=rendered.match(/id="(why\d+)"/)?.[1];
          if (!id) throw new Error('Missing rendered ticket reason ID');
          els[id]=fake(id,{id});
          els[id].parentElement=row;
          row.inputs=[fake('run'),fake('ready')];
          row.remove=fake('remove');
        },
      });
      row.querySelectorAll=()=>row.inputs;
      row.querySelector=selector=>selector==='button'?row.remove:row.inputs[0];
      return row;
    },
  };
  const URL = {
    createObjectURL(blob){const url='blob:startup-'+objectUrls.size;objectUrls.set(url,blob);return url;},
    revokeObjectURL(url){objectUrls.delete(url);},
  };
  const context = vm.createContext({ document, Blob, URL, setTimeout:fn=>fn() });
  let error;
  try {
    for (const name of ['match.js','desk.js']) vm.runInContext(read(name),context,{filename:name});
  } catch (caught) { error=caught; }
  return {els,unlocked,downloads,error,faultInjected,get activeElement(){return activeElement;}};
}

test('v10 real controller unlocks every initial gate only after decision, receipt, queue, and pin state are rendered',()=>{
  const r=runController();
  assert.ifError(r.error);
  assert.deepEqual(r.unlocked.map(u=>u.id).sort(),[...GATES].sort());
  for (const u of r.unlocked) {
    assert.match(u.summary,/Offer ticket T3/);
    assert.match(u.receipt,/^Offer ticket T3$/m);
    assert.equal(u.count,'3 / 50');
    assert.match(u.pins,/No comparison pinned/);
  }
  for (const id of GATES) assert.equal(r.els[id].inert,false);
  for (const id of ['capture','receipt','early','extend','add']) assert.equal(r.els[id].disabled,false);
  assert.equal(r.els.clearPins.disabled,true,'Clear must not be enabled before a pin');
});

for (const fault of ['queue','pins']) {
  test(`v10 startup fault in ${fault} leaves the desk locked and displays no ready offer`,()=>{
    const r=runController({fault});
    assert.ok(r.faultInjected,'Expected fault injection did not execute');
    if(r.error) assert.match(r.error.message, fault==='pins'?/Injected pin render fault/:/Injected queue render fault/);
    assert.deepEqual(r.unlocked,[]);
    for (const id of GATES) assert.equal(r.els[id].inert,true);
    assert.match(r.els.summary.innerHTML,/data-state="initial"/);
    assert.match(r.els.summary.innerHTML,/Decision not calculated/);
    assert.doesNotMatch(r.els.summary.innerHTML,/Offer ticket|Candidate ready/);
    assert.equal(r.els['delay-tool'].hidden,true);
    assert.equal(r.els['policy-lens'].hidden,true);
    assert.equal(r.els['policy-rows'].innerHTML,'');
    for (const id of ['early','extend','capture','receipt','add','clearPins']) assert.equal(r.els[id].disabled,true);
    assert.doesNotMatch(r.els['receipt-text'].textContent,/Offer ticket|Candidate ready/);
    assert.match(r.els['receipt-text'].textContent,/Decision not calculated/);
    assert.doesNotMatch(r.els.pins.innerHTML,/Offer ticket|Candidate ready/);
    // Even if an event handler is directly invoked outside browser input, an
    // uninitialized decision cannot produce or download a plausible receipt.
    r.els.receipt.onclick();
    assert.equal(r.downloads.length,0);
  });
}

test('v10 motion accents track actual decision and newest pin, not hypothetical scrubbing',()=>{
  const r=runController();
  assert.ifError(r.error);
  const {els}=r;
  assert.doesNotMatch(els.summary.innerHTML,/decision-updated/,'Initial result does not need motion');
  const initial=els.summary.innerHTML;
  const receipt=els['receipt-text'].textContent;
  els.boundary.onclick();
  assert.equal(els.summary.innerHTML,initial);
  assert.equal(els['receipt-text'].textContent,receipt);
  els.capture.onclick();
  assert.equal((els.pins.innerHTML.match(/pin-new/g)||[]).length,1);
  els.extend.onclick();
  assert.match(els.summary.innerHTML,/decision-updated/);
  assert.match(els.summary.innerHTML,/Offer ticket T1/);
  els.capture.onclick();
  assert.equal((els.pins.innerHTML.match(/pin-new/g)||[]).length,1);
  assert.match(els.pins.innerHTML,/class="pin pin-new"[^]*?Offer ticket T1/);
});
