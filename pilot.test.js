const {test}=require('node:test'),assert=require('node:assert/strict');
const {plan}=require('./public/match.js'),cases=require('./pilot-cases.json');
test('all 12 matched evaluation fixtures agree with the documented planner',()=>{
 assert.equal(cases.length,12);assert.equal(new Set(cases.map(c=>c.id)).size,12);
 const byGroup=new Map();
 for(const c of cases){
  const r=plan(c.window,c.tickets);assert.ok(!r.error,c.id);
  assert.equal(r.pick?.id??null,c.expected.pick,c.id);assert.equal(r.finish,c.expected.finish,c.id);assert.equal(Boolean(r.hold),c.expected.hold,c.id);
  byGroup.set(c.group,(byGroup.get(c.group)||0)+1);
 }
 assert.equal(byGroup.size,6);assert.ok([...byGroup.values()].every(n=>n===2));
});
