import assert from 'node:assert/strict';
import { test } from 'node:test';
import { capacityCases, capacityProof, carryoverCases, carryoverProof, judgeReport } from './judge-replay.mjs';

test('full documented 50-ticket envelope: every inclusive minute, independent occupancy, hold and input isolation',()=>{
  const cases=capacityCases(), before=structuredClone(cases), result=capacityProof(cases);
  assert.deepEqual(cases,before);
  assert.deepEqual(result.map(r=>[r.tickets,r.ranges,r.minuteComparisons,r.authorityControls]),[[50,51,1439,2],[50,51,60,2]]);
  assert.deepEqual(result[0].firstRange,{ticket:1,from:'00:00',through:'00:39',start:0,length:40});
  assert.deepEqual(result[0].noFitRange,{ticket:null,from:'23:32',through:'23:58',start:1412,length:27});
  assert.deepEqual(result[1].lastFit,{ticket:50,from:'01:04',through:'01:04',start:49,length:1});
  assert.deepEqual(result[1].noFitRange,{ticket:null,from:'01:05',through:'01:14',start:50,length:10});
});
test('carryover replay conserves queue order and exposes both usefulness and long-job limit',()=>{
  const cases=carryoverCases(), before=structuredClone(cases), results=carryoverProof(cases);
  assert.deepEqual(cases,before);
  const [long,short,order,authority]=results.map(x=>x.results);
  assert.deepEqual(long.benchshare.trace.map(t=>t.ticket),['S','M','L']);
  assert.deepEqual(long.strictReadyFifo.trace.map(t=>t.ticket),[null,null,'L']);
  assert.equal(long.benchshare.oldestInitialOfferWindow,3);
  assert.equal(long.benchshare.oldestTimeDeferrals,2);
  assert.equal(short.benchshare.offers,5);
  assert.equal(short.strictReadyFifo.offers,0);
  assert.deepEqual(short.benchshare.remaining,['L']);
  assert.equal(short.benchshare.oldestTimeDeferrals,5);
  assert.equal(short.benchshare.oldestInitialOfferWindow,null);
  assert.deepEqual(order.benchshare.trace.map(t=>t.ticket),['A','C','B']);
  assert.deepEqual(order.maxRun.trace.map(t=>t.ticket),['B','C','A']);
  assert.equal(order.maxRun.earlierFeasibleBypasses,2);
  assert.deepEqual(authority.benchshare.trace.map(t=>t.ticket),[null,null,'R','P']);
  assert.deepEqual(authority.benchshare.trace.map(t=>t.authority),['hold','hold','authorized','authorized']);
  for(const scenario of results) {
    for(const p of Object.values(scenario.results)) assert.equal(p.invalidOffers,0);
    assert.equal(scenario.results.benchshare.earlierFeasibleBypasses,0);
  }
});
test('judge report ties independent stress denominators, capacity and carryover to matcher hash',()=>{
  const r=judgeReport();
  assert.equal(r.fixedFixtures,12);
  assert.deepEqual([r.stressWindows,r.heldWindows,r.authorizedWindows,r.authorizedNoFit,r.feasibleWindows],[1040,520,520,296,224]);
  assert.deepEqual(r.policies.map(p=>p.validOffers),[160,224,224]);
  assert.deepEqual(r.policies.map(p=>p.invalidOffers),[0,0,0]);
  assert.equal(r.policies[2].feasibleBypassInstances,114);
  assert.equal(r.policies[2].windowsWithBypass,98);
  assert.match(r.matcherSha256,/^[a-f0-9]{64}$/);
  assert.equal(r.carryoverMatcherChecks,45);
});
