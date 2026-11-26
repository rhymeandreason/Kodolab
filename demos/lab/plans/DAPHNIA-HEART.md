# Daphnia heart rate

* **The student learns:** an ectotherm's heart rate follows the temperature of its water, drugs shift it, and a count made by eye is itself a measurement with an error they can see.
* **The platform tests:** timed live input. The microscope view runs live, the student taps beats against a clock, and the taps are graded against a beat schedule the model knows exactly.

LabsWishlist #30 (first year, "Classic, D": levels B, M, rated for the heartbeat under the microscope). Design-mode notes are [DESIGN-MODE.md](DESIGN-MODE.md), cited as DM; its table already lists this lab's traps (individual variation, counting error, order effects).

## 1. The science

| Topic | What the lab claims | Check |
| --- | --- | --- |
| The animal | Daphnia (water flea): a freshwater branchiopod crustacean, 1 to 5 mm (D. magna adults the largest). Carapace transparent, so heart, gut, eye, brood pouch and beating legs are all visible alive | |
| The heart | A small oval sac on the dorsal side, just behind the head and above the gut, in front of the brood pouch. Open circulation: hemolymph enters through a pair of ostia, leaves forward; hemocytes are visible drifting | **source check**: heart size (~0.2 to 0.3 mm in an adult D. magna?) |
| Myogenic | The Daphnia heart is generally described as myogenic: the beat starts in the muscle itself, with no cardiac ganglion found. Decapod crustaceans (crab, lobster) are the classic neurogenic contrast, driven by a cardiac ganglion. It still responds to neurotransmitters and drugs | **source check**: primary source (Bekker and Krijgsman, 1951, is the usual citation) |
| Resting rate | ~200 to 300 bpm at room temperature (~20 °C); varies with size, age, brood and clone; juveniles often faster | **source check**: range for D. magna at 20 °C |
| Temperature | Ectotherm: body temperature equals the water's. Rate rises roughly exponentially from ~5 to ~25 °C, Q10 ~2 (published values run ~2 to 3). Above ~28 to 30 °C, irregular beats then decline; lethal in the low to mid 30s. Cold slows it a lot but it keeps beating near 0 °C | **source check**: Q10, upper limit, rate near 0 °C |
| Caffeine | Commonly raises rate, modestly (order 10 to 30%), dose-dependent; some studies find small or no effect, and high doses can lower it. Vertebrate mechanism (adenosine receptor block, PDE inhibition raising cAMP) is not established for Daphnia | **source check**: magnitude, concentrations used in class (mg/mL range?) |
| Ethanol | Lowers rate, dose-dependent; high doses cause irregular beats and arrest, largely reversible on washout | **source check**: magnitude at class concentrations (1 to 5%?) |
| Look-alikes | The thoracic legs beat a filtering rhythm at a similar rate (a few per second) and sit right under the heart. Counting legs instead of heart is the classic mistake | **source check**: leg-beat rate |
| Counting by eye | 300 bpm is 5 beats/s. Human tapping tops out near 5 to 7 taps/s, and following a visual rhythm that fast drops beats. Standard fixes: count for 10 s and multiply by 6 (or 15 s × 4), tally dots with a pencil without looking down, time a fixed number of beats, or film in slow motion on a phone and count the playback | **source check**: tapping ceiling |
| Lamp heat | A microscope lamp warms a small drop within minutes: a hidden confound, rate drifts up across a session | **source check**: °C per minute under a halogen vs LED lamp |
| Welfare | Daphnia are invertebrates outside most animal-research law (e.g. the UK covers vertebrates and cephalopods). Courses still discuss pain, stress, and returning animals to the culture. A sim can replace the drug arm entirely | **source check**: jurisdictions |

## 2. Student experience

