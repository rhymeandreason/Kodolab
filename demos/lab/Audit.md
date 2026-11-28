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
| N | Ledger and reactor break on combinations no lab tried | Amounts never go negative, every unit converts, and a rule can start whenever its inputs and conditions are met. |
| O | Verb poses assume one prop shape | A pose is a function of both props' boxes and what holds them, checked on the smallest and largest. |

## Open gaps

### A. Instruments
- **Catalase ignores temperature** (rules.js `catalase`); nothing on the bench carries temperature. "Catalase at 0, 20, 40, 60 °C" shows identical foam. *The enzyme rule in Tier 1 reads temperature; until then the validator warns (it does).* (seen)
- **Most instruments cannot be read.** Thermometer, pH meter, spectrophotometer, stopwatch, kitchen scale and triple beam look readable but have no `reads`; a model will read them, fail, then type the number into text. *Give each a reading from state, or mark them display-only in the reference.* (seen)

### B. Magnitudes
- **Card clock tops out at hours** (the card's `clock` in spec.js). Days-long labs (24 in `Inventory.md`) read "52 h 00 min". *Days above 48 h, as the lapse caption does.* (seen)
- **The balance has no maximum** (`weighs` in behaviours.js). A 250 mL beaker of water reads 250.00 g on a balance labelled max 200 g. *Display Err over max, or a validator warning.* (seen, low)
- **Foam stops at the rim** (glassware.js test tube `froth` and its `foam` measure, capped at the inner height). A tube is sized for its liquid (`tubeFor`), not for what the rules make in it: catalase-yeast's 10 mL of 3% peroxide gets a 22 mL tube and makes about 27 mL of foam, so the ruler reads the rim. *Size for the rule's product too, or let it spill and say so.* (seen)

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

### N. Ledger and reactor (`tools/fuzz-substances.mjs`; repros from the substance bench)
- **A pour larger than its source drives it negative** (`addFlow` in spec.js, copied in `gen/replay.js`: `mL / liquidML` uncapped). 10 mL buffer in b1, pour 25 mL b1 to b0: b1 holds -15 mL. 119 of 1006 sessions. (seen)
- **dpip's `lit` always reads undefined in a spec lab**: onsets are fixed at `rx.occurrences()` before the state reader is defined. Lamp on, chloroplasts and dpip, wait 1800 s: no change. (seen)
- **A lapse with no seconds cannot size itself while lysis runs and precipitate waits on it**: the done-time search reads the lapse's own length. spec.js throws; `gen/replay.js` overflows the stack (no guard). *Compare in real seconds.* (seen)
- **dna-fibres weigh 30 µg as 51 g**: the balance takes amount x density, and the amount is µg. (seen)
- **A core in a cup or reagent bottle is not held**, so osmosis never starts; a beaker works. (seen)
- **`transfer`'s `substance` is refused by the validator**, yet spec.js uses it to bring a substance in from off the bench: a generated lab can add only water from stock. (seen)

### O. Verb poses (`tools/verb-sheet.js`)
- **pour**: an upright source taller than `at` (2.6 cm over the mouth) sinks through its target before tipping; spec.js passes no `clear`. Pour opens the source but not a stoppered target (erlenmeyer50). (seen)
- **dip**: `quat` defaults to the start pose, so a tool lying on the bench goes in flat through the walls; `back` defaults to false, so every dip ends hovering. (seen)
- **lid**: on v2 openable props it does nothing (no `v.plays`, so the replay overwrites `setOpen`); on v1 props the cap floats above the vessel with no set-down. (seen)
- **discard**: no `within`/`len` from spec.js, so long props land across the bin; a prop parented to a rack reads world points in parent space and falls beside it. (seen)
- **move**: arc 0 by default, so props slide through tiles and racks; a rack has no top/floor/mouth, so a move to `rack.hole2` lands beside the rack. (seen)
- **scoop**: the handle follows the scoop's +x through the receiver beside the jar; the bowl digs at the rim. `library.json` lets a model scoop into a non-container (erlenmeyer, watch glass), which throws at build. (seen)
- **stir**: puts the rod's tip at `at`, so `at: "<vessel>.mouth"` (what a model writes, as pour aims there; lab/gen/salt-fizz does) circles the whole rod above the vessel. *Resolve any anchor of a container to a point under its liquid surface, and clamp r and lean to the inner radius.* Verb sheet row "rod at beaker50 mouth". (seen)
- **spin** pivots on the origin (the base), not `anchors.center`. **attach** jumps (dur 0.01) and grips the base, not the neck. **stir**'s radius and lean are not clamped to narrow vessels. **align** sinks into a rack's top plate and hides a core's zero under it. **cut** uses scissors closed, and the trimmed piece vanishes. (seen)
