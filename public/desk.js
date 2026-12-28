'use strict';
const by=id=>document.getElementById(id);
const seed=()=>[{id:1,run:40,ready:true},{id:2,run:15,ready:false},{id:3,run:25,ready:true}];
let queue=seed(),next=4,snapshot='',decision=null,pins=[];
let renderedSummary='',renderedStats='',renderedDecisionKey='',renderedPolicyRows='';
let previousStart=by('start').value;
const formatPin=(p,i)=>'Comparison '+(i+1)+'\n'+p.snapshot;
function refreshReceipt(){
  const comparisons=pins.length?'\n\nPinned comparisons (session only):\n'+pins.map(formatPin).join('\n\n'):'';
  by('receipt-text').textContent=decision?snapshot+comparisons:'Correct the booking inputs before saving a decision.';
}
function drawPins(newIndex=-1){
  refreshReceipt();
  by('pins').innerHTML=pins.length?pins.map((p,i)=>'<article class="pin'+(i===newIndex?' pin-new':'')+'"><span class="pin-number">'+String(i+1).padStart(2,'0')+'</span><div><b>'+p.title+'</b><p>'+p.station+' · '+p.now+'–'+p.end+'</p><p>'+p.detail+'</p></div></article>').join(''):'<p class="empty"><span>No comparison pinned.</span> Pin a decision, then change the booking window to see the difference.</p>';
  by('pin-status').textContent=pins.length ? pins.length+' of 3 pinned · Included in download' : '';
  by('clearPins').disabled=!pins.length;
  by('capture').disabled=!decision||pins.length>=3;
}
function draw(){
  by('queue').replaceChildren();
  for(const job of queue){
    const row=document.createElement('div');
    row.className='ticket';
    row.innerHTML='<b>T'+job.id+'</b><label>Run (min)<input type="number" min="1" max="1440" value="'+job.run+'" aria-label="Ticket '+job.id+' run minutes" aria-describedby="why'+job.id+'"></label><label><input type="checkbox" '+(job.ready?'checked':'')+' aria-label="Ticket '+job.id+' ready" aria-describedby="why'+job.id+'"> Ready</label><button aria-label="Remove ticket '+job.id+'">×</button><span id="why'+job.id+'"></span>';
    const [duration,ready]=row.querySelectorAll('input');
    duration.oninput=()=>{job.run=duration.valueAsNumber;update(false,job.id)};
    ready.onchange=()=>{job.ready=ready.checked;update(false,job.id)};
    row.querySelector('button').onclick=()=>{
      const index=queue.indexOf(job);
      queue.splice(index,1);
      const adjacent=queue[index]||queue[index-1];
      draw();
      if(adjacent)by('why'+adjacent.id).parentElement.querySelector('button').focus();
      else by('add').focus();
    };
    by('queue').append(row);
  }
  by('count').textContent=queue.length+' / 50';
  if(!queue.length)by('queue').textContent='No tickets yet. Add one to check a job.';
  by('add').disabled=queue.length>=50;
  update(true);
}
// Tick spacing is shared by the allocation and preview. The hard stop
// stays at 100%, even though the last selectable start is one minute earlier.
const tickStep=minutes=>100*(minutes>180?30:minutes>60?10:5)/minutes+'%';
function configureDelay(fields, result) {
  const slider=by('delay'), jump=by('boundary'), status=by('delay-result');
  const count=by('delay-count'), cutoff=by('delay-cutoff');
  const setStatus=message=>{if(status.textContent!==message)status.textContent=message};
  by('delay-tool').hidden=!result.pick;
  by('delay-controls').hidden=!result.pick || result.left<2;
  slider.oninput=jump.onclick=null;
  slider.value=0;
  slider.removeAttribute('aria-valuetext');
  count.textContent='';
  setStatus('');
  by('handoff-detail').hidden=!result.pick;
  by('handoff-windows').innerHTML='';
  if(!result.pick){cutoff.textContent='';return;}
  const windows=handoffWindows(fields,queue);
  by('handoff-label').textContent='All setup-start windows ('+windows.length+')';
  by('handoff-windows').innerHTML=windows.map(w=>'<li><span>'+w.from+(w.through===w.from?'':'–'+w.through)+'</span><strong>'+(w.ticket===null?'No ready fit':'Ticket T'+w.ticket)+'</strong></li>').join('');

  const change=result.available-result.pick.run+1;
  const target=Math.min(change,result.left-1);
  const canTestExpiry=change<result.left;
  const handoff=canTestExpiry?delayPreview(fields,queue,target):null;
  const next=handoff?(handoff.ticket===null?'No fit':'T'+handoff.ticket)+' from '+handoff.now:'Last valid minute before '+fields.end;
  cutoff.textContent='T'+result.pick.id+' through '+result.latestSetup+' · '+next;
  if(by('delay-controls').hidden)return;

  slider.max=result.left-1;
  by('delay-start').textContent=fields.now+' review';
  by('delay-end').textContent=fields.end+' hard stop';
  const ruler=by('delay-ruler').style;
  ruler.setProperty('--selectable',100*(result.left-1)/result.left+'%');
  ruler.setProperty('--change',100*target/result.left+'%');
  ruler.setProperty('--tick',tickStep(result.left));
  ruler.setProperty('--handoffs',windows.flatMap((w,i)=>{
    const color=w.ticket===null?'#74847A':i===0?'#D7ED91':i%2?'#9AC9D4':'#F0B384';
    return [color+' '+(100*w.start/result.left)+'%',color+' '+(100*(w.start+w.length)/result.left)+'%'];
  }).join(','));
  function show(){
    const delay=Number(slider.value);
    const preview=delayPreview(fields,queue,delay);
    if(!preview)return;
    count.textContent=preview.now+' · +'+delay+' min';
    slider.setAttribute('aria-valuetext',preview.now+', '+delay+' minute'+(delay===1?'':'s')+' after review');
    const outcome=preview.ticket===null?'No ready ticket fits.':'T'+preview.ticket+' fits. Cleanup ends at '+preview.finish+'.';
    const atLastValid=!canTestExpiry&&delay===target;
    setStatus(delay?'At '+preview.now+' · '+outcome+(atLastValid?' The next minute is the hard stop.':''):'');
    jump.textContent=delay?'Clear delay':canTestExpiry?'Test +'+change+' min':'Last valid minute';
  }
  slider.oninput=show;
  jump.onclick=()=>{slider.value=Number(slider.value)?0:target;show()};
  show();
}
// A read-only same-window policy comparison using the planner's classified
// rows. The alternatives cannot change the actual recommendation or receipt.
function showPolicies(result) {
  const lens=by('policy-lens'),target=by('policy-rows');
  const setRows=markup=>{
    if(markup!==renderedPolicyRows){target.innerHTML=markup;renderedPolicyRows=markup}
  };
  if(result.error||result.hold){
    lens.hidden=true;lens.open=false;setRows('');return;
  }
  const ready=result.rows.filter(j=>j.ready===true&&j.reason!=='Check estimate');
  const feasible=ready.filter(j=>j.reason==='Fits');
  const strict=ready[0]?.reason==='Fits'?ready[0]:null;
  const longest=feasible.reduce((best,j)=>!best||j.run>best.run?j:best,null);
  const options=[
    ['strict','Strict ready FIFO',strict],
    ['actual','Oldest feasible (actual)',result.pick],
    ['max','Max-run',longest]
  ];
  setRows(options.map(([key,label,pick])=>{
    const earlier=pick?ready.slice(0,ready.indexOf(pick)):[];
    const selected=pick?'T'+pick.id+' / '+pick.run+' min':'No offer / 0 min';
    return '<tr data-policy="'+key+'"><th scope="row">'+label+'</th><td>'+selected+'</td><td>'+(pick?earlier.length:'&mdash;')+'</td><td>'+(pick?earlier.filter(j=>j.reason==='Fits').length:'&mdash;')+'</td></tr>';
  }).join(''));
  lens.hidden=false;
}
// Capacity preview only. Use the classified queue from the live decision.
// Future windows never acquire release authority, even in the simulation.
const gapIds=['fromA','toA','fromB','toB'];
function projectGaps(fields,current,times,late=false){
  if(current.error||current.hold)return null;
  if(late===true)late='B';
  const cost=fields.setup+fields.clean;
  let line=current.rows.filter(j=>j!==current.pick);
  const need=j=>j.run+cost;
  const ready=j=>j.ready===true&&j.reason!=='Check estimate';
  const first=line.find(ready);
  const hint=first?'T'+first.id+' needs '+need(first)+' min':'';
  const slots=[];
  let after=fields.end;
  for(const [i,name] of ['A','B'].entries()){
    const [from,to]=times.slice(i*2,i*2+2);
    if(!from&&!to){slots.push(null);continue}
    const booked=minute(from);
    if(!(booked>=minute(after)&&minute(to)>booked))
      return {hint,error:'Gap '+name+' needs two same-day times. Start at or after '+after+' and end later.'};
    const start=booked+Number(late===name),size=minute(to)-start;
    const ticket=line.find(j=>ready(j)&&need(j)<=size);
    const waiting=line.find(ready);
    const miss=waiting?need(waiting)-size:0;
    const short=miss>0?'T'+waiting.id+' needs '+miss+' more minute'+(miss===1?'':'s')+'. ':'';
    const spare=ticket?size-need(ticket):size;
    const title=ticket?'T'+ticket.id+' / '+ticket.run+' min run / clear at '+clock(start+need(ticket)):
      !line.length?'Queue clear':waiting?'No ready fit':'Checks needed';
    const detail=short+(ticket?'Setup '+clock(start)+(spare?' (latest '+clock(start+spare)+') / '+spare+' min spare':' / exact fit'):
      clock(start)+' to '+to+' / '+size+' min available');
    slots.push({from,to,ticket,title,detail,size,spare,setupAt:clock(start)});
    if(ticket)line=line.filter(j=>j!==ticket);
    after=to;
  }
  if(!slots.some(Boolean))return {hint,error:'Enter at least one later gap.'};
  const next=line.find(ready);
  const fit=first&&slots.find(s=>s?.ticket===first);
  const pending=line.filter(j=>!ready(j));
  const note=next?'T'+next.id+' still needs a '+need(next)+' min slot. Review separately.':
    !current.rows.length?'No tickets in line.':
    pending.length===1?'T'+pending[0].id+' / '+pending[0].reason+'.':
    pending.length?pending.length+' tickets need checks or estimates.':'All tickets fit across the preview.';
  const route=fit?' / fits at '+fit.setupAt:'';
  const jobs=[current.pick,...slots.map(s=>s?.ticket)].filter(Boolean);
  const run=jobs.reduce((n,j)=>n+j.run,0),count=jobs.length;
  const total=count+' of '+current.rows.length+' tickets / '+run+' planned run min';
  return {slots,hint:hint+route,note,line,total,run,count};
}
// Compare two independent delays against the same on-time queue. Equal
// totals can hide a ticket moving between openings, so name each change.
function describeChange(base,selected,scenarios,late){
  const label=(s,i)=>s.slots[i]?.ticket?'T'+s.slots[i].ticket.id:'no job';
  const names=['A','B'];
  if(!late)return scenarios.map((s,i)=>{
    if(!s)return '';
    const diff=s.run-base.run;
    return names[i]+' +1 min / '+(diff>0?'+':'')+diff+' run min';
  }).filter(Boolean).join('  |  ');
  const changes=names.flatMap((name,i)=>{
    const was=label(base,i),now=label(selected,i);
    return was===now?[]:[name+' changes from '+was+' to '+now];
  });
  return (changes.join('. ')||'Same tickets in both plans')+'. Current decision unchanged.';
}
function showFuture(fields,r){
  const panel=by('future'),save=by('handover'),status=by('remaining');
  const toggles=[by('stressA'),by('stress')];
  let late=false;
  const updateGaps=()=>{
    const times=gapIds.map(id=>by(id).value);
    const base=projectGaps(fields,r,times);
    const scenarios=['A','B'].map((name,i)=>{
      const button=toggles[i],slot=base?.slots?.[i];
      button.disabled=!slot;
      button.setAttribute('aria-pressed',String(late===name));
      button.textContent=late===name?'Restore '+slot.from:'Delay '+name+' by 1 min';
      button.onclick=()=>{if(slot){late=late===name?false:name;updateGaps()}};
      return slot?projectGaps(fields,r,times,name):null;
    });
    const p=late?scenarios[late==='A'?0:1]:base;
    by('comparison-time').hidden=!base?.slots;
    let title='',detail='';
    if(base?.slots){
      const atRisk=scenarios.map(s=>s?base.run-s.run:0);
      const most=atRisk.indexOf(Math.max(...atRisk));
      const key=base.slots[most];
      title=late?'Gap '+late+' / '+base.run+' to '+p.run+' run min':
        !atRisk.some(n=>n>0)?'No run minutes lost to a 1 min delay':
        atRisk[0]===atRisk[1]?'Both starts carry the same risk':
        'Protect the '+key.setupAt+' start for T'+key.ticket.id;
      detail=describeChange(base,p,scenarios,late);
    }
    for(const [id,value] of [['impact-title',title],['impact-detail',detail]])
      if(by(id).textContent!==value)by(id).textContent=value;
    panel.hidden=!p;
    if(!p)panel.open=false;
    by('need').textContent=p?.hint||'';
    const lines=[];
    for(const [i,id] of ['outA','outB'].entries()){
      const slot=p?.slots?.[i];
      const bar=slot?.ticket?[fields.setup,slot.ticket.run,fields.clean,slot.spare].map(n=>'<i style="flex:'+n+'"></i>').join(''):'';
      const html=slot?'<b>'+slot.title+'</b>'+slot.detail+(bar?'<span class="strip" aria-hidden="true">'+bar+'</span>':''):'';
      if(by(id).innerHTML!==html)by(id).innerHTML=html;
      if(slot)lines.push((late===(i?'B':'A')?'Delayed 1 min / ':'')+slot.from+'-'+slot.to+' / '+slot.title+' / '+slot.detail);
    }
    const total=p?.total||'';
    if(by('total').textContent!==total)by('total').textContent=total;
    const result=(late?'Gap '+late+' starts 1 min late. ':'')+(p?.error||p?.note||'');
    if(status.textContent!==result)status.textContent=result;
    save.disabled=!p?.slots;
    save.onclick=save.disabled?null:()=>download('shift-preview',[
      'BenchShare | Fictional shift / '+fields.station,by('assume').textContent,
      'Current '+fields.now+'-'+fields.end+' / '+(r.pick?'T'+r.pick.id+' assumed complete by '+r.finish:'No fit'),
      'Setup '+fields.setup+' min / cleanup '+fields.clean+' min per job',title,detail,...lines,total,result,
      ...p.line.map(j=>'Waiting T'+j.id+' / '+(j.ready&&j.reason!=='Check estimate'?(j.run+fields.setup+fields.clean)+' min needed':j.reason))
    ].join('\n'));
  };
  for(const id of gapIds)by(id).oninput=()=>{late=false;updateGaps()};
  updateGaps();
}
function update(resetDelay=false,editedTicket=null){
  const priorReason=editedTicket===null?null:by('why'+editedTicket).textContent;
  const fields={};
  for(const el of document.querySelectorAll('.window-panel input,.window-panel select'))fields[el.id]=el.type==='number'?el.valueAsNumber:el.value;
  const r=plan(fields,queue), pick=r.pick;
  let title=r.error?'Review inputs':r.hold?'Slot on hold':pick?'Offer ticket T'+pick.id:'No ready job fits';
  const detail=r.error||r.hold||(pick?'Finish by '+r.finish+' including cleanup. '+(r.available-pick.run)+' min spare. Start setup by '+r.latestSetup+'.':'Keep the line in order. Recheck the hard stop and readiness.');
  const state=r.error?'error':r.hold?'hold':pick?'ready':'empty';
  const stateLabel=r.error?'Check information':r.hold?'Release blocked':pick?'Candidate ready':'No candidate';
  const heading=pick?'Offer ticket <span>T'+pick.id+'</span>':title;
  const timing=pick?'Finish by <strong>'+r.finish+'</strong> including cleanup. Start setup by <strong>'+r.latestSetup+'</strong>.':detail;
  const authority=r.error||r.hold?'':'<p class="release-authority"><strong>Staff assessment:</strong> '+(fields.release==='cancel'?'Confirmed early release':'Confirmed no-show / grace elapsed')+'</p>';
  let summary='<div class="decision-heading" data-state="'+state+'">'+
    '<div class="meta"><span>'+fields.station+' / '+(r.error?'Check times':r.left+' min left')+'</span>'+
    '<span class="decision-state">'+stateLabel+'</span></div>'+
    '<h2 aria-label="'+title+'">'+heading+'</h2><p>'+timing+'</p>'+authority+'</div>';
  if(pick){
    const prior=r.rows.slice(0,r.rows.indexOf(pick));
    const skipped=prior.slice(0,2).map(j=>'<span><b>T'+j.id+'</b> '+j.reason.toLowerCase()+'</span>');
    if(prior.length>2)skipped.push('<span>+'+(prior.length-2)+' earlier tickets</span>');
    summary+='<p class="reason">'+(prior.length?'Still in line '+skipped.join(' '):'First in line and ready.')+'</p>';
  }
  by('early').disabled=!(minute(fields.now)>minute(fields.start));
  by('extend').disabled=!(minute(fields.end)<=1434);
  if(!r.error&&!r.hold){
    if(r.available<0){
      summary+='<p class="capacity-note">Setup and cleanup exceed this gap by '+(-r.available)+' min.</p>';
    }else{
      const used=fields.setup+fields.clean+(pick?.run||0);
      const parts=[['Setup',fields.setup],['Run',pick?.run||0],['Cleanup',fields.clean],['Spare',r.left-used]];
      const allocation=pick?used+' of '+r.left+' min planned · '+(r.left-used)+' min buffer':
        r.available+' min available for a ready job after setup and cleanup';
      summary+='<div class="timeline">'+
        '<div class="scale"><span>Review <time>'+fields.now+'</time></span>'+
        '<span>'+r.available+' min run capacity</span><span>Hard stop <time>'+fields.end+'</time></span></div>'+
        '<div class="bar" style="--step:'+tickStep(r.left)+'" aria-hidden="true">'+
        parts.map(([label,n])=>'<div title="'+label+': '+n+' min" style="flex:'+n+'"></div>').join('')+'</div>'+
        '<p class="legend">'+parts.map(([label,n])=>'<span>'+label+' '+n+'m</span>').join('')+'</p>'+
        '<p class="sr-only">'+allocation+'</p></div>';
    }
  }
  // Avoid repeating live-region announcements and visual reveals on edits that do not change the decision.
  const decisionKey=state+':'+(pick?.id??'');
  if(summary!==renderedSummary){
    const changed=renderedDecisionKey!==''&&decisionKey!==renderedDecisionKey;
    by('summary').innerHTML=changed?summary.replace('class="decision-heading"','class="decision-heading decision-updated"'):summary;
    renderedSummary=summary;
  }
  renderedDecisionKey=decisionKey;
  showPolicies(r);
  showFuture(fields,r);
  const shift=by('shift');
  shift.disabled=!!(r.error||r.hold);
  shift.onclick=()=>openPlan({fields,r,times:gapIds.map(id=>by(id).value),download});
  const fits=r.rows?.filter(j=>j.reason==='Fits').length||0;
  const pending=queue.filter(j=>!j.ready).length;
  const stats='<div><strong>'+queue.length+'</strong><span>Waiting</span></div><div><strong>'+pending+'</strong><span>Need staff checks</span></div><div><strong>'+(r.error?'-':fits)+'</strong><span>Ready and fit by time'+(r.hold?' (on hold)':'')+'</span></div>';
  if(stats!==renderedStats){by('queueStats').innerHTML=stats;renderedStats=stats;}
  const notes=queue.map((j,i)=>{
    const status=by('why'+j.id);
    const reason=r.rows?.[i].reason;
    if(r.error)status.textContent='Check inputs';
    else if(r.hold)status.textContent='On hold · '+(reason==='Fits'?'Fits by time':reason);
    else if(pick?.id===j.id)status.textContent='First fit';
    else status.textContent=reason==='Fits'?'Fits · position '+(i+1):reason;
    status.parentElement.classList.toggle('selected',pick?.id===j.id);
    return 'T'+j.id+' / '+(j.run||'?')+' min / '+status.textContent;
  });
  // Announce only the edited ticket's changed reason, rather than making every
  // queue row a live region when the booking or release state changes.
  const feedback=by('ticket-feedback');
  const currentReason=editedTicket===null?null:by('why'+editedTicket).textContent;
  const message=editedTicket===null?'':currentReason===priorReason?feedback.textContent:'Ticket '+editedTicket+': '+currentReason+'.';
  if(feedback.textContent!==message)feedback.textContent=message;
  by('receipt').disabled=!!r.error;
  const nextSnapshot=['BenchShare | Planning only. Verify with staff. No booking made.',...Object.entries(fields).map(([k,v])=>k+' = '+v),title,detail,...notes].join('\n');
  if(resetDelay||nextSnapshot!==snapshot)configureDelay(fields,r);
  snapshot=nextSnapshot;
  decision=r.error?null:{station:fields.station,now:fields.now,end:fields.end,title,detail,snapshot};
  refreshReceipt();
  by('capture').disabled=!decision||pins.length>=3;
}
by('receipt').onclick=()=>{if(decision)download('decision',by('receipt-text').textContent)};
let loading=false,showDemo=false;
async function openPlan(input){
  const button=by('shift');
  if(loading||button.disabled)return;
  if(globalThis.shiftView&&globalThis.BenchPlan&&by('sheet-style')?.sheet){
    globalThis.shiftView(input,showDemo);
    showDemo=false;
    return;
  }
  loading=true;
  button.textContent='Opening shift...';
  try{
    await Promise.all(['plan.js','shift.js','shift.css'].map(file=>new Promise((resolve,reject)=>{
      const css=file.endsWith('.css'),el=document.createElement(css?'link':'script');
      if(css){el.rel='stylesheet';el.id='sheet-style';}
      el[css?'href':'src']=file+'?v=14';
      el.onload=resolve;el.onerror=reject;
      document.head.append(el);
    })));
    button.textContent='Compare a shift';
    loading=false;
    if(!globalThis.shiftView||!globalThis.BenchPlan||!by('sheet-style')?.sheet)throw Error();
    if(!button.disabled)button.onclick();
  }catch{
    loading=false;
    by('sheet-style')?.remove();
    button.textContent='Could not open shift. Retry';
  }
}
function download(name,text){
  const a=document.createElement('a');
  a.download='benchshare-'+name+'.txt';
  a.href=URL.createObjectURL(new Blob([text],{type:'text/plain'}));
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
by('add').onclick=()=>{queue.push({id:next++,run:15,ready:false});draw();by('queue').lastChild.querySelector('input').focus()};
by('early').onclick=()=>{by('now').value=clock(minute(by('now').value)-1);update()};
by('extend').onclick=()=>{by('end').value=clock(minute(by('end').value)+5);update()};
function loadExample(kind,restoreFocus=false){
  by('examples').open=false;
  by('future').open=false;
  for(const id of gapIds)by(id).value=by(id).defaultValue;
  for(const el of document.querySelectorAll('.fields input'))el.value=el.defaultValue;
  by('station').selectedIndex=0;by('release').selectedIndex=1;
  if(kind==='grace')by('now').value='14:14';
  if(kind==='tight')by('end').value='14:22';
  queue=seed();next=4;
  if(kind==='minute'){queue[1].ready=true;by('future').open=true}
  if(kind==='handoffs'){
    by('end').value='15:05';
    queue=[{id:1,run:40,ready:true},{id:2,run:25,ready:true},{id:3,run:10,ready:true}];
    by('handoff-detail').open=true;
  }else by('handoff-detail').open=false;
  previousStart=by('start').value;
  draw();
  if(restoreFocus)by('examples-toggle').focus();
}
by('example-minute').onclick=()=>{loadExample('minute');by('stress').focus()};
by('example-fit').onclick=()=>loadExample('fit',true);
by('example-grace').onclick=()=>loadExample('grace',true);
by('example-tight').onclick=()=>loadExample('tight',true);
by('example-handoffs').onclick=()=>loadExample('handoffs',true);
by('capture').onclick=()=>{if(decision&&pins.length<3){pins.push({...decision});drawPins(pins.length-1);if(pins.length===3)by('receipt').focus()}};
by('clearPins').onclick=()=>{pins=[];drawPins();by(decision?'capture':'comparison-heading').focus()};
by('reset').onclick=()=>{pins=[];loadExample('fit');drawPins()};
for(const el of document.querySelectorAll('.window-panel input,.window-panel select'))el.oninput=()=>{
  // Release confirmation refers to the booking originally assessed. An edited
  // start may be a different reservation; staff must explicitly reassess it.
  if(el.id==='station'||(el.id==='start'&&el.value!==previousStart)){
    previousStart=by('start').value;
    by('release').value='pending';
    for(const id of gapIds)by(id).value='';
  }
  if(el.id==='station'){queue.forEach(j=>j.ready=false);draw()}else update()
};
// Unlock native controls only after a successful initial controller render.
// A startup failure may leave partial DOM writes: turn them back into a neutral desk.
const startupGates=['examples','reset','desk-actions','window','line','comparison','receipt-preview','policy-lens','future'];
try {
  if(globalThis.location?.search==='?demo=minute'||globalThis.location?.pathname==='/training')loadExample('minute');else draw();
  drawPins();
  for(const id of startupGates)by(id).inert=false;
  if(globalThis.location?.search==='?demo=shift'||globalThis.location?.pathname==='/shift'){showDemo=true;by('shift').onclick();}
} catch(error) {
  for(const id of startupGates)by(id).inert=true;
  decision=null;snapshot='';pins=[];
  by('shift').disabled=true;
  by('delay-tool').hidden=true;
  by('future').hidden=true;
  by('stress').disabled=by('stressA').disabled=true;
  by('handover').disabled=true;
  by('handover').onclick=null;
  by('policy-lens').hidden=true;
  by('policy-lens').open=false;
  by('policy-rows').innerHTML='';
  for(const id of ['early','extend','capture','receipt','add','clearPins'])by(id).disabled=true;
  by('queue').textContent='Queue unavailable until the local planner initializes.';
  by('queueStats').textContent='';
  by('pins').textContent='No comparison available.';
  by('pin-status').textContent='';
  by('receipt-text').textContent='Decision not calculated. No job has been offered.';
  by('summary').innerHTML='<div class="decision-heading initial-state" data-state="initial"><div class="meta"><span>Local planning desk</span><span class="decision-state">Checks not completed</span></div><h2>Decision not calculated</h2><p>The local planner did not initialize. Reload to retry. No job has been offered.</p></div>';
  throw error;
}
