'use strict';
function clock(n) {
  return [Math.floor(n/60),n%60].map(v=>String(v).padStart(2,'0')).join(':');
}
function minute(s) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(s) ? Number(s.slice(0,2))*60+Number(s.slice(3)) : NaN;
}
function plan({start,now,end,grace,setup,clean,release},queue) {
  const a=minute(start), b=minute(now), c=minute(end);
  const valid=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
  if(!(a<=b&&b<c)||![grace,setup,clean].every(n=>valid(n,0,120)))
    return {error:'Check the same-day times and allowances. Review at or after start and before hard stop. Use 0–120 whole minutes.'};
  const left=c-b, available=left-setup-clean;
  const hold=release==='cancel'?'' : release!=='absent' ? 'Wait for staff to confirm release.' :
    a+grace>=c?'Grace period covers the remaining slot.' :
    b<a+grace?'Keep the reservation until '+clock(a+grace)+'.':'';
  const rows=queue.map(job=>{
    let reason=job.ready!==true?'Staff checks pending':!valid(job.run,1,1440)?'Check estimate':
      job.run>available?(job.run-available)+' min over':'Fits';
    return {...job,reason};
  });
  const pick=hold?null:rows.find(j=>j.reason==='Fits');
  const latestSetup=pick?clock(c-clean-pick.run-setup):null;
  return {left,available,hold,rows,pick,latestSetup,finish:pick?clock(b+setup+pick.run+clean):null};
}
// A hypothetical delay changes only review time. Reapply every release and fit rule.
function delayPreview(fields,queue,minutes) {
  const current=plan(fields,queue);
  if(!current.pick || !Number.isInteger(minutes) || minutes<0 || minutes>=current.left)return null;
  const now=clock(minute(fields.now)+minutes);
  const later=plan({...fields,now},queue);
  return {now,ticket:later.pick?.id??null,finish:later.finish};
}
if(typeof module!=='undefined') module.exports={plan,minute,clock,delayPreview};
