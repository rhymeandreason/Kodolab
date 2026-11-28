My recommendation: treat a lab as **data** (a list of props, a list of steps, the levels, a small state) that runs on four nouns. Then make each hand-built lab the eval case: converting it to that data, plus a few custom props, is the test that the library works.

## 1. Four nouns

| Noun | What it is | Today |
| --- | --- | --- |
| **Prop** | One object: a beaker, a bilayer patch, PSII, an ATP. `make(opts) → { group, anchors, set*() }`, tagged with its scale. It has no camera and no loop of its own. | `lab/props/` (cm), plus copies scattered through the molecule levels |
| **Scene** | Its own space, scale and physics, holding props. It's what gets mounted, and a zoom level *is* a scene. | "component" and the lab "world" |
| **Verb** | An action on props that lays down a stretch of the clock you can scrub through. | `lab/verbs.js`, `reaction/` |
| **Template** | The UI around a scene: steps, lab, sandbox. | `SHELLS` in `kit/app.js` |

**Scene is better than component.** "Component" means a React/UI widget to the model writing Builder apps, and to any teacher who has heard the word. "Scene" also says what the thing owns: a scale and a camera. One catch: it clashes with `THREE.Scene` in code, so name the handle's three.js object `root` and keep "scene" for the handle. Not done yet: `Components.md` still says component. Rename while it is the only prompt that would need rewriting.

## 2. One scene contract, two ways to host it

The lab world and `X.mount` are the same idea, split differently. `Membrane.create(THREE, root, …)` already shows the shape that unifies them:

* `create(root, params)` gets an Object3D, not a canvas. A card-stage box or a zoom level supplies the renderer.

* `set(params)` / `state()`, as now.

* **What is drawn is a function of params and the scene's own clock.** `step(dt)` only advances idle motion; nothing a lesson claims may depend on how long it has run. Watch mode, scrubbing and static bakes all need this.

* `views`, `anchors`, `cue(t)`: the parts of the lab world and the mount contract that are the same idea under different names.

Then `zoom.js` and `card-stage.js` become two hosts for one scene. **Built**: the contract is `demos/lab/scene-level.js`'s header; `levelFromScene` is the zoom host, `CardStage.mountScene` the card host. Fly's White-pump level is the first scene (`fly/molecule.js`, bound by `fly/levels.js`, mounted bare in `fly/granule-card.html`).

**How lab state reaches a level** is where the real design work is. Today each lab hand-writes how `t` poses its cell and molecule worlds. In the Builder, a lab should hold a few named quantities (`lit`, `boiled`, `[H₂O₂]`), verbs change them, and each level is a scene whose `set(params)` is bound to them. That binding is the whole lab-to-zoom-level hookup, and it's short enough for a model to write.

## 3. A level owns its clock

Strawberry syncs every level to one procedure clock, but that is one binding, not the rule. **The lab hands a level state; the level owns its time.** Syncing is passing `t` as a param.

| Mode | Clock | Lab gives it | Fits |
| --- | --- | --- | --- |
| **Synced** | the procedure's `t` | `t` | strawberry, gel: the molecules show what the bench just did |
| **Live, driven by state** | wall time, continuous | state (`lit`, `boiled`, genotype) | dpip, fly: photons only while lit, pump strokes only while the granule fills. A steady state, nothing to scrub |
| **Explainer** | its own timeline | state at entry, then held | a concept apart from the procedure: how catalase splits H₂O₂ |

**An explainer is a step-through lesson on a scene**: beats on one scene, with its own play, scrub and replay. So the lab template hosts `steps`-template lessons inside its levels rather than a second timeline system. A generated step-through app can become a lab level, and a level can stand alone as a lesson. Bench steps use bench verbs, explainer beats use `reaction/` verbs; both lay down clock you can scrub, and explainers bake.

Rules that come with it:

* **One playhead shows: the main view's.** Entering an explainer pauses the procedure and swaps in its timeline; leaving restores the procedure where it was. In Watch, Play runs the explainer through, then returns.
* **Explainers are offered by steps.** A step can offer "why?", and the level's circle carries the prompt. A level may hold several.
* **An explainer agrees with the bench or says it is generic.** It reads lab state at entry (which cuvette, boiled or not) and holds it, or declares itself idealized. It must say which.
* **Modes mix.** One level can run live during the procedure and turn into an explainer on request: dpip's PSII live while the lamp is on, then one electron walked from water to DPIP.

