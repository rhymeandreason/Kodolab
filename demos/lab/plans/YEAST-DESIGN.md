# Yeast fermentation, design mode

**What the student learns:** yeast turns sugar into ethanol and CO₂ without O₂, and the rate depends on sugar type, amount, temperature and yeast; plus how to design a fair test that can show it (control, replicates, timing, randomization).
**What this lab tests for the platform:** a bench BUILT FROM the student's design, not a fixed script. If a lab as data (Architecture §1: Props, Scene, Verbs, Template, small named state) can lay out N bottles from a design, run them, and grade the design, the Builder can make most labs.

Builds on design-your-own mode, [LabsWishlist.md](../LabsWishlist.md) §7. "DM §n" cites the full DESIGN-MODE.md that §7 condenses: `git show 6d4accfc^:demos/lab/plans/DESIGN-MODE.md`. LabsWishlist first-year #8; zoom ladder in [README.md](../README.md).

---

## 2. The science

Bio 101 level. ⚑ = needs a source check before it becomes a model constant.

**Reaction.** C₆H₁₂O₆ → 2 C₂H₅OH + 2 CO₂ (glycolysis → pyruvate; pyruvate decarboxylase → acetaldehyde + CO₂; alcohol dehydrogenase → ethanol, regenerating NAD⁺). The CO₂ is released at the decarboxylase step, not by glycolysis.

| Quantity | Value | Note |
| --- | --- | --- |
| CO₂ per g glucose, theoretical | 2 × (1/180) mol × 24.5 L/mol ≈ **272 mL** at 25 °C, 1 atm | Compute from the gas law in the model, never type it |
| CO₂ per g sucrose / maltose, theoretical | 4 × (1/342) × 24.5 ≈ **286 mL** | Disaccharide gives 2 hexoses |
| Real yield | ~90% of theoretical; rest to biomass, glycerol ⚑ | |
| CO₂ dissolved before any gas shows | water holds ~1.5 g/L at 25 °C (~0.8 mL CO₂ per mL water), less when warm ⚑ | Explains the early lag in the balloon |
| Classroom rate | 7 g dry yeast + 10 to 25 g sugar in ~100 to 250 mL warm water: a balloon of order 100s of mL in 30 to 60 min ⚑ | Calibrate to published classroom data, not to max fermentative capacity |
| Aerobic phase | headspace O₂ is used first; respiration swaps 6 O₂ for 6 CO₂, so **no net gas volume** | Volume rise is fermentation. Baker's yeast ferments even with O₂ at high glucose (Crabtree effect) |

**Factors and their truth shapes** (DM §4 shapes in brackets):

