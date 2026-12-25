# Request eval: 2026-12-22-retry

19 requests, 1 failed. $1.0838, 827 s of generation. Validate 63%, replay 95%, page 50%, any rule fires 42% (a library rule 26%), retried 79%.

## Gaps, by how many labs

### Inert substances (in a container, read by no rule)

- **2** lugol: ingrid-gram-stain, rafael-dialysis-tubing
- **1** brine-eggs (declared): ethan-brine-shrimp-salt
- **1** chloroplasts: yuki-dpip-light-colour
- **1** chloroplasts-boiled: yuki-dpip-light-colour
- **1** chroma-solvent (declared): ravi-spinach-pigments
- **1** crystal-violet-sol (declared): ingrid-gram-stain
- **1** dpip: yuki-dpip-light-colour
- **1** ethanol95 (declared): ingrid-gram-stain
- **1** glucose-starch-mix (declared): rafael-dialysis-tubing
- **1** hcl-01m (declared): chloe-buffers-antacid
- **1** lactase-drops: aisha-lactase-milk
- **1** milk: aisha-lactase-milk
- **1** phosphate-buffer (declared): chloe-buffers-antacid
- **1** pond-water (declared): zoe-pond-water
- **1** safranin-sol (declared): ingrid-gram-stain
- **1** vegetable-oil: noah-macromolecule-unknowns

### Plain-water pours from a labelled source

none

### Substituted or left out (asked → used)

- **2** glucose test strips → pH indicator strips for dipping: aisha-lactase-milk, rafael-dialysis-tubing
- **1** 1/4 teaspoon → 1 g yeast scoop: kenji-catalase-ph
- **1** 1/8 teaspoon of eggs → 0.5 g scoop of eggs: ethan-brine-shrimp-salt
- **1** 12 strawberry halves → representative strawberry samples in 3 treatment beakers: maya-strawberry-freezing
- **1** 15 cm dialysis tubing tied with string → zip-top bag: rafael-dialysis-tubing
- **1** 2 clear cups → large test tubes (tube25): aisha-lactase-milk
- **1** 30 dry beans (split into 3 groups of 10) → 3 dry pea seeds (intact, sanded, and nicked): tyler-bean-seed-coat
- **1** 4 small clear cups → 4 test tubes in a rack: priya-egg-white-acid
- **1** 500 ml plastic bottle → 500 mL Erlenmeyer flask (tube25): dylan-elephant-toothpaste
- **1** agarose gel electrophoresis with a gel box and power supply → paper chromatography in a development chamber: malik-gel-food-dye
- **1** bowls or cups labeled with marker → labeled test tubes (tube): tyler-bean-seed-coat
- **1** check each tube with ph paper and write down the ph → Set fixed pH conditions (vinegar pH ~2.5, baking soda pH ~8.5, water pH 7): kenji-catalase-ph
- **1** cuvette → culturetube: yuki-dpip-light-colour
- **1** depression slide → Petri dish: zoe-pond-water
- **1** direct smear on microscope slide → Petri dish preparation vessel and slide transfer: ingrid-gram-stain
- **1** e. coli broth culture in culture tube → microtube holding liquid culture: kwame-antibiotic-disks
- **1** feel if the bottle gets warm → Thermometer: dylan-elephant-toothpaste
- **1** fine sandpaper and nail file / knife scarification → pre-scarified test seeds: tyler-bean-seed-coat
- **1** freeze overnight in freezer → ice bath incubation with lapse: maya-strawberry-freezing
- **1** green and red optical filters → unfiltered light, dark, and boiled controls: yuki-dpip-light-colour
- **1** hourly measurements for 6 hours → initial and 6-hour post-imbibition weighing: tyler-bean-seed-coat
- **1** immersion oil applicator rod on slide → transfer pipette from immersion oil bottle: ingrid-gram-stain
- **1** magnifying glass → hand lens: ethan-brine-shrimp-salt
- **1** measuring clear zone on paper disks with ruler and recording to table → observation and visual comparison after incubation: kwame-antibiotic-disks
- **1** measuring cup and spoons → graduated cylinder and top-loading balance: maya-strawberry-freezing

