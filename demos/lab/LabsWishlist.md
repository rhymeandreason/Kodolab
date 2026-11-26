# Labs wishlist

Ideas for the next bench labs, and which to build first. What is built, and how to test it, is [LABS.md](LABS.md). The props a lab needs are [PropsWishlist.md](PropsWishlist.md); this doc names them only. How the library works is [README.md](README.md).

Dates and details in the history pools were written from memory: check them before they go into a lesson.

**Levels:** B = bench · M = microscope · C = cell · Mol = molecule (the zoom ladder in README.md). **Rating:** ★★★ = the bench result makes no sense without the zoom · ★★ = the zoom adds a lot · ★ = mostly a bench story.

## 1. How to pick

| Stage | Labs | What it gives teachers |
|---|---|---|
| **Launch** | 12 | One strong lab for every unit of a high school or AP biology course, so the site fits a whole year |
| **First year** | 30 | Two or three labs per unit, so a teacher can choose, and assign a different one next year |
| **Later** | 50+ | Enough to replace a course's lab program. Only once usage shows which kinds teachers pick |

Teachers decide unit by unit: one who finds nothing for this month's unit may not come back. AP Biology has 8 units; most high school courses have 8–10. Alongside the labs, a shelf of 10–12 short "How do we know?" mini-sims (§5) makes the site feel full well before 30 labs exist.

**The quality bar.** Twelve polished labs beat 30 rough ones. Every lab:

- fits one class period (45–50 minutes), or splits cleanly into parts
- ships teacher materials: standards alignment (NGSS, AP), a short guide, pre- and post-lab questions, answer keys
- runs on school Chromebooks, with a performance budget
- exports data students can graph for a lab report
- has **the zoom**: at least one microscope, cell or molecule view that explains the bench result
- is built on `lab/`, following the replay rules in README.md

**What ranks a lab high:** a class can do the bench part of any lab. Software adds *why* the result happens, so a lab ranks high when the bench result is puzzling until you see the small scale.

## 2. The first-year list (30)

Bold = the launch set (one lab per unit, plus a second microscope lab for cells). **Kind:** Classic = a standard class lab · Historic = a famous experiment (§4) · Question = starts from an everyday question (§6) · D = also suits design-your-own mode (§7). **Extra chapters** are optional add-ons inside a lab, mostly college level, from §5 and the respiration story.

| # | Unit | Lab | Kind | The zoom | Extra chapters | Status |
|---|---|---|---|---|---|---|
| 1 | Enzymes and biomolecules | **Catalase** | Classic, D | Peroxide splitting at the active site; heat unfolds the enzyme | | built (Yeast Catalase) |
| 2 | | Food tests (sugar, starch, protein) | Classic | What each reagent binds and why it changes colour | | |
| 3 | | Pineapple in gelatin | Question | Bromelain cutting collagen so it can't tangle into a gel; cooking unfolds bromelain | | |
| 4 | Cells and transport | **Egg osmosis** | Classic | Water crossing the membrane each way; shell dissolving in acid | | built |
| 5 | | **Elodea plasmolysis** | Classic | The vacuole shrinks and the membrane pulls from the wall; chloroplasts stream (cyclosis) | | |
| 6 | | Dialysis tubing and amylase | Classic | Small iodine and glucose pass the pores, big starch can't | | |
| 7 | Cell energy | **Leaf-disk photosynthesis** | Classic, D | O₂ filling the leaf's air spaces | Kok's flashes; Emerson's two light colours | built |
| 8 | | Yeast fermentation ([outline](plans/YEAST-DESIGN.md)) | Classic, D | Sugar to ethanol and CO₂ in the cell | | |
| 9 | | Engelmann's spectrum | Historic | Bacteria crowding at red and blue light | | |
| 10 | | How respiration was cracked | Historic | Poison one step and see what piles up; the Krebs cycle closes; ATP synthase spins | Chapters from §5b | |
| 11 | Cell division | **Onion root mitosis** | Classic | Chromosomes condensing and splitting | Hunt's cyclin | built |
| 12 | | Sordaria crossing over | Classic | Crossover changing the spore order | | |
| 13 | Heredity | **Mendel's peas** | Historic | Alleles sorting into egg and pollen | | built |
| 14 | | Fruit fly crosses | Classic | Following the X chromosome | | built (Fruit Fly Genetics) |
| 15 | Gene expression | **Crick and Brenner's frameshifts** | Historic | Letters added or removed change how the code reads in threes | | |
| 16 | DNA | **Strawberry DNA extraction** | Classic | Membranes dissolve, DNA clumps | | built |
| 17 | | Hershey–Chase | Historic | Phages inject DNA; the blender knocks off the coats | | |
| 18 | | Meselson–Stahl ([outline](plans/MESELSON-STAHL.md)) | Historic | Old and new strands in the centrifuge bands | | |
| 19 | Biotech | **E. coli transformation** | Classic | A plasmid enters and the cell glows | | built |
| 20 | | Gel electrophoresis and restriction digest | Classic | Enzymes cut; fragments thread through the gel | | built (Gel Electrophoresis) |
| 21 | | PCR | Classic | Strands separate, primers stick, copies double | | |
| 22 | Microbes and evolution | **Antibiotic disks** | Classic, D | Bacteria near the disk can't build walls and burst; resistant ones survive | | |
| 23 | | Pasteur's swan-neck flask | Historic | Microbes trapped in the neck | | |
| 24 | | The MEGA-plate | Historic | Mutants spreading band by band | | |
| 25 | Ecology | **Composting** | Question, D | Microbes take turns; enzymes break down cellulose | | |
| 26 | | Algae bloom (fertilizer in pond water) | Question, D | Algae multiply, then bacteria use up the oxygen | | |
| 27 | | The mass of a tree (van Helmont) | Historic | CO₂ from the air becoming wood | | |
| 28 | Physiology | **Blood typing** | Classic | Antibodies clump red cells | | built |
| 29 | | Loewi's two hearts | Historic | Acetylcholine crossing the synapse | The patch clamp | |
| 30 | | Daphnia heart rate ([outline](plans/DAPHNIA-HEART.md)) | Classic, D | The heartbeat under the microscope | | |

Balance: 17 classic, 10 historic, 3 question-driven; seven suit design-your-own mode. Gene expression has one lab plus the mini-sims; Crick and Brenner started on the mini-sim shelf and became a lab because the unit had nothing else. Van Helmont sits in ecology because it is a carbon-cycle story.

Built off this list: **Plant Pigments** (from "almost made the list") and **DPIP Photosynthesis** (chloroplast isolation, from §3c).

**Almost made the list** (swaps if a lab turns out weak or teachers ask): Gram stain, pigment chromatography (now built), CRISPR, kombucha, microplastics, Frye–Edidin cell fusion, pillbug choice chamber (dropped for having no zoom).

