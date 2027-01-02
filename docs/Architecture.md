A lab is **data** (a list of props, a list of acts, the levels, a small state) that runs on four nouns. Each hand-built lab is an eval case: converting it to that data, plus a few custom props, is the test that the library works.

## 1. Four nouns

| Noun | What it is | Where |
| --- | --- | --- |
| **Prop** | One object: a beaker, a bilayer patch, PSII, an ATP. `make(opts) → { group, anchors, set*() }`, tagged with its scale. No camera and no loop of its own. | `lab/props/` (cm); molecule-scale copies still sit in the levels |
| **Scene** | Its own space, scale and physics, holding props. It's what gets mounted, and a zoom level *is* a scene. | `lab/scene-level.js`; the generated-app "components" |
| **Verb** | An action on props that lays down a stretch of the clock you can scrub through. | `lab/verbs.js`, `reaction/` |
| **Template** | The UI around a scene: steps, lab, sandbox. | `SHELLS` in `kit/app.js` (`steps`, `sandbox`) |

**Scene, not component.** "Component" means a React/UI widget to the model writing Builder apps and to teachers. "Scene" says what the thing owns: a scale and a camera. In code, the handle's three.js object is `root`, so "scene" never means `THREE.Scene`. `Components.md` still says component; rename it before it grows, while it is the only prompt to rewrite.

## 2. One scene contract, two hosts

The contract is `lab/scene-level.js`'s header: `create(THREE, root, camera, opts)` → `set` · `step` · `state` · `on` · `anchors` · `library` · `pick` · `views`.

* `create` gets an Object3D, not a canvas. The host supplies the renderer.
* **What is drawn is a function of params and the scene's own clock.** `step(dt)` only advances idle motion; nothing a lesson claims may depend on how long it has run. Watch, scrubbing and bakes all need this.

Hosts: `levelFromScene` (zoom) and `CardStage.mountScene` (card). Reference scene: fly's White pump (`fly/molecule.js`, bound by `fly/levels.js`, mounted bare in `fly/granule-card.html`). **Open**: `mountScene` ignores `pick`, so a card host takes no clicks.

**Lab state reaches a level as bound params.** A lab holds a few named quantities (`lit`, `boiled`, `[H₂O₂]`), verbs change them, and each level's `set(params)` is bound to them. That binding is the whole lab-to-level hookup, short enough for a model to write. Strawberry's levels still take `t` alone (`spec.js` gap 8).

## 3. A level owns its clock

**The lab hands a level state; the level owns its time.** Syncing is passing `t` as a param.

| Mode | Clock | Lab gives it | Fits |
| --- | --- | --- | --- |
| **Synced** | the procedure's `t` | `t` | strawberry, gel: the molecules show what the bench just did |
| **Live, driven by state** | wall time, continuous | state (`lit`, `boiled`, genotype) | dpip, fly: photons only while lit, pump strokes only while the granule fills. A steady state, nothing to scrub |
| **Explainer** | its own timeline | state at entry, then held | a concept apart from the procedure: how catalase splits H₂O₂ |

**An explainer is a step-through lesson on a scene**: beats with their own play, scrub and replay. The lab template hosts `steps`-template lessons inside its levels rather than a second timeline system, so a generated step-through app can become a lab level and a level can stand alone. Bench steps use bench verbs, explainer beats `reaction/` verbs; both lay down scrubbable clock, and explainers bake.

* **One playhead shows: the main view's.** Entering an explainer pauses the procedure and swaps in its timeline; leaving restores it. In Watch, Play runs the explainer through, then returns.
* **Steps offer explainers.** A step can offer "why?", and the level's circle carries the prompt. A level may hold several.
* **An explainer agrees with the bench or says it is generic.** It reads lab state at entry (which cuvette, boiled or not) and holds it, or declares itself idealized.
* **Modes mix.** dpip's PSII runs live while the lamp is on, then walks one electron from water to DPIP on request.

## 4. Verbs

Every bench lab acts through `lab/verbs.js`: `pour`, `pipette`, `drops`, `move`, `discard`, `lid`, `stir`, `dip`, `lapse`, `chain`, `makeVerb`, plus the spec's `transfer`, `attach`, `release`, `play`, `bore`, `cut`, `spin`, the hand verbs `mix`, `fit`, `label`, the device verb `run`, and the measuring verbs `align`, `scoop`, `read`, `record`, `weigh`. [`LabSpec.md`](../demos/docs/LabSpec.md) lists the ones a spec can use. Three motions stay on their own code on purpose: catalase's keyframed forceps, ecoli's Bézier lamp move, calf's `watch` steps.

