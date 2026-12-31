import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const html=fs.readFileSync(new URL('../beginner.html',import.meta.url),'utf8');
const src=html.includes('js/beginner-progress.js')?
  fs.readFileSync(new URL('../js/beginner-progress.js',import.meta.url),'utf8'):
  [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
const storage=new Map();
const key='beginner-course-v1';
function makePage(){
  const ids=Object.fromEntries(['day-count','day-progress','resume-lesson','course-storage-status'].map(id=>[id,{textContent:'',value:0,href:''}]));
  const events={};
  const boxes=Array.from({length:14},(_,i)=>{
    const classes=new Set(),attributes=new Map(),handlers={};
    const card={classList:{toggle:(name,on)=>on?classes.add(name):classes.delete(name),remove:name=>classes.delete(name),add:name=>classes.add(name)},setAttribute:(k,v)=>attributes.set(k,v),removeAttribute:k=>attributes.delete(k)};
    return {dataset:{day:String(i+1)},checked:false,closest:()=>card,classes,attributes,addEventListener:(name,fn)=>handlers[name]=fn,change(value){this.checked=value;handlers.change();}};
  });
  let blocked=false;
  vm.runInNewContext(src,{localStorage:{getItem:k=>storage.get(k)??null,setItem(k,v){if(blocked)throw Error('Quota exceeded');storage.set(k,String(v));}},document:{querySelectorAll:()=>boxes,getElementById:id=>ids[id]},window:{addEventListener:(name,fn)=>events[name]=fn}});
  return {ids,boxes,events,block:()=>blocked=true,unblock:()=>blocked=false};
}
let a=makePage(),b=makePage();
a.boxes[0].change(true);
// A change may occur before the browser dispatches the storage event to B.
b.boxes[1].change(true);
assert.deepEqual(JSON.parse(storage.get(key)),[1,2],'checking one day must not erase another tab’s completed day');
a.events.storage({key});
assert.equal(a.boxes[1].checked,true);
assert.equal(a.ids['day-progress'].value,2);
assert.equal(a.ids['resume-lesson'].href,'#day-3');
assert.equal(a.boxes[2].attributes.get('aria-current'),'step');
b.boxes[0].change(false);
a.events.pageshow();
assert.equal(a.boxes[0].checked,false);
assert.equal(a.ids['resume-lesson'].href,'#day-1');
storage.set(key,'[2,2,3,99,"4"]');
a.events.storage({key});
assert.equal(a.ids['day-progress'].value,2);
a.block();
a.boxes[0].change(true);
assert.equal(a.ids['day-progress'].value,3);
assert.match(a.ids['course-storage-status'].textContent,/无法保存/);
a.events.pageshow();
assert.equal(a.boxes[0].checked,true);
a.unblock();
a.boxes[3].change(true);
assert.deepEqual(JSON.parse(storage.get(key)),[1,2,3,4]);
assert.doesNotMatch(a.ids['course-storage-status'].textContent,/无法保存/);
storage.clear();
a.events.storage({key:null});
assert.equal(a.ids['day-progress'].value,0);
console.log('Beginner progress sync, stale-tab edits, normalization and storage recovery passed');
