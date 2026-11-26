# Your own CO₂ after exercise

**What the student learns:** the CO₂ in their breath is made in their own mitochondria, carried as bicarbonate, and dumped faster when muscles work; and how noisy a body measurement is until you pair it and pool it.
**What this lab tests for the platform:** our reference lab for REAL DATA FROM THE STUDENT (the student is the subject and types in their own numbers) and A DATASET SHARED ACROSS A CLASS (pooled through class codes, shown back as a distribution). Every later "measure yourself" lab (heart rate, reaction time, lung capacity, taste) reuses what this one builds.

Not on the first-year list; closest is LabsWishlist §3a "Heart rate and exercise". Reuses YEAST-DESIGN's seeded noise, data panel and reveal (cited as YD §n); the class dataset is [DESIGN-MODE.md](DESIGN-MODE.md) §7.

---

## 1. The science

Bio 101 level. ⚑ = source check before it becomes a model constant.

**Chemistry, tube and blood alike.** CO₂ + H₂O ⇌ H₂CO₃ ⇌ H⁺ + HCO₃⁻. H₂CO₃ is a tiny fraction at any moment; dissolved CO₂ and HCO₃⁻ carry almost all of it (apparent pK₁ ≈ 6.35 for the whole CO₂(aq) ⇌ HCO₃⁻ step).

