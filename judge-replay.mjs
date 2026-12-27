/** Judge-facing reproducible evidence for the existing engine. No deployment,
 * dependencies, network, staff measurements or simulated real usage. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildReport } from './benchmark.mjs';
import matcher from './public/match.js';

const { plan, delayPreview, handoffWindows } = matcher;
const minute = v => Number(v.slice(0, 2)) * 60 + Number(v.slice(3));
const clock = n => `${String(Math.floor(n/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`;
const job = (id, run, ready=true) => ({id,run,ready});
const valid = t => t.ready === true && Number.isInteger(t.run) && t.run > 0 && t.run <= 1440;
const allowed = (f, at=minute(f.now)) => f.release === 'cancel' ||
  f.release === 'absent' && at >= minute(f.start)+f.grace && minute(f.start)+f.grace < minute(f.end);

// Independent minute occupancy; do not import production arithmetic/helpers.
function placement(f,t,at) {
  let cursor=at; const stop=minute(f.end);
  for(const phase of [f.setup,t.run,f.clean]) for(let i=0;i<phase;i++) {
    if(cursor>=stop) return null;
    cursor++;
  }
  return clock(cursor);
}
function feasible(f,queue,at=minute(f.now)) {
  if(!allowed(f,at)) return [];
  return queue.filter(t=>valid(t)&&placement(f,t,at)!==null);
}
function snapshot(f,queue,at=minute(f.now)) {
  const t=feasible(f,queue,at)[0];
  return {now:clock(at),ticket:t?.id??null,finish:t?placement(f,t,at):null};
}

export function capacityCases() {
  return [
    {id:'full-same-day-envelope',fields:{start:'00:00',now:'00:00',end:'23:59',grace:0,setup:0,clean:0,release:'cancel'},
      queue:Array.from({length:50},(_,i)=>job(i+1,1400-i*28))},
    {id:'50-consecutive-exact-fit-cutoffs',fields:{start:'00:00',now:'00:15',end:'01:15',grace:15,setup:5,clean:5,release:'absent'},
      queue:Array.from({length:50},(_,i)=>job(i+1,50-i))},
  ];
}
export function capacityProof(cases=capacityCases()) {
  const report=[];
  for(const {id,fields,queue} of cases) {
    const before=structuredClone({fields,queue}), first=minute(fields.now), end=minute(fields.end);
    const actual=handoffWindows(fields,queue), expected=[];
    let comparisons=0;
    for(let at=first;at<end;at++) {
      const outcome=snapshot(fields,queue,at), last=expected.at(-1);
      if(last?.ticket===outcome.ticket) { last.through=outcome.now; last.length++; }
      else expected.push({ticket:outcome.ticket,from:outcome.now,through:outcome.now,start:at-first,length:1});
      assert.deepEqual(delayPreview(fields,queue,at-first),outcome,`${id} preview at ${outcome.now}`);
      comparisons++;
    }
    assert.deepEqual(actual,expected,`${id} inclusive frontier`);
    assert.deepEqual({fields,queue},before,`${id} inputs unchanged`);
    assert.equal(queue.length,50);
    assert.equal(actual.length,51);
    assert.equal(actual.reduce((n,r)=>n+r.length,0),end-first);
    assert.deepEqual(actual.slice(0,-1).map(r=>r.ticket),queue.map(t=>t.id));
    assert.equal(actual.at(-1).ticket,null);
    // Authority is separate from fit even with a full queue. No preview under hold.
    for(const release of ['pending','absent']) {
      const held={...fields,release,grace:120};
      assert.ok(plan(held,queue).hold);
      assert.equal(plan(held,queue).pick,null);
      assert.deepEqual(handoffWindows(held,queue),[]);
      assert.equal(delayPreview(held,queue,0),null);
    }
    report.push({id,tickets:queue.length,minuteComparisons:comparisons,ranges:actual.length,
      firstRange:actual[0],lastFit:actual.at(-2),noFitRange:actual.at(-1),
      authorityControls:2,inputsUnchanged:true});
  }
  return report;
}

// Each window is a separate fictional opportunity in chronological order, not a
// concurrent booking or real schedule. A selected ticket is assumed to complete
// and is removed for the next window. Readiness and arrivals are exogenous.
const window = (capacity,patch={}) => ({start:'10:00',now:'10:15',end:clock(615+10+capacity),grace:15,setup:5,clean:5,release:'absent',...patch});
const step = (capacity,options={}) => ({fields:window(capacity,options.fields), arrivals:options.arrivals??[], ready:options.ready??[]});
export function carryoverCases() {
  return [
    {id:'long-gap-eventually-arrives',initial:[job('L',40),job('S',10),job('M',20)],steps:[step(20),step(20),step(40)]},
    {id:'never-a-long-enough-gap',initial:[job('L',40),job('S1',10)],steps:[step(15),...Array.from({length:4},(_,i)=>step(15,{arrivals:[job(`S${i+2}`,10)]}))]},
    {id:'duration-vs-queue-order',initial:[job('A',10),job('B',20),job('C',15)],steps:[step(20),step(15),step(20)]},
    {id:'authority-and-readiness-change',initial:[job('P',20,false),job('R',10)],steps:[step(20,{fields:{release:'pending'}}),step(20,{fields:{now:'10:14'}}),step(20),step(20,{ready:['P']})]},
  ];
}
const policies=['strictReadyFifo','benchshare','maxRun'];
export function carryoverProof(cases=carryoverCases()) {
  return cases.map(({id,initial,steps})=>{
    const results={};
    for(const policy of policies) {
      let queue=structuredClone(initial), offers=0, runMinutes=0, invalidOffers=0, bypasses=0, oldestTimeDeferrals=0;
      let oldestInitialOfferWindow=null;
      const seen=new Set(queue.map(t=>t.id)), trace=[];
      assert.equal(seen.size,queue.length);
      for(const [index,{fields,arrivals,ready}] of steps.entries()) {
        for(const t of arrivals) { assert.ok(!seen.has(t.id),'ticket IDs are unique'); seen.add(t.id); queue.push({...t}); }
        for(const t of queue) if(ready.includes(t.id)) t.ready=true;
        const before=queue.map(t=>t.id), eligible=feasible(fields,queue), readyJobs=queue.filter(valid), first=readyJobs[0];
        const expected=eligible[0]?.id??null;
        // Always run the actual production matcher and compare to the independent
        // reference, even on the comparator policies' diverging queue histories.
        const actual=plan(fields,queue);
        assert.ok(!actual.error);
        assert.equal(actual.pick?.id??null,expected);
        assert.equal(Boolean(actual.hold),!allowed(fields));
        const chosen=policy==='benchshare' ? actual.pick?.id??null : policy==='strictReadyFifo' ?
          (first&&eligible.some(t=>t.id===first.id)?first.id:null) :
          eligible.reduce((best,t)=>!best||t.run>best.run?t:best,null)?.id??null;
        if(allowed(fields) && queue[0] && valid(queue[0]) && placement(fields,queue[0],minute(fields.now))===null) oldestTimeDeferrals++;
        if(chosen!==null) {
          const t=eligible.find(t=>t.id===chosen);
          if(!t) invalidOffers++;
          else {
            offers++; runMinutes+=t.run;
            bypasses+=eligible.slice(0,eligible.findIndex(t=>t.id===chosen)).length;
            if(chosen===initial[0].id) oldestInitialOfferWindow=index+1;
            queue=queue.filter(p=>p.id!==chosen);
          }
        }
        trace.push({window:index+1,authority:allowed(fields)?'authorized':'hold',queueBefore:before,ticket:chosen,queueAfter:queue.map(t=>t.id)});
      }
      assert.equal(invalidOffers,0);
      results[policy]={offers,nominalRunMinutes:runMinutes,invalidOffers,earlierFeasibleBypasses:bypasses,
        oldestTimeDeferrals,oldestInitialOfferWindow,remaining:queue.map(t=>t.id),trace};
    }
    return {id,windows:steps.length,results};
  });
}

export function judgeReport() {
  const core=buildReport(), safe=core.safePolicyComparison.stress;
  const matcherSha256=createHash('sha256').update(readFileSync(new URL('./public/match.js',import.meta.url))).digest('hex');
  const carryover=carryoverProof(), capacity=capacityProof();
  return {scope:'Synthetic engineering checks only; no real staff, actual bookings, throughput or fairness over time measured.',
    matcherSha256, fixedFixtures:core.fixture.windows, stressWindows:safe.windows, authorizedWindows:safe.authorizedWindows,
    heldWindows:safe.windows-safe.authorizedWindows, authorizedNoFit:safe.authorizedWindows-safe.feasibleOpportunityWindows,
    feasibleWindows:safe.feasibleOpportunityWindows,
    policies:[['strict ready FIFO',safe.strictReadyFifo],['BenchShare',safe.oldestFeasible],['max-run',safe.maxRun]].map(([name,p])=>({name,
      validOffers:p.validOffers,invalidOffers:p.invalidOffers,nominalRunMinutes:p.nominalRunMinutes,
      feasibleBypassInstances:p.earlierFeasibleTicketBypasses,windowsWithBypass:p.offerWindowsBypassingEarlierFeasibleTicket})),
    capacity,carryover,carryoverMatcherChecks:carryover.reduce((n,c)=>n+c.windows*policies.length,0),
    limitations:['Isolated stress cases are deliberately constructed, not population samples.',
      'Carryover is a test harness, not an application feature. It assumes every offered job completes; no new booking is made.',
      'An oldest long job may remain unserved forever if no sufficiently long window occurs. No starvation-free or fairness guarantee.',
      'The reported matcher hash is local; compare with the separately verified release archive. This does not attest live hosting or toolkit acceptance.']};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url) console.log(JSON.stringify(judgeReport(),null,2));
