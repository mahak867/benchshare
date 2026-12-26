const {test}=require('node:test'),assert=require('node:assert/strict');
const {plan,minute}=require('./public/match.js');
const slot={start:'14:00',now:'14:15',end:'15:00',grace:15,release:'absent',setup:5,clean:5};
const queue=[{id:1,run:40,ready:true},{id:2,run:15,ready:false},{id:3,run:25,ready:true}];
const check=(changes={},jobs=queue)=>plan({...slot,...changes},jobs);
test('skip overlong and unchecked tickets without reordering',()=>{assert.equal(check().pick.id,3);assert.equal(check().finish,'14:50');assert.equal(check({end:'15:05'}).pick.id,1)});
test('grace boundary',()=>{assert.ok(check({now:'14:14'}).hold);assert.equal(check().pick.id,3)});
test('early release bypasses grace',()=>assert.equal(check({now:'14:05',release:'cancel'}).pick.id,1));
test('unconfirmed holds',()=>assert.ok(check({release:'pending'}).hold));
test('one minute over vs exact fit',()=>{assert.equal(check({clean:1}).rows[0].reason,'1 min over');assert.equal(check({clean:0}).finish,'15:00')});
test('invalid input',()=>{for(const item of [{now:''},{now:'15:00'},{end:'00:10'},{grace:-1},{setup:1.5},{clean:NaN}])assert.ok(check(item).error);assert.ok(Number.isNaN(minute('24:00')))});
test('no match',()=>{assert.equal(check({},[]).pick,undefined);assert.equal(check({setup:50}).pick,undefined)});
test('earlier ticket restored after checks',()=>assert.equal(check({},queue.map(j=>({...j,ready:true}))).pick.id,2));
test('no invalid estimate qualifies',()=>{for(const run of [0,-1,NaN,1.25,Infinity])assert.equal(check({},[{run,ready:true}]).pick,undefined)});
test('all minute boundaries',()=>{for(let run=1;run<100;run++)for(let clean=0;clean<=45;clean++){const r=check({clean},[{run,ready:true}]);assert.equal(!!r.pick,run+5+clean<=45);if(r.pick)assert.ok(minute(r.finish)<=900)}});

const {delayPreview,clock}=require('./public/match.js');
test('delay rehearsal preserves the queue and detects the exact first-fit change',()=>{
 const original=JSON.stringify(queue);
 assert.equal(check().latestSetup,'14:25');
 assert.deepEqual(delayPreview(slot,queue,10),{now:'14:25',ticket:3,finish:'15:00'});
 assert.equal(delayPreview(slot,queue,11).ticket,null);
 const extended={...slot,end:'15:05'};
 assert.equal(delayPreview(extended,queue,0).ticket,1);
 assert.equal(delayPreview(extended,queue,1).ticket,3);
 assert.equal(JSON.stringify(queue),original);
 assert.equal(slot.now,'14:15');
});
test('delay cannot override a hold, invalid window or hard stop',()=>{
 for(const edits of [{release:'pending'},{now:'14:14'},{end:'14:22'},{clean:-1}])
  assert.equal(delayPreview({...slot,...edits},queue,2),null);
 for(const n of [-1,NaN,0.5,45,120])assert.equal(delayPreview(slot,queue,n),null);
});
test('every cutoff fits through its last minute and expires one minute later',()=>{
 for(let run=1;run<=35;run++){
  const jobs=[{id:1,run,ready:true}];
  const d=35-run;
  assert.equal(check({},jobs).latestSetup,clock(855+d));
  assert.equal(delayPreview(slot,jobs,d).finish,'15:00');
  assert.equal(delayPreview(slot,jobs,d+1).ticket,null);
 }
});

const {handoffWindows}=require('./public/match.js');
test('complete handoff frontier gives contiguous inclusive windows and skips longer, unchecked or invalid jobs',()=>{
 const fields={...slot,end:'15:05'};
 const jobs=[{id:1,run:40,ready:true},{id:2,run:25,ready:false},{id:3,run:25,ready:true},{id:4,run:30,ready:true},{id:5,run:10,ready:true},{id:6,run:0,ready:true}];
 assert.deepEqual(handoffWindows(fields,jobs),[
  {ticket:1,from:'14:15',through:'14:15',start:0,length:1},
  {ticket:3,from:'14:16',through:'14:30',start:1,length:15},
  {ticket:5,from:'14:31',through:'14:45',start:16,length:15},
  {ticket:null,from:'14:46',through:'15:04',start:31,length:19}
 ]);
 for(const edits of [{release:'pending'},{now:'14:14'},{end:'14:22'},{setup:-1}])assert.deepEqual(handoffWindows({...fields,...edits},jobs),[]);
 for(const w of handoffWindows(fields,jobs))for(let d=w.start;d<w.start+w.length;d++)assert.equal(delayPreview(fields,jobs,d).ticket,w.ticket);
});
test('every generated frontier minute agrees with a fresh plan, including zero-overhead final minute',()=>{
 for(let a=1;a<=40;a+=3)for(let b=1;b<=40;b+=4)for(let c=1;c<=40;c+=7){
  const fields={...slot,setup:0,clean:0};
  const jobs=[{id:1,run:a,ready:true},{id:2,run:b,ready:true},{id:3,run:c,ready:true}];
  const ranges=handoffWindows(fields,jobs);
  assert.equal(ranges.reduce((n,w)=>n+w.length,0),45);
  for(let d=0;d<45;d++){
   const w=ranges.find(w=>d>=w.start&&d<w.start+w.length);
   assert.equal(w.ticket,plan({...fields,now:clock(855+d)},jobs).pick?.id??null);
  }
 }
});
