// Independent comparison of the exact shipped read-only renderer against an
// exhaustive minute-occupancy oracle, not an observed staff study.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { fixtureCases, stressMatrix } from './benchmark.mjs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const desk = read('./public/desk.js');
const matcher = read('./public/match.js');
const updateOffset = desk.indexOf('\nfunction update(');

function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const member of Object.values(value)) deepFreeze(member);
    Object.freeze(value);
  }
  return value;
}

// Execute the unmodified production matcher and controller declarations. Only
// omit executable DOM wiring/startup, and give the helper its actual two DOM
// nodes; any attempted write to the operator controls or receipt must fail.
function renderer() {
  assert.ok(updateOffset > 0, 'controller declaration boundary');
  assert.match(desk.slice(updateOffset), /\bshowPolicies\(r\);/, 'update invokes the tested helper');
  const lens = {hidden: true, open: false};
  let rows = '', writes = 0;
  const target = {get innerHTML(){return rows}, set innerHTML(value){rows=value;writes++}};
  const allowed = new Map([['start', {value:'14:00'}], ['policy-lens', lens], ['policy-rows', target]]);
  const context = vm.createContext({document:{getElementById(id){
    assert.ok(allowed.has(id), 'read-only policy lens unexpectedly accessed #' + id);
    return allowed.get(id);
  }}});
  vm.runInContext(matcher, context, {filename:'public/match.js'});
  vm.runInContext(desk.slice(0, updateOffset), context, {filename:'public/desk.js'});
  const plan = vm.runInContext('plan', context);
  const show = vm.runInContext('showPolicies', context);
  // Populate and freeze realistic authoritative state so even an inadvertent
  // mutating call throws, then assert bindings and serialized values stay put.
  vm.runInContext(`snapshot='Staff assessment / original decision';
    decision=Object.freeze({title:'Offer ticket T1',snapshot});
    pins=Object.freeze([Object.freeze({...decision})]);
    queue=Object.freeze(queue.map(Object.freeze));
    next=4;`, context);
  const bindings = () => vm.runInContext('[queue,next,snapshot,decision,pins]', context);
  const before = bindings(), serialized = JSON.stringify(before);
  assert.equal(typeof show, 'function');
  return {
    lens, target,
    get writes(){return writes},
    render(window, tickets){
      const inputs = deepFreeze(structuredClone({window,tickets}));
      const result = deepFreeze(plan(inputs.window, inputs.tickets));
      const original = JSON.stringify(result);
      show(result);
      assert.equal(JSON.stringify(result), original, 'planner output remained unchanged');
      assert.equal(JSON.stringify(bindings()), serialized, 'operator state remained unchanged');
      for (const [i, old] of before.entries()) assert.strictEqual(bindings()[i], old, 'operator binding remained unchanged');
      return decode(rows);
    },
  };
}

const policies = ['strict','actual','max'];
function decode(html){
  if (!html) return null;
  const regex = /<tr data-policy="(strict|actual|max)"><th scope="row">([^<]+)<\/th><td>([^<]+)<\/td><td>([^<]+)<\/td><td>([^<]+)<\/td><\/tr>/g;
  const rows = [...html.matchAll(regex)];
  assert.deepEqual(rows.map(m=>m[1]), policies, 'exactly three ordered policy rows');
  assert.equal(rows.map(m=>m[0]).join(''), html, 'no unexpected policy markup');
  const parsed = {};
  for (const [,key,label,pick,skips,bypasses] of rows) {
    assert.equal(label, {strict:'Strict ready FIFO',actual:'Oldest feasible (actual)',max:'Max-run'}[key]);
    if(pick==='No offer / 0 min'){
      assert.equal(skips,'&mdash;');
      assert.equal(bypasses,'&mdash;');
      parsed[key]=null;
      continue;
    }
    const match = /^T(\d+) \/ (\d+) min$/.exec(pick);
    assert.ok(match,'readable selected ticket and nominal duration');
    assert.match(skips,/^\d+$/);
    assert.match(bypasses,/^\d+$/);
    parsed[key]={id:Number(match[1]),run:Number(match[2]),skips:Number(skips),bypasses:Number(bypasses)};
  }
  return parsed;
}

