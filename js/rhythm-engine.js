(function (root) {
  'use strict';
  const patterns = {
    down: { meter: 4, stepsPerBeat: 1, steps: ['D','D','D','D'] },
    folk: { meter: 4, stepsPerBeat: 2, steps: ['D','-','D','U','-','U','D','U'] },
    rest: { meter: 4, stepsPerBeat: 2, steps: ['D','U','-','U','D','-','-','U'] },
    waltz: { meter: 3, stepsPerBeat: 2, steps: ['D','-','D','U','D','U'] }
  };
  // A written rest is a silent strum slot. The metronome itself still ticks softly.
  function config(meter, subdivision, patternId) {
    const beats = meter === 6 ? 2 : meter;
    const pattern = patterns[patternId];
    const active = pattern && pattern.meter === meter ? pattern : null;
    const stepCount = active ? active.stepsPerBeat : 1;
    // The only allowed base grids are 1/2/4 or 1/3/6.
    const grid = Math.max(subdivision, stepCount);
    return { beats, grid, subdivision, active };
  }
  function pulse(config, tickIndex) {
    const { beats, grid, subdivision, active } = config;
    const within = tickIndex % (beats * grid);
    const beat = Math.floor(within / grid);
    const sub = within % grid;
    const stride = active ? grid / active.stepsPerBeat : 1;
    const slot = active && sub % stride === 0 ? within / stride : null;
    return {
      beat, sub, accent: within === 0,
      click: sub % (grid / subdivision) === 0,
      slot, stroke: slot === null ? null : active.steps[slot]
    };
  }
  function intervalMs(bpm, config) { return 60000 / bpm / config.grid; }
  root.GuitarRhythm = { patterns, config, pulse, intervalMs };
})(typeof globalThis !== 'undefined' ? globalThis : window);
