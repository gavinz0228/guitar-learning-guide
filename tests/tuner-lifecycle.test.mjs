import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

const tunerCode=readFileSync(new URL('../js/tuner.js',import.meta.url),'utf8');
const audioCode=readFileSync(new URL('../js/guitar-audio.js',import.meta.url),'utf8');
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function fixture(){
 const requests=[], contexts=[], references=[], frames=new Map();let frameId=0;
 const events=()=>{const handlers={};return {addEventListener:(k,f)=>{(handlers[k]??=[]).push(f);},fire:(k)=>Promise.all((handlers[k]||[]).map(f=>f()))};};
 const el=()=>({...events(),textContent:'',disabled:false,checked:false,style:{},classList:{remove(){},toggle(){}},setAttribute(){},appendChild(){}});
 const nodes=Object.fromEntries(['tunerStatus','tunerFeedback','stringGrid','tunerNote','tunerHz','tunerNeedle','autoString','startTuner','stopTuner','playReference'].map(k=>[k,el()]));
 nodes.stopTuner.disabled=true;
 const document={...events(),hidden:false,getElementById:id=>nodes[id],createElement:el};
 class AudioContext{
  constructor(){this.state='suspended';this.sampleRate=48000;this.closed=false;contexts.push(this);}
  resume(){this.state='running';return Promise.resolve();}
  close(){this.closed=true;return Promise.resolve();}
  createAnalyser(){return {fftSize:4096,getFloatTimeDomainData(){}};}
  createMediaStreamSource(){return {connect(){},disconnect(){}};}
 }
 const GuitarAudio={strings:[{name:'E2',frequency:82.41}],cents:(f,t)=>1200*Math.log2(f/t),detectPitch:()=>82.41,stop(){},playFrequencies:async f=>references.push(f)};
 const window={...events(),AudioContext};
 const sandbox={document,window,AudioContext, navigator:{mediaDevices:{getUserMedia(){const d=deferred();requests.push(d);return d.promise;}}},GuitarAudio,requestAnimationFrame:f=>{frames.set(++frameId,f);return frameId;},cancelAnimationFrame:id=>frames.delete(id)};
 vm.runInNewContext(tunerCode,sandbox);
 const track=()=>{const t={...events(),stopped:false,readyState:'live',stop(){this.stopped=true;this.readyState='ended';}};return t;};
 const capture=(i,t)=>requests[i].resolve({getTracks:()=>[t]});
 const click=id=>nodes[id].fire('click');
 return {requests,contexts,references,frames,track,capture,click,nodes,document,window};
}
test('permission request can be canceled and late grant releases the track',async()=>{
 const f=fixture(),start=f.click('startTuner');await tick();
 assert.equal(f.nodes.startTuner.disabled,true);
 assert.equal(f.nodes.stopTuner.disabled,false,'pending permission needs an enabled cancel button');
 assert.match(f.nodes.tunerStatus.textContent,/等待|申请/);
 await f.click('stopTuner'); const track=f.track();f.capture(0,track);await start;
 assert.equal(track.stopped,true);assert.equal(f.frames.size,0);assert.equal(f.nodes.startTuner.disabled,false);
 assert.ok(f.contexts.every(c=>c.closed));
});
test('hidden page and reference audio both cancel permission still outstanding',async()=>{
 for(const action of ['hidden','reference']){
  const f=fixture(),start=f.click('startTuner');await tick();
  if(action==='hidden'){f.document.hidden=true;await f.document.fire('visibilitychange');}
  else await f.click('playReference');
  const track=f.track();f.capture(0,track);await start;
  assert.equal(track.stopped,true,action);assert.equal(f.frames.size,0);
  assert.equal(f.nodes.startTuner.disabled,false);
  if(action==='reference')assert.equal(f.references.length,1);
 }
});
test('old permission rejection cannot stop a newer session; ended track releases current session',async()=>{
 const f=fixture(),first=f.click('startTuner');await tick();await f.click('stopTuner');
 const second=f.click('startTuner');await tick();const track=f.track();f.capture(1,track);await second;
 assert.equal(f.nodes.stopTuner.disabled,false);assert.equal(f.frames.size,1);
 f.requests[0].reject(new Error('old rejected'));await first;
 assert.equal(track.stopped,false);assert.equal(f.frames.size,1);
 await track.fire('ended');assert.equal(track.stopped,true);assert.equal(f.frames.size,0);assert.equal(f.nodes.startTuner.disabled,false);
});
test('pending reference cannot begin after it was stopped',async()=>{
 const resumed=deferred();let oscillators=0;
 class AudioContext{constructor(){this.state='suspended';}resume(){return resumed.promise;}createOscillator(){oscillators++;throw Error('stale reference created oscillator');}}
 const root={AudioContext};vm.runInNewContext(audioCode,root);
 const promise=root.GuitarAudio.playFrequencies([82.41]);root.GuitarAudio.stop();resumed.resolve();await promise;assert.equal(oscillators,0);
});
