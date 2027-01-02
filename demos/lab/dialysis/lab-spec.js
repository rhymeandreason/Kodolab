/* Dialysis Tubing as data, run by lab/spec.js (its header is the vocabulary). The bag's colour, its
 * mass and the strips' readings all come from rules.js's dialysis: nothing here says what crosses.
 * The bag starts standing open in a small beaker, one end already tied, and lies down once tied.
 *
 * Amounts are mL. The stock is half 1.66 M glucose, half 1% starch: 15% glucose, 0.5% starch. */
const UP = Math.PI / 2, LIES = [0, 0, 0];

export default {
  start: 'overview',
  controls: { minDistance: 8, maxDistance: 120 },
  views: {
    overview: { t: [0, 2, 0], p: [0, 36, 52] },
    fill: { t: [-24, 5, 2], p: [-22, 23, 34] },
    // each holds its step's whole action, so Hands-on never slides back to reach the first click
    rinse: { t: [-13, 2, -2], p: [-13, 31, 42] },   // tubing beaker to balance
    weigh: { t: [1.5, 3, -3.5], p: [1.5, 30, 37] },   // balance to iodine beaker
    test: { t: [15.5, 4.4, 1.5], p: [14.5, 31, 39] },
    soak: { t: [13, 3, 1], p: [12, 16, 27] },   // on the beaker while the bag soaks
  },

  // cm, bench top at y = 0
  props: [
    { id: 'bench', prop: 'bench' },
    { id: 'stock', prop: 'beaker50', opts: '@props.stock', at: [-30.8, 0, 3], contents: { 'glucose-1.66M': 12.5, 'starch-solution': 12.5 } },
    { id: 'holder', prop: 'beaker50', opts: { label: '' }, at: [-22.8, 0, 3] },
    { id: 'bag', prop: 'dialysisbag', opts: { tied: 0 }, in: 'holder', at: [1.37, 3.15, 0], rot: [0, 0, UP] },   // its axis over the holder's middle
    { id: 'rinse', prop: 'beaker', opts: [{ capacity: 150 }, '@props.rinse'], at: [-16, 0, -9], contents: { water: 150 } },
    { id: 'towel', prop: 'towel', at: [-5, 0, 8] },
    // 7 cm across and seen against a pale bench, so light crosses it twice: depth 14. No label, or it hides the bag
    { id: 'bath', prop: 'beaker', opts: { label: '', depth: 14 }, at: [8, 0, 2.5], contents: { water: 200 } },
    { id: 'iodine', prop: 'lugol', at: [15.5, 0, -6], contents: { lugol: 50 } },
    { id: 'vial', prop: 'glucosestrips', at: [25, 0, -1.5] },
    { id: 'strip0', prop: 'glucosestrip', at: [20.5, 0, 7.4] },
    { id: 'strip1', prop: 'glucosestrip', at: [20.5, 0, 10.4] },
    { id: 'balance', prop: 'balance', at: [-3.4, 0, -13.5] },
    { id: 'timer', prop: 'timer', at: [16, 0, 4.5], ry: -0.1 },
  ],

  steps: [
    { id: 'fill', view: 'fill', acts: [{ name: 'pourStock', verb: 'pour', obj: 'stock', into: 'bag', mL: 15 }] },
    { id: 'tie', view: 'fill', acts: [{ name: 'tie', verb: 'play', obj: 'bag', clip: 'tie' }] },
    {
      id: 'weigh0', view: 'rinse', targets: ['bag'],
      acts: [
        // upright, so it must rise its own length past the rim on the way in and out
        { name: 'rinseBag', verb: 'move', obj: 'bag', to: { at: 'rinse.floor', add: [0.8, 3, 0], rot: [0, 0, UP] }, clear: 9, dur: 2.2 },
        { name: 'blot', verb: 'move', obj: 'bag', to: { at: 'towel.top', rot: LIES }, clear: 9, dur: 2 },
        { name: 'toPan', verb: 'move', obj: 'bag', to: { at: 'balance.pan', rot: LIES }, arc: 6 },
        { name: 'readMass', verb: 'read', obj: 'balance' },
        { verb: 'record', obj: 'bag', column: 'before' },
      ],
    },
    { id: 'iodine', view: 'test', acts: [{ name: 'addIodine', verb: 'drops', obj: 'iodine', into: 'bath', n: 40 }] },
    {
      id: 'strip0', view: 'test', targets: ['strip0'],
      acts: [
        { name: 'dipFirst', verb: 'dip', obj: 'strip0', at: 'bath', tipDown: true },
        { name: 'readFirst', verb: 'read', obj: 'strip0' },
        { verb: 'record', obj: 'bath', column: 'before' },
      ],
    },
    { id: 'lower', view: 'weigh', acts: [{ name: 'lower', verb: 'move', obj: 'bag', to: { at: 'bath.floor', rot: LIES }, clear: 6.3, dur: 2.2 }] },
    { id: 'wait', targets: ['timer'], view: 'soak', acts: [{ name: 'soak', verb: 'lapse', obj: 'bath', secs: 1800, len: 14 }] },
    {
      id: 'strip1', view: 'test', targets: ['strip1'],
      acts: [
        { name: 'dipLast', verb: 'dip', obj: 'strip1', at: 'bath', tipDown: true },
        { name: 'readLast', verb: 'read', obj: 'strip1' },
        { verb: 'record', obj: 'bath', column: 'after' },
      ],
    },
    {
      id: 'weigh1', view: 'weigh', targets: ['bag'],
      acts: [
        { name: 'lift', verb: 'move', obj: 'bag', to: { at: 'towel.top', rot: LIES }, clear: 11.5, dur: 2.2 },
        { name: 'backToPan', verb: 'move', obj: 'bag', to: { at: 'balance.pan', rot: LIES }, arc: 6 },
        { name: 'readAgain', verb: 'read', obj: 'balance' },
        { verb: 'record', obj: 'bag', column: 'after' },
      ],
    },
  ],
  phases: [
    { key: 'bag', steps: ['fill', 'tie', 'weigh0'] },
    { key: 'bath', steps: ['iodine', 'strip0'] },
    { key: 'soak', steps: ['lower', 'wait'] },
    { key: 'test', steps: ['strip1', 'weigh1'] },
  ],
  table: {
    rows: ['bag', 'bath'], rowsAre: 'mixed',
    columns: [{ id: 'before' }, { id: 'after' }, { id: 'change', from: ['before', 'after'], calc: 'difference' }],
  },
  complete: { view: 'overview', dur: 1.6, icon: 'ph-drop-half' },

  targets: [
    { key: 'stock' }, { key: 'bag' }, { key: 'iodine' }, { key: 'strip0' }, { key: 'strip1' }, { key: 'timer' },
    { key: 'holder' }, { key: 'rinse' }, { key: 'towel' }, { key: 'bath' }, { key: 'vial' }, { key: 'balance' },
  ],
  /* The membrane level is fed by what each side holds, so a crossing there is one the rule made. */
  levels: [{
    key: 'mol', scene: 'mol', bg: '#e6eef6', views: ['inside', 'inside', 'pores', 'pores'],
    params: {
      filled: 'u(pourStock)', wet: 'u(lower)', soak: 'u(soak)',
      glucoseIn: "amount('bag', 'glucose', 'mg')", glucoseOut: "amount('bath', 'glucose', 'mg')",
      // free, and held by starch: the iodine rule turns one into the other, mL for mL
      iodineIn: "amount('bag', 'lugol', 'mL') + amount('bag', 'starch-iodine', 'mL')", iodineOut: "amount('bath', 'lugol', 'mL')",
    },
  }],
};