| Phase | The student |
| --- | --- |
| Set up | Pipettes one Daphnia from the culture jar into a depression slide with a little pond water, adds a few cotton fibres (or a dab of petroleum jelly) to pen it, wicks off extra water |
| Find the heart | Stage on the stereo or compound scope at low power, focuses, finds the animal, moves to the heart. Must tell heart from legs and gut (a "point at the heart" check) |
| Baseline | Reads the drop temperature, counts beats in a timed window, three times. Enters each as bpm |
| Change | Puts the slide on a dish of ice water or warm water (or adds a drop of drug), waits to acclimate, re-reads temperature, counts again. Repeats across levels |
| Return | Moves the animal to a recovery dish (or back to the culture) |
| Results | Rate vs temperature (or dose), their counts beside the true rate, their own error, the class pool |
| Reflect | Q10 from their data, myogenic vs neurogenic, what they would change. Welfare prompt: was the drug arm worth doing on live animals? |

## 3. Live counting

**The input.** A tap is a timestamp: Space, any key, a click on a tap pad, or a touch on the tap pad. A count opens with Start (or the first tap, chosen in settings), runs a fixed window, and closes on its own. The eyepiece stays live throughout.

| Method | What the student does | Error it shows |
| --- | --- | --- |
| Tap each beat | Taps every beat for 10 or 15 s; bpm = taps × 60 / window | Missed beats at high rates, doubled taps, latency |
| Count and type | Counts silently (or tallies) over the window, types the number | Miscount, rounding, losing place |
| Time N beats | Starts a stopwatch, counts 20 beats, stops; bpm = 20 × 60 / t | Start/stop reaction time |
| Slow-motion replay | Records 5 s, counts the playback at ¼ speed | Little: the reference method |

**How the truth is known.** The heart's beat times are a schedule drawn from the model (§6), so for any window the lab knows exactly which beats happened. Each tap is matched to the nearest unmatched beat within a tolerance (~half an interbeat interval); leftovers are misses and extras.

| Measure | From | Shown as |
| --- | --- | --- |
| Count error | taps − true beats in window | "You counted 61, the heart beat 68" |
| Rate error | measured bpm − true mean bpm | signed %, and its bias across all counts |
| Misses, extras | unmatched beats, unmatched taps | marks on a beat strip |
| Latency | mean tap − beat offset | ms; constant latency costs nothing in a count |
| Rate dependence | error vs true rate across counts | the result: error grows as the heart speeds up |
| Window rounding | ×6 vs ×4 multiplier | ±6 or ±4 bpm resolution |

**The teachable result.** After the run, a beat strip: true beats as ticks, the student's taps below, misses red. Then counts vs truth with a y = x line. The message: their error is systematic (undercount at high rates), so it biases the Q10 they compute. That is the case for slow-motion or longer windows.

**Accessibility.** Fast tapping is a motor task, and the lab must not grade motor ability as biology.
* Any key, large touch pad, switch access (one key). No double-tap zoom on the pad (`touch-action: manipulation`).
* "Count and type" and "time N beats" need few taps; slow-motion replay needs none at full rate.
* Reduced motion: the animal's drift stops; the heart still beats (it is the measurement).
* Audio heartbeat cue: optional, labelled as changing the task (hearing a click is easier than seeing a beat).
* Safari: `pointerdown`, not `click` (click lags and merges fast taps); timestamps from `performance.now()`, never from a timer.

**Timing honesty.** Input latency (key to event, ~10 to 50 ms) is constant and cancels in a count. Frame drops do not: the beat is drawn from `φ(t)` at render time, and grading uses the schedule, never the frames. A hidden tab pauses rAF: pause the count and say so.

## 4. Experimental variables

| Variable | Levels | Acclimation | Notes |
| --- | --- | --- | --- |
| Temperature | ice dish (~5 °C), room (~20), warm (~30) water under the slide; a water bath on the bench for finer steps | ~2 to 5 min for the drop to settle, then the heart follows within a minute (**source check**) | Thermometer reads the dish, not the drop: the drop lags and the lamp warms it |
| Caffeine | 0 (vehicle), low, high | ~3 to 5 min uptake (**source check**) | Vehicle control is pond water |
| Ethanol | 0, 1%, 2%, 5% (**source check**) | ~2 to 5 min; washout reverses | High dose arrests: an ethics prompt |

