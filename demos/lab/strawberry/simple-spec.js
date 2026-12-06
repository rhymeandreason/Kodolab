/* Strawberry DNA with no clock numbers: what a model writes from the spec vocabulary (lab/spec.js's
 * header) and the words in text.js. Props and their places are lab-spec.js's; every act takes its
 * verb's or clip's own seconds, Watch plays the steps in order, a step with no view frames what
 * its acts touch, captions follow the acts, and the minute of mixing and the five minutes the DNA
 * needs are lapses the lysis and precipitate rules size. lab-spec.js is the hand-tuned reference
 * to hold it against (simple.html beside strawberry-lab.html). Amounts are mL, as there. */
const PI = Math.PI;

export default {
  start: 'overview',
  views: { overview: { t: [-2, 3, 0], p: [0, 44, 66] } },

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
    { id: 'beaker', prop: 'beaker', opts: [{ r: 3.2, h: 8.6, capacity: 250 }, '@props.beaker'], at: [-26, 0, 7], contents: { 'extraction-buffer': 172 } },
    { id: 'soap', prop: 'squeeze', at: [-31.5, 0, -1], ry: 0.4, scale: 0.62 },
    { id: 'salt', prop: 'jar', opts: { ingredient: 'salt' }, at: [-31, 0, 15], ry: 0.3, scale: 0.62 },
    { id: 'rack', prop: 'rack', at: [11, 0, 1] },
    { id: 'tube', prop: 'tube', at: [11, 1, 1] },
    { id: 'tube2', prop: 'tube', at: [7.4, 1, 1] },
    { id: 'funnel', prop: 'funnel', at: { at: 'rack', add: [0, 12, 0] } },
    { id: 'cup', prop: 'wastebin', opts: { label: '@props.waste', symbol: null }, at: [-4, 0, -13], ry: 0.2 },
    { id: 'ice', prop: 'icebath', at: [21, 0, -5] },
    { id: 'bottle', prop: 'reagentbottle', at: { at: 'ice', add: [0, 0.3, 0] }, contents: { isopropanol: 47.5 } },
    { id: 'skewer', prop: 'skewer', at: [25, 0.17, 12.5], rot: [0, -0.08, PI / 2] },
    { id: 'dna', prop: 'dna', at: { at: 'tube', level: 0.42, add: [0, 0.6, 0] }, of: 'tube' },
  ],

  steps: [
    {
      id: 'berry', captions: { pluck: 'leaves', bagIt: 'bag', seal: 'seal' },
      acts: [
        { name: 'pluck', verb: 'move', obj: 'calyx', to: { at: 'plate', add: [-6.3, 0, 2.4], rest: 0.05 } },
        { name: 'bagIt', verb: 'move', obj: 'berry', to: 'bag.floor' },
        { name: 'seal', verb: 'play', obj: 'bag', clip: 'seal' },
      ],
    },
    {
      id: 'mash', captions: { mash: { squish: 'squish' } },
      acts: [{ name: 'mash', verb: 'play', obj: 'bag', clip: 'squish', times: 3 }],
    },
    {
      id: 'pour', captions: { pourBuffer: { tip: 'pour', untip: 'soap' } },
      acts: [{ name: 'pourBuffer', verb: 'pour', obj: 'beaker', into: 'bag', mL: 162 }],
    },
    {
      id: 'mix', caption: 'mix',
      acts: [{ name: 'mixing', verb: 'play', obj: 'bag', clip: 'squish', n: 3 }, { verb: 'lapse', obj: 'bag', with: 'mixing' }],
    },
    {
      id: 'filter', captions: { pourBag: 'pour', drip: 'drip' },
      acts: [
        { name: 'pourBag', verb: 'pour', obj: 'bag', into: 'funnel', mL: 'all' },
        { name: 'drip', verb: 'transfer', from: 'funnel', into: 'tube', mL: 20.5 },
      ],
    },
    {
      id: 'funnel', why: 3, captions: { lift: 'lift' },
      acts: [{ name: 'lift', verb: 'move', obj: 'funnel', to: { at: 'cup', add: [0, 2.6, 0] } }],
    },
    {
      id: 'alcohol', captions: { pourAlcohol: { tip: 'pour', return: 'floats' }, wait: 'wait' },
      acts: [
        { name: 'pourAlcohol', verb: 'pour', obj: 'bottle', into: 'tube', mL: 17 },
        { name: 'wait', verb: 'lapse', obj: 'tube' },
      ],
    },
    {
      id: 'spool', why: false, captions: { lower: 'lower', twirl: 'twirl', lift: 'lift' },
      acts: [
        { name: 'lower', verb: 'move', obj: 'skewer', to: { at: 'tube.top', add: [0, 2.5, 0], rot: [0, 0, 0] } },
        { verb: 'move', obj: 'skewer', to: 'dna' },
        { verb: 'attach', obj: 'dna', to: 'skewer.tip' },
        { name: 'twirl', verb: 'spin', obj: 'skewer', turns: 4 },
        { name: 'lift', verb: 'move', obj: 'skewer', to: { at: 'tube.top', add: [-0.6, 3, 1.4], rot: [-0.45, 0, 0.25] } },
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
  complete: { icon: 'ph-dna' },

  // the cell and molecule scenes draw one unit of t per phase
  levels: [
    { key: 'cell', scene: 'cell', params: { t: 'phase()' }, views: ['whole', 'mash', 'lyse', 'filter', 'precipitate', 'spool'], bg: '#e9f2ee' },
    { key: 'mol', scene: 'mol', params: { t: 'phase()' }, views: ['whole', 'mash', 'lyse', 'filter', 'precipitate', 'spool'], bg: '#eceaf6' },
  ],
};
