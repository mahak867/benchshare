// Reproducible fictional checks. The reference enumerates minutes for each
// job, independently of plan(), its reason strings and the UI renderer.
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const read=name=>readFileSync('public/'+name+'.js','utf8');
const ctx=vm.createContext({document:{getElementById:()=>({value:'14:00'})}});
vm.runInContext(read('match')+'\n'+read('desk').split('\nfunction update(')[0],ctx);
const fields={start:'14:00',now:'14:15',end:'15:00',grace:15,setup:5,clean:5,release:'absent'};
const tickets=[{id:1,ready:true,run:40},{id:2,ready:false,run:15},{id:3,ready:true,run:25}];
const gaps=['15:15','15:50','16:00','16:50'];
function preview(f=fields,t=tickets,times=gaps,delay=false){
  const current=ctx.plan(f,t);
  if(current.rows)current.rows.forEach(Object.freeze);
  if(current.rows)Object.freeze(current.rows);
  return ctx.projectGaps(f,Object.freeze(current),Object.freeze(times),delay);
}
test('held and invalid assessments block the entire rehearsal',()=>{
  for(const changes of [{release:'pending'},{release:'other'},{now:'14:14'},{grace:60},{clean:-1},{end:'08:00'}])
    assert.equal(preview({...fields,...changes}),null);
});
test('same-day validation rejects stale partial plans, accepts adjacency and one gap',()=>{
  for(const times of [['','','',''],['','15:01','',''],['14:59','15:45','',''],['15:00','15:00','',''],
    ['23:59','00:00','',''],['15:00','15:55','15:54','17:00'],['15:00','15:55','15:55','24:00']]){
    const p=preview(fields,tickets,times);
    assert.ok(p.error);assert.equal(p.slots,undefined);
  }
  assert.equal(preview(fields,tickets,['','','15:00','15:50']).slots[1].ticket.id,1);
  assert.equal(preview(fields,tickets,['15:00','15:50','15:50','15:51'],true).slots[1].size,0);
  assert.equal(preview(fields,[]).note,'No tickets in line.');
});
test('one minute can switch to a shorter ticket, never bypass an earlier feasible ticket',()=>{
  const jobs=[...tickets,{id:4,run:39,ready:true},{id:5,run:39,ready:true}];
  assert.equal(preview(fields,jobs).slots[1].ticket.id,1);
  const after=preview(fields,jobs,gaps,true);
  assert.equal(after.slots[1].ticket.id,4);
  assert.deepEqual(Array.from(after.line,j=>j.id),[1,2,5]);
});
test('independent minute simulation agrees on 2,400 synthetic shift previews',t=>{
  const stamp=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
  let count=0,changes=0;
  for(const n of [0,1,3,9,50])for(let seed=0;seed<240;seed++){
    const f={...fields,setup:seed%8,clean:Math.floor(seed/8)%10};
    const jobs=Array.from({length:n},(_,i)=>({id:i+10,ready:(i+seed)%4!==0,
      run:[0,NaN,3.5,1441,1,15,20,33,40,51,120,1440][(seed*7+i*5)%12]}));
    const stopA=900+1+seed%59,stopB=970+1+seed%85;
    const times=['15:00',stamp(stopA),'16:10',stamp(stopB)];
    let onTime;
    for(const delayed of [false,true]){
      const rest=jobs.slice(),p=preview(f,jobs,times,delayed);
      function take(begin,end){
        const i=rest.findIndex(j=>{
          if(!j.ready||!Number.isInteger(j.run)||j.run<1||j.run>1440)return false;
          let clock=begin;
          for(const duration of [f.setup,j.run,f.clean])
            for(let m=0;m<duration;m++)if(++clock>end)return false;
          return true;
        });
        return i===-1?undefined:rest.splice(i,1)[0].id;
      }
      const current=take(855,900);
      const expected=[take(900,stopA),take(970+Number(delayed),stopB)];
      const chosen=jobs.filter(j=>[current,...expected].includes(j.id));
      assert.equal(p.total,chosen.length+' of '+jobs.length+' tickets / '+chosen.reduce((n,j)=>n+j.run,0)+' planned run min');
      assert.deepEqual(Array.from(p.slots,s=>s.ticket?.id),expected);
      assert.deepEqual(Array.from(p.line,j=>j.id),rest.map(j=>j.id));
      if(!delayed)onTime=expected[1];
      else if(onTime!==expected[1])changes++;
      count++;
    }
  }
  assert.equal(count,2400);
  assert.ok(changes>0);
  t.diagnostic(count+' synthetic previews, '+changes+' changed B selections across 1,200 paired delays.');
});
