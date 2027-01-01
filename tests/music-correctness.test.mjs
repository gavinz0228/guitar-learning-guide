import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = p=>readFileSync(p,'utf8');
const natural = {C:0,D:2,E:4,F:5,G:7,A:9,B:11};
const pc = note=>(natural[note[0]] + [...note.slice(1)].reduce((a,c)=>a+(c==='#'||c==='♯'?1:-1),0)+12)%12;
const chords=JSON.parse(read('data/chords.json')).chords, tuning=[4,9,2,7,11,4];
const formulas={major:{0:'R',4:'3',7:'5'},minor:{0:'R',3:'♭3',7:'5'},dom7:{0:'R',4:'3',7:'5',10:'♭7'},maj7:{0:'R',4:'3',7:'5',11:'7'},minor7:{0:'R',3:'♭3',7:'5',10:'♭7'},sus4:{0:'R',5:'4',7:'5'},dom9:{0:'R',2:'9',4:'3',7:'5',10:'♭7'}};
assert.equal(chords.length,30);
for(const c of chords) {
 const [,rootName,suffix]=c.name.match(/^([A-G][#b]?)(.*)$/);
 const root=pc(rootName), category={'':'major',m:'minor',7:'dom7',maj7:'maj7',m7:'minor7',sus4:'sus4',9:'dom9'}[suffix];
 assert.equal(c.category,category,c.name);
 const formula=formulas[category], expected=Object.keys(formula).map(Number);
 assert.equal(pc(c.notes[0]),root,c.name+' root first');
 assert.deepEqual(c.notes.map(n=>(pc(n)-root+12)%12).sort((a,b)=>a-b),expected,c.name+' note names');
 assert.equal(c.frets.length,6); assert.equal(c.fingers.length,6);
 const sounding=c.frets.flatMap((f,i)=>f<0?[]:[(tuning[i]+f-root+12)%12]);
 assert.ok(sounding.every(p=>p in formula),c.name+' invalid pitch');
 for(const i of expected.filter(i=>!(i===7&&['dom7','dom9'].includes(category)))) assert.ok(sounding.includes(i),c.name+' missing degree '+i);
 assert.equal(c.fretboardNotes.length,c.frets.filter(f=>f>=0).length);
 for(const n of c.fretboardNotes) {
   assert.equal(n.fret,c.frets[n.string]);
   assert.equal(n.label,formula[(tuning[n.string]+n.fret-root+12)%12],c.name+' wrong diagram label');
 }
 for(let i=0;i<6;i++)assert.equal(c.fingers[i]>0,c.frets[i]>0,c.name+' finger consistency');
}
assert.deepEqual(chords.find(c=>c.name==='F').frets,[1,3,3,2,1,1]);
assert.deepEqual(chords.find(c=>c.name==='F').notes,['F','A','C']);
assert.equal(chords.filter(c=>c.category==='dom7').length,6);
assert.equal(chords.filter(c=>c.category==='minor7').length,4);
const solo=JSON.parse(read('data/solo.json')).soloLessons;
const pitchA={9:'R',0:'♭3',2:'4',4:'5',7:'♭7'};
for(const section of solo[1].sections.filter(s=>s.fretboard)) {
 const diagram=section.fretboard;
 for (const n of diagram.notes) {
  const pitch=(tuning[n.string]+n.fret)%12;
  assert.ok(pitch in pitchA,section.heading+' outside A minor pentatonic');
  assert.ok(n.fret>=diagram.startFret&&n.fret<diagram.startFret+diagram.numFrets);
  if(section!==solo[1].sections[0])assert.equal(n.label,pitchA[pitch]);
 }
}
assert.ok(solo[1].sections[6].content.includes('C 小调五声音阶（不是 C 大调）'));
assert.ok(read('chords.html').includes('window.renderChord(card.querySelector'));
assert.ok(read('js/fretboard-renderer.js').includes('opts.startFret == null'));
console.log('30 chords and Solo diagrams passed');
