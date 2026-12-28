import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const make=(label='')=>({firstChild:{textContent:label},textContent:'',href:'',value:0});
const ids=Object.fromEntries(['homeProgressCount','homeProgress','homeDay','homeResume'].map(id=>[id,make()]));
let days=[],events={};
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');
for(const id of Object.keys(ids))assert.ok(html.includes('id="'+id+'"'));
vm.runInNewContext(fs.readFileSync(new URL('../js/home-studio.js',import.meta.url),'utf8'),{
  GuitarProgress:{getCourseDays:()=>days},document:{getElementById:id=>ids[id]},
  window:{addEventListener:(name,handler)=>{events[name]=handler;}}
});
assert.equal(ids.homeProgress.value,0);assert.equal(ids.homeResume.href,'beginner.html#day-1');
days=[1,2,4];events.storage({key:'beginner-course-v1'});
assert.equal(ids.homeProgress.value,3);assert.equal(ids.homeResume.href,'beginner.html#day-3');
days=Array.from({length:14},(_,i)=>i+1);events.pageshow();
assert.equal(ids.homeResume.href,'roadmap.html');assert.equal(ids.homeDay.textContent,'14 天已完成');
console.log('Home resume and real course progress states passed');
