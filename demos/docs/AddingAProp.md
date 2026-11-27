<!-- KIND: recipe — load when building or changing a bench prop in lab/props/, one or a batch. Ends at a prop in the catalog with its thumbnail baked, not at a lab. `lab/PropsWishlist.md` is what to build next and how to run a batch of agents; `AddingALab.md` is the lab around the props. -->

# Adding a prop

A prop is a 3D object for the bench labs: `makeX(mat, opts)` in a `lab/props/` file, listed in `props/catalog.js`, which `props.html` and `gallery.html` both read. Every lab shares the library, so a prop changed for one lab changes it in all of them.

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
| Anchors | Named points in local space: `top` (centre of an opening), `floor` (where contents rest), `spout` (a pouring lip on the rim), `neck` (a central mouth a bottle pours from), `tip` (a tool's working end), `end`, `center`. A specific name (`powder`, `die`) only when none fit. Every container has `top` and `floor`; one that pours has `spout` or `neck`, never a `spout` that is really a neck. A verb poses a tool by `anchors.tip`, never by its origin. |
| Setters | Every moving part and every changing state is a setter (`setOpen(k)`, `setFill(f)`), so a lab can pose it from progress. A knob turns with the setter it stands for. |
| Names verbs read | One word, one meaning. **`capacity`**: mL it holds, a number (never `cap`). **`radius`**, **`height`**: inner radius at the rim and rim height, cm; **`outerRadius`** the rim's outside, where a caller needs it. Never a bare `r` or `h`. **`cap`**: only ever the removable cap's Object3D. **`setOpen(k)` / `open`**: anything that opens (cap, lid, door, hinge, screw top, plug, a gripping tool's jaws), 0 closed to 1 open, and `open` reads it back. **`setFill(f, color?)` / `fill`**: how full a tool is (a pipette's stem, a syringe's barrel, a loop's film, a scoop's heap), 0..1 of its `capacity`. **`setSqueeze(k)`**: a bulb or squeeze body. **`setTip(on)`**: only a disposable tip; staining a tool's end is **`setStain(color, k)`**. A micropipette's `volume` and `max` stay in µL: they are its dial, not its capacity. A catalog slider speaks these in real units: a fill in mL as `setFill(v / p.capacity)`. |
| Liquids | Every container with a liquid has `prop.liquid` from `core/liquid.js`: `setVolume(mL)`, `setLevel(cm)`, `setFraction(f)`, `setRange(f0, f1)` for layers, `setPour(k)` while tilting, `setColor`, `setCloud`, world-space `surfaceY()`. The inner wall profile sets the volume, so `setVolume(mL)` works on every container, a bag included, and the surface stays level as the container moves or tilts with no per-frame code. |
| Labels | `wrapLabel()` geometry drawn with `core/labels.js`: `tapeLabel` (lab tape), `bandLabel` (reagent bottles), `cardLabel` (consumer bottles). |
| Materials | Everything from `createMaterials` is shared (`userData.shared`): never mutate one. `mat.make.glass({...})`, `mat.make.liquid(color)`, `mat.make.solid`, `mat.make.standard({...})`, `mat.make.physical({...})` make your own copy, so a change in `materials.js` still reaches every prop. Only unlit effects (light cones, screens) use `MeshBasicMaterial` directly. |
| Repainting | `ix.register` gives each clickable mesh its own material copy, so a setter that writes to the material it made stops showing once the prop is clickable, frozen in whatever state it was registered in (Mendel's pods stayed dry). Tag the material with `live()` and change it through `paint(root, m, fn)`, both in `props/shapes.js`. The sketch pass swaps in colourless materials for a frame, so a per-frame hook that reads `material.color` guards for it. |
| Colours | Raw hex: colour management is off (`core/three-compat.js`). The renderer outputs sRGB, so a raw hex renders lighter than in a picker; `toLinear('#9fcfae')` gives what you picked. |
| Draw order | Transparent `renderOrder`: liquid 1, stream 2, glass/plastic 3, rims 4, printed labels 5–6. Glass renders after the liquid inside it. |
| Glass edges | Every glass and clear-plastic material reads one shared `GLASS_LOOK`, so `props.html`'s Glass and outline sliders restyle them all live. `mat.glassEdge` is the denser lip and foot ring. `GLASS_BLUR` in `core/stage.js` softens narrow glass's strip reflections. |
| Flicker | Two surfaces on one plane flicker. The lowest face sits at y ≥ 0.015 (0.03 for scaled-up props), lifted in the prop's own geometry, not by the placer. Walls start on top of the floor; any two faces that meet are offset 0.03 to 0.04 cm, inner parts that much narrower than the walls around them; the lower of two stacked parts is slightly larger, or they overlap. Bevelled and extruded faces grow outward: check them. Glass writes no depth, so it fights only with opaque surfaces beneath it. A still frame hides flicker: orbit slowly. |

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
