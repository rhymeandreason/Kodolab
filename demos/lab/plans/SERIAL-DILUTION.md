# Serial Dilution and Plate Count

**Student learns:** turn a culture too dense to count into a plate you can count, then work back to CFU/mL, and see why one sloppy transfer three tubes back moves the answer by 10×.
**Platform test:** our first lab with no single right path. The procedure is a record the student writes, outcomes are computed from it, and a review replays it to find the first mistake. The reference lab for mistakes that carry forward.

---

## 2. The science

| Idea | What the sim holds to | Check |
| --- | --- | --- |
| Dilution factor of one step | `v / (v + V_diluent)`: 100 µL into 900 µL = 1/10; 1 mL into 9 mL = 1/10 | |
| Total dilution | product of the steps: three 1/10 steps = 10⁻³ | |
| Plated volume | spreading 0.1 mL adds one more 10× to the plate's dilution | |
| Back-calculation | CFU/mL = colonies / (total dilution × mL plated). 200 colonies from 0.1 mL of 10⁻⁶ = 2.0 × 10⁹ CFU/mL | |
| CFU, not cells | a colony comes from one viable unit: a single cell, a pair, a chain or a clump. Dead and non-culturable cells give nothing, so a plate count is lower than a microscope or OD count | |
| Chains and clumps | E. coli: mostly single cells and pairs. Yogurt cultures (S. thermophilus, Lactobacillus) grow in chains, so CFU ≪ cells | source check |
| Countable range | 30 to 300 colonies on a 90 to 100 mm plate. Above 300: colonies touch and merge, compete for nutrients, and are hard to count, so counts run low. Below 30: Poisson error is large and one stray contaminant matters | some methods use 25 to 250 (FDA BAM); source check |
| Counting error | colonies on a plate are a Poisson sample: SD ≈ √N. 30 colonies ±18%; 300 colonies ±6% | |
| Overnight E. coli titre | ~1 to 5 × 10⁹ CFU/mL in LB at 37 °C, shaking, strain dependent | source check |
| Other samples | live-culture yogurt ~10⁸ CFU/g or more at manufacture; pond water 10³ to 10⁶ CFU/mL, very variable | source check both |
| Pipetting error | a calibrated P200/P1000 is within ~1% (maker spec). Student error is larger: plunging to the second stop on the draw (overdraws), drawing too fast (bubbles), tip not under the surface (air), wrong pipette for the volume (P1000 at 10 µL) | source check numbers |
| Error compounds | each transfer's relative error multiplies down the series; six 5% errors give ~12% (in quadrature) on the last tube | |
| Mixing | cells dispensed into a blank stay as a plume until mixed (pipette up and down, vortex, flick). An unmixed transfer can carry far more or far fewer cells than intended, unpredictably | model, not measured |
| Tip changes and carryover | a reused tip carries a film from the last, 10× denser tube. Small when moving one tube forward; large if the tip last touched the stock and goes to a late tube | carryover volume (~0.5 to 2 µL?) needs a source |
| Spreading | ≤0.1 to 0.2 mL soaks into a standard plate; more runs and smears. A flamed glass spreader must cool or it kills cells | source check |
| Incubation | E. coli on LB at 37 °C, 18 to 24 h, plates inverted so condensation does not drip and smear colonies. Too short: colonies too small to see. Too long: they merge | source check colony size (~1 to 3 mm at 24 h?) |
| Reporting | two significant figures, scientific notation; average duplicate plates in range | rules for two dilutions both in range: source check |

## 3. Student experience

| Phase | The student |
| --- | --- |
| **Plan** | reads a sample card (culture, rough titre "about 10⁹"), picks how many tubes and which to plate, and predicts which plate will land in 30 to 300. The plan is saved as their intended record |
| **Set up** | labels tubes with the marker, fills blanks with saline (or takes pre-filled blanks, open question) |
| **Dilute** | free bench: dial a pipette, take a tip, draw, dispense, mix, eject, in any order. Nothing stops a mistake |
| **Plate** | chooses tubes and volume, pipettes onto agar, flames or takes a spreader, spreads, lids, labels |
| **Incubate** | sets hours and temperature, inverts or not; a time-lapse grows colonies |
| **Count** | picks a plate, marks colonies on the light box, or calls it TNTC / too few |
| **Calculate** | enters dilution, volume plated and CFU/mL, in their own working |
| **Review** | "Where did it go wrong?": the record replayed beside the plan, first divergence marked, counterfactual plates |

## 4. Mistakes the sim allows

