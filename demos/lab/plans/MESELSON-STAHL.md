# Meselson–Stahl: how DNA copies itself

* **The student learns:** each new DNA double helix keeps one old strand and builds one new one (semiconservative), and how three rival models were tested by predicting bands and crossing out the ones the data contradicted.
* **The platform tests:** ruling out hypotheses as the response structure. Every model's prediction sits beside the observation, and each sample can strike a model off. If this works, Hershey–Chase, Avery and Beadle–Tatum reuse the board.

LabsWishlist §2 #18 (Historic, phase 3), §4 "How to present them", §4c. ⚑ = source check before it becomes a constant.

---

## 1. The science

**The 1958 experiment** (Meselson and Stahl, PNAS 44:671, Caltech).

| Topic | What the lab claims | Check |
| --- | --- | --- |
| Label | E. coli grown ~14 generations with ¹⁵NH₄Cl as the only nitrogen source, so every N in its DNA bases is ¹⁵N | ¹⁵N enrichment of the salt ⚑ |
| Switch | A tenfold excess of ¹⁴NH₄Cl added to the growing culture; from then on new DNA is made from ¹⁴N | "tenfold" ⚑ |
| Sampling | Samples at fractional generations (0, 0.3, 0.7, 1.0, 1.1, 1.5, 1.9, 2.5, 3.0, 4.1 in Fig. 4); generation = doubling of cell number | the list, and the doubling time in their medium ⚑ |
| No purification | Cells lysed with SDS; the lysate goes straight into CsCl. The gradient itself separates DNA from protein and debris | |
| Gradient | CsCl solution near 1.71 g/mL, spun in a Spinco Model E analytical ultracentrifuge, ~44,770 rpm, ~20 h, 25 °C. Cs⁺ sediments until sedimentation and diffusion balance: an equilibrium density gradient across a ~1 cm column. Each DNA settles where solution density equals its own buoyant density (isopycnic) | rpm, hours, ×g (~140,000) ⚑ |
| Readout | UV absorption photographs of the spinning cell (DNA absorbs near 260 nm), then microdensitometer tracings. Band area ∝ DNA amount | |
| Densities | ¹⁴N DNA ~1.710 g/mL, ¹⁵N DNA ~1.724, difference ~0.014; hybrid midway (~1.717). The paper's own mix of gen 0 and gen 1.9 calibrates "midway" | all three ⚑; the model reads them from one table |
| Why ¹⁵N is heavier | ~3.75 N per base pair on average at 50% GC; the extra neutrons raise buoyant density ~0.8%. Do not derive it in the model: hydration and Cs⁺ counterions set buoyant density | |
| Band width | Set by molecular weight (sedimentation vs diffusion). The DNA was sheared fragments (~7 × 10⁶ Da), not whole chromosomes | M ⚑ |
| Heat denaturation | Hybrid DNA heated (~100 °C, ~30 min ⚑) gave two new species in equal amounts, each ~half the molecular weight, ~0.015 g/mL apart: a ¹⁵N subunit and a ¹⁴N subunit. Single strands band denser than duplex | conditions and densities ⚑ |
| Their caution | The paper calls them "subunits" and did not claim they were single polynucleotide strands. The lab keeps that wording until the zoom shows strands | |

**What each model predicts** (native DNA; band position as fraction heavy `f`, ratio by DNA mass). `ρ(f) = ρL + f·(ρH − ρL)`.

