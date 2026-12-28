'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function simulate(search='',root=process.env.BENCHSHARE_CHECK_DIST==='1'?'dist':'public',pathname='/'){
 const html=fs.readFileSync(root+'/index.html','utf8'),els={};
 for(const [,id] of html.matchAll(/id="([^"]+)"/g))els[id]={id,focus(){if(!this.disabled)els.activeElement=this}};
 for(const id of ['summary','queueStats']){
 let value='';els[id].writes=0;
 Object.defineProperty(els[id],'innerHTML',{get(){return value},set(v){value=v;this.writes++}});
 }
 for(const id of ['stress','stressA'])els[id].setAttribute=(key,value)=>els[id][key]=value;
 Object.assign(els.delay,{attrs:{},setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]}});
 els['delay-ruler'].style={setProperty(){}};
 for(const id of ['delay-result','ticket-feedback']){
  let status='';els[id].writes=0;
  Object.defineProperty(els[id],'textContent',{get(){return status},set(v){status=v;this.writes++}});
 }
 for(const [,id,value] of html.matchAll(/<input type="time" id="(\w+)"[^>]* value="([^"]+)"/g))Object.assign(els[id],{value,defaultValue:value});
 const inputs=[...html.matchAll(/<input id="(\w+)" type="(\w+)"[^>]* value="([^"]+)"/g)].map(([,id,type,value])=>els[id]={id,type,value,defaultValue:value,get valueAsNumber(){return Number(this.value)}});
 for(const id of ['station','release']){
 const options=[...html.split('id="'+id+'">')[1].split('</select>')[0].matchAll(/<option(?: value="([^"]+)")?[^>]*>([^<]+)/g)].map(m=>m[1]||m[2]);
 els[id]={id,value:options[id==='station'?0:1],set selectedIndex(i){this.value=options[i]}};
 }
 Object.assign(els.queue,{replaceChildren(){},append(row){this.lastChild=row}});
 els.downloads=[];els.ticketInputs={};els.ticketMarkup={};els.removers={};
 const objectUrls=new Map();
 const URL={
 createObjectURL(blob){const url='blob:decision-'+els.downloads.length;objectUrls.set(url,blob);return url},
 revokeObjectURL(url){objectUrls.delete(url)}
 };
 const document={getElementById:id=>els[id],querySelectorAll:q=>q.startsWith('.fields')?inputs:inputs.concat(els.station,els.release),createElement:tag=>tag==='a'?{
 click(){els.downloads.push({filename:this.download,blob:objectUrls.get(this.href)})}
 }:({
 set innerHTML(v){const id=v.match(/id="(why\d+)"/)[1];els[id]={parentElement:this};this.inputs=[{},{}];els.ticketInputs[id]=this.inputs;els.ticketMarkup[id]=v;this.remove=els.removers[id]={focus(){els.activeElement=this}}},classList:{toggle(){}},querySelectorAll(){return this.inputs},querySelector(selector){return selector==='button'?this.remove:{focus(){}}}})};
 const context=vm.createContext({document,location:{search,pathname},Blob,URL,setTimeout:callback=>callback()});
 for(const name of ['match','desk'])vm.runInContext(fs.readFileSync(root+'/'+name+'.js','utf8'),context);
 return els;
}
test('desk shortcuts, grace and reset',()=>{
 const d=simulate();
 assert.match(d.summary.innerHTML,/Offer ticket T3/);
 d.extend.onclick();assert.match(d.summary.innerHTML,/Offer ticket T1/);
 d.early.onclick();assert.match(d.summary.innerHTML,/Slot on hold/);
 d.reset.onclick();assert.match(d.summary.innerHTML,/35 min run capacity/);
 assert.equal(d.now.value,'14:15');assert.equal(d.end.value,'15:00');
});
test('station review, cap and invalid time',()=>{
 const d=simulate();d.station.oninput();assert.equal(d.release.value,'pending');
 d.release.value='absent';d.release.oninput();assert.match(d.summary.innerHTML,/No ready job fits/);
 for(let i=3;i<50;i++)d.add.onclick();
 assert.equal(d.add.disabled,true);d.reset.onclick();assert.equal(d.count.textContent,'3 / 50');
 d.now.value='';d.now.oninput();assert.equal(d.receipt.disabled,true);assert.equal(d.early.disabled,true);
});
test('scenario presets and independent pinned comparisons',()=>{
 const d=simulate();assert.match(d.queueStats.innerHTML,/Ready and fit by time/);
 d.capture.onclick();assert.match(d.pins.innerHTML,/Offer ticket T3/);
 d['example-grace'].onclick();assert.match(d.summary.innerHTML,/Release blocked/);assert.match(d.pins.innerHTML,/Offer ticket T3/);
 d.capture.onclick();assert.match(d.pins.innerHTML,/Slot on hold/);
 d['example-tight'].onclick();assert.match(d.summary.innerHTML,/No ready job fits/);assert.match(d.summary.innerHTML,/exceed this gap by 3 min/);
 d.capture.onclick();assert.match(d.pins.innerHTML,/No ready job fits/);assert.equal(d.capture.disabled,true);
 d.clearPins.onclick();assert.match(d.pins.innerHTML,/No comparison pinned/);assert.equal(d.capture.disabled,false);
 d['example-fit'].onclick();assert.match(d.summary.innerHTML,/Offer ticket T3/);d.capture.onclick();d.reset.onclick();assert.match(d.pins.innerHTML,/No comparison pinned/);
});
test('invalid decision is not pinnable and fitting count is based on readiness',()=>{
 const d=simulate();assert.match(d.queueStats.innerHTML,/<strong>1<\/strong><span>Ready and fit by time/);
 d.extend.onclick();assert.match(d.queueStats.innerHTML,/<strong>2<\/strong><span>Ready and fit by time/);
 d.now.value='';d.now.oninput();assert.equal(d.capture.disabled,true);d.capture.onclick();assert.match(d.pins.innerHTML,/No comparison pinned/);
});
test('decision timeline exposes capacity and does not repeat unchanged live announcements',()=>{
 const d=simulate();
 assert.match(d.summary.innerHTML,/data-state="ready"/);
 assert.match(d.summary.innerHTML,/35 of 45 min planned/);
 assert.match(d.summary.innerHTML,/10 min buffer/);
 const summaryWrites=d.summary.writes,statsWrites=d.queueStats.writes;
 d.now.oninput();assert.equal(d.summary.writes,summaryWrites);assert.equal(d.queueStats.writes,statsWrites);
 d['example-grace'].onclick();assert.match(d.summary.innerHTML,/data-state="hold"/);
 assert.doesNotMatch(d.summary.innerHTML,/min planned/);
 d['example-tight'].onclick();assert.match(d.summary.innerHTML,/data-state="empty"/);
 d.now.value='';d.now.oninput();assert.match(d.summary.innerHTML,/data-state="error"/);
});
test('decision instrument shows the entered release assessment only when checks pass',()=>{
 const d=simulate();
 assert.match(d.summary.innerHTML,/Staff assessment:<\/strong> Confirmed no-show \/ grace elapsed/);
 d.release.value='cancel';d.release.oninput();
 assert.match(d.summary.innerHTML,/Staff assessment:<\/strong> Confirmed early release/);
 d['example-tight'].onclick();
 assert.match(d.summary.innerHTML,/data-state="empty".*Staff assessment:<\/strong> Confirmed no-show \/ grace elapsed/);
 d['example-grace'].onclick();assert.doesNotMatch(d.summary.innerHTML,/class="release-authority"/);
 d['example-fit'].onclick();d.release.value='pending';d.release.oninput();
 assert.match(d.summary.innerHTML,/Wait for staff to confirm release/);
 assert.doesNotMatch(d.summary.innerHTML,/class="release-authority"/);
 d.now.value='';d.now.oninput();assert.doesNotMatch(d.summary.innerHTML,/class="release-authority"/);
});
test('read-only queue lens compares strict ready FIFO, actual first fit and max-run in same window',()=>{
 const d=simulate(),lens=d['policy-lens'],out=d['policy-rows'];
 const row=key=>out.innerHTML.match(new RegExp('<tr data-policy="'+key+'"><th scope="row">[^<]+</th><td>([^<]+)</td><td>([^<]+)</td><td>([^<]+)</td></tr>')).slice(1);
 assert.equal(lens.hidden,false);
 assert.deepEqual(row('strict'),['No offer / 0 min','&mdash;','&mdash;']);
 assert.deepEqual(row('actual'),['T3 / 25 min','1','0']);
 assert.deepEqual(row('max'),['T3 / 25 min','1','0']);
 // T2 is now ready after the simulated staff checks: old T2 remains ahead of T3.
 const ready=d.ticketInputs.why2[1];ready.checked=true;ready.onchange();
 assert.match(d.summary.innerHTML,/Offer ticket T2/);
 assert.deepEqual(row('strict'),['No offer / 0 min','&mdash;','&mdash;']);
 assert.deepEqual(row('actual'),['T2 / 15 min','1','0']);
 assert.deepEqual(row('max'),['T3 / 25 min','2','1']);
 const actual=d.summary.innerHTML,receipt=d['receipt-text'].textContent,comparison=out.innerHTML;
 lens.open=true;d.boundary.onclick();
 assert.equal(d.summary.innerHTML,actual);assert.equal(d['receipt-text'].textContent,receipt);
 assert.equal(out.innerHTML,comparison);assert.equal(d.now.value,'14:15');
 d.extend.onclick();
 assert.deepEqual(row('strict'),['T1 / 40 min','0','0']);
 assert.deepEqual(row('actual'),['T1 / 40 min','0','0']);
 assert.deepEqual(row('max'),['T1 / 40 min','0','0']);
 assert.match(d['receipt-text'].textContent,/^Offer ticket T1$/m);
 assert.doesNotMatch(d['receipt-text'].textContent,/Max-run|Strict ready FIFO/);
});
test('queue lens excludes invalid estimates and pending checks, keeps max-run ties in queue order',()=>{
 const d=simulate(),out=d['policy-rows'];
 const [e1]=d.ticketInputs.why1,[e2,r2]=d.ticketInputs.why2;
 e1.valueAsNumber=0;e1.oninput();
 assert.match(out.innerHTML,/data-policy="strict".*?<td>T3 \/ 25 min<\/td><td>0<\/td><td>0<\/td>/);
 e2.valueAsNumber=25;e2.oninput();r2.checked=true;r2.onchange();
 for(const policy of ['strict','actual','max']){
  const tag='<tr data-policy="'+policy+'">';
  const row=out.innerHTML.split(tag)[1].split('</tr>')[0];
  assert.match(row,/<td>T2 \/ 25 min<\/td><td>0<\/td><td>0<\/td>/);
 }
});
test('policy lens shows no offers in an authorized tight window and hides all alternatives on hold or error',()=>{
 const d=simulate(),lens=d['policy-lens'],out=d['policy-rows'];
 d['example-tight'].onclick();assert.equal(lens.hidden,false);
 assert.equal((out.innerHTML.match(/No offer \/ 0 min/g)||[]).length,3);
 lens.open=true;d['example-grace'].onclick();
 assert.equal(lens.hidden,true);assert.equal(lens.open,false);assert.equal(out.innerHTML,'');
 d['example-fit'].onclick();assert.equal(lens.hidden,false);assert.notEqual(out.innerHTML,'');
 lens.open=true;d.release.value='pending';d.release.oninput();
 assert.equal(lens.hidden,true);assert.equal(lens.open,false);assert.equal(out.innerHTML,'');
 d['example-fit'].onclick();d.now.value='';d.now.oninput();
 assert.equal(lens.hidden,true);assert.equal(out.innerHTML,'');
});
test('download includes the current decision and preserves queue reasons for pinned comparisons',async()=>{
 const d=simulate();
 const divider='Pinned comparisons (session only):';
 async function download(){
  d.receipt.onclick();
  const {filename,blob}=d.downloads.at(-1);
  assert.equal(filename,'benchshare-decision.txt');
  assert.equal(blob.type,'text/plain');
  return blob.text();
 }

 const firstFit=await download();
 assert.match(firstFit,/^Offer ticket T3$/m);
 assert.match(firstFit,/^T3 \/ 25 min \/ First fit$/m);

 d.capture.onclick();
 d.extend.onclick();
 const [current,comparison]=(await download()).split(divider);
 assert.match(current,/^Offer ticket T1$/m);
 assert.match(current,/^T1 \/ 40 min \/ First fit$/m);
 assert.match(comparison,/^Offer ticket T3$/m);
 assert.match(comparison,/^T1 \/ 40 min \/ 5 min over$/m);

 d['example-grace'].onclick();
 d.capture.onclick();
 d['example-fit'].onclick();
 const [,comparisons]=(await download()).split(divider);
 const [,hold]=comparisons.split('Slot on hold');
 assert.match(hold,/^T3 \/ 25 min \/ On hold · Fits by time$/m);

 d.reset.onclick();
 assert.equal(await download(),firstFit);
});

