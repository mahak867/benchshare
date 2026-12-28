import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import './public/plan.js';
import views from './public/shift.js';

export function replay(raw) {
  if (Buffer.byteLength(raw)>1000000) throw new Error('Comparison file too large');
  const saved=JSON.parse(raw);
  assert.equal(saved.schema,'benchshare-shift/1','Unknown comparison format');
  const s=saved.input;
  assert.ok(/^([01]\d|2[0-3]):[0-5]\d$/.test(s.stop),'Invalid hard stop');
  assert.ok(s.reserved===null || /^T[1-9]\d*$/.test(s.reserved),'Invalid reserved ticket');
  assert.ok(!s.jobs.some(j=>j.id===s.reserved || s.excluded.includes(j.id)),'Duplicate ticket allocation');
  const report=views.preview(s,s.csv);
  assert.deepEqual(report,saved,'Saved results disagree with recomputation');
  return {match:true,baseline:report.baseline.minutes,acrossShift:report.optimal.minutes,
    bypasses: report.optimal.bypasses,scope:'Consistent with the saved inputs. This does not authenticate the file or staff authority.'};
}

// Deterministic full cross product. Nothing is sampled from a workshop.
export function sweep(){
  const result={shifts:0,moreJobs:0,sameJobsMoreTime:0,sameScore:0,withBypass:0,
    baseline:{jobs:0,minutes:0},optimal:{jobs:0,minutes:0}};
  const values=[10,20,30,40];
  for(const first of values)for(const second of values)for(const third of values){
    const windows=[first,second,third].map((run,i)=>({start:900+i*60,end:910+i*60+run}));
    for(const a of values)for(const b of values)for(const c of values)for(const d of values){
      const jobs=[a,b,c,d].map((run,i)=>({id:'T'+(i+1),run}));
      const {baseline,optimal}=globalThis.BenchPlan.compare(windows,jobs,5,5);
      result.shifts++;
      result.baseline.jobs+=baseline.count;
      result.optimal.jobs+=optimal.count;
      result.baseline.minutes+=baseline.minutes;
      result.optimal.minutes+=optimal.minutes;
      if(optimal.bypasses>0)result.withBypass++;
      if(optimal.count>baseline.count)result.moreJobs++;
      else if(optimal.minutes>baseline.minutes)result.sameJobsMoreTime++;
      else result.sameScore++;
    }
  }
  return result;
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const result=process.argv[2]?replay(readFileSync(process.argv[2],'utf8')):sweep();
  console.log(JSON.stringify(result,null,2));
}