**A spec verb has two halves, in `lab/acts/`.** `<family>.js` is the bench's: how `spec.js` calls the motion, what the act does to the bench, its default caption. `<family>.check.js` runs without three.js: what the model is told, what an act is checked for, what it moves. A limit both hold an act to is written once, in the `.check.js` or `lab/limits.js`. `acts/index.js` and `acts/checks.js` are the contracts, and `spec.js` names a verb only for a few clicks and readings. Adding one: [`AddingALab.md`](../demos/docs/AddingALab.md) §4.

How a verb works:

* **A pose function of progress.** `pose(u)`, u ∈ [0, 1] split into approach, act and return windows. `await run(verb)` only tweens u. One verb serves hands-on, Watch scrubbing and bakes.
* **Amounts in real units; tilt derived.** `pour(bottle, beaker, { mL: 20 })` computes tilt from the bottle's liquid level.
* **Capabilities are anchors plus a liquid interface.** Pour needs `anchors.spout` (a rim lip), `anchors.neck` or `anchors.nozzle` (a squeezed delivery tube: turned to face the target, tipped a little, squeezed, never opened) and a liquid with `levelAt`/`setVolume`; dropper and pipette need `anchors.tip`; a receiver needs `anchors.top`, `anchors.floor` and a liquid. `can()` checks before running, so the library, not prompt wording, stops a pour from scissors.
* **Props name what verbs read one way.** `AddingAProp.md`'s "Names verbs read"; `tools/check-props.js` fails a wrong name or type.
* **Callbacks are setters of progress.** `onPose(u, stage, seconds)` carries channels the verb doesn't own (a tube cap, captions), so a scrub moves them too. Named stages (`tip`, `draw`, `load`, `eject`) drive captions.
* **Fitting and composing.** `durs` and `v.along(x, marks)` fit a verb to a posed lab's window. `chain(...makers)` plays verbs back to back from the pose the last ended in. In a spec, a tool repeating its verb (pour, scoop, stir, bore, cut) chains on its own, across the steps of one phase too: it skips the trip home and waits where it stopped. A `with: true` segment runs beside the one before and adds no clock; one that outlasts the verb keeps posing after `run()` resolves.
* **Two pipettes.** A micropipette (plunger, tip, set volume) is `pipette`. Anything squeezed (`bulb`: dropper, transfer pipette, nozzle bottle) is `drops`.

**Open**: a tool that leaves a used copy in the bin and returns home (ecoli's `binned` in `ecoli/main.js` is the one instance); `pour` stages that overlap (dpip's approach runs into its tip); a hand verb reads its containers where the acts before it leave them, once (gap 9).

## 5. Props cross scales

Shared molecule-scale props: the bilayer patch (`lab/props/bilayer.js`: fly, mendel, dpip; strawberry keeps its own, which breaks into micelles) and the 5XNL loader and pigment classifier (`proteins/photosystems/read-bake.js`: mendel, dpip, pigments). `membrane/parts.js` machines and `mol-*.js` renders are props too and should be offered as props.

## 6. The lab template

Add `lab` to `SHELLS` as a wrapper around `lesson-shell.js`, following `Generator.md` §3. Don't port `lab/lesson.js` (`createLesson`) in beside the shell. Hands-on and Watch, the procedure list, the instruction card and the zoom circles become the wrapper's job, with the bench as one phase and phase presets (Procedure, Technique, Investigation, Hypothesis; AdvancedLabs) that give the generator four names to pick from. This needs the most care of anything here: two lesson UIs drifting apart is the failure to avoid.

## 7. One module system, then bakes

Labs are ES modules; components are classic globals loaded by `document.write`. The planned bake bundler wants modules, so components move to modules and a Builder app gets one import (`kit/index.js`). A Builder app stays a single editable HTML file of data plus a small module script. House lessons bake from the same source.

## 8. Props v2: the lab as data

**The generator writes no timing.** Builder labs are written by a fast model (Gemini, one turn under 60 s, no harness), so a generated spec holds props, ordered acts with real amounts, and a caption per step. Positions and views can be rough: the student adjusts them. Every timing is tuned once, in the library.