test('testing the next cutoff never edits the booking, recommendation or receipt',()=>{
 const d=simulate(),receipt=d['receipt-text'].textContent;
 assert.match(receipt,/Start setup by 14:25/);
 d.boundary.onclick();
 assert.match(d['delay-result'].textContent,/14:26.*No ready ticket/);
 assert.equal(d.now.value,'14:15');
 assert.equal(d['receipt-text'].textContent,receipt);
 d.extend.onclick();d.boundary.onclick();
 assert.match(d['delay-result'].textContent,/14:16.*T3 fits/);
 assert.match(d.summary.innerHTML,/Offer ticket T1/);
 d.early.onclick();
 assert.equal(d['delay-tool'].hidden,true);
 assert.equal(d['delay-result'].textContent,'');
 d.reset.onclick();assert.equal(Number(d.delay.value),0);
});

 test('a one-minute job never rehearses an invalid review time at the hard stop',()=>{
  const d=simulate();
  d.setup.value='0';d.setup.oninput();d.clean.value='0';d.clean.oninput();
  const duration=d.ticketInputs.why1[0];duration.valueAsNumber=1;duration.oninput();
  assert.equal(d.boundary.textContent,'Last valid minute');
  const receipt=d['receipt-text'].textContent;d.boundary.onclick();
  assert.equal(Number(d.delay.value),44);assert.match(d['delay-result'].textContent,/14:59.*Cleanup ends at 15:00.*next minute is the hard stop/);
  assert.equal(d['receipt-text'].textContent,receipt);d.boundary.onclick();assert.equal(Number(d.delay.value),0);
 });

