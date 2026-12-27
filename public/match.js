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
// A shrinking window cannot make an ineligible job eligible. Only successively
// shorter, ready jobs can take over the first-fit recommendation. Each range is
// inclusive and stops before the hard stop; no authority or queue state changes.
function handoffWindows(fields,queue) {
  const current=plan(fields,queue);
  if(!current.pick)return [];
  const begin=minute(fields.now),stop=minute(fields.end),overhead=fields.setup+fields.clean;
  let cursor=begin;
  const windows=[];
  for(const row of current.rows){
    if(row.reason!=='Fits')continue;
    const through=stop-overhead-row.run;
    if(through<cursor)continue;
    windows.push({ticket:row.id,from:clock(cursor),through:clock(through),start:cursor-begin,length:through-cursor+1});
    cursor=through+1;
  }
  if(cursor<stop)windows.push({ticket:null,from:clock(cursor),through:clock(stop-1),start:cursor-begin,length:stop-cursor});
  return windows;
}
if(typeof module!=='undefined') module.exports={plan,minute,clock,delayPreview,handoffWindows};