| Mistake | Propagates as | Plate shows | Review says |
| --- | --- | --- | --- |
| Wrong transfer volume (10 µL for 100) | that step 1/91, every later tube ~9× low | countable plate shifts one tube earlier; planned one sparse | names the step, shows the dial reading, and that the arithmetic can still be right if it uses the recorded volume |
| Wrong diluent volume | same, either direction | same | same |
| Skipped mix | aliquot × unknown factor; all later tubes inherit it | plates off by a factor no arithmetic can recover; duplicates disagree | "mix" missing at tube 3; replays with the mix to show the plate it would have given |
| Reused tip | carryover film added to the next tube | usually small; large if the tip came from the stock | carryover in cells, against what the tube should hold |
| Wrong tube (2 → 4, skipping 3) | tube 4 is 10× dense, so are all after | TNTC where 200 was planned | divergence at the transfer; label vs contents |
| Second stop on the draw | each draw overfilled by a few % | subtle; counts slightly high | shown only if it moved the answer past √N |
| Plating wrong volume (1 mL, or 10 µL) | 1 mL: runs, smears. 10 µL: 10× fewer, noisier | streaks and merged blobs; or a sparse plate | ties the plate's look to the volume |
| Hot spreader | kills a fraction of cells | low count, sometimes a dead arc | flame-to-spread time from the record |
| Poor spread | cells clustered | merged colonies, undercount | heatmap of where cells landed |
| Too short / too long incubation | none upstream | tiny colonies missed, or merged | hours in the record vs colony size |
| Plate not inverted | condensation drip | smeared tracks | |
| Contamination (open lid, unflamed) | stray CFU | a colony of a different shape | which ones are not E. coli |
| Counting a TNTC or <30 plate | none | | why that plate is out of range |
| Miscount (double, missed) | none | | sim knows every colony: missed and double-marked shown on the plate |
| Arithmetic: forgot plated volume | answer 10× low | | the missing factor, in their own working |
| Arithmetic: wrong tube's dilution, exponent off by one, × instead of ÷ | 10× to 10¹⁸ off | | which term, checked against their record, not the protocol |

**Two kinds of error, kept separate in the review:** *recorded* (volumes, tubes: the arithmetic can correct for them) and *hidden* (unmixed, carryover, pipetting noise: nothing on paper can). The second kind is the lesson.

## 5. The record and the review

**The record is the lab.** Every student action is one entry, the same format a lab author writes the intended protocol in.

```js
{ id: 'e17', verb: 'transfer', args: { pip: 'P200', from: 't2', to: 't3', uL: 100, stop: 1 }, tip: 'tip4' }
{ id: 'e18', verb: 'mix',      args: { tube: 't3', how: 'pipette', n: 5 } }
```

* **Outcome = fold(state₀, record).** Each verb is `(state, args, rng) → state`, pure. The bench animation is a separate projection of the same entry.
* **Recorded vs actual.** An entry stores what the student set (dial 100 µL). The verb draws what really happened (98.4 µL) from its own seeded stream. The arithmetic is graded against recorded, the plate is drawn from actual.
* **One seed per entry, keyed by `id`.** Editing entry 7 leaves every other entry's draws unchanged (common random numbers), so a counterfactual changes only what the fix changes.
* **Replay** is rebuild() over the record: scrub to entry k, bench and every level pose from the state after k.

**"Where did it go wrong?"**
1. Align the student's record to the intended one by *effect*, not by index: per tube, nominal dilution and contents; per plate, source and volume. Extra or out-of-order clicks do not count as divergence if the tube ends right.
2. Mark the first entry whose effect differs from the plan (beyond pipetting tolerance).
3. **Counterfactual:** swap that entry for the intended one, re-fold, show the plate it would have made beside theirs. Repeat for each divergence, ranked by how far each moved the final count.
4. Scrub the record as a timeline with the marked entries as pins; each pin opens the tube level at that moment.
5. Then the arithmetic: their working, term by term, against their own record.

## 6. Responses and interaction