test('cutoff is visible before scrubbing; unchanged input does not announce again',()=>{
 const d=simulate();
 assert.match(d['delay-cutoff'].textContent,/T3 through 14:25.*No fit from 14:26/);
 d.boundary.onclick();const count=d['delay-result'].writes;
 assert.match(d.delay.attrs['aria-valuetext'],/14:26/);
 d.now.oninput();assert.equal(d['delay-result'].writes,count);assert.equal(Number(d.delay.value),11);
 d.extend.onclick();assert.match(d['delay-cutoff'].textContent,/T1 through 14:15.*T3 from 14:16/);
});
test('held receipt records changing readiness without authorizing release',()=>{
 const d=simulate();d['example-grace'].onclick();d.capture.onclick();
 const original=d['receipt-text'].textContent;
 assert.match(original,/T2 \/ 15 min \/ On hold · Staff checks pending/);
 const ready=d.ticketInputs.why2[1];ready.checked=true;ready.onchange();
 const [current,pin]=d['receipt-text'].textContent.split('Pinned comparisons (session only):');
 assert.match(current,/Slot on hold/);assert.match(current,/T2 \/ 15 min \/ On hold · Fits by time/);
 assert.match(pin,/T2 \/ 15 min \/ On hold · Staff checks pending/);
 assert.notEqual(d['receipt-text'].textContent,original);
});
test('staged handoff example maps the full shrinking window without changing decision during rehearsal',()=>{
 const d=simulate();d['example-handoffs'].onclick();
 assert.equal(d['handoff-label'].textContent,'All setup-start windows (4)');
 assert.equal(d['handoff-detail'].open,true);
 assert.match(d['handoff-windows'].innerHTML,/14:16–14:30.*Ticket T2.*14:31–14:45.*Ticket T3.*14:46–15:04.*No ready fit/);
 const receipt=d['receipt-text'].textContent;
 d.delay.value=16;d.delay.oninput();assert.match(d['delay-result'].textContent,/14:31.*T3 fits/);
 assert.match(d.summary.innerHTML,/Offer ticket T1/);assert.equal(d['receipt-text'].textContent,receipt);
 d['example-grace'].onclick();assert.equal(d['handoff-detail'].hidden,true);
 d.reset.onclick();assert.equal(d['handoff-detail'].open,false);assert.match(d['handoff-label'].textContent,/\(2\)/);
});

