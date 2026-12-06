<!-- KIND: reference — what the planned labs need from the lab library, by frequency. Load when deciding what library work to do next. -->

# Lab library inventory

What the planned bench labs ask of `lab/`, counted so the library is built by frequency instead of lab by lab. Sources: `LabsWishlist.md`, `plans/*.md`, `LABS.md`, `docs/AdvancedLabs.md` (repo root), against `props/catalog.js` (267 keyed props), `verbs.js`, `rules.js`, `substances.js` and `docs/LabSpec.md`. `align`, `read`, `record` and `scoop` count as existing.

**How to read the counts.** 102 rows: 12 built labs (bespoke code, shown for what they would reuse and never counted), 65 **core labs** (each a named lab: the 18 launch labs still to build, 7 off the launch list, the 8 outlined in `plans/`, and 32 school staples, advanced and college), and 25 **families** (landmark experiments, mini-sims and household labs, grouped by mechanism, standing for 116 labs). "Core" columns count labs; "Launch" counts the 18; "family" columns count the labs a family row stands for. A family row's verbs and rules are the union of its members, so family counts are upper bounds. Needs for labs with no outline are read off one wishlist line and are guesses: composting, algae bloom, MEGA-plate, guided yeast, Engelmann, the respiration chapters, Hershey-Chase, Loewi, Pasteur, and every family. Plans in `plans/` are not guesses. Van Helmont is already a lesson, so it has no row.

**The model.** The library is a crafting system. A rule acts on **properties** of what is in a container (concentration, temperature, pH, light, enzyme activity, living cells, analyte tags, mobility), never on a named recipe. Where one rule covers several labs, section 3 shows the recipes that collapse into it. `rules.js` has six rules, all named cases (mash, lysis, precipitate, lather, osmosis, dpip); the built labs outside the strawberry and potato kits run their chemistry in bespoke code.

