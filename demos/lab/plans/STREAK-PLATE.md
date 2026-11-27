# Streak plate and aseptic technique

* **The student learns:** a single colony comes from a single CFU, and dilution by streaking (plus clean hands, loop and air) is how you get one.
* **The platform tests:** a gesture as the answer. A drawn path on the agar is the input, technique is graded from it, and the plate that grows is a pure function of that path plus a seed.

## 1. The science

| Topic | What the lab claims | Check |
| --- | --- | --- |
| Why streaking isolates | Each pass drags a shrinking number of cells into fresh agar. By the last quadrant cells land far enough apart (more than ~1 to 2 mm) that each grows into a separate colony | |
| One colony, one CFU | A colony is the clone of one colony-forming unit: a single cell, or a pair, chain or clump that landed together. Say CFU, not cell | |
| Cells per loopful | Overnight E. coli broth ~10⁹ cells/mL; a 1 µL loop carries ~10⁶. A touch from a colony picks up ~10⁶ to 10⁸ | **source check**: orders of magnitude only |
| Dilution per quadrant | Roughly 10× to 100× per quadrant with 2 to 3 crossings into the previous one | **source check** |
| Loop sterilisation | Nichrome loop held in the hottest part of a blue Bunsen flame (just above the inner cone) until the wire glows red along its length, a few seconds. Heat the shaft first, then move to the loop, so a loaded loop does not spatter live cells | **source check**: wire temperature (~800 °C plus) and dwell time |
| Cooling | A red-hot loop kills the cells it touches and sizzles on agar. Cool ~10 to 20 s in air, or touch sterile agar at the plate edge first | **source check**: seconds, and the kill temperature (~60 to 70 °C for vegetative cells) |
| Contamination sources | Airborne fallout (fungal spores, Bacillus, skin flakes), breath and talking (oral and skin flora: Staphylococcus, Streptococcus, Micrococcus), lid face down on the bench, loop or plate touching the bench, unflamed tube mouth | |
| Working near the flame | Commonly taught: the flame's updraft keeps fallout off the open plate. Evidence for a sterile zone is thin; teach it as reducing exposure, with lid-as-shield and short open time doing most of the work | **source check**: present as practice, not proven physics |
| Inverted incubation | Agar side up so condensation from the lid cannot drip onto the surface and spread colonies together; also slows drying. Label the base, since lids get swapped | |
| Time and temperature | E. coli at 37 °C: visible colonies in ~12 to 18 h (doubling ~20 to 30 min in rich medium, after a lag). M. luteus: slower, 24 to 48 h at 30 °C | **source check**: M. luteus timing |
| Telling organisms apart | Colony morphology: colour, form, margin, elevation, size, opacity, sheen | |

**Teaching pair (proposed): Micrococcus luteus (yellow, Gram-positive cocci) + Serratia marcescens (red, Gram-negative rods), 30 °C, 24 to 48 h.**
* Colour does the identification at a glance, and the pair splits cleanly on a Gram stain (follow-on below).
* Serratia's red pigment (prodigiosin) is strongest at 25 to 30 °C and fades at 37 °C: incubate at 30 °C, and that is a good question for the student. **source check**.
* BSL: M. luteus is BSL-1. S. marcescens is BSL-1 in most catalogs but an opportunistic pathogen; some schools treat it as BSL-2 or avoid it. **source check**. Fallback pair: E. coli K-12 (cream, BSL-1, 37 °C) + M. luteus (yellow), at 30 °C so both grow.
* Contaminants to model: a mould (fuzzy, spreads, airborne, lands anywhere) and a skin coccus (small white colony, lands along the streak or near where breath fell).

## 2. Student experience

| Phase | The student |
| --- | --- |
| Set up | Disinfects the bench, lights the Bunsen to a blue flame, labels the plate base (initials, date, organism, temperature) |
| Load | Flames and cools the loop, opens the mixed culture (flames the tube mouth if broth), picks up a loopful, re-flames the tube mouth, closes it |
| Streak 1 to 4 | Lifts the lid as a shield, draws quadrant 1; closes or holds the lid; flames and cools; turns the plate ~90°; draws quadrant 2 starting from the end of 1; repeats for 3 and 4; never re-enters 1 in the last pass |
| Finish | Flames the loop before setting it down, closes the plate, inverts it, places it in the incubator, sets 30 °C |
| Incubate | Time-lapse (scrubbable): colonies come up, density reads from Q1 (smear) to Q4 (isolated) |
| Judge | Says what they got (isolated / smear / contaminated), points to one isolated colony of each organism, reads the technique feedback, may re-streak |

## 3. The gesture

**Drawing.** Plate seen top-down (or ~60° tilt) filling the stage. Pointer down on the agar = loop touches; drag = streak; pointer up = loop lifts. The loop prop follows the pointer at the agar plane. Quadrant guides faint on a first run, off on a re-streak (open question).

