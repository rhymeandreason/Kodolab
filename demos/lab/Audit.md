<!-- KIND: reference: open logic gaps in the generated-lab runtime, by class, with the failure each predicts. Load before fixing generated-lab bugs, and remove an item once it is fixed. -->

# Generated-lab gaps

What a generated lab (a JSON spec from `docs/LabSpec.md`, run by `lab/gen/run.html` through `lab/spec.js`) still gets wrong. From an audit at `594e36d4`; the fixes merged since (one label contract, the bench-wide wait clicked on the timer, chaining for pour/scoop/stir, captions paired by act, the node replay in `lab/gen/replay.js`, text checks, read-only put-back, derived precision, pick pads for hidden props, container mass, sized tubes, the lapse under way, every prop pickable, spread ejects, read framing and pacing, numbered row names, the exaggerated core labelled, captions named from the rules' inputs) are removed. File references name the function, since line numbers move. **Seen** = read in code. **Inferred** = follows from code, not watched in a browser.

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
| O | Verb poses assume one prop shape | A pose is a function of both props' boxes and what holds them, checked on the smallest and largest. |

## Open gaps

### A. Instruments
- **Catalase ignores temperature** (rules.js `catalase`); nothing on the bench carries temperature. "Catalase at 0, 20, 40, 60 °C" shows identical foam. *The enzyme rule in Tier 1 reads temperature; until then the validator warns (it does).* (seen)
- **Most instruments cannot be read.** Thermometer, pH meter, spectrophotometer, stopwatch, kitchen scale and triple beam look readable but have no `reads`; a model will read them, fail, then type the number into text. *Give each a reading from state, or mark them display-only in the reference.* (seen)

### B. Magnitudes
- **Card clock tops out at hours** (the card's `clock` in spec.js). Days-long labs (24 in `Inventory.md`) read "52 h 00 min". *Days above 48 h, as the lapse caption does.* (seen)
- **The balance has no maximum** (`weighs` in behaviours.js). A 250 mL beaker of water reads 250.00 g on a balance labelled max 200 g. *Display Err over max, or a validator warning.* (seen, low)

### F. Defaults
- **A bare `jar` holds baking soda** (catalog `jar`). A model picking `jar` for starch scoops baking soda. *The validator warns (it does); better, a bare jar is empty.* (seen)
- **A wash bottle with no contents and no name** prints a blank title under WASH. (seen, low)

### H. Text defaults
- **The closing caption** says "Lab complete." for any lab without a `complete.caption` or an `of` prop. *Derive it from the table or the last rule.* (seen, low)

### K. Reference (LabSpec.md)
- Maker options are not printed, and descriptions are cut at about 160 characters (balance, burette, water bath, hot plate): capabilities the model cannot use.
- Nothing says what is not modelled (temperature, pH, colour indicators), so the model writes captions that claim colour changes the bench never shows.
- `cut` does not say what length a core starts at or that it only shortens (partly noted now: "about 3 to 5 cm").
- Coordinates and spacing guidance give no prop sizes.
- dpip is marked unavailable: lamps have no state its rule can read. *A lamp prop with `lit` state.*
- Maker options are checked only for makers that destructure them: the 36 that pass the rest on (`...o`: reagentbottle, jar) take any key unwarned.
- Declared rules may name `if: { light | heat }`, but nothing on a generated bench sets `lit` or `heated`: such a rule never runs (the validator warns). Same root as dpip.

### O. Verb poses (`tools/verb-sheet.js`)
Generated benches get the fixes (`spec.layout`); hand-built labs keep their own poses.
- **wash bottle's open clip** ends with the cap and nozzle hovering over the bottle, where the reagent bottle's hides its cap. (seen, low)
- **attach to a low clamp** holds a tube by its neck, so a jaw mounted 4 cm up (the verb sheet's rows) leaves the body through the bench; the carry's 4 cm hop can clip a rack's plate. (seen, low)
