My recommendation: treat a lab as **data** (a list of props, a list of steps, the levels, a small state) that runs on four nouns. Then make each hand-built lab the eval case: converting it to that data, plus a few custom props, is the test that the library works.

## 1. Four nouns

| Noun | What it is | Today |
| --- | --- | --- |
| **Prop** | One object: a beaker, a bilayer patch, PSII, an ATP. `make(opts) → { group, anchors, set*() }`, tagged with its scale. It has no camera and no loop of its own. | `lab/props/` (cm), plus copies scattered through the molecule levels |
| **Scene** | Its own space, scale and physics, holding props. It's what gets mounted, and a zoom level *is* a scene. | "component" and the lab "world" |
| **Verb** | An action on props that lays down a stretch of the clock you can scrub through. | `lab/hands.js`, `reaction/` |
| **Template** | The UI around a scene: steps, lab, sandbox. | `SHELLS` in `kit/app.js` |

**Scene is better than component.** "Component" means a React/UI widget to the model writing Builder apps, and to any teacher who has heard the word. "Scene" also says what the thing owns: a scale and a camera. One catch: it clashes with `THREE.Scene` in code, so name the handle's three.js object `root` and keep "scene" for the handle. Rename now, while `Components.md` is the only prompt that would need rewriting.

## 2. One scene contract, two ways to host it

The lab world and `X.mount` are the same idea, split differently. `Membrane.create(THREE, root, …)` already shows the shape that unifies them:

* `create(root, params)` gets an Object3D, not a canvas. A card-stage box or a zoom level supplies the renderer.

* `set(params)` / `state()`, as now.

* **`pose(t)` separate from `step(dt)`.** Watch mode, scrubbing and static bakes all need the scene to be a function of the clock. A live simulation can stay a simulation, but it has to say which of its parameters can be posed from the clock.

* `views`, `anchors`, `cue(t)`: the parts of the lab world and the mount contract that are the same idea under different names.

Then `zoom.js` and `card-stage.js` become two hosts for one scene, and the dpip PSII level could also sit in a step lesson.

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

## 4. Props with capabilities, so verbs are typed

`pour(a, b, mL)` should only accept an `a` that has a `spout` and a `b` that has a `liquid`. A prop declares what it can do (holds liquid, has spout, has lid, can be carried, can be clicked) next to its anchors, and a verb checks those before it runs. That stops the model pouring from scissors, and the check sits in the library rather than in prompt wording.

Start with the verbs labs already repeat: `pour`, `carry`, `place`, `add` (drops or a scoop), `open`, `heat`, `wait` (a time-lapse). Molecule-scale verbs stay in `reaction/`. Free build means writing a `make()` that follows the prop contract and declares its capabilities. Once it does, the verbs work on it with no extra code.

## 5. Props cross scales; extract the copies first

The first shared molecule-scale props are already sitting in the labs:

* **Bilayer patch**: hand-built four times (strawberry, fly, mendel, dpip). Options: units, radius, curvature, holes for proteins, cut face.

* **5XNL loader and pigment classifier**: copied across mendel, dpip and pigments.

* `membrane/parts.js` machines and `mol-*.js` renders are props too, and should be offered as props.

## 6. The lab template

Add `lab` to `SHELLS` as a wrapper around `lesson-shell.js`, following `Generator.md` §3. Don't port `lab/lesson.js` (`createLesson`) in beside the shell. Hands-on and Watch, the procedure list, the instruction card and the zoom circles become the wrapper's job. Of everything here, this needs the most care, because two lesson UIs drifting apart is the failure to avoid.

## 7. One module system, then bakes

The three.js versions match now, but labs are ES modules and components are classic globals loaded by `document.write`. The planned bundler for bakes wants modules. So move components to modules and give a Builder app one import (`kit/index.js`). A Builder app stays a single HTML file of data plus a small module script, and it stays editable. House lessons bake from the same source.

## Order

1. Extract the bilayer patch and the 5XNL helper as props. Little risk, removes copied code now.

2. Define the scene contract. Port one level that has a membrane (dpip's PSII or fly's White pump) and host it in both `zoom.js` and a card.

3. Add capabilities to props and build the first verbs from `hands.js`. Rewrite strawberry as data (two levels, a membrane, DNA already from kit).

4. Add the `lab` template and point gen-app at lab requests.

5. Move to modules alongside the bake work.

Want me to start with step 1, the shared bilayer and 5XNL props, or settle the names first?
