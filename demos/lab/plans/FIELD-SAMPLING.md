# Field sampling: quadrats and mark-recapture

**What the student learns:** a population is estimated from a sample, and where, how many and how you sample decide whether the estimate is right (bias) and how sure you can be (standard error). Quadrats for plants that stay put; mark-recapture for animals that move, and what happens when its assumptions fail.
**What this lab tests for the platform:** a stage that isn't a bench. An outdoor scene in metres, a camera that travels across ground, sampling strategy as the decision, and a statistic (with its sampling distribution) as the outcome.

Builds on LabsWishlist.md §7 (design-your-own mode, cited as DM) and YEAST-DESIGN.md (design screen, critique, run-100, data panel). LabsWishlist §3 lists "Quadrat / biodiversity sampling" for observational mode; §4e's Kettlewell moths are the historic mark-recapture story.

**One lab, two chapters, quadrats first.** Same meadow, same seed, same data panel and run-100. Quadrats is the main chapter because it is the stage test (choosing where to stand on a field) and its decision space is spatial. Mark-recapture is chapter 2 because its decisions are temporal (interval, days, mark type) and its organism moves: the student cannot quadrat a beetle that walks off, and cannot mark-recapture a clover. Splitting into two labs would build the field twice; merging into one procedure would give a 30-step card. The bridge: chapter 2 opens with "why not count beetles in quadrats?" on the field they already know.

---

## 1. The science

College Bio 101. ⚑ = source check before it becomes a model constant.

**Quadrats**

| Idea | Content |
| --- | --- |
| Density | D = mean count per quadrat / quadrat area (plants m⁻²). Total N̂ = D × field area |
| Error | SE(mean) = s / √n; 95% CI ≈ mean ± t(n−1) × SE. SE of N̂ = area / quadrat area × SE(mean). Finite-population correction √(1 − n/Nq) when n is a large share of the Nq possible quadrats |
| Random vs haphazard | Random: every spot equally likely, coordinates from a random number generator on two perpendicular baseline tapes. Haphazard ("toss over the shoulder", "a typical spot") is not random: people avoid nettles, mud, the far corner, and favour patches that look representative |
| Stratified random | Split a field with a known gradient into strata, sample each at random, weight by stratum area. Lower SE for the same n on a gradient |
| Systematic / transect | Quadrats at fixed spacing along a line: good for describing a gradient, risky if spacing matches a pattern |
| Spatial pattern | Random (Poisson): variance ≈ mean. Clumped: variance > mean, needs more quadrats for the same SE. Regular: variance < mean. Variance:mean ratio depends on quadrat size relative to clump size |
| Sample size | SE falls as 1/√n: four times the quadrats halves the error. A running-mean plot levelling off is the classroom "enough quadrats" test |
| Edge rule | Count a plant rooted inside, or on two agreed sides of the frame, never on the other two. Otherwise edge plants are double-counted or skipped |
| Percent cover | For plants you can't count as individuals (grass, moss). Visual estimate (observer error, often in classes like Braun-Blanquet ⚑) or point-intercept (pins or grid points hit). Scales to area covered, **not to a number of individuals** |
| Quadrat size | 0.25 m² or 1 m² for meadow herbs is the common classroom choice ⚑ |
| Confounders | Shady spots are also wetter; the path near the gate is trampled. A density difference across the field may have more than one cause |

**Mark-recapture**

| Idea | Content |
| --- | --- |
| Method | Catch M, mark, release, wait for mixing, catch C, of which R are marked. M/N ≈ R/C |
| Lincoln-Petersen | N̂ = MC/R. Biased high when R is small; undefined at R = 0. Var ≈ M²C(C−R)/R³ ⚑ |
| Chapman | N̂ = (M+1)(C+1)/(R+1) − 1. Nearly unbiased when M + C ≥ N ⚑; defined at R = 0. Var = (M+1)(C+1)(M−R)(C−R) / ((R+1)²(R+2)) (Seber) ⚑ |
| Rule of thumb | R ≥ 7 for a usable estimate (Robson and Regier 1964) ⚑. Normal CIs are poor at small R; skewed |
| Assumptions | (1) Closed: no births, deaths, immigration, emigration between samples. (2) Marks not lost or missed. (3) Marking doesn't change survival or behaviour. (4) Equal catchability in sample 2. (5) Marked animals mix back into the population |

