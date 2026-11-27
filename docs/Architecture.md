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

## Order

1. ~~Extract the bilayer patch and the 5XNL helper as props.~~ Done: `lab/props/bilayer.js`, `proteins/photosystems/read-bake.js`.

2. ~~Define the scene contract; port one membrane level and host it in both `zoom.js` and a card.~~ Done: fly's White pump. Left: click-picking in the card host.

3. ~~Capabilities and verbs.~~ Done (§4): every bench lab acts through `verbs.js`. ~~Strawberry as data.~~ Done: `strawberry/lab-spec.js` run by `lab/spec.js` (props in real mL, steps of verb acts that time themselves, effects owned by the verbs, levels as scenes bound to state). What it could not say is the gap list in `lab/spec.js`'s header.

   **The generator writes no timing.** Builder labs are written by a fast model (Gemini, one turn under 60 s, no harness to check its work), so a generated spec holds props, ordered verb calls with real amounts, and one caption per step, never a clock number. Positions and camera views can be rough: the student adjusts them in the UI. Watch is derived by playing the steps in order. The test is `strawberry/simple-spec.js`, the same lab under that rule, beside the hand-tuned reference.

4. Add the `lab` template and point gen-app at lab requests.

5. Move to modules alongside the bake work.