**Sampled per stroke:** `{ x, z (mm, plate frame), t (ms), p (0..1 pressure stand-in) }`.

| Measure | From | Used for |
| --- | --- | --- |
| Coverage per quadrant | Stroke area (path × contact width ~1.5 mm, **check**) inside each 90° sector | Too little = few cells spread; too much = runs into other quadrants |
| Overlap with previous quadrant | Crossings of the previous quadrant's deposit grid | 2 to 3 crossings ideal; 0 = no cells carried; many = no dilution |
| Passes | Count of near-parallel back-and-forth runs | Feedback only |
| Return to Q1 | Last quadrant's path entering Q1 deposit | The classic error: Q4 re-loaded, no isolation |
| Speed | ds/dt | Very fast = gouge or skip; very slow = heavy deposit |
| Pressure stand-in | `PointerEvent.pressure` (pen, touch), Safari `webkitForce` on Mac trackpads, else speed plus angle | Gouging |
| Plate rotation between quadrants | Plate yaw at stroke start | Feedback only (right-handed comfort) |

**Deposition model (the core).** Loop carries `N` cells (by organism).
* Along a contact segment `ds`: deposit `dN = α·N·ds`, spread over the contact width on the grid. Load decays as `e^(−αs)`.
* Crossing deposited cells at density `ρ`: pick up `β·ρ·w·ds`, minus what the next `ds` puts back.
* Flaming sets `N = 0`. A loop above the kill temperature kills what it picks up or touches (survival `s(T)`, 0 when hot, 1 when cool).
* α, β tuned once so a textbook streak gives tens of isolated colonies in Q4 and a careless one gives none; tune result pasted as constants (AddingALab §6, run-once rule).

## 4. Technique errors and their outcomes