### Build order

Labs are grouped by the engines they share, so each phase builds a piece of the library and then uses it several times. Phase 0 (moving the prototypes onto `lab/`) is done.

| Phase | Labs left | Library work |
|---|---|---|
| 1, launch | Elodea plasmolysis | Eyepiece view + plant cell kit + **membrane rules** |
| | Antibiotic disks | Growth and division on agar; diffusion from a disk |
| | Crick and Brenner's frameshifts | Mostly interface: a sequence puzzle |
| | Composting | **Days-long timeline**, polymer breakdown, microbe community, experiment-set layout |
| | (all 12) | Teacher materials |
| 2, core units | Yeast fermentation, food tests, pineapple in gelatin, dialysis tubing | Colour change in liquids, size-based membrane rules. Start the mini-sim shelf with the first six |
| 3, molecular and historic | Hershey–Chase, Meselson–Stahl, PCR, how respiration was cracked, Engelmann's spectrum, Sordaria | **Pathway puzzle** (reaction steps, blockers, a live chart of what builds up), isotope tracking, centrifuge with density gradient, phage, swimmers |
| 4, the rest | Pasteur's flask, the MEGA-plate, algae bloom, van Helmont, Loewi, Daphnia | Populations over generations, period settings, the remaining mini-sims |

Design-your-own mode starts after launch (§7).

## Outlined labs

Labs with a full outline in `plans/`: the science with its source checks, the steps, and what the lab tests for the platform. Build from the outline; the rows below say where each sits on this list.

| Lab | Outline | The student learns | The platform tests | On this list |
|---|---|---|---|---|
| Yeast fermentation, design mode | [YEAST-DESIGN.md](plans/YEAST-DESIGN.md) | sugar to ethanol and CO₂ without O₂, and how to design a fair test of what sets the rate | a bench built from the student's design, then run and graded | §2 #8 |
| Meselson–Stahl | [MESELSON-STAHL.md](plans/MESELSON-STAHL.md) | DNA copies semiconservatively, shown by striking off the models the bands contradict | ruling out hypotheses as the response; Hershey–Chase, Avery and Beadle–Tatum reuse the board | §2 #18, §4c |
| Daphnia heart rate | [DAPHNIA-HEART.md](plans/DAPHNIA-HEART.md) | an ectotherm's heart rate follows water temperature, drugs shift it, and a count by eye has its own error | timed live input: beats tapped against a clock, graded against a known schedule | §2 #30 |
| Streak plate and aseptic technique | [STREAK-PLATE.md](plans/STREAK-PLATE.md) | one colony comes from one CFU, and streaking plus clean technique is how you get one | a gesture as the answer: the drawn path is graded, and the plate grows from it | §3a |
| Serial dilution and plate count | [SERIAL-DILUTION.md](plans/SERIAL-DILUTION.md) | dilute a culture to a countable plate and work back to CFU/mL; one sloppy transfer moves the answer 10× | no single right path: the student's record sets the outcome, and a review finds the first mistake | §3a |
| Owl pellet dissection | [OWL-PELLET.md](plans/OWL-PELLET.md) | what an owl ate, from bones identified by a key and counted honestly (MNI), into a food web | an order the student chooses, a dichotomous key walked couplet by couplet, drag-to-place | §3a |
| Your own CO₂ after exercise | [EXERCISE-CO2.md](plans/EXERCISE-CO2.md) | breath CO₂ is made in the student's mitochondria and dumped faster in exercise; body data is noisy until paired and pooled | real data from the student, pooled across a class through class codes | §3a |
| Field sampling: quadrats and mark-recapture | [FIELD-SAMPLING.md](plans/FIELD-SAMPLING.md) | a population is estimated from a sample, and the sampling decides the bias and the standard error | a stage that isn't a bench: an outdoor scene in metres, sampling strategy as the decision | §3a, §4e, §7 |

## 3. Standard and advanced labs

### 3a. School staples

The labs most curricula share, high school through intro college, not already on the list.

| Lab | Topic | The zoom | Levels | ★ | Key props |
|---|---|---|---|---|---|
| Onion skin / cheek cells | Cells | Methylene blue binds DNA in the nucleus | M, C | ★★ | slide, stain dropper, swab |
| Pond water, prepared slides | Cells | Protists and algae in the field | M | | prepared-slide box, depression slide |
| Potato cores in salt or sugar | Transport | Cells swell (turgid) or shrink (plasmolyzed); water flows by concentration | C, Mol | ★★ | potato, cork borer, balance, ruler |
| Agar-cube diffusion (surface area to volume) | Transport | Dye penetration against cube size; at cell scale, diffusion failing to keep up with volume | B, C | | agar cubes, dye |
| Fat test (Sudan / paper), the fourth food test | Biomolecules | | | | reagent bottles |
| Catalase: temperature, pH, enzyme amount | Enzymes | The optimum, and the enzyme unfolding past it | Mol | ★★★ | liver chunk, potato, thermometer |
| Amylase and starch | Enzymes | Iodine sits inside the starch coil (that is the colour); amylase chops the coil | Mol | ★★★ | spot plate, Lugol's iodine |
| Respiration in germinating peas | Energy | Mitochondria use O₂; KOH traps CO₂, so gas volume drops | C, Mol | ★★ | respirometer, peas |
| ELISA | Molecular | Antibody sandwich catches the target; a linked enzyme makes colour | Mol | ★★★ | well plate, micropipette |
| Corn-ear counts | Genetics | Kernel ratios from crosses | B | | corn ear |
| Fast Plants artificial selection | Evolution | | B | | pots, grow light |
| Hardy-Weinberg | Evolution | Allele frequencies in a population | | | |
| Aseptic technique and streaking ([outline](plans/STREAK-PLATE.md)) | Microbes | One cell becomes one colony | B, M | | Bunsen burner, loop, plates, spray bottle |
| Serial dilution and plate count ([outline](plans/SERIAL-DILUTION.md)) | Microbes | A culture too dense to count, diluted until colonies can be counted, then worked back to CFU/mL | B | | tubes, micropipette, spreader, plates |
| Gram stain | Microbes | Thick peptidoglycan holds the purple dye; a thin wall plus outer membrane lets alcohol wash it out | M, C | ★★★ | Gram-stain set, staining rack |
| Heart rate and exercise ([outline](plans/EXERCISE-CO2.md): CO₂ in your own breath), lung capacity, reaction time (ruler drop) | Physiology | | B | | stopwatch, balloon, ruler, sensor probe |
| Taste, smell, vision and memory tests | Physiology | | B | | |
| Dissection: earthworm, frog, fetal pig, owl pellet ([outline](plans/OWL-PELLET.md)) | Physiology, ecology | Organ layers | B | | dissection tray, T-pins, scissors, probe |
| Transpiration | Plants | Water pulled up the xylem as leaves evaporate (also Hales, §4a) | B, C, Mol | | potometer |
| Tropisms | Plants | Cells on the shaded side stretch more (also the Darwins, §4a) | B, C | | seedlings, lamp |
| Seed germination | Plants | Water wakes the embryo; amylase turns stored starch to sugar (also §6) | B, C | | germination tray, seeds |
| Flower dissection | Plants | Parts separated | B | | flower, stereo microscope |
| Stomata peel (nail polish at home) | Plants | Guard cells swell with water and bow apart | M, C | ★★ | leaf, slide |
| Pillbug choice chamber | Behaviour | none (behaviour) | B | | choice chamber, pillbugs |
| Quadrat / biodiversity sampling, mark-recapture ([outline](plans/FIELD-SAMPLING.md)) | Ecology | (observational mode, §7) | B | | field with quadrats |
| Water quality, soil testing | Ecology | | B | | test strips, DO kit |
| Winogradsky column | Ecology | Colour bands over time | B, M | | Winogradsky column |
| Spectrophotometry (protein assay, enzyme rates) | Measurement | Molecules absorb some colours; more molecules, more absorbed | Mol | ★★ | spectrophotometer, cuvette |
| Buffers and pH | Measurement | | Mol | | pH meter, pH strips |

