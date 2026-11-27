# Advanced labs: what they need from the architecture

**Advanced labs** are the eight labs outlined in `demos/lab/plans/`. None is being built yet; Yeast comes first. Each one was picked because it stresses something the current labs don't:

| Lab | Outline | What it adds |
| --- | --- | --- |
| Yeast fermentation, by design | [YEAST-DESIGN.md](../demos/lab/plans/YEAST-DESIGN.md) | The student designs the experiment; the bench is laid out from that design and the design is graded |
| Serial dilution and plate count | [SERIAL-DILUTION.md](../demos/lab/plans/SERIAL-DILUTION.md) | An open procedure, mistakes carried forward, review of the student's own record |
| Streak plate | [STREAK-PLATE.md](../demos/lab/plans/STREAK-PLATE.md) | A drawn gesture as the answer |
| Owl pellet | [OWL-PELLET.md](../demos/lab/plans/OWL-PELLET.md) | Goals instead of steps, a dichotomous key, drag-to-place |
| Field sampling | [FIELD-SAMPLING.md](../demos/lab/plans/FIELD-SAMPLING.md) | Outdoors at metre scale, a days clock, a spatial truth model |
| Meselson-Stahl | [MESELSON-STAHL.md](../demos/lab/plans/MESELSON-STAHL.md) | Competing hypotheses eliminated by evidence |
| Exercise and CO₂ | [EXERCISE-CO2.md](../demos/lab/plans/EXERCISE-CO2.md) | Real data from the student's body, pooled across a class |
| Daphnia heart rate | [DAPHNIA-HEART.md](../demos/lab/plans/DAPHNIA-HEART.md) | Live counting graded against a hidden schedule |

