/* Every word the Plant Pigments lab shows, in English. Edit freely: the code only names these keys.
 * A translation is text.<lang>.js beside this file, LabText.add('<lang>', { … }) with only
 * the keys it translates (lab/page.js loads it for ?lang=<lang>).
 * Markup allowed: <b>, <i>, <em>, <sub>, <sup>. {name} is filled in by the code. Amounts,
 * times and colours live in the code, not here. */
LabText.add('en', {
  title: 'Plant Pigments',
  icon: 'ph-leaf',

  intro: {
    kicker: 'Interactive 3D lab',
    title: 'A green leaf is hiding <em>four</em> colours',
    body: 'Press spinach onto a strip of paper and stand it in solvent. As the solvent climbs, the green line comes apart into orange, yellow, blue-green and olive bands. Measure how far each one travels and work out why.',
    keys: [
      { color: '#1e8c63', text: '<b>Chlorophylls</b> a and b make a leaf green' },
      { color: '#f0a020', text: '<b>Carotenoids</b> add yellow and orange' },
      { color: '#6b7280', text: '<b>R<sub>f</sub></b>: how far a pigment runs, as a fraction of the solvent' },
    ],
  },

  info: {
    kicker: 'About the experiment',
    title: 'Paper chromatography',
    body: ['A leaf holds several pigments, each tuned to absorb different colours of light. Chromatography pulls them apart by how strongly each clings to paper while a solvent tries to carry it away.'],
    steps: [
      { head: 'Load the strip.', text: 'Roll a coin over a leaf along a pencil line. The crushed cells leave their pigments in the paper.' },
      { head: 'Run it.', text: 'Hang the strip in a nonpolar solvent with the line above the surface. The solvent climbs by capillary action.' },
      { head: 'Watch them part.', text: 'Pigments that dissolve well and grip the polar paper weakly travel farthest.' },
      { head: 'Measure.', text: 'R<sub>f</sub> = distance a pigment moved ÷ distance the solvent moved, both from the pencil line.' },
    ],
    equation: 'R<sub>f</sub> = <i>d</i><sub>pigment</sub> ÷ <i>d</i><sub>solvent</sub>',
    notes: ['The solvent is 9 parts petroleum ether to 1 part acetone. It is flammable and its fumes are harmful: in a real lab, run it in a fume hood with the tube corked.'],
    tips: [
      { icon: 'ph-mouse-left-click', text: 'Click objects to use them · drag to orbit · scroll to zoom · right-drag to pan · keys 1 2 3 switch levels' },
    ],
  },

  phases: {
    prepare: { title: 'Load the strip', desc: 'A pencil line, then the leaf' },
    run: { title: 'Run the solvent', desc: 'Hang it, watch it climb' },
    analyse: { title: 'Measure', desc: 'R<sub>f</sub> for each band' },
  },

  steps: {
    line: {
      title: 'Draw the line', short: 'Line',
      action: 'draw the origin line',
      hint: 'Click the <b>pencil</b>',
      detail: 'With a ruler, draw a light pencil line across the strip {cm} cm above the point.',
      why: 'Pencil is graphite, which no solvent moves. Ink would run up the paper with the pigments.',
      caption: 'Draw a pencil line across the strip, just above the point',
    },
    load: {
      title: 'Load the pigment', short: 'Pigment',
      action: 'roll a coin over the leaf',
      hint: 'Click the <b>coin</b>',
      detail: 'Lay the leaf over the line and roll the coin’s edge along it, {n} times, moving to fresh leaf each time.',
      why: 'The coin crushes the cells and presses their chloroplasts into the paper. A thin, dark line gives sharp bands.',
      captions: { roll: 'Lay a leaf over the line and roll a coin along it, moving to fresh leaf each pass', dark: 'The line darkens with each pass: pigment from the crushed cells' },
    },
    solvent: {
      title: 'Add the solvent', short: 'Solvent',
      action: 'pour solvent into the tube',
      hint: 'Click the <b>solvent</b> bottle',
      detail: 'Pour about {cm} cm of solvent into the tube and cork it so the air inside fills with vapour.',
      why: 'Petroleum ether is nonpolar, with a little acetone. Corking keeps the solvent from evaporating off the strip as it climbs.',
      caption: 'Pour a little solvent into the tube and cork it',
    },
    hang: {
      title: 'Hang the strip', short: 'Hang',
      action: 'hang the strip in the tube',
      hint: 'Click the <b>strip</b>',
      detail: 'Clip the strip under the cork and lower it in. The point dips into the solvent; the pigment line stays above it.',
      why: 'If the line sat in the solvent, the pigments would wash off into the tube instead of climbing.',
      caption: 'Hang the strip from the cork: the point in the solvent, the line above it',
    },
    develop: {
      title: 'Watch it climb', short: 'Run',
      hint: 'Watch the solvent climb',
      detail: 'The solvent soaks up the paper. Stop when the front is {top} cm from the top, about {min} minutes.',
      why: 'Each pigment travels at its own fraction of the solvent’s speed, so the green line comes apart.',
      clock: '{m}:{s}',
      captions: {
        wick: 'The solvent soaks up the paper by capillary action',
        reach: 'The solvent reaches the line and starts carrying the pigments',
        part: 'The green line comes apart: each pigment climbs at its own speed',
        near: 'Orange runs nearly with the solvent; olive lags far behind',
      },
    },
    mark: {
      title: 'Mark the front', short: 'Mark',
      action: 'take the strip out and mark the front',
      hint: 'Click the <b>tube</b>',
      detail: 'Pull the strip out and pencil a line where the solvent stopped, quickly, before it evaporates. Let it dry.',
      why: 'The solvent dries in seconds and the front vanishes. Without it, there is nothing to measure R<sub>f</sub> against.',
      caption: 'Pull the strip out and mark the solvent front before it dries',
    },
    measure: {
      title: 'Measure the bands', short: 'Measure',
      hint: 'Click the middle of each <b>band</b> in the panel',
      detail: 'Measure from the pencil line to the middle of each band. Divide by the solvent’s distance for R<sub>f</sub>.',
      caption: 'Measure each band from the pencil line, and divide by the solvent’s distance',
    },
    ask: {
      title: 'Why does b lag?', short: 'Why',
      detail: 'Chlorophyll b differs from chlorophyll a in one place: a CHO group where a has CH<sub>3</sub>.',
      caption: 'Chlorophyll b differs from a in one group, and it runs behind',
    },
  },

  complete: {
    hint: 'Four pigments, four distances',
    why: 'R<sub>f</sub> is the fraction of the time a pigment spends moving with the solvent. β-carotene, with no oxygen, barely touches the polar paper. Chlorophyll b’s extra oxygen grips it hardest.',
    caption: 'Each pigment’s R<sub>f</sub> is its share of time spent moving with the solvent',
    toast: 'Chromatogram done',
  },

  panel: {
    title: 'Chromatogram',
    miss: 'Not on a band. Click its darkest part',
    again: 'Already measured',
    front: 'Solvent front',
    mm: '{d} mm',
    rfFormula: '{d} ÷ {f} = <b>{rf}</b>',
    done: 'All four measured',
    names: { carotene: 'β-carotene', xanthophyll: 'Xanthophyll', chlA: 'Chlorophyll a', chlB: 'Chlorophyll b' },
    ask: 'So why does chlorophyll b run behind a?',
    answers: {
      polar: { text: 'Its extra O grips the polar paper, so it spends more time held', right: true },
      heavy: { text: 'It is heavier, so it climbs more slowly' },
      soluble: { text: 'It dissolves better in the solvent' },
    },
    right: 'Right. Polar groups H-bond with the cellulose. R<sub>f</sub> {b} against {a}: b spends less of its time moving.',
    wrong: {
      heavy: 'Swapping CH<sub>3</sub> for CHO adds almost no mass. What changes is how polar the molecule is.',
      soluble: 'Then it would run higher, like β-carotene. It runs lower, so it spends more time on the paper.',
    },
  },

  /* the zoom levels: paper.js and molecule.js read these */
  levels: {
    paper: {
      name: 'Paper', meta: '≈ 1 mm',
      labels: {
        fibre: { text: 'Cellulose fibre', sub: '{w} µm wide' },
        pore: { text: 'Pore', sub: 'air between the fibres' },
        graphite: { text: 'Graphite', sub: 'pencil flakes, up to {d} µm' },
        line: { text: 'Pigment line', sub: '{n} pigments, mixed' },
        debris: { text: 'Leaf debris', sub: 'chloroplasts, cell walls' },
        front: { text: 'Solvent front', sub: '{cm} cm up the strip' },
        stream: { sub: 'moving {p}% of the time' },
        residue: { text: 'Residue', sub: 'stays on the line' },
        bands: { text: 'The bands', sub: 'now {lo} to {hi} cm higher' },
      },
      names: { carotene: 'β-carotene', xanthophyll: 'Xanthophyll', chlA: 'Chlorophyll a', chlB: 'Chlorophyll b' },
      info: {
        fibre: { title: 'Cellulose fibre', text: 'A flattened, twisted cotton fibre: bundles of cellulose chains. Its surface is covered in OH groups, so it is polar.' },
        graphite: { title: 'Graphite', text: 'Pencil lead is carbon and clay. Nothing in the solvent dissolves it, so the line stays put. Ink would run with the pigments.' },
        mixed: { title: 'Leaf pigment', text: 'Four pigments pressed in together, so the line looks green. Each dot stands for billions of molecules; one molecule is far too small to see at this scale.' },
        pigment: { text: 'Each dot stands for billions of molecules. They spend {p}% of the time dissolved and moving, the rest held on the fibres, so they get {p}% as far as the solvent. {o}' },
        oxygens: ['No O atoms to grip the polar cellulose.', 'One O atom to grip the cellulose.', '{n} O atoms to grip the cellulose.'],
        debris: { title: 'Leaf debris', text: 'Chloroplast fragments and broken cell walls, crushed in by the coin. Too big and insoluble to move. The solvent leaches their pigment out and leaves them pale.' },
        solvent: { title: 'Solvent', text: 'Petroleum ether with a little acetone: nonpolar. The narrow pores between fibres pull it up by capillarity.' },
      },
      /* Watch's captions at this level */
      cues: {
        paper: 'Chromatography paper: a felt of <b>cellulose fibres</b> with pores between',
        pencil: 'The pencil leaves <b>graphite</b> flakes on the fibre tops',
        leaf: 'The leaf lies over the pencil line',
        press: 'The coin crushes the leaf into the fibres: <b>pigment</b> soaks in, <b>debris</b> sticks',
        loaded: 'One green <b>line</b>: four pigments, still mixed',
        solvent: 'The solvent goes into the tube. Nothing reaches the paper yet',
        hang: 'The point dips in. Solvent starts climbing from far below',
        climb: 'The solvent is climbing toward the line',
        front: 'The <b>front</b> creeps up through the pores, ragged where pore sizes vary',
        pickup: 'The solvent dissolves the pigment. Each dot is held, then carried, then held',
        part: 'The less a pigment grips the fibres, the more of the time it moves, and the farther it gets',
        gone: 'The <b>bands</b> are centimetres up the strip now. Only the residue stays',
        mark: 'The strip is out. The solvent evaporates from the pores',
        dried: 'Dry paper again. The bands stay where the solvent left them',
        measure: 'This is the origin. The bands to measure are far above it',
        ask: 'Every pigment met the same fibres. What made some hold on longer?',
        done: 'Each pigment got as far as the fraction of the time it spent moving',
      },
    },
    mol: {
    name: 'Molecules', meta: '≈ 5 nm',
    labels: {
      carotene: { text: 'β-carotene' },
      xanthophyll: { text: 'Xanthophyll' },
      chlA: { text: 'Chlorophyll a' },
      chlB: { text: 'Chlorophyll b' },
      sub: '{o} O · Rf {rf} · {state}',
      held: 'held',
      moving: 'moving',
      formyl: { text: 'Formyl, CHO', sub: 'chlorophyll a has CH₃ here' },
      hbond: { text: 'H-bond', sub: 'paper O–H to pigment O' },
      cellulose: { text: 'Cellulose', sub: 'paper: OH groups everywhere' },
      oh: { text: 'OH group', sub: 'polar: O pulls on the H\u2019s electrons' },
      solvent: { text: 'Solvent →', sub: 'nonpolar, flowing up the strip' },
    },
    info: {
      carotene: { title: 'β-carotene', text: 'Orange. A pure hydrocarbon: {c} carbons and no O, so nothing on it can H-bond to the paper. It dissolves in the nonpolar solvent and is held only {held}% of the time. Rf {rf}, nearest the front.' },
      xanthophyll: { title: 'Xanthophyll (lutein)', text: 'Yellow. The same {c}-carbon chain as β-carotene with an OH at each end: {o} O that grip the paper some of the time. Held {held}% of the time, Rf {rf}. It runs above chlorophyll a, which has more O, so counting O atoms alone does not rank molecules that differ in many ways.' },
      chlA: { title: 'Chlorophyll a', text: 'Blue-green, the main pigment of photosynthesis. A flat ring around Mg with a long hydrocarbon tail. Its {o} O sit in ester and keto groups. Held {held}% of the time, Rf {rf}.' },
      chlB: { title: 'Chlorophyll b', text: 'Yellow-green. Chlorophyll a with one CH₃ swapped for a CHO (formyl): {o} O instead of {oa}, one more grip on the paper. Held {held}% of the time, so it runs below chlorophyll a. Rf {rf}.' },
      hbond: { title: 'Hydrogen bond', text: 'An O–H on the cellulose points at an O on the pigment. Weak, so it breaks and re-forms constantly. More grip means more of the time held.' },
      cellulose: { title: 'Cellulose', text: 'Paper fibres: glucose chains linked β-1,4, one glucose every {rise} Å. Every glucose carries OH groups, so the surface is polar and H-bonds to anything with O. Built from real cellulose geometry.' },
      solvent: { title: 'Solvent', text: 'Petroleum ether (hexane-like alkanes) with a little acetone. Nonpolar: it dissolves the pigments’ hydrocarbon parts but cannot H-bond to the paper. Drawn sparse; a real liquid is packed far denser.' },
    },
    cues: {
      line: '<b>Paper is cellulose</b>: glucose chains with OH groups on every ring. The surface is polar.',
      loadWait: 'Bare cellulose. The pigments are still in the leaf.',
      load: 'Pigments pressed onto the fibres. Their O atoms <b>H-bond</b> to the paper’s OH groups.',
      solvent: 'Nothing changes here yet: the solvent is still in the tube.',
      hang: 'The solvent is climbing from the point. It has not reached the pigments yet.',
      arrive: '<b>Solvent arrives.</b> Nonpolar, it dissolves the pigments and carries them along.',
      carotene: '<b>β-carotene</b> has no O, so nothing grips the paper. It rides the solvent almost all the time.',
      chl: '<b>Chlorophyll b</b> has one more O than a, the formyl. Held longer, it runs below a.',
      loop: 'Each molecule lets go and grabs on, over and over. <b>Rf</b> is the share of time it spends moving.',
      drying: 'The solvent evaporates. With nothing to carry them, the pigments stop where they are.',
      dried: 'Dry: every pigment held where it stopped. On the strip they are now centimetres apart.',
      measure: 'Rf is the fraction of the time a molecule moved: β-carotene {a}, chlorophyll b {b}.',
      ask: 'Chlorophyll a and b differ by one group: CH₃ in a, CHO in b. Watch which one is held longer.',
      done: 'More grip on the polar paper, more time held, a shorter run.',
    },
    },
  },

  objects: {
    pencil: { name: 'Pencil', short: 'Pencil', desc: 'Graphite: the solvent cannot move it' },
    ruler: { name: 'Ruler', short: 'Ruler', desc: 'Clear plastic, in mm' },
    strip: { name: 'Chromatography paper', short: 'Strip', desc: 'Pure cellulose, cut to a point' },
    leaf: { name: 'Spinach leaf', short: 'Leaf', desc: 'Fresh, dark green' },
    coin: { name: 'Coin', short: 'Coin', desc: 'Its edge crushes the leaf onto the paper' },
    bottle: { name: 'Chromatography solvent', short: 'Solvent', desc: '9:1 petroleum ether : acetone' },
    tube: { name: 'Chromatography tube', short: 'Tube', desc: '25 × 200 mm, with a cork and clip' },
    timer: { name: 'Timer', short: 'Timer', desc: '' },
  },

  props: {
    bottle: { title: 'CHROM SOLVENT', line: 'PET ETHER : ACETONE 9:1', note: 'flammable · fume hood' },
  },
});
