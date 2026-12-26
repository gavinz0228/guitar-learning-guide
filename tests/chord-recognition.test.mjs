import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../js/chord-recognition.js';

const {recognize,match}=globalThis.GuitarChordRecognition;
const chordData=JSON.parse(fs.readFileSync(new URL('../data/chords.json',import.meta.url))).chords;
const open=[40,45,50,55,59,64], frameSize=32768;
const freq=(midi,cents=0)=>440*2**((midi-69+cents/100)/12);
function strum(pitches,sr,{cents=0,noise=0}={}){
  let seed=19283;
  return Float32Array.from({length:frameSize},(_,i)=>{
    let v=pitches.reduce((sum,m,j)=>{
      const t=i/sr-j*.025;if(t<0)return sum;
      const f=freq(m,cents);
      return sum+Math.exp(-2*t)*(.09*Math.sin(2*Math.PI*f*t)+.035*Math.sin(4*Math.PI*f*t)+.021*Math.sin(6*Math.PI*f*t)+.009*Math.sin(8*Math.PI*f*t));
    },0);
    seed=(1664525*seed+1013904223)>>>0;v+=noise*(2*(seed/2**32)-1);
    return v;
  });
}
const shapePitches=c=>c.frets.flatMap((f,i)=>f<0?[]:[open[i]+f]);
const triads=chordData.filter(c=>['major','minor'].includes(c.category));
for(const sr of [44100,48000]){
  // Real repository voicings: multiple strings, staggered onset/decay and harmonics.
  for(const chord of triads){
    const result=recognize(strum(shapePitches(chord),sr),sr);
    assert.equal(result.name,chord.name,chord.name+' @ '+sr);
    assert.equal(result.reason,'matched');
  }
  // Slightly detuned and modest background noise; not a real-device benchmark.
  for(const name of ['C','G','D','Em','Am']){
    const chord=triads.find(c=>c.name===name);
    for(const cents of [-18,18])assert.equal(recognize(strum(shapePitches(chord),sr,{cents,noise:.003}),sr).name,name+'',name+' '+cents+' cents @ '+sr);
  }
  assert.equal(recognize(new Float32Array(frameSize),sr).name,null);
  assert.equal(recognize(strum([40],sr),sr).name,null,'single pluck must not pass');
  assert.equal(recognize(strum([40,47],sr),sr).name,null,'dyad must not pass');
  assert.equal(recognize(strum([45,48,52,55],sr),sr).name,null,'ambiguous seventh/added tone must not pass as a triad');
  assert.equal(recognize(strum([],sr,{noise:.02}),sr).name,null,'broadband noise must not pass');
}
// No target-name bias: wrong major/minor is recognized as such.
const equalTriad=(pcs,bass)=>({p:Array.from({length:12},(_,i)=>pcs.includes(i)?1:0),bass});
assert.equal(match(equalTriad([0,4,7],0)).name,'C');
assert.equal(match(equalTriad([0,3,7],0)).name,'Cm');
assert.equal(match(equalTriad([0,4],0)).name,null);
assert.equal(match(equalTriad([0,3,4,7],0)).name,null);
console.log('PASS: 26 strummed voicings, 20 detuned/noisy triads, silence, single notes, dyads, ambiguous four-tone chords, noise and major/minor discrimination');
