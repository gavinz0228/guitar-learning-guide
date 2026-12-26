/* Pitch-class helpers shared by the scale catalog and static build.
 * All string indexes are low E (0) through high E (5), standard tuning. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.GuitarScaleMath = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const OPEN = Object.freeze([40, 45, 50, 55, 59, 64]);
  const LETTERS = Object.freeze({ C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 });
  const DEGREE = Object.freeze([0, 2, 4, 5, 7, 9, 11]);
  const COLORS = Object.freeze(['#c04e2c', '#427087', '#427087', '#237468', '#95601d', '#7654a3', '#7654a3', '#427087', '#95601d', '#237468', '#7654a3', '#95601d']);
  const mod = (n) => ((n % 12) + 12) % 12;

  function pitchClass(note) {
    const m = /^([A-G])([#♯b♭]*)$/.exec(String(note).trim());
    if (!m) throw new Error('Unsupported note: ' + note);
    return mod(LETTERS[m[1]] + [...m[2]].reduce((n, a) => n + ('#♯'.includes(a) ? 1 : -1), 0));
  }

  function intervalSemitones(interval) {
    const m = /^([#♯b♭]*)([1-7])$/.exec(String(interval));
    if (!m) throw new Error('Unsupported interval: ' + interval);
    return mod(DEGREE[Number(m[2])-1] + [...m[1]].reduce((n,a) => n + ('#♯'.includes(a) ? 1 : -1), 0));
  }

  function validateScale(notes, intervals) {
    if (!Array.isArray(notes) || notes.length < 2 || notes.length !== intervals.length) {
      throw new Error('Mismatched scale notes and intervals');
    }
    const tonic = pitchClass(notes[0]);
    const semitones = intervals.map(intervalSemitones);
    if (semitones[0] !== 0 || semitones.some((n,i) => i && n <= semitones[i-1])) throw new Error('Scale intervals must ascend from the tonic');
    notes.forEach((n,i) => {
      if (pitchClass(n) !== mod(tonic + semitones[i])) throw new Error('Scale pitch mismatch: ' + n + ' ' + intervals[i] + ' relative to ' + notes[0]);
    });
    return { tonic, semitones };
  }

  function fretboardPositions(notes, intervals, startFret=0, count=6) {
    validateScale(notes, intervals);
    const pcs = notes.map(pitchClass);
    return OPEN.flatMap((open, string) => Array.from({length: count},(_,i) => {
      const fret=startFret+i;
      const idx=pcs.indexOf(mod(open+fret));
      return idx<0 ? null : {string, fret, note:notes[idx], label:intervals[idx], color:COLORS[idx], root:idx===0};
    }).filter(Boolean));
  }

  // Pick an ergonomic, monotonic string path from a low-string tonic to the
  // octave. Keep frets 0–7 where possible and minimize position jumps.
  function octavePath(notes, intervals) {
    const {tonic, semitones} = validateScale(notes, intervals);
    const offsets = [...semitones,12];
    let best = null;
    for (const string of [0,1]) {
      const fret = mod(tonic - OPEN[string]);
      if (fret > 7) continue;
      const rootMidi = OPEN[string]+fret;
      let states = [{last:{string,fret}, cost:fret*0.55, path:[{string,fret, note:notes[0], interval:'1', midi:rootMidi}]}];
      for(let idx=1; idx<offsets.length; idx++) {
        const target=rootMidi+offsets[idx];
        let next = new Map();
        for(const state of states) {
          for(let s=state.last.string; s<OPEN.length && s<=state.last.string+1; s++) {
            const f=target-OPEN[s];
            if(f<0||f>9) continue;
            const cost=state.cost + Math.abs(f-state.last.fret)*0.8 + Math.max(0,f-5)*0.75 + (s===state.last.string?0.15:0.4);
            const key=s+':'+f;
            const value={last:{string:s,fret:f}, cost, path:[...state.path,{string:s,fret:f,note:notes[idx%notes.length],interval:idx===offsets.length-1?'8':intervals[idx],midi:target}]};
            if(!next.has(key)||next.get(key).cost>cost) next.set(key,value);
          }
        }
        states=[...next.values()];
      }
      for (const state of states) if(!best||state.cost<best.cost) best=state;
    }
    if (!best) throw new Error('Unable to build octave path for ' + notes.join(' '));
    return best.path;
  }

  function scaleMidi(notes, intervals, octave=3) {
    const { tonic, semitones }=validateScale(notes,intervals);
    return [...semitones,12].map(offset => 12*(octave+1)+tonic+offset);
  }

  return { OPEN, pitchClass, intervalSemitones, validateScale, fretboardPositions, octavePath, scaleMidi };
});
