# Labs: index and special cases

The reference for `demos/lab/`: every bench lab, the shortcuts and quirks worth knowing when testing, and the wishlists for labs and props. `README.md` is the library's technical detail.

## Docs

| Doc | What it holds |
| --- | --- |
| [LabsWishlist.md](LabsWishlist.md) | which labs to build next: the 30 launch labs with status, build order, the idea pools, design-your-own mode |
| [plans/DESIGN-MODE.md](plans/DESIGN-MODE.md) | design-your-own mode in full: the experiment model, noise and traps, feedback, build order |
| `plans/` | full outlines for labs about to be built (science, steps, what each tests for the platform); LabsWishlist.md's "Advanced labs" lists them |
| [PropsWishlist.md](PropsWishlist.md) | which props to build next: school staples, props the launch labs need, household substitutes, sizes, fixes |
| `props/catalog.js` | every built prop's call, origin, anchors and setters, read by `gallery.html` and `props.html` |

## Labs

Those with a short URL are rows in `lib/lessons.js`; the rest are not wired to the lessons page yet.

| Lab | Page | Short URL | What it does |
| --- | --- | --- | --- |
| Floating Leaf Disks | `photosynthesis/photosynthesis-lab.html` | /labs/leaf-disks | Sink spinach disks, time how fast O₂ floats them up. The timed, scrubbable observation step |
| Strawberry DNA | `strawberry/strawberry-lab.html` | /labs/strawberry-dna | DNA extraction. Two zoom levels (a cell, the molecules). The lab is data, `lab-spec.js`, run by `lab/spec.js`; its levels are scenes, and `cell-card.html` mounts them in a card. `simple.html` runs `simple-spec.js`, the same lab with no clock numbers, on the library's defaults; `simple-captions.html` runs it with every caption generated (`lab/captions.js`) |
| Glowing E. coli | `ecoli/ecoli-lab.html` | /labs/glowing-ecoli | Transformation with GFP. UV step darkens the room |
| Onion Root Tip | `onion/onion-lab.html` | /labs/onion-root-tip | Squash and stain, then label mitosis stages under a microscope |
| Gel Electrophoresis | `gel/gel-lab.html` | /labs/gel-electrophoresis | Crime-scene DNA vs three suspects. Micropipette, gel run, ladder measuring |
| Blood Typing | `bloodtype/blood-lab.html` | /labs/blood-typing | Type four people's blood, then Punnett squares to rule out a father |
| Yeast Catalase | `catalase/catalase-lab.html` | /labs/yeast-catalase | Yeast-soaked paper disks float in H₂O₂ at five concentrations, then boiled yeast. Rate against concentration levels off. Disk and molecule zoom levels |
| Mendel's Peas | `mendel/mendel-lab.html` | none | Cross a green-pea bud with yellow-pea pollen, open the F₁ pod, grow and self the F₁, shell and count the F₂, fill a Punnett square. Cell (meiosis) and molecule (SGR, chlorophyll) zoom levels |
| Egg Osmosis | `egg/egg-lab.html` | /labs/egg-osmosis | Dissolve three shells in vinegar, then weigh the eggs before and after a day in water, saline and corn syrup. Predictions live in the mass table |
| Fruit Fly Genetics | `fly/fly-lab.html` | none | Morgan's white eye, crossed both ways: knock out stocks, sex flies under a stereo microscope, raise vials A and B, sort the F₁, cross A's F₁ in vial C, sort the F₂, then χ² and a Punnett square. Cell (X and Y in meiosis) and molecule (the White pump) zoom levels |
| Plant Pigments | `pigments/pigments-lab.html` | /labs/plant-pigments | Paper chromatography of spinach: pencil line, coin over a leaf, strip hung in solvent, four bands part, R<sub>f</sub> measured in a panel. Paper (fibres) and molecule zoom levels |
| Dialysis Tubing | `dialysis/dialysis-lab.html` | /labs/dialysis-tubing | Fill a bag with glucose and starch, tie it, soak it in iodine for 30 minutes. A glucose strip and the balance read before and after. All data, `lab-spec.js`; what crosses comes from `rules.js`. Membrane zoom level |
| DPIP Photosynthesis | `dpip/dpip-lab.html` | none | The Hill reaction: isolated spinach chloroplasts bleach blue DPIP in light. Five cuvettes, a spectrophotometer at 605 nm, readings every 5 minutes graphed. Chloroplast and molecule (PSII) zoom levels |
| Juniper's Seizures | `calf/calf-lab.html` | none | Calf seizure case, drawn from frame art in `calf/art/` |