| Idea | What the sim holds to | Check |
| --- | --- | --- |
| Where the CO₂ comes from | muscle mitochondria: pyruvate dehydrogenase, isocitrate dehydrogenase and α-ketoglutarate dehydrogenase release it (Krebs). Glycolysis releases none | |
| Blood transport | ~70% as HCO₃⁻, ~20 to 23% bound to hemoglobin (carbamino), ~7 to 10% dissolved | ⚑ |
| Carbonic anhydrase | in red cells, speeds hydration by ~10⁶ to 10⁷×; uncatalysed hydration has a half-time of tens of seconds at 25 °C | ⚑ both |
| Chloride shift | HCO₃⁻ leaves the red cell through band 3 in exchange for Cl⁻; Hb buffers the H⁺. Reversed in the lung capillary | |
| Exhaled air | ~4% CO₂ mixed expired, ~5% alveolar; room air ~0.04% | ⚑ |
| Resting output | VCO₂ ~200 mL/min for an adult | ⚑ |
| Exercise output | rises several-fold in moderate exercise (order 1 to 2 L/min) ⚑; after stopping, falls back over a few minutes with a half-time of order a minute ⚑ | |
| Lactate buffering | above the lactate threshold (~50 to 60% VO₂max untrained ⚑), H⁺ from glycolysis is buffered by HCO₃⁻ → H₂CO₃ → CO₂ + H₂O: extra, non-metabolic CO₂, RER rises above 1. **Below threshold this is small**, and 1 min of jumping jacks may sit near or below it, so most of the rise is more oxidative metabolism | brief corrected |
| Ventilation control | central chemoreceptors (medulla) sense CSF pH, which tracks arterial PCO₂; peripheral ones (carotid, aortic bodies) sense PO₂, PCO₂, pH. **In moderate exercise arterial PCO₂ stays near 40 mmHg**: breathing rises at once from feedforward (motor cortex, muscle afferents) and chemoreceptors trim it. Only in heavy exercise does lactate's H⁺ drive the peripheral bodies (breathing then outruns CO₂, PCO₂ falls) | brief corrected |
| Breathing numbers | rest 12 to 20 breaths/min, tidal ~0.5 L; both rise in exercise. Resting pulse ~60 to 100 bpm | |
| BTB | yellow below pH ~6.0, blue above ~7.6, green between; pK<sub>a</sub> ≈ 7.1 | ⚑ (range confirmed in common references) |
| Why BTB starts blue | pure water at equilibrium with room air is pH ~5.6, which would be yellow. A blue stock carries a little base (NaOH, or tap water's bicarbonate). **Breath CO₂ titrates that alkalinity**, so time-to-green scales with alkalinity × volume | |
| Open stock drifts | room CO₂ greens an open tube over hours | |

**What the tube actually measures.** Breathing normally through the straw for a time, the colour tracks CO₂ absorbed per minute = VCO₂ × absorption fraction. Blowing a fixed number of breaths measures CO₂ per breath instead. Either can be the protocol; the sim must say which (§11).

**Why it is a noisy measure**

| Source | Effect | Fix in the protocol |
| --- | --- | --- |
| BTB concentration, water alkalinity | tap water varies city to city; one drop more base shifts every time | same kit for rest and exercise; class uses a supplied stock |
| Liquid volume | time ∝ volume | measured with a cylinder or marked tube |
| Absorption fraction | big bubbles escape without dissolving; depends on bubble size, column height, straw depth ⚑ | same straw, same depth |
| Breath depth and rate | hyperventilating dumps more per minute; breath-holding concentrates CO₂ per breath | "breathe normally"; count breaths |
| Delay after exercise | VCO₂ is falling from the moment you stop | start blowing within ~10 s, record the gap |
| Endpoint | "green" is a judgement; yellow is easier but takes longer | reference tube or printed card |
| Body | size, fitness, effort, illness | **pair it**: report rest ÷ post ratio, which cancels kit and much of body |

---

## 2. Student experience

One lesson, two subjects: **You** (real path) or **A simulated student** (fallback). Same phases, same displays.

| Phase | Real path | Simulated path | Template piece |
| --- | --- | --- | --- |
| **Intro + consent** | what the lab asks of your body; opt in, choose an intensity, or pick the simulated student. No reason asked, nothing stored about why | picks a simulated student (seeded) | intro card + consent screen (**new**) |
| **Predict** | "Will the tube change faster or slower after exercise? By how much?" Sentence slots | same | panel question (exists) |
| **Set up** | at home or in class: measures BTB into a tube, pokes a hole near the straw top. The sim shows the same bench and the student mirrors it | does it on the bench | bench verbs |
| **Rest run** | sits 2 min, counts pulse 15 s ×4 and breaths 30 s ×2 with the in-page timer, then breathes through the straw; Start, Stop at green | same, model plays the clock | stopwatch + counters (**new**) |
| **Exercise** | 1 min of their chosen activity (jumping jacks, stair steps, or seated arm circles). Page shows a countdown | the figure exercises, time-lapsed | body scene |
| **Post run** | fresh tube, blow at once, Stop at green; pulse and breaths right after | same | |
| **Enter** | types the numbers; checks flag anything odd (§3) | auto-filled, editable to see "what if" | data form (**new**) |
| **Your result** | own tube replayed to their times beside the body and blood levels; ratio and what it implies about VCO₂ | same | zoom levels |
| **Class** | submits; sees their dot on the class distribution; paired lines; HR change vs time change | sees a simulated class, labelled so | class panel (**new**) |
| **Why?** | explainers: tube chemistry, red cell, mitochondrion | same | explainers (Arch. §3) |
| **Conclude** | claim, evidence from own + class, one named noise source | same | panel + short text |

A student can switch from real to simulated at any phase without losing progress; a real student whose tube failed can finish on the model.

---

## 3. Real data from the student

**Fields** (the lab declares them as data: name, unit, range, required; the same schema validates the form, the server and the teacher's columns)

| Field | Unit | Required | Plausible range | Notes |
| --- | --- | --- | --- | --- |
| `tRest` | s | yes | 10 to 900 | time to green at rest |
| `tPost` | s | yes | 5 to 900 | time to green after exercise |
| `endpoint` | green / yellow | yes | | same for both runs |
| `activity` | chip | yes | jumping jacks · stairs · arm circles · other | |
| `durationS` | s | yes | 30 to 300 | default 60 |
| `delayS` | s | no | 0 to 120 | stop exercising to start blowing |
| `bpmRest`, `bpmPost` | beats/min | no | 35 to 220 | counted ×4 from 15 s |
| `brRest`, `brPost` | breaths/min | no | 5 to 60 | ×2 from 30 s |
| `kit` | chip | yes | class stock · tap water · distilled + drop of base | |
| `mL` | mL | yes | 2 to 50 | BTB volume, same both runs |

Derived, never typed: `ratio = tRest / tPost`, `dBpm`, `dBr`.

**Validation.** Out of range: blocked with the range shown. Implausible but possible (`tPost > tRest`, `bpmPost < bpmRest`, ratio > 6): flagged, student confirms or edits, never rejected. Units are fixed in the field label; no free unit entry. Timing comes from the in-page stopwatch where possible, so `tRest` arrives as a measured number, editable for a phone-timed run.

**Honesty and outliers.** One "my run went wrong" button per run (bubbles stopped, wrong colour judged) that marks the row rather than deleting it. The class view uses medians and IQR, so one wild row cannot move the centre. The teacher can exclude a row with a reason. A row is labelled `real` only when entered on the real path; simulated values never enter the class pool.

**Consent and health.** Shown before any exercise:

- the activity is optional; the simulated student gives the same lesson
- skip or pick seated arm circles if exercise triggers asthma, if you have a heart or breathing condition, an injury, are pregnant, or were told to avoid exertion; stop if dizzy
- blow out only, never suck; never share a straw; BTB is not to drink; goggles in class
- blowing hard and fast can make you light-headed (you are lowering your own blood CO₂)

**What is never collected:** age, sex, height, weight, fitness, diagnoses, which consent reason applied, or the screener answers. HR and breaths are optional. Whether a student chose the simulated path is not sent to `/teach` (§11).

---

## 4. The class dataset

| Question | Answer |
| --- | --- |
| What is pooled | one row per browser per lab: the §3 fields and derived values, `real` only, latest submission wins |
| Identity | the random visitor id track.js already sends; no account. The optional nickname (`name` kind) stays on the teacher's session row and is **not** joined into what students see |
| Anonymity | students read only aggregates and unlabelled points; nothing shown until n ≥ 5 (⚑ threshold); no free text in the pool |
| When a student sees it | after submitting their own row, so the class does not anchor their reading |
| What the student sees | dot plot of ratios, own dot highlighted; paired rest → post lines; HR change vs ratio; split by activity or kit if n allows; median, IQR, n |
| Teacher view | the same plots, a table, exclude/include with reason, lock the dataset, reveal to students on/off, merge sections, CSV, delete the class's data |
| Withdraw | the student can delete their row from the class card |

**What `api.md` (Class codes) has today**

- `lib/track.js` posts beacons to `api/event.js`: `view`, `phase`, `beat`, `complete`, `quiz`, `survey`, `name`. **The set is closed**; payload ≤ 4000 chars.
- Only with a class code; events carry a random visitor id, never an account.
- `/teach` rolls up per browser (`sessionsOf`): time, progress per page, latest quiz and survey; CSV.
- `api/event.js` is write-only by design: a class code "cannot read anything".

**What pooling needs that does not exist**

| Need | Why |
| --- | --- |
| A `data` kind (or `result`), validated against the lab's field schema | `survey` could carry it as a stopgap, but `/teach` would render it as answers |
| A confirmed write | a beacon is fire-and-forget; a student submitting their body data needs "saved" |
| A class read endpoint, aggregates only, min n | today nothing reads back; the class code is a bearer token shared by a room, so anything it can read must be anonymous |
| Latest-wins, edit and delete per visitor | withdraw and correction |
| Teacher exclude, lock, reveal, delete | dataset curation |
| `/teach` data tab: plots + columns from the schema | the dashboard knows nothing of lab fields |
| Retention rule | how long body data lives after the course |

---

## 5. Responses and interaction

| Input | Where | NEW? |
| --- | --- | --- |
| Panel question with choices, sentence slots | predict, conclude | exists (catalase, egg) |
| Click a bench target to run a step | set up | exists (`interact.js`) |
| Subject picker: You / simulated student, switchable | intro, any phase | **NEW** |
| Consent screen with intensity choice | intro | **NEW** |
| In-page stopwatch: Start, Stop at green, Retry | rest, post | **NEW** (`timer` prop draws; nothing yet takes a real tap as data) |
| Counter: tap per beat or breath over a 15 s / 30 s window, or type the count | rest, post | **NEW** |
| Exercise countdown | exercise | **NEW** |
| Data form from a field schema: steppers with units, chips, flags | enter | **NEW** |
| "My run went wrong" mark | enter | **NEW** |
| Match tube colour against a card (pick the swatch) | real and sim runs | **NEW** |
| Submit to class, withdraw | class | **NEW** (`api/`) |
| Toggle class plot views; tap own dot | class | **NEW** (shared data panel, YD §10) |
| "What if" sliders on the simulated subject: breath rate, delay, BTB volume | your result | **NEW** |
| Short free text conclusion | conclude | exists as YD's **NEW** item |

---

## 6. Model / state

**Named lab state** (Arch. §2): `subject` (`self` | `sim`), `phase` (`rest` | `exercise` | `recovery`), `tPhase` (s into it), `blowing`, `tubeDIC`, `selected` (rest or post tube).

**Simulated subject, a pure function of seed + choices**

- `VCO2(t)`: rest `V0` (~200 mL/min ⚑ × body factor); exercise rises first-order (τ ~40 s ⚑) toward `V0 × k(activity)`; recovery decays (τ ~60 s ⚑). Above-threshold activity adds a lactate-buffering term (only for "stairs, fast").
- `HR(t)`, `br(t)`, tidal volume: same first-order shape; `VE` set so alveolar PCO₂ stays ~40 mmHg (moderate exercise).
- Tube: total alkalinity `A` from kit and volume; absorbed CO₂ rate = `VCO2 × η` (η absorption fraction ⚑, calibrated so a resting class time lands near published classroom values ⚑). Carbonate equilibrium gives pH from `A` and DIC; colour = BTB mix by `f = 1 / (1 + 10^(pKa − pH))`. "Green" = f crossing ~0.5, judged with observer noise.
- Uncatalysed hydration lag (t½ tens of s ⚑) in the tube; zero lag in the red cell (carbonic anhydrase), which the red-cell explainer contrasts.

**Noise** (YD §6 pattern, `core/random.js`)

| Source | Draw |
| --- | --- |
| Body | log-normal σ ~0.2 on `V0`, `reseed('subject', seed)` |
| Effort | σ ~0.15 on `k` |
| Kit | alkalinity σ ~0.1 for class stock, ~0.4 for tap water |
| Absorption | σ ~0.1 per run |
| Endpoint judgement | ±5 to 10% of time per run |
| Delay | from the student's slider, or 5 to 20 s |

A **simulated class** is `seed + k` for k = 1..N, which is also what a student sees before n ≥ 5 real rows exist, labelled "simulated class".

**Real entries drive the same displays.** A real row has no `VCO2(t)`; the page inverts the tube model: given `tRest`, `tPost`, kit and volume, it solves for absorbed CO₂ per minute at rest and post, and that ratio becomes the `VCO2` handed to the body and blood levels. HR and breaths, when entered, set the body scene directly; when absent, the model's defaults fill in and are labelled as model. The tube replay plays the student's own times. So every level is bound to state that either the model or the student wrote, and does not care which.

---

## 7. Zoom levels

Each a Scene (Arch. §2) bound to lab state. Calf (`calf/patient.js`, `capillary.js`, `brain.js`) is the sibling for body-scale levels bound to a physiological number.

| Level | Scale | Shows | Time mode (Arch. §3) | State it reads |
| --- | --- | --- | --- | --- |
| Bench / tube | cm | tube, straw, bubbles, BTB going blue → green → yellow | **synced** to the procedure clock (sim); real path replays the student's times | `tubeDIC`, `selected`, `blowing` |
| Body | person, m | figure resting, exercising, recovering; breathing and pulse shown as rates | **live, driven by state** | `phase`, `HR`, `br`, `VCO2` |
| Alveolus + capillary | µm | red cells single file past the alveolar wall, CO₂ leaving into air, flow speeding with cardiac output | **live, driven by state** | `VCO2`, `HR` |
| Red cell | nm | carbonic anhydrase, band 3 swapping HCO₃⁻ for Cl⁻, Hb taking H⁺ | **explainer** (tissue side, then lung side) | generic |
| Muscle mitochondrion | nm / membrane | the three decarboxylations, the ETC using O₂ | **explainer**, generic | none |
| Tube molecule | nm | CO₂ hydrating slowly, H⁺ protonating BTB, colour as the mix | **explainer**, holds tube pH at entry | `tubeDIC`, kit |

**Explainers** (offered by steps as "why?")

| Explainer | Level | Holds at entry |
| --- | --- | --- |
| Why does breath turn it yellow? | tube molecule | that tube's pH and alkalinity |
| Why does the tube lag a few seconds? | tube molecule vs red cell | generic: uncatalysed vs carbonic anhydrase |
| Where did the CO₂ come from? | mitochondrion | generic |
| Why breathe harder? | body | feedforward first, chemoreceptors trim; heavy exercise adds lactate's H⁺ |
| The burn and extra CO₂ | red cell / blood | generic, above threshold only |

**Reuse candidates**

| Need | Exists | How |
| --- | --- | --- |
| Red cells in a vessel | `BloodFlow`, `BloodCell` (`kit/app.js` USES) | host via `levelFromScene` (`scene-level.js`) |
| Capillary, figure bound to a number | `calf/capillary.js`, `calf/patient.js` | pattern, not import (one-lesson modules) |
| Mitochondrion, ETC | `Mitochondrion`, `ElectronTransport`, `etc-lab.html` | mount as explainer level |
| Krebs decarboxylations | `RespirationReaction`, `krebs-lab.html` | steps as explainer beats |
| Whole-pathway context | `respiration-lab.html` | link out, not a level |
| pH → colour | `phColor` in `props/consumables.js` is universal indicator only | add a BTB curve beside it |

---

## 8. Props

| Prop | Exists (catalog key) / needed | Notes |
| --- | --- | --- |
| Test tube, rack | `tube`, `tube25`, `rack` | the run tube |
| Clear cup | `cup` | home version |
| Dropper bottle | `dropperbottle` | BTB stock, label variant |
| Graduated cylinder | `gradcyl10`, `gradcyl` | volume |
| Lab timer | `timer` | `draw(s, running)` for the stopwatch |
| Goggles | `goggles` | |
| BTB liquid colour | **needed**: `setPH()` on a liquid with a BTB curve | not a prop; a liquid mode |
| Drinking straw with hole | **needed** | bubble emitter at the tip; PropsWishlist lists straw only as a substitute |
| Handheld stopwatch | **needed** (PropsWishlist §1 Measuring) | |
| Colour reference card | **needed** | BTB swatches; like `phstrips` chart |
| Human figure | **needed** | rest / exercise / recover poses, breathing; calf uses art frames, a 3D figure is open (§11) |
| Heart rate / CO₂ sensor + datalogger | **needed** (PropsWishlist §1 Bench apparatus) | optional advanced kit |
| Bubbles in liquid | **needed** as a shared effect | also yeast, leaf disks |

---

## 9. Verbs

| Verb | From | To | Capabilities | NEW? |
| --- | --- | --- | --- | --- |
| `pour` | cylinder / bottle | tube | `spout` → `holdsLiquid` | exists |
| `add` (drops) | dropper | tube | `drops` → `holdsLiquid` | exists |
| `insert` | straw | tube | `tube` → `holdsLiquid` | **new** |
| `blow` | subject | straw | lays down clock; CO₂ flux from `VCO2` | **new** |
| `exercise` | subject | | lays down clock; drives `phase` | **new**, first body verb |
| `rest` / `wait` | clock | | time-lapse | exists as `wait` |
| `count` | subject | beats / breaths | produces a reading | **new** |
| `time` | stopwatch | run | produces a reading | **new** |
| `compare` | tube | reference card | produces a reading with judgement noise | **new** |
| `record`, `submit` | reading | data table / class | | **new** (YD's `measure` lineage) |

`blow` and `exercise` are the new kind: verbs whose actor is the student's body, not a hand.

---

## 10. What this asks of the library, lab template and api/

**Library**
- BTB (and later any indicator) liquid colour from pH via pK<sub>a</sub>; a carbonate-equilibrium helper (alkalinity + DIC → pH). Also serves Elodea + BTB, ocean acidification, kombucha.
- Bubble stream effect; straw prop; human figure with poses and rates.
- A body scale on the zoom ladder (person, m) beside bench, microscope, cell, molecule.

**Lab template** (Arch. §6)
- **Subject switch** (`self` | `sim`) as a template concept: same phases, readings come from the form or the model.
- **Field schema** in the lab's data: one declaration drives the form, validation, flags, the tidy table, server checks and teacher columns.
- In-page stopwatch and counter as template pieces, producing readings.
- Consent screen as a template piece with lab-supplied text.
- Inverse binding: a real reading solved back into model state so levels show the student's own run.
- Shared data panel (YD §10) plus a **class panel**: own point on a distribution, paired lines, min-n gate, simulated class fallback.

**api/**
- `data` kind, schema-checked, latest-wins per visitor + page; confirmed POST (not beacon).
- `GET` class aggregate by class code + page: anonymous rows or summaries, n ≥ threshold, only when the teacher has reveal on.
- Delete own row; teacher exclude, lock, reveal, delete class data.
- `/teach` data tab from the schema; CSV gains the fields.
- Retention policy written into `api.md` before any body data is stored.

---

## 11. Open questions

1. Protocol: breathe normally for a timed run (measures VCO₂) or a fixed number of breaths (measures CO₂ per breath)?
2. Endpoint green or yellow? Green is faster, yellow easier to judge.
3. Class-supplied BTB stock only, or allow tap-water home kits and split the plot by kit?
4. Does `/teach` see which path a student took? Recommend no: completion only, because the choice can reveal a health reason.
5. Min-n before the class plot shows: 5? And does a small section borrow a simulated class until then?
6. Is the nickname ever joined to a data row in the teacher view? FERPA treats it as an education record once linked.
7. Retention: delete body data at term end automatically?
8. Human figure: art frames like calf, or a 3D figure that can carry a breathing chest and a heart?
9. Include the heavy-exercise branch (lactate, RER > 1, falling PCO₂) as an extra chapter, or keep to moderate exercise?
10. HR and breaths optional or required? Optional keeps the minimum; required makes the correlation plot work.
11. Pool across classes (anonymous, opt-in by teacher) to give small sections a real distribution?
12. Which magnitudes (⚑) to source first: η, resting class times, recovery τ.