**Behaviours compose a prop.** `make()` builds the look and attaches what it can do; it never hand-writes the contract.

```js
return prop(group, [
  container({ capacity, profile: inner }),    // contents, volume, top/floor, setVolume
  pourable({ neck }),                         // anchors.neck, capability 'pours'
  openable({ part: capMesh, style: 'unscrew' }),  // state open, clips open/close
]);
```

A behaviour brings state, reactions, clips, anchors, capabilities and its description, so a prop cannot misname them. Not every prop is on v2 yet; the rest move as Tier 1's labs use them.

**Props carry state** (`volume`, `contents`, `open`, `sealed`, `squash`, `lit`). **The runner recomputes prop state on every pose by replaying the acts up to t**: a prop never accumulates state frame by frame, or scrubbing, Watch and bakes break.

**Three kinds of motion.**

| Kind | Owned by | Triggered by | Example |
| --- | --- | --- | --- |
| Clip | the prop: named, own duration and stages, posed from u | a step or verb (`play`) | bag `squish`, bottle `open` |
| Reaction | the prop: its look follows its state | nothing | bag puffs from volume; colour from contents |
| Verb | the library: between props | a step | pour, transfer, move, attach |

**Substances, not effects.** A registry (`lab/substances.js`) of what can be in a container: phase, colour, density, what a filter holds back. Contents decide the look: miscible liquids blend, immiscible ones stack by density, solids render as particles. A prop can become contents (the berry mashed into `{ pulp, juice }`). A prepped mix is a **recipe** (`{ id, name, recipe: [{ of, mL | g }] }`): what it has, density, colour and salt molarity are derived from its ingredients, salt dissolving as on the bench, solubility checked, and pH from its acids and bases. Strawberry's extraction buffer is a preset recipe (water, dish soap, salt).