test('editing a booking start invalidates both kinds of prior confirmation but unchanged input does not',()=>{
 for(const release of ['absent','cancel']){
  const d=simulate();d.release.value=release;d.release.oninput();
  d.start.oninput();assert.equal(d.release.value,release);assert.match(d.summary.innerHTML,/Offer ticket T3/);
  d.capture.onclick();const original=d.pins.innerHTML;
  d.start.value='13:30';d.start.oninput();
  assert.equal(d.release.value,'pending');assert.match(d.summary.innerHTML,/Slot on hold.*Wait for staff to confirm release/);
  assert.match(d['receipt-text'].textContent,/release = pending/);assert.equal(d.pins.innerHTML,original);
  d.release.value=release;d.release.oninput();assert.match(d.summary.innerHTML,/Offer ticket T3/);
  d.start.value='';d.start.oninput();assert.equal(d.release.value,'pending');assert.match(d.summary.innerHTML,/Review inputs/);
  d.start.value='13:30';d.start.oninput();assert.equal(d.release.value,'pending');assert.match(d.summary.innerHTML,/Slot on hold/);
  d.reset.onclick();assert.equal(d.start.value,'14:00');assert.equal(d.release.value,'absent');
  d.start.oninput();assert.equal(d.release.value,'absent');assert.match(d.summary.innerHTML,/Offer ticket T3/);
 }
});