### 3b. Advanced and college

| Lab | The zoom | ★ |
|---|---|---|
| Phage plaque assay | Viruses inject DNA, the cell bursts, new phages spread: clear spots on the lawn | ★★★ |
| Bacterial chemotaxis | Bacteria run and tumble, biased toward food | ★★★ |
| Paramecium in salt water | The contractile vacuole pumps faster or slower | ★★ |
| Sea urchin fertilization | Sperm meets egg, a fertilization envelope lifts off, first divisions | ★★★ |
| Zebrafish embryo development | Cells divide and fold into a body over hours | ★★ |
| Slime mould maze | Physarum spreads, then thins to the shortest path | ★★ |
| Cockroach leg action potentials (SpikerBox) | Ion channels open in sequence along the nerve | ★★★ |
| Glycerinated muscle + ATP | Myosin walks along actin when ATP is added | ★★★ |
| Lac operon with X-gal | A repressor lets go, the gene turns on, colonies turn blue (also Jacob and Monod, §4c) | ★★★ |
| SDS-PAGE / western blot | SDS unfolds proteins and coats them in charge; antibodies find one band | ★★ |
| Cell fractionation | Organelles separate by size and density in layers | ★★ |
| Biofilm crystal violet assay | Bacteria stick, build a slime matrix, and resist washing | ★★ |
| Quorum sensing (Vibrio) | Signal molecules build up until all the cells light up at once | ★★★ |
| Pollen tube germination | A tube grows out of a pollen grain toward a sugar source | ★★ |
| Tardigrades drying out | Tun state; protective sugars and proteins replace water | ★★ |
| Chloroplast isolation and DPIP | Light-driven electron flow turns the dye clear. **Built** (DPIP Photosynthesis) | ★★ |

### 3c. Experiments only software can run

Change the molecules directly, which no class can.

| Experiment | What the student does |
|---|---|
| Follow one molecule | Tag one water molecule during osmosis and trace its path |
| Design a plasmid | Pick genes, promoters and a resistance marker, transform, predict which colonies grow and how they glow. Builds on E. coli transformation |
| Mutate the enzyme | Change the active site's shape or charge; watch the rate change |
| Build a membrane | Add cholesterol, change tail length or temperature; see fluidity and what leaks |
| CRISPR edit | Choose a guide, watch Cas9 cut, see the result in colonies or the organism |
| Design a drug | Shape a molecule to block a receptor or enzyme and test the fit |
| Any specimen, any stain | One virtual microscope with focus, stains and objectives for any sample |
| Predict the gel | Draw a restriction map, predict the bands, then run it |
| Speed up evolution | Thousands of bacterial generations against an antibiotic |
| Signal cascade | A hormone binds outside a cell and the signal spreads inside, step by step |
| Light colour vs photosynthesis | Shine colours on a chloroplast; see which drive the reaction |
| Immune response | Follow neutrophils, macrophages and antibodies responding to a splinter |
| Cell size limit | Grow a cell until diffusion can't keep up with its volume |

## 4. Landmark experiments

Most were clever ways to infer something invisible from a visible result, so the sim can show both: the bench the scientist saw and the level they had to imagine. Many used equipment, organisms or radioactive labels a school can't, so a sim is the only way to "run" them.