| Error | Detected by | What grows | Feedback says |
| --- | --- | --- | --- |
| No flame between quadrants | No `flame` event between strokes of Qn and Qn+1 | Every quadrant dense, no isolation | The loop still held cells from the last quadrant, so nothing diluted |
| Hot loop on culture | `pick` while `T > T_kill` | Nothing, or a few colonies (sizzle shown) | Heat killed the cells you picked up |
| Hot loop on agar | Stroke start while hot | Gap at the start of that quadrant, small melt scar | Cells died at the contact; let it cool or touch the edge first |
| Too few crossings | 0 crossings into Qn−1 | Qn and later empty | You never dragged cells out of the last quadrant |
| Too many crossings / re-entering Q1 | Crossing count, Q1 hit in Q4 | Q4 dense or smeared | Q4 picked up a full load again |
| Gouging | Pressure or speed spike, path leaving agar | Growth in a furrow, ragged line, agar torn | Glide flat; the loop rides on the surface |
| Lid off too long / lid face down | Open time × open angle; lid placement | Random contaminants (mould, cocci) anywhere | Open time is exposure; keep the lid over the plate |
| Breathing over the open plate | Camera (the student's head) close over open plate, or talking prompt | Contaminants clustered near the centre | Breath carries mouth and skin bacteria |
| Unflamed tube mouth / loop touched bench | Missing event / loop contact with bench | Contaminants along the streak | The loop carried bench or air microbes into the streak |
| Not inverted | `invert` missing before `incubate` | Colonies run together where drops fell | Condensation dripped on the agar |
| Label on lid / missing | Label face, label present | Same plate; flagged at judging | Lids get swapped; label the base |
| Wrong temperature (37 °C) | Incubator setpoint | Serratia pale or white | Prodigiosin is made at lower temperature |

## 5. Responses and interaction

| Input | Use | New to our labs? |
| --- | --- | --- |
| Click a prop | Light burner, pick up loop, open tube, label, incubate (as today, `interact.js`) | no |
| Draw on a surface | The streak | **NEW** |
| Hold in a zone | Loop in flame: hold until red along its length (the glow is the meter) | **NEW** (duration as answer) |
| Wait by choice | Cool-down: the student decides when to touch agar; a heat shimmer fades | **NEW** (timing) |
| Lid angle | Drag or scroll sets lid lift 0 to 1; shown shielding the plate | **NEW** (continuous prop pose) |
| Rotate the plate | Q/E keys, or two-finger twist on touch, or a rim handle | **NEW** |
| Camera as head | Leaning in over an open plate counts as breath | **NEW**, optional |
| Type a label | Marker on the base: picks fields or types initials | **NEW** (text on a prop) |
| Point at a colony | Judging: click an isolated colony of each colour | partly (click on instanced sub-object) |
| Graded choice | "Isolated / smear / contaminated" | no |

Mouse: left-drag draws only when the pointer starts on the agar and the loop is loaded; orbit on right-drag or off the plate. Touch: one finger draws, two fingers pan/rotate. Laptop trackpad is the main target.

## 6. Model / state

| Quantity | Type | Notes |
| --- | --- | --- |
| `burner` | off / yellow / blue | Flame colour from `setAir` |
| `loop` | `{ N: {org: count}, T °C, clean }` | `T` decays `T_amb + ΔT·e^(−t/τ)`, τ **check** |
| `lid` | 0..1, and `openSeconds`, `faceDown` | Exposure integrates angle × time |
| `grid` | Float32, 0.25 mm cells over a 90 mm plate (~340², ~115 k) per organism | Deposited CFU density |
| `events` | ordered list (below) | The recording |
| `contam` | list `{ kind, x, z, t }` | Poisson from exposure, breath, loop-touch events |
| `colonies` | list `{ x, z, org, r(t), mergedWith }` | Derived, never stored as truth |
| `incubation` | `{ hours, °C, inverted }` | |
| `seed` | int per session | |

* **CFUs from the grid:** Poisson sample per cell, seeded. Above a density threshold the cell is confluent growth (a smear texture), not individual colonies.
* **Growth:** `r(t)` = lag, then near-linear radial growth to a cap, per organism and temperature (pigment by temperature for Serratia). Crowded colonies grow smaller (shared nutrient).
* **Merging:** discs that touch union-find into one irregular blob; that blob reads as a smear.
* **Replay rule:** `plate = grow(deposit(events), contam(events, seed), incubation, t)`. Same events plus seed gives the same plate, so rebuild, Watch and a still bake all agree (AddingALab §4 rules 1 to 3, 5).

## 7. Zoom levels

| Level (scene) | Scale | Shows | Clock (Arch §3) | Holds |
| --- | --- | --- | --- | --- |
| Bench | 1 unit = 1 cm | Plate, burner, loop, culture, incubator | procedure | everything |
| Loop on agar | 1 unit = 1 µm, ~200 µm field | The wire, its film of culture thinning, cells left in the wet track; a hot loop meeting cells | **live, driven by state** while drawing (`N`, `T`, local `ρ`); **synced** to stroke time in Watch | `N`, `T`, density under the loop |
| Plate under the stereo scope | 1 unit = 1 mm | Colony morphology, merged vs isolated, the contaminant's fuzz | **synced** to incubation `t` | colonies |
| One CFU becomes a colony | log zoom, 1 µm to 1 mm | One cell dividing, microcolony, visible colony at ~10⁸ cells (**check**) | **explainer**, holds the colony the student clicked (organism, hours) | `org`, `hours`, neighbours (shows a merge if it had one) |
| Why each quadrant dilutes | the plate as a diagram | The student's own per-quadrant loop loads and deposits, counted down | **explainer**, holds the student's grid | per-quadrant counts |
| Why a hot loop kills (optional) | 1 nm | Proteins unfolding, membrane failing | **explainer**, idealized (declares it) | none |

## 8. Props

| Prop | Status | Notes |
| --- | --- | --- |
| Agar plate | exists: `agarplate` (`makeAgarPlate`, culture.js) | **Needs:** colony list input `{x, z, r, color, form}`, confluent-growth texture from the grid, gouge and melt decals, condensation on lid, base label, colony picking. `setLid` exists but only one pose; needs shield angle |
| Streak plate (reference) | exists: `streakplate` | Fixed four-line pattern; becomes the Watch demo once driven by a recorded path |
| Inoculating loop, plastic | exists: `loop` (tools.js) | Disposable; no flaming |
| Inoculating loop, nichrome | **needed** | Metal wire in a handle; `setHeat(0..1)` red glow, `setFill(f)` the film |
| Bunsen burner | exists: `bunsen` | Needs an anchor for the inner-cone tip (hottest zone); `flameTip` exists |
| Alcohol lamp | exists: `alcohollamp` | Alternative heat source |
| Micro-incinerator | **needed** (optional) | Modern alternative to the open flame |
| Culture tube | exists: `tube` / `tube25` | Needs a cap and a cloudy two-organism broth |
| Mixed-culture source plate | exists via `makeAgarPlate` | Needs two colony colours |
| Tool holder | exists: `toolholder` | |
| Marker | exists: `marker` | Needs writing on a prop |
| Incubator | exists: `incubator` | `setScreen({ temp, setpoint })` already |
| Spray bottle, wipes, gloves, goggles | exist: `spraybottle`, `wipesbox`, `glove`, `goggles` | Set-up step |
| Waste bin | exists: `wastebin` | |
| Stereo microscope | exists: `stereoscope` | Plate level |
| Lab timer | exists: `timer` | Incubation clock |
| Work mat | exists: `workmat` | |

## 9. Verbs

| Verb | Typed by capability | Lays down |
| --- | --- | --- |
| `flame(tool, burner, { dwell })` | tool `sterilizable`, burner `flame` | Heat ramp, `N = 0`, `T` to max; spatter flag if loaded and straight into the cone |
| `cool(tool, { seconds } \| { touch: plate })` | `sterilizable` | `T` decay |
| `flameMouth(tube, burner)` | `hasMouth` | Event only |
| `pick(tool, source)` | tool `carriesInoculum`, source `hasCulture` | Load `N` by organism, killed if hot |
| `streak(tool, plate, path)` | tool `carriesInoculum`, plate `drawableSurface` | Deposition along the path, timed by its own samples |
| `openLid(plate, angle)` / `closeLid` | `hasLid` | Exposure integration starts and stops |
| `rotate(plate, deg)` | `canRotate` | Plate yaw |
| `label(marker, plate, fields, face)` | marker `writes`, plate `writable` | Base or lid label |
| `invert(plate)` | `canInvert` | |
| `incubate(plates, incubator, hours, °C)` | `holdsPlates` | Time-lapse; growth is a function of `t` |
| `discard(tool, bin)` | | Existing `dropIn` |

From `verbs.js`: `move`, `discard`. From `core/tween.js`: `moveTo`, `anim`, `wait`.

## 10. What this asks of the library and the lab template

* **Path input on a prop surface.** `interact.js` is click-only. Add `createDraw(stage, { surface, bounds, enabled, onSample, onStroke })`: raycast to a prop's declared surface (`anchors.floor` plane plus a radius), pointer capture, suspends orbit and hover lift while drawing, emits samples in the prop's frame. A prop declares `drawableSurface`.
* **A recorded gesture in the lab data format.** A step's answer can be `{ kind: 'gesture', strokes: [[x, z, t, p], ...] }`, quantized (0.1 mm, 10 ms) and delta-coded. `rebuild()` replays strokes like clicks (instantly), so the student's log of clicks generalises to a log of events with payloads.
* **Seeding.** The lesson reseeds per click; a gesture step needs a seed per stroke, derived from session seed plus stroke index, so redrawing quadrant 3 does not reshuffle quadrant 1's colonies.
* **Watch mode plays a demo streak.** A reference path is data (in the lab folder, recorded once by the human drawing it); Watch moves the loop along it in real time and the plate grows from it. Also a replay of the student's own strokes beside the reference.
* **Grading feedback UI.** A plate overlay: quadrant sectors, the path coloured by loop load, crossing marks, and pinned short notes at error points ("re-entered Q1 here"). A results card with the technique checklist and the outcome judgement. Belongs in the lab template, reusable by any gesture lab (swabbing a lawn, pipetting, spreading).
* **Time as an answer.** A hold-to-heat and choose-when-to-touch pattern, generic: a prop state that ramps while held and decays when released, with a threshold the verb checks.
* **Instanced colonies.** Hundreds of colonies plus a confluent texture, posed from `t` without rebuild (scrubbing). Shared by Antibiotic disks.
* **Run-once tuning.** α, β and the contact width fitted to "good streak gives 20 to 80 isolated colonies in Q4", pasted as constants.

**Follow-ons.**
* **Gram stain:** a natural last step ("pick one isolated colony"), ending in a handoff. The smear, stain sequence and microscope belong in their own Gram stain lab (LabsWishlist lists it); this lab passes the picked colony's organism. Recommend: separate lab, linked.
* **Kirby-Bauer (Antibiotic disks):** its own launch lab. Different gesture (swab a lawn in three directions, place disks) and different science (diffusion, zones). It reuses this lab's deposition grid, colony renderer and `drawableSurface`, so build streak first and Antibiotic disks proves the reuse.

## 11. Open questions

1. Loop: nichrome plus Bunsen (classic, teaches flaming), disposable plastic (what many labs do now: new loop or a fresh side per quadrant, no flame), or both as a teacher option?
2. Organism pair: M. luteus + S. marcescens (colour, Gram split), or E. coli K-12 + M. luteus (stricter BSL-1)?
3. Pressure stand-in: Safari `webkitForce` on Mac trackpads, speed only, or a held key for "pressing"?
4. Breath via camera proximity: clever or confusing? Alternative: a one-off prompt ("you sneezed").
5. Quadrant guides: always, first run only, or never?
6. Plate rotation: the student rotates the plate (realistic) or the view does?
7. Grading: a score, or a checklist plus the plate as the verdict?
8. Draw view: straight top-down, or the angled bench view with the hand?
9. Safety content (spattering a loaded loop, open flame near ethanol spray): in this lab or a general safety card?
10. Should the student re-streak from their own plate for a pure culture (a second plate), or stop at judging?