| Factor | What happens | Shape |
| --- | --- | --- |
| Temperature | Q10 ≈ 2 from ~10 to 30 °C ⚑; peak ~32 to 38 °C ⚑; falls above ~40 °C; cells die within minutes at ~50 to 55 °C ⚑ (heat kill is time × temperature, irreversible) | optimum + threshold |
| Sugar type | glucose, fructose: fast. Sucrose: nearly as fast, split outside the membrane by periplasmic invertase. Maltose: slower start, needs permease + maltase, glucose-repressed ⚑. Galactose: hours of lag (Leloir genes induced) ⚑. **Lactose: none** (baker's yeast has no lactose permease or β-galactosidase). Starch: none (no amylase). Sucralose, aspartame: none | categorical, includes true zeros |
| Sugar concentration | Rate saturates at low % (hexose transporters, Km in mM) ⚑; total gas capped by sugar mass in long runs; above ~20 to 30% w/v, osmotic stress slows it ⚑ | saturating, then decline |
| Yeast amount | Rate ~ proportional to cells over the short run | linear |
| pH | Broad optimum ~4 to 6; slows below ~3 and above ~8 ⚑ | optimum (flat top) |
| Salt | Osmotic inhibition, roughly monotonic ⚑ | linear / monotonic |
| No sugar | small gas from stored trehalose and glycogen ⚑ | why the no-sugar control is not zero |
| Lag | dry yeast rehydrates ~10 to 15 min ⚑, then dissolved CO₂ saturates the water before gas appears | time effect |

**Physical confounds the model must carry** (not biology, but real): gas expands ~3% per 10 °C (Charles); CO₂ is less soluble when warm, so warm bottles show gas sooner; a latex balloon resists most at small inflation, then gives (pressure peak), so early balloons look flat.

---

## 3. Student experience

| Phase | The student | Template piece |
| --- | --- | --- |
| **Question** | Picks or writes a question ("Which sugars can yeast use?", "What temperature is best?") | worksheet, DM §2a |
| **Design** | Hypothesis + null; one factor (or two, DM §2b factorial) and its levels; held constants; controls; replicates; apparatus (balloon, gas syringe, fermentation tube); measurement schedule; analysis plan. Live critique beside it (DM §6). Can run anyway | design screen (new) |
| **Set up** | Bench is laid out from the design: bottles, baths at the chosen temperatures, jars of the chosen sugars. Weighs sugar, measures water, adds yeast, fits balloons, labels. Does the first unit by hand, "repeat for the rest" does the others (fly's "Sort the rest" pattern). Randomize or place by hand | bench, procedure derived from design |
| **Run** | Starts the clock (staggered start is real: set-up order matters), time-lapse in minutes, zooms into a chosen bottle | bench + zoom |
| **Measure** | At scheduled times: string round the balloon then the ruler, or read the syringe, or the gas column in the tube. Values go into the data table by hand (resolution and misreads are real) | bench verbs + table |
| **Analyse** | Points with mean and CI per level, time series per bottle, rate from the slope; suggested test (DM §2d) | data panel (new shared) |
| **Feedback** | Rubric (§4), reveal of the truth model and what each flaw cost, "run it 100 times" (DM §6) | feedback screen (new) |

---

## 4. Design choices and how they are graded

**Decision space**

| Choice | Options | Budget cost |
| --- | --- | --- |
| Factor | temperature, sugar type, sugar g, yeast g, pH, salt; two for factorial | none |
| Levels | numeric stepper or chips within each factor's range | 1 unit × replicates per level |
| Controls | no sugar, no yeast (sugar water: no gas, rules out non-biological gas), boiled yeast, lactose as a "can't use" control | 1 unit each |
| Replicates | 1 to 5 per level | units |
| Held constant | water mL, water °C, yeast g, bottle size, balloon type, yeast packet, start time | free, but unchecked items vary |
| Apparatus | balloon (cheap, coarse), gas syringe (fine, few), fermentation tube (many, small volume) | units and baths |
| Schedule | which minutes to measure, to 90 min | each reading costs time (DM §2c) |
| Yeast packets | one or several | batch |
| Baths | one per temperature level, limited slots | slots |

**Traps** (nature punishes silently; critique flags before the run, DM §6)

| Trap | What nature does | Flag |
| --- | --- | --- |
| No control | Gas everywhere, can't attribute it to sugar | missing negative control |
| n = 1 | One leaky or weak bottle decides the result | low n / no replicates |
| Unit wrong | Counting 3 readings of one bottle as 3 replicates | pseudoreplication |
| Two temperature levels | Misses the optimum, or straddles it and sees "no effect" | levels don't span range |
| Measure only at 5 to 10 min | Lag + dissolved CO₂ + balloon pressure peak: nothing yet | schedule misses the rise |
| Yeast dissolved in hot tap water | Dead above ~50 °C: flat line, read as "sugar X doesn't work" | water °C not held |
| Equal grams of sucrose vs glucose | Different moles; fair-test question the student must decide | names the choice, not an error |
| Packets split by treatment | Batch effect confounded with factor | packet not held / blocked |
| Sequential set-up, one clock | First bottle has a head start | start time not staggered |
| Untaped balloon | Leak (p ~0.15 vs ~0.02 taped) | |
| Bottle near the heater | +1 to 2 °C gradient in the bath | not randomized |
| Unblinded circumference reads | drift toward the hypothesis (DM §3) | labels not coded |
| Lactose, galactose read as failure | True zero / true lag: the honest result | reveal explains |
| Temperature study, no physics note | Some of the warm bottle's gas is expansion and lower solubility | reveal only (advanced) |

**Rubric** (DM §7 rubric view; flags are the evidence)

| Criterion | Full marks |
| --- | --- |
| Hypothesis | directional, names gas volume or rate, falsifiable, null stated |
| Variables | one factor (or a proper factorial), constants named and actually held on the bench |
| Controls | at least one negative control, justified; differs from treatment in one way |
| Levels | ≥3 for an optimum-type factor, baseline included |
| Replication | ≥3 bottles per level, bottle is the unit |
| Bias | randomized or blocked placement, staggered start, coded labels |
| Measurement | method and units defined, ≥4 times covering lag to plateau |
| Analysis | plan matches design, decided before data (DM §6 lock) |
| Conclusion | supported by the data, limits named, matches power ("run 100" shows it) |

---

## 5. Responses and interaction

| Input | Where | NEW? |
| --- | --- | --- |
| Click a bench target to run a step | set up, measure | exists (`interact.js`) |
| Panel question with choices | feedback, prediction | exists (catalase, egg) |
| Click points on a panel strip | analyse | exists (pigments R<sub>f</sub>) |
| "Do the rest" after N by hand | set up | exists (fly sort) |
| Count cells under the microscope | viability check | exists (onion counting) |
| Hypothesis sentence builder (slot dropdowns) | design | **NEW** |
| Factor/level picker: chips + numeric stepper with units | design | **NEW** |
| Held-constant checklist, control picker with a reason | design | **NEW** |
| Short free text (question, reasons, conclusion) | design, feedback | **NEW** (optional AI tutor read, `api/`) |
| Drag bottles into bath slots; Randomize; block by packet | set up | **NEW** |
| Code labels (A, B, C), hidden key | set up | **NEW** |
| Place measurement marks on the timeline | design, run | **NEW** |
| Read an instrument and type the number | measure | **NEW** (today labs read for the student) |
| Pick graph axes and a test | analyse | **NEW** |
| Run 100 times, Reveal | feedback | **NEW** |

---

## 6. Model / state

**Design** (frozen at run, DM §6 lock): `factor`, `levels[]`, `units[]` each `{ id, sugar, sugarG, waterMl, waterC, yeastG, pH, salt, bath, slot, packet, label, startMin, apparatus }`, `schedule[]`.

**Named lab state** (Architecture §2, what verbs change and levels bind to): per unit `mixed`, `sealed`, `inBath`, `t0`; the clock `tMin`; `selected` (which bottle the zoom shows).

**Outcome, a pure function of design + seed** (so run-100 needs no bench):

- `T_eff = bath °C + gradient(slot) + noise`; heat history from `waterC` at mixing.
- `alive(t) = exp(-k_d(T) · t)`, `k_d` ~0 below 40 °C, minutes at 50, seconds at 60 ⚑.
- `r(t) = yeastG · v(T) · S/(K + S) · osm(S) · ph(pH) · salt(c) · sugarAvail(type, t) · lag(t) · alive(t) · unitNoise · batchNoise`, `v(T)` = Q10 rise then fall.
- `sugarAvail`: 1 for glucose/fructose, ~0.9 sucrose, induction ramp for maltose and galactose, 0 for lactose/starch.
- `CO₂made = ∫r`, capped at `yield · sugarG · mL/g(type)`; endogenous reserve adds a few mL.
- `gas = CO₂made − dissolved(waterMl, T)`, corrected for gas expansion; minus `leak`.
- Balloon: volume from a latex pressure-volume curve; circumference `C = (6π²V)^(1/3)`. Syringe: volume minus friction stick.
- Reading = true + instrument error (string ±0.5 cm, syringe ±0.5 mL, tube ±1 mm) + observer bias if unblinded.

**Noise** (DM §3 sources, starting values for instructor sliders ⚑)

| Source | Draw |
| --- | --- |
| Unit | log-normal σ 0.10, `reseed('unit', id)` |
| Batch (packet) | log-normal σ 0.15, `reseed('batch', packet)` |
| Gradient | heater side of a bath +1.5 °C |
| Measurement | per instrument above, `reseed('read', id, t)` |
| Bias | +3% toward the hypothesis, unblinded only |
| Mishaps | leak 0.15 untaped / 0.02 taped; knocked bottle 0.01 |

**Seeds.** `newSession(seed)` per session; same design + seed replays exactly (`core/random.js`). Run-100 uses `seed + k`. A classmate's replication uses their own seed. Restart keeps the seed; New data draws a new one.

---

## 7. Zoom levels

Each a Scene (Architecture §2), bound to the selected unit's state.

| Level | Scale | Shows | Time mode (Arch. §3) | State it reads |
| --- | --- | --- | --- | --- |
| Bench | cm | bottles, baths, balloons inflating | the procedure clock | everything |
| Microscope field | µm, eyepiece | budding yeast with methylene blue: live clear, dead blue | synced (`tMin`, `alive`) | `selected`, `T_eff`, heat history |
| Cell | µm | one yeast cell: transporters, invertase in the periplasm, CO₂ leaving, bubble count ∝ `r` | live, driven by state (`r` of selected unit) | `rate`, `sugar`, `alive` |
| Molecule | nm | glycolysis → pyruvate → acetaldehyde + CO₂ → ethanol, NADH/NAD⁺ | **explainer** | idealized (says so) |

**Explainers** (offered by steps as "why?", DM-style beats on one scene):

| Explainer | Level | Holds at entry |
| --- | --- | --- |
| Why does lactose make no gas? | cell | that unit's sugar; lactose bounces off, sucrose split by invertase |
| Where the CO₂ comes from | molecule | generic (no lab state) |
| Why is the balloon flat at 10 min? | cell | dissolved CO₂, lag, `tMin` |
| What heat does | molecule | unit's `T_eff`; enzyme unfolding |

Explainer content can come from `demos/fermentation-lab.html` (ethanol branch) and `glycolysis-lab.html`, ported as Scenes, not reached into.

---

## 8. Props

| Prop | Exists (catalog key) / needed | Notes |
| --- | --- | --- |
| Erlenmeyer flask | `erlenmeyer`, `erlenmeyer125/500` | balloon over the neck; the bottle unit |
| Plastic drink bottle 500 mL | **needed** | home version; PropsWishlist §3 substitute |
| Balloon | **needed** | `setVolume(mL)`, latex P-V shape, `leak`, `setTaped()`; neck anchor |
| Gas syringe 100 mL | **needed** | glass, graduated, plunger driven by gas; `syringe` is 10 mL liquid |
| Stopper with delivery tube + tubing | **needed** | PropsWishlist §1 Separation |
| Fermentation (Smith) tube / Durham tube | **needed** | gas column `setGas(mL)` |
| Yeast jar | `yeastjar` | |
| Sugar jars | **needed as ingredients** | glucose, sucrose, lactose, maltose, (galactose, starch, sweetener) in `props/ingredients.js`, distinct colours |
| Balance, weigh boat, scoop | `balance`, `weighboat`, `scoop` | |
| Graduated cylinder | `gradcyl`, `gradcyl250` | water volume |
| Water bath | `waterbath` | one per temperature; slots; needs `slots` anchors and a gradient |
| Ice bath | `icebath` | low-temperature level |
| Hot plate / stir hot plate | `hotplate`, `stirhotplate` | warming water |
| Thermometer | `thermometer`, `thermometer-digital` | check water °C before adding yeast |
| pH strips / meter | `phstrips`, `phmeter` | pH factor |
| Dropper bottle | `dropperbottle` | buffer, methylene blue |
| String + ruler | `ruler` exists; string **needed** | circumference |
| Tape, marker | `tape`, `marker` | seal balloon, code labels |
| Timer | `timer` | |
| Microscope, slide, coverslip | `microscope`, `slide`, `coverslip` | viability count |
| CO₂ sensor + datalogger | **needed** (PropsWishlist §1 Bench apparatus) | optional advanced apparatus |

---

## 9. Verbs

Typed by prop capability (Architecture §4). Existing source in brackets.

| Verb | From | To | Capabilities checked |
| --- | --- | --- | --- |
| `weigh` | scoop | weigh boat on balance | `scoopable` → `measuresMass` |
| `add` | weigh boat / scoop | container | `holdsPowder` → `holdsLiquid` (`powderFall`) |
| `pour` | cylinder / beaker | container | `spout` → `holdsLiquid` (`pourPose`, `core/liquid.js`) |
| `swirl` | container | | `carryable`, `holdsLiquid` |
| `checkTemp` | thermometer | liquid | `tip` → `holdsLiquid` |
| `fit` | balloon / stopper / syringe | neck | `fitsNeck(d)` → `neck(d)` (**new**) |
| `seal` | tape | fitted joint | `sealable` (**new**) |
| `label` | marker | tape on unit | `labelable` |
| `place` | unit | bath slot | `carryable` → `slots` (`carry`) |
| `wait` | clock | | time-lapse, minutes (**new as verb**) |
| `measure` | string + ruler / syringe scale / tube | balloon / gas | `inflatable` / `graduated` (**new**: produces a reading with error) |
| `stain`, `view` | dropper, slide | microscope | existing onion pattern |

`measure` is the new kind: a verb whose output is a data row as well as a pose.

---

## 10. What this asks of the library and the lab template

- **Design screen before the bench.** A template phase in the `lab` wrapper (Architecture §6), not a modal; locks into the design object.
- **Experiment definition as data**, DM §4's shape, filled for yeast: factors with ranges and units, responses with instrument error, `truth`, `noise`, `mishaps`, `budget`. The test: the same file drives bench, critique and run-100.
- **Bench laid out from a design.** A layout helper (LabsWishlist build order: "experiment-set layout") that takes units and returns positions: rows by level, baths by temperature, slots, labels, spacing that fits the follow camera.
- **Replicates as instances.** One prop spec × N, each with a unit id that keys its noise and its state. `ix.register` per instance.
- **Procedure derived from the design**, generalizing dpip's `PROTOCOL` → `STEP_IDS`: a step template per unit, the first done by hand, then "repeat for all".
- **Scheduled measurement events** on the scrubbable clock, placed by the student; Watch plays them.
- **Data panel as a shared module.** Tidy table (one row per unit per time), editable cells for typed readings, plots (points + mean + CI, time series), CSV. Catalase and dpip each hand-draw one today.
- **Stats module.** t-test, one-way ANOVA, regression, CIs; Bio 101 depth.
- **Critique engine.** Rules over the design object (DM §6), each rule a flag with evidence for the rubric.
- **Run-100 and reveal.** Needs the outcome to be pure (§6); no bench rendering.
- **Zoom binding by `selected` unit**, generalizing dpip's "Zoom shows" buttons.
- **Explainers inside levels** (Architecture §3) as hosted step-through lessons.
- **New capabilities on props**: `neck(d)`, `fitsNeck`, `inflatable`, `graduated`, `slots`, `sealable`.
- **Notebook log** of every action and reading (DM §2c).

---

## 11. Open questions

1. Apparatus as a design choice, or one per assignment (balloon only at first)?
2. Single factor first, factorial later? Sugar × temperature is the DM §8 interaction.
3. Stats depth: plots + CI only, or t-test/ANOVA for Bio 101?
4. Default fair test for sugars: equal grams or equal moles?
5. Should the student type readings, or read and confirm a suggested value?
6. Real seconds per simulated hour in the run phase?
7. Include the aerobic phase and the "respiration makes no net gas" point, or start sealed?
8. Methylene blue viability check: in v1, or later?
9. Is the reveal always on, or instructor-set (DM §4)?
10. Home version (soda bottle, balloon, kitchen sugars) as a variant from the start?
11. Which magnitudes (⚑) to source first, and from which classroom protocol?