| Input | How | New? |
| --- | --- | --- |
| Pick a pipette (P20 / P200 / P1000) | click it on the stand | exists (gel, ecoli) |
| **Set volume on the dial** | drag or arrow keys on the pipette's readout; out-of-range clamps like the real one | **NEW** |
| **Plunger stop** | hold to first stop vs push through to second; draw and dispense separately | **NEW** (today one click draws) |
| Choose source and target | click a tube while holding a loaded pipette; any tube is legal | **NEW** as free choice (today the step fixes it) |
| Mix | pipette up/down (count), vortex, flick | partly new: vortex prop exists, not driven |
| Tip on / eject | click tip box / bin | exists (`hands.js`) |
| Label | marker on tube or plate, from a short list | **NEW** |
| Spread | drag the spreader around the plate, or turntable spin; drag path sets spread quality | **NEW** |
| Incubate | hours slider and temperature on the incubator screen; invert toggle | slider new for a bench prop |
| **Count colonies** | click each colony on the light box; marker dot drawn; tally shows; "TNTC" / "too few" buttons | click-to-count exists (onion, fly, mendel); marking on a plate new |
| **Enter the calculation** | number fields with exponent entry (2.0 × 10⁹), plus a working line: colonies, dilution, mL | **NEW**: no lab takes typed numbers |
| Plan | pick tubes to plate on a dilution strip; predict counts | **NEW** |
| Review | scrub record, click pins, toggle "fix this" | **NEW** |

## 7. Model / state

Named quantities (Architecture §2), all in `S`, all from the record:

| Name | What |
| --- | --- |
| `titre` | true CFU/mL of the stock, drawn per session: lognormal around the sample card's value |
| `clump` | unit-size distribution (E. coli ~ singles and pairs; yogurt chains) |
| `viable` | fraction of units that can form a colony |
| `tubes[id]` | `{ vol µL, N units (integer), mixed 0..1, label }` |
| `tips[id]` | `{ film µL, lastN density }` for carryover |
| `plates[id]` | `{ source, vol, cells: [{x,y}], spread, killed, hours, inverted, contaminants }` |
| `counts[id]` | the student's marks |
| `calc` | the student's working |

* **Tubes hold integer units, not concentrations.** Drawing `v` from a mixed tube of `V` holding `N` is Binomial(N, v/V) (normal approx while N is huge). Poisson error on the plate falls out of sampling; no √N is typed.
* **Unmixed draw:** multiply the binomial `p` by a factor from a wide lognormal; the tube's `mixed` value scales the spread. Flag as a model.
* **Pipetting:** actual = dial × (1 + bias(stop, pipette range) + ε), ε ~ N(0, σ by technique).
* **Plate:** each plated unit gets a position (spread quality sets clustering), survives the spreader temperature, grows to radius r(hours). Overlapping colonies merge into one visible blob. **The 300 ceiling emerges from the geometry**, not a rule; test that it lands near 300 on a 90 mm plate.
* **Seeds:** session seed → `titre`, `clump`; entry seed `(session, entry.id)` → every draw that entry makes. Restart = new session.

## 8. Zoom levels

