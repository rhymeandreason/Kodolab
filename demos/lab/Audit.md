<!-- KIND: reference: open logic gaps in the generated-lab runtime, by class, with the failure each predicts. Load before fixing generated-lab bugs, and remove an item once it is fixed. -->

# Generated-lab gaps

What a generated lab (a JSON spec from `docs/LabSpec.md`, run by `lab/gen/run.html` through `lab/spec.js`) still gets wrong. From an audit at `594e36d4`; the fixes merged since (one label contract, the bench-wide wait clicked on the timer, chaining for pour/scoop/stir, captions paired by act, the node replay in `lab/gen/replay.js`, text checks, read-only put-back, derived precision, pick pads for hidden props) are removed. File references name the function, since line numbers move. **Seen** = read in code. **Inferred** = follows from code, not watched in a browser.

Fix a gap in the library or the validator, never by rewording the prompt.

## Classes

Each gap below belongs to one. The principle is what the library holds once the class is closed.

| | Class | Principle |
| --- | --- | --- |
| A | Instrument state assumes a procedure | An instrument reads what the bench holds at that moment; a rule that reshapes the procedure fires only when the procedure is done with what it moves. |
| B | Defaults not matched to magnitudes | Every precision, size, count and duration default comes from the quantities the lab measures. |
| C | Time per container, not per bench | Real time is one bench clock; waits merge; a wait no rule fills is caught before the lab ships. |
| D | Interaction blind to bench state | Pick geometry follows the current pose, visibility and stacking. |
| F | Catalog example content leaks | A maker's defaults are neutral; what a prop prints or shows comes from the lab. |
| G | Camera rules tuned for one case | A framing rule is a function of what it frames, checked on the smallest and largest case. |
| H | UI depends on optional text | Anything the page shows has a derived default; text only overrides. |
| I | Pacing assumes one occurrence | Repeats compress, and whatever is synced to an act scales with it. |
| K | Reference wording steers the model | The reference never uses a word it does not want copied, and says what is not modelled. |
| L | Drawn diverges from measured | A scale tool reads what is drawn under it, or the exaggeration is labelled. |
| M | Text types numbers the runtime owns | A number in generated text is checked against the spec or written by the runtime. |

## Open gaps

### A. Instruments
- **Containers have no mass** (`massIn` in spec.js; beaker, weigh boat). "Weigh the empty beaker, add 5 g sucrose, weigh again" reads 0.00 then 5.00 g, so a tare step means nothing. *Containers carry a glass or plastic mass from their geometry.* (seen)
- **Catalase ignores temperature** (rules.js `catalase`); nothing on the bench carries temperature. "Catalase at 0, 20, 40, 60 °C" shows identical foam. *The enzyme rule in Tier 1 reads temperature; until then the validator warns (it does).* (seen)
- **Most instruments cannot be read.** Thermometer, pH meter, spectrophotometer, stopwatch, kitchen scale and triple beam look readable but have no `reads`; a model will read them, fail, then type the number into text. *Give each a reading from state, or mark them display-only in the reference.* (seen)

### B. Magnitudes
- **Card clock tops out at hours** (the card's `clock` in spec.js). Days-long labs (24 in `Inventory.md`) read "52 h 00 min". *Days above 48 h, as the lapse caption does.* (seen)
- **The balance has no maximum** (`weighs` in behaviours.js). A 250 mL beaker of water reads 250.00 g on a balance labelled max 200 g. *Display Err over max, or a validator warning.* (seen, low)
- **The default test tube is 26 × 130 mm** (51 mL); "a test tube" in a protocol is 16 × 150. Foam and liquid heights read low by the area ratio. *Make the common size the default, or say which to pick.* (seen)

### C. Time
- **The card shows the step's first lapse only** (`lapsed ??= L` in spec.js). Amylase's "test with iodine every minute" (lapse, pour, lapse, pour in one step) shows the first minute, then nothing new. *The card shows the lapse under way at t.* (seen)

### D. Picking
- **Only props `text.objects` names are registered** (`runLab` in spec.js), so an unnamed tile, towel or rack cannot answer clicks for what it holds. *Register every prop for picking; name falls back to the catalog name.* (seen)
- **Props that change size keep their first pad** (`padHits` in interact.js): a puffed bag, a swollen core. (inferred, low)

### E. Placement
- **Put-backs return to the sample's last point**: Gemini blots every core at `towel.top`, so put-backs stack cores at one spot; `bore` with no `to` ejects every core at one spot beside the potato. *Landing spreads samples on the surface (layout.js `land`) for put-backs and ejects too.* (inferred)

### F. Defaults
- **A bare `jar` holds baking soda** (catalog `jar`). A model picking `jar` for starch scoops baking soda. *The validator warns (it does); better, a bare jar is empty.* (seen)
- **A wash bottle with no contents and no name** prints a blank title under WASH. (seen, low)

### G. Camera
- **Ruler read radius** (`readFrame` in spec.js, `max(2.5, v/2 + 1.5)`). A 0.4 cm foam reading frames 2.5 cm: the tube rim and scale are cut off. *Frame the measured stretch plus the measured prop's own box.* (seen)
- **A paced read is shorter than its camera move** (`readHold` 1.2 s focus vs `paceOf`): by the fourth weighing the read lasts 0.54 s, so the camera arrives after the reading. *Exempt `read` from pacing, or scale the move with it.* (seen)

### H. Text defaults
- **Table rows fall back to prop ids** (`tableAt` in spec.js): rows read "c0, c1" when a model leaves them out of `text.objects`. *Catalog name plus index ("Potato core 1").* (seen)
- **The closing caption** says "Lab complete." for any lab without a `complete.caption` or an `of` prop. *Derive it from the table or the last rule.* (seen, low)

### I. Pacing
- **Pace resets every step** (`paceOf` in spec.js). Gemini writes one step per sample (weighCore0..2), so Watch plays each weighing at full length. *Key repeats across consecutive steps of a phase.* (seen)

### K. Reference (LabSpec.md)
- The fallback reagent props (`lugol`, `methyleneblue`, `crystalviolet`, `safranin`) are not containers, so "the prop with water as contents" is an error for them.
- Maker options are not printed, and descriptions are cut at about 160 characters (balance, burette, water bath, hot plate): capabilities the model cannot use.
- Nothing says what is not modelled (temperature, pH, colour indicators), so the model writes captions that claim colour changes the bench never shows.
- `cut` does not say what length a core starts at or that it only shortens (partly noted now: "about 3 to 5 cm").
- Coordinates and spacing guidance give no prop sizes.
- dpip is marked unavailable: lamps have no state its rule can read. *A lamp prop with `lit` state.*

### L. Drawn vs measured
- **The ruler reads the unexaggerated core** (potato.js draws swelling 1.6x): after a soak the zero sits right and the end does not. *Read what is drawn, or label the exaggeration where the reading shows.* (seen)
- **Captions name one tissue and one enzyme source** (captions.js: "the potato", "the yeast's catalase", "climbs the tube"), whatever the rule's inputs. *Names from the rule's inputs.* (seen)
- **The cut caption types the requested length** ("Trim to 4 cm"), not the length reached. (seen)

### Validator checks still to add
| Check | Message |
| --- | --- |
| column unit vs reading unit | `column 'foam' is mm; the ruler reads cm` |
| maker option the maker ignores (needs options in library.json) | `reagentbottle takes label, sub; 'title' is ignored` |
| reagent named in text, contents only water | `'b1' is called "Amylase" but holds water: no rule will run` |
| held prop larger than its container | `c0 is 4.5 cm long; tube10 is 0.8 cm across` |