function asMinute(s) {
  if (typeof s!=='string'||!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(s)) return NaN;
  const [h,m]=s.split(':').map(Number);
  return h*60+m;
}

function reference(window,tickets) {
  const a=asMinute(window.start),b=asMinute(window.now),c=asMinute(window.end);
  if (!(a<=b&&b<c) || [window.grace,window.setup,window.clean].some(n=>!Number.isInteger(n)||n<0||n>120)) return null;
  if (window.release!=='cancel' && (window.release!=='absent'||b<a+window.grace)) return null;

  // Independent from planner rows/available/finish: enumerate every occupied
  // minute under the protected stop, then rank eligible tickets by timestamps
  // represented by their original input order, never by ticket ID.
  const admitted = [];
  for (const job of tickets) {
    if(job.ready!==true||!Number.isInteger(job.run)||job.run<1||job.run>1440)continue;
    let cursor=b, fit=true;
    for(const duration of [window.setup,job.run,window.clean]){
      for(let minuteCount=0;minuteCount<duration;minuteCount++){
        if(cursor>=c)fit=false;
        cursor++;
      }
    }
    admitted.push({id:job.id,run:job.run,fit,index:admitted.length});
  }
  const eligible = admitted.filter(t=>t.fit);
  const maxRanked = [...eligible].sort((x,y)=>y.run-x.run || x.index-y.index);
  const choices = {strict:admitted[0]?.fit?admitted[0]:null,actual:eligible[0],max:maxRanked[0]};
  return Object.fromEntries(Object.entries(choices).map(([key,job])=>[key,job?{
    id:job.id,run:job.run,skips:job.index,bypasses:eligible.filter(t=>t.index<job.index).length
  }:null]));
}

function aggregate(cases,t){
  const ui=renderer();
  const blank=()=>({offers:0,run:0,skips:0,bypasses:0,bypassWindows:0});
  const report={windows:cases.length,heldOrError:0,authorized:0,feasible:0,strict:blank(),actual:blank(),max:blank(),differentMax:0};
  for (const {id,window,tickets} of cases) {
    // Start the next render with the disclosure open (as if the operator was
    // already comparing a previous valid window). The hold path must clear it.
    ui.lens.open=true;
    const expected=reference(window,tickets);
    const actual=ui.render(window,tickets);
    assert.deepEqual(actual,expected,id);
    if (expected===null){
      report.heldOrError++;
      assert.equal(ui.lens.hidden,true,id);
      assert.equal(ui.lens.open,false,id);
      assert.equal(ui.target.innerHTML,'',id);
      continue;
    }
    report.authorized++;
    assert.equal(ui.lens.hidden,false,id);
    assert.equal(ui.lens.open,true,id+' preserves open state');
    if(actual.actual)report.feasible++;
    if(actual.actual?.id!==actual.max?.id)report.differentMax++;
    for (const key of policies) if (actual[key]){
      const {run,skips,bypasses}=actual[key], m=report[key];
      m.offers++;m.run+=run;m.skips+=skips;m.bypasses+=bypasses;
      if(bypasses)m.bypassWindows++;
    }
  }
  t.diagnostic(JSON.stringify(report));
  return report;
}

test('shipped comparator matches the independent oracle on all 12 fictional fixtures',t=>{
  assert.deepEqual(aggregate(fixtureCases(),t),{
    windows:12,heldOrError:4,authorized:8,feasible:6,
    strict:{offers:4,run:96,skips:0,bypasses:0,bypassWindows:0},
    actual:{offers:6,run:145,skips:2,bypasses:0,bypassWindows:0},
    max:{offers:6,run:145,skips:2,bypasses:0,bypassWindows:0},
    differentMax:0
  });
});

