/* Strawberry DNA as data, run by lab/spec.js (its header is the vocabulary). One clock t runs
 * 0..6, a unit per stage of the original lab (/Strawberry); the bench, the cell and the molecules
 * are all posed from it, so replay, jumps and the zoom circles agree. Words are text.js's.
 *
 * Two timings differ from the original so every click ends at rest: the buffer pour is done by
 * 2.68, before mixing at 2.7, and the funnel is in the bin by 4.14, before the alcohol at 4.15.
 * No amounts in mL: the levels are fractions this lab tuned by eye. */
const PI = Math.PI;

export default {
  start: 'overview',
  controls: { minDistance: 8, maxDistance: 140 },
  views: {
    overview: { t: [-2, 3, 0], p: [0, 44, 66] },
    berry: { t: [-6, 2, 4], p: [4, 22, 38] },
    mash: { t: [-11, 1.5, 2], p: [-5, 20, 24] },
    pour: { t: [-18, 4, 3], p: [-12, 26, 36] },
    mix: { t: [-12, 2, 1], p: [-6, 22, 27] },
    filter: { t: [6, 14, 0], p: [18, 30, 56] },
    funnel: { t: [4, 8, -5], p: [10, 28, 44] },
    alcohol: { t: [13, 9, -0.5], p: [4, 16, 32] },
    dna: { t: [11, 6.4, 1], p: [7.5, 11, 18.5] },          // close on the tube while the DNA forms
    spool: { t: [17, 6.5, 6], p: [11, 24, 42] },
    spoolIn: { t: [11, 9.2, 1], p: [14.5, 14.5, 17.5] },   // close while the skewer twirls at the boundary
    spooled: { t: [10.3, 18.3, 2.3], p: [14.5, 23.5, 12] },// the DNA wound on the lifted skewer, a little from above
  },
  // Watch: one default zoom that pans along the bench; only the DNA close-ups zoom in
  watch: { rig: { t: [0, 4.5, 1], p: [5, 26.5, 43] }, special: ['dna', 'spoolIn', 'spooled'], keepClose: ['spool'] },

  // cm, bench top at y = 0. The props' default colours (sage plate, cornflower bowl, amber rack)
  // came from this lab: no plain white props, so each reads apart on the bench.
  props: [
    { id: 'bench', prop: 'bench' },
    { id: 'plate', prop: 'plate', at: [-2, 0, 10] },
    { id: 'bowl', prop: 'bowl', at: [-24, 0, -9] },
    { id: 'bowl1', prop: 'strawberry', opts: { seed: 77, calyx: true }, in: 'bowl', at: [-1.2, 1.9, 0.6], rot: [1.3, 0.4, 1.4], pivot: 'center' },
    { id: 'bowl2', prop: 'strawberry', opts: { seed: 90, calyx: true }, in: 'bowl', at: [1.4, 1.9, -0.4], rot: [1.0, 2.2, 1.4], pivot: 'center' },
    { id: 'bowl3', prop: 'strawberry', opts: { seed: 103, calyx: true }, in: 'bowl', at: [0.1, 2.6, -1.6], rot: [1.6, 4.0, 1.4], pivot: 'center' },
    { id: 'berry', prop: 'strawberry', opts: { seed: 5 }, at: { at: 'plate', add: [0, 2.05, 0] }, orient: [0, 0.5, PI / 2], pivot: 'center' },
    { id: 'calyx', prop: 'calyx', opts: { seed: 6 }, seat: 'berry.top' },
    { id: 'bag', prop: 'bag', at: [-12, 0, 1], ry: 0.12 },
    { id: 'beaker', prop: 'beaker', opts: [{ r: 3.2, h: 8.6, level: 6, capacity: 250 }, '@props.beaker', { liquidColor: 0xbfe2f5 }], at: [-26, 0, 7] },
    { id: 'soap', prop: 'squeeze', at: [-31.5, 0, -1], ry: 0.4, scale: 0.62 },
    { id: 'salt', prop: 'jar', opts: { ingredient: 'salt' }, at: [-31, 0, 15], ry: 0.3, scale: 0.62 },
    { id: 'rack', prop: 'rack', at: [11, 0, 1] },
    { id: 'tube', prop: 'tube', at: [11, 1, 1], layers: { filtrate: ['#e3346a', 0.9], alcohol: [0xc9e3fb, 0.42] } },
    { id: 'tube2', prop: 'tube', at: [7.4, 1, 1] },
    { id: 'funnel', prop: 'funnel', at: { at: 'rack', add: [0, 12, 0] } },
    { id: 'cup', prop: 'wastebin', opts: { label: '@props.waste', symbol: null }, at: [-4, 0, -13], ry: 0.2 },
    { id: 'ice', prop: 'icebath', at: [21, 0, -5] },
    { id: 'bottle', prop: 'reagentbottle', at: { at: 'ice', add: [0, 0.3, 0] } },
    { id: 'skewer', prop: 'skewer', at: [25, 0.17, 12.5], rot: [0, -0.08, PI / 2] },
    { id: 'dna', prop: 'dna', at: { at: 'tube', level: 0.42, add: [0, 0.6, 0] } },   // at the filtrate's surface
    { id: 'pulp', prop: 'pulp' },
  ],

  state: {
    squish: 'win(1.3, 1.34, 1.86, 1.92) * pulse(1.3, 1.9, 6)',     // fingers pressing the bag
    mix: 'win(2.7, 2.73, 2.95, 2.99) * pulse(2.7, 2.99, 3)',
    puff: 'max(0.35, lerp(0.5 + 2.9*ramp(0.9, 1.28) - 1.3*ramp(1.3, 1.9) - squish*0.8 + 0.5*ramp(2.22, 2.47) - mix*0.45 - 1.8*ramp(3.35, 3.62), 0.5, ramp(3.75, 3.92)))',
    mash: 'ramp(1.3, 1.9, linear)',
    gone: '1 - ramp(1.72, 1.92)',                                   // the berry, once it is pulp
    // a level drains from just before a pour's flow to just after
    bufferDrain: 'prog(pourBuffer, "flow", -0.03, 0.02)',
    bagDrain: 'prog(pourBag, "flow", -0.03, 0.02)',
    alcDrain: 'prog(pourAlcohol, "flow", -0.03, 0.02)',
    bagLevel: '(0.35*ramp(1.5, 1.9) + 0.65*ramp(2.22, 2.47)) * (1 - bagDrain)',
    funnelLevel: '0.75*ramp(3.3, 3.52)*(1 - 0.9*ramp(3.5, 3.95))',
    filtrate: '0.42*ramp(3.35, 3.95)',                              // fractions of the tube's inner height
    alcTop: '0.42 + 0.3*alcDrain',
    appear: 'ramp(4.92, 5.0, linear)',                              // strands gather after the pour
    wind: 'ramp(5.32, 5.7)',
  },

  bind: [
    ['bag.setPuff', ['puff', 'squish*0.035 + mix*0.02']],
    ['bag.liquid.setFraction', 'bagLevel'],
    ['bag.liquid.setColor', 'mixColor("#c8284a", "#ec7891", ramp(2.22, 2.55))'],
    ['berry.setSquash', ['0.6*mash + 0.2*squish', '0.5*mash + 0.15*squish']],
    ['berry.scale', 'gone'],
    ['berry.visible', 'gone > 0.01'],
    ['bag.setFoam', 'win(2.4, 2.65, 3.05, 3.25)'],
    ['beaker.liquid.setLevel', '(0.04 + 0.7*(1 - bufferDrain)) * 8.2'],
    ['bottle.cap.visible', 'u(pourAlcohol) < 0.01 || u(pourAlcohol) > 0.99'],
    ['bottle.liquid.setFraction', '0.8 - 0.3*alcDrain'],
    ['funnel.liquid.setFraction', 'funnelLevel'],
    ['tube.layers.filtrate.setRange', [0, 'filtrate']],
    ['tube.layers.alcohol.setRange', ['filtrate', 'alcTop']],
    ['pulp.pose', ['t', 'squish', 'mix', 'puff']],
  ],

  frame: [
    ['pulp.frame', []],
    { turn: 'skewer', axis: [0, 1, 0], by: '(t > 5.9) * sin(time*0.8)*0.4' },   // it keeps turning slowly once the DNA is out
    { follow: 'dna', of: 'skewer', when: 't >= 5.3', rot: 'wind' },
    ['dna.set', ['appear', 'wind', 'time', 'ramp(5.45, 5.78)']],
    { stream: 'buffer', color: 0xbfe2f5, from: 'beaker.spout', toY: 'y("bag") + 1.4', width: '0.28*stageWin(pourBuffer, "flow", -0.03, 0.01, -0.02, 0.02)' },
    { stream: 'bag', color: 0xd9466a, from: 'bag.spout', toY: 'levelY("funnel", 0) + max(0.3, funnelLevel*3.65)', width: '0.34*stageWin(pourBag, "flow", -0.03, 0.01, -0.02, 0.02)' },
    { stream: 'alcohol', color: 0xe5f3ff, from: 'bottle.neck', toY: 'levelY("tube", alcTop)', width: '0.12*stageWin(pourAlcohol, "flow", -0.03, 0.01, -0.02, 0.02)' },
    { drips: 'funnel', toY: 'levelY("tube", filtrate)', when: 't > 3.36 && t < 3.97', count: 5, rate: 1.4, color: '#e3346a', opacity: 0.9 },
    { bubbles: 'tube', count: 16, amount: 'win(4.5, 4.7, 5.2, 5.5)', from: 'levelY("tube", 0.42) + 0.3', to: 'levelY("tube", alcTop) - 0.15' },
  ],

  steps: [
    {
      id: 'berry', beat: 0, targets: ['berry'], view: 'berry',
      captions: [[0, 'leaves'], [0.42, 'bag'], [0.9, 'seal']],
      run: [{ to: 1.28, dur: 3.8 }],   // leaves off, into the bag, bag sealed
      acts: [
        { verb: 'move', obj: 'calyx', span: [0, 0.6], to: { at: 'plate', add: [-6.3, 0, 2.4], rest: 0.05, ry: 0.7 }, arc: 2.5, ease: 'out' },   // plucked the moment it is clicked, then settles
        { verb: 'move', obj: 'berry', span: [0.42, 0.95], to: { at: 'bag.floor', ry: 1.1 }, arc: 5 },
      ],
    },
    {
      id: 'mash', beat: 1, targets: ['bag'], view: 'mash',
      captions: [[1.28, 'squish'], [1.6, 'lumps']],
      clicks: [[1.5, 2.2], [1.7, 1.6], [2.0, 2.2]],
    },
    {
      id: 'pour', beat: 2, targets: ['beaker'], view: 'pour',
      captions: [[2.0, 'pour'], [2.4, 'soap']],
      run: [{ to: 2.7, dur: 5.5 }],
      acts: [{ name: 'pourBuffer', verb: 'pour', obj: 'beaker', into: 'bag', span: [2.0, 2.68], at: { at: 'bag', add: [-2, 8.5, 1.5] }, axis: [0, 0, -1], tilt: 1.85, arc: 3, flow: 1.25 }],
    },
    {
      id: 'mix', beat: 2, targets: ['bag'], view: 'mix', captions: 'mix',
      run: [{ to: 3.0, dur: 2.8 }],
    },
    {
      id: 'filter', beat: 3, targets: ['bag'], view: 'filter',
      captions: [[3.0, 'pour'], [3.36, 'drip']],
      run: [{ to: 4.0, dur: 9 }],
      acts: [{ name: 'pourBag', verb: 'pour', obj: 'bag', into: 'funnel', span: [3.0, 3.92], at: { at: 'rack', add: [-0.2, 22.5, 0.2] }, axis: [-1, 0, 0], tilt: 1.85, arc: 4, flow: 1.9 }],
    },
    {
      id: 'funnel', beat: 4, why: 3, targets: ['funnel'], view: 'funnel',
      captions: [[4.0, 'lift'], [4.1, 'stays']],
      run: [{ to: 4.15, dur: 1.8 }],
      acts: [{ verb: 'move', obj: 'funnel', span: [4.0, 4.14], to: { at: 'cup', add: [0, 2.6, 0] }, arc: 7, swing: 0.25 }],   // stem down inside the bin
    },
    {
      id: 'alcohol', beat: 4, targets: ['bottle'], view: 'alcohol',
      captions: [[4.15, 'pour'], [4.78, 'floats'], [4.92, 'wait'], [4.975, 'appear']],
      run: [{ to: 4.92, dur: 5.5 }, { focus: 'dna', dur: 1.6 }, { to: 4.94, dur: 1.6 }, { to: 5.0, dur: 6 }],   // the pour, then close on the tube while strands gather
      clock: { over: [4.92, 5.0], secs: 300 },   // real life: five minutes
      acts: [{ name: 'pourAlcohol', verb: 'pour', obj: 'bottle', into: 'tube', span: [4.15, 4.92], at: { at: 'tube.top', add: [0.75, 1.3, 0] }, axis: [0, 0, 1], tilt: 2.0, arc: 4, flow: 1.8 }],
    },
    {
      id: 'spool', beat: 5, why: false, targets: ['skewer'], view: 'spool',   // what you hold is the complete card's why
      captions: [[5.0, 'lower'], [5.3, 'twirl'], [5.72, 'lift']],
      run: [{ to: 5.17, dur: 1.6 }, { focus: 'spoolIn', dur: 1.4 }, { to: 5.72, dur: 5 }, { focus: 'spooled', dur: 1.4 }, { to: 6.0, dur: 2.6 }],
      acts: [
        { verb: 'move', obj: 'skewer', span: [5.0, 5.17], to: { at: 'tube.top', add: [0, 2.5, 0], rot: [0, 0, 0] }, arc: 4 },
        { verb: 'move', obj: 'skewer', span: [5.17, 5.3], to: { at: 'tube', level: 0.42, add: [0, 0.6, 0] } },   // into the boundary
        { verb: 'spin', obj: 'skewer', span: [5.3, 5.72], turns: 4 },
        { verb: 'move', obj: 'skewer', span: [5.72, 5.9], to: { at: 'tube.top', add: [-0.6, 3, 1.4], rot: [-0.45, 0, 0.25] } },
      ],
    },
  ],
  phases: [
    { key: 'berry', steps: ['berry'] },
    { key: 'mash', steps: ['mash'] },
    { key: 'buffer', steps: ['pour', 'mix'] },
    { key: 'filter', steps: ['filter'] },
    { key: 'alcohol', steps: ['funnel', 'alcohol'] },
    { key: 'spool', steps: ['spool'] },
  ],
  complete: { view: 'spooled', dur: 1.6, icon: 'ph-dna' },

  // clickable, in order; the rest are hovered for their name and what they do
  targets: [
    { key: 'berry', anchor: [0, 1.9, 0], ringShape: 'circle', group: ['calyx'] },   // one click pulls the leaves off and bags it
    { key: 'bag', anchor: [0, 2.2, 0] },
    { key: 'beaker', anchor: [0, 9.4, 0] },
    { key: 'funnel', anchor: [0, 7.4, 0], ringPlane: 'vertical' },
    { key: 'bottle', anchor: [0, 10.6, 0], ringAround: 'ice' },
    { key: 'skewer', anchor: [0, 7.5, 0] },
    { key: 'soap' }, { key: 'salt' }, { key: 'tube' }, { key: 'cup' }, { key: 'ice' }, { key: 'bowl' },
  ],
  // each level's scene is synced to the clock; its views follow the beats
  levels: [
    { key: 'cell', scene: 'cell', params: { t: 't' }, views: ['whole', 'mash', 'lyse', 'filter', 'precipitate', 'spool'], bg: '#e9f2ee' },
    { key: 'mol', scene: 'mol', params: { t: 't' }, views: ['whole', 'mash', 'lyse', 'filter', 'precipitate', 'spool'], bg: '#eceaf6' },
  ],
};