**Status of the vocabulary today.** 18 verbs (14 in `VERB_INFO` plus align, read, record, scoop), 2 more as code only (`pipette`, `drops` in `verbs.js`, absent from `spec.js`'s `VERBS`), 6 rules, 15 substance keys plus the `<solute>-<M>M` pattern.

## 1. Per lab

St: built, wave 1 to 3 (the launch list, `LabsWishlist.md` §2), later (off the launch list), plan (advanced, outlined in `plans/`), staple, adv, family. Verbs marked * do not exist, ~ exist as code only. Properties are the shaped quantities a rule reads; props missing use the names in section 5.

| Lab | St | Verbs (`*` new, `~` code only) | Substances | Properties | Rules (`*` new) | Props missing |
|---|---|---|---|---|---|---|
| Leaf disks | built | play, pour, move, light*, lapse, record | bicarbonate solution, leaf disks | light, conc, cells, gas | metab*, gas*, lightf* | - |
| Strawberry DNA | built | play, pour, move, stir, spin, attach, lapse, discard | extraction-buffer, juice, pulp, DNA | conc, density | mash, lysis, precipitate~, lather | - |
| E. coli transformation | built | pipette~, heat*, incubate*, inoculate*, spread*, light*, lid, dip, mix*, lapse | E. coli, plasmid, CaCl2, LB | temp, cells, space, light | plate*, grow*, bind*, lightf* | - |
| Onion root mitosis | built | cut, move, drops~, view*, align | stain, root tips | analyte | ind* | - |
| Gel electrophoresis | built | pipette~, move, gelrun*, light*, align, read, record | DNA samples, restriction digest, ladder | mobility, binding, space | gel*, bind* | - |
| Blood typing | built | drops~, stir, mix*, read, record | blood, antisera | binding | bind* | - |
| Yeast catalase | built | pour, dip, move, heat*, lapse, read, record | yeast, H2O2 (5 concentrations) | enzyme, conc, temp, gas | enz*, denat*, gas* | - |
| Mendel peas | built | move, cut, play | peas, pollen | genotype | cross* | - |
| Egg osmosis | built | pour, move, lapse, read, record | vinegar, saline, corn syrup | tissue ψ, mineral, conc | osmosis~, mineral* | - |
| Fruit fly genetics | built | play, move, sort*, view* | flies | genotype | cross* | - |
| Plant pigments | built | align, move, pour, attach, lapse, read, record | spinach extract, solvent | mobility, space | chrom* | - |
| DPIP photosynthesis | built | play, pour, transfer, heat*, light*, lapse, read, record | chloroplasts, DPIP | light, enzyme, absorbance, conc | dpip, denat*, abs*, ind* | - |
| Food tests (with the fat test) | wave 1 | scoop, pour, pipette~, drops~, heat*, mix*, read, record | starch, glucose, egg white or albumin, oil; Lugol, Benedict, biuret, Sudan | analyte, temp | ind* | food samples, colour card |
| Amylase and starch | wave 1 | pipette~, drops~, heat*, lapse, read | starch, amylase, Lugol | enzyme, analyte, temp | enz*, ind*, therm* | - |
| Potato cores | wave 1 | bore, cut, move, pour, lapse, read, record | potato, sucrose and NaCl solutions | tissue ψ, conc | osmosis~ | - |
| Respiration in germinating peas | wave 1 | scoop, fit*, move, heat*, lapse, read, record | peas, KOH, water | cells, gas, temp, conc | metab*, gas*, therm*, denat* | gas reader |
| Yeast fermentation, guided | wave 1 | scoop, pour, move, read, record, heat*, fit*, lapse | yeast suspension, glucose, sucrose | cells, temp, conc, gas | metab*, gas*, therm*, denat* | balloon, drink bottle, sugar jars, string |
| Gram stain | wave 1 | drops~, pour, heat*, move, view* | crystal violet, iodine, decolorizer, safranin, smears | analyte, temp | ind* | - |
| Cheek and onion skin cells | wave 1 | dissect*, drops~, move, view* | methylene blue, epidermis, cheek cells | analyte | ind* | - |
| Elodea plasmolysis | wave 1 | dip, move, drops~, view*, record | Elodea, salt solution, pond water | tissue ψ, conc, light | osmosis~, metab* | Elodea |
| Dialysis tubing | wave 1 | scoop, pour, fit*, move, lapse, drops~, heat*, read, record | starch, glucose, iodine | size, conc, analyte, tissue ψ | diff*, osmosis~, ind* | dialysis bag, string |
| Antibiotic disks | wave 2 | inoculate*, spread*, dip, move, incubate*, align, read, record | bacterial lawn, antibiotic disks | cells, space, size, days | plate*, diff*, sel*, grow* | antibiotic disks |
| MEGA-plate | wave 2 | inoculate*, lapse, view* | bacteria, antibiotic gradient | cells, space, days | grow*, sel*, diff* | giant plate |
| Algae bloom | wave 2 | pour, drops~, light*, lapse, read | pond water, fertilizer, algae | cells, light, conc, days | grow*, metab*, lightf* | algae jars, DO kit, strips |
| Composting | wave 2 | scoop, pour, move, mix*, read, lapse | soil, compost, leaves, cellulose | cells, temp, days, enzyme | metab*, grow*, enz*, therm* | composter, food samples |
| PCR | wave 3 | pipette~, mix*, move, thermocycle*, centrifuge*, gelrun* | template, primers, polymerase, dNTPs | sequence, temp, binding | copy*, bind*, denat* | - |
| ELISA | wave 3 | pipette~, lapse, pour, drops~, read, record | antigen, antibody, enzyme conjugate, substrate | binding, absorbance, conc | bind*, ind*, abs* | - |
| Lac operon with X-gal | wave 3 | inoculate*, spread*, incubate*, view* | E. coli, X-gal, IPTG, lactose | cells, space, binding, days | plate*, ind*, bind*, grow* | - |
| Sordaria crossing over | wave 3 | move, view*, record | Sordaria crosses | genotype | cross* | Sordaria plate |
| Transpiration | wave 3 | fit*, move, light*, lapse, read, record | plant cutting | light, gas, tissue ψ | resp*, lightf*, gas* | gas reader, seeds, seedlings |
| Pineapple in gelatin | later | pour, move, cut, heat*, lapse, read, record | gelatin, fresh and canned pineapple, bromelain | enzyme, temp, gel state | enz*, denat*, solub* | gelatin cup, knife, food samples |
| Pasteur swan-neck flask | later | pour, heat*, move, lapse, read | broth | temp, cells, days | denat*, grow* | swan-neck flask |
| Hershey-Chase | later | pour, mix*, play, centrifuge*, move, read | phage 32P and 35S, E. coli | tracer, mobility, density | cent*, tracer*, bind* | tube with layers, radiation counter |
| How respiration was cracked (8 sims) | later | pour, drops~, scoop, fit*, lapse, read, centrifuge*, move, view*, play | minced muscle, poisons (fluoride, malonate, cyanide), succinate, fumarate | pathway, tracer, mobility, absorbance, gas, conc | path*, metab*, cent*, abs*, tracer*, gas* | gas reader, poison bottles, spectroscope, tube with layers |
| Engelmann's spectrum | later | move, light*, view*, align | filamentous alga, aerotactic bacteria | light, cells | lightf*, metab* | spectrum beam, alga slide |
| Crick and Brenner frameshifts | later | - | phage gene (sequence) | sequence | copy* | - |
| Loewi's two hearts | later | move, transfer, play, read | Ringer solution, acetylcholine | signal, binding | signal*, bind* | ephys kit |
| Yeast fermentation, design mode | plan | scoop, pour, move, read, record, heat*, mix*, label*, fit*, lapse, align | yeast suspension, glucose, sucrose, lactose, maltose, starch | cells, temp, pH, conc, gas, days | metab*, gas*, therm*, denat*, resp* | balloon, drink bottle, gas reader, sugar jars, string |
| Meselson-Stahl | plan | pour, transfer, pipette~, lapse, centrifuge*, read, heat*, mix* | E. coli, 15N and 14N media, SDS, CsCl | tracer, sequence, cells, mobility, density, days | grow*, copy*, tracer*, cent*, lysis | ultracentrifuge, tube with layers |
| Daphnia heart rate | plan | pipette~, move, drops~, heat*, read, view*, record, dip | Daphnia, caffeine, ethanol | temp, conc, cells | resp*, therm* | live animals, cotton, jelly, tally counter |
| Streak plate | plan | heat*, inoculate*, streak*, lid, move, label*, incubate*, discard, view* | mixed culture, agar | temp, cells, space, days | plate*, grow*, denat* | metal loop, turntable |
| Serial dilution and plate count | plan | pipette~, mix*, label*, transfer, spread*, heat*, incubate*, record | culture, saline, agar | conc, cells, space, days | sample*, plate*, grow* | tally counter, turntable |
| Owl pellet | plan | dissect*, move, dip, sort*, align, read, view* | pellet, bones | space | - | owl kit |
| Your own CO2 after exercise | plan | pour, drops~, fit*, body*, read, record | bromothymol blue, breath CO2 | pH, conc, gas | ind*, pH*, resp* | straw, human figure, colour card |
| Field sampling (quadrats, mark-recapture) | plan | move, label*, sort*, lapse | plants, beetles | space, days, cells | sample*, resp* | field kit |
| Pond water, prepared slides | staple | pipette~, move, view* | pond water | - | - | - |
| Agar-cube diffusion | staple | cut, pour, move, lapse, align, read, record | agar with indicator, acid | size, pH, space | diff*, ind* | agar cubes |
| Catalase: temperature, pH, amount | staple | scoop, pour, drops~, heat*, read, record | liver, potato, H2O2, buffers | enzyme, temp, pH, conc, gas | enz*, denat*, pH*, therm*, gas* | food samples |
| Corn-ear counts | staple | view*, record | corn ear | genotype | cross* | corn ear |
| Fast Plants selection | staple | move, pour, light*, lapse, read | seeds | genotype, light, days | sel*, cross*, grow* | seeds, seedlings |
| Hardy-Weinberg | staple | - | - | genotype | sel*, cross* | - |
| Heart rate, lung capacity, reaction time | staple | body*, read, record | - | - | resp* | balloon, human figure |
| Taste, smell, vision, memory tests | staple | body*, record | - | - | resp* | - |
| Dissection (earthworm, frog, pig) | staple | dissect*, move, view* | specimens | - | - | live animals |
| Tropisms | staple | move, light*, lapse, align, record | seedlings | light, days | resp*, grow*, lightf* | seeds, seedlings |
| Seed germination | staple | move, pour, lapse, drops~, record | seeds, starch | days, enzyme, analyte | resp*, enz*, ind* | seeds, seedlings |
| Flower dissection | staple | dissect*, move, view* | flower | - | - | seeds, seedlings |
| Stomata peel | staple | dissect*, move, drops~, view* | leaf, nail polish | tissue ψ | osmosis~ | - |
| Pillbug choice chamber | staple | move, lapse, record | pillbugs | days | resp* | live animals |
| Water quality, soil testing | staple | drops~, move, mix*, read, record | water samples, test strips, soil | analyte, pH | ind*, pH* | DO kit, strips, colour card |
| Winogradsky column | staple | scoop, pour, fit*, light*, lapse | mud, water, cellulose, sulfate | cells, light, days | metab*, grow*, lightf* | Winogradsky column |
| Spectrophotometry (protein assay, enzyme rates) | staple | pipette~, mix*, move, read, record | protein standards, Bradford reagent | absorbance, conc, analyte | abs*, ind*, enz* | - |
| Buffers and pH | staple | pipette~, drops~, stir, read, record | acid, base, buffer | pH, conc | pH*, ind* | - |
| Phage plaque assay | adv | pipette~, mix*, pour, move, incubate* | phage, host lawn, soft agar | cells, space, days | plate*, grow*, sample* | tally counter |
| Bacterial chemotaxis | adv | pipette~, move, view* | bacteria, attractant | cells, conc, space | resp*, diff* | live animals |
| Paramecium in salt water | adv | drops~, view*, record | Paramecium, salt solutions | conc, tissue ψ | osmosis~, resp* | live animals |
| Sea urchin fertilization | adv | pipette~, mix*, view* | gametes | binding, days | bind*, grow* | live animals |
| Zebrafish embryo development | adv | move, view*, lapse | embryos | days | grow* | live animals |
| Slime mould maze | adv | move, lapse, light* | Physarum | space, days, light | grow*, sel* | live animals |
| Cockroach leg (SpikerBox) | adv | dissect*, attach, play, read | nerve prep | signal | signal* | ephys kit, live animals |
| Glycerinated muscle + ATP | adv | dissect*, drops~, align, view*, record | muscle fibres, ATP | binding | bind*, resp* | live animals |
| SDS-PAGE and western blot | adv | pipette~, heat*, gelrun*, drops~, read | protein sample, SDS, antibody | mobility, binding, temp | gel*, bind*, denat* | SDS gel |
| Cell fractionation | adv | play, transfer, centrifuge*, pour, move | tissue homogenate, sucrose | mobility, density, enzyme | cent*, enz*, ind* | tube with layers |
| Biofilm crystal violet assay | adv | pipette~, incubate*, drops~, pour, read, record | bacteria, crystal violet, ethanol | cells, absorbance, days | grow*, ind*, abs* | - |
| Quorum sensing (Vibrio) | adv | pipette~, pour, mix*, incubate*, light* | Vibrio, signal molecule | cells, conc, days, light | grow*, resp*, lightf* | - |
| Pollen tube germination | adv | dip, drops~, view*, lapse | pollen, sugar medium | conc, days | grow*, diff* | - |
| Tardigrades drying out | adv | view*, lapse, drops~, record | tardigrades, trehalose | tissue ψ, days | osmosis~, resp* | live animals |
| Historic: Priestley mint and Ingenhousz bubbles (2) | family | fit*, light*, lapse, read, move | mint, pondweed, candle flame | light, gas, cells | metab*, gas*, lightf* | bell jar, gas reader, seeds, seedlings |
| Historic: tracer labs, Ruben-Kamen 18O and Calvin 14C (2) | family | pour, lapse, move, read | labelled water and CO2, algae | tracer, mobility, days | tracer*, chrom* | radiation counter, historic apparatus |
| Historic: Went auxin blocks | family | cut, move, lapse, align | agar blocks, seedlings | conc, days | diff*, resp* | agar cubes, seeds, seedlings |
| Historic: Hooke cork, Leeuwenhoek animalcules (2) | family | view*, dissect*, move | cork, pond water | - | - | historic apparatus |
| Historic: Redi's maggots | family | move, fit*, lapse | meat, flies | days | grow* | food samples |
| Historic: Gorter-Grendel, Frye-Edidin (2) | family | pour, align, heat*, lapse, view* | lipid film, tagged cell surface proteins | temp, space | diff* | historic apparatus |
| Historic: Hammerling, Palade, Buchner (3) | family | cut, move, play, lapse, transfer, view* | Acetabularia, yeast juice, labelled amino acids | tracer, cells | tracer*, metab*, enz* | historic apparatus |
| Historic: Griffith, Avery, Cohen-Boyer, GFP (4) | family | pipette~, heat*, incubate*, spread*, light*, mix* | rough and smooth strains, DNase, RNase, protease, plasmid | cells, binding, temp, space | plate*, bind*, denat*, grow* | - |
| Historic: Luria-Delbruck, Lederberg replica, Beadle-Tatum, Lenski (4) | family | inoculate*, spread*, move, incubate*, lapse | E. coli, phage or antibiotic, Neurospora, nutrient supplements | cells, space, days, pathway | plate*, grow*, sel*, path* | velvet stamp |
| Historic: molecular puzzles and explainers, Chargaff, Photo 51, Watson-Crick, Nirenberg, Jacob-Monod, Gurdon, Yamanaka, CRISPR (8) | family | pipette~, mix*, view* | DNA, RNA, poly-U | sequence, binding | copy*, bind* | historic apparatus |
| Historic: electrical, Galvani, Hodgkin-Huxley, Neher-Sakmann (3) | family | attach, play, read | nerve, muscle, ion channels | signal | signal* | ephys kit |
| Historic: physiology, Harvey, Lavoisier, Bayliss-Starling, Banting-Best (4) | family | move, pour, read, lapse | ice calorimeter, extracts | temp, binding | therm*, bind* | historic apparatus |
| Historic: Anfinsen, Spemann-Mangold (2) | family | pour, heat* | ribonuclease, urea | enzyme | denat* | - |
| Historic: populations, Gause, Kettlewell, Paine, Endler, Grants (5) | family | move, lapse | Paramecium, moths, finches | cells, genotype, days | grow*, sel* | live animals |
| Historic: Miller-Urey | family | heat*, light*, lapse, drops~ | water, methane, ammonia, hydrogen | temp, analyte, days | ind* | historic apparatus |
| Mini-sims: centrifuge, gel and fractions (5) | family | mix*, centrifuge*, gelrun*, lapse, pour | ribosomes, lysosomes, cAMP fractions, sequencing mixes | mobility, density, binding | cent*, gel*, enz*, bind* | tube with layers |
| Mini-sims: single-molecule traces and light (flagella, kinesin, Kok flashes, Emerson, filaments) (5) | family | light*, read | chloroplasts, motor proteins | light, signal | signal*, lightf*, resp* | historic apparatus |
| Mini-sims: no bench (counts, clocks, trees, folds) (10) | family | - | - | sequence | copy* | - |
| Household: microbes at home, kombucha, sourdough, pickles, spoilage, yogurt, mould, swabs, fuel cell (10) | family | pour, scoop, move, fit*, lapse, read, record, inoculate*, spread*, incubate* | sweet tea, SCOBY, flour starter, brine, milk, agar | cells, pH, conc, gas, days, space | grow*, metab*, plate*, gas*, pH*, ind* | balloon, ferment jars, food samples |
| Household: kitchen enzymes, browning, ripening, cheese, lactase, stains, onion, toothpaste (7) | family | pour, scoop, cut, heat*, drops~, read, record, lapse | apple, banana, milk, rennet, lactase, yeast, peroxide | enzyme, temp, analyte, gel state, conc | enz*, denat*, ind*, solub*, therm*, gas* | food samples, colour card |
| Household: acids and minerals, bone, soda and teeth, ocean acidification, concrete, shells (5) | family | pour, move, fit*, lapse, read, record | vinegar, soda, CO2 water, fluoride | mineral, pH, days, gas | mineral*, pH*, ind* | mineral samples |
| Household: indicators and surfaces, cabbage, vitamin C, rapid test, filters, oil and soap, sunscreen (6) | family | drops~, pour, move, mix*, read, light* | cabbage juice, iodine, dye strips, soap, oil | analyte, pH, size, light | ind*, diff*, solub*, lightf* | filter stack, colour card |
| Household: plants and water, celery, flowers, road salt, light colour, duckweed, hydroponics, houseplants, leaves (9) | family | pour, move, light*, fit*, lapse, read, record | seedlings, dye water, salt water | tissue ψ, conc, light, days, gas, mobility | osmosis~, resp*, grow*, lightf*, diff*, chrom*, gas* | seeds, seedlings, gas reader |
| Household: small animals and behaviour, planaria, brine shrimp, mealworms, fish, coral (6) | family | move, lapse | animals | temp, days | resp* | live animals |
| Household: sim-only health and tools, bleeding, vaccines, mRNA, lab meat, CRISPR kit, sensors, phone scopes, microplastics (9) | family | pipette~, drops~, view* | antibodies, Nile red, plastic fibres | binding, light | bind*, ind*, lightf* | ferment jars |

Calf (Juniper's Seizures) is left out: a frame-art outlier with no bench. Labs with several outlines in one row (the 8 respiration sims, the household families) overstate what any one member needs.

## 2. Verbs by frequency

Sorted by core labs (of 65), then by family labs. "NO" means not in the spec vocabulary and not in `verbs.js`; "code only" means a function in `verbs.js` that `spec.js`'s `VERBS` does not list, so a generated lab cannot call it.

**Counts.** 18 verbs exist, 2 exist as code only, 16 are missing by name. The 16 are 9 build items: **`run`** (a device is operated with settings for a duration: heat, incubate, centrifuge, gelrun, thermocycle, light, and mix on a vortex), **`fit`**, **`view`**, **`inoculate`** (with spread and streak as path modes), **`dissect`**, **`label`**, **`sort`**, **`body`**, plus promoting **`pipette`** and **`drops`**. The device verbs together appear in 31 of 65 core labs. One verb with a device capability (`heats`, `spins`, `lights`, `powers`, `cycles`, `shakes`) and settings (`to`, `rpm`, `volts`, `program`, `secs`) is less library than seven, and every rule then reads the device's state the way `dpip` reads `lit`.

| Verb | Exists | Core labs (of 65) | Launch | Family labs (of 116) | Used by (core) | Must do |
|---|---|---|---|---|---|---|
| move | yes | 39 | 12 | 60 | Potato cores; Respiration in germinating peas; Yeast, guided; Gram stain; Cheek and onion skin cells (+34) | carries a prop to a point or into a holder; also stage a slide, seat a tube, lay a quadrat |
| read | yes | 31 | 11 | 53 | Food tests; Amylase and starch; Potato cores; Respiration in germinating peas; Yeast, guided (+26) | frame an instrument and take its value: thermometer, pH meter, balance, spectro, stopwatch, ruler. Needs instrument error as an option |
| record | yes | 30 | 10 | 31 | Food tests; Potato cores; Respiration in germinating peas; Yeast, guided; Elodea plasmolysis (+25) | one data row per reading; feeds the data table and graph |
| lapse | yes | 26 | 10 | 67 | Amylase and starch; Potato cores; Respiration in germinating peas; Yeast, guided; Dialysis tubing (+21) | minutes today. Needs days and hours display and `at` (the holder's temperature) so incubation, soaking and growth are one verb |
| pour | yes | 24 | 8 | 52 | Food tests; Potato cores; Yeast, guided; Gram stain; Dialysis tubing (+19) | exists; liquid by mL. Solids and viscous (gelatin, agar) are the gaps |
| view | NO | 23 | 6 | 24 | Gram stain; Cheek and onion skin cells; Elodea plasmolysis; MEGA-plate; Lac operon with X-gal (+18) | stage a slide or dish and open an eyepiece or stereo view at a level. `microscope.js` and bespoke scenes exist; no spec verb and no specimen-generator contract |
| drops | code only | 22 | 8 | 23 | Food tests; Amylase and starch; Gram stain; Cheek and onion skin cells; Elodea plasmolysis (+17) | `drops()` in verbs.js (bulb, drop count). Needs a spec verb with `n` drops or `mL`, target, plus spray and strip-dip variants |
| pipette | code only | 16 | 4 | 21 | Food tests; Amylase and starch; PCR; ELISA; Meselson-Stahl (+11) | `pipette()` in verbs.js. Needs a spec verb: `uL`, tip, from, to, first or second stop, carryover film; contents ledger in uL |
| heat | NO | 15 | 6 | 16 | Food tests; Amylase and starch; Respiration in germinating peas; Yeast, guided; Gram stain (+10) | a device run: hot plate, water bath, heat block, kettle, ice bath, Bunsen; `to` degC and `secs`. A container or tool follows by the therm rule. Flame on a loop is this verb on a tool |
| mix | NO | 12 | 3 | 23 | Food tests; Composting; PCR; Hershey-Chase; Yeast, design (+7) | shake, vortex, invert, swirl, flick. Sets `mixed` 0..1 so units draw evenly; some rules (lysis, lather) need it |
| scoop | yes | 9 | 5 | 17 | Food tests; Respiration in germinating peas; Yeast, guided; Dialysis tubing; Composting (+4) | exists (powder by g). Needs more ingredient jars (sugars, starch, KOH) |
| light | NO | 8 | 2 | 27 | Algae bloom; Transpiration; Engelmann's spectrum; Fast Plants selection; Tropisms (+3) | lamp, UV or foil on a target: colour, distance, on or off. Sets the light property a container reads |
| fit | NO | 8 | 4 | 27 | Respiration in germinating peas; Yeast, guided; Dialysis tubing; Transpiration; How respiration was cracked (+3) | stopper, balloon, tape, parafilm, tubing onto a neck. Closes a headspace so the gas rule can read it; also ties and knots (dialysis bag) |
| incubate | NO | 7 | 2 | 18 | Antibiotic disks; Lac operon with X-gal; Streak plate; Serial dilution and plate count; Phage plaque assay (+2) | a holder at a set temperature for hours or days (incubator, fridge, bath). `lapse` inside a holder, not a new motion |
| align | yes | 7 | 1 | 3 | Antibiotic disks; Engelmann's spectrum; Yeast, design; Owl pellet; Agar-cube diffusion (+2) | ruler or caliper to an object, then `read` |
| dissect | NO | 7 | 1 | 2 | Cheek and onion skin cells; Owl pellet; Dissection; Flower dissection; Stomata peel (+2) | tool plus specimen plus a mode (tease, peel, open, cut section). Exposes parts as child props. `cut` and `bore` cover only potato cores |
| play | yes | 5 | 0 | 6 | Hershey-Chase; How respiration was cracked; Loewi's two hearts; Cockroach leg; Cell fractionation | exists; clips per prop (squish, tare, open) |
| centrifuge | NO | 5 | 1 | 5 | PCR; Hershey-Chase; How respiration was cracked; Meselson-Stahl; Cell fractionation | seat tubes, set rpm and time. Product: pellet, supernatant, density bands. Wants a tube view of layers |
| dip | yes | 5 | 2 | 0 | Elodea plasmolysis; Antibiotic disks; Daphnia heart rate; Owl pellet; Pollen tube germination | exists; forceps onto disks, loop into colony |
| inoculate | NO | 4 | 3 | 14 | Antibiotic disks; MEGA-plate; Lac operon with X-gal; Streak plate | a loop, swab or pipette picks culture (N cells, viability, heat state) and deposits it; `spread` and `streak` are path modes of the same act |
| transfer | yes | 4 | 0 | 3 | Loewi's two hearts; Meselson-Stahl; Serial dilution and plate count; Cell fractionation | exists |
| label | NO | 4 | 0 | 0 | Yeast, design; Streak plate; Serial dilution and plate count; Field sampling | marker writes text on a prop or tape; coded labels for blind designs |
| spread | NO | 3 | 2 | 18 | Antibiotic disks; Lac operon with X-gal; Serial dilution and plate count | path mode of inoculate on a plate: cells land at positions, spreader heat kills |
| cut | yes | 3 | 1 | 11 | Potato cores; Pineapple in gelatin; Agar-cube diffusion | exists for cores; scalpel on gelatin, agar, apples would need a general slice |
| body | NO | 3 | 0 | 0 | Your own CO2 after exercise; Heart rate; Taste | the student's own body: blow, exercise, count a pulse, tap. A subject switch (self or sim), not a hand verb |
| gelrun | NO | 2 | 1 | 5 | PCR; SDS-PAGE and western blot | power supply volts and minutes. Bands move by the gel rule. Exists only inside the gel lab |
| sort | NO | 2 | 0 | 0 | Owl pellet; Field sampling | drag items into bins or slots (bones, beetles, specimens); a response widget more than a bench act |
| attach | yes | 1 | 0 | 3 | Cockroach leg | exists |
| discard | yes | 1 | 0 | 0 | Streak plate | exists |
| lid | yes | 1 | 0 | 0 | Streak plate | exists |
| stir | yes | 1 | 0 | 0 | Buffers and pH | exists |
| bore | yes | 1 | 1 | 0 | Potato cores | exists, potato only |
| thermocycle | NO | 1 | 1 | 0 | PCR | program of cycles (T, t); copy rule reads it |
| streak | NO | 1 | 0 | 0 | Streak plate | path mode with a drawn gesture; the gesture is graded. Only streak plate needs it |
| spin | yes | 0 | 0 | 0 | - | exists (turn a tool); not the centrifuge |
| release | yes | 0 | 0 | 0 | - | exists |

## 3. Rules by frequency, written as property rules

Sorted by core labs, then family labs. A rule names its inputs as properties of what is in the container and of the container (its holder, its lid, the light on it), and says what it makes. None names a lab. "Collapses" lists the named recipes that become one rule; a recipe is a *parameter set* (which tag, which optimum, which colour curve), not code.

| Rule | Inputs (properties) | Output | Core labs | Launch | Family labs | Collapses these named recipes | Exists |
|---|---|---|---|---|---|---|---|
| grow: Population growth | cells x medium x T x time (lag, doubling, plateau) | count, turbidity, colony radius, biomass | 19 | 5 | 33 | colonies, broth clouding, MEGA-plate, biofilm, bloom, mould, kombucha mat, Pasteur flask, phage plaque with lysis | no |
| ind: Indicator or stain | reagent + analyte property (starch, reducing sugar, protein, fat, vitamin C, CO2, DNA, wall type, pH) + condition (heat for Benedict) | colour of the liquid or specimen | 15 | 7 | 38 | Lugol on starch, Benedict, biuret, Sudan, Gram stain, methylene blue, BTB, X-gal, litmus, pH strip, cabbage, glucose strip, DPIP colour; existing `dpip` colour half | no |
| resp: Dose-response of an organism | organism x factor value, shape (linear, saturating, optimum, threshold) + noise | a rate, count or angle | 15 | 1 | 21 | Daphnia heart vs T and caffeine, germination vs salt, tropism angle, pillbug choice, exercise CO2, plant growth vs light (DESIGN-MODE truth models) | no |
| metab: Living-cell process rate | cells N x viability x shaped factors (T with Q10, substrate, O2, light, pH, inhibitor) | gas (CO2 or O2), acid, heat, biomass | 9 | 5 | 15 | yeast CO2, respiration, leaf-disk O2 (bespoke), Elodea bubbles, kombucha, bread rise, compost heat, algae, Winogradsky, existing `dpip` light factor | no |
| denat: Heat kill or denature | temperature x time above a threshold | active fraction falls to 0 (enzyme, cell, chloroplast, protein) | 9 | 3 | 13 | boiled yeast, boiled chloroplasts (a separate substance today), cooked pineapple, boiled liver, boiled peas, sterilised broth, flamed loop, autoclave, PCR strand melt | enzymes (`lab/enzymes.js`); cells, chloroplasts, protein no |
| bind: Specific recognition | matching tags: antigen-antibody, enzyme-site, primer-template, guide-target, receptor-ligand | complex: clump, colour, cut, copy start, band shift | 8 | 3 | 30 | blood typing (bespoke), ELISA, rapid test, restriction digest, PCR primers, CRISPR, Western, Avery, lac repressor | no |
| enz: Enzyme rate | active enzyme amount x substrate concentration x T optimum x pH optimum | product, gas, foam, colour change, texture | 7 | 2 | 15 | catalase (bespoke), amylase, bromelain, rennet, lactase, protease, apple browning, cellulase in compost, onion tears | partly: catalase runs on it; amylase, chymosin, protease, lactase are data awaiting their substrates (`lab/enzymes.js`) |
| therm: Thermal equilibration | prop temperature, holder or bath temperature, volume, lamp heat | temperature over time | 7 | 4 | 11 | every heat, ice, bath and incubator lab; Daphnia dish, yeast bath gradient, calorimeter | no |
| lightf: Light at a container | lamp distance, colour, UV, shade, lamp heat | a light value every light-driven rule reads | 6 | 2 | 31 | dpip lit (condition today), leaf disks, Engelmann, Elodea, tropism, algae, UV for GFP, quorum glow | no |
| gas: Headspace | gas made or used x closed or open vessel x trapper (KOH) | volume (balloon, syringe, respirometer, float), bubbles, foam | 6 | 3 | 28 | yeast balloon, respirometer, leaf-disk float (bespoke), catalase foam (bespoke), Priestley jar, houseplants, elephant toothpaste | no |
| diff: Diffusion and permeability | solute size and D x barrier pore cutoff or gel x time | concentration field, zone radius, passes or not | 6 | 3 | 18 | dialysis (iodine yes, starch no), agar cubes, antibiotic zone, Went blocks, chemotaxis gradient, cell size limit, rapid-test wicking | no |
| osmosis: Water potential (tissue) | tissue or cell + solution water potential + time | mass or volume change, turgor, plasmolysis | 6 | 3 | 9 | potato (exists), egg (bespoke), Elodea, dialysis bag, stomata, Paramecium, salt on seeds, celery, wilting flowers, 46 chromosomes | partly (named case only) |
| plate: Plating | cells in a volume + deposit path or spread + lid exposure + heat of the tool | colony positions after incubation (Poisson), contaminants, lawn | 5 | 2 | 18 | streak, serial dilution, antibiotic lawn, phage, replica, swabs (phone, five-second rule, soap), E. coli (bespoke) | no |
| sel: Selection | heritable trait x environmental filter x generations | allele or phenotype frequency | 5 | 2 | 9 | antibiotic resistance, MEGA-plate, Fast Plants, Lenski, peppered moths, finches, Hardy-Weinberg | no |
| pH: pH from contents | acids, bases, dissolved CO2, buffer, carbonate | pH value; feeds indicators and rate factors | 4 | 0 | 15 | BTB with breath, ocean acidification, soda on teeth, yeast pH factor, buffers, kombucha | no |
| cent: Separation by density | component density x rpm x time | pellet, supernatant, bands | 4 | 0 | 5 | Hershey-Chase, Meselson-Stahl, fractionation, mitochondria, mRNA ribosomes | no |
| abs: Absorbance (Beer-Lambert) | chromophore concentration x path x wavelength; turbidity | spectro or colorimeter reading | 4 | 1 | 0 | DPIP at 605 nm (bespoke), protein assay, ELISA read, biofilm CV, OD of broth, enzyme rates | no |
| cross: Inheritance | parent genotypes x seeded segregation | offspring phenotypes and counts | 4 | 1 | 0 | Mendel and fly (bespoke), corn, Sordaria, Hardy-Weinberg, Fast Plants, McClintock | no |
| copy: Template copy | strands with labels x polymerase x program | copies and which strands carry which label | 3 | 1 | 18 | PCR, Meselson-Stahl, Sanger, Okazaki, poly-U code, Crick-Brenner reading | no |
| tracer: Tracer label | label on an atom or molecule x reactions | where the label ends up | 3 | 0 | 5 | Hershey-Chase 32P and 35S, Ruben 18O, Calvin 14C, Palade chase, Meselson 15N, respiration carbons | no |
| sample: Sampling of units | integer units in a mixed volume x volume drawn (binomial), mixing | units drawn; counts | 3 | 0 | 0 | serial dilution tubes, plate counts, quadrat and mark-recapture, hemocytometer | no |
| signal: Excitable trace | stimulus x channel states or transmitter | voltage or rate trace | 2 | 0 | 8 | Loewi, SpikerBox, Hodgkin-Huxley, Neher-Sakmann, Galvani | no |
| solub: Solubility and set state | solute x solvent polarity, salt, pH, T | precipitate, curd, gel set or melt | 1 | 0 | 13 | DNA with alcohol (exists, DNA only), cheese curd, gelatin sets, milk with acid, soap and oil | no |
| gel: Separation by size and charge | size, charge, gel %, volts x time | band positions | 1 | 0 | 5 | gel lab (bespoke), PCR check, SDS-PAGE, Sanger ladder, food-dye gel | no |
| path: Pathway with a block | linear pathway steps x inhibitor at step k | what piles up before k, what is absent after | 1 | 0 | 4 | poison-and-pile-up, Szent-Gyorgyi, Keilin, Beadle-Tatum, glycolysis | no |
| lysis: lysis | detergent + salt + pulp with DNA | dissolved DNA | 1 | 0 | 0 | strawberry; cell lysis in Meselson, fractionation | yes |
| chrom: Separation by polarity (wicking) | solute polarity x solvent x paper x time | Rf and spots | 0 | 0 | 11 | pigments (bespoke), leaf colours, Calvin papers, rapid-test strip | no |
| mineral: Acid on mineral | acid x carbonate or phosphate mineral x time | mass loss, CO2, softening | 0 | 0 | 5 | egg shell in vinegar (bespoke), bone, soda on teeth, ocean acidification, chalk | no |
| mash: mash | a prop that becomes contents + squish | pulp and juice | 0 | 0 | 0 | strawberry only | yes |
| precipitate: precipitate | salty DNA layer + alcohol layer | DNA fibres | 0 | 0 | 0 | collapses into solub | partly (named case only) |
| lather: lather | detergent + agitation | foam | 0 | 0 | 0 | strawberry; soap, enzyme detergent | yes |
| dpip: dpip | DPIP + chloroplast suspension + light | reduced DPIP | 0 | 0 | 0 | collapses into ind + metab (light) + denat + abs | yes |

**Engines, not 26 rules.** The 26 missing rules fall into 8 engines, each built once with its recipes as data:

| Engine | Rules | Core labs using any | Launch | Why one engine |
|---|---|---|---|---|
| Rate law | enz, denat, metab, gas, therm, pH, lightf | 26 | 8 | each is amount x active fraction x a shaped factor (T with a Q10 rise then a fall, pH optimum, saturation, light); one `shaped(factor)` helper, the same shapes as DESIGN-MODE's truth models |
| Readout | ind, pH, abs | 17 | 7 | a property becomes a colour or a number: tags + reagent, pH via pKa, Beer-Lambert |
| Transport | osmosis, diff | 11 | 5 | water potential across a membrane and solutes through a pore or gel; `osmosis` generalises from a potato core to cells and bags |
| Population | grow, plate, sample, sel | 21 | 5 | integer cells, doubling, positions, then a filter; the plate lab, serial dilution, phage, antibiotic disks and MEGA-plate share it |
| Separation | cent, gel, chrom | 5 | 0 | position = f(property, medium, time); three media, one rule shape |
| Template | bind, copy, tracer, cross | 15 | 4 | labels that match, copy, or are inherited; PCR, Meselson, Hershey-Chase, ELISA, Mendel |
| Organism response | resp | 15 | 1 | shaped dose-response plus noise; the DESIGN-MODE truth model |
| Trace | signal, path | 3 | 0 | a trace or pile-up over a pathway; hard, three labs |

A lab using two rules of one engine counts once.

Biggest collapses of named recipes: `ind` takes Lugol-starch, Benedict, biuret, Sudan, DPIP, bromothymol blue, litmus, methylene blue, crystal violet, X-gal, cabbage and glucose strip (12 recipes, 17 labs with pH and abs). `enz` takes catalase, amylase, rennet, bromelain, lactase, protease, apple browning and cellulase. `denat` takes boiled yeast, boiled chloroplasts (today a second substance, `chloroplasts-boiled`), cooked pineapple, boiled peas and liver, sterilised broth, a flamed loop and a PCR melt. `osmosis` takes potato, egg, Elodea, dialysis bag, stomata and salt on seeds.

## 4. Substances and properties by frequency

**Substances**, grouped by what a rule needs from them (counts are labs whose row names the substance, matched by keyword, so approximate).

| Substance group | Core labs | Family labs | Exists | Used by (core) |
|---|---|---|---|---|
| plant tissue (leaf, Elodea, seeds, seedlings, potato, pollen, alga, mint) | 18 | 22 | potato (osmotic tissue) exists; leaf and disk are props | Elodea plasmolysis; Engelmann's spectrum; Composting; Algae bloom (+14) |
| animals, protists and body samples | 12 | 15 | no; flies and blood are bespoke | Daphnia heart rate; Owl pellet; Field sampling; Cheek and onion cells (+8) |
| bacteria and cultures (E. coli, Vibrio, lawns, strains) | 12 | 8 | no; plates are props | Engelmann's spectrum; Hershey-Chase; Meselson-Stahl; Antibiotic disks (+8) |
| antibiotics, poisons, drugs, signals (caffeine, ethanol, fluoride, cyanide, ATP, acetylcholine) | 11 | 9 | no | How respiration was cracked; Antibiotic disks; MEGA-plate; Algae bloom (+7) |
| water and aqueous solutions | 9 | 19 | water, sucrose-xM, glucose-xM, nacl-xM exist | Elodea plasmolysis; Algae bloom; Loewi's two hearts (+6) |
| agar, broth and growth media | 9 | 11 | no | Food tests; Meselson-Stahl; Pasteur swan-neck flask; Streak plate (+5) |
| sugars (glucose, sucrose, lactose, maltose, trehalose, syrup) | 9 | 0 | glucose and sucrose as named solutions; others no | Food tests; Dialysis tubing; Yeast fermentation; Potato cores in salt or sugar (+5) |
| soil, compost, mud and pond water | 6 | 2 | no | Elodea plasmolysis; Composting; Algae bloom (+3) |
| starch and starch-iodine | 6 | 6 | no | Food tests; Dialysis tubing; Yeast fermentation; Amylase and starch (+2) |
| kitchen foods (apple, banana, oil, flour, cheese, yogurt, cabbage) | 4 | 23 | no | Food tests; Pineapple in gelatin; Composting (+1) |
| protein and gel foods (albumin, egg white, gelatin, milk, casein, muscle) | 4 | 20 | no | Food tests; Pineapple in gelatin; How respiration was cracked; Glycerinated muscle + ATP |
| salt and saline | 4 | 19 | nacl-xM exists | Elodea plasmolysis; Serial dilution and plate count; Potato cores in salt or sugar; Paramecium in salt water |
| enzymes as reagents (amylase, bromelain, rennet, lactase, catalase liver, DNase) | 3 | 13 | no; boiled and unboiled yeast only as props | Pineapple in gelatin; Catalase: temperature; Amylase and starch |
| pH indicators and strips (BTB, X-gal, cabbage, litmus, universal) | 4 | 6 | props exist (strips, litmus); no substance or rule | Your own CO2 after exercise; Agar-cube diffusion; Water quality; Lac operon with X-gal |
| acids and bases (vinegar, KOH, soda, HCl) | 3 | 9 | no substance; `bakingSoda` jar only | Agar-cube diffusion; Respiration in germinating peas; Buffers and pH |
| stains (methylene blue, crystal violet, safranin, Nile red) | 3 | 9 | bottle props exist; no substance or rule | Cheek and onion cells; Gram stain; Biofilm crystal violet assay |
| phage | 3 | 4 | no | Crick and Brenner frameshifts; Hershey-Chase; Phage plaque assay |
| DNA, RNA and nucleic-acid reagents (primers, plasmid, polymerase, restriction enzyme) | 2 | 12 | dna and dna-fibres exist (strawberry) | Crick and Brenner frameshifts; PCR |
| isotope-labelled stuff (15N, 32P, 35S, 18O, 14C) | 2 | 5 | no | Hershey-Chase; Meselson-Stahl |
| biochemical test reagents (Benedict, biuret, Sudan, Bradford) | 2 | 0 | bottle props exist; no substance or rule | Food tests; Spectrophotometry |
| density media (CsCl, sucrose gradient) | 2 | 0 | no | Meselson-Stahl; Cell fractionation |
| yeast (living, suspension, boil-able) | 2 | 10 | no substance; `yeastjar` prop only | Yeast fermentation, guided and design |
| chloroplasts and organelle preparations | 1 | 10 | chloroplasts and chloroplasts-boiled exist | Cell fractionation |
| hydrogen peroxide | 1 | 7 | `peroxide` bottle prop; no substance | Catalase: temperature |

Properties are the quantities rules read. Their gaps matter more than the substance list: add one property and every substance that carries it works.

| Property | Exists | Core labs | Launch | Family labs | Notes |
|---|---|---|---|---|---|
| days clock (time-lapse beyond minutes) | partly | 24 | 5 | 44 | `lapse` takes `days`; a tear-off day calendar (1 to 5 days) or a month calendar shows the lab's date (`days.js`). No time-of-day light yet, and nothing grows by the day: that is the growth rule's |
| living cells (organism, count N, viability, doubling time) | no | 20 | 7 | 28 | organism, count N (integer), viability, doubling time. Today only DNA and chloroplast tags stand in |
| concentration (carried through every pour and transfer) | partly | 19 | 7 | 27 | only `sucrose-xM`, `glucose-xM`, `nacl-xM` as parsed names, and DNA in ug. Needs any solute, carried through every pour and transfer, so dilution, standard curves and dose series work |
| temperature (per container and tool, over time) | no | 14 | 7 | 24 | only `ROOM_C` for water potential; no per-container temperature |
| position in space (plate, field, gel lane) | no | 11 | 3 | 20 | positions on a plate, in a lane, in a field |
| light (on, colour, intensity, UV, shaded) | partly | 9 | 3 | 31 | `lit` is a condition a rule reads; no lamp, colour or distance model |
| analyte tags (starch, reducing sugar, protein, fat, CO2, vitamin C ...) | partly | 8 | 5 | 14 | `has` tags exist (detergent, salt, electron-transport); extend with starch, reducing sugar, protein, fat, CO2 |
| binding tags (antigen, antibody, site, receptor) | no | 7 | 3 | 30 | antigen, antibody, site, receptor as matching labels; blood typing does it in its own code |
| gas in a headspace (volume, which gas) | no | 7 | 3 | 26 | foam exists (lather); a closed headspace with a gas amount does not |
| tissue water potential and mass | yes | 7 | 4 | 9 | potato `osmotic` behaviour exists; extend to cells, bags, plants |
| pH (derived from contents) | no | 6 | 0 | 21 | derived, not stored |
| enzyme activity (amount, active fraction, denatured) | no | 6 | 2 | 9 | active fraction and denaturation; `chloroplasts-boiled` is a separate substance today |
| mobility (size and charge, polarity, density) | no | 5 | 0 | 16 | size, charge, polarity and density per component |
| genotype and phenotype of a population | no | 4 | 1 | 5 | bespoke in mendel and fly |
| absorbance spectrum / turbidity | no | 4 | 1 | 0 | chromophore spectrum, turbidity |
| sequence / strand identity (templates, primers, strands) | no | 3 | 1 | 18 | strand identity for PCR, Meselson, Crick-Brenner |
| molecule size class (pore cutoff, permeability) | no | 3 | 2 | 6 | pore cutoff versus molecule size; `filters` is binary (liquid passes, solid held) |
| tracer label (isotope, radioactivity) carried through reactions | no | 3 | 0 | 5 | isotopes and radiolabels carried through a reaction |
| phase and density (layers, blend groups) | yes | 3 | 0 | 5 | layers and blend groups exist |
| membrane potential / signal trace | no | 2 | 0 | 8 | a trace over time |
| gel / set state (gelatin, agar, curd) | no | 1 | 0 | 7 | gelatin, agar and curd set state |
| pathway step state (substrate, block) | no | 1 | 0 | 4 | pathway step and block |
| mineral content (carbonate, phosphate), hardness | no | 0 | 0 | 5 | carbonate or phosphate content |

## 5. Missing props by frequency

Checked against `props/catalog.js`. Variants by size are not missing; reagent bottles for Lugol, Benedict, biuret, methylene blue, crystal violet, safranin, peroxide and the Gram-stain pieces (`stainingrack`, `washethanol`) exist, so the Gram stain and food tests need substances and rules, not props. Several items the older docs call missing do exist now: `prism`, `blender`, `caliper`, `handlens`, `stopwatch`, `depressionslide`, `dissectiontray`, `tpin`, `probe`, `stereoscope`, `spotplate`, `wellplate96`, `culturetube`, `germinationtray`, `phmeter`, `kitchenscale` (the plans' prop tables are stale on these, and a boiling-water bath is `hotplate` plus `beaker`). The catalog has 267 keyed entries, not 277.

Specimens are a pattern more than a list: the animals and plants rows are one swarm-or-plant generator (as `flyswarm` and `peaPlant` are) with a species table, so the real cost is the generator once and a species per lab.

| Missing prop | Core labs | Launch | Family labs | Used by (core) | Near-miss to build on |
|---|---|---|---|---|---|
| live animal and protist specimens (Daphnia, Paramecium, tardigrade, pillbug, worms, brine shrimp, embryos) | 11 | 0 | 11 | Daphnia heart rate; Dissection; Pillbug choice chamber; Bacterial chemotaxis (+7) | `flyswarm`, `fly` as the swarm pattern |
| seeds, seedlings and cut plants (bean, radish, grass, Fast Plants, celery, flowers, mint) | 5 | 1 | 12 | Transpiration; Fast Plants selection; Tropisms; Seed germination (+1) | `peaPlant`, `pot`, `germinationtray`, `pea` |
| food and kitchen samples (milk, egg white, oil, apple, banana, liver, pineapple, cheese ingredients) | 4 | 2 | 18 | Food tests; Composting; Pineapple in gelatin; Catalase: temperature | `jar`, `plate`, `bowl`, `strawberry` as the pattern; `egg` |
| gas readers: gas syringe, Smith tube, respirometer, manometer, potometer | 4 | 2 | 11 | Respiration in germinating peas; Transpiration; How respiration was cracked; Yeast, design | `syringe`, `glasstubing`, `stopper` |
| centrifuge tube that shows pellet, supernatant and gradient bands | 4 | 0 | 5 | Hershey-Chase; How respiration was cracked; Meselson-Stahl; Cell fractionation | `conical15`, `microtube`, liquid layers |
| colour reference card (BTB, Benedict, iodine, test-strip charts) | 3 | 1 | 13 | Food tests; Your own CO2 after exercise; Water quality | `phstrips` chart card |
| balloon (inflates, latex P-V curve, neck anchor) | 3 | 1 | 10 | Yeast, guided; Yeast, design; Heart rate | `bag` (inflates) |
| tally counter and colony counter | 3 | 0 | 0 | Daphnia heart rate; Serial dilution and plate count; Phage plaque assay | `lightbox`, `handlens` |
| string or thread (ties, circumference) | 3 | 2 | 0 | Yeast, guided; Dialysis tubing; Yeast, design | `ruler` |
| electrophysiology kit (electrodes, stimulator, oscilloscope or drum recorder, SpikerBox) | 2 | 0 | 3 | Loewi's two hearts; Cockroach leg | `analyzer`, `powersupply` |
| dissolved-oxygen kit, water and soil test strips | 2 | 1 | 0 | Algae bloom; Water quality | `phstrips` |
| turntable (spreading plates) | 2 | 0 | 0 | Streak plate; Serial dilution and plate count | none |
| human figure with poses | 2 | 0 | 0 | Your own CO2 after exercise; Heart rate | none (calf uses art frames) |
| plastic drink bottle with a neck | 2 | 1 | 0 | Yeast, guided; Yeast, design | `erlenmeyer` |
| sugar jars (glucose, sucrose, lactose, maltose, starch, KOH) | 2 | 1 | 0 | Yeast, guided; Yeast, design | `jar` + `ingredients.js` (has bakingSoda, yeast, salt only) |
| radiation counter and labelled-sample colours | 1 | 0 | 2 | Hershey-Chase | none |
| agar cubes or blocks with dye | 1 | 0 | 1 | Agar-cube diffusion | `cuttingtile`, `scalpel` |
| gelatin cup that sets and liquefies | 1 | 0 | 0 | Pineapple in gelatin | `cup` plus a gel state |
| knife | 1 | 0 | 0 | Pineapple in gelatin | `scalpel`, `cuttingtile` |
| Elodea sprig | 1 | 1 | 0 | Elodea plasmolysis | `leaf`, `onion` as specimen makers |
| dialysis tubing bag, knotted, swells | 1 | 1 | 0 | Dialysis tubing | `bag` (inflates behaviour) |
| light beam and spectrum effect | 1 | 0 | 0 | Engelmann's spectrum | `prism` |
| filamentous alga slide | 1 | 0 | 0 | Engelmann's spectrum | `slide` |
| labelled poison bottles | 1 | 0 | 0 | How respiration was cracked | `reagentbottle` |
| spectroscope with absorption bands | 1 | 0 | 0 | How respiration was cracked | `prism`, `spectro` |
| Sordaria plate with perithecia line | 1 | 1 | 0 | Sordaria crossing over | `agarplate` |
| analytical ultracentrifuge with sector cell | 1 | 0 | 0 | Meselson-Stahl | `microfuge`, `swingfuge` |
| labelled antibiotic disks and a dispenser | 1 | 1 | 0 | Antibiotic disks | `paperdisk`, `lawnplate` |
| swan-neck and straight-neck flasks | 1 | 0 | 0 | Pasteur swan-neck flask | `roundflask`, `erlenmeyer` |
| giant rectangular agar plate with antibiotic bands | 1 | 1 | 0 | MEGA-plate | `agarplate` |
| layered bottle composter, compost bag | 1 | 1 | 0 | Composting | `cup`, `thermometer` |
| pond-water jars that green over days, fertilizer bottle | 1 | 1 | 0 | Algae bloom | `jar`, `reagentbottle` |
| cotton fibres and petroleum jelly | 1 | 0 | 0 | Daphnia heart rate | none |
| metal inoculating loop with heat glow | 1 | 0 | 0 | Streak plate | `loop`, `bunsen` |
| owl pellet, bones, skeleton template, sorting tray | 1 | 0 | 0 | Owl pellet | `dissectiontray`, `tpin`, `probe` |
| drinking straw (bubble emitter) | 1 | 0 | 0 | Your own CO2 after exercise | none |
| field kit (quadrat, tape reel, flags, clipboard, field plants, ground) | 1 | 0 | 0 | Field sampling | none; needs an outdoor stage |
| corn ear | 1 | 0 | 0 | Corn-ear counts | none |
| Winogradsky column | 1 | 0 | 0 | Winogradsky column | `gradcyl` as a clear column |
| SDS gel and blot membrane | 1 | 0 | 0 | SDS-PAGE and western blot | `agarosegel`, `gelbox` |
| one-off historic apparatus (Hooke scope, Langmuir trough, spark apparatus, ice calorimeter, X-ray rig, ...) | 0 | 0 | 27 |  | none |
| fermentation jars (SCOBY, starter, pickles, milk) | 0 | 0 | 19 |  | `jar`, `beaker` |
| filter stack (gravel, sand, charcoal) | 0 | 0 | 6 |  | `funnel` |
| mineral samples (bone, shell, chalk, plaster block) | 0 | 0 | 5 |  | `egg` (shell) |
| velvet stamp for replica plating | 0 | 0 | 4 |  | none |
| bell jar and candle | 0 | 0 | 2 |  | `beaker` |

## 6. Panels and non-bench needs

Counted from the same rows. Tagging of the zoom scene, table and prediction card is approximate (almost every lab has them); the rows with real signal are the ones marked "no" or "partly".

| Panel or non-bench need | Exists | Core labs | Family labs | Notes |
|---|---|---|---|---|
| molecule or cell zoom scene | yes (zoom levels) | 50 | 89 | the molecule or cell scene each lab promises; counts every lab that has one |
| data table (readings in, CSV out) | yes (`record`) | 31 | 44 | readings in, CSV out |
| graph of the student's data (points, mean, CI, fit) | partly: hand-drawn in catalase and dpip | 19 | 50 | points, mean, CI, fit, from the table; shared module (AdvancedLabs lists it) |
| microscope or stereo view with a specimen | partly: `microscope.js`, bespoke scenes | 19 | 23 | eyepiece or stereo view of a specimen; needs the specimen-generator contract |
| tally on a view or plate (count, mark, click) | partly: bespoke tallies | 14 | 29 | click-to-tally on a plate or view, with a truth to grade against |
| days or hours clock | partly: minutes only | 9 | 20 | days and hours display for lapse |
| specimen generator for the eyepiece | partly: bespoke in onion, fly | 9 | 2 | specimen generator for the eyepiece (cells, smears, pond, pollen) |
| colour reference card | no | 6 | 13 | swatch card for indicators; compare by eye, with judgement noise |
| design worksheet, critique, run-100, reveal | no | 5 | 15 | worksheet, critique, run-100, reveal (DESIGN-MODE.md); the platform, not a bench piece |
| calculator / working | no | 4 | 6 | working area for dilution factors, CFU/mL, Rf, crossover % |
| record review (pins, counterfactuals) | no | 4 | 0 | record review with pins and counterfactuals |
| prediction / question card | yes (question cards) | 3 | 17 | predict-then-test card |
| population simulation panel | no | 3 | 9 | population over generations |
| band strip (read positions off a 1D strip) | partly: bespoke in gel and pigments | 3 | 5 | band strip read by click or drag |
| stats (t, ANOVA, chi-square, regression) | no | 3 | 0 | t, ANOVA, chi-square, regression |
| tap counter against a clock | no | 3 | 0 | tap counter graded against a hidden schedule |
| drag-to-slot / sort | no | 3 | 0 | drag-to-slot and sort |
| subject switch (self or sim) and consent | no | 3 | 0 | self or sim subject, consent |
| hypothesis board | no | 2 | 16 | hypothesis board (Meselson, Hershey-Chase, Avery, Beadle-Tatum) |
| signal trace / chart recorder | no | 2 | 8 | signal or chart-recorder trace |
| bar chart of intermediates (pile-up) | no | 2 | 5 | bar chart of intermediates for pile-up puzzles |
| 2D plan / map | no | 2 | 0 | 2D plan synced to a scene |
| sequence puzzle | no | 1 | 18 | sequence puzzle (Crick-Brenner, codons, PCR design) |
| notebook log | no | 1 | 0 | log of every act and reading |
| gesture on a surface (draw a path) | no | 1 | 0 | draw a path on a surface, graded |
| dichotomous key | no | 1 | 0 | dichotomous key widget |
| pooled class data | no | 1 | 0 | pooled class data through class codes |
| Punnett square and chi-square | partly: bespoke in mendel, fly, blood | 1 | 0 | Punnett square and chi-square |

Panels that gate a lab even when its bench vocabulary is ready: design (Yeast), tap counter (Daphnia), gesture (Streak), record review and calculator (Serial dilution), dichotomous key and drag-to-slot (Owl), subject switch and class data (Exercise), map and stats (Field), hypothesis board (Meselson, Hershey-Chase).

## 7. Build order

### Launch waves

What each wave of `LabsWishlist.md` §2 needs that doesn't exist and no earlier wave built, from the rows in §1. Panels are judged from §6, not counted.

| Wave | Labs | Verbs | Rules | Properties | Props | Panels |
|---|---|---|---|---|---|---|
| **1** (9) | Food tests, amylase, potato cores, peas, yeast, Gram stain, cheek and onion cells, Elodea, dialysis | `pipette`, `drops`, `heat`, `mix`, `fit`, `view`, `dissect` (peel) | `ind`, `enz`, `therm`, `denat`, `metab`, `gas`, `diff`; `osmosis` generalised past potato | concentration, temperature, analyte tags, enzyme activity, living cells, gas, light, size | food samples, colour card, gas reader, balloon, drink bottle, sugar jars, string, Elodea, dialysis bag | data table, graph, colour card, eyepiece with specimen generator |
| **2** (4) | Antibiotic disks, MEGA-plate, algae bloom, composting | `inoculate`, `spread`, `incubate`, `light` | `grow`, `plate`, `sel`, `lightf` | days clock, position in space | antibiotic disks, giant plate, algae jars, DO kit and strips, composter | days clock, tally on a plate, population |
| **3** (5) | PCR, ELISA, lac operon, Sordaria, transpiration | `thermocycle`, `centrifuge`, `gelrun` | `bind`, `copy`, `abs`, `cross`, `resp` | sequence, binding tags, absorbance, genotype | Sordaria plate, plant cutting | tally on a view, band strip |

Wave 1 covers tier 1 below except spectrophotometry, buffers, pond water, catalase variants, pineapple and agar cubes; it leaves `pH`, `solub` and `mineral` unbuilt and pulls `dissect` forward from tier 3.

### The whole library, by tier

An item is "unlocked" when every new verb, rule and prop the lab's row names exists. Counts are cumulative core labs of 65 (plus the family labs they open, an upper bound); panels are listed per tier but not counted, so a lab in the tier list may still wait on one named in section 6. Today one core lab (potato cores, whose kit is built) needs nothing new.

| Tier | Build | Core labs unlocked | Cumulative | Family labs opened |
|---|---|---|---|---|
| **1a** readout | verbs `pipette`, `drops` (promote), `mix`, `heat` as `run`; rules `therm`, `denat`, `enz`, `ind`, `pH`, `abs`; property **concentration** for any solute; props food samples, colour card | 5: Food tests; Amylase and starch; Potato cores; Spectrophotometry; Buffers and pH | 5 | 2 |
| **1b** gas and light | verbs `view`, `fit`, `light`; rules `gas`, `metab`, `lightf`; props balloon, gas reader, sugar jars, drink bottle; the specimen-generator contract for `view` | +4: Respiration in germinating peas; Gram stain; Pond water; Catalase: temperature | 9 | 0 |
| **1c** transport | rule `diff`; props dialysis bag, string, Elodea | +3: Yeast, guided; Elodea plasmolysis; Dialysis tubing | 12 | 0 |
| **1d** small kitchen set | rules `solub`, `mineral`; props gelatin cup, knife, agar cubes, mineral samples, filter stack | +2: Pineapple in gelatin; Agar-cube diffusion | 14 | 18 |
| **2** growth and plates | verbs `incubate`, `inoculate` (spread, streak), `label`; rules `grow`, `plate`, `sample`; **days clock**; props tally, turntable, metal loop, swan-neck flask, composter, algae jars, DO kit, Winogradsky column, ferment jars; instanced colony render | +10: Algae bloom; Composting; Pasteur swan-neck flask; Streak plate; Serial dilution and plate count; Water quality; Winogradsky column; Phage plaque assay; Biofilm crystal violet assay; Pollen tube germination | 24 | 11 |
| **3** living things and separation | verbs `dissect`, `centrifuge`, `gelrun`; rules `resp`, `cent`, `gel`, `chrom`; specimen generators (animals, seedlings); tube that shows layers; cotton and jelly | +16: Cheek and onion skin cells; Transpiration; Yeast, design; Daphnia heart rate; Dissection; Tropisms; Seed germination; Flower dissection; Stomata peel; Pillbug choice chamber; Bacterial chemotaxis; Paramecium in salt water; Zebrafish embryo development; Cell fractionation; Quorum sensing; Tardigrades drying out | 40 | 16 |
| **4** recognition, copying, genetics | verb `thermocycle`; rules `bind`, `copy`, `tracer`, `cross`, `sel`, `path`; hypothesis board, band strip, sequence puzzle, population panel; ultracentrifuge, radiation counter, antibiotic disks, giant plate, SDS gel, corn ear | +18: Antibiotic disks; MEGA-plate; PCR; ELISA; Lac operon with X-gal; Sordaria crossing over; Hershey-Chase; How respiration was cracked; Engelmann's spectrum; Crick and Brenner frameshifts; Meselson-Stahl; Corn-ear counts; Fast Plants selection; Hardy-Weinberg; Sea urchin fertilization; Slime mould maze; Glycerinated muscle + ATP; SDS-PAGE and western blot | 58 | 37 |
| **5** hard | verbs `sort`, `body`; rule `signal`; outdoor stage, electrophysiology kit, owl kit, human figure, historic apparatus | +7: Loewi's two hearts; Owl pellet; Your own CO2 after exercise; Field sampling; Heart rate; Taste; Cockroach leg | 65 | 32 |

Tier 1a is thirteen items (four verbs, six rules in two engines, one property, two props) and moves five labs from "wait" to "write the JSON". Its rules need no new prop at all, only substances: starch, reducing sugar, protein, fat, glucose, enzyme, and their reagents as tagged liquids. Tier 1 as a whole (a to d) is the cheapest block that makes the generated-lab builder useful for a Bio 101 chemistry strand: 14 labs from 7 verbs and 12 rules that tiers 2 to 4 reuse.

Two cheap steps outside the tiers raise every tier's yield:
1. **Promote `pipette` and `drops` into `spec.js`'s `VERBS`.** Both are written; they sit in 16 and 22 core labs. This is the cheapest line in the document.
2. **Make `lapse` take days and a holder's temperature.** The days clock is the most-needed property (24 core labs) and the verb already exists.

**Labs that stay hard, and why.**
- **Field sampling:** an outdoor stage in metres, a spatial truth model, a days clock, and no bench prop exists.
- **Owl pellet:** no chemistry; its needs are procedural bone makers, a dichotomous key, drag-to-place and goals instead of steps.
- **Exercise CO2, Heart rate and reaction time, Senses:** the actor is the student's body (`body`, a subject switch, consent); the exercise lab also needs class data through `api/`.
- **Loewi, SpikerBox, Hodgkin-Huxley:** a signal trace model and electrophysiology props.
- **Streak plate:** a graded drawn gesture and a hot-loop model; the bench half is Tier 2, the gesture is its own input type.
- **MEGA-plate, Lenski, Luria-Delbruck, Hardy-Weinberg, Fast Plants:** selection over generations needs a population engine and a time axis (the `popsim` panel). MEGA-plate is in launch wave 2.
- **Meselson-Stahl, Hershey-Chase:** tracer labels, a density gradient and strand lineage; the hypothesis board is half the lab.
- **Crick-Brenner and the no-bench mini-sims:** these are sequence puzzles and explainers, so they ask for a shell, not bench props.
- **Photo 51, Gorter-Grendel, Miller-Urey, Keilin, Warburg:** one-off apparatus, one lab each.

**Vague plans to firm up before building.** Composting, algae bloom and MEGA-plate (launch wave 2: outline them first), Engelmann, Hershey-Chase, Loewi, Pasteur, and every family row have only a wishlist line: their verbs and props above are guesses read from "Key props" and the zoom column. The eight outlined plans (`plans/`) are reliable, with one exception: their prop tables list a hand lens, stopwatch, depression slide and dissecting tray as needed, and all four now exist.
