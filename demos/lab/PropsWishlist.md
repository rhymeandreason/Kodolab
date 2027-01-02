# Props wishlist

What to build next for the bench library, in priority order: the one doc to build from. What is already built is `props.html` (search, every prop as a tile, then one prop's call, anchors and sliders), `props/catalog.js` behind it, and a transparent thumbnail of each in `media/props/<key>.webp`. The lists here come from the launch labs and idea pools in [LabsWishlist.md](LabsWishlist.md), which holds the detail for each idea, and from what a school lab actually stocks.

## How props get built

`../docs/AddingAProp.md` is the recipe for one prop: the contract, the bar, verifying, the thumbnail. This section is how to run a batch. About 60 props took 30 minutes this way: five agents for about 20 minutes, then review. Follow it.

### Running a batch

1. **Pick from this doc**, about 10 props per agent. Read `AddingAProp.md` once yourself, so the brief can name the rules instead of each agent rediscovering them.
2. **Write one shared brief** to a scratch file and point every agent at it. It names:
   * `AddingAProp.md` as the rules, and the ones agents miss most: lowest face at y ≥ 0.015, materials from `mat`, raw hex through `toLinear`, every moving part on a setter, the colour reference
   * the report format: key, call, origin, anchors, setters, screenshot paths, what isn't right yet
   * no git, no edits outside its files, no em dashes, comments in active voice
3. **Split by file, not by prop.** Each agent gets new files of its own (`flasks.js`, `stand.js`, ...). Five ran at once with no conflicts. The only shared files are `lab.js` and `props/catalog.js` (`AddingAProp.md` §5). Name overlaps up front (two agents each built a stir bar).
4. **Opus, in the background.** Prop work is design-heavy. Give each agent its file list, the props with real anatomy named, and a scratch folder for screenshots.
5. **Review, then commit.** Read each agent's report and images. Run one click-through of every row in `gallery.html` with a page-error and console-error listener. Commit by naming paths (`git commit -- <paths>`): parallel sessions share the index, and a broad `git add` sweeps up their work or yours.

### After a batch

Bake the thumbnails of every new and changed key in one run (`AddingAProp.md` §7).

Send the human a contact sheet tiled from those thumbnails: `montage -label '%t' -geometry 256x256+6+6 -tile 6x -background '#f4f2ee' media/props/{a,b,c}.webp sheet.png` (options before the files, or the labels drop). A thumbnail shows only the starting state, so add a strip for any prop whose point is a change (a colour going from 0 to 1, a lid open and shut), shot with `tools/shot.js` and its sliders set through `--eval`. Tall thin glassware is a hairline in a square: say so, or shoot it closer.

Tell the human what to open in Safari and what still looks off. Remove what was built from the lists below.

## 1. Props the launch labs need

The bench props still missing for [LabsWishlist.md](LabsWishlist.md) §2, by build wave. No new bench props: amylase, potato cores, respiration in peas, dialysis tubing, Gram stain, cheek and onion cells, PCR, ELISA, lac operon. Zoom-level shapes are in §5.

| Wave | Lab | Missing props |
|---|---|---|
| 1 | Food tests | solid food samples (milk, egg white and oil are substances), colour reference card (Benedict's, iodine, BTB, test strips) |
| 1 | Yeast fermentation | string, to measure round the balloon |
| 1 | Elodea plasmolysis | whole Elodea sprig in a tube of pond water (the leaf on a slide is built) |
| 2 | Antibiotic disks | labelled antibiotic disks and a disk dispenser, zone-of-inhibition plate |
| 2 | The MEGA-plate | giant rectangular agar plate with antibiotic bands |
| 2 | Algae bloom | pond-water jars that green over days, fertilizer bottle, dissolved-oxygen kit |
| 2 | Composting | layered bottle composter, soil and compost bag, food scraps and leaves |
| 3 | Sordaria crossing over | plate with two strains and the perithecia line where they meet |
| 3 | Transpiration | potometer, leafy plant cutting |

## 2. Household substitutes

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

The household props these need: mason jar, measuring cups and spoons, 2 L water bottle, egg carton, ice-cube tray, saucepan, kettle, picnic cooler, salad spinner, phone, and grocery bottles (vinegar, food colouring, red cabbage), salt shaker.

## 3. Sizes still to add

The containers have their sizes. These still don't:

* micropipette P10, P200 and P1000, with matching tip boxes (10, 200, 1000 µL)
* serological pipette 5 and 25 mL
* cup, bowl and jar volumes
* tube rack hole sizes that follow the test-tube `od`

## 4. Unbuilt variants of built props

Variants that are listed as planned but not built:

* **Bench surfaces:** kitchen counter, wooden table, classroom desk, windowsill with daylight
* **Containers:** stoppered test tube, media bottle, paper cup, waste cup, deli cup, square plastic cuvette
* **Equipment:** colorimeter, grow light, clip lamp with a colour filter, blue light with an amber viewer
* **Effects** a prop needs to look right: a meniscus on the shared liquid, colour change in a liquid, dye spreading through agar or water, condensation fogging glass

## 5. Later

For labs off the launch list, in [LabsWishlist.md](LabsWishlist.md)'s order. The advanced labs' outlines in `plans/` list their own props; check `props/catalog.js` first.

| Lab | Missing props |
|---|---|
| Pineapple in gelatin | pineapple chunks (fresh and canned), knife (the gelatin sets and liquefies as a substance) |
| Pasteur's swan-neck flask | swan-neck and broken-neck flasks, broth that clouds over days |
| Meselson–Stahl | ultracentrifuge with a CsCl gradient tube and its bands |
| Daphnia heart rate | live Daphnia, cotton fibres and petroleum jelly, tally counter |
| Hershey–Chase | phage suspension, centrifuge tube with pellet and supernatant, radioactive-label colours, radiation counter |
| Engelmann's spectrum | light beam and spectrum effect, filamentous alga on a slide |
| Loewi's two hearts | two-heart setup with a drum recorder |
| Streak plate, serial dilution | turntable, metal loop that glows when flamed, tally counter |
| Owl pellet | pellet, bones, skeleton template, sorting tray |
| CO₂ after exercise, heart rate | human figure with poses, drinking straw that bubbles |
| Field sampling | quadrat, tape reel, flags, clipboard, field plants, ground |
| Cockroach leg | electrodes, stimulator, oscilloscope or SpikerBox |
| SDS-PAGE and western blot | SDS gel, blot membrane |
| Water quality | water and soil test strips, filter stack (gravel, sand, charcoal) |
| In reserve | kombucha jar with SCOBY, microplastics filter funnel |

Animals and plants are one generator with a species table, as `flyswarm` and `peaPlant` are: the cost is the generator once, then a species per lab.

Idea pools from LabsWishlist.md follow. The launch labs' zoom shapes are under *Microscope field and cell scale* and *Molecule scale*.

**Settings.** Period rooms: a 17th-century study, a 19th-century lab, a 1950s lab. Outdoor scenes: garden patch, woods, tide pool, stream, island, field with quadrats. Shelves that hold experiment units.

**Bench apparatus.** Minced-muscle sample; bell jar; flat "lollipop" flask (Calvin); gas syringe; Smith fermentation tube; potometer; choice chamber; Winogradsky column; filter funnel for water samples; food colouring bottle; shoebox maze; vase with cut stems; terrarium and fish bowl; plastic bottle cut open; paper bag with fruit; peat pot, hydroponic net cup, burial pot with sample tags; seed packet; soil, compost bag and bin; watering can; velvet stamp for replica plating; metal-plate DNA model; aquarium pump and air stone; kitchen appliance fronts (microwave, stove, fridge); test strips (glucose, rapid test); UV-colour beads; sensor probes and datalogger (CO₂, O₂, temperature, heart rate, soil moisture, light); microcontroller with breadboard, muscle sensor pads, multimeter, mini all-in-one gel kit with a built-in light; Geiger counter; Hooke's and Leeuwenhoek's microscopes, paper microscope, phone adapter.

**Historical apparatus**. Miller–Urey spark apparatus, X-ray diffraction setup, ice calorimeter, Warburg manometer, electrodes and an oscilloscope, sequencing gel, poison bottles, spectroscope with absorption bands, flash lamp with oxygen electrode, laser trap, patch pipette.

**Organisms and specimens.** Seedlings (bean, radish, grass, duckweed, celery taking up dye, grass bending to light); corn ear with kernel ratios; Acetabularia; crawlers (pillbugs, mealworms, ants, earthworms); swimmers (planaria, Daphnia, brine shrimp, guppies); dissection specimens (earthworm, frog, fetal pig); owl pellet; peppered moths, finches, sea stars; embryos (frog, sea urchin, zebrafish, newt), frog eggs; willow, mint; muscle samples; glowing jellyfish; bread mould; mycelium block; SCOBY; sourdough starter; glowing dinoflagellate flask; slime mould in a maze; compost critters (worms, springtails); cut flowers that wilt; sprouting seeds.

**Household specimens and materials.** Potato (whole, cores, slices; limp or turgid), liver chunk (fresh, boiled), yeast suspension, apple slices that brown, banana and fruit that ripen, onion halves, cucumber in brine, milk that curdles, yogurt, chicken bone that turns rubbery, stained cloth swatches, feathers, eggshells, seashells and chalk, plaster blocks with cracks, plastic samples (film, fragments, fibres, beads), brewing jar with a cloth cover, phone flashlight with a coloured filter.

**Microscope field and cell scale**. Eyepiece modes: darkfield, phase, fluorescence. Specimen generators: onion epidermis, cheek cells, leaf section, stomata, Elodea, blood smear, Gram stain, yeast, pond water, pollen, Sordaria asci, microplastic mix, compost sample, kombucha sample, yogurt bacteria, algae. Cell bodies: animal, yeast, red blood cell, neuron, guard cells, Paramecium, sperm and egg, muscle cell; nucleus, chromosomes (mitosis, meiosis with crossover), spindle, cell plate and cleavage furrow, central and contractile vacuoles, flagella and cilia, packed tissue; Acetobacter spinning cellulose. Organelles: chloroplast, mitochondrion, ER, Golgi, lysosomes, starch grains; cell walls (plant, Gram positive and negative); xylem, villi, synapse; virus and phage; hyphae; biofilm.

**Molecule scale**. DNA ladder, supercoil, fragments, old and new strands; mRNA and primers; enzymes with active sites (amylase, lactase, protease, bromelain, luciferase, cellulase, PETase, lipase), antibodies (also on gold particles), receptor, channel (aquaporin), polymerase, restriction enzyme, GFP barrel, hemoglobin, collagen triple helix, actin and myosin, Cas9, ATP synthase (spinning), light-driven proton pump, ethylene and its receptor, fibrin mesh; detergent; cholesterol, liposomes; glucose, starch with iodine, ATP, dyes, ions (Na⁺, Cl⁻, Ca²⁺, H⁺, K⁺, carbonate), H₂O₂, O₂, CO₂, chlorophyll, amino acids; polymer chains (starch, cellulose, collagen, agarose mesh, peptidoglycan mesh, plastics); crystal lattices (enamel, shell); isotope labels.

**Effects.** Dye spreading, solvent front, fog and condensation, sparks, light beam and spectrum, X-ray diffraction pattern.

**Overlays**. Labels with leader lines, concentration heatmap, flow arrows, molecule counter, cutaway, scale bar on the zoom ladder, ghosting, live graphs, predicted vs actual, bar chart of intermediates, signal traces, molecule cards, blind labels.

**Engines**. Days-long timeline; molecule swarm with membrane, reaction and binding rules; drift through a gel mesh; polymer breakdown; crystals dissolving; wicking; growth and division; biofilm growth; microbe communities; swimmers and crawlers; inheritance; populations over generations; isotope tracking; pathway puzzle; sequence puzzles and trees; image averaging; experiment-set layout with variability and truth models; design worksheet, data tables and tests.