test('each ticket control identifies its reason and only edited reason changes trigger ticket feedback',()=>{
 const d=simulate();d.add.onclick();
 assert.equal((d.ticketMarkup.why4.match(/aria-describedby="why4"/g)||[]).length,2);
 const [duration,ready]=d.ticketInputs.why4;
 duration.valueAsNumber=40;duration.oninput();
 ready.checked=true;ready.onchange();
 assert.equal(d['ticket-feedback'].textContent,'Ticket 4: 5 min over.');
 const before=d['ticket-feedback'].writes,summary=d.summary.writes,stats=d.queueStats.writes;
 duration.valueAsNumber=41;duration.oninput();
 assert.equal(d['ticket-feedback'].textContent,'Ticket 4: 6 min over.');
 assert.equal(d['ticket-feedback'].writes,before+1);
 assert.equal(d.summary.writes,summary);assert.equal(d.queueStats.writes,stats);
 duration.oninput();assert.equal(d['ticket-feedback'].writes,before+1);
 d.now.value='14:16';d.now.oninput();
 assert.equal(d['ticket-feedback'].textContent,'');assert.equal(d.why4.textContent,'7 min over');
 d.reset.onclick();assert.equal(d['ticket-feedback'].textContent,'');
});

test('keyboard focus is restored after closing examples and disabling pin controls',()=>{
 const d=simulate();
 for(const kind of ['fit','grace','tight','handoffs']){
  const button=d['example-'+kind];button.focus();button.onclick();
  assert.equal(d.examples.open,false);assert.equal(d.activeElement,d['examples-toggle']);
 }
 d.capture.focus();d.capture.onclick();d.capture.onclick();
 assert.equal(d.activeElement,d.capture);
 d.capture.onclick();assert.equal(d.capture.disabled,true);assert.equal(d.activeElement,d.receipt);
 d.clearPins.focus();d.clearPins.onclick();
 assert.equal(d.clearPins.disabled,true);assert.equal(d.activeElement,d.capture);
 d.capture.click?.();d.capture.onclick();
 d.now.value='';d.now.oninput();d.clearPins.focus();d.clearPins.onclick();
 assert.equal(d.capture.disabled,true);assert.equal(d.activeElement,d['comparison-heading']);
 d.reset.focus();d.reset.onclick();assert.equal(d.activeElement,d.reset);
});
test('decision ruler labels both physical endpoints and keeps the actual setup cutoff during preview',()=>{
 const d=simulate(), actual=d.summary.innerHTML;
 assert.match(actual,/Review <time>14:15<\/time>/);
 assert.match(actual,/Hard stop <time>15:00<\/time>/);
 assert.match(actual,/Setup 5m.*Run 25m.*Cleanup 5m.*Spare 10m/);
 assert.match(actual,/T1<\/b> 5 min over.*T2<\/b> staff checks pending/);
 assert.match(actual,/Start setup by <strong>14:25<\/strong>/);
 d.boundary.onclick();
 assert.equal(d.summary.innerHTML,actual);
 d.extend.onclick();
 assert.match(d.summary.innerHTML,/Start setup by <strong>14:15<\/strong>/);
 assert.match(d.summary.innerHTML,/Hard stop <time>15:05<\/time>/);
 assert.match(d.summary.innerHTML,/Spare 0m/);
 d.early.onclick();
 assert.doesNotMatch(d.summary.innerHTML,/class="timeline"|Start setup by|Still in line/);
});
test('removing a ticket keeps focus on a neighboring ticket, falling back to Add for an empty line',()=>{
 const d=simulate();
 d.removers.why2.onclick();
 assert.equal(d.activeElement,d.removers.why3);
 d.removers.why3.onclick();
 assert.equal(d.activeElement,d.removers.why1);
 d.removers.why1.onclick();
 assert.equal(d.activeElement,d.add);
 assert.equal(d.count.textContent,'0 / 50');
 assert.equal(d['delay-tool'].hidden,true);
 assert.match(d.summary.innerHTML,/No ready job fits/);
});