[DESIGN-MODE.md](../demos/lab/plans/DESIGN-MODE.md) is the shared plan for the design labs (Yeast, Field, Daphnia's variables, Exercise).

**Design mode is not the Builder.** In Yeast the student fills in a design worksheet inside a fixed, authored lab, choosing factors, levels, controls, replicates and a schedule from ranges the lab exposes. The lab then builds the bench from that design. The bounds are what make critique, the rubric and "run it 100 times" possible. The link to the Builder is the data format: if a lab can lay out its bench from a design object, the Builder can make most labs, because both end in the same spec.

## 1. Now: three seams in the spec

The rest of this document can wait for Yeast. These three can't: once the spec schema is handed to Gemini (Architecture Order step 8) and generated labs are stored, changing them means migrating stored specs. Each is small while props v2 is fresh.

1. **A verb's state change is pure, and separate from its pose.** What an act does to prop state (contents, open, volume) is a function of `(state before, args, seed)` only, never of the pose or of wall time. `spec.js`'s contents ledger already works this way; make it the rule for every verb and clip. Advanced labs then fold a student's record through the same functions for review, counterfactuals ("redo tube 3") and run-100 with no rendering.

2. **Seeds are keyed by act id, not position.** Every random choice an act makes (drip placement, scatter, effects) takes its seed from the lab seed plus the act's id. Preset constants such as `particles.js`'s `seed: 1234` become the default, mixed with that id. Inserting or redoing one act then never reshuffles the acts after it, and a stored spec replays the same way every time.

3. **Acts are record entries.** Each act in the schema is `{ id, verb, args }` with a stable, unique id (today's optional `name`, made required), and its timing derived from the seconds clock (§8). An authored spec is then an *intended record*. Later, a student's run is the same list built from interaction, plus optional answer payloads, which can be added without breaking stored specs.

Not code, but worth doing at step 8: build the `lab` wrapper so that "bench, run as steps" is **one phase** of it, not the whole wrapper. That leaves room for the design, analyze and review phases below.

## 2. Later: language

These extend the four nouns. Build each when Yeast (or the lab that needs it) is next.

* **The record is the lab.** Hands-on play writes a student record in the same schema as the intended record (seam 3). Watch plays the intended one; review, pins and counterfactuals read the student's. API: `fold(record, upTo)`, `withEntry(record, id, replacement)`. Each quantity a verb touches carries recorded and actual values (a pipette set to 100 µL that drew 90).
* **Response, a fifth noun.** Today the only input is a click. Needed: gesture (streak, owl's tease), taps (Daphnia), drag-to-slot (owl, gel loading), dial and number with exponents (serial), typed reading (exercise, yeast's balloon circumference), key path (owl), prediction (Meselson). Each response has a widget, a payload format in the record, and a grader, written once in the library like verbs.
* **Goals beside steps.** `goals: [{ id, done(state), progress(state), requires }]` with `plan(state)` returning the next entry, which drives Watch and skip (generalizes fly's `autoSort`). Sequenced steps stay; both run on one record.
* **Truth and noise.** §8's reaction rules are deterministic. A design lab declares factors (with ranges and units), responses (with instrument error), `truth`, `noise` per unit, `mishaps` and a `budget`. Truth stays a library rule with an assertion, so a generated spec names a rule and never writes its equation.
* **Instances and layout.** A prop entry can carry `repeat: N`; each instance has a unit id that keys its noise and state. A layout helper takes units and returns positions (rows by level, baths by temperature, slots, labels).
* **Clocks.** A days clock with time-of-day light (field), distinct from the minute time-lapse. "Time as an answer": an act whose argument is when the student chose to sample (Meselson's generation, yeast's schedule).
* **Scales.** New rungs on the zoom ladder and in `kit/scale.js`: field (1 unit = 1 m), body (a person), and a mm rung or a ruling that plate close-ups are bench views.

## 3. Later: modules

Each one becomes a module when its second consumer arrives, per `Modules.md`.

| Module | Consumers |
| --- | --- |
| Design screen and critique engine (rules over the design object, each flag evidence for the rubric) | yeast, field |
| Data panel (tidy table, points with mean and CI, time series, CSV) and stats (t, ANOVA, regression, CI) | yeast, field, Daphnia, exercise; catalase and dpip hand-draw one today |
| Run-100 and reveal (needs seam 1) | yeast, field |
| Notebook log of every action and reading | all design labs |
| `createDraw` on a prop's `drawableSurface` | streak, owl, Kirby-Bauer |
| Tap counter and `matchTaps` | Daphnia |
| Dichotomous key widget and checker | owl, later leaves and microbes |
| Hypothesis board (models × observations, verdict with evidence) | Meselson, Hershey-Chase, Avery |
| Band strip renderer and input | Meselson, gel, pigments |
| Instanced colony renderer in `culture.js` | streak, serial, Kirby-Bauer |
| Outdoor stage, ground rig in `follow.js`, instanced scatter, point process | field |
| Indicator chemistry (colour from pH via pKa, carbonate equilibrium) | exercise, Elodea |
| Class data in `api/` (schema-checked `data` kind, aggregate by class code, retention policy) | exercise |

## 4. Later: templates as phase presets

Advanced labs want distinct UX, but four separate wrappers would drift apart, which is the failure Architecture §6 warns about. Use **one `lab` wrapper on `lesson-shell.js`, with phases drawn from a fixed set**: design, bench (steps or goals), measure, analyze, critique, board, review. A template is a named preset of phases:

| Preset | Phases | Labs |
| --- | --- | --- |
| **Procedure** | bench (steps) → review | strawberry, gel, dpip |
| **Technique** | bench (goals) → review with pins | serial dilution, streak, owl |
| **Investigation** | design → bench → measure → analyze → critique → reveal | yeast, field, Daphnia, exercise |
| **Hypothesis** | board → bench → board verdicts | Meselson |

All presets share the record, the responses and the panels. The generator picks one of four names, and `Generator.md` §3 says the failure to watch for is a template the model never picks.

## 5. What already fits

* The scene contract (§2): field and body scale are new scenes, not a new contract.
* A level owns its clock (§3): Daphnia's specimen is "live, driven by state"; Meselson's "three ways to copy" is an explainer (it needs a branch selector or three explainers on one scene).
* Verbs posed from progress (§4) and prop state replayed from acts (§8): both are the precondition for review and run-100.
