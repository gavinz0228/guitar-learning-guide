import assert from 'node:assert/strict';
import fs from 'node:fs';
import '../js/visual-lessons.js';
const v=globalThis.GuitarVisualLessons;
const original=JSON.parse(fs.readFileSync(new URL('../data/chords.json',import.meta.url))).chords;
for(const [name,chord] of Object.entries(v.CHORDS)){
  const expected=original.find(c=>c.name===name);
  assert.deepEqual(chord.frets,expected.frets,name+' frets');
  assert.deepEqual(chord.fingers,expected.fingers,name+' fingers');
  assert.deepEqual(chord.notes,expected.notes,name+' notes');
  const sounded=chord.frets.map((_,i)=>v.pitchForString(chord,i)).filter(Boolean).map(x=>x.note.replace(/\d$/,''));
  assert.deepEqual(new Set(sounded),new Set(chord.notes),name+' notes on all strings');
  for(const p of v.fingerPositions(chord)){assert.ok(p.fret>0&&p.string>=0&&p.string<6&&p.finger===chord.fingers[p.string]);}
}
assert.deepEqual(v.planTransition(v.CHORDS.Am,v.CHORDS.C).filter(p=>p.action==='keep').map(p=>p.finger),[1,2]);
assert.equal(v.planTransition(v.CHORDS.Am,v.CHORDS.C).find(p=>p.finger===3).action,'move');
assert.equal(v.planTransition(v.CHORDS.Em,v.CHORDS.Am).find(p=>p.finger===1).action,'add');
assert.equal(v.planTransition(v.CHORDS.C,v.CHORDS.G).filter(p=>p.action==='keep').length,0);
for(const [name,pattern] of Object.entries(v.PATTERNS)){
  const beatDur=1000,subDur=beatDur/pattern.subdivisions;
  for(let i=0;i<pattern.strokes.length;i++){
    const f=v.rhythmFrame(name,60,(i+.25)*subDur);
    assert.equal(f.index,i);assert.equal(f.stroke,pattern.strokes[i]);
    assert.equal(f.beat,Math.floor(i/pattern.subdivisions)+1);
    assert.equal(f.direction,pattern.subdivisions===1||i%pattern.subdivisions===0?'D':'U');
    assert.ok(Math.abs(f.phase-.25)<.00001);
  }
  assert.equal(v.rhythmFrame(name,60,4000).beat,1);
}
assert.equal(v.pitchForString(v.CHORDS.C,0),null);
assert.equal(v.pitchForString(v.CHORDS.C,1).note,'C3');
assert.ok(Math.abs(v.pitchForString(v.CHORDS.Em,0).frequency-82.4069)<.001);
assert.equal(v.rhythmFrame('eighth',80,375).beat,1);
assert.equal(v.rhythmFrame('eighth',80,375).sub,1);
assert.equal(v.rhythmFrame('eighth',80,750).beat,2);
console.log('Visual lessons: four chord diagrams, audible reference pitch, finger transitions and rhythm timing passed.');