Benches: `gallery.html` (every prop), `props.html#<prop>` (one prop on a turntable), `themes.html` (colour themes).

## Special cases

| Lab | Special case |
| --- | --- |
| Blood Typing | **Option+Shift+F** testing shortcut. First press skips the bench steps to 2a; second fills and checks the wells; third fills and checks the types and opens Genetics. The father question is left for you |
| Blood Typing | **New case** reseeds the four types. Case #472 is the fixed default (O+ mother, B+ baby, A− and AB+ men) |
| Blood Typing | Read the wells is two steps: 2a marks clumping, 2b names types. The answer's explanation shows only on the Lab complete card |
| Onion Root Tip | Microscope open: **1–4** pick the objective, a stage's first letter labels the selected cell, arrows pan, Esc deselects then closes |
| Labs with zoom levels | **1, 2, 3** switch level (ignored with a modifier held) |
| Leaf Disks, Strawberry, E. coli | `?marker=dot` swaps the target marker style |
| Egg Osmosis | The predict step waits on the mass table's buttons, not the bench; Watch skips it. Masses are drawn once per session, so **restart** gives new eggs |
| Yeast Catalase | The read step waits on the panel's question, not the bench; Watch skips it. Float times are drawn once per session, so **restart** gives new data |
| Mendel's Peas | Predict, count and Punnett steps wait on the panel, not the bench; Watch skips them. Pea genotypes are drawn once per session, so **restart** gives new counts. `levels-test.html` poses both zoom worlds from sliders |
| Fruit Fly Genetics | Sort, count and question steps wait on the stereo view or the card, not the bench; Watch sorts for you. After 8 correct manual sorts, **Sort the rest** finishes a set. Flies are drawn once per session, so **restart** gives new counts. `stereo-test.html` and `levels-test.html` are its benches; `granule-card.html` mounts its molecule scene in a card |
| Plant Pigments | The measure step waits on the panel's strip (click each band), the question on the card; Watch fills the table and skips the question. With the paper level open, the time-lapse slows while the front crosses its window. R<sub>f</sub> is drawn once per session, so **restart** gives new values. `levels-test.html` poses both zoom worlds. Its views are fitted at 1440x900 so Hands-on's target correction (`follow.js`) never fires there; on a smaller screen it may. Too much motion: `fitTargets: false` on `createFollowCam` (compare with `?fit=0`) |
| DPIP Photosynthesis | The version is `model.js`'s `PROTOCOL`; cuvettes, steps and the words naming them derive from it. `?controls=dark,none` runs only the controls listed (`?controls=` none of them, which also drops the question). `?prep=ready` skips making the chloroplasts (blend, filter, boil, store) and starts with them on ice. `?lamp=desk` swaps the LED bar lamp behind the rack for the desk lamp. The panel's **Zoom shows** buttons pick which cuvette the zoom levels show; during a read step they follow the cuvette in the spectrophotometer. The question waits on the card; Watch skips it. Rates and readings are drawn once per session, so **restart** gives new data. `levels-test.html` poses both zoom worlds. Its views are fitted at 1440x900 so Hands-on's target correction (`follow.js`) never fires there; on a smaller screen it may. Too much motion: `fitTargets: false` on `createFollowCam` (compare with `?fit=0`) |
| Juniper's Seizures | Not in `lessons.js`; status unknown |

## Panel screenshots

For reviewing every panel at once:

```bash
node tools/shot-panels.js              # every published lab
node tools/shot-panels.js gel          # some: folder names or /labs/ slugs
```

Writes `lab/screenshots/<slug>/` (gitignored): each step on entering, its blue why note or a late time-lapse frame, each student answer from partly filled and wrong to right, and the complete card. Hands-on at 1440x900, no zoom levels. A step the student answers needs a script in the tool's `ANSWERS`; without one only the unanswered card is shot, and the run says so. The rest is in its header.

## Every lab

From `page.js`, `lesson.js`, `intro.js` and `core/`.

| Control | Effect |
| --- | --- |
| `?intro=0` | Skip the intro card |
| `?mode=watch` | Open in Watch mode |
| `?speed=4` | Speed up every animation |
| `?lang=xx` | Load `text.xx.js` over the English |
| `?theme=<name>` | Override the accent theme |
| `?sketch=1` / `0` | Force the sketch outline on or off |
| `?three=<version>` | Pick the three.js build |
| Space | Play or pause in Watch mode |
| Enter | Close the intro |
| Click a phase in the procedure list | Jump there; earlier steps run instantly |
| `window.LAB` | Testing hook each lab exposes, e.g. `LAB.follow.stats.history` |