**Design mode applies** (DM §8 table). Units are animals. Traps the model carries:
* Individual variation: three counts of one animal are not three replicates.
* Order effects: drug then temperature on one animal, carryover, stress over time.
* Counting error that grows with rate (§3).
* Lamp heat: rate drifts up with time on the stage, confounded with order.
* Unblinded counting: knowing the vial nudges counts (DM observer bias). Coded vials fix it.
* Optimum missed: warm-only designs never see the decline above ~28 °C.

## 5. Responses and interaction

| Input | Use | New to our labs? |
| --- | --- | --- |
| Click a prop | Pipette, slide, cotton, ice dish, dropper (as today, `interact.js`) | no |
| Pick a moving target | Draw up one Daphnia with the pipette from a jar of swimmers | **NEW** (moving pick) |
| Pan, objective, focus | Find the animal and the heart (`microscope.js` / `stereo.js`) | no |
| Point at a structure | "Click the heart": heart vs legs vs gut | partly (onion names cells) |
| Tap stream | The count: timestamps against a window | **NEW** |
| Start / stop a stopwatch | "Time N beats" method; the bench stopwatch | **NEW** (reaction time is data) |
| Type a number | Count or bpm into the data table | **NEW** in a lab (DM data entry) |
| Chase focus | Animal drifts or swims; refocus and re-centre while counting | **NEW** (live correction) |
| Wait by choice | Acclimation: the student decides when to count | **NEW** (timing as a choice; also STREAK-PLATE) |
| Record and replay | Slow-motion clip of the live view, counted at ¼ speed | **NEW** |
| Lamp brightness | Brighter is easier to see and heats the drop | partly (`microscope.js` has light) |

## 6. Model / state

**True rate** (bpm), per animal `i`:

`f(t) = f20ᵢ · Q10^((Tdrop(t) − 20)/10) · H(Tdrop) · D(dose(t)) · S(t)`

| Term | Meaning | Values |
| --- | --- | --- |
| `f20ᵢ` | Animal's rate at 20 °C | lognormal around ~250, sd ~10%, smaller animals faster (**source check**) |
| `Q10` | Temperature sensitivity | ~2 (2 to 3) (**source check**) |
| `H(T)` | Heat decline and arrhythmia above ~28 °C, arrest above ~33 | smooth fall-off (**source check**) |
| `D(dose)` | Drug factor, Hill curve | caffeine up to ~1.2 to 1.3, ethanol down to 0 (**source check**) |
| `dose(t)` | Internal dose, first-order uptake and washout | τ ~ minutes |
| `Tdrop(t)` | Drop temperature, first-order toward dish plus lamp heating | τ ~ 30 to 90 s; lamp adds ~°C over minutes (**source check**) |
| `S(t)` | Handling transient after pipetting, decays | small, **source check** whether up or down |

**Beat timing.** Phase `φ(t) = ∫ f dt / 60`; a beat when `φ` crosses an integer. Interbeat jitter: AR(1) noise on `f`, CV ~3 to 5% (**source check**). Under `H` or high ethanol, skipped beats at a rate that rises with dose. The schedule is generated ahead in chunks from the seed, so the live view and the grader read one list.

**Distraction.** Legs beat at their own rate (independent of the heart, also temperature-dependent) under the heart. The gut churns slowly; the eye twitches.

**Motion.** Animal pose: slow drift plus Poisson "kicks" (antennae strokes) that jump it sideways and out of focus. Rate set by restraint: free > cotton > petroleum jelly. Petroleum jelly holds best and carries a small stress term (**source check**). Drop evaporation slowly shrinks the water layer.

| State | Type | Notes |
| --- | --- | --- |
| `animals[i]` | `{ f20, size, legRate, seed }` | Drawn with `reseed('unit', id)` (DM) |
| `slide` | `{ animalId, restraint, waterUL, dish: 'ice'\|'room'\|'warm'\|'bath', dose: {drug: c} }` | |
| `Tdrop`, `dose`, `φ` | continuous, integrated | |
| `beats` | Float64 list of times | Truth, from seed |
| `counts` | `[{ method, t0, window, taps[], typed, Tread, trueBeats }]` | The student's data with its truth beside it |
| `lamp` | 0..1 | Heats `Tdrop` |
| `seed` | session int | |