test('later gap rehearsal and separate handoff leave the offer, receipt, pins and first delay intact',async()=>{
  const d=simulate();
  d.capture.onclick();d.boundary.onclick();
  const state=()=>[d.summary.innerHTML,d['receipt-text'].textContent,d.pins.innerHTML,d.delay.value,d['delay-result'].textContent];
  const before=state();
  assert.match(d.need.textContent,/T1 needs 50 min .*fits at 16:00/);
  assert.match(d.outA.innerHTML,/T1 needs 15 more min/);
  assert.match(d.outB.innerHTML,/T1 .*16:50/);
  d.stress.onclick();
  assert.equal(d.stress['aria-pressed'],'true');
  assert.doesNotMatch(d.need.textContent,/fits at/);
  assert.match(d.outB.innerHTML,/T1 needs 1 more min/);
  assert.match(d.remaining.textContent,/50 min slot/);
  d.handover.onclick();
  const {filename,blob}=d.downloads.at(-1);
  assert.equal(filename,'benchshare-shift-preview.txt');
  assert.match(await blob.text(),/Delayed 1 min.*No ready fit.*1 more min/);
  assert.match(await blob.text(),/Waiting T2 .*Staff checks pending/);
  d.stress.onclick();d.handover.onclick();
  assert.match(await d.downloads.at(-1).blob.text(),/T1 .*clear at 16:50/);
  assert.deepEqual(state(),before);
  d.receipt.onclick();
  assert.equal(await d.downloads.at(-1).blob.text(),before[1]);
});
test('later gaps discard stale plans on overlap, hold, invalid current input and station switch',()=>{
  const d=simulate();
  d.future.open=true;d.stress.onclick();
  d.fromB.value='15:49';d.fromB.oninput();
  assert.equal(d.handover.disabled,true);assert.equal(d.handover.onclick,null);
  assert.equal(d.total.textContent,'');
  assert.equal(d.stress.disabled,true);assert.equal(d.stress['aria-pressed'],'false');
  assert.match(d.remaining.textContent,/15:50/);
  for(const id of ['outA','outB'])assert.equal(d[id].innerHTML,'');
  d.fromB.value='15:50';d.fromB.oninput();assert.equal(d.handover.disabled,false);
  d.early.onclick();
  assert.equal(d.future.hidden,true);assert.equal(d.future.open,false);assert.equal(d.handover.onclick,null);
  d.reset.onclick();
  d.end.value='';d.end.oninput();assert.equal(d.future.hidden,true);
  d.reset.onclick();d.station.oninput();
  for(const id of ['fromA','toA','fromB','toB'])assert.equal(d[id].value,'');
  d.release.value='cancel';d.release.oninput();
  assert.equal(d.handover.disabled,true);assert.match(d.remaining.textContent,/at least one/);
});
test('ready changes flow through both later windows without double counting',()=>{
  const d=simulate(),ready=d.ticketInputs.why2[1];
  ready.checked=true;ready.onchange();
  assert.match(d.summary.innerHTML,/Offer ticket T2/);
  assert.match(d.outA.innerHTML,/T3 .*15:50/);
  assert.match(d.outB.innerHTML,/T1 .*16:50/);
  assert.match(d.remaining.textContent,/All tickets fit/);
  assert.equal(d.total.textContent,'3 of 3 tickets / 80 planned run min');
  d.stress.onclick();
  assert.equal(d.total.textContent,'2 of 3 tickets / 40 planned run min');
  d.clean.value='6';d.clean.oninput();
  assert.equal(d.stress['aria-pressed'],'false');
  assert.match(d.outA.innerHTML,/No ready fit/);
  assert.match(d.outB.innerHTML,/T3 .*16:36/);
  assert.match(d.remaining.textContent,/T1 still needs a 51 min slot/);
});