## 4. Verbs: posed from progress, typed by capabilities

### What the labs do today

Read across 13 labs. Two incompatible styles:

* **Posed from progress**: strawberry, egg, catalase, pigments, dpip. Pose is computed from a number (strawberry's `t`, egg's `S.vin` and `e.w1`). Scrubbable, bakeable, fits the scene contract.
* **Tweened**: gel, calf, ecoli, bloodtype, onion, photosynthesis. An `await` chain that plays once, in order. Can't be scrubbed or posed.

Each action is written several times over:

| Action | Copies |
| --- | --- |
| Pour | `pourPose` in 5 labs, each hand-tuning its windows and a fixed tilt (`-1.85`, `1.95`). Photosynthesis's own `pour` is the better physics: tilt follows the liquid level, amount in mL |
| Pipette | `hands.js` in gel and calf; ecoli rewrote it as `pipDraw` / `pipDispense` |
| Dropper | bloodtype's `dropInto`, onion's `drops` |
| Carry | `carry` used once (ecoli); elsewhere an inline lerp with an arc (strawberry's funnel and berry, egg's `vinHop`) |

Every one has the same shape: arc over the target, act (tilt, squeeze, dip), move liquid source → target, change the target's state, return home. Captions key off its stages (gel's `say(C.tip)`, `C.draw`, `C.load`, `C.eject`).

### How a verb is built

* **A pose function of progress.** `pour.pose(u)`, u ∈ [0, 1] split into approach, act, return windows. `await run(verb)` only tweens u 0 → 1. One verb serves hands-on, Watch scrubbing and bakes, and the two styles merge.
* **Amounts in real units; tilt derived.** `pour(bottle, beaker, { mL: 20 })` computes tilt from the bottle's liquid level, as photosynthesis does. The angle argument goes.
* **Capabilities are anchors plus a liquid interface.** Pour needs `anchors.spout` (a rim lip) or `anchors.neck` (a central mouth) and a liquid with volume (`levelAt`, `setVolume`). Dropper and pipette need `anchors.tip`. A receiver needs `anchors.top`, `anchors.floor` and a liquid. A verb checks these with `can()` before it runs, so the model can't pour from scissors, and the check sits in the library rather than in prompt wording.
* **Props name what verbs read one way.** `capacity` in mL, inner `radius` and `height`, `cap` only as an Object3D, `setOpen`/`open`, `setFill`/`fill`. The table is `AddingAProp.md`'s "Names verbs read"; `tools/check-props.js` builds every catalog prop and fails a wrong name or type.
* **Named stages.** `tip`, `draw`, `load`, `eject` drive captions; per-verb setters (`onFlow`, `onDrops`, `onDip`, `onStir`, `onTick`) keep lab state in step.

**The set the labs ask for**: pour, drop, pipette, move/carry, discard, dip/scoop (ecoli's loop, catalase's forceps), stir, cap/lid, lapse (a time-lapse). Pour, drop and pipette alone cover about 10 of the 13 labs. Molecule-scale verbs stay in `reaction/`. Free build means writing a `make()` that follows the prop contract and declares its capabilities; the verbs then work on it with no extra code.

**Pilot (built)**: `demos/lab/verbs.js` has `pour`, `pipette` and `makeVerb`. Ported: photosynthesis (pour in mL, tilt from the level), strawberry (posed from t), egg's drains and fills (posed from state through `v.along`), gel (micropipette), ecoli (a squeeze-bulb pipette, written on `makeVerb` in the lab). What the pilot turned up:

* **Callbacks are setters of progress**, and `onPose(u, stage, seconds)` carries channels the verb does not own (gel's tube cap, captions), so a scrub moves them too.
* **Posed labs fit a verb to their window** with `durs` (stage seconds) and `v.along(x, marks)`.
* **Chains (built).** `chain(...makers)` plays verbs back to back, each maker handed the pose the last one ended in; `pour`'s `clear` holds the spout high and back between pours, `to` returns somewhere other than the start, and `pivotPose` is the spout pivot for verbs on `makeVerb`. Egg's vinegar bottle (one bottle, three beakers) runs on one chain posed from `S.vin` through `along`.
* **Two pipettes, two capabilities (built).** A micropipette (plunger, tip, set volume) is `pipette`. Anything squeezed (`bulb`: a dropper, a transfer pipette, a nozzle bottle) is `drops`: optional draw, drops onto one or more points, the falls and ripples on the verb's own clock so they overlap the next squeeze, `lift` for a dropper that leaves its bottle, `onDrops` per point. Ecoli, onion and bloodtype run on it.
* **Parallel segments (built).** A `with: true` segment runs beside the one before it (or `at` s into the verb) and adds nothing to the clock. One that outlasts the verb (bloodtype's clump settling) keeps posing after `run()` resolves, so the next action starts on time.
* **The rest of the set (built).** `move` (an arc, or `clear` for over-the-wall), `discard`, `lid`, `stir`, `dip`, `lapse` (a time-lapse). Every bench lab now acts through `verbs.js`, and `hands.js` is gone. Left on their own code, on purpose: catalase's keyframed forceps path, ecoli's Bézier lamp move, and calf's `watch` steps, which lesson.js already poses from time.
* **Still open.** A tool that leaves a used copy in the bin and returns home (ecoli's `binned` is the one instance), and `pour` stages that overlap (dpip's approach ran into its tip).

## 5. Props cross scales; extract the copies first

The first shared molecule-scale props are already sitting in the labs:

* **Bilayer patch** (built): `lab/props/bilayer.js`, used by fly, mendel and dpip. Strawberry keeps its own, which breaks into micelles.

* **5XNL loader and pigment classifier** (built): `proteins/photosystems/read-bake.js`, used by mendel, dpip and pigments.

* `membrane/parts.js` machines and `mol-*.js` renders are props too, and should be offered as props.

## 6. The lab template

Add `lab` to `SHELLS` as a wrapper around `lesson-shell.js`, following `Generator.md` §3. Don't port `lab/lesson.js` (`createLesson`) in beside the shell. Hands-on and Watch, the procedure list, the instruction card and the zoom circles become the wrapper's job. Of everything here, this needs the most care, because two lesson UIs drifting apart is the failure to avoid.

## 7. One module system, then bakes

The three.js versions match now, but labs are ES modules and components are classic globals loaded by `document.write`. The planned bundler for bakes wants modules. So move components to modules and give a Builder app one import (`kit/index.js`). A Builder app stays a single HTML file of data plus a small module script, and it stays editable. House lessons bake from the same source.

## 8. Props v2: what a game engine would do

Strawberry as data showed where the timing still lives: about 90 clock numbers in its spec, nearly all of them standing in for something a prop or the library should own. **The generator writes no timing.** Builder labs are written by a fast model (Gemini, one turn under 60 s, no harness to check its work), so a generated spec holds props, ordered acts with real amounts, and a caption per step. Positions and camera views can be rough: the student adjusts them in the UI. Every timing is tuned once, in the library.

The fixes are the practices game engines settled on, cut down to a bench.

**Behaviours compose a prop.** A prop's `make()` builds its look and attaches what it can do; it never hand-writes the contract.

```js
return prop(group, [
  container({ capacity, profile: inner }),    // contents, volume, top/floor, setVolume
  pourable({ neck }),                         // anchors.neck, capability 'pours'
  openable({ part: capMesh, style: 'unscrew' }),  // state open, clips open/close
]);
```

The likely set: `container`, `pourable`, `openable`, `squeezable`, `sealable`, `inflates`, `stirrable`, `dispenser`, `heatable`, `lamp`, `holder`. A behaviour brings state, reactions, clips, anchors, capabilities and its description, written once, so a prop cannot misname them.

**Props carry state.** Named quantities on the prop: `volume`, `contents`, `open`, `sealed`, `squash`, `lit`. A spec's own `state` shrinks to what belongs to no prop. **The runner recomputes prop state on every pose by replaying the acts up to t**, as the mL ledger does: a prop never accumulates state frame by frame, or scrubbing, Watch and bakes break.

**Three kinds of motion.**

| Kind | Owned by | Triggered by | Example |
| --- | --- | --- | --- |
| Clip | the prop: named, own duration and stages, posed from u | a step or verb (`play`) | bag `squish`, bottle `open` |
| Reaction | the prop: its look follows its state | nothing | bag puffs from volume; colour from contents |
| Verb | the library: between props | a step | pour, transfer, move, attach |

One prop is a clip or a reaction; between props is a verb. A `play` verb wraps any clip, so clips chain with pours. `pour` plays a source's `open` clip before it tips.

**Substances, not effects.** A registry of what can be in a container (`buffer`, `juice`, `pulp`, `ethanol`, `dna`): phase, colour, density, what a filter holds back. A container's `contents` decide its look: miscible liquids blend, immiscible ones stack by density (no named tube layers), solids render as particles (strawberry's `pulp.js` becomes a substance preset on a generic suspended-solids look).

* **Transformations.** A prop becomes contents: mashing turns the berry into `{ pulp, juice }` in the bag. The same pattern dissolves a tablet or an eggshell.
* **Reactions are library rules with assertions.** Inputs, conditions (lit, temperature, enzyme not boiled), product, rate in real time: DNA at an ethanol boundary, DPIP decolourising in light, iodine and starch, agglutination, catalase foam. A spec says "pour 17 mL ethanol"; the precipitate follows from the rule, so the model never states the chemistry. Each rule ships with the check that tests it, as a molecule does.
* **Effects are a function of (seed, t, state).** Drips, bubbles, particles, foam: never simulated frame to frame. Wall time drives only idle shimmer that claims nothing. Instanced pools with a cap per effect keep a generated lab running on a school Chromebook.
* **Later**: a level binds to contents (`bag.contents.dna`) instead of t.

**The clock runs in seconds.** An act takes its verb's or clip's default duration; `len`, `start`, `lead`, `trail` become overrides.

**Watch and captions are derived.** Watch plays the steps in order; a step may name a camera view, else the overview. One caption per step, or keyed to a verb's stage, never to t. The hand-tuned lab keeps its `run` holds and t captions as overrides.

**Props describe themselves.** Each declares its behaviours, state, clips and anchors as data. From that one declaration come the lab section of `Components.md`, the spec's schema (prop keys, verbs, clips as enums) and the student's inspector.

**The spec is plain JSON, checked by a validator.** No functions. A generated lab is one `{ title, spec, text }` object run by a fixed page (`lab/gen/run.html`), so the model writes no JS. Gemini held to a response schema with free-form objects returned `{}`, so the reply is plain JSON mode and `lab/gen/schema.js` checks it: unknown keys, props, verbs, roles, capabilities, the mL ledger, and every clock field refused, with errors fed back for one retry. Acts are `{ id, verb, args }` with unique ids, and rotations are degrees (AdvancedLabs §1).

**Containment is parenting.** A prop set on or in another becomes its scene-graph child, so hover lifts the stack and a move re-parents. `holds(box, p, t)` reads the parent a move or `release` left, and the balance weighs what rests on its pan. The highlight ring derives from support (flat on a solid, else a vertical halo); `anchors.mouth` is the default pour aim.

**Rules are data.** `RULES` in `lab/rules.js` is run by a generic reactor; `spec.js` names no rule. Each rule carries `needs` and `makes` in words for the reference. Six so far: mash, lysis, precipitate, lather, DPIP, osmosis.

**Measuring.** A scale tool is `align`ed (it moves to the object, zero at the object's reference point, along its axis); an instrument is only `read` (the camera frames its display, the value is its state); `record` writes the reading into a data table panel whose derived columns (percent change) are computed. `scoop` moves powder.

**Student edits are an override layer** over the generated spec, like prefab overrides, so regenerating keeps their placements and views.

**Golden snapshots.** `tools/snapshot.js`: record, diff, compare against a baseline server, replay every lab. Every library change is checked against all 13 labs.

**Skipped on purpose**: rigid-body physics (poses are scripted and scrubbable), animation state machines and blend trees (clips and reactions cover a lab), a full entity-component-system rewrite (behaviours get the benefit), LOD and networking. Events stay setters of progress.

## 9. Coverage: a chemistry engine, not a recipe list

Students will ask for variations nobody planned: boil the yeast first, salt instead of sugar, five temperatures, double the enzyme. A recipe list (each lab's reactions written by name) does nothing for a combination not on it. A chemistry engine does: substances carry properties, a few rules act on the properties, and combinations nobody authored still behave. Osmosis is already built this way (water potential from any solute and molarity, so `nacl-0.3M` works unwritten); mash, lysis and precipitate are still recipes.

**Rules act on properties.** The properties Bio 101 needs: concentration of any solute, pH, temperature, light, enzyme (active or denatured), living cells, indicator chemistry (a colour as a function of pH, starch, reducing sugar, protein, CO₂), phase and density, and a clock that runs to days with a holder's temperature. A substance is a bundle of these; a reagent is a tagged liquid.

**Build by inventory, not by lab.** `demos/lab/Inventory.md` maps every planned lab (102 rows: 65 core labs to build, 12 built, 25 family rows standing for 116 smaller labs) to the verbs, rules, substances, properties, props and panels it needs, sorted by frequency. The labs become test cases for the library, not the unit of work. What it found:

* **Verbs**: 18 exist (with `align`, `read`, `record`, `scoop`); about 9 more cover the core labs. The largest is one `run` verb for devices (heat, incubate, centrifuge, run a gel, thermocycle, light, vortex), in 31 of 65. `pipette` and `drops` are written in `verbs.js` but not in the spec's `VERBS`, and sit in 16 and 22 labs: the cheapest line in the plan. `view` (the microscope) is in 23 and missing; every microscope scene today is bespoke.
* **Rules**: the 6 existing rules are all named cases. 26 property rules, in 8 engines, cover the core labs. The biggest: a rate law (enzyme, denaturation, metabolism, gas, temperature, pH, light; 26 labs), a readout (indicator, pH, absorbance; 17), population (growth, plating, sampling, selection; 21). One indicator rule replaces 12 recipes (Lugol, Benedict's, biuret, Sudan, DPIP, bromothymol blue, litmus, methylene blue, crystal violet, X-gal, cabbage, glucose strip); one enzyme rule covers catalase, amylase, rennet, bromelain, lactase and protease.
* **Properties**: the days clock is the most needed (24 labs), then living cells (20) and concentration (19). Lugol, Benedict's, biuret, the stains and peroxide exist as bottle props with no substance behind them.
* **Props** mostly exist (267 keyed); the older wishlists call several missing that now exist.
* **Hard**: 7 core labs need a body, a stage or a signal model rather than bench chemistry (field sampling, owl pellet, exercise CO₂, heart rate and reaction time, senses, Loewi, SpikerBox).

**Tier 1, the chemistry strand: 14 labs from 7 verbs and 12 rules.**

| Tier | Build | Unlocks |
| --- | --- | --- |
| 1a readout | `pipette`, `drops` promoted; `mix` and `heat` as `run`; rules temperature, denaturation, enzyme, indicator, pH, absorbance; concentration for any solute; food samples, colour card | Food tests, amylase and starch, spectrophotometry, buffers and pH, potato cores |
| 1b gas and light | `view`, `fit`, `light`; rules gas, metabolism, light; balloon, gas reader, sugar jars | Pond water, catalase by temperature/pH/amount, respiration in peas, Gram stain |
| 1c transport | rule diffusion; dialysis bag, Elodea | Elodea plasmolysis, dialysis tubing, guided yeast |
| 1d kitchen set | rules solubility, mineral; gelatin cup, agar cubes, mineral samples | Pineapple in gelatin, agar-cube diffusion |

Tier 1a's rules need no new props, only substances. Tiers 2 to 5 (growth and plates, living things and separation, recognition and genetics, the hard ones) reuse its engines; `Inventory.md` §7 has them. Before building a vague row (composting, MEGA-plate, Hershey-Chase and the family rows have one wishlist line each), firm up its outline.

**Two benches find what breaks before a lab does.**

1. **Substance bench**: pour, mix, heat, light and wait on any substances, with a live readout of contents, layers, colour, pH, temperature and which rules run. A script fuzzes it with random combinations and asserts invariants (mass conserved, no NaN, colours valid, rules monotone). Later it can be the student's free bench, the sandbox template.
2. **Verb contact sheet**: each verb run against five or six representative props, frames at each stage, one grid image. Verbs are where looks break (Gemini's scoop and ruler), because a pose depends on two props' shapes; the human scans the sheet in minutes.

**Measure coverage with student requests.** About 50 requests in a student's voice, half of them variations on planned labs, run through `gen-lab.js` on Gemini and scored: validates, runs, rules fired, fell back to plain water. Each fallback is a library gap, ranked by count. This is the standing eval, rerun after each batch of library work, as `tests/gen-*` is for components.

**An honest fallback.** A request the library cannot model still gets its lab, with the missing reagent as a labelled bottle of water; the page should then say no reaction is modelled, for the teacher, rather than show a lab that silently does nothing.

## 10. Freedom: the model invents what the library lacks, as data

The osmosis runs used about 17k tokens in and 4.4k out: the model has room to do more than pick from the catalog. Students think of things the library does not cover, and a rough prop or reaction is better than a labelled bottle of water. **What the model invents stays data, never code**, so the validator, scrubbing, Watch, the student's edits and the replay checks keep working.

* **Substances.** The model declares a substance the registry lacks: `{ name, phase, color, density, pH, has: ['starch'] }`. Declared properties feed the property rules (§9), so a declared "potato starch" goes blue-black with iodine without a new rule.
* **Reactions as declarative rules.** `{ when: [A, B], if: { heat | light | temp }, secs, makes, shows }`, run by the same reactor as `RULES`. `shows` picks from a fixed set of effect presets: colour change, bubbles, foam, precipitate, layers, gas, glow, warming, dissolving. A dissolving powder becomes a solution by this route (salt in water is `nacl-<M>M`), which the student-written potato lab needs.
* **Rough props from primitives.** Parts (box, cylinder, sphere, cone, torus, lathe profile) with material presets (glass, plastic, metal, wood, paper, flesh, liquid), real sizes in cm, anchors (top, floor, spout, tip) and behaviours from the existing set (container with a capacity, pourable, openable, weighs). A lathe in glass already reads as glassware. The page marks such props "approximate".
* **Effects on acts**: steam when heating, a fizz when two things meet, from the same presets.

**The turn stays under 60 s by going wide, not long.** Gemini's 4.4k output took 32 s, so one longer reply risks the budget. The lab call names what it needs and lacks; small parallel calls then design each missing substance, rule or prop against a short schema of its own, all within about one call's time.

**Invented means student-defined.** A declared rule makes a science claim nothing checked, so it shows as student-defined rather than carrying the library's assertions; teachers and students review their own labs (the Builder's stance). Every invention is logged: the log ranks library work by what students ask for, and a good invention is promoted into the catalog after review.

**Order within §10**: substances and declarative rules first (the science, cheapest), then primitive props, then the parallel calls.

## Order

1. ~~Extract the bilayer patch and the 5XNL helper as props.~~ Done: `lab/props/bilayer.js`, `proteins/photosystems/read-bake.js`.

2. ~~Define the scene contract; port one membrane level and host it in both `zoom.js` and a card.~~ Done: fly's White pump. Left: click-picking in the card host.

3. ~~Capabilities and verbs.~~ Done (§4): every bench lab acts through `verbs.js`. ~~Strawberry as data.~~ Done: `strawberry/lab-spec.js` run by `lab/spec.js` (props in real mL, acts that time themselves, effects owned by the verbs, levels as scenes bound to state). What it could not say is the gap list in `lab/spec.js`'s header, and §8.

4. ~~Props v2 contract~~ Done (§8): behaviours, prop state replayed per pose, clips and `play`, substances, self-description, the seconds clock, `tools/snapshot.js`.

5. ~~Strawberry's props on v2~~ Done: bag, berry, bottle, DNA; mash, lysis, precipitate and lather as rules. Then parenting, the derived ring and `mouth`, and rules as data (§8).

6. ~~Derived Watch and captions; the hand-tuned timings become overrides.~~ Done in `lab/spec.js`: a step with no `run` plays its acts at their own seconds, frames what they touch, takes clicks from `times`, captions from its acts and stages, and its time-lapse from a `lapse` act the rules size. Strawberry's typed timings are overrides and replay unchanged. Default captions (`lab/captions.js`) fill any step without its own: right on actions and amounts, flat on technique.

7. ~~`strawberry/simple-spec.js`: the same lab with no clock numbers, beside the reference.~~ Done: `strawberry/simple.html`, zero clock numbers; `simple-captions.html` runs it on generated captions only.

8. **The generation eval.** Done: `docs/LabSpec.md`, generated by `tools/lab-reference.js` from the library's self-descriptions (about 15k tokens); `tools/gen-lab.js` (one call, validate, one retry, a cost line; `--from-file` installs a reply written elsewhere); strawberry as a JSON fixture. Gemini Flash wrote a catalase lab in 18.5 s for $0.027 that ran, but nothing reacted. The osmosis kit is merged (potato, cores, `bore`, `cut`, the balance weighing its load, solutions by molarity, the osmosis rule). The measuring verbs, a data table panel, a catalase rule and powders are on a branch for review, with the catalase lab rewritten on them. Next: osmosis in potato cores written by Sonnet and by Gemini from the same reference, a lab nobody hand-tuned.

9. ~~The audit fixes~~ Done: one label contract with neutral makers, a bench-wide wait clicked on the timer, chaining for pour, scoop and stir, captions paired by act, the validator replaying the bench in node (`lab/gen/replay.js`, `lab/ledger.js`), generated text checked against the spec. What is still open, by class with file references, is [`demos/lab/Audit.md`](../demos/lab/Audit.md): the to-do list for generated-lab bugs, pruned as items are fixed.

10. **Freedom** (§10). Done: declared substances (`spec.substances`, resolved by `lab/substances.js` `declare`) and declared rules (`spec.rules`, compiled by `lab/rules.js` `declaredRules`, run by the same reactor, presets drawn by `lab/rule-fx.js`), shown as student-defined on the page and logged in `meta.json`; a library `dissolve` rule turns scooped salt or sucrose into `nacl-<M>M` or `sucrose-<M>M` by molar mass and solution density, which osmosis reads (`lab/gen/salt-fizz`). Next: primitive props, then parallel calls for what is missing.

11. **The student-written eval**: the potato-core request written as a student would (`demos/lab/gen/requests/potato-student.md`: kitchen materials, salt in cups, an apple corer, a graph), sent to Gemini and Sonnet with the same prompt. It needs §10's dissolving, a corer, peeling or a stand-in, and a graph panel.

12. **Tier 1** (§9): promote `pipette` and `drops` (gap 9 in `spec.js`), a days clock on `lapse`, then property rules (indicator and enzyme first) and the `run` verb, 1a to 1d. With the property rules: conditions watched continuously (a rule pauses when its light goes off, keeps reacting in a half-poured vessel; gap 5), and nothing overflowing at run time (the validator warns, the runtime still lets a transfer overfill; gap 6). Seeds keyed by act id (AdvancedLabs §1 seam 2): only the osmosis rule's per-core variation is seeded stably today. The rest of the props move to v2 as Tier 1's labs use them.

13. **The benches and the request eval** (§9): substance bench with fuzzing, verb contact sheet, about 50 student requests scored on Gemini.

14. **Teaching words in generated captions**: a per-act `how` (gently, slowly) and a per-step `note`, words a model writes well; a cold prop and a buffer's ingredients as data.

15. **The `lab` template** (§6) in `SHELLS`, with the bench as one phase of the wrapper and phase presets (Procedure, Technique, Investigation, Hypothesis; AdvancedLabs), which also give the generator four names to pick from; then dpip and ecoli on the spec, levels bound to prop state instead of the 0..6 clock (gap 8).

16. Later: layout by zones (a front workstation, instruments, rows of like containers), a surface too small for what it will hold swapped for a larger one, the overview framing every prop and derived views no wider than the step (gap 3), and carries that steer round other props (gap 1), so a spec needs no positions; captions keyed to what the rules make, read from the reactor (gap 2); idle motion triggered by state, not t (gap 4); `release` with a motion of its own (gap 7); dpip on the spec; AdvancedLabs §§2-4 with the yeast design-mode lab (the record as the lab, Response, goals, truth and noise, clocks, scales); tiers 2 to 5; the student editor as an override layer; modules alongside the bake work (§7); "component" to "scene" before `Components.md` grows.