### Warning classes

- **6** (6×) the lab waits, but no reaction rule runs anywhere on this bench
- **5** (9×) <id> is called "…" but holds water
- **5** (19×) names <b>…</b>, a prop id
- **3** (4×) <id> is already a substance
- **3** (3×) mentions temperature, but no reaction on this bench depends on it
- **2** (2×) <id> is N cm long
- **2** (2×) no record act fills this column
- **1** (1×) <id> is an id
- **1** (2×) N g of salt is N trips of <id>
- **1** (2×) N g of sucrose is N trips of <id>
- **1** (1×) never runs
- **1** (1×) no library rule acts on lactase yet
- **1** (1×) says N H, but wait stands for N s
- **1** (1×) says N minutes, but waitIncubation stands for N s
- **1** (4×) scoops N g straight into <id> with a balance on the bench
- **1** (1×) the library's iodine rule already does glucose-starch-mix with dilute-iodine, so this one 

### Declared substances

- **2** vinegar
- **1** activated-yeast
- **1** antacid-mix
- **1** baking-soda-sol
- **1** brine-eggs
- **1** chroma-solvent
- **1** coagulated-egg-acid
- **1** coagulated-egg-alcohol
- **1** crystal-violet-sol
- **1** dilute-iodine
- **1** ethanol95
- **1** glucose-starch-mix
- **1** hcl-01m
- **1** lactase-liquid
- **1** lemon-juice
- **1** milk-digested
- **1** pcr-master-mix
- **1** pcr-product
- **1** peroxide-6pct
- **1** phosphate-buffer
- **1** pond-water
- **1** primer-fwd
- **1** primer-rev
- **1** safranin-sol
- **1** template-dna

### Declared rules

- **1** denature_acid_lemon
- **1** denature_acid_vinegar
- **1** denature_alcohol
- **1** dissolve_antacid
- **1** elephant_toothpaste
- **1** lactase_action
- **1** membrane_diffusion
- **1** pcr_amplification

### Library rules that fired

- **2** dissolve
- **2** iodine
- **1** amylase
- **1** benedicts
- **1** biuret
- **1** catalase

## Labs

