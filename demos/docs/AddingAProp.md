<!-- KIND: recipe — load when building or changing a bench prop in lab/props/, one or a batch. Ends at a prop in the catalog with its thumbnail baked, not at a lab. `lab/PropsWishlist.md` is what to build next and how to run a batch of agents; `AddingALab.md` is the lab around the props. -->

# Adding a prop

A prop is a 3D object for the bench labs: `makeX(mat, opts)` in a `lab/props/` file, listed in `props/catalog.js`, which `props.html` and `gallery.html` both read. Every lab shares the library, so a prop changed for one lab changes it in all of them.

**Changing a prop** is §§4, 6 and 7 in short: keep its defaults, footprint and anchors · `grep -rn "makeX(" lab` and shoot each caller at its step (`node tools/shot.js <lab> --step <id>`) · shoot the prop itself · re-bake its thumbnail · commit the `.webp` with the code. A pale or flat prop vanishes on the viewer's paper: zoom in before judging it.

## 1. Reuse first

`lab/props.html` searches the catalog (`/`), shows every prop as a tile (`G`), then one at a time with its sliders (`props.html#<key>`). **For a prop's call, origin, anchors and setters, read its entry in `props/catalog.js`, not its source.** A size or colour of a prop that exists is an option on it, not a new prop.

## 2. Where it goes

In its category file in `lab/props/`, even if only one lab uses it, so the next lab finds it. Start a new file when one passes about 300 lines.

| Kind | Files |
| --- | --- |
| Surfaces and holders | `surfaces`, `racks`, `stand` (ring stand and parts) |
| Containers | `glassware`, `flasks`, `volumetric`, `bottles`, `bag`, `kitchen`, `plates`, `culture`, `porcelain`, `separation` |
| Tools | `tools`, `handtools`, `benchtools`, `handling` (tongs, thermometers), `micropipette`, `transfer` (transfer pipettes), `consumables`, `dissection` |
| Equipment | `equipment`, `centrifuge`, `hotplate`, `burners`, `cabinets` (incubator, thermal cycler, water bath), `instruments` (and the shared screen), `measuring` (balances), `gauges`, `spectro`, `electrophoresis`, `microscopy`, `chromatography`, `serology`, `biobench`, `benchgear` |
| Room and safety | `room`, `safety` |
| Specimens | `specimens`, `animals` (egg), `onion`, `garden`, `plants`, `peas`, `flower`, `fly`, `flyroom` |
| Molecule scale | `bilayer` |
| Shared | `effects` (colour changes, food tests), `ingredients`, `shapes` (sheets, morphs, caches, `live`/`paint`) |

A common ingredient (salt, baking soda) gets one entry in `props/ingredients.js` in a colour no other uses, never a colour chosen in the lab. Bigger machinery (a cell scene) stays in the lab's folder until a second lab needs it.

## 3. The contract