| Gen | Conservative | Semiconservative | Dispersive |
| --- | --- | --- | --- |
| 0 | H | H | H |
| 1 | H : L = 1 : 1 | all HL | one band, f = ½ |
| 2 | H : L = 1 : 3 | HL : L = 1 : 1 | one band, f = ¼ |
| 3 | H : L = 1 : 7 | HL : L = 1 : 3 | one band, f = ⅛ |
| 4 | H : L = 1 : 15 | HL : L = 1 : 7 | one band, f = ¹⁄₁₆ (merges with L at the cell's resolution) |
| n | heavy fraction 2⁻ⁿ | hybrid fraction 2¹⁻ⁿ | f = 2⁻ⁿ |

**After heat denaturation** (single strands; strand mass fractions):

| Gen | Conservative | Semiconservative | Dispersive |
| --- | --- | --- | --- |
| 1 | H : L = 1 : 1 | H : L = 1 : 1 | one band, f = ½ |
| 2 | 1 : 3 | 1 : 3 | one band, f = ¼ |

**Elimination, exactly:**
* **Gen 1 rules out conservative:** one band, at the hybrid position; no heavy band, no light band.
* **Gen 1 does not separate semiconservative from dispersive** in native DNA. Two routes do: **gen 2** (two bands, HL and L, equal; dispersive predicts one band at ¼) or **denaturing gen 1** (heavy and light subunits; dispersive predicts one band at ½). The brief named gen 2; denaturation is the second route, and both are in the 1958 paper.
* **Denaturation cannot separate conservative from semiconservative** (same strand ratios). Native gen 1 already did.
* Strictly, the data fit "a duplex of two subunits, each conserved and passed whole to one daughter". That it is Watson–Crick's two strands came later; the lab says so on the complete card.

**Between generations** (fractional samples). Idealized: each duplex copies once per generation, asynchronously. Semiconservative, 0 < g < 1: heavy `2^(1−g) − 1`, hybrid `2 − 2^(1−g)`; g ≥ 1: hybrid `2^(1−g)`, light the rest. Conservative: heavy `2^(−g)`. Dispersive: one band at `f = 2^(−g)`, broadened while some molecules are mid-copy. The 0.3 and 0.7 samples show H and HL together, which conservative never shows: a third route, worth a question.

## 2. Student experience

| Phase | The student |
| --- | --- |
| **1957** | Reads what is known (§4), meets the three models as Delbrück and Stent framed them, sketches each one's gen 1 bands |
| **Label** | Grows E. coli on ¹⁵N for 14 generations (time-lapse, flask turbidity), takes the gen 0 sample |
| **Switch** | Adds the excess ¹⁴NH₄Cl. The generation clock starts |
| **Sample, lyse, spin** | At each chosen generation: pipette a sample, lyse with SDS, mix into CsCl, load the analytical cell, spin. First spin is hands-on and scrubbable (gradient forms, DNA focuses into a band); later spins are "repeat" |
| **Predict, then reveal** | Before each photograph: draws or picks each model's bands for this generation. The photo develops beside the three predictions |
| **Read** | Clicks bands on the UV photo; densitometer trace and a density read from the calibration (gen 0 + light marker) |
| **Eliminate** | Marks each model still standing or ruled out, and says which band did it |
| **Denature (extension)** | Heats a gen 1 sample, predicts again, spins: subunits split |
| **Conclude** | The complete card: semiconservative, the "subunit" caution, then the zoom to strands |

## 3. Predictions and elimination

**The board.** Three columns (one per model) plus an Observed column, one row per sample. Each cell is a narrow strip drawn the way the UV photograph reads: density axis horizontal, heavy to the right, matching Fig. 4 ⚑. Rows fill as the student goes, so by gen 2 the whole history is visible at once.

**Data format** (one sample, one model):

```js
{ g: 1, model: 'dispersive', native: true,
  bands: [{ f: 0.5, amt: 1 }],            // f = fraction ¹⁵N, amt = share of DNA mass
  source: 'student' | 'model' }
```

The model's own prediction is computed from §1's formulas, never typed. The observation is `observe(g, native)`: the semiconservative truth plus seeded noise (band position jitter, width from M, trace noise).

**Two kinds of wrong, handled differently.**

| Wrong | Example | Response |
| --- | --- | --- |
| Misreading a model | Draws one band at ½ for conservative | Never graded (AddingALab §4). After reveal the model's own prediction ghosts in beside theirs, with one line of its logic ("old helix stays whole, so heavy stays heavy") |
| Wrong elimination | Rules out semiconservative at gen 1, or keeps conservative | Graded. Asks again, pointing at the band that decides it. Ruling out dispersive at gen 1 is "too early: what would tell them apart?" |
| Premature certainty | Calls it after gen 1 | Allowed, flagged; dispersive stays on the board until gen 2 or denaturation |

**Layout.** At 1440 × 900: board in the side panel (four columns × up to 6 rows, strips ~40 px tall); bench and zoom circles keep the stage. A ruled-out column greys and keeps its strips; the striking band gets a mark. Fold rule: an answered row collapses to its strips.

## 4. Historic framing

| What the student has | When |
| --- | --- |
| Watson–Crick double helix and its "copying mechanism" remark (1953); Delbrück's objection that untwisting a long helix is hard, and his dispersive scheme (1954); the three names (Delbrück and Stent, 1957) | At the start |
| Earlier tries were ambiguous: Levinthal's ³²P phage autoradiography, Taylor's tritiated thymidine in bean chromosomes (1957), at chromosome scale, not molecule ⚑ | At the start, one line each |
| The density-gradient method itself (Meselson, Stahl and Vinograd, 1957) | Label phase |
| Which model is right | Never stated before the gen 1 photo; semiconservative is not coloured or ordered first (columns alphabetical, or shuffled per session) |
| "Strands", "replication fork", helicase | Only after Conclude. Before it, "subunit" and "half" |

Avoid hindsight: no green check on semiconservative until data rules the others out; the intro does not say "prove". Credit both scientists and the method's co-inventor; the "most beautiful experiment" tag is a quote, used once if at all.

## 5. Responses and interaction

| Input | Use | New? |
| --- | --- | --- |
| Click a prop | Flask, pipette, CsCl bottle, cell, rotor (`interact.js`) | no |
| Pick a prediction tile | Fast path: 4 to 6 band patterns per row | partly (Mendel's ask card) |
| Draw bands on a strip | Drag to place a band at a density, drag up/down for amount; snap optional | **NEW** |
| Mark a model out / standing | Toggle on the board column, plus "which band" click | **NEW** (elimination response) |
| Choose when to sample | Generation slider on the culture, snaps to 0, 1, 2, 3, 4; fractional unlocked later | **NEW** (time as a choice) |
| Click a band on the photo | Reads position into density | no (Gel's measure, Pigments' strip) |
| Scrub the spin | Gradient forming, bands focusing | no (`watch`) |
| Denature toggle | Heat block on a sample | no |

## 6. Model / state

| Quantity | Type | Notes |
| --- | --- | --- |
| `RHO` | `{ L, H, ssShift }` g/mL | One table, ⚑; every position reads it |
| `culture` | `{ g, label: '15N' \| '14N', switchedAt }` | `g` in generations since switch, negative while labelling |
| `samples` | list `{ g, native, bands: [{f, amt}] }` | `bands = MODELS.semi(g, native)`, the truth |
| `MODELS` | `{ conservative, semi, dispersive }`, each `(g, native) → bands` | §1 formulas; the board and the explainer read them |
| `spin` | `{ t (h), rpm }` | Gradient `ρ(r, t)` relaxes to equilibrium; band width `σ(t) → σ∞(M)` |
| `noise` | seeded per sample | Position jitter ≪ (ρH − ρL)/2, so the gen 2 call is safe (AddingALab §4 noise rule) |
| `board` | `{ predictions[g][model], verdicts[model] }` | Panel state, survives rebuild |

* Photo = `render(bands, RHO, σ, noise)`. Bench cell, panel photo and densitometer trace all read it, so they cannot disagree.
* Replay: same seed and sample list give the same photos.

## 7. Zoom levels

| Level (scene) | Scale | Shows | Clock (Arch §3) | Holds |
| --- | --- | --- | --- | --- |
| Bench | 1 cm | Flask, centrifuge, cell, photo | procedure | everything |
| Centrifuge cell | 1 mm | The ~1 cm sector cell: Cs⁺ piling outward, density colour ramp, DNA bands narrowing to their isopycnic positions | **synced** to spin `t` | `samples[k]`, `spin` |
| DNA in the band | 1 nm | Short duplexes (Duplex.trace) in the band, each strand coloured ¹⁵N or ¹⁴N; a heavy, hybrid and light molecule side by side at their densities | **live, driven by state** (sample `g`, native or denatured) | sample's strand populations |
| E. coli on ¹⁵N (optional) | 1 µm | Ammonium in, nitrogen into bases, the chromosome darkening over generations | **synced** to `culture.g` | `g` |
| **Three ways to copy** | 1 nm | One scene, one parent duplex, three hypothetical mechanisms in turn: whole helix copied and parent kept; strands separate and each templates; pieces of old and new interspersed. Each runs two generations so the strand colours become the board's bands | **explainer**, holds the generation the student is on; **declares itself idealized** (two of the three never happen; the captions say "hypothetical") | `g`, which models are ruled out (struck ones replay greyed) |
| Why the bands sit where they do | 1 mm, the cell as a diagram | Density ramp vs radius, the three densities marked, the calibration mix | **explainer**, holds the student's photo | sample |

* **Reuse, not duplicate:** `dna-replication.html` already shows one fork opening, antiparallel strands and one dNTP joining. The semiconservative branch of "Three ways to copy" ends by handing off to it (link out, or mount its fork as a scene if it is extracted), rather than rebuilding the fork.
* Strand colours ¹⁵N / ¹⁴N go in `palette.js` as tokens; never typed (CLAUDE.md). `kit/nucleic.js` already draws a melted end as stubs, which the denatured view needs.
* SCIENCE.md §5: conservative and dispersive motions imply mechanisms that do not exist. Keep them schematic (no enzymes drawn) so they read as hypotheses.

## 8. Props

| Prop | Status | Notes |
| --- | --- | --- |
| Culture flask | exists: `erlenmeyer`, `erlenmeyer500` | Needs turbidity over time |
| Shaking water bath / shaker | **needed** (PropsWishlist "rocker / shaker") | `waterbath` exists, no shaking |
| Reagent bottles (¹⁵NH₄Cl, ¹⁴NH₄Cl, SDS, CsCl) | exist: `reagentbottle*` | Labels |
| Serological pipette, conical tubes, balance | exist: `serological`, `conical15`, `balance` | |
| Analytical ultracentrifuge (Spinco Model E) | **needed** (PropsWishlist §historic list: "ultracentrifuge with a CsCl gradient tube") | Big console, rotor chamber, UV optics, camera. `setSpeed`, `setScreen` like `microfuge` |
| Analytical cell (sector cell, quartz windows) and rotor | **needed** | `setGradient(ρ(r))`, `setBands([...])` |
| UV photograph / densitometer trace | panel, not a prop | Rendered from `render()` |
| Heat block or boiling bath | exists: `waterbath`, `hotplate`; dry heat block **needed** if modern | |
| Preparative ultracentrifuge and swing tube | **needed** only if open question 1 picks modern | |
| Microcentrifuge, UV lamp, spectrophotometer | exist, **wrong instruments**: do not substitute | |

## 9. Verbs

| Verb | Typed by capability | Lays down |
| --- | --- | --- |
| `grow(culture, medium, gens)` | `holdsCulture` | Generation clock, turbidity |
| `switchMedium(culture, salt)` | `holdsCulture`, salt `nitrogenSource` | `switchedAt` |
| `sample(pipette, culture)` | `carriesLiquid` | A sample at `g` |
| `lyse(sample, SDS)` | `lysable` | Event only |
| `mixGradient(lysate, CsCl, ρ0)` | `holdsLiquid` | Starting density |
| `load(cell, rotor)` / `spin(rotor, rpm, h)` | `seatsCell`, `spins` | Gradient and bands as functions of `t` |
| `photograph(centrifuge)` | `uvOptics` | The sample's photo into the board |
| `denature(sample, °C, min)` | `heats` | `native = false` |

From `hands.js`: `carry`, `pourPose`. From `core/tween.js`: `moveTo`, `anim`, `wait`.

## 10. What this asks of the library and the lab template

* **Hypothesis board** (the main ask). A template panel: N models × observations, each model a function `(conditions) → prediction`, the student's prediction stored beside it, a verdict per model with the evidence that struck it. Generic over the prediction's renderer (band strip here; counts for Hershey–Chase; growth yes/no for Beadle–Tatum and Avery). Graded verdicts, ungraded predictions, built in.
* **Band strip renderer and input**, shared with Gel's measure panel: draw from `[{pos, amt, width}]`, click to read, drag to place. Gel, Pigments and this lab all read positions off a 1D strip.
* **Density-gradient engine.** `ρ(r, t)` relaxing to equilibrium, isopycnic band positions and widths from a density table. Reused by the mRNA mini-sim (heavy ribosomes), "spin out the mitochondria" and the Hershey–Chase centrifuge (pellet vs supernatant is the degenerate case).
* **Strand lineage.** A tiny model where each strand carries a label and copying rules produce the next generation's duplexes; the board's predictions and the explainer's colours both come from it. Isotope tracking is a phase-3 library item (LabsWishlist §2 build order).
* **Generation clock as the step's input.** A time the student chooses to sample, recorded as a payload in the step log (as streak's gesture is).
* **Historic gating.** A per-step "what is known now" list the card and the vocabulary obey ("subunit" until Conclude).
* **Explainer with branches.** "Three ways to copy" is one scene with three beat sequences; the step-through template needs a branch selector or three short explainers on one scene.

## 11. Open questions

1. Instrument: the 1958 Model E with a UV photograph (true to history, the photo is the data), or a modern preparative spin with a visible band in a tube (familiar from textbooks)?
2. Predictions: draw bands freely, pick from tiles, or tiles first and drawing as a challenge mode?
3. Fixed samples (0, 1, 2, 3, 4) or the student picks when to sample, including fractional generations?
4. Denaturation: core step or extension? It is the cleanest dispersive kill and the only place "subunit" pays off.
5. Board orientation: density horizontal like Fig. 4, or vertical like a tube?
6. Show the paper's own photos (permissions ⚑) beside the student's, or redraw them from the published densities?
7. Where the lab ends: at the "subunits" caution, or with the strands zoom and a link to `dna-replication.html`?
8. Include the E. coli ¹⁵N uptake level, or leave the cell scale out?