**Violations and their direction** (all reachable as hidden traps, §3)

| Violation | Effect on R | N̂ |
| --- | --- | --- |
| Trap-happy (marked return to bait) | too high | **under** |
| Trap-shy (marked avoid traps) | too low | over |
| Marks rub off | too low | over |
| Marking kills or exposes marked animals | too low | over |
| Unmarked immigrants arrive | marked fraction diluted | over (of N at marking) |
| Short interval, poor mixing, traps in the same spot | too high | under |
| Heterogeneous catchability (some always caught) | too high | under |
| Random deaths or emigration hitting marked and unmarked equally | ratio unchanged | still estimates N at marking time ⚑ |

**Organisms.** Meadow: a counted herb (dandelion or white clover rosettes), a cover species (grass, moss); ground beetles in pitfall traps, marked with a paint dot on the elytra. Grasshoppers with a sweep net are the alternative. Densities (rosettes m⁻², beetles ha⁻¹), catch per trap-night, paint retention per day: all ⚑.

---

## 2. Student experience

| Phase | The student | Template piece |
| --- | --- | --- |
| **Survey** | Arrives at the gate; flies the field once from above: patches, shade, a wet hollow, the path | field scene, intro |
| **Plan (Ch. 1)** | Question ("How many dandelions?"), quadrat size, n, strategy (random, haphazard, stratified, transect), count or cover. Critique beside it (DM) | design screen (yeast's) |
| **Lay out** | Two baseline tapes along field edges; random coordinates drawn, or spots clicked on the map | field + map |
| **Sample** | Travels to each spot, drops the frame, close-up of the ground, counts rosettes by clicking (edge rule decided on boundary plants) or estimates cover. "Do the rest" after three by hand | quadrat level, counting |
| **Analyse** | Table of counts, running mean vs n, mean, SE, CI, N̂; variance:mean ratio | data panel |
| **Feedback (Ch. 1)** | Rubric; reveal the true map and N; run the strategy 100 times | feedback screen |
| **Plan (Ch. 2)** | Traps (number, layout), mark type, interval (days), sessions | design screen |
| **Catch 1** | Sets pitfall traps, waits a night, empties them, marks and releases (M) | field, days clock |
| **Catch 2** | Waits the interval, empties traps, sorts marked from unmarked (C, R) | field, sort |
| **Estimate** | Picks a formula, types N̂, CI | data panel |
| **Feedback (Ch. 2)** | Reveal true N and which assumption broke (traps on a level the student never saw); run-100 L-P vs Chapman | feedback |

---

## 3. Sampling decisions and how they are graded

**Decision space**

| Choice | Options | Cost |
| --- | --- | --- |
| Quadrat size | 0.25, 0.5 (a 0.71 m frame), 1 m² | counting time ∝ area × density |
| n quadrats | 3 to 40 | minutes of field time (budget) |
| Strategy | random coords, haphazard (click), stratified (draw strata), transect (line + spacing) | none |
| Measure | count, percent cover (visual or grid points) | grid points slower |
| Traps | 4 to 25, grid or clustered, placed on the map | setup time |
| Mark | paint pen (durable), nail polish (chips), chalk (rubs off) | ⚑ retention |
| Interval | 1 to 14 days | days |
| Sessions | 2 (L-P), or 3+ (Schnabel, later) | days |
| Double-mark a subset | yes / no | handling time; measures mark loss |

**Traps** (nature punishes silently; critique flags before the run)

| Trap | What nature does | Flag |
| --- | --- | --- |
| Haphazard spots | Student-chosen spots sit on denser patches (and near the gate): N̂ biased | not random |
| n = 3 on a clumped field | Huge SE, or zero-count luck | low n for this pattern |
| Random on a gradient, no strata | Unbiased but wide CI | stratify? (advice, not error) |
| Transect spacing = clump spacing | Systematic over- or under-count | reveal only |
| Edge plants all counted | Inflated D by roughly perimeter/area | edge rule |
| Cover scaled to a count | Category error | names it |
| Look-alike species (catsear vs dandelion) | Misidentified rosettes inflate counts | hand lens check |
| Too few traps, short run | R < 7, L-P wild | low R |
| Interval 1 day, traps not moved | Poor mixing, R high, N̂ low | mixing |
| Interval 14 days | Immigration, births, mark loss | closure |
| Chalk mark | Marks lost, N̂ high | mark durability |
| Baited traps, trap-happy species ⚑ | R high, N̂ low | catchability |
| L-P with R ≤ 2 | Unstable, biased high | use Chapman |

**Rubric**

| Criterion | Full marks |
| --- | --- |
| Question | names species, area, quantity (count or cover) |
| Randomization | random or stratified-random coordinates, method stated |
| Sample size | justified by the running mean or a pilot SE |
| Counting rule | edge rule stated and applied; ID checked |
| Estimate | D and N̂ with units, SE or CI, area used correctly |
| Mark-recapture design | R expected ≥ 7, interval allows mixing yet keeps closure |
| Assumptions | each named with how this design meets it, or how it was tested (double mark, third session) |
| Formula | Chapman when R is small; CI reported |
| Conclusion | estimate with uncertainty; direction of any likely bias named |

---

## 4. The field as a stage

| Concern | Bench labs | Field |
| --- | --- | --- |
| Unit | 1 cm | **1 m** (a new rung above Bench on README's zoom ladder) |
| World | bench top at y = 0, studio env | meadow 50 × 50 m ⚑ on a low heightfield, sky env, sun, soft fog at the hedges |
| Light | `studioEnv` | sun + hemisphere sky, long shadows optional; shade patches are real tree shadows |
| Vegetation | a few props | thousands of rosettes and tufts, instanced, placed from the truth model (§6); far grass as a texture |
| Camera | one rig, Watch pans in x (`follow.js` rule 1) | **ground rig**: fixed pitch and height, slides in x **and** z; "plan" view straight down for the map; close-up drops to the frame |
| Navigation | orbit | click a spot on the map or the ground to travel (eased flight, no free walking in v1); WASD optional |
| Picking | props by `ix.register` | raycast to ground → field coords; plants in a close-up are registered per instance |
| Chrome | card, procedure, zoom circles | same, plus a **map panel** (2D plan: tapes, quadrats, traps, strata, later the truth heatmap) inset via `chromeInsets(..., { right: ['.field-map'] })` |
| Hands | `hands.js` at cm | none at field scale; the frame drops from above, the trap lid lifts |
| Watch | `follow.js` | travels quadrat to quadrat, one flight per sample, rule 4's move budget still applies |

The bench UI survives: card, phases, Watch/Hands-on, zoom circles. What changes is the rig contract (x-only pan becomes a 2D ground rig) and a scene that is not built on `makeBench`.

---

## 5. Responses and interaction

| Input | Where | NEW? |
| --- | --- | --- |
| Click a target to run a step | lay out, traps | exists (`interact.js`) |
| Design screen pickers, steppers, critique | plan | from YEAST-DESIGN (new there) |
| Click a spot on the map or ground | haphazard spots, traps, transect line | **NEW** (ground picking) |
| Draw strata rectangles on the map | plan | **NEW** |
| "Draw coordinates" (RNG, shown as a random number table row) | lay out | **NEW** |
| Click each plant in the frame to count it | sample | onion cell counting exists; per-instance plant picking **NEW** |
| Include / exclude a boundary plant | sample | **NEW** (edge rule as a choice) |
| Cover: slider in classes, or click grid points hit | sample | **NEW** |
| Hand lens: is it a dandelion? | sample | panel question (exists) |
| "Do the rest" | sample, sort | exists (fly sort) |
| Sort marked from unmarked | catch 2 | fly sort pattern |
| Pick a formula, type N̂ and CI | estimate | **NEW** (typed answer, from yeast) |
| Run 100, Reveal | feedback | from yeast |

---

## 6. Model / state

**Truth, seeded per session** (`newSession(seed)`, `core/random.js`; same design + seed replays).

- Field: size, heightfield, `moisture(x,z)`, `shade(x,z)`, `trampling(x,z)` (path from the gate). Moisture and shade correlate on purpose.
- Plants, per species, a point process chosen by the instructor or seed:

| Pattern | Process | Variance:mean |
| --- | --- | --- |
| random | homogeneous Poisson, λ | ≈ 1 |
| clumped | Thomas process: Poisson parents, Gaussian offspring (σ, mean per clump) | > 1 |
| gradient | inhomogeneous Poisson, λ(x,z) from moisture, shade, trampling | > 1 field-wide, ≈ 1 within strata |
| regular (optional) | inhibition (min distance) | < 1 |

- Look-alikes: a second species mixed in at a rate ⚑, misread unless checked.
- Animals: N_true beetles, each a home-range centre (biased to moisture), range radius, catchability `p_i` (log-normal heterogeneity), behaviour response `b` (1 neutral, > 1 happy, < 1 shy, applied after first capture), mark retention per day by mark type, daily immigration, emigration, death, and births if the interval spans emergence.

**Computed**

- Quadrat count = plants inside the frame under the student's edge rule (+ look-alikes unless checked). D, s, SE, CI, N̂, running mean, variance:mean.
- Bias diagnostic: true λ at chosen spots vs field mean (haphazard selection shows here).
- Catch per trap-night: Σ over animals of `p_i × b × overlap(home range, trap)`; M, C, R; L-P, Chapman, their SEs.
- Truth reveal: N_true, true D map, which violation moved R and by how much.

**Run it 100 times.** Outcome is a pure function of (design, seed), no rendering. Two modes: same field, new sample (sampling distribution of N̂ for this strategy: bias = centre vs truth line, precision = spread) and new field, same strategy (how strategy holds across patterns). Plots: histogram of N̂ with true N, CI coverage (how many of 100 CIs contain N), L-P vs Chapman side by side at small R.

**Named lab state** (what verbs change, levels bind to): `phase`, `quadrats[]` `{x, z, size, count, cover, edgeIn[], checked}`, `selected` (quadrat or trap), `traps[]` `{x, z, open}`, `day`, `session`, `marked` ids, `catch[session]`.

---

## 7. Zoom levels

| Level | Scale | Shows | Time mode (Arch. §3) | State it reads |
| --- | --- | --- | --- | --- |
| Field | 1 m | meadow, tapes, frames, traps, shade moving with time of day | the procedure clock | everything |
| Quadrat | 1 cm | the ground in one frame: rosettes, grass, the edge, a beetle passing | synced (`selected` quadrat) | its plants from the truth model |
| Organism | 1 mm, hand lens | dandelion vs catsear leaves (hairs, latex); a beetle's paint dot, worn or intact | synced | `selected`, mark age |
| Population map | 1 m, plan | true density heatmap, beetle home ranges, traps | explainer at reveal only | truth (held) |

Chapter 2's field runs **live, driven by state** between sessions: beetles wander their ranges while the days clock runs; nothing to scrub until a trap is emptied.

**Explainers** (offered by steps as "why?")

| Explainer | Level | Holds at entry |
| --- | --- | --- |
| Why haphazard drifts | population map | the student's spots over the true heatmap |
| Why clumps need more quadrats | population map | the seed's pattern, frames dropped one by one, running mean |
| What trap-happy does to R | population map | the session's traps and marked beetles |
| Where the formula comes from (M/N = R/C) | generic | a bag of 100 beads, says it is idealized |

---

## 8. Props

| Prop | Exists (catalog key) / needed | Notes |
| --- | --- | --- |
| Quadrat frame | **needed** | 0.5 / 0.71 / 1 m square, optional 10 × 10 string grid for cover; `setSize`, drop pose |
| Tape measure, 30 to 50 m reel | **needed** | baselines; `setLength(m)` unspools |
| Ranging pole / marker flag | **needed**; `plantTag` serves as a stake | corners, strata, trap sites |
| Clipboard + data sheet | **needed** | the field notebook |
| Pencil | `pencil` | |
| Hand lens | **needed** | organism level entry |
| Rosette plants (dandelion, catsear, clover, plantain) | **needed** | instanced field variants + a close-up variant; `plants.js` is pea only |
| Grass tufts, moss | **needed** | instanced, cover species |
| Meadow ground (heightfield, soil, path, hollow) | **needed** | a Scene, not a prop |
| Hedge or tree for shade | **needed**; `tree/tree.js` is a kit global, port per Architecture §7 | |
| Pitfall trap | `cup` (plastic cup) sunk in soil + **needed** rain cover | `setOpen` |
| Ground beetle | **needed** | instanced like `flyswarm`; `setMark(age)` |
| Paint pen / nail polish bottle | **needed**; `marker` is close | mark types differ in retention |
| Collecting jar | `jar` (powder jar) re-labelled, or **needed** clear tub | holding beetles before release |
| Forceps | `forceps` | handling |
| Timer / watch | `timer` | |
| Sweep net, grasshopper | **needed** (variant) | |
| Pond variant: funnel trap, dip net, pond snail | **needed** | later |

PropsWishlist's "field with quadrats" setting covers the scene; none of the outdoor props exist yet.

---

## 9. Verbs

| Verb | From | To | Capabilities checked |
| --- | --- | --- | --- |
| `travel` | camera | field point | **new**: ground rig flight, not a prop verb |
| `lay` | tape reel | field edge | `unspools` (**new**) |
| `drawCoords` | RNG | quadrat list | none; writes state |
| `drop` | quadrat frame | ground point | `carryable` → `ground` (**new** target kind) |
| `count` | student clicks | plants in frame | `countable` (**new**); output is a data row |
| `estimateCover` | slider / grid | frame | `gridded` (**new**) |
| `inspect` | hand lens | plant or beetle | opens organism level |
| `setTrap` | cup | ground point | `sinks` (**new**) |
| `wait` | days clock | | time-lapse in days (yeast's `wait` in minutes) |
| `empty` | trap | jar | `holdsAnimals` (**new**) |
| `mark` | paint pen | beetle | `markable` (**new**) |
| `release` | jar | ground | |
| `sort` | jar | marked / unmarked tallies | fly sort pattern |

`count` and yeast's `measure` are the same kind: a verb whose output is a reading.

---

## 10. What this asks of the library and the lab template

- **Outdoor stage.** `createStage` option (or `createFieldStage`) with sky env, sun, fog, metre units, no bench; near/far planes for 50 m. Same `onFrame`, `views`, `insets`, `focus`.
- **Field rung on the zoom ladder**: 1 unit = 1 m, above Bench. README's table and `kit/scale.js` both gain it.
- **Ground rig in `follow.js`**: pans in x and z at fixed pitch, plan view, flights between points; rule 1 generalized, not forked.
- **Ground picking**: raycast to terrain, return field coords; `ix` targets that are places, not props.
- **Instanced scatter module**: places thousands of plant instances from a point list, LOD by distance, per-instance pick in close-up. First consumer of a truth model that drives geometry.
- **Point-process module** (Poisson, Thomas, inhomogeneous, inhibition) on seeded `rand()`; shared with any later spatial lab (Gause, Paine).
- **Agents module**: home ranges, wandering, capture probability; live-driven-by-state level.
- **Days clock**: `wait` in days with time-of-day light; distinct from minute time-lapse.
- **Map panel**: a 2D plan synced to the 3D field, editable (strata, traps, spots). Reused for the reveal heatmap.
- **From YEAST-DESIGN, shared**: design screen, critique engine, data panel, stats (mean, SE, CI, t), run-100, reveal, notebook log. This lab is their second consumer, which is when they become modules.
- **Typed-answer check**: compare the student's N̂ to the computed one from their own data, not the truth.

---

## 11. Open questions

1. Meadow only, or a pond variant (snails, newts) from the start?
2. Ground beetles in pitfalls, or grasshoppers with a sweep net? Pitfalls make trap placement a decision; nets make effort one.
3. Free walking at all, or map-click travel only?
4. Count only in v1, percent cover later?
5. Should haphazard bias come only from the student's own clicks, or also from a modelled "walker" for students who click fairly?
6. Schnabel (3+ sessions) in v1, or Lincoln-Petersen and Chapman only?
7. Stats depth: SE and CI only, or a t-test between strata (sun vs shade, the confounded comparison)?
8. Which hidden traps are on by default, and does the instructor pick them (DM)?
9. Real seconds per field day in chapter 2?
10. Kettlewell's moths as a historic third chapter on the same machinery?
11. Which ⚑ to source first: plant densities, beetle catch rates, mark retention, Chapman's M + C ≥ N condition.
