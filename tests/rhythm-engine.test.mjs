import assert from 'node:assert/strict';
import '../js/rhythm-engine.js';
const {config,pulse,intervalMs,patterns}=globalThis.GuitarRhythm;
for(const subdivision of [1,2,4]){
 const cfg=config(4,subdivision,'down');
 assert.equal(intervalMs(80,cfg)*cfg.grid,750);
 const bar=Array.from({length:cfg.grid*4},(_,i)=>pulse(cfg,i));
 assert.equal(bar.filter(p=>p.accent).length,1);
 assert.equal(bar.filter(p=>p.stroke==='D').length,4);
 assert.deepEqual(bar.filter(p=>p.sub===0).map(p=>p.beat),[0,1,2,3]);
 assert.equal(bar.filter(p=>p.click).length,4*subdivision);
}
for(const name of ['folk','rest','waltz'])for(const subdivision of [1,2,4]) {
 const pattern=patterns[name], cfg=config(pattern.meter,subdivision,name);
 const events=Array.from({length:cfg.grid*cfg.beats},(_,i)=>pulse(cfg,i));
 assert.deepEqual(events.filter(p=>p.slot!==null).map(p=>p.stroke),pattern.steps);
 assert.equal(events.filter(p=>p.accent).length,1);
 assert.equal(events.filter(p=>p.beat===0).length,cfg.grid);
}
const compound=config(6,3,null);
assert.equal(compound.beats,2);assert.equal(compound.grid,3);
assert.deepEqual(Array.from({length:6},(_,i)=>pulse(compound,i).beat),[0,0,0,1,1,1]);
assert.equal(config(3,1,'folk').active,null);
console.log('Rhythm clock: subdivisions, accents, rests and 6/8 passed');