test('shipped comparator matches all 1040 synthetic stress windows and trade-off totals',t=>{
  assert.deepEqual(aggregate(stressMatrix(),t),{
    windows:1040,heldOrError:520,authorized:520,feasible:224,
    strict:{offers:160,run:1818,skips:0,bypasses:0,bypassWindows:0},
    actual:{offers:224,run:3214,skips:70,bypasses:0,bypassWindows:0},
    max:{offers:224,run:6204,skips:210,bypasses:114,bypassWindows:98},
    differentMax:98
  });
});

const valid={start:'10:00',now:'10:15',end:'11:00',grace:15,setup:5,clean:5,release:'absent'};
const job=(id,run,ready=true)=>({id,run,ready});
test('queue order, max-run ties, skipped invalid rows, exact capacity and bypasses',()=>{
  const ui=renderer();
  const tickets=[job(70,35),job(5,35),job(9,15),job(1,50)];
  assert.deepEqual(ui.render(valid,tickets), {
    strict:{id:70,run:35,skips:0,bypasses:0},
    actual:{id:70,run:35,skips:0,bypasses:0},
    max:{id:70,run:35,skips:0,bypasses:0}
  });
  const mixed=[job(11,40),job(8,12,false),job(6,0),job(33,5.5),
    job(20,NaN),job(80,1441),job(18,5,'true'),job(99,15),job(31,25),job(2,25)];
  assert.deepEqual(ui.render(valid,mixed),{
    strict:null,
    actual:{id:99,run:15,skips:1,bypasses:0},
    max:{id:31,run:25,skips:2,bypasses:1}
  });
  const threeBypasses=[job(91,5),job(15,15),job(21,39),job(9,25),job(1,35)];
  assert.deepEqual(ui.render(valid,threeBypasses),{
    strict:{id:91,run:5,skips:0,bypasses:0},
    actual:{id:91,run:5,skips:0,bypasses:0},
    max:{id:1,run:35,skips:4,bypasses:3}
  });
});

test('invalid inputs and every hold clear stale comparison without mutating receipt state',()=>{
  const ui=renderer(),tickets=[job(1,15)];
  const invalid=[
    {now:''},{end:'25:00'},{start:'10:16'},{end:'10:15'},
    {grace:-1},{setup:121},{clean:0.5},
    {release:'pending'},{release:'unrecognized'},
    {now:'10:14'},{end:'10:16',grace:20}
  ];
  for (const change of invalid){
    ui.render(valid,tickets);
    assert.notEqual(ui.target.innerHTML,'');
    ui.lens.open=true;
    assert.equal(ui.render({...valid,...change},tickets),null,JSON.stringify(change));
    assert.equal(ui.lens.hidden,true);
    assert.equal(ui.lens.open,false);
    assert.equal(ui.target.innerHTML,'');
  }
  const noFit={strict:null,actual:null,max:null};
  assert.deepEqual(ui.render({...valid,setup:35,clean:35},tickets),noFit);
  assert.equal(ui.lens.hidden,false);
  assert.deepEqual(ui.render(valid,[]),noFit);
  assert.deepEqual(ui.render({...valid,now:'10:05',release:'cancel'},tickets),reference({...valid,now:'10:05',release:'cancel'},tickets));
});

test('unchanged authorized rendering does not rewrite policy rows or close disclosure',()=>{
  const ui=renderer(),tickets=[job(1,15),job(2,20)];
  ui.render(valid,tickets);
  ui.lens.open=true;
  const writes=ui.writes;
  assert.deepEqual(ui.render(valid,tickets),reference(valid,tickets));
  assert.equal(ui.writes,writes);
  assert.equal(ui.lens.open,true);
  ui.render({...valid,release:'pending'},tickets);
  const holdWrites=ui.writes;
  ui.render({...valid,release:'pending'},tickets);
  assert.equal(ui.writes,holdWrites);
  assert.equal(ui.lens.open,false);
});