test('one-minute link loads only the fictional case and reports alternative delays separately',async()=>{
  const d=simulate('?demo=minute');
  assert.equal(d.future.open,true);
  const receipt=d['receipt-text'].textContent;
  assert.match(receipt,/Offer ticket T2/);
  assert.equal(d.total.textContent,'3 of 3 tickets / 80 planned run min');
  assert.equal(d['impact-title'].textContent,'Protect the 16:00 start for T1');
  assert.match(d['impact-detail'].textContent,/A \+1 min \/ -25.*B \+1 min \/ -40/);
  d.stressA.onclick();
  assert.match(d['impact-title'].textContent,/A \/ 80 to 55/);
  assert.match(d['impact-detail'].textContent,/A changes from T3 to no job/);
  assert.equal(d.stressA.textContent,'Restore 15:15');
  d.stress.onclick();
  assert.equal(d.stressA['aria-pressed'],'false');
  assert.match(d['impact-title'].textContent,/B \/ 80 to 40/);
  assert.match(d['impact-detail'].textContent,/B changes from T1 to no job/);
  d.handover.onclick();
  const text=await d.downloads[0].blob.text();
  assert.match(text,/B \/ 80 to 40/);
  assert.equal((text.match(/Delayed 1 min/g)||[]).length,1);
  assert.doesNotMatch(text,/A \/ 80 to/);
  d.stress.onclick();
  assert.equal(d.total.textContent,'3 of 3 tickets / 80 planned run min');
  assert.equal(d['receipt-text'].textContent,receipt);
  d.reset.onclick();
  assert.match(d.summary.innerHTML,/Offer ticket T3/);
  assert.equal(d.future.open,false);
  assert.match(simulate('?demo=minute&ready=1').summary.innerHTML,/Offer ticket T3/);
});
test('time comparisons clear on errors and omit absent slots, even after a pinned replay',()=>{
  const d=simulate();
  d.capture.onclick();d['example-minute'].onclick();
  assert.match(d.pins.innerHTML,/Offer ticket T3/);
  assert.equal(d.activeElement,d.stress);
  d.stressA.onclick();d.fromA.value='';d.fromA.oninput();
  assert.equal(d['comparison-time'].hidden,true);
  assert.equal(d['impact-title'].textContent,'');
  assert.equal(d.stressA.disabled,true);
  assert.equal(d.handover.onclick,null);
  d.toA.value='';d.toA.oninput();
  assert.equal(d['comparison-time'].hidden,false);
  assert.doesNotMatch(d['impact-detail'].textContent,/A \+1 min/);
  assert.equal(d.stressA.disabled,true);
  assert.equal(d.stress.disabled,false);
  d.stress.onclick();d.early.onclick();
  assert.equal(d.future.hidden,true);
  assert.equal(d['impact-detail'].textContent,'');
  assert.equal(d.handover.disabled,true);
});
test('an equal run total still names a handoff change in both later gaps',()=>{
  const d=simulate('?demo=minute');
  d.toA.value='16:05';d.fromB.value='16:05';d.toB.value='16:55';d.toA.oninput();
  d.stressA.onclick();
  assert.match(d['impact-title'].textContent,/80 to 80/);
  assert.match(d['impact-detail'].textContent,/A changes from T1 to T3.*B changes from T3 to T1/);
  assert.equal(d.need.textContent,'T1 needs 50 min / fits at 16:05');
});