**Rules are data.** `RULES` in `lab/rules.js` runs on a generic reactor; `spec.js` names no rule. Each carries `needs` and `makes` in words for the reference. Every rule, with what it needs and makes, is in [`LabSpec.md`](../demos/docs/LabSpec.md) "Reaction rules". By kind: the DNA extraction (mash, lysis, precipitate, lather); enzymes (catalase, in liquid or from a piece of tissue, amylase, lactase, rennet, protease, dpip, ferment); proteins and starch changed by heat, acid or alcohol (cook, denature, curdle, gelatinise, and jell, which cold sets and a protease stops); water and solutes moving (osmosis, plasmolyse, diffuse, dialysis, below); cells at work (photosynthesise, respire); separating (sediment, resuspend, wick); an egg's shell and swell (below); thaw (ice tears a berry's cells); emulsify; hydrolyse (acid splits sucrose); scald (heat breaks a tissue's membranes for good, so osmosis stops moving water through it), osmosis, dpip, dissolve (scooped salt or sucrose becomes `nacl-<M>M` or `sucrose-<M>M` by molar mass and solution density; in juice or a yeast suspension it rides as a solute), fizz (acid on baking soda or chalk), indicator, gram, stain (iodine on a cut potato), and the food tests iodine, biuret, bradford, benedicts, sudan and ascorbate (vitamin C). The food tests read properties (`starch`, `reducing-sugar`, `protein`, `lipid`, with `pct` for how much), so a declared sample tests like a listed one; Benedict's needs heat, and amylase keeps digesting in what is left after each sample (`aliquots`). Fixture: `lab/gen/food-tests`. A declared rule that restates a library one is left out with a warning (`coveredBy`), so no reactant is used twice. A spec says "pour 17 mL ethanol"; the precipitate follows from the rule, so the model never states the chemistry. Each rule ships with the check that tests it.

**An egg keeps its history.** `lab/eggs.js` follows each `egg` prop through every container it sits in: acid takes its shell by the moles there are (vinegar all of it, a cola a twentieth, water none), the calcium and gas go into the liquid's own contents, and once the shell is thin the egg takes in or loses water. Rates and masses are the hand-built egg lab's, which still runs its own. The water it moves does not change the liquid's level, and an egg does not float in corn syrup.

**A sample carries its own state from one container to the next.** A potato core, agar cube, leaf disk, slide or pigment strip remembers what each liquid did to it (`cleared`, `gas`, `plasmolysed`, `crystal`, `front`), and the next one starts from there: a Gram stain is a smear moved through four dishes, and two five-minute soaks go as deep as one of ten. A rule marked `each` takes held samples one at a time, by the real time each has spent in the liquid, and its `state` returns what changed. The prop says what it is as data (`agar`, `leaf`, `paper`, `sample`, `tissue`), so a rule never names a catalog key. A microscope view made `of` a slide shows that slide's state.

**A membrane joins two containers.** A dialysis bag standing in a bath trades glucose, salt, iodine and water with it and keeps its starch and protein (`rules.js` `dialysed`). It isn't a rule in one container: the reactor works out both sides together, before any rule reads them.

**pH is worked out, never declared for a mix.** `lab/acids.js` solves the charge balance of what is in a container (strong ions, weak acids by pKa, carbonate losing CO₂ past saturation), so buffers hold, dilution moves a weak acid one unit in a hundredfold, and vinegar on soda ends where its moles say. `buffer-pH<n>` sets one. Enzymes, indicators, `fizz`, `phmeter`, `phstrip` and a table column (`of: "pH"`) read it. `acid` and `base` are properties known from the pH. Fixtures: `lab/gen/cabbage-ph`, `lab/gen/yeast-sugars`.

**Heat, light and enzymes are data too.** `lab/thermal.js` gives every container a temperature from the acts, never accumulated: Newton's law toward what it stands in (tau = coupling x V^⅓, a 10 mL tube in a bath 130 s), liquids mixed by volume as they pour. A heat source (`heats`: water bath, incubator, hot plate, ice bath) holds its setpoint, except that a water bath's own water warms 1.5 °C a minute and cools over hours when off, and what stands in it follows the water; one on as the bench starts is preheated. A freezer holds -18 °C. Lamps light by an inverse-square cone, and a coloured film on the desk lamp passes only what chlorophyll can use of its colour. `run` sets them (`to`, `on`), spins a centrifuge at `to` × g, and `run { secs }` is on, a wait, off. What a spin packs down (`pellet`) stays behind when the liquid is poured. `lab/enzymes.js` makes an enzyme substance data (`{ kind, strength, Topt, Tm, pHopt }`): rate = k x f(T) (Daniel and Danson's Equilibrium Model, Q10 2) x f(pH) x the active fraction, which heat past Tm destroys for good and a pour carries with it, so boiled yeast poured into cold peroxide stays dead. Every enzyme rule runs on it (yeast carries two: heat stops it fermenting before it takes the catalase). Conditions `temp`, `heated`, `light`, `lit` and `g` are watched as crossings, and the validator warns at acting in a bath not yet at its setpoint. Fixture: `lab/gen/catalase-temperature`.

**Effects are a function of (seed, t, state)**, never simulated frame to frame; wall time drives only idle shimmer that claims nothing. Instanced pools with a cap per effect keep a generated lab running on a school Chromebook.

**The clock runs in seconds.** An act takes its verb's or clip's default duration; `len`, `start`, `lead`, `trail` are overrides. **Watch and captions are derived**: a step with no `run` plays its acts at their own seconds, frames what they touch, and captions from its acts and stages, with `lab/captions.js` filling any step without its own. Strawberry's hand-tuned timings are overrides (`strawberry/lab-spec.js`); `strawberry/simple-spec.js` is the same lab with zero clock numbers. **Waits run to days**: `lapse` takes `days`, and the clock a wait shows is chosen by its length (`lab/days.js` `clockFor`): under a day a timer, to 5 days a tear-off day calendar, beyond it a month calendar that crosses off days and tears off months. A calendar shows the lab's date from t, so it scrubs; one is added beside the bench when the spec has none (`layout.js` `withClocks`). Fixture: `lab/gen/days-demo`. A wait with no `secs` lasts as long as the rules still need: a fixed-length rule its `secs`, an enzyme rule until it is 99% done at its pace as the wait begins.

**Props describe themselves.** Each declares its behaviours, state, clips and anchors as data. From that come `docs/LabSpec.md` (generated by `tools/lab-reference.js`), the spec schema and the student's inspector.

**The spec is plain JSON, checked by a validator.** A generated lab is one `{ title, spec, text }` object run by `lab/gen/run.html`, so the model writes no JS. Plain JSON mode (a response schema with free-form objects returned `{}`), checked by `lab/gen/schema.js`: unknown keys, props, verbs, roles, capabilities, the mL ledger, every clock field refused, errors fed back for one retry. `lab/gen/replay.js` replays the bench in node. Acts are `{ id, verb, args }` with unique ids; rotations are degrees.

**Containment is parenting.** A prop set on or in another becomes its child, so hover lifts the stack and a move re-parents. The highlight ring derives from support; `anchors.mouth` is the default pour aim. `layout.js` lays out a generated bench.

**Repeats.** `table.groups` names the rows that repeat one condition, by a column's value or as `[{ name, rows }]`; each group shows as a mean ± SD row (`measure.js` `groupsOf`), and `graph.error: 'sd'` plots each x's repeats as their mean with an error bar. The validator warns at a lab that says boil while its tissue never sits in boiling water.

**Measuring.** A scale tool is `align`ed (moves to the object, zero at its reference point); an instrument is only `read` (the camera frames its display); `record` writes the reading into a data table whose derived columns are computed, and whose setup columns read what each row was given (the salt in the cup a core soaked in) from the replay. `spec.graph` plots two columns under the table. `scoop` moves powder, in as many heaped trips as the grams need (scoops of 1, 5, 15 and 30 mL). **`weigh`** measures a powder by mass: boat on the balance, tare, scoop, read, pour the boat in, boat back, tare again; one act and one click, the reading and the molarity both from state. With a balance on the bench the reference says to weigh, and the validator warns at a scoop straight into a liquid (`lab/ledger.js` `withWeighing`).

**Student edits are an override layer** over the generated spec, like prefab overrides, so regenerating keeps their placements and views. A change in words regenerates: `tools/gen-lab.js --edit <slug>` sends the lab as it stands plus the request.

**Golden snapshots.** `tools/snapshot.js` records, diffs and replays every lab; a library change is checked against the hand-built labs that ran the changed code (`compare changed`, by the functions each recording ran: the egg rules reach 2 of 13) and the generated fixtures the checker can reach, and all of them before a merge. It shows that a lab changed, never that it is right. Which checks a change needs: [`dev.md`](../demos/docs/dev.md) "How much to check a bench lab change".

**Skipped on purpose**: rigid-body physics, animation state machines and blend trees, a full ECS rewrite, LOD, networking. Events stay setters of progress.

**Known gaps** are numbered in `lab/spec.js`'s header (GAPS, 1-9) and, for generated labs, by class in [`demos/lab/Audit.md`](../demos/lab/Audit.md), pruned as they are fixed.

## 9. Coverage: a chemistry engine, not a recipe list

Students will ask for variations nobody planned: boil the yeast first, salt instead of sugar, five temperatures. A recipe list does nothing for a combination not on it. A chemistry engine does: substances carry properties, a few rules act on properties, and unauthored combinations still behave. Osmosis works this way (water potential from any solute and molarity, so `nacl-0.3M` works unwritten, and dissolve makes those solutions from grams); mash, lysis and precipitate are still recipes.

**Rules act on properties.** What Bio 101 needs: concentration of any solute, pH, temperature, light, enzyme (active or denatured), living cells, indicator chemistry (colour as a function of pH, starch, reducing sugar, protein, CO₂), phase and density, and a clock that runs to days with a holder's temperature.

**Build by what many labs share, not lab by lab.** The lab counts here come from one tally, in late 2026, of 65 labs to build and what each needs. [`LabsWishlist.md`](../demos/lab/LabsWishlist.md) ranks the labs and lists the panels they wait on (§8), and [`PropsWishlist.md`](../demos/lab/PropsWishlist.md) the missing props.

* **Verbs**: listed in [`LabSpec.md`](../demos/docs/LabSpec.md). `run` operates heat sources, lamps and the centrifuge; its other devices (gel, thermocycle, vortex) are still to come, as is `view` (the microscope, in 23 labs). Until then a field-of-view prop shows two samples, an Elodea leaf and a Gram smear; every other microscope scene is bespoke.
* **Rules**: 26 property rules in 8 engines cover the core labs. Biggest: a rate law (enzyme, denaturation, metabolism, gas, temperature, pH, light; 26 labs), a readout (indicator, pH, absorbance; 17), population (growth, plating, sampling, selection; 21). One indicator rule replaces 12 recipes; one enzyme model (`lab/enzymes.js`) runs catalase, amylase, lactase, rennet, protease (bromelain included), fermentation and the chloroplasts' electron transport.
* **Properties**: the days clock was most needed (24 labs) and is built; then living cells (20) and concentration (19). The food-test reagents, peroxide, crystal violet and safranin are substances with rules behind them; methylene blue is still a bottle only.
* **Props** mostly exist: `props/catalog.js` keys them, and [`LabSpec.md`](../demos/docs/LabSpec.md) "Catalog" lists those a spec can use.
* **Hard**: 7 core labs need a body, a stage or a signal model rather than bench chemistry (field sampling, owl pellet, exercise CO₂, heart rate and reaction time, senses, Loewi, SpikerBox).

**Tier 1, the chemistry strand: 14 labs.** Struck through is built.

| Tier | Build | Unlocks |
| --- | --- | --- |
| 1a readout | ~~`pipette`, `drops` promoted; `mix`; heat as `run`; rules temperature, denaturation, enzyme; food tests as indicators on properties; pH, indicators, meter and strips~~; left: absorbance; concentration for any solute; colour card | Food tests, amylase and starch, spectrophotometry, buffers and pH, potato cores |
| 1b gas and light | ~~`fit`; lamps through `run`; fermentation; respiration, with a respirometer that reads its own oxygen; photosynthesis by light; Gram stain~~; left: `view`; a general gas reader | Pond water, catalase by temperature/pH/amount, respiration in peas, Gram stain |
| 1c transport | ~~rules diffusion, plasmolysis; dialysis bag, Elodea~~ | Elodea plasmolysis, dialysis tubing, guided yeast |
| 1d kitchen set | ~~gelatin and the protease that stops it; agar cubes~~; left: rules solubility, mineral; mineral samples | Pineapple in gelatin, agar-cube diffusion |

Built means the rules, props and verbs are there and the chemistry checker passes the experiment. None of these is a finished lab yet: `lab/gen/chem/` has rough trial benches with placeholder text.

**Tiers 2 to 5** reuse its engines. Each is what to build, and some of what it opens:

* **2, growth and plates**: incubate, inoculate, spread; growth, plating and sampling rules; algae bloom, composting, serial dilution, Pasteur's flask.
* **3, living things and separation**: dissect, gel run; dose-response of an organism; specimen generators; cheek and onion cells, transpiration, Daphnia, germination.
* **4, recognition, copying, genetics**: thermocycle; binding, template copying, tracers, inheritance, selection; antibiotic disks, PCR, ELISA, lac operon, Sordaria, Meselson–Stahl.
* **5, hard**: the student's body, signal traces, an outdoor stage (`LabsWishlist.md` §8 says why).

Firm up a vague row's outline (composting, MEGA-plate, Hershey-Chase, the families) before building it.

**Two benches find what breaks before a lab does.** Both are built.

1. **Substance bench** (`lab/substance-bench.html`, fuzzed by `tools/fuzz-substances.mjs`): pour, mix, heat, light and wait on any substances, with a live readout of contents, layers, colour, pH, temperature and which rules run. A script fuzzes random combinations against invariants (mass conserved, no NaN, colours valid, rules monotone). Later, the sandbox template.
2. **Verb contact sheet** (`lab/verb-sheet.html`, PNGs from `tools/verb-sheet.js`): each verb against five or six representative props, frames at each stage, one grid image. Looks break in verbs (a pose depends on two props' shapes); the human scans the sheet in minutes.

**Check the chemistry without a model.** `tools/check-chemistry.mjs` runs known experiments (`lab/experiments.js`, the student requests' and the standard class ones) and every pair of substances (`lab/pairs.js`) through the rules, and compares them with the textbook. An experiment the library can't do yet is listed as a known gap, so it ranks rule work for free; there are none at present, so the next ones come from adding experiments. It reads the rules in node and never sees the bench: a tube that missed its centrifuge slot passed it. The request eval below is for whether the model uses what there is.

**Measure coverage with student requests.** `lab/gen/requests/`: 53 student experiment designs (question, hypothesis, materials, procedure, variables; ten verbatim from `docs/StudentLabs.md`) and 8 edit requests, bucketed variation / core / stretch / edit, with the gaps each should exercise in its README. `tools/eval-labs.js` runs them on Gemini into `lab/gen/eval/<date>/`, `lab/gen/score.js` scores each (validates, retried, runs, rules fired, inert substances, water fallbacks, substitutes, warnings by class) and `scorecard.md` ranks the gaps. Rerun after each batch of library work, as `tests/gen-*` is for components. A full run is about $3.40; Gemini Flash writes one lab in 18-62 s, longer when it retries.

**An honest fallback.** A request the library cannot model still gets its lab, with the missing reagent as a labelled bottle of water, and the page says no reaction is modelled.

## 10. Freedom: the model invents what the library lacks, as data

An osmosis run uses about 17k tokens in and 4.4k out, so the model has room to do more than pick from the catalog, and a rough prop or reaction beats a labelled bottle of water. **What the model invents stays data, never code**, so the validator, scrubbing, Watch, student edits and replay keep working.

**Built**: declared substances (`spec.substances`, resolved by `substances.js` `declare`) and declared rules (`spec.rules`, compiled by `rules.js` `declaredRules`, run after the library rules, presets drawn by `lab/rule-fx.js`), a student-defined pill on the page, inventions written to each lab's `meta.json`, recipe substances (§8), and **substitutes** (`spec.substitutes: [{ asked, used?, why? }]`): what the request named that the lab does differently or leaves out, recorded for the author and shown by the builder beside the app, not in it. Fixture: `lab/gen/salt-fizz`. **Open**: primitive props, parallel calls, a log beyond `meta.json`.

* **Substances.** `{ name, phase, color, density, pH, has: ['starch'] }`. Declared properties feed the property rules (§9), so a declared "potato starch" goes blue-black with iodine without a new rule.
* **Reactions as declarative rules.** `{ when: [A, B], if: { heat | light | temp }, secs, makes, shows }`, run by the same reactor as `RULES`. `shows` picks from fixed effect presets: colour change, bubbles, foam, precipitate, layers, gas, glow, warming, dissolving. Salt dissolving into `nacl-<M>M` goes this way, and the student potato lab needs it.
* **Rough props from primitives.** Parts (box, cylinder, sphere, cone, torus, lathe) with material presets, real sizes in cm, anchors and behaviours from the existing set. The page marks them "approximate".
* **Effects on acts**: steam when heating, a fizz when two things meet, from the same presets.

**The turn stays under 60 s by going wide, not long.** Gemini's 4.4k output took 32 s. The lab call names what it needs and lacks; small parallel calls then design each missing substance, rule or prop against a short schema of its own.

**Invented means student-defined.** A declared rule makes a claim nothing checked, so it shows as student-defined, not with the library's assertions; teachers and students review their own labs. Every invention is logged: the log ranks library work by what students ask for, and a good invention is promoted into the catalog after review.

## 11. Into the Builder

Today a lab is generated only from the command line: `tools/gen-lab.js` writes `{ title, spec, text }` into `lab/gen/<slug>/` and `lab/gen/run.html` fetches it. The Builder (`api/build.js` on `api/_builder.js`, `Generator.md`) stores each version as HTML in `app_versions`, runs it in a sandboxed `srcdoc` frame, and has tokens, history, remix and the viewer. Nothing of the lab path reaches it.

1. **One module, two transports.** gen-lab's prompt, the check against `library.json` (`tools/check-lab-spec.js`), the retry and the edit turn live in `api/_lab-builder.js`, which both `gen-lab.js` and `build.js` call, so the eval and the product cannot drift (the rule `_builder.js` already keeps). `gen-lab.js`, `check-lab-spec.js` and `check-lab-page.js` call it; `build.js` does not yet.
2. **A lab is stored as one HTML page.** A `run.html` variant reads the spec from an inline `<script type="application/json">` instead of fetching it, so storage, versions, restore, remix, the viewer and `db.js seed` work unchanged. This is §7's "single editable HTML file of data plus a small module script".
3. **Check the deployed sandbox.** A lab is ES modules, and modules loaded into an opaque-origin frame need CORS. `/demos/` already sends `Access-Control-Allow-Origin: *`; locally the frame runs same-origin and hides this, so it is checked on a preview deploy.
4. **Lab or app is the student's choice**, an explicit toggle in `build.html`, not a model router: a quietly wrong template is the failure `Generator.md` §3 warns about. An edit follows the stored kind.
5. **Edits regenerate the whole spec** (`--edit` already does) and keep the student's override layer (`spec.layout.at`, §8). Nothing in the Builder writes overrides yet.
6. **What the editor shows beside the app**: `build.js` returns the turn's substitutes (§10) and inventions with its summary, and relays the lab's runtime errors into `errors`. The lab page carries only the student-defined pill, which is for anyone viewing a shared lab.

Not prerequisites: the `lab` template (§6), the module unification (§7) and Tier 1. They raise what a lab can do, not whether it can be built in the Builder.

## Order

1. **Build what the student-written eval found missing.** Both potato requests ran on Gemini (`lab/gen/potato-simple-gemini`, `potato-student-gemini`); Sonnet waits on an Anthropic key. Both validated and replayed first time. The model picked the cork borer unprompted and the dissolve rule gave the right molarity. It substituted silently; substitutions are now data (`spec.substitutes`), which the builder shows beside the app. The corer and peeling stay substitutions. Left:
   * layout: the borer in front of the balance display, the scalpel through a cup wall, the towel under the beakers, the student overview framed too wide.
2. **The request eval** (§9): the baseline ran on Gemini Flash (`lab/gen/eval/2026-12-15/`: 61 requests, validate 61%, page 81%, a rule fires in 54%). Its validation errors are fixed in the library (containers and pourers among the glassware, either separator in declared ids, a marker supplied, pipette draws in trips, powder jars refusing liquid), and the 19 labs that still failed were regenerated (`2026-12-22-retry/`: 13 validate). What it ranks next: substances nothing reads (vinegar and lemon juice declared 11 times, baking soda and yeast inert: now read by the pH model, `fizz` and `ferment`; rescored, a library rule fires in 48% of the baseline, from 44%), waits on benches where no rule runs (12 labs), replicates cut to one per condition, and the devices that became stand-ins (gel box, centrifuge, spectrophotometer, microscope; the centrifuge and two microscope views are built since). These scores predate most of the rules, so they understate what the library does now. The headless page check gives up on slow-loading labs, so "never started" is not yet a failure. A full rerun is due. Edit requests belong in it too (`gen-lab.js --edit`): the first, "I don't want to have to click the scoop every time", merged three scoop steps into one and left the rest of the lab unchanged (`potato-student-edit-scoop`).
3. **Labs in the Builder** (§11): run the request eval through it once it lands, so the baseline is real student requests rather than written ones.
4. **Tier 1** (§9): done: `pipette` and `drops`, the days clock, lamps and heat sources that set `lit` and `heated`, the `run` verb, the enzyme model, the food tests, pH with indicators, fermentation, acid on an eggshell with the osmosis after it, milk curdled by acid or rennet, gelatin, diffusion, dialysis, plasmolysis, photosynthesis, respiration, freezing, cell fractionation, paper chromatography and the Gram stain. Next: what the table leaves in 1a, 1b and 1d (absorbance, `view`, a gas reader, minerals), and real labs out of the trial benches. With the property rules: conditions watched continuously (gap 5), nothing overflowing at run time (gap 6), and seeds keyed by act id (AdvancedLabs §1 seam 2; only osmosis's per-core variation is seeded stably today). The rest of Audit A, B and K closes here (temperature, readable instruments, what is not modelled).
5. **The rest of Freedom** (§10): primitive props (a `makeRough` maker, its capacity, anchors and box computed without three.js so the validator and node replay read the same numbers), then parallel calls for what is missing, then an invention log in the builder backend.
6. **Teaching words in generated captions**: a per-act `how` (gently, slowly) and a per-step `note`; a cold prop as data (a buffer's ingredients are, as a recipe).
7. **The `lab` template** (§6); then dpip and ecoli on the spec, levels bound to prop state instead of the clock (gap 8).
8. Later:
   * **Layout**: zones (a front workstation, instruments, rows of like containers), a too-small surface swapped for a larger one, the overview framing every prop and derived views no wider than the step (gap 3), carries that steer round other props (gap 1), so a spec needs no positions.
   * **Spec gaps**: captions keyed to what the rules make (gap 2); idle motion triggered by state (gap 4); `release` with a motion of its own (gap 7); click-picking in the card host (§2); a binned-copy tool and overlapping pour stages (§4).
   * **Scope**: AdvancedLabs §§2-4 with the yeast design-mode lab; tiers 2 to 5; the student editor as an override layer; the substance bench as the sandbox template.
   * **Plumbing**: modules alongside the bake work (§7); "component" to "scene" before `Components.md` grows.