**Replay rule.** `beats = schedule(animal, events, seed)`. Same events plus seed gives the same heart, so a slow-motion replay, Watch and grading agree. Taps are never part of the truth.

## 7. Zoom levels

| Level (scene) | Scale | Shows | Clock (Arch §3) | Holds |
| --- | --- | --- | --- | --- |
| Bench | 1 unit = 1 cm | Culture jar, slide, scopes, dishes, stopwatch | procedure | everything |
| Microscope field: whole animal | 1 unit = 1 µm, ~2 to 5 mm field (stereo, or compound at 4×) | Daphnia in the depression, legs beating, heart pulsing, drift and kicks | **live, driven by state** (`f(t)`, pose, focus); posable from `φ(t)` so replay and Watch work | `f`, `Tdrop`, pose |
| Microscope field: the heart | 1 unit = 1 µm, ~450 µm field (10× to 40×) | Heart filling and emptying, ostia, hemocytes pushed forward | **live, driven by state**; the counting view | `f`, beat list |
| Pacemaker cells | 1 unit = 1 µm, cell scale | Muscle cells' membrane potential drifting up to threshold, then contraction; warm makes the drift steeper | **explainer**, idealized: a generic myogenic pacemaker (ionic basis in Daphnia is not well characterised; it must say so) | `Tdrop` at entry |
| Myogenic vs neurogenic | diagram plus cell | Daphnia heart beside a crab heart with its cardiac ganglion | **explainer**, generic | none |
| Drug mechanism (optional) | 1 unit = 1 nm | Caffeine at an adenosine receptor, ethanol in a membrane | **explainer**, idealized and labelled vertebrate. Not justified for v1: the Daphnia mechanism is unknown, and showing one implies it is | none |

The temperature story is the one zoom earns: "why does warm water speed the beat" is pacemaker drift plus Q10 kinetics. Skip a molecule level unless the human wants the vertebrate comparison.

## 8. Props

| Prop | Status | Notes |
| --- | --- | --- |
| Compound microscope | exists: `microscope` | Lamp heat needs to reach state |
| Stereo microscope | exists: `stereoscope` | Ships with the fly pad; needs a slide on the stage |
| Slide | exists: `slide` | Flat only |
| Depression slide | **needed** (PropsWishlist, biology bench) | Well with a water meniscus, `setWater(µL)` |
| Coverslip | exists: `coverslip` | Optional over the well |
| Transfer pipette | exists: `pipette` | Needs a drawn-up animal in the tip |
| Daphnia | **needed** (PropsWishlist organisms pool) | Bench size (a speck) and a µm-scale specimen: carapace, eye, antennae, legs, gut, heart, brood pouch. `setBeat(φ)`, `setLegs(φ)` |
| Culture jar of Daphnia | partial: `jar` plus a swarm | Swimming specks; reuse fly swarm pattern |
| Cotton fibres | **needed** (cotton exists only as a flask plug) | A few strands in the well |
| Petroleum jelly | **needed** | Small tub and a dab |
| Petri dish | exists: `dish`, `dish60` | Ice or warm water under the slide; recovery dish |
| Ice bath | exists: `icebath` | Source of ice water |
| Water bath | exists: `waterbath` | Finer temperature steps |
| Thermometer | exists: `thermometer` | `setTemp` already |
| Dropper bottle | exists: `dropperbottle` | Caffeine, ethanol, vehicle; coded labels for blinding |
| Stopwatch | **needed** (PropsWishlist, measuring) | Handheld, start/stop/lap; `timer` exists but is a bench countdown |
| Tally counter (clicker) | **needed**, not on PropsWishlist | Optional physical stand-in for the tap pad |
| Filter paper | exists: `filterpaper` | Wick off water |
| Phone with slow-mo | **needed** (PropsWishlist has a phone adapter) | The replay method |

