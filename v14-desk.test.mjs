import test from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { replay,sweep } from './shift-replay.mjs';
const require=createRequire(import.meta.url);
const {plan}=require('./public/match.js');
const {scenario,preview}=require('./public/shift.js');
const fields={start:'14:00',now:'14:15',end:'15:00',release:'absent',grace:15,setup:5,clean:5,station:'Vinyl cutter'};
const queue=[{id:1,run:15,ready:true},{id:2,run:25,ready:true},{id:3,run:40,ready:true},{id:4,run:5,ready:false},{id:5,run:0,ready:true}];
const state={fields,r:plan(fields,queue),times:['15:15','16:05','16:15','16:50']};
const file=readFileSync('workshop.csv','utf8');
test('The desk offer is reserved even when later reordering helps',()=>{
  const before=JSON.stringify(state);
  const actual=scenario(state,false);
  const result=preview(actual,file);
  assert.deepEqual(actual.jobs,[{id:'T2',run:25},{id:'T3',run:40}]);
  assert.deepEqual(actual.excluded,['T4','T5']);
  assert.equal(actual.reserved,'T1');
  assert.deepEqual(result.optimal.slots.map(s=>s.id),['T3','T2']);
  assert.match(result.notes[0],/T3 goes ahead of T2.*60 min later/);
  assert.equal(JSON.stringify(state),before);
  assert.deepEqual(result.optimal,preview(scenario(state,true),file).optimal);
});
test('No plan bypasses hold, bad inputs or the current protected interval',()=>{
  for(const r of [{hold:'Wait'},{error:'Bad input'}]){
    for(const demo of [false,true])assert.throws(()=>scenario({...state,r},demo));
  }
  assert.throws(()=>preview(scenario(state,false),'start,end\n14:59,15:45'),/15:00/);
  assert.throws(()=>preview(scenario(state,false),'start,end\n15:30,16:45\n16:00,17:00'));
});
test('Saved reports replay with identical inputs and reject edited results',()=>{
  const report=preview(scenario(state,false),file);
  const result=replay(JSON.stringify(report));
  assert.deepEqual([result.baseline,result.acrossShift,result.bypasses],[25,65,1]);
  report.optimal.minutes++;
  assert.throws(()=>replay(JSON.stringify(report)),/disagree/);
});
test('A lost ticket is named honestly when there is no other window',()=>{
  const result=preview(scenario(state,false),'start,end\n15:15,16:05');
  assert.match(result.notes[0],/T2 gets no later opening/);
});
test('Empty queues and short windows remain valid zero-offer previews',()=>{
  const s=scenario({...state,r:plan(fields,[])},false);
  assert.deepEqual(s.jobs,[]);
  const {optimal}=preview(s,'start,end\n15:00,15:04');
  assert.equal(optimal.count,0);
});
test('Amplify uses only exact training rewrites and static build output',()=>{
  const config=JSON.parse(readFileSync('amplify.jsonc','utf8'));
  assert.deepEqual(config.routes,{'/shift':{to:'/index.html'},'/training':{to:'/index.html'}});
  assert.equal(config.deploy.output_directory,'dist');
  assert.ok(!config.backend);
});
test('Full synthetic shift comparison is reproducible',()=>{
  const result=sweep();
  assert.equal(result.shifts,16384);
  assert.equal(result.moreJobs+result.sameJobsMoreTime+result.sameScore,result.shifts);
  assert.deepEqual(result, {
    shifts:16384, moreJobs:1674, sameJobsMoreTime:5114, sameScore:9596, withBypass:6788,
    baseline:{jobs:39058,minutes:794850}, optimal:{jobs:40732,minutes:933480}
  });
});

