import assert from 'node:assert/strict';
import '../js/guitar-audio.js';
const g=globalThis.GuitarAudio;
for(const rate of [44100,48000]){
 for(const string of g.strings){
  for(const shift of [-25,0,25]){
   const hz=string.frequency*2**(shift/1200);
   const samples=Float32Array.from({length:4096},(_,i)=>.3*Math.sin(i*2*Math.PI*hz/rate)+.12*Math.sin(i*4*Math.PI*hz/rate)+.04*Math.sin(i*6*Math.PI*hz/rate));
   const measured=g.detectPitch(samples,rate);
   assert.ok(measured&&Math.abs(g.cents(measured,hz))<5,string.name+' '+rate+' '+shift+' got '+measured);
  }
 }
 assert.equal(g.detectPitch(new Float32Array(4096),rate),null);
}
assert.equal(g.chordFrequencies([-1,3,2,0,1,0]).length,5);
assert.ok(Math.abs(g.chordFrequencies([0,0,0,0,0,0])[0]-82.4069)<.001);
console.log('Tuner: 36 synthetic guitar-string pitch tests, silence, chord tone frequencies passed');
