import { readFileSync,writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const read = file => readFileSync(file,'utf8').replaceAll('\r\n','\n');
const page = read('src/pages/index.astro');
assert.match(page,/<DeskLayout>\s*<WindowPanel \/>\s*<Standby \/>\s*<\/DeskLayout>/);
const components = {
  DeskHeader: 'src/components/chrome/DeskHeader.astro',
  DecisionInstrument: 'src/components/decision/DecisionInstrument.astro',
  RehearsalInstrument: 'src/components/rehearsal/RehearsalInstrument.astro',
  NextGaps: 'src/components/decision/NextGaps.astro',
  ReceiptPanel: 'src/components/decision/ReceiptPanel.astro',
  WindowPanel: 'src/components/Window.astro',
  Standby: 'src/components/Standby.astro'
};
function flatten(file, trail=[]){
  assert.ok(!trail.includes(file),'Recursive static component: '+file);
  return read(file)
    .replace(/^---\n[\s\S]*?\n---\n/,'')
    .replace(/<([A-Z][A-Za-z]+) \/>/g,(_,name)=>{
      assert.ok(Object.hasOwn(components,name),'Unknown static component: '+name);
      return flatten(components[name],[...trail,file]).trimEnd();
    })
    .replaceAll(' is:inline','');
}
const html=flatten('src/layouts/DeskLayout.astro')
  .replace('<slot />',flatten(components.WindowPanel)+flatten(components.Standby));
if(process.argv.includes('--sync')) writeFileSync('public/index.html',html);
assert.equal(html,read('public/index.html'),'Standalone markup is stale. Run node check-source.mjs --sync');
const styleParts=['tokens-base.css','chrome.css','decision.css','rehearsal.css','actions.css','gaps.css','ledger.css','responsive-motion.css'];
const css=styleParts.map(name=>read('src/styles/'+name)).join('');
if(process.argv.includes('--sync'))writeFileSync('public/desk.css',css);
assert.equal(css,read('public/desk.css'),'Standalone CSS is stale. Run node check-source.mjs --sync');
console.log('Standalone markup and CSS match Astro source components and style modules.');