| Level | Scale | Shows | Clock (Architecture §3) | Explainers |
| --- | --- | --- | --- | --- |
| **Bench** | cm | tubes, pipettes, plates, incubator | the procedure | |
| **Inside a tube** | µm: a 100 µm cube = 1 nL | cells in a fixed volume. 10⁹/mL gives ~1000 in the cube; 10⁻³ gives ~1. Thins tube to tube; unmixed shows a plume | live, driven by state (selected tube's `N`, `mixed`) | **Why mix:** a dispensed drop sitting as a plume, then mixing. Holds the tube and its `mixed` at entry. **Where carryover comes from:** film on a tip. Generic |
| **Plate surface** | mm (not on README's zoom ladder: add, or call it bench close-up) | where cells landed, colonies growing, touching, merging | synced to incubation hours | **Why 30 to 300:** two cells land close, grow into one blob; the same plate at 50 and 2000. Holds this plate's cell positions |
| **One colony** | µm → mm | one cell dividing (~20 min doubling in LB, 37 °C, source check) to ~10⁸ cells you can see (source check) | explainer, own clock in hours | **One colony, one CFU:** a pair landing together still makes one colony. Holds `clump` at entry. Reuses `ecoli/cell.js` look |

The review drives the bench and tube levels from the record's playhead, so a pin opens the tube as it was then.

## 9. Props

| Prop | `catalog.js` key | Notes |
| --- | --- | --- |
| Micropipette P20 / P200 / P1000 | `micropipette` | has `setVolume`, `setPlunger`; needs a readable dial face and input |
| Tip box | `tipbox` | per-size tips (PropsWishlist lists 10/200/1000 boxes) |
| Pipette stand | `pipettestand`, `pipetterack` | |
| Microtube 1.5 mL (blanks) | `microtube` | if 900 µL blanks |
| Test tube (9 mL blanks) | `tube`, `tube10` | if 9 mL blanks |
| Microtube rack | `blockrack` | |
| Test-tube rack | `rack` | |
| Overnight culture | `erlenmeyer125`, `conical15` | "culture tube with cap" is on PropsWishlist, needed for the classic look |
| Saline bottle | `reagentbottle` | |
| Agar plate | `agarplate`, `agarplate60` | needs count-driven colony positions, growth radius, merging, contaminant morphology, lid label |
| Spreader | `spreader`, `hockeystick` | glass one needs a heat state |
| Ethanol for flaming | `beaker50`, `washethanol` | |
| Bunsen / alcohol lamp | `bunsen`, `alcohollamp` | |
| Turntable | needed | spreading |
| Vortex | `vortex` | has `seat(tube)` |
| Incubator | `incubator` | `setScreen({ temp, setpoint })` |
| Marker | `marker` | labels and colony dots |
| Waste bin | `wastebin` | tips |
| Timer | `timer` | |
| Colony counter / light box | needed | backlit grid, magnifier; light box is on PropsWishlist |
| Tally counter | needed | small |
| Bench card | `benchcard` | the student's plan |

## 10. Verbs

Typed by capability (Architecture §4). Each writes one record entry.

| Verb | Accepts | Effect on state |
| --- | --- | --- |
| `setVolume(pip, µL)` | `dial` | nominal volume |
| `takeTip(pip)` / `ejectTip(pip)` | `acceptsTip` | tip id; clears film |
| `draw(pip, from, stop)` | `acceptsTip` + `holdsLiquid` | binomial units into tip |
| `dispense(pip, into, stop)` | same | units into tube; `mixed` drops |
| `transfer(pip, from, to, µL)` | composite of the two | |
| `mix(tube, how, n)` | `holdsLiquid` | `mixed` → 1 by how and n |
| `label(item, text)` | `labelable` | |
| `flame(tool)` / `dip(tool, ethanol)` | `heatable` | tool temperature, cools with time |
| `spread(plate, tool, path)` | `spreadable` | cell positions, kill fraction |
| `lid(plate, open)` | `hasLid` | contamination exposure time |
| `incubate(plates, hours, °C, inverted)` | `incubates` | growth; a `wait` time-lapse |
| `count(plate)` | `countable` | opens the count panel (off-bench step) |

Built from `hands.js` (`takeTip`, `pipetteDraw`, `pipetteDispense`, `ejectTip`, `carry`) and `core/tween.js`; `core/liquid.js` shows the tube level.

## 11. What this asks of the library and the lab template

* **Open procedure.** Today `createLesson` steps are a fixed list with `isDone`. Needed: phases as *goals* checked against the record ("every planned tube made", "≥1 plate in incubator"), and a free bench inside a phase.
* **Record as the lab data format.** The intended protocol and the student's run are the same schema. Watch mode plays the intended record; hands-on writes a new one. An authored lab becomes: props, levels, state, an intended record, goals.
* **Verbs as pure state functions plus a pose.** `hands.js` helpers animate; they need a split into `apply(state, args, rng)` and `pose(entry, k)` so replay and counterfactuals run without animation.
* **Per-entry seeding.** `rand()` reseeds per click today; key it by entry id, not position.
* **Replay and counterfactual API.** `fold(record, upTo)`, `withEntry(record, id, replacement)`, an effect-based aligner.
* **Recorded vs actual** fields on every quantity a verb touches.
* **Review template.** A record timeline with pins, side-by-side plates (yours, plan, fix-this), opening levels at a pin. Likely a lesson-shell wrapper (Architecture §6), not a new UI.
* **Inputs:** a dial control on a prop, numeric entry with exponents, drag-to-spread.
* **Colony renderer** in `culture.js`: positions from state, growth, merging, morphology.
* **A mm level** on the zoom ladder, or a ruling that plate close-ups are bench views.

## 12. Open questions

1. Blanks: 900 µL microtubes with P200/P1000, or 9 mL tubes with 1 mL transfers? Pre-filled or student-filled?
2. Sample: E. coli only at first, or a sample picker (yogurt, pond) from day one?
3. Undo: none (real lab), last entry only, or free with a mark in the record?
4. Budget: cap tubes, tips and plates?
5. Is the plan the student's own (review compares to it) or a fixed protocol? Or both?
6. Does the student see their record live as a notebook, or only in review?
7. When are hidden errors revealed: as they happen (tube level shows a plume), or only in review?
8. Duplicate plates required, so disagreement exposes a skipped mix?
9. Calculation graded, or shown beside the correct working without a score?
10. Contamination at realistic rates (DM §2: LabsWishlist §7, full text in git at 6d4accfc^), or only when technique slips?
11. Which countable-range convention: 30 to 300 or 25 to 250?