test('risk cue follows the editable queue and never recommends a start on a tie or missing job',()=>{
  const d=simulate('?demo=minute');
  d.toB.value='16:51';d.toB.oninput();
  assert.equal(d['impact-title'].textContent,'Protect the 15:15 start for T3');
  d.toA.value='15:51';d.toA.oninput();
  assert.match(d['impact-title'].textContent,/No run minutes lost/);
  d.toA.value='15:50';d.toB.value='16:35';
  const estimate=d.ticketInputs.why1[0];estimate.valueAsNumber=25;estimate.oninput();
  const t2=d.ticketInputs.why2[0];t2.valueAsNumber=25;t2.oninput();
  assert.match(d['impact-title'].textContent,/same risk/);
  for(const id of [1,2,3])d.removers['why'+id].onclick();
  assert.doesNotMatch(d['impact-title'].textContent,/Protect/);
  assert.equal(d.total.textContent,'0 of 0 tickets / 0 planned run min');
});

test('Shift preview disables on hold, start change, station change and invalid times',()=>{
 const d=simulate();
 assert.equal(d.shift.disabled,false);
 d.early.onclick();assert.equal(d.shift.disabled,true);
 d.reset.onclick();d.station.oninput();assert.equal(d.shift.disabled,true);
 d.reset.onclick();d.start.value='13:50';d.start.oninput();assert.equal(d.shift.disabled,true);
 d.reset.onclick();d.end.value='';d.end.oninput();assert.equal(d.shift.disabled,true);
});
test('Amplify training shortcut preserves the one-minute preset',()=>{
 const d=simulate('',undefined,'/training');
 assert.equal(d.future.open,true);
 assert.match(d.summary.innerHTML,/Offer ticket T2/);
 assert.equal(d.total.textContent,simulate('?demo=minute').total.textContent);
});