| | |
| --- | --- |
| Shape | `makeX(mat, opts)` returns `{ group, anchors, ...setters }`. `worldOf(prop.group, prop.anchors.tip)` gives an anchor's world position. Its names follow **Names verbs read** below, so `verbs.js` and a generated app read every prop the same way. |
| Units | 1 unit = 1 cm. The bench top is at y = 0. Molecule- and cell-scale props (bilayer, organelles) are illustrative: exaggerated, with no declared unit or checker owed. |
| Origin | Centre of the base, +Y up. An exception is said in the file (a syringe's is its tip, a punch's its die). |
| Anchors | Named points in local space: `top` (centre of an opening), `floor` (where contents rest), `mouth` (where things go in: the point a pour aims at), `spout` (a pouring lip on the rim), `neck` (a central mouth a bottle pours from), `tip` (a tool's working end), `end`, `center`. A specific name (`powder`, `die`) only when none fit. Every container has `top` and `floor`, and a `mouth`: `container()` makes it the top unless given one (a flat bag's is its zip held open over the middle, not the zip edge its top sits on); a v1 container without one is read as its top. One that pours has `spout` or `neck`, never a `spout` that is really a neck. A verb poses a tool by `anchors.tip`, never by its origin. |
| Highlight | A target's ring lies flat on what the prop rests on, and is a halo round a prop resting on nothing (held, hanging); `interact.js` derives which. A prop that is never set down (a micropipette) says so: `group.userData.ring = 'vertical'`. A lab or spec overrides either with `ring` on its target. |
| Setters | Every moving part and every changing state is a setter (`setOpen(k)`, `setFill(f)`), so a lab can pose it from progress. A knob turns with the setter it stands for. On a v2 prop (below) the setter is `set({ key })` underneath, so state and look never disagree. |
| Names verbs read | One word, one meaning. **`capacity`**: mL it holds, a number (never `cap`). **`radius`**, **`height`**: inner radius at the rim and rim height, cm; **`outerRadius`** the rim's outside, where a caller needs it. Never a bare `r` or `h`. **`cap`**: only ever the removable cap's Object3D. **`setOpen(k)` / `open`**: anything that opens (cap, lid, door, hinge, screw top, plug, a gripping tool's jaws), 0 closed to 1 open, and `open` reads it back. **`setFill(f, color?)` / `fill`**: how full a tool is (a pipette's stem, a syringe's barrel, a loop's film, a scoop's heap), 0..1 of its `capacity`. **`setSqueeze(k)`**: a bulb or squeeze body. On a v2 prop `capacity` comes from `container`, `setOpen`/`open` from `openable`, `setSqueeze` from `squeezable`, `anchors.spout`/`neck` from `pourable`, so they cannot be misnamed. **`setTip(on)`**: only a disposable tip; staining a tool's end is **`setStain(color, k)`**. A micropipette's `volume`, `min` and `max` stay in µL: they are its dial, not its capacity. **`dropML`**: mL a squeeze lets fall (a dropper's 0.05). **`ink`**: a marker's `'#hex'`. **`sealer`**: `{ kind, color, opacity }`, what `fit` stretches over a mouth (parafilm, tape). **`seatY(r)`** and **`number`**: a stopper's taper, null where a neck of inner radius r does not take it. A prop that takes a label has `labelled` (state `label`, `anchors.label` where the pen writes). A catalog slider speaks these in real units: a fill in mL as `setFill(v / p.capacity)`. |
| Measuring | What measuring verbs read (`verbs.js` align, read, scoop). **`measures`**: what a ruler held against the prop measures, `{ name: { is, axis, face, at(state, api), value(state, api) } }` in local space: `at` is where the ruler's zero mark goes (beside the prop, on what it rests on), `axis` the way the scale runs, `face` the way the printed face looks, `value` the real cm at that state (tube: liquid, foam; potato core: length), `level: true` if the ruler must stay in the plane of `at` (a balloon's width). **`reads`**: an instrument's display, `{ is, unit, dp, at: 'anchor', value(state) }` (the `weighs` behaviour gives a balance one). **`scale`**: a scale tool's `{ zero, axis, face, unit }` (the ruler). A scoop has `heap` and `capacity` (mL heaped). `describe()` lists measures and reads. |
| Liquids | Every container with a liquid has `prop.liquid` from `core/liquid.js`: `setVolume(mL)`, `setLevel(cm)`, `setFraction(f)`, `setRange(f0, f1)` for layers, `setPour(k)` while tilting, `setColor`, `setCloud`, world-space `surfaceY()`. The inner wall profile sets the volume, so `setVolume(mL)` works on every container, a bag included, and the surface stays level as the container moves or tilts with no per-frame code. |
| Labels | `wrapLabel()` geometry drawn with `core/labels.js`: `tapeLabel` (lab tape), `bandLabel` (reagent bottles), `cardLabel` (consumer bottles). |
| Materials | Everything from `createMaterials` is shared (`userData.shared`): never mutate one. `mat.make.glass({...})`, `mat.make.liquid(color)`, `mat.make.solid`, `mat.make.standard({...})`, `mat.make.physical({...})` make your own copy, so a change in `materials.js` still reaches every prop. Only unlit effects (light cones, screens) use `MeshBasicMaterial` directly. |
| Repainting | `ix.register` gives each clickable mesh its own material copy, so a setter that writes to the material it made stops showing once the prop is clickable, frozen in whatever state it was registered in (Mendel's pods stayed dry). Tag the material with `live()` and change it through `paint(root, m, fn)`, both in `props/shapes.js`. The sketch pass swaps in colourless materials for a frame, so a per-frame hook that reads `material.color` guards for it. |
| Colours | Raw hex: colour management is off (`core/three-compat.js`). The renderer outputs sRGB, so a raw hex renders lighter than in a picker; `toLinear('#9fcfae')` gives what you picked. |
| Draw order | Transparent `renderOrder`: liquid 1, stream 2, glass/plastic 3, rims 4, printed labels 5–6. Glass renders after the liquid inside it. |
| Glass edges | Every glass and clear-plastic material reads one shared `GLASS_LOOK`, so `props.html`'s Glass and outline sliders restyle them all live. `mat.glassEdge` is the denser lip and foot ring. `GLASS_BLUR` in `core/stage.js` softens narrow glass's strip reflections. |
| Flicker | Two surfaces on one plane flicker. The lowest face sits at y ≥ 0.015 (0.03 for scaled-up props), lifted in the prop's own geometry, not by the placer. Walls start on top of the floor; any two faces that meet are offset 0.03 to 0.04 cm, inner parts that much narrower than the walls around them; the lower of two stacked parts is slightly larger, or they overlap. Bevelled and extruded faces grow outward: check them. Glass writes no depth, so it fights only with opaque surfaces beneath it. A still frame hides flicker: orbit slowly. |

## 3b. Behaviours (v2)

A v2 prop builds its look, then returns `prop(api, [behaviours])` (`props/behaviours.js`). Each behaviour brings its state, the reaction that draws the look from that state, its clips, anchors, capabilities and a description, written once. The labs that pose props by hand keep calling the setters; `spec.js` drives the state.

| Behaviour | State | Clips | Gives | Capability |
| --- | --- | --- | --- | --- |
| `container({ capacity, liquid, layer, clear, depth, scatter, mouth })` | `contents` | | `capacity`, `liquid`, `anchors.mouth` | `liquid`, `volume` |
| `pourable({ spout } \| { neck })` | | | the anchor | `pours` |
| `openable({ apply, style })` | `open` | `open`, `close` | `setOpen`, `open` | `opens` |
| `squeezable({ apply })` | `squash` | `squish` (`n`, `strength`, `vent`) | `setSqueeze` | `bulb` |
| `sealable({ air })` | `sealed`, `air` | `seal`, `unseal` | | `seals` |
| `inflates({ capacity, at, rest, apply })` | `puff`, read only | | | |
| `filters()` | | | `holds(substance)` | `filters` |
| `becomes({ contents, apply })` | `whole`, `mashed`, `pressed` | | `becomes` | |
| `forms({ apply })` | `formed`, `wound` | | | |
| `osmotic({ tissue, mass, apply })` | `mass`, `water` | | `tissue` (substances.js TISSUES) | |
| `labelled({ draw, at, group, text, mesh })` | `label`, `ink` | | `anchors.label` | `labels` |
| `weighs({ apply })` | `load` (the bench sums what rests on it), `tare` | `tare` | | `weighs` |
| `dated({ start, until, lead, apply })` | `start`, `days` (a spec lab sets it from its real clock) | `tear` | | `dates` |
| `heats({ setpoint, on, min, max, coupling, fixed, apply })` | `on`, `setpoint` (what stands in or on it approaches it: `lab/thermal.js`) | `on` (`C`), `off`; none if fixed | `heats` (range, coupling) | `heats` |
| `lights({ beam, on, apply })` | `on` | `on`, `off` | `beam` (head, aim, angle, penumbra, spot), `anchors.spot` | `lights` |
| `catchesGas({ mass, apply })` | `fitted`, `rim`, `gas`, `mass` (the bench sets them from the `fit` act and what the container's rules give off: `rules.js caught`) | | with `stretches: { kind, min, max, sleeve }` on the prop, the mouths it grips | `balloon` |
| `senses({ dp, at, apply })` | `temp` (the bench sets it from what it stands in) | | `reads` | `senses` |

* **State** is named quantities, JSON-able: `p.state`, and `p.set(partial)` redraws whatever reads those keys. A prop never accumulates state across frames: whoever poses it hands it the whole state for that moment (`spec.js` replays the acts up to t on every pose), so a scrub, Watch and a bake agree. `prop(api, [...], { state, keys, react })` adds the prop's own quantities and look (the bag's foam), run last.
* **Clips** are a prop's own motions: `{ dur(opts), stages, at(u, from, opts) → partial state }`, posed from progress, `from` the state they start in. `play(prop, { clip })` in `verbs.js` runs one; `pour` plays an openable source's `open` and `close` when asked. `style` sets an openable's pace (`unscrew`, `hinge`, `lift`).
* **Reactions** are the `apply`/`react` functions: the look follows the state. Order the behaviours as the look needs them: `inflates` before `container` (the puff sets what a volume reads as).
* **Contents** are substances (`lab/substances.js`), mL, µg for a solute. A container draws them: liquids of one blend group mix into one layer; with a `layer` factory (a test tube's `addLayer`) the groups stack by density; tinted substances colour by Beer-Lambert at the vessel's `depth`; clear ones show `clear`, the vessel's own liquid colour. Solids with a `look` are particles (`props/particles.js`), resting where the container's `scatter(R, size, isSeed)` puts them. What happens to contents is `lab/rules.js`, and every rule is asserted in `lab/check-lab.mjs`. **Adding a rule** is an entry in `RULES` (inputs, conditions, what it waits for, trigger, secs in real seconds, product, state, `why`; the fields are its header) and its assertions in `check-lab.mjs`: present and absent inputs, conditions, timing, product. Nothing in `spec.js` changes. If the protocol gives the rule real time a step plays in seconds, that step carries a `lapse` on the container (`secs` on it when the protocol names the soak). A rule that acts on each held prop over its own stay in the container (osmosis on a core) says `each`. A prop with a `mass` state is weighed by a balance it rests on.
* **Self-description**: `p.describe()` is `{ behaviours, state, clips, anchors, caps }`; `BEHAVIOURS` describes each behaviour with no prop; `node tools/check-props.js --manifest` dumps every v2 prop in the catalog. This is what later writes `Components.md`'s lab section and the spec's schema.
* **v2 now**: zip bag, beaker, cup, test tube, funnel, microtube, reagent bottle, wash bottle, strawberry, DNA precipitate, balance, potato, potato core, both calendars, water bath, ice bath, hot plate, incubator, desk, clamp and LED lamps, both thermometers, drink bottle, balloon. The rest are v1 and every verb still reads them.
* **Converting one**: keep every name, default and anchor. Move its `setOpen`/`setSqueeze` bodies into `openable`/`squeezable`'s `apply` and delete the hand-written setter and `open` field. Do not call `set()` in the maker: a v1 caller relies on its default liquid level. Run `node lab/check-lab.mjs` after changing a behaviour.

## 4. The bar

* **Fidelity:** the microcentrifuge, water bath, hot plate, balance and spray bottle. Real parts in real proportions; lathe, extrude or loft with bevels, not boxes. Name the anatomy before building (a strap hinge, ribbed closure, knurled cap): "a spray bottle" alone gets boxes. A screen in the house style where the real device has one.
* **Colour:** the microscope's tone and saturation (`#82bdb3`, `#4f7b9e`): clean hues at mid-to-light value, moderately saturated. Muted is the usual first-round failure. Real colours, not white, so things read apart on the bench; white only where the real material is white (PTFE, porcelain, labels). `color` on everything a real lab colour-codes.
* **Distinct:** each device differs from its neighbours in silhouette as well as colour (the balance got a raised display pod so it stopped reading as another hot plate).
* **Sizes:** the size option is the real spec (mL, mm OD), and it sets dimensions, graduations, labels and stopper. **Defaults never change**: labs depend on them.
* **Shared parts:** one screen part (`instruments.js`) for every readout, a `slots[]` convention for every holder (racks, rotor, gel comb, shelves, ice bucket, float), one `open` 0–1 setting for everything that opens or grips.
* **Not wanted:** glass vs plastic, frosted vs clear, plastic-only shapes. They render the same here, or the difference is too small to matter.

## 5. Wire it

1. Export it from `lab/lab.js`.
2. Add an entry to `props/catalog.js` (`key, group, name, file, call, desc, make, controls`): the call is what a lab copies, the controls are its sliders, and `make` sets the starting state the thumbnail shows.

Both are shared by every agent in a batch: add a new import line and append entries before the final `];` with a small edit, and re-read and retry if the edit fails because someone else got there first.

## 6. Verify

* **Playwright, not the pane:** `node tools/shot.js "http://localhost:8817/demos/lab/props.html#<key>" --out <file> --dpr 1`, Bash sandbox off (three.js comes from a CDN). Read every image, fix, shoot again. Shoot the states too (lid open, trigger pulled, heat at max), sliders set through `--eval`.
* **A changed prop with callers** (`grep -rn "makeX(" lab`): keep the footprint, slots and anchors so no lab needs an edit, and prove it with `node tools/shot.js <lab> --step <id>`. Dumping bounding boxes, anchors and liquid volumes before and after is the strongest check that defaults did not move.
* `lab/gallery.html` with a page-error and console-error listener, since every lab shares the props.

## 7. Bake the thumbnail

`node tools/bake-prop-thumbs.js <keys>` (sandbox off) writes `media/props/<key>.webp`: the prop alone, transparent, square, at its catalog starting state. `props.html`'s browser shows it and UI can use it. `--png --out <dir>` for a design file. **Re-bake when the prop's look or its starting state changes**: nothing re-bakes on its own, and a stale one shows the old look. Look at the image before committing. Tall thin glassware comes out a hairline in a square.

## 8. Report

What to open in Safari (`props.html#<key>` and which slider to drag), and what still looks off: weak spots become the next round's fix list. A still frame cannot show flicker, and nobody but the human can check Safari: say so.
