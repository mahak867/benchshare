// A read-only snapshot. No code here can change desk inputs, tickets or authorization.
(function () {
  'use strict';
  const sample = 'start,end\n15:15,16:05\n16:15,16:50';
  const clockAt = n => [Math.floor(n / 60), n % 60].map(x => String(x).padStart(2,'0')).join(':');
  const total = plan => plan.count+' job'+(plan.count === 1 ? '' : 's')+' / '+plan.minutes+' min';
  const asCSV = windows => ['start,end', ...windows.map(w => clockAt(w.start)+','+clockAt(w.end))].join('\n');

  function scenario({fields, r, times}, demo) {
    if (r.hold || r.error) throw new Error('Resolve the current booking first.');
    if (demo) return {
      source:'Fictional example', station:'Vinyl cutter', reserved:'T1', stop:'15:00', setup:5, clean:5,
      jobs:[{id:'T2',run:25},{id:'T3',run:40}], excluded:[], csv:sample
    };
    const waiting=r.rows.filter(j => j !== r.pick);
    const valid=j => j.ready === true && Number.isInteger(j.run) && j.run>0 && j.run<=1440;
    return {
      source:'Desk snapshot', station:fields.station, reserved:r.pick ? 'T'+r.pick.id : null,
      stop:fields.end, setup:fields.setup, clean:fields.clean,
      jobs:waiting.filter(valid).map(j => ({id:'T'+j.id,run:j.run})),
      excluded:waiting.filter(j => !valid(j)).map(j => 'T'+j.id),
      csv:['start,end',times[0]+','+times[1],times[2]+','+times[3]].join('\n')
    };
  }

  function preview(snapshot, csv) {
    const windows=globalThis.BenchPlan.parse(csv);
    if(clockAt(windows[0].start)<snapshot.stop) throw new Error('Begin at or after the current hard stop of '+snapshot.stop+'.');
    const {jobs,setup,clean}=snapshot;
    const {baseline,optimal}=globalThis.BenchPlan.compare(windows,jobs,setup,clean);
    const notes=[];
    for (const slot of optimal.slots) {
      for(const ticket of slot.bypassed) {
        const later=optimal.slots.find(s=>s.id===ticket);
        const noOtherFit=!optimal.slots.some(s=>s.start>slot.start && s.end-s.start>=slot.run+setup+clean);
        notes.push(clockAt(slot.start)+' · '+slot.id+' goes ahead of '+ticket+'. '+(noOtherFit?'No later gap fits its '+(slot.run+setup+clean)+' min cycle. ':'')+ticket+
          (later?' moves to '+clockAt(later.start)+', '+(later.start-slot.start)+' min later.':' gets no later opening.'));
      }
    }
    if (!notes.length) notes.push('No earlier ticket that could fit was passed over.');
    return {schema:'benchshare-shift/1',scope:'Single station, one job per gap. Fictional planning only. Check each release and readiness again.',
      input:{...snapshot,csv:asCSV(windows)},baseline,optimal,notes};
  }

  globalThis.shiftView = function (input,demo=false) {
    const modal=document.createElement('dialog');
    modal.id='shift-sheet';
    modal.setAttribute('aria-labelledby','shift-title');
    // This template is constant. All imported data goes through the parser and textContent.
    modal.innerHTML=`
      <div class="ss-head"><div><p id="ss-label"></p><h2 id="shift-title" tabindex="-1" autofocus>Shift comparison</h2></div>
        <button id="ss-close">Close</button></div>
      <div class="ss-wrap">
        <p class="ss-intro" id="ss-source"></p>
        <div id="ss-answer" role="status" aria-atomic="true"></div>
        <div id="ss-result">
          <div id="ss-bars"></div>
          <div id="ss-trade"></div>
          <table><caption>Later openings · setup through cleanup</caption>
            <thead><tr><th scope="col">Window</th><th scope="col">Oldest fit</th><th scope="col">Best fit across shift</th></tr></thead>
            <tbody id="ss-body"></tbody>
          </table>
        </div>
        <p class="ss-note">One job per opening. Maximize jobs first, then run minutes. Earlier tickets break ties. Recheck staff authorization and readiness each time. No bookings.</p>
        <div class="ss-actions"><button id="ss-switch"></button><button aria-controls="ss-editor" aria-expanded="false" id="ss-edit">Import schedule</button><button id="ss-save">Save comparison</button></div>
        <div id="ss-editor" hidden>
          <label for="ss-file">Choose a CSV file · processed on this device</label>
          <input type="file" id="ss-file" accept=".csv,text/csv" aria-describedby="ss-help">
          <label for="ss-data">Or paste openings</label>
          <p id="ss-help">Use the header start,end and 1–24 ordered openings in local 24-hour time. One station, one day, 4 KB maximum. Remove names and booking IDs.</p>
          <textarea id="ss-data" rows="5" spellcheck="false" autocomplete="off" aria-describedby="ss-help ss-error"></textarea>
          <p role="alert" id="ss-error"></p>
          <button id="ss-apply">Compare these openings</button>
        </div>
      </div>`;
    const el=id=>modal.querySelector('#ss-'+id);
    const append=(parent,tag,copy)=>{
      const node=document.createElement(tag);
      node.textContent=copy;
      parent.append(node);
      return node;
    };
    const toggleEditor=open=>{
      el('editor').hidden=!open;
      el('edit').setAttribute('aria-expanded',String(open));
      if(open)el('data').focus();
    };
    let current,report,version=0;
    const clear=()=>{
      report=null;
      el('result').hidden=true;
      el('save').disabled=true;
      el('error').textContent='';
      el('data').removeAttribute('aria-invalid');
      el('answer').textContent='Apply the openings to see the comparison.';
    };
    function fail(message){
      clear();
      el('error').textContent=message;
      el('data').setAttribute('aria-invalid','true');
      toggleEditor(true);
    }
    function run(){
      version++;
      clear();
      try {report=preview(current,el('data').value);}
      catch(error){fail(error.message);return;}
      const {baseline:a,optimal:b,notes}=report;
      const delta=b.minutes-a.minutes, extra=b.count-a.count;
      el('answer').textContent=extra ? extra+' more job'+(extra===1?'':'s')+' can fit' :
        delta ? delta+' more run minutes fit' : b.count ? 'Both rules fit the same work time' : 'No ready work fits these gaps';
      el('bars').replaceChildren();
      for(const [label,plan] of [['Oldest fit',a],['Across shift',b]]){
        const bar=append(el('bars'),'div','');
        append(bar,'span',label);
        const rail=append(bar,'div','');
        append(rail,'i','').style.width=(plan.minutes/Math.max(1,a.minutes,b.minutes)*100)+'%';
        append(bar,'b',total(plan));
      }
      el('trade').replaceChildren();
      append(el('trade'),'strong',b.bypasses?'Queue trade-off':'Queue order');
      for(const line of notes)append(el('trade'),'p',line);
      el('body').replaceChildren();
      for(const [i,slot] of b.slots.entries()){
        const tr=append(el('body'),'tr','');
        const head=append(tr,'th',clockAt(slot.start)+'–'+clockAt(slot.end));
        head.scope='row';
        append(head,'small',Math.max(0,slot.end-slot.start-current.setup-current.clean)+' min capacity');
        for(const job of [a.slots[i],slot]){
          const cell=append(tr,'td',job.id?job.id+' · '+job.run+' min':'Unused');
          if(job.id)append(cell,'small','Clear '+clockAt(job.start+current.setup+job.run+current.clean));
        }
      }
      el('result').hidden=false;
      el('save').disabled=false;
      toggleEditor(false);
      modal.querySelector('h2').focus();
      modal.scrollTop=0;
    }
    function load(demo) {
      version++;
      current=scenario(input,demo);
      el('label').textContent=current.source+' / '+current.station;
      el('switch').textContent=demo?'Use desk line':'Try two-job example';
      el('switch').onclick=()=>load(!demo);
      el('source').textContent=(current.reserved?current.reserved+' stays in the current slot. ':'')+
        'After '+current.stop+' · '+(current.jobs.map(j=>j.id+' ('+j.run+' min)').join(', ')||'no eligible tickets')+
        '. Allow '+current.setup+' min setup and '+current.clean+' min cleanup per job.'+
        (current.excluded.length?' Excluded pending checks or estimates: '+current.excluded.join(', ')+'.':'');
      el('file').value='';
      el('data').value=current.csv;
      run();
    }
    el('edit').onclick=()=>toggleEditor(el('editor').hidden);
    el('data').oninput=()=>{version++;clear();el('file').value='';};
    el('file').onchange=async()=>{
      const f=el('file').files[0];
      if(!f)return;
      const token=++version;
      clear();
      el('data').value='';
      if(f.size>4096){fail('Select a CSV file of at most 4 KB.');return;}
      try {
        const csv=await f.text();
        if(token!==version || !modal.open)return;
        el('data').value=csv;
        run();
      }catch{if(token===version)fail('Could not read this file. Paste the openings instead.');}
    };
    el('apply').onclick=run;
    el('close').onclick=()=>modal.close();
    el('save').onclick=()=>{if(report)input.download('shift-comparison',JSON.stringify(report,null,2));};
    modal.onclose=()=>{version++;modal.remove();document.getElementById('shift').focus();};
    document.body.append(modal);
    modal.showModal();
    load(demo);
  };
  if(typeof module!=='undefined')module.exports={preview,scenario};
}());

