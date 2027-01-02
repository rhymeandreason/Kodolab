/* Every word Dialysis Tubing shows, in English. Edit freely: the code only names these keys.
 * A translation is text.<lang>.js beside this file, LabText.add('<lang>', { … }) with only
 * the keys it translates (lab/page.js loads it for ?lang=<lang>).
 * Markup allowed: <b>, <i>, <em>, <sup>. {name} is filled in by the code. */
LabText.add('en', {
  title: 'Dialysis Tubing',
  icon: 'ph-drop-half',

  intro: {
    kicker: 'Interactive 3D lab',
    title: 'What fits through a <em>membrane</em>?',
    body: 'Dialysis tubing is a thin film full of holes too small to see. Fill a bag of it with sugar and starch, sink it in iodine, and work out what crossed from the colours, a test strip and a balance.',
    keys: [
      { color: '#3b82f6', text: '<b>Selectively permeable</b>: some molecules pass, others stay' },
      { color: '#f59e0b', text: '<b>Diffusion</b> carries each molecule from where there is more to where there is less' },
      { color: '#312e81', text: '<b>Iodine</b> turns blue-black where it meets starch' },
    ],
  },

  info: {
    kicker: 'About the experiment',
    title: 'How do you see what crossed?',
    body: ['You cannot see a molecule go through the tubing, so each one gets its own test. Iodine changes colour when it meets <b>starch</b>. A test strip changes colour when it meets <b>glucose</b>. A balance shows whether the bag gained <b>water</b>.'],
    steps: [
      { head: 'Two sides.', text: 'The bag starts with glucose and starch. The beaker starts with water and iodine.' },
      { head: 'One barrier.', text: 'The tubing is cellulose with pores a few nanometres wide. It sorts molecules by size alone.' },
      { head: 'Wait.', text: 'Molecules move at random. More of them cross from the crowded side, so each kind spreads toward an even concentration.' },
      { head: 'Read the evidence.', text: 'Where is it blue-black? What does the strip show? Which way did the mass go?' },
    ],
    notes: ['A cell membrane is choosier than this tubing. It also sorts by charge and by whether a molecule mixes with fat, and its proteins let chosen molecules through.'],
    tips: [
      { icon: 'ph-magnifying-glass-plus', text: 'Click the circle on the right to zoom into the membrane. It shows the same moment as the bench.' },
      { icon: 'ph-mouse-left-click', text: 'Click objects to use them · drag to orbit · scroll to zoom · right-drag to pan' },
    ],
  },

  phases: {
    bag: { title: 'Make the bag', desc: 'Fill it, tie it, weigh it' },
    bath: { title: 'Set up the beaker', desc: 'Iodine in, glucose checked' },
    soak: { title: 'Soak', desc: 'Half an hour in the iodine' },
    test: { title: 'Test both sides', desc: 'Strip and balance again' },
  },

  steps: {
    fill: {
      title: 'Fill the bag', short: 'Fill',
      action: 'pour it into the bag',
      hint: 'Click the <b>glucose and starch</b> to pour it into the tubing',
      detail: 'The tubing has soaked in water until soft, and its lower end is tied with string. Pour in 15 mL of the glucose and starch solution.',
      captions: { pourStock: 'Pour 15 mL of glucose and starch solution into a length of wet dialysis tubing, tied at the bottom' },
    },
    tie: {
      title: 'Tie it shut', short: 'Tie',
      action: 'tie the open end',
      hint: 'Click the <b>bag</b> to tie the open end',
      detail: 'Gather the open end and tie it tightly with string. Leave some slack in the bag so it has room to swell.',
      captions: { tie: { text: 'Gather the open end and tie it tightly with string', note: 'Leave room for the bag to swell' } },
    },
    weigh0: {
      title: 'Rinse and weigh', short: 'Weigh',
      action: 'rinse it and weigh it',
      hint: 'Click the <b>bag</b> to rinse, blot and weigh it',
      detail: 'Rinse the bag so no spilled sugar is left on the outside. Blot it on a paper towel, then weigh it.',
      captions: {
        rinseBag: 'Rinse off any sugar spilled on the outside, then blot the bag dry',
        readMass: 'Weigh the bag and write down its mass',
      },
    },
    iodine: {
      title: 'Add iodine', short: 'Iodine',
      action: 'drip iodine into the beaker',
      hint: 'Click the <b>iodine</b> to add it to the beaker',
      detail: 'Add 40 drops (2 mL) of Lugol’s iodine to 200 mL of water. Note the colour.',
      captions: { addIodine: 'Add 40 drops of iodine to a beaker of water, and note the colour' },
    },
    strip0: {
      title: 'Test for glucose', short: 'Strip 1',
      action: 'dip it in the beaker',
      hint: 'Click the <b>first strip</b> to test the beaker',
      detail: 'Dip a glucose strip in the beaker water and compare its pad with the chart. This is your control.',
      captions: {
        dipFirst: 'Dip a glucose strip in the beaker before the bag goes in',
        readFirst: 'The pad matches the chart’s zero: no glucose out here yet',
      },
    },
    lower: {
      title: 'Lower the bag in', short: 'Bag in',
      action: 'lower it into the beaker',
      hint: 'Predict first: what will cross, and what will turn colour? Then click the <b>bag</b>',
      detail: 'Glucose, starch, iodine and water. Decide which ones can cross and which way each will go, then put the bag in.',
      captions: { lower: 'Lower the bag into the iodine, and predict what will cross' },
    },
    wait: {
      title: 'Wait 30 minutes', short: 'Wait',
      action: 'start the timer',
      hint: 'Click the <b>timer</b> to let it soak',
      detail: 'Leave the bag for 30 minutes. Watch the colour on each side of the tubing.',
      clock: '{m} min',
      captions: { soak: 'Leave it for 30 minutes, and watch the colour on each side of the tubing' },
    },
    strip1: {
      title: 'Test again', short: 'Strip 2',
      action: 'dip it in the beaker',
      hint: 'Click the <b>second strip</b> to test the beaker again',
      detail: 'Dip a new strip in the beaker water and compare it with the chart and with the first strip.',
      captions: {
        dipLast: 'Dip a new strip in the beaker water',
        readLast: 'The pad has changed colour: glucose came out through the tubing',
      },
    },
    weigh1: {
      title: 'Weigh it again', short: 'Weigh',
      action: 'blot it and weigh it',
      hint: 'Click the <b>bag</b> to blot and weigh it',
      detail: 'Lift the bag out, blot it dry and weigh it again. Did it gain or lose mass?',
      captions: {
        lift: 'Lift the bag out and blot it dry',
        readAgain: 'Weigh it again: the bag is heavier, because water went in',
      },
    },
  },

  complete: {
    hint: '<b>Three crossed, one could not.</b> Iodine went in, glucose came out, water went in. Starch stayed in the bag.',
    caption: { text: 'Iodine and water went in, glucose came out, and starch stayed put', note: 'Click the circle to see the pores that sorted them' },
    toast: 'Zoom in to see the pores',
  },

  why: [
    {
      lab: 'Starch and glucose start out on the same side. Starch is made of glucose, thousands of units joined in one molecule, so the two differ mainly in size.',
      mol: 'The film is a tangle of cellulose chains. The gaps between them are the pores. Inside the bag, single glucose molecules drift among huge branched starch molecules.',
    },
    {
      lab: 'The beaker is pale amber, not blue-black: there is no starch in it. The strip shows no glucose either. Anything that changes later must have crossed the tubing.',
      mol: 'Nothing has crossed yet. The bag is still out of the beaker.',
    },
    {
      lab: 'The bag turned blue-black and the beaker did not. Iodine got in to the starch, but no starch got out to the iodine.',
      mol: 'Every molecule here moves at random. Glucose and iodine often hit a pore and pass. Starch hits the pores too, but it is far too wide. Inside the bag, iodine slips into the coils of the starch, and that turns them blue-black.',
    },
    {
      lab: 'The strip found glucose outside, and the bag got heavier even though it lost some. Water moved in faster than glucose moved out, toward the side with more dissolved in it. That is osmosis.',
      mol: 'The sides have not evened out yet. Given hours more, glucose would reach the same concentration in the bag and in the beaker, and molecules would keep crossing both ways.',
    },
  ],

  objects: {
    stock: { name: 'Glucose and starch solution', short: 'Glucose + starch', desc: '15% glucose and 0.5% starch in water.' },
    bag: { name: 'Dialysis bag', short: 'Bag', desc: 'Cellulose tubing with pores a few nanometres wide, tied with string.' },
    iodine: { name: 'Lugol’s iodine', short: 'Iodine', desc: 'Iodine dissolved with potassium iodide. Amber on its own, blue-black with starch.' },
    strip0: { name: 'Glucose strip 1', short: 'Strip 1', desc: 'Enzymes in the pad change its colour when they meet glucose. Starch does not set them off.' },
    strip1: { name: 'Glucose strip 2', short: 'Strip 2', desc: 'A fresh strip, for after the soak.' },
    timer: { name: 'Lab timer', short: 'Timer', desc: 'Set for 30 minutes.' },
    holder: { name: 'Small beaker', desc: 'Holds the tubing upright while you fill it.' },
    rinse: { name: 'Rinse water', desc: 'Washes off anything spilled on the outside of the bag.' },
    towel: { name: 'Paper towel', desc: 'Blot the bag here before weighing, or you weigh the drips too.' },
    bath: { name: 'Beaker of water', short: 'Beaker', desc: '200 mL of water. The iodine and the bag go in here.' },
    vial: { name: 'Glucose strips and chart', desc: 'Match a strip’s pad to the chart to read the glucose in mg/dL.' },
    balance: { name: 'Balance', desc: 'Weighs the bag before and after.' },
  },
  props: {
    stock: { label: 'Glucose', sub: '+ starch' },
    rinse: { label: 'Rinse' },
  },
  table: {
    title: 'Data', before: 'Before', after: 'After', change: 'Change',
    rows: { bag: 'Bag <small>(g)</small>', bath: 'Glucose outside <small>(mg/dL)</small>' },
  },

  levels: {
    mol: {
      name: 'Membrane', meta: '≈ 20 nm',
      labels: {
        bagSide: { text: 'Inside the bag' },
        bathSide: { text: 'Beaker' },
        membrane: { text: 'Cellulose film', sub: 'really thousands of times thicker' },
        pore: { text: 'Pore', sub: 'about 2.5 nm wide' },
        starch: { text: 'Starch', sub: 'too big for the pores' },
        complex: { text: 'Iodine inside starch', sub: 'looks blue-black' },
        glucose: { text: 'Glucose' },
        iodine: { text: 'Iodine (I₃⁻)' },
        water: { text: 'Water' },
      },
      info: {
        membrane: { title: 'Cellulose film', text: 'Long straight chains of glucose, packed into a tangled sheet. The gaps left between the chains are the pores.' },
        starch: { title: 'Starch', text: 'Each small unit is one glucose. Real starch molecules have thousands to hundreds of thousands of them, in coiled, branching chains. This is a small piece of one.' },
        complex: { title: 'Starch with iodine', text: 'The coil has a hollow core just wide enough for iodine. A row of iodine in there absorbs most visible light, so it looks blue-black.' },
        glucose: { title: 'Glucose', text: 'One sugar ring, just under 1 nm across. It fits through the pores easily. Hydrogens are left out here.' },
        iodine: { title: 'Triiodide, I₃⁻', text: 'Iodine dissolves as three atoms in a row with one negative charge.' },
        water: { title: 'Water', text: 'The smallest molecule here, and by far the most common. Only a few are drawn.' },
      },
      cues: {
        empty: 'The tubing is a film of tangled <b>cellulose</b> chains with gaps between them',
        inside: 'Inside the bag: single <b>glucose</b> molecules and huge, branching <b>starch</b>',
        waiting: 'Nothing can cross until there is water on the other side',
        meet: 'In the beaker: water and <b>iodine</b>, on the far side of the film',
        glucose: '<b>Glucose</b> bumps into the pores at random, and passes through',
        iodine: '<b>Iodine</b> comes the other way, into the bag',
        starch: '<b>Starch</b> is too big to pass. Iodine slips into its coils and turns them blue-black',
        after: 'Glucose is on both sides now. All the starch is still in the bag',
      },
    },
  },
});
