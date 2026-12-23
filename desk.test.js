'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
function simulate(){
 const html=fs.readFileSync('public/index.html','utf8'),els={};
 for(const [,id] of html.matchAll(/id="([^"]+)"/g))els[id]={};
 const inputs=[...html.matchAll(/<input id="(\w+)" type="(\w+)"[^>]* value="([^"]+)"/g)].map(([,id,type,value])=>els[id]={id,type,value,defaultValue:value,get valueAsNumber(){return Number(this.value)}});
 for(const id of ['station','release']){
 const options=[...html.split('id="'+id+'">')[1].split('</select>')[0].matchAll(/<option(?: value="([^"]+)")?[^>]*>([^<]+)/g)].map(m=>m[1]||m[2]);
 els[id]={id,value:options[id==='station'?0:1],set selectedIndex(i){this.value=options[i]}};
 }
 Object.assign(els.queue,{replaceChildren(){},append(row){this.lastChild=row}});
 const document={getElementById:id=>els[id],querySelectorAll:q=>q.startsWith('.fields')?inputs:inputs.concat(els.station,els.release),createElement:()=>({
 set innerHTML(v){els[v.match(/id="(why\d+)"/)[1]]={parentElement:this}},classList:{toggle(){}},querySelectorAll:()=>[{},{}],querySelector:()=>({focus(){}})})};
 const context=vm.createContext({document});
 for(const name of ['match','desk'])vm.runInContext(fs.readFileSync('public/'+name+'.js','utf8'),context);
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
