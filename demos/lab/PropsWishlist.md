# Props wishlist

What to build next for the bench library, in priority order. [CATALOG.md](CATALOG.md) is the full status of every planned prop; this file is the short list, drawn from it, from [ROADMAP.md](plans/ROADMAP.md)'s first-year labs, and from what a school lab actually stocks.

## How props get built

* Batches of 4 to 6 props, one agent per file, all working at once. Each agent screenshots its props on `props.html#<key>` with `tools/shot.js` and iterates until they read as the real thing. Then the gallery gets a click-through with a console error check.
* **The fidelity bar** is the microcentrifuge, water bath, hot plate and spray bottle: real parts in real proportions, a screen in the house style where the real device has one, and every moving part on a setter.
* **Colour:** take the microscope's tone and saturation (`#82bdb3`, `#4f7b9e`): clean hues at mid-to-light value. Keep each device distinct from its neighbours. White only where the real material is white (PTFE, porcelain, labels).
* **Sizes:** the size option is the real spec (mL, mm OD), and it sets dimensions, graduations, labels and stopper. Defaults never change, because labs depend on them.
* **Not wanted:** glass vs plastic, frosted vs clear, or plastic-only shapes. They render the same here, or are too small a difference to matter.

## 1. School bench staples

What every school prep room has that the library lacks.

| Area | Props |
|---|---|
| Measuring | **triple-beam balance** (schools have it more than digital), spring scale (newton meter), kitchen scale, red and blue litmus paper, stopwatch, hand lens, caliper |
| Volume | burette with stopcock on a burette clamp, volumetric and Mohr pipettes with a pipette bulb or pump, graduated plastic transfer pipettes (1 and 3 mL) |
| Heating | crucible and lid on a clay triangle, evaporating dish, round-bottom flask, boiling chips, test-tube brush, electric kettle |
| Separation | Büchner funnel on a filter flask with vacuum hose, separatory funnel, stoppers with one or two holes, glass and rubber tubing, side-arm flask |
| Biology bench | dissection tray (wax bottom) with T-pins, cork borer set, prepared-slide box, depression slide, lens paper, immersion oil, culture tube with cap, germination tray, staining rack |
| Molecular | dry heat block, palm mini centrifuge, swing-bucket centrifuge for 15 / 50 mL tubes, rocker / shaker, foam ice bucket with lid, light box |
| Room and safety | sink with gooseneck tap, gas tap, eyewash station, apron or lab coat on a hook, broken-glass box, sharps bin, biohazard bag, spill kit, fridge front |
| Reagents | Benedict's, biuret, Lugol's iodine, methylene blue, crystal violet, safranin, a brown H₂O₂ bottle, food colouring. Mostly label and colour variants of the existing bottles |

## 2. Props the first-year labs need

Each roadmap lab, and what its bench needs that doesn't exist yet. Labs already built are left out.

| Lab | Missing props |
|---|---|
| Food tests | the reagent bottles above, a test-tube colour-change effect (blue to brick red, yellow to blue-black, blue to violet), a boiling-water bath in a beaker |
| Pineapple in gelatin | gelatin cups that set and liquefy, pineapple chunks (fresh and canned), knife and cutting board |
| Elodea plasmolysis | Elodea sprig in a tube of pond water, a salt-solution dropper (the existing dropper with a label) |
| Dialysis tubing and amylase | knotted dialysis bag that swells, string, iodine colour in the beaker outside |
| Yeast fermentation | balloon inflating on a bottle, sugar jar (a new ingredient colour), fermentation tube or respirometer |
| Engelmann's spectrum | prism, light beam and spectrum effect, filamentous alga on a slide |
| Sordaria crossing over | plate with two strains and the perithecia line where they meet |
| Hershey–Chase | blender (built) with a phage suspension, centrifuge tube with pellet and supernatant, radioactive-label colours |
| Meselson–Stahl | ultracentrifuge with a CsCl gradient tube and its bands |
| Restriction digest | heat block, mini centrifuge, enzyme tubes in the ice bucket |
| PCR | mini centrifuge, ice bucket; thermal cycler and PCR strip are built |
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

The household props these need: mason jar, measuring cups and spoons, 500 mL and 2 L water bottles, balloon, egg carton, ice-cube tray, saucepan, kettle, picnic cooler, salad spinner, phone, and grocery bottles (vinegar, food colouring, red cabbage).

## 4. Sizes still to add

The containers have their sizes. These still don't:

* micropipette P10, P200 and P1000, with matching tip boxes (10, 200, 1000 µL)
* serological pipette 5 and 25 mL
* cup, bowl and jar volumes
* tube rack hole sizes that follow the test-tube `od`

## 5. Partial props, from CATALOG.md

Variants that are listed as planned but not built:

* **Bench surfaces:** kitchen counter, wooden table, classroom desk, windowsill with daylight
* **Containers:** stoppered test tube, test tube with balloon, media bottle, paper cup, waste cup, deli cup, square plastic cuvette
* **Equipment:** colorimeter, grow light, clip lamp with a colour filter, blue light with an amber viewer
* **Effects** a prop needs to look right: colour change in a liquid, dye spreading through agar or water, condensation fogging glass

## 6. Known fixes

* The balance's mauve default renders pink, close to the pH meter's rose.
* The 10 mL volumetric flask's stopper head looks large for its bulb.
* CATALOG.md's status column is stale for props built since it was written: scalpel, forceps, water bath, microscope, balance, agar plate and others still show 🧪 or blank.
