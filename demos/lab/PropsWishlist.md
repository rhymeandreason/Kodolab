# Props wishlist

What to build next for the bench library, in priority order: the one doc to build from. What is already built is `props.html` (search, every prop as a tile, then one prop's call, anchors and sliders), `props/catalog.js` behind it, and a transparent thumbnail of each in `media/props/<key>.webp`. The lists here come from the first-year labs and idea pools in [LabsWishlist.md](LabsWishlist.md), which holds the detail for each idea, and from what a school lab actually stocks.

## How props get built

A batch of about 60 props took 30 minutes this way: five agents for about 20 minutes, then review. Follow it.

### Running a batch

1. **Pick from this doc**, about 10 props per agent. Read `README.md`'s prop conventions and `docs/AddingALab.md` §8 once yourself, so the brief can name the rules instead of each agent rediscovering them.
2. **Write one shared brief** to a scratch file and point every agent at it. It names:
   * the conventions: cm, origin at the base centre on y = 0, lowest face at y ≥ 0.015, materials from `mat`, raw hex through `toLinear`, every moving part on a setter, liquids through `core/liquid.js`
   * the fidelity bar, colour and size rules below
   * how to verify (below) and the report format: key, call, origin, anchors, setters, screenshot paths, what isn't right yet
   * no git, no edits outside its files, no em dashes, comments in active voice
3. **Split by file, not by prop.** Each agent gets new files of its own (`flasks.js`, `stand.js`, ...). Five ran at once with no conflicts. The only shared files are `lab.js` and `props/catalog.js`: an agent adds a new import line and appends entries before the final `];`, and re-reads and retries if its edit fails because someone else got there first. Name overlaps up front (two agents each built a stir bar).
4. **Opus, in the background.** Prop work is design-heavy. Give each agent its file list, the props with real anatomy named (a strap hinge, ribbed closure, knurled cap: "a spray bottle" alone gets boxes), and a scratch folder for screenshots.
5. **Review, then commit.** Read each agent's contact sheet. Run one click-through of every row in `gallery.html` with a page-error and console-error listener. Commit by naming paths (`git commit -- <paths>`): parallel sessions share the index, and a broad `git add` sweeps up their work or yours.

### What each agent does

* **Verify with Playwright, not the pane.** `node tools/shot.js "http://localhost:8817/demos/lab/props.html#<key>" --out <file> --dpr 1`, with the Bash sandbox off (the CDN). Read every image, fix, shoot again. Also shoot the states: lid open, trigger pulled, heat at max.
* **Shoot the labs that use a prop** whenever a changed prop already has callers (`grep -rn "makeX(" lab`). Keep the footprint, slots and anchors so a lab needs no edit; prove it with `node tools/shot.js <lab> --step <id>`. Dumping bounding boxes, anchors and liquid volumes before and after is the strongest check that defaults did not move.
* **Report weak spots honestly.** They become the next round's fix list. A still frame cannot show flicker, and nobody but the human can check Safari: say so.

### The bar

* **Fidelity:** the microcentrifuge, water bath, hot plate, balance and spray bottle. Real parts in real proportions; lathe, extrude or loft with bevels, not boxes; a screen in the house style where the real device has one; a knob that turns with its setter; every moving part on a setter.
* **Colour:** the microscope's tone and saturation (`#82bdb3`, `#4f7b9e`): clean hues at mid-to-light value, moderately saturated. Give agents this reference at the start: without it the first round came out muted. Keep each device distinct from its neighbours, in silhouette as well as colour (the balance got a raised display pod so it stopped reading as another hot plate). White only where the real material is white (PTFE, porcelain, labels).
* **Sizes:** the size option is the real spec (mL, mm OD), and it sets dimensions, graduations, labels and stopper. Defaults never change, because labs depend on them.
* **Flicker:** check every pair of faces that meet. Coplanar faces flicker; inset one by 0.03 to 0.04 cm (the incubator's floor and liner shipped coplanar).
* **Shared parts:** one screen part (`instruments.js`) for every readout, a `slots[]` convention for every holder (racks, rotor, gel comb, shelves, ice bucket, float), one `open` 0–1 setting for every gripping tool, and `color` on everything a real lab colour-codes.
* **A setter that repaints a material** goes through `live()` / `paint()` (`props/shapes.js`). The sketch pass swaps in colourless normal materials for a frame, so a per-frame hook that reads `material.color` must guard for it (the blender threw until it did).
* **Not wanted:** glass vs plastic, frosted vs clear, or plastic-only shapes. They render the same here, or are too small a difference to matter.

### After a batch

Bake the thumbnails of every new key, and every changed one: `node tools/bake-prop-thumbs.js <keys>`, sandbox off. Each is the prop alone, transparent, square, at its catalog starting state; `props.html`'s browser shows them, UI uses them, and a stale one shows the old look. `--png --out <dir>` for a design file.

Send the human a contact sheet tiled from those thumbnails: `montage -label '%t' -geometry 256x256+6+6 -tile 6x -background '#f4f2ee' media/props/{a,b,c}.webp sheet.png` (options before the files, or the labels drop). A thumbnail shows only the starting state, so add a strip for any prop whose point is a change (a colour going from 0 to 1, a lid open and shut), shot with `tools/shot.js` and its sliders set through `--eval`. Tall thin glassware is a hairline in a square: say so, or shoot it closer.

Tell the human what to open in Safari (`props.html#<key>` and which slider to drag) and what still looks off. Remove what was built from the lists below.

## 1. School bench staples

What every school prep room has that the library lacks.

| Area | Props |
|---|---|
| Measuring | spring scale (newton meter), kitchen scale, red and blue litmus paper, stopwatch, hand lens, caliper |
| Volume | pipette pump (green 10 mL, blue 2 mL), graduated plastic transfer pipettes (1 and 3 mL) |
| Heating | crucible and lid on a clay triangle, evaporating dish, round-bottom flask, boiling chips, test-tube brush, electric kettle |
| Separation | Büchner funnel on a filter flask with vacuum hose, separatory funnel, stoppers with one or two holes, glass and rubber tubing, side-arm flask |
| Biology bench | dissection tray (wax bottom) with T-pins, cork borer set, prepared-slide box, depression slide, lens paper, immersion oil, culture tube with cap, germination tray, staining rack, lab notebook (open, handwriting) |
| Molecular | swing-bucket centrifuge for 15 / 50 mL tubes, rocker / shaker, light box |
| Room and safety | sink with gooseneck tap, gas tap, eyewash station, apron or lab coat on a hook, broken-glass box, sharps bin, biohazard bag, spill kit, fridge front |

## 2. Props the first-year labs need

Each roadmap lab, and what its bench needs that doesn't exist yet. Labs already built are left out.

| Lab | Missing props |
|---|---|
| Food tests | a boiling-water bath in a beaker |
| Pineapple in gelatin | gelatin cups that set and liquefy, pineapple chunks (fresh and canned), knife and cutting board |
| Elodea plasmolysis | Elodea sprig in a tube of pond water, a salt-solution dropper (the existing dropper with a label) |
| Dialysis tubing and amylase | knotted dialysis bag that swells, string, iodine colour in the beaker outside |
| Yeast fermentation | balloon inflating on a bottle, sugar jar (a new ingredient colour), fermentation tube or respirometer |
| Engelmann's spectrum | prism, light beam and spectrum effect, filamentous alga on a slide |
| Sordaria crossing over | plate with two strains and the perithecia line where they meet |
| Hershey–Chase | blender (built) with a phage suspension, centrifuge tube with pellet and supernatant, radioactive-label colours |
| Meselson–Stahl | ultracentrifuge with a CsCl gradient tube and its bands |
| Antibiotic disks | paper antibiotic disks and a disk dispenser, zone-of-inhibition plate, caliper for the zones |
| Pasteur's swan-neck flask | swan-neck and broken-neck flasks, broth that clouds over days |
| The MEGA-plate | giant rectangular agar plate with antibiotic bands |
| Composting | layered bottle composter, soil and compost bag, compost thermometer |
| Algae bloom | pond-water jars that green over days, fertilizer bottle, grow light, dissolved-oxygen kit |
| Van Helmont's tree | willow in a soil tub, large scale under the tub |
| Loewi's two hearts | two-heart setup with a drum recorder |
| Daphnia heart rate | Daphnia in a depression slide, ice and warm water for temperature |
| Almost made the list | Gram-stain set, kombucha jar with SCOBY, microplastics filter funnel, pillbug choice chamber |

## 3. Household substitutes

So a lab can run at home or in a classroom with a small budget. Each could be a `variant` of the lab item, or a table a lab reads to swap its bench.

| Lab item | Substitute |
|---|---|
| beaker | measuring cup, mason jar, clear plastic cup |
| graduated cylinder | measuring cup, baby bottle |
| hot plate | stove with a saucepan, electric kettle |
| water bath | pot on the stove, slow cooker, sous-vide stick |
| incubator | picnic cooler with a heating pad, oven with only the light on |
| balance | kitchen scale |
| dropper or micropipette | eyedropper, medicine syringe, straw |
| petri dish | deli lid, takeout container |
| tube rack | foam block, egg carton, cup of rice |
| microscope | phone with a clip-on macro lens, magnifying glass |
| centrifuge | salad spinner |
| filter | coffee filter, cheesecloth, paper towel |
| test tube | small clear bottle, shot glass |
| pH meter | red-cabbage indicator |
| agar | grocery gelatin |

The household props these need: mason jar, measuring cups and spoons, 500 mL and 2 L water bottles, balloon, egg carton, ice-cube tray, saucepan, kettle, picnic cooler, salad spinner, phone, and grocery bottles (vinegar, food colouring, red cabbage), salt shaker.

## 4. Sizes still to add

The containers have their sizes. These still don't:

* micropipette P10, P200 and P1000, with matching tip boxes (10, 200, 1000 µL)
* serological pipette 5 and 25 mL
* cup, bowl and jar volumes
* tube rack hole sizes that follow the test-tube `od`

## 5. Unbuilt variants of built props

Variants that are listed as planned but not built:

* **Bench surfaces:** kitchen counter, wooden table, classroom desk, windowsill with daylight
* **Containers:** stoppered test tube, test tube with balloon, media bottle, paper cup, waste cup, deli cup, square plastic cuvette
* **Equipment:** colorimeter, grow light, clip lamp with a colour filter, blue light with an amber viewer
* **Effects** a prop needs to look right: a meniscus on the shared liquid, colour change in a liquid, dye spreading through agar or water, condensation fogging glass

## 6. Later

Ideas from [LabsWishlist.md](LabsWishlist.md)'s pools that no first-year lab needs yet; the lab rows there have the detail.

**Settings.** Period rooms: a 17th-century study, a 19th-century lab, a 1950s lab. Outdoor scenes: garden patch, woods, tide pool, stream, island, field with quadrats. Shelves that hold experiment units.

**Bench apparatus.** Minced-muscle sample; bell jar; flat "lollipop" flask (Calvin); respirometer; potometer; choice chamber; Winogradsky column; agar cubes soaking in dye; filter funnel for water samples; food colouring bottle; shoebox maze; vase with cut stems; terrarium and fish bowl; plastic bottle cut open; paper bag with fruit; peat pot, hydroponic net cup, burial pot with sample tags; seed packet; soil, compost bag and bin; watering can; velvet stamp for replica plating; metal-plate DNA model; aquarium pump and air stone; kitchen appliance fronts (microwave, stove, fridge); test strips (glucose, rapid test); UV-colour beads; sensor probes and datalogger (CO₂, O₂, temperature, heart rate, soil moisture, light); microcontroller with breadboard, muscle sensor pads, multimeter, mini all-in-one gel kit with a built-in light; Geiger counter; Hooke's and Leeuwenhoek's microscopes, paper microscope, phone adapter.

**Historical apparatus**. Miller–Urey spark apparatus, X-ray diffraction setup, ice calorimeter, Warburg manometer, electrodes and an oscilloscope, sequencing gel, poison bottles, spectroscope with absorption bands, flash lamp with oxygen electrode, laser trap, patch pipette.

**Organisms and specimens.** Seedlings (bean, radish, grass, duckweed, celery taking up dye, grass bending to light); corn ear with kernel ratios; Acetabularia; crawlers (pillbugs, mealworms, ants, earthworms); swimmers (planaria, Daphnia, brine shrimp, guppies); dissection specimens (earthworm, frog, fetal pig); owl pellet; peppered moths, finches, sea stars; embryos (frog, sea urchin, zebrafish, newt), frog eggs; willow, mint; muscle samples; glowing jellyfish; bread mould; mycelium block; SCOBY; sourdough starter; glowing dinoflagellate flask; slime mould in a maze; compost critters (worms, springtails); cut flowers that wilt; sprouting seeds.

**Household specimens and materials.** Potato (whole, cores, slices; limp or turgid), liver chunk (fresh, boiled), yeast suspension, apple slices that brown, banana and fruit that ripen, onion halves, cucumber in brine, milk that curdles, yogurt, chicken bone that turns rubbery, stained cloth swatches, feathers, eggshells, seashells and chalk, plaster blocks with cracks, plastic samples (film, fragments, fibres, beads), brewing jar with a cloth cover, phone flashlight with a coloured filter.

**Microscope field and cell scale**. Eyepiece modes: darkfield, phase, fluorescence. Specimen generators: onion epidermis, cheek cells, leaf section, stomata, Elodea, blood smear, Gram stain, yeast, pond water, pollen, Sordaria asci, microplastic mix, compost sample, kombucha sample, yogurt bacteria, algae. Cell bodies: animal, yeast, red blood cell, neuron, guard cells, Paramecium, sperm and egg, muscle cell; nucleus, chromosomes (mitosis, meiosis with crossover), spindle, cell plate and cleavage furrow, central and contractile vacuoles, flagella and cilia, packed tissue; Acetobacter spinning cellulose. Organelles: chloroplast, mitochondrion, ER, Golgi, lysosomes, starch grains; cell walls (plant, Gram positive and negative); xylem, villi, synapse; virus and phage; hyphae; biofilm.

**Molecule scale**. DNA ladder, supercoil, fragments, old and new strands; mRNA and primers; enzymes with active sites (amylase, lactase, protease, bromelain, luciferase, cellulase, PETase, lipase), antibodies (also on gold particles), receptor, channel (aquaporin), polymerase, restriction enzyme, GFP barrel, hemoglobin, collagen triple helix, actin and myosin, Cas9, ATP synthase (spinning), light-driven proton pump, ethylene and its receptor, fibrin mesh; detergent; cholesterol, liposomes; glucose, starch with iodine, ATP, dyes, ions (Na⁺, Cl⁻, Ca²⁺, H⁺, K⁺, carbonate), H₂O₂, O₂, CO₂, chlorophyll, amino acids; polymer chains (starch, cellulose, collagen, agarose mesh, peptidoglycan mesh, plastics); crystal lattices (enamel, shell); isotope labels.

**Effects.** Dye spreading, solvent front, fog and condensation, sparks, light beam and spectrum, X-ray diffraction pattern.

**Overlays**. Labels with leader lines, concentration heatmap, flow arrows, molecule counter, cutaway, scale bar on the zoom ladder, ghosting, live graphs, predicted vs actual, bar chart of intermediates, signal traces, molecule cards, blind labels.

**Engines**. Days-long timeline; molecule swarm with membrane, reaction and binding rules; drift through a gel mesh; polymer breakdown; crystals dissolving; wicking; growth and division; biofilm growth; microbe communities; swimmers and crawlers; inheritance; populations over generations; isotope tracking; pathway puzzle; sequence puzzles and trees; image averaging; experiment-set layout with variability and truth models; design worksheet, data tables and tests.