**How to present them.** Predict first (most had a surprising answer). Show the competing ideas (Meselson–Stahl's three models, each with its predicted bands). The scientist's view, then ours, including where they were wrong (van Helmont's water). Let students check original data where it is known (van Helmont's weights, Mendel's counts). Show animals (Priestley's and Griffith's mice, Galvani's and Loewi's frogs) as models or abstract readouts.

**First picks:** van Helmont (tests time-lapse state), Engelmann (eyepiece view and swimmers), Meselson–Stahl (DNA kit), Hershey–Chase (cell and DNA kits), Pasteur (one prop and a tilt), Loewi (the dream, a synapse zoom). All six are on the first-year list.

### 4a. Plants and photosynthesis

| Experiment | Who, when | Bench → zoom | Levels | ★ | Key props |
|---|---|---|---|---|---|
| The mass of a tree | Jan Baptist van Helmont, about 1640s | A 5 lb willow in 200 lb of dried soil, only water for 5 years: tree about 169 lb, soil lost about 2 oz; he concluded water. Fast-forward with a scale, then zoom: most of the mass is carbon from the air | B, C, Mol | ★★★ | willow, soil tub, large scale |
| Mint revives the air | Joseph Priestley, 1771–72 | A candle under a sealed jar goes out; mint for some days restores the air. Gas molecules: the flame uses O₂ and adds CO₂, the plant reverses it; a live O₂ / CO₂ meter | B, Mol | ★★★ | bell jar, candle, mint |
| Light is needed | Jan Ingenhousz, 1779 | Underwater leaves bubble in sunlight, not dark; only green parts. Toggle light; zoom into chloroplasts making O₂ | B, C | ★★ | bell jar |
| Which colours drive photosynthesis | Theodor Engelmann, 1882 | A prism's spectrum along the alga Spirogyra; oxygen-loving bacteria crowd at red and blue. Move the spectrum or change the light | M, C | ★★★ | prism, Spirogyra slide |
| The oxygen comes from water | Ruben, Kamen and colleagues, 1941 | Algae given ¹⁸O water give off heavy O₂. Colour oxygen by source: water to O₂, CO₂ to sugar | Mol | ★★★ | isotope labels |
| The Calvin cycle | Melvin Calvin, Andrew Benson, James Bassham, about 1950 | Radioactive CO₂ in a "lollipop" flask, samples killed after seconds, compounds on paper chromatograms. Label moving through the cycle; spots appearing in order | B, Mol | ★★ | lollipop flask, Geiger counter |
| Plants bend toward light | Charles and Francis Darwin, 1880 | Covered or cut grass seedling tips; only uncovered tips bend. Time-lapse; the shaded side's cells stretch more | B, C | ★★ | grass seedlings |
| Auxin in agar blocks | Frits Went, 1926–28 | Tips on agar blocks, blocks off-centre on topless seedlings: they bend away, no light. Hormone diffusing down one side | B, C, Mol | ★★ | agar blocks, seedlings |
| Transpiration | Stephen Hales, 1727 | Water a plant drew up and gave off; root pressure in a tall glass tube. Water pulled up the xylem | B, C, Mol | ★★ | potometer |

### 4b. Cells and microbes

| Experiment | Who, when | Bench → zoom | Levels | ★ | Key props |
|---|---|---|---|---|---|
| Cork "cells" | Robert Hooke, 1665 | Thin cork slices through his compound microscope. His blurry optics, then a modern view (dead cell walls) | B, M | ★★ | Hooke's microscope, oil lamp |
| "Animalcules" | Antonie van Leeuwenhoek, 1670s | Swimmers in pond water and tooth scrapings through his single-lens microscopes. Hold it to the light; compare his descriptions with ours | B, M | ★★★ | Leeuwenhoek's microscope |
| Maggots don't come from meat | Francesco Redi, 1668 | Meat jars open, sealed, gauze-covered; maggots only where flies lay eggs | B | ★★ | jars, gauze |
| The swan-neck flask | Louis Pasteur, 1859 | Boiled broth in S-necked flasks stays clear for years; tilt it into the neck's dust and it clouds | B, M | ★★★ | swan-neck flask |
| Germs cause disease | Robert Koch, 1876–82 | One microbe (anthrax, then TB), one disease; solid plates so each colony is one kind. Streak plating; his postulates as a puzzle | B, M, C | ★★ | plates, loop |
| Gram stain | Hans Christian Gram, 1884 | A recipe that splits bacteria into purple and pink; wall thickness decides (§3a) | M, C | ★★★ | Gram-stain set |
| Penicillin | Alexander Fleming, 1928 | A mould's clear zone on a staph plate; bacteria can't build walls and burst | B, M, C, Mol | ★★★ | agar plate, mould |
| The membrane is two layers | Evert Gorter and François Grendel, 1925 | Red cell lipids spread in one layer on water cover about twice the cells' area. Spread and measure, then fold into a bilayer | B, Mol | ★★ | |
| Membranes are fluid | Larry Frye and Michael Edidin, 1970 | Fused mouse and human cells, surface proteins tagged in two colours, fully mixed within about 40 minutes; cold stops it | M, C, Mol | ★★★ | fluorescence view |
| The nucleus controls the cell | Joachim Hämmerling, 1930s–40s | Grafts between two Acetabularia species; the regrown cap matches the nucleus | B, C | ★★★ | Acetabularia |
| The path of a secreted protein | George Palade and colleagues, 1960s | Pulse-chase with radioactive amino acids: ER to Golgi to vesicles to outside | C | ★★★ | cell kit |
| Cell-free fermentation | Eduard Buchner, 1897 | Yeast ground with sand; the pressed juice still makes alcohol with no living cells | B, Mol | ★★ | mortar and pestle |

### 4c. Heredity and DNA

| Experiment | Who, when | Bench → zoom | Levels | ★ |
|---|---|---|---|---|
| Pea crosses | Gregor Mendel, 1856–63 | Crosses for seed shape and colour, thousands counted: 3:1. **Built** (Mendel's Peas) | B, C | ★★★ |
| Sex-linked genes | Thomas Hunt Morgan, 1910 | A white-eyed male; the trait follows the X. **Built** (Fruit Fly Genetics) | B, M, C | ★★ |
| Jumping genes | Barbara McClintock, 1940s–50s | Spotted corn kernels from DNA moving around the genome; a gene disrupted and restored in one lineage | B, C, Mol | ★★ |
| The transforming principle | Frederick Griffith, 1928 | Harmless "rough" bacteria turn deadly "smooth" after mixing with heat-killed smooth ones (mice shown abstractly or as colony types). Ties to E. coli transformation | B, C, Mol | ★★★ |
| DNA is the genetic material | Oswald Avery, Colin MacLeod, Maclyn McCarty, 1944 | Extracts treated with enzymes that destroy protein, RNA or DNA; only destroying DNA stops transformation. A remove-one-ingredient puzzle | B, Mol | ★★★ |
| The blender experiment | Alfred Hershey and Martha Chase, 1952 | Phages labelled with radioactive sulfur (protein) or phosphorus (DNA); a kitchen blender knocks off the coats; the DNA label goes into the cells | B, C, Mol | ★★★ |
| Chargaff's rules | Erwin Chargaff, about 1950 | A equals T and G equals C across species; then the pairing that explains it | Mol | ★★ |
| Photo 51 | Rosalind Franklin and Raymond Gosling, 1952 | An X-shaped diffraction pattern that signals a helix; turn the helix and watch the pattern change | B, Mol | ★★★ |
| Building the double helix | James Watson and Francis Crick, 1953 | Metal-plate models from Franklin's data and Chargaff's rules; fit bases until the pairs are all one width | Mol | ★★ |
| Semi-conservative copying | Matthew Meselson and Franklin Stahl, 1958 | Heavy then light nitrogen, DNA spun in a density gradient: each new helix keeps one old strand. Colour old and new strands; compare the ruled-out models | B, Mol | ★★★ |
| Mutations are random | Salvador Luria and Max Delbrück, 1943 | The fluctuation test: resistant colony counts vary wildly between cultures. Many cultures, the jackpots | B, C | ★★ |
| Replica plating | Joshua and Esther Lederberg, 1952 | Velvet stamps the colony pattern onto antibiotic or phage plates; resistant colonies were there before exposure | B, M | ★★★ |
| One gene, one enzyme | George Beadle and Edward Tatum, 1941 | X-rayed bread mould; each mutant needs one added nutrient, a broken pathway step | B, Mol | ★★ |
| Cracking the genetic code | Marshall Nirenberg and Heinrich Matthaei, 1961 | Synthetic poly-U RNA in a cell-free system makes poly-phenylalanine. Feed RNA to a ribosome, fill the codon table | Mol | ★★★ |
| Genes switch on and off | François Jacob and Jacques Monod, early 1960s | A repressor keeps the lac genes off until lactose is present | C, Mol | ★★★ |
| Recombinant DNA | Stanley Cohen and Herbert Boyer, 1973 | A gene cut and pasted into a plasmid, into bacteria. Leads to design-a-plasmid | Mol | ★★ |
| Frog cloning | John Gurdon, 1962 | A tadpole gut-cell nucleus in an enucleated egg grows into a frog | M, C | ★★ |
| Glowing protein | Osamu Shimomura (1962), Martin Chalfie (1994) | GFP purified from jellyfish; later the gene made worms and bacteria glow | B, C, Mol | ★★ |
| Reprogramming cells | Shinya Yamanaka, 2006 | Four genes turn adult mouse skin cells into stem cells; a landscape of cell fates | C | ★★ |
| CRISPR cuts where you aim it | Jennifer Doudna and Emmanuelle Charpentier, 2012 | Cas9 plus a guide RNA cuts at a chosen sequence: scan, match, cut | Mol | ★★★ |

### 4d. Body and nerves

| Experiment | Who, when | Bench → zoom | Levels | ★ |
|---|---|---|---|---|
| Blood circulates | William Harvey, 1628 | A band on the arm and pressing along veins shows valves let blood flow only toward the heart; the heart pumps more than the body could make. His math as a calculator | B, C | ★★ |
| Animal electricity | Luigi Galvani, 1780s | A frog's leg twitches when touched with two metals (a model, not a real frog) | B, C | ★★ |
| Breathing is slow burning | Antoine Lavoisier and Pierre-Simon Laplace, 1782–83 | A guinea pig's heat measured by ice melted, compared with burning charcoal; then cells using O₂ | B, C, Mol | ★★ |
| The first hormone | William Bayliss and Ernest Starling, 1902 | Acid in the gut releases secretin into the blood, which tells the pancreas to secrete, nerves cut | C, Mol | ★★ |
| Nerves signal with chemicals | Otto Loewi, 1921 | The idea came in a dream. One frog heart's nerve stimulated, its fluid moved to a second heart, which slows too: acetylcholine | B, C, Mol | ★★★ |
| Insulin | Frederick Banting and Charles Best, 1921 | Pancreas extract lowers blood sugar in diabetic animals, then a patient | C, Mol | ★★ |
| How a nerve fires | Alan Hodgkin and Andrew Huxley, 1939–52 | Electrodes inside a squid giant axon: sodium and potassium currents make the action potential. Block one channel type | B, C, Mol | ★★★ |
| The cell's power plant | André Jagendorf and Ernest Uribe, 1966 | Chloroplast membranes soaked in acid, moved to base, make ATP in the dark: a pH difference alone drives ATP synthase | Mol | ★★★ |
| Proteins fold themselves | Christian Anfinsen, about 1961 | Ribonuclease unfolded with chemicals refolds and works again when they are removed | Mol | ★★★ |
| The organizer | Hans Spemann and Hilde Mangold, 1924 | A graft from one newt embryo organizes a second body axis in another: twins | M, C | ★★ |

### 4e. Evolution and ecology

| Experiment | Who, when | Bench → zoom | Levels | ★ |
|---|---|---|---|---|
| Building blocks from a spark | Stanley Miller and Harold Urey, 1952 | Water, methane, ammonia and hydrogen sparked for a week turn brown with amino acids | B, Mol | ★★★ |
| Competition | Georgy Gause, 1934 | Two Paramecium species, alone and together; together one always drives the other out | B, M | ★★ |
| Peppered moths | Bernard Kettlewell, 1950s | Light and dark moths released and recaptured in sooty and clean woods | B | ★★ |
| Keystone species | Robert Paine, 1960s | Sea stars removed; mussels take over and many species disappear | B | ★★ |
| Guppy evolution | John Endler, 1980 | Guppies moved between streams with and without predators; colour patterns change within a few generations | B | ★★ |
| Darwin's finches | Peter and Rosemary Grant, 1977 drought | Only big, hard seeds left; deeper-beaked finches survive and the next generation has deeper beaks | B | ★★ |
| Long-term evolution | Richard Lenski, 1988–present | 12 flasks of E. coli transferred daily for tens of thousands of generations; one line evolves to eat citrate | B, C, Mol | ★★★ |
| The MEGA-plate | Michael Baym, Roy Kishony and colleagues, 2016 | A giant plate with rising antibiotic bands; resistance evolves band by band in about 10 days | B, M, C | ★★★ |

## 5. How do we know?

### 5a. The mini-sim shelf

Short mini-sims, 5–10 minutes each: one clever trick and one aha, for warm-ups and discussion. Most run at the molecule scale on engines the labs already need. **Shelf**: 1 = the first six, 2 = the next six.

| How do we know... | The trick | Sim | Levels | Shelf |
|---|---|---|---|---|
| Humans have 46 chromosomes? | For about 30 years the number was 48. In 1956 Joe Hin Tjio and Albert Levan swelled cells in dilute salt water so the chromosomes spread, and counted cleanly | Count a crowded spread, then swell and recount | M, C | 1 |
| The code is read in threes? | Francis Crick and Sydney Brenner (1961): one or two letters added or deleted in a phage gene broke it; three close together restored it | A word puzzle of three-letter words. Now a first-year lab | Mol | lab |
| mRNA exists? | Brenner, François Jacob and Matthew Meselson (1961): phage RNA went onto old heavy ribosomes, so ribosomes reuse a short-lived message | Heavy and light ribosomes in a centrifuge tube | B, Mol | |
| DNA copies one strand in short pieces? | Reiji and Tsuneko Okazaki (1968): a seconds-long radioactive label shows the newest DNA as short fragments, later joined | Shorten the pulse; zoom into the fork | Mol | 2 |
| The order of letters in DNA? | Frederick Sanger's method (1977) stops copying at each letter in turn and sorts the pieces by length on a gel | Run four reactions, read the ladder | B, Mol | |
| Millions of different antibodies? | Susumu Tonegawa (1976): DNA in antibody-making cells is cut and rearranged, gene pieces shuffled | Shuffle segments; compare the two DNAs on a gel | C, Mol | |
| Cells run on a division clock? | Tim Hunt (1982): in dividing sea urchin eggs one protein builds up and vanishes at every division: cyclin | A protein graph that rises and crashes | M, C, Mol | 1 |
| Cells relay signals inside? | Earl Sutherland (1950s): adrenaline worked only if it met the membranes first, which made an inside messenger (cAMP) | Mix the fractions in different orders | B, C, Mol | 2 |
| Proteins carry a zip code? | Günter Blobel (1970s): a short front tag steers a new protein to its compartment | Swap tags; see where each goes | C, Mol | |
| Lysosomes exist? | Christian de Duve (1955): an enzyme's activity rose after samples sat in the fridge, leaking from small bags breaking open | Store, freeze or stir; activity rises | B, C | 2 |
| Mitochondria were once bacteria? | Their own DNA, bacteria-like ribosomes, double membranes, own division. Lynn Margulis argued it in 1967; DNA comparisons backed her | Side by side, feature by feature | C, Mol | |
| What a protein looks like? | John Kendrew solved myoglobin in 1958 from thousands of X-ray spots. Cryo-EM freezes molecules and averages thousands of images | Average noisy images until the shape focuses | Mol | 2 |
| Flagella spin like propellers? | Michael Silverman and Melvin Simon (1974): a flagellum stuck to glass, the whole cell spins | Tether it; reverse the motor | M, C | 1 |
| Muscles contract by sliding filaments? | Two teams in 1954 (Hugh Huxley and Jean Hanson; Andrew Huxley and Rolf Niedergerke): dark bands keep their length while light bands shrink | Measure the bands; zoom to the filaments | M, C, Mol | |
| Motor proteins take steps? | Karel Svoboda, Steven Block and colleagues (1993): laser tweezers on one kinesin's bead show steps of exactly 8 nm, one tubulin unit | A position trace climbing in steps | Mol | 1 |
| Single ion channels open and shut? | Erwin Neher and Bert Sakmann (1976): a glass pipette sealed onto a membrane; current jumps in square steps | Seal it; a trace of square steps | B, Mol | 1 |
| Water is split in four steps? | Bessel Kok (1970): short flashes in the dark; O₂ mostly on every fourth flash, so the enzyme stores four charges | Flash and count the bursts | B, Mol | 1 |
| There are two photosystems? | Robert Emerson (1957): red and far-red together beat the two separately added up | Mix colours, compare the sums | B, Mol | |
| How eyes detect light? | George Wald (1950s): light straightens bent retinal, and that shape change starts the signal | Light on rhodopsin, retinal flips | Mol | |
| Three domains of life? | Carl Woese (1977): ribosome RNA shows some "bacteria" as different from bacteria as we are: the archaea | Build the tree; archaea split off | Mol | 2 |
| When species split? | The molecular clock (Emile Zuckerkandl and Linus Pauling, 1962): mutations pile up at a roughly steady rate | Count differences, date the split | Mol | 2 |
| Humans have about 20,000 genes? | The Human Genome Project (2001) expected about 100,000; we have about as many as a roundworm | Guess, then compare across species | Mol | |

Key props: laser trap with bead, patch pipette and current trace, flash lamp with oxygen electrode, density-gradient tube, sequencing gel.

### 5b. How respiration was cracked

One connected lesson in seven short chapters (first-year #10). The poison-and-pile-up puzzle returns in chapters 3, 4 and 6, so students get better at it each time.

| Ch. | Finding | Who, when | The trick |
|---|---|---|---|
| 1 | Breathing is slow combustion: O₂ in, CO₂ and heat out | Antoine Lavoisier, with Pierre-Simon Laplace, 1780s | Heat measured by ice melted |
| 2 | Fermentation needs living yeast; yeast burns far less sugar with oxygen (the Pasteur effect), a first hint of two routes | Louis Pasteur, 1850s | |
| 2 | Yeast juice with no living cells still makes alcohol: enzymes, not a life force | Eduard Buchner, 1897 | Grind cells, keep the chemistry working |
| 3 | Added phosphate speeds fermentation and a phosphorylated sugar piles up; dialysis splits the juice into big heat-sensitive enzymes and a small heat-stable helper (later NAD⁺ and ATP/ADP) | Arthur Harden and William Young, 1906 | Dialysis |
| 3 | The steps of glycolysis, complete around 1940. Fluoride blocks an enzyme near the end, iodoacetate a different step; what builds up gives the order | Gustav Embden, Otto Meyerhof, Jakub Parnas and others, 1920s–30s | Poison one step, see what piles up |
| 3 | ATP discovered (1929); proposed as the energy currency (1941) | Karl Lohmann; Cyrus Fiske and Yellapragada Subbarow; Fritz Lipmann | |
| 4 | A little succinate, fumarate or malate raises minced pigeon breast muscle's O₂ use far more than burning them explains: they are reused | Albert Szent-Györgyi, 1935 | Warburg manometer; add a little, get a big effect |
| 4 | Citrate also catalytic; oxaloacetate plus pyruvate make citrate; malonate piles up the acids before its block: a cycle | Hans Krebs, 1937 | Poison and pile-up |
| 5 | Isolated mitochondria alone run the Krebs cycle and make ATP with O₂ | Eugene Kennedy and Albert Lehninger, 1948–49 | Spin cells apart (fractionation) |
| 5 | Individual carbons followed from glucose to CO₂ | from the 1940s | Radioactive carbon |
| 6 | Cytochromes: absorption bands in insect flight muscle appear and vanish as O₂ is used | David Keilin, 1925 | Spectroscope |
| 6 | The final enzyme hands electrons to O₂; cyanide blocks it | Otto Warburg | |
| 6 | Carriers before a poison stay loaded, after it go empty: the order of the chain | Britton Chance, 1950s | Pile-up, read in colour |
| 7 | Nobody finds a high-energy chemical go-between, 1940s–1970s. The chain pumps protons; their flow back drives ATP synthesis | Peter Mitchell, 1961 (Nobel 1978) | |
| 7 | Acid-soaked chloroplast membranes moved to base make ATP in the dark | André Jagendorf and Ernest Uribe, 1966 | |
| 7 | A salt-loving microbe's light-driven proton pump plus cow ATP synthase in a membrane bubble make ATP in light | Efraim Racker and Walther Stoeckenius, 1974 | Rebuild it from parts |
| 7 | A fluorescent actin filament on a single ATP synthase, seen spinning | Hiroyuki Noji, Masasuke Yoshida and Kazuhiko Kinosita, 1997 | |

| Sim | The student | Levels | Key props |
|---|---|---|---|
| Poison and pile-up | Blocks an enzyme, watches intermediates build in a bar chart, works out glycolysis's order | B, Mol | test tubes, poison bottles, bar chart |
| Szent-Györgyi's manometer | Adds fumarate to minced muscle, sees O₂ use jump, explains why | B, Mol | Warburg manometer, timer |
| Close the cycle | Arranges the acids in a line, sees it misfit the data, closes the loop | Mol | molecule cards, data panel |
| Keilin's spectroscope | Watches bands come and go with oxygen; adds cyanide | B, M, Mol | spectroscope |
| Spin out the mitochondria | Breaks cells, centrifuges, tests each layer for O₂ use | B, C | centrifuge with layered tube, cell kit |
| Jagendorf's acid bath | Moves membranes from acid to base in the dark; ATP appears | B, Mol | beakers, membrane patch, ATP synthase |
| Racker's bubble | Builds a bubble from a light pump and ATP synthase; light makes ATP | Mol | liposome, proton pump, ATP synthase |
| The spinning motor | Watches one ATP synthase turn; the ATP supply sets the speed | M, Mol | ATP synthase, fluorescence view |

## 6. Household, science-fair and question-driven labs

These run at home or in class with household materials, last days or weeks, and test one variable across several setups. So they need home settings, kitchen and garden props, living things that change over time, and N copies of one setup.

**The pattern for a question lab:** a question from everyday life or the news; the student changes one variable and measures one result; the bench result scrubs over minutes to weeks; the zoom explains it. **Where:** home, class, or sim (the real experiment is hard or slow).

**First picks:** composting (introduces polymer breakdown and microbe communities), kombucha (biofilm growth, easy at home), microplastics (a new specimen generator, big news topic), soda and teeth (crystal dissolving, reused by shells and bone), rapid tests (antibodies, wicking), apple browning (hours, leads into catalase).

### 6a. Worked examples

| Question | Experiment | Microscope · cell · molecule | What students find | Where |
|---|---|---|---|---|
| Kombucha: what is that slimy disk, and why does it grow? | Sweet tea jars with SCOBY; vary sugar, tea type (black, green, herbal), temperature or jar opening. Thickness, mass and pH strips every few days for 2–3 weeks | Budding yeast, rods, a fibre mesh · yeast turns sugar to ethanol and CO₂; Acetobacter turns ethanol to acetic acid and spins cellulose ribbons from membrane pores · glucose chains link into cellulose; pH falls | Wide jars grow thicker mats (the bacteria need surface oxygen); too little sugar stalls; herbal tea may lack nutrients | home |
| Microplastics: is there plastic in my water? | Filter tap, bottled, river and fleece-wash water; stain with Nile red under blue light (or fabric dye); count under a microscope. Vary source, fleece washes, squeezed bottle | Fibres and fragments among sand, algae and plant bits · Daphnia guts filling with fibres; a bacterial film on a particle (the plastisphere) · UV and rubbing break surface chains; most microbes can't digest them | Fleece washing releases hundreds of fibres; bottled often beats tap for fragments; natural water varies | home, class |

### 6b. More questions and projects

| Question or project | Experiment | The zoom | ★ | Where |
|---|---|---|---|---|
| Soap vs hand sanitizer (also hand-washing swabs) | Plate hands before and after | Soap micelles lift oil and germs off skin; alcohol breaks membranes and unfolds proteins | ★★★ | class |
| Why does bread rise? Why is sourdough sour? | Starter jars, different flours or temperatures; rubber band marks the rise | CO₂ trapped in stretchy gluten; lactobacillus makes acid | | home |
| Why do apples turn brown? | Slices with lemon, salt water, honey, water or wrap; photos over hours | Cut cells let an enzyme meet vacuole phenols and oxygen; acid and vitamin C block it | | home |
| Why does a banana ripen other fruit? | Fruit in paper bags with and without a banana; firmness, iodine starch test | Ethylene binds receptors; enzymes soften pectin walls and turn starch to sugar | | home |
| Why does salt or sugar stop spoiling? | Broth at different salt or sugar levels; cloudiness over days | Water leaves bacteria by osmosis; they plasmolyze | | home |
| Is the five-second rule real? | Food on surfaces for different times; swab onto agar | Bacteria move on contact, faster with moisture | | home, class |
| Is my phone dirtier than a toilet seat? (surface swabs) | Swab phones, keyboards, handles, seats; plate and count | Biofilms; different bacteria by place | | class |
| Why do onions make you cry? | Cold vs room temperature, under water vs air; time to tears | Cutting releases an enzyme that makes an irritating gas; cold slows it | | home |
| How do pickles get sour? | Cucumbers in brines of different salt; pH over days | Lactobacillus thrives in salt that stops other microbes, makes lactic acid | | home |
| How is cheese made? | Warm milk with rennet, lemon or vinegar; curdling time, curd mass | Rennet clips casein clusters so they stick; acid does it another way | | home |
| Yogurt and probiotics | Milk thickening; dilute and plate yogurts and pills, compare counts to the label | Lactobacillus makes lactic acid; casein clusters unfold and link; in the gut, bacteria settle on villi and ferment fibre | ★★ | home, class |
| Bread mould | Spots spreading over days | Hyphae growing and branching; spores forming | ★★ | home |
| Elephant toothpaste with yeast | Foam erupts | Yeast catalase splitting peroxide | ★★ | home |
| Vitamin C with iodine | | | | home |
| Red cabbage pH indicator | Purple turns pink or green | Anthocyanin changes shape as H⁺ comes and goes | ★★ | home |
| Bone in vinegar | Bone turns rubbery | Acid dissolves calcium phosphate crystals, leaving collagen | ★★ | home |
| Does soda hurt teeth? | Eggshells in soda, juice, water, milk, some with fluoride paste; mass, hardness | Acid pulls calcium from the crystals; fluoride swaps in and toughens them; mouth bacteria make acid from sugar | | home |
| How do rapid tests work? | A paper strip model with food-dye "antibodies" | Liquid wicks; antibodies on gold particles grab the target and catch at the test line | | home, sim |
| How does sunscreen work? | UV beads or UV-sensitive yeast under SPFs or cloth | UV kinks DNA; sunscreen absorbs or scatters it first | | home, class |
| How do lactase pills work? | Milk with and without lactase; glucose strips over time | Lactase splits lactose into glucose and galactose | | home |
| Why does a cut stop bleeding? | Mostly sim; a milk-and-rennet clot stands in | Platelets stick; a fibrin mesh traps red cells | | sim |
| How do vaccines train the body? | Sim, with an ELISA-style bench test | Immune cells meet a harmless germ piece, make antibodies, keep memory cells | | sim |
| How do mRNA vaccines work? | Sim | A lipid bubble carries mRNA in; ribosomes make spike; the immune system learns it | | sim |
| Why do I sneeze in spring? | Pollen on tape, shapes under the microscope | Spiky grains; mast cells release histamine when their antibodies catch pollen proteins | | home, class |
| Does "biodegradable" plastic break down? | Bury regular, biodegradable, compostable and paper samples; weigh weekly | Microbe enzymes attack some chains and fail on others | | home |
| Bioplastics | | | | home |
| Ocean acidification and shells | Shells or chalk in water you blow CO₂ into vs plain; mass over days | CO₂ makes carbonic acid; H⁺ grabs carbonate, shells dissolve | | home |
| Does road salt hurt plants? | Seeds watered at different salt levels | Root cells lose water and shrivel | | home |
| Can I make creek water safe? | Gravel, sand and charcoal filters; cloudiness and plates before and after | Sand traps particles; charcoal adsorbs molecules; bacteria pass unless gaps are small | | home, class |
| Oil spills and birds (also oil cleanup) | Oiled feathers cleaned with different soaps; water repellence | Oil coats the hooks that zip feathers; soap micelles pull it away | | home |
| Do houseplants clean the air? | Sealed containers with and without plants, light and dark, CO₂ sensor | Stomata take in CO₂; chloroplasts fix it | | class |
| Why do leaves change colour? | Chromatography of leaves through the season (on the Plant Pigments bench) | Chlorophyll breaks down, revealing carotenoids; some trees make anthocyanins | | home |
| Why does coral bleach? | Sim, or hydra and anemones with algae at different temperatures | Heat stresses the algae in coral cells; the coral expels them | | sim, class |
| Enzyme laundry detergents | Egg, grass and chocolate stains; enzyme vs plain, at temperatures | Protease, amylase and lipase chop stains; micelles carry the pieces | | home |
| Can mushrooms replace plastic or leather? | Mycelium on sawdust, cardboard, straw; strength | Threads branch and bind the material into a block | | home |
| How do glowing waves light up? | Dinoflagellate kits shaken by time of day, temperature, light cycle | Luciferase makes light from luciferin when the cell is jostled | | home |
| Can bacteria heal concrete? | Cracked plaster with a bacteria and calcium solution, over weeks | Bacteria make calcium carbonate crystals that fill the gap | | class |
| Why do cut flowers wilt? Do sugar, aspirin or a penny help? | Vases with additives; days to wilt | Bacteria and air bubbles clog the xylem; sugar feeds the cells | | home |
| Celery in coloured water | Dye rises in the stalk | Xylem tubes; water sticks to itself and the walls, pulled up by evaporation | ★★ | home |
| How does CRISPR edit genes? | Classroom kits, or sim | Cas9 with a guide finds the match and cuts | | class, sim |
| How is lab-grown meat made? | Sim | Muscle cells grow and fuse on a scaffold, fed by broth | | sim |
| Microbial fuel cell | Multimeter reads a voltage | Bacteria pass electrons to the electrode as they eat | ★★ | home |
| Plant growth under coloured light; duckweed growth; hydroponics; phototropism in a shoebox maze | Grow and measure | | | home |
| Planaria regeneration; brine shrimp hatching; mealworm and ant behaviour; earthworms and soil; fish | Small animals over days | | | home |
| Muscle and nerve signals with hobby sensor kits | Sensor pads on a microcontroller | | | home |
| Paper microscope (Foldscope), phone-camera microscopy; gel electrophoresis with food dye | Kit versions of class labs | | | home |
| Bird feeders | | | | home |

## 7. Design-your-own mode

The full design is [plans/DESIGN-MODE.md](plans/DESIGN-MODE.md); this is the summary.

The student makes the design decisions, the sim plays nature (realistic noise and hidden traps), and the feedback grades the design, not only the result. It meets a college experimental design course and sits on the guided labs' benches, props and zoom levels.

**What it adds:**

- **Plan:** a checked worksheet: question, a directional hypothesis plus the null, factors with levels, a measurement with units and timing, what is held constant, controls (negative, positive, vehicle, sham) and why, the experimental unit (the pot, not each seedling), and the analysis plan.
- **Set up:** units placed on a limited bench; treatments assigned by hand, **Randomize** or by block; a factorial grid; a budget of jars, seeds, plates, microscope time and days; coded labels for blind measurement.
- **Run and measure:** a timeline in days; measurements that cost time; real measurement interactions (counting fronds, reading a ruler or pH strip, counting Daphnia beats); mishaps at realistic rates; an automatic lab notebook.
- **Analyze:** a tidy data table with CSV export; raw points with mean and CI, dose-response, time series, interaction plots; tests matched to the design (t, paired t, one- and two-way ANOVA, regression, chi-square, repeated measures) with assumption checks, effect sizes, and multiple-comparison warnings.
- **Report:** methods drafted from the design, exported figures, conclusion prompts.
- **Nature's variability:** unit-to-unit variation, shared-unit effects (pseudoreplication), batch effects, hidden gradients (a windowsill's light, a warmer top shelf), measurement error, observer bias without blinding, mishaps, time effects. Each unit draws its own noise with `reseed('unit', id)` and `gauss()`, so a design replays exactly while a classmate's session seed gives new noise.
- **Truth models as data:** each experiment is config (unit, subunits students might miscount as replicates, factors, responses with measurement error, a truth function, noise, mishaps, budget). Shapes to cover: linear, saturating, optimum (missed with two levels), threshold, interaction, no effect. Instructors set effect sizes, noise, gradients, budgets, and whether the truth is revealed.
- **Observational mode:** sample quadrats on a field with built-in confounders (shady spots are also wetter), then turn it into a manipulative experiment.
- **Feedback:** design critique before running; a pilot run with a power estimate; run the design 100 times (power and false positives); reveal the truth and what each flaw cost; a preregistration lock; a p-hacking demo.
- **Class:** assignment setup, a pooled class dataset (a mini meta-analysis), design swaps for replication, a rubric view, LMS export.

**Build order:** (1) the experiment model and variability engine on Lab's seeded `rand()`; (2) worksheet and layout tool, starting with leaf disks and catalase; (3) data table, plots, t-test, ANOVA, regression; (4) critique, pilot, run-100-times, reveal; (5) class dataset and instructor setup.

**Labs that suit it:**

| Experiment | Factors | Measurement | Built-in traps | Zoom |
|---|---|---|---|---|
| Leaf-disk photosynthesis | light colour, distance, bicarbonate, temperature | time to float (ET50) | lamp heat confounds distance; disks from one leaf aren't independent | O₂ filling air spaces |
| Catalase | temperature, pH, enzyme amount, substrate amount | foam height, disk float time | optimum missed with two levels; timing by hand | H₂O₂ split; heat unfolding |
| Duckweed / seed germination | salt, light, nutrients, pollutants | frond count, % germinated | windowsill gradient; seeds in one dish pseudoreplicated | root cells shrinking in salt |
| Disk diffusion | substance, concentration | zone diameter | disks on one plate share agar; unblinded measuring | bacteria bursting near the disk |
| Daphnia heart rate | caffeine, temperature, alcohol | beats per minute | individual variation; counting error; order effects | the heartbeat |
| Yeast fermentation | sugar type and amount, temperature | balloon size, gas volume | sugar × temperature interaction; yeast batch | glucose to ethanol and CO₂ |
| Pillbug choice | wet/dry, light/dark, food | count per zone over time | repeated counts aren't independent; animals reused | none needed |