| Request | Bucket | Inventory row | Valid | Runs | Rules fired | Inert | Water pours | Substitutes | Warnings | $ | Planted: outcome text |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| [aisha-lactase-milk](../../eval/2026-12-22-retry/aisha-lactase-milk/) | core | Household: kitchen enzymes (lactase) | yes, retried | page errors | lactase_action* idle | milk, lactase-drops |  | 2 clear cups; glucose test strips | 4 | 0.0544 |  |
| [chloe-buffers-antacid](../../eval/2026-12-22-retry/chloe-buffers-antacid/) | variation | Buffers and pH | no (1), retried | page errors | dissolve_antacid* idle | phosphate-buffer, hcl-01m |  | pH meter | 2 | 0.0649 |  |
| [dylan-elephant-toothpaste](../../eval/2026-12-22-retry/dylan-elephant-toothpaste/) | stretch | Catalase (Household: kitchen enzymes) | yes, retried | yes, page | lather 0%, elephant_toothpaste* |  |  | 500 mL plastic bottle; squeeze bottle dish soap; feel if the bottle gets warm | 2 | 0.056 |  |
| [ethan-brine-shrimp-salt](../../eval/2026-12-22-retry/ethan-brine-shrimp-salt/) | stretch | Household: small animals (brine shrimp) | no (4), retried | page errors | dissolve | brine-eggs |  | magnifying glass; 1/8 teaspoon of eggs | 10 | 0.066 |  |
| [fatima-amylase-saliva](../../eval/2026-12-22-retry/fatima-amylase-saliva/) | variation | Amylase and starch | no (2), retried | page errors | amylase 99%, iodine |  |  | spot plate | 7 | 0.0623 |  |
| [ingrid-gram-stain](../../eval/2026-12-22-retry/ingrid-gram-stain/) | core | Gram stain | yes, retried | yes, page | none | crystal-violet-sol, lugol, ethanol95, safranin-sol |  | staining rack for rinsing slides directly; direct smear on microscope slide; immersion oil applicator rod on slide | 11 | 0.0698 |  |
| [kenji-catalase-ph](../../eval/2026-12-22-retry/kenji-catalase-ph/) | variation | Catalase: temperature, pH, amount | yes, retried | yes, page | catalase |  |  | Check each tube with pH paper and write down the pH; 1/4 teaspoon | 3 | 0.068 |  |
| [kwame-antibiotic-disks](../../eval/2026-12-22-retry/kwame-antibiotic-disks/) | core | Antibiotic disks | yes, retried | yes, page | none |  |  | E. coli broth culture in culture tube; pipette broth directly onto agar plate; measuring clear zone on paper disks with ruler and recording to table | 3 | 0.069 |  |
| [malik-gel-food-dye](../../eval/2026-12-22-retry/malik-gel-food-dye/) | variation | Gel electrophoresis | yes, retried | yes, page | none |  |  | agarose gel electrophoresis with a gel box and power supply | 4 | 0.0517 |  |
| [maya-strawberry-freezing](../../eval/2026-12-22-retry/maya-strawberry-freezing/) | stretch | Household: plants and water (tissue ψ) | yes | yes, page | dissolve, mash 0% |  |  | measuring cup and spoons; freeze overnight in freezer; 12 strawberry halves | 3 | 0.0549 |  |
| [minh-pcr](../../eval/2026-12-22-retry/minh-pcr/) | stretch | PCR | yes, retried | yes, page | pcr_amplification* |  |  | spin in mini centrifuge; run thermalcycler for 30 cycles; run on agarose gel | 1 | 0.0617 |  |
| [noah-macromolecule-unknowns](../../eval/2026-12-22-retry/noah-macromolecule-unknowns/) | core | Food tests | yes | page errors | iodine, biuret, benedicts 82% | vegetable-oil |  |  | 0 | 0.0491 |  |
| [omar-strawberry-no-salt](../../eval/2026-12-22-retry/omar-strawberry-no-salt/) | variation | Strawberry DNA | - | failed: Expected ',' or '}' after property value in JSON at positio… | none |  |  |  | 0 |  |  |
| [priya-egg-white-acid](../../eval/2026-12-22-retry/priya-egg-white-acid/) | core | Household: kitchen enzymes; Historic: Anfinsen (denat) | yes, retried | yes, page | denature_acid_vinegar*, denature_acid_lemon*, denature_alcohol* |  |  | 4 small clear cups; tablespoon measuring spoons; phone camera and white paper | 2 | 0.0624 |  |
| [rafael-dialysis-tubing](../../eval/2026-12-22-retry/rafael-dialysis-tubing/) | variation | Dialysis tubing | yes | yes, page | none | lugol, glucose-starch-mix |  | 15 cm dialysis tubing tied with string; glucose test strips | 3 | 0.0446 |  |
| [ravi-spinach-pigments](../../eval/2026-12-22-retry/ravi-spinach-pigments/) | core | Plant pigments (built) | no (2), retried | page errors | none | chroma-solvent |  |  | 1 | 0.0535 |  |
| [tyler-bean-seed-coat](../../eval/2026-12-22-retry/tyler-bean-seed-coat/) | core | Seed germination | no (1), retried | page errors | none |  |  | 30 dry beans (split into 3 groups of 10); fine sandpaper and nail file / knife scarification; bowls or cups labeled with marker; hourly measurements for 6 hours | 0 | 0.0827 |  |
| [yuki-dpip-light-colour](../../eval/2026-12-22-retry/yuki-dpip-light-colour/) | variation | DPIP photosynthesis | yes, retried | page errors | none | dpip, chloroplasts, chloroplasts-boiled |  | cuvette; spectrophotometer reading at 605 nm; green and red optical filters | 3 | 0.0624 |  |
| [zoe-pond-water](../../eval/2026-12-22-retry/zoe-pond-water/) | core | Pond water, prepared slides | no (2), retried | page errors | none | pond-water |  | depression slide | 0 | 0.0504 |  |

`*` a declared rule. A rule short of 100% had not finished when the lab ended. Open a lab at `/demos/lab/gen/run.html?lab=<lab>`.