## 9. Verbs

| Verb | Typed by capability | Lays down |
| --- | --- | --- |
| `pickUp(pipette, culture, { target })` | pipette `draws`, culture `hasAnimals` | One animal into the tip; misses if it swims off |
| `release(pipette, slide)` | slide `hasWell` | Animal and water into the well |
| `restrain(slide, 'cotton'\|'jelly')` | `hasWell` | Restraint level |
| `wick(paper, slide)` | `absorbs` | Less water, less drift, faster evaporation |
| `stage(slide, scope)` | scope `hasStage` | Opens the eyepiece |
| `setDish(slide, dish)` | dish `holdsLiquid` with a temperature | `Tdrop` target |
| `dose(dropper, slide, drug)` | dropper `dispenses` | Uptake starts |
| `read(thermometer, dish)` | `measuresTemp` | A recorded temperature (the dish's) |
| `count(view, method, window)` | view `live` | A count record with its truth; outside the bench timeline, like onion's tally |
| `record(view, seconds)` / `replay(rate)` | view `live` | A clip of `φ` and pose, posed back at ¼ speed |
| `recover(pipette, slide, dish)` | | Animal to recovery |

From `hands.js`: `carry`, `dropIn`. From `core/tween.js`: `moveTo`, `wait`.

## 10. What this asks of the library and lab template

* **A live microscope specimen that is posable.** `microscope.js` owns the optics, the lab owns the specimen, and `onFrame` already runs every frame. Add the scene contract's `pose(t)` (Arch §2): the specimen is a function of `φ(t)` and pose, so live, replay and Watch share code. A moving specimen also needs focus as a function of the animal's depth, not one knob value.
* **A tap-stream input.** `createTapCounter({ keys, pad, window, onTap, onDone })` in the template: `pointerdown` and `keydown` timestamps from `performance.now()`, a visible window bar, auto-close, pause on `visibilitychange`. Generic for reaction time, metronome tasks, any "count while watching".
* **Grading against a schedule.** `matchTaps(taps, beats, tol)` returns hits, misses, extras, latency. Lives with the tap counter.
* **A count is data, not a step.** Like onion's tally, counting sits outside `rebuild()` (AddingALab §4): Watch plays the bench and a demo count, never fakes the student's. A step's answer can be `{ kind: 'taps', t0, window, taps: [...] }`, delta-coded ms.
* **Results panel: the student vs truth.** Beat strip (truth ticks, taps, misses), counts vs truth with y = x, error vs true rate, and rate vs temperature with their points and the true curve. Shared with DM's data panel; first lab where the panel shows the student's own measurement error.
* **Record and slow replay of a live level.** Store pose and `φ` samples (cheap), not frames; pose them back at any rate.
* **Seeded schedule in chunks.** Beat list generated ahead from `reseed('unit', id)` and events, so a redo of one count does not reshuffle the others (STREAK-PLATE's per-stroke seed rule).
* **Hidden-tab honesty.** The template pauses any live count when rAF stops and says why (memory: probe tabs are hidden, so test the counter by driving `matchTaps` directly).

## 11. Open questions

1. Scope: stereo (realistic for a whole Daphnia, 20 to 40×) or compound at 4× and 10× (what many courses use), or both?
2. Default method: tap each beat, or count and type? Which one is graded?
3. Drug arm: sim only (the welfare argument), or sim beside a real class's temperature arm?
4. Show the true rate during the lab, only after, or only in a reveal (DM)?
5. Audio heartbeat cue for accessibility: offer it, knowing it changes the task?
6. Molecule level for caffeine: skip, or show the vertebrate mechanism labelled as such?
7. Leg-beat distractor: always on, or a harder setting?
8. Lamp heat confound: on by default (realistic, surprising) or a design-mode trap only?
9. Class pool: pool counts or pool true rates? Pooling counts carries everyone's bias in.
10. Bench temperature control: dishes of ice and warm water (classic), or a water bath for a full curve?
