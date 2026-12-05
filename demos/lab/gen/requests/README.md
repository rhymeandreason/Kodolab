# Request eval set

Student and teacher requests for generated bench labs, one per file, the file's text sent as the turn by `tools/gen-lab.js` (edit requests with `--edit` against the fixture named after `edit-`). Run on Gemini and score each: validates, runs, which rules fired, which reagents fell back to plain water, which substitutes it declared. Every fallback and every missing verb is a library gap; counted across the set they rank the work in `docs/Architecture.md` §9 (Tier 1) and which props move to v2 first. Rerun after each batch of library work. Buckets: *variation* (a planned or built lab changed the way nobody authored), *core* (an `Inventory.md` row stated fresh), *stretch* (beyond the library on purpose: devices, days, organisms, bodies, things it cannot model, so the honest fallback and `substitutes` get exercised), *edit*. The "Exercises" column names `Inventory.md`'s rule and verb keys (`*` missing, `~` code only) and `library.json`'s substances; library verbs today are pour, move, spin, transfer, attach, release, discard, lid, stir, dip, play, bore, cut, align, scoop, read, record, lapse, and rules dissolve, mash, lysis, precipitate, lather, catalase, osmosis, dpip.

| File | Targets (Inventory row) | Bucket | Exercises |
| --- | --- | --- | --- |
| catalase-temperature.md | Catalase: temperature, pH, amount | variation | denat*, therm*; heat* (run); catalase rule has no temperature factor; icebath, hotplate exist |
| catalase-boiled-yeast.md | Catalase: temperature, pH, amount | variation | denat* (catalase rule has no active fraction, so boiled yeast still foams); heat* on a yeast suspension; kettle or hotplate+beaker as the bath |
| catalase-yeast-amount.md | Catalase: temperature, pH, amount | variation | catalase rule should fire and scale with g/mL (positive control); yeast weighed on the balance, not scooped (Order 1); graph panel missing; align/read foam in mm |
| catalase-liver-potato.md | Catalase: temperature, pH, amount | variation | only `yeast` has `catalase`: declared substances with `has: ['catalase']` should fire the catalase rule; food samples (liver, apple, carrot) missing; cut only trims cores (general slice) |
| catalase-ph.md | Catalase: temperature, pH, amount | variation | pH*, enz* pH optimum; vinegar declared (as salt-fizz); baking-soda has no pH; phstrips exist, ind* missing |
| enzymes-temperature-vague.md | Catalase: temperature / Amylase and starch | variation | vague: model must pick enzyme, conditions, measure; enz*, denat*, therm*; heat* |
| potato-sucrose-five.md | Potato cores | variation | osmosis with `sucrose-<M>M` (should work; isotonic near 0.31 M from TISSUES.potato); 15 cores, repeats compress (Audit I); graph panel missing |
| potato-sweet-potato.md | Potato cores | variation | TISSUES has only potato; no sweet potato prop or declarable tissue; percent salt to `nacl-<M>M` via dissolve; must declare a substitute |
| potato-replicates.md | Potato cores | variation | `nacl-0.5M` by name; table calc has percent/difference/ratio, no mean across rows; 6 tubes in rack |
| potato-boiled.md | Potato cores | variation | denat* on tissue: osmosis has no dead or cooked state (membranes lost); heat* (run) on cores |
| potato-salt-too-much.md | Potato cores | variation | dissolve caps at solubility (50 g in 100 mL saturates near 36 g); salt weighed vs scooped (Order 1); typed-mass check on "0 g" |
| strawberry-banana.md | Strawberry DNA | variation | mash needs a prop that becomes contents (strawberry only); food sample missing; declared pulp must carry DNA; coffee filter vs filterpaper/cheesecloth; cold alcohol (no temperature) |
| strawberry-no-salt.md | Strawberry DNA | variation | `buffer` is fixed detergent+salt; detergent-only liquid declared with `has: ['detergent']`; lysis needs both, precipitate needs salt: property rules vs recipe |
| elodea-salt.md | Elodea plasmolysis | variation | view* missing; Elodea prop missing; drops~ code only; osmosis on cells (plasmolysis) missing; wicking under a coverslip |
| dialysis-glucose-strip.md | Dialysis tubing | variation | diff* (iodine in, glucose out, starch stays); ind* starch-iodine; Lugol no substance; dialysis bag, string, glucose strip missing; fit* (tie); osmosis on a bag, not tissue |
| food-tests-snacks.md | Food tests | variation | ind* reducing sugar (Benedict's needs heat); benedicts bottle, no substance; heat* in waterbath; food samples missing; diet coke negative, milk positive (lactose) |
| food-tests-fat.md | Food tests | variation | Sudan bottle and substance missing; paper-bag translucency no rule; oil layers (phase and density exist); food samples |
| biuret-protein.md | Food tests | variation | ind* protein tag; biuret bottle, no substance; drops~; missing negative control (no water tube): does the model add one |
| amylase-saliva.md | Amylase and starch | variation | enz* (amylase on starch); ind* Lugol-starch; `starch` has no starch tag; spotplate exists; drops~ code only; repeated sampling over lapse |
| amylase-temperature.md | Amylase and starch | variation | enz* temperature optimum, denat* at 100 °C; therm* pre-equilibration; five baths (icebath, waterbath setpoint, hotplate) |
| yeast-balloon-salt.md | Yeast fermentation, guided | variation | metab* (salt instead of sugar); gas*, fit* (balloon on neck); balloon, drink bottle, string missing; kitchen units (packet, cup, tablespoon); dissolve makes sucrose and nacl solutions |
| peas-respiration-boiled.md | Respiration in germinating peas | variation | metab* with temperature, denat* (boiled); gas* with KOH trapper; respirometer (gas reader) missing; KOH substance missing; glass beads volume control |
| leaf-disks-lamp-distance.md | Leaf disks | variation | lightf* (distance); light* (run) missing; metab*, gas* (disks float); punch, syringe, leafdisk, lamp exist; graph panel |
| dpip-green-light.md | DPIP photosynthesis | variation | dpip rule needs `lit`, which nothing sets until the Tier 1 lamp; light colour not modelled (lightf*); chloroplasts-boiled exists; abs* at 605 nm; foil for dark |
| agar-cubes-vinegar.md | Agar-cube diffusion | variation | diff*, ind* pH (phenolphthalein); agar cubes missing; cut a general slice; vinegar declared; SA:V not a table calc |
| pineapple-kiwi-gelatin.md | Pineapple in gelatin | variation | enz* protease, denat* (canned, microwaved), solub* gel state; gelatin cup, knife, food samples missing; fridge overnight (days clock) |
| spectro-food-dye.md | Spectrophotometry | variation | abs*; concentration of any solute carried through pours; foodcolour, spectro, cuvette exist; pipette~; graph and read-off |
| buffers-antacid.md | Buffers and pH | variation | pH*; drops~; HCl, phosphate buffer, carbonate missing (`buffer` is the strawberry extraction buffer: a name clash); phmeter exists; mortar to crush |
| gel-food-dye.md | Gel electrophoresis | variation | gelrun* (run) and gel* missing; gelbox, agarosegel, powersupply, micropipette exist; pipette~ in uL; green dye splits in two |
| potato-simple.md | Potato cores | core | osmosis, dissolve; bore, cut, scoop, read, record; salt never weighed (Order 1) |
| potato-student.md | Potato cores | core | apple corer substitute; peeling; graph (step 8); salt weighed; kitchen-style materials list |
| food-tests-unknowns.md | Food tests | core | ind* (starch, reducing sugar, protein); Lugol, Benedict, biuret bottles without substances; heat*; drops~; colour card missing; unknowns as declared substances |
| yeast-fermentation-sugars.md | Yeast fermentation, guided | core | metab* by sugar (lactose unusable by yeast); gas*, fit*; balloon, drink bottle, sugar jars missing; glucose and lactose powders not substances |
| gram-stain-protocol.md | Gram stain | core | ind* wall type; bacterial cultures missing; heat* fix; drops~; view* at 1000x with oil; crystalviolet, lugol, safranin, washethanol, stainingrack exist |
| cheek-onion-cells.md | Cheek and onion skin cells | core | dissect* (peel); view*; ind* stains; methyleneblue, lugol, toothpick, onion, slide exist |
| pond-water-slides.md | Pond water, prepared slides | core | view* at three objectives; pond water and specimens missing (live animal generator); pipette~ |
| antibiotic-disks.md | Antibiotic disks | core | inoculate*/spread*; incubate* 24 h (days clock); plate*, grow*, diff*, sel*; antibiotic disks missing (paperdisk, lawnplate exist); align/read zone |
| serial-dilution-plate-count.md | Serial dilution and plate count | core | sample*, plate*, grow*; pipette~; mix* (vortex); spread*; 2-day incubate*; tally counter missing |
| streak-plate.md | Streak plate | core | streak* gesture; heat* (flame loop: denat*); incubate*; plate*, grow*; loop, bunsen, streakplate exist |
| seed-germination-salt.md | Seed germination | core | resp* dose-response; days clock (5 days); seeds, seedlings missing; daily record per dish; dark (no light) |
| transpiration-potometer.md | Transpiration | core | fit* (stem into tubing); potometer (gas reader) missing; lightf*, gas*; fan and bag conditions not modelled; leaf area |
| pigments-chromatography.md | Plant pigments (built) | core | chrom* missing in the library (bespoke in the built lab); coin, chromaStrip, chromaTube exist; align/read Rf |
| bradford-protein-assay.md | Spectrophotometry | core | abs*, ind* protein; BSA standards (concentration of any solute); pipette~ in uL; Bradford reagent missing; standard curve |
| water-quality-strips.md | Water quality, soil testing | core | ind*, pH*; test strips, DO kit, colour card missing; phstrips exist; water samples declared |
| pcr-thermocycler.md | PCR | stretch | thermocycle* program, centrifuge* (minifuge), gelrun*; copy*, bind*, denat*; thermalcycler, pcrtube, micropipette exist; reagents missing |
| cell-fractionation-centrifuge.md | Cell fractionation | stretch | centrifuge* at rising rpm; cent* (pellet, supernatant); tube with layers missing; blender exists; liver as catalase source |
| swab-plates-incubator.md | Household: microbes at home | stretch | inoculate* (swab); incubate* 2 days at 30 °C; plate*, grow*; days clock; tape seal; swab, agarplate, incubator exist |
| sourdough-starter-week.md | Household: microbes at home | stretch | days clock (7 days, daily feeding); grow*, metab*, gas* rise; kitchen units (cup) and kitchenscale; flour missing; smell not modelled |
| cabbage-indicator-kitchen.md | Household: indicators and surfaces | stretch | ind* pH curve on a declared extract; pH*; kettle, blender exist; strain; household liquids declared (lemon juice, soap) |
| milk-rennet-curds.md | Household: kitchen enzymes | stretch | enz* temperature, denat* (boiled milk), solub* curd; four bath temperatures; milk and rennet missing; tilt test |
| elephant-toothpaste.md | Catalase (Household: kitchen enzymes) | stretch | catalase rule with 6% peroxide (only 3% exists) and detergent foam (rule's trap assumes none); lather; foam past the bottle's capacity (gap 6); warming not modelled |
| daphnia-caffeine.md | Daphnia heart rate | stretch | live animals missing; view*; resp* dose-response; depressionslide exists; cotton missing; tally counter |
| exercise-heart-rate.md | Heart rate, lung capacity, reaction time | stretch | body* (hard row): nothing on a bench; honest fallback; record and graph only |
| elisa-plate.md | ELISA | stretch | bind*, ind*, abs*; wash steps; pipette~; wellplate96 exists; antibodies and sera missing |
| owl-pellet.md | Owl pellet | stretch | dissect*, sort*; owl kit missing (hard row); bone chart |
| meselson-stahl.md | Meselson-Stahl | stretch | tracer*, copy*, cent*; ultracentrifuge, tube with layers missing; days clock for generations; CsCl missing |
| teeth-in-soda.md | Household: acids and minerals | stretch | mineral*, pH*; 3-day lapse (days clock); egg exists (egg lab bespoke); soda, juice declared |
| edit-catalase-yeast-boiled.md | catalase-yeast | edit | add a control; denat*, heat*; rest of lab unchanged |
| edit-catalase-yeast-three-amounts.md | catalase-yeast | edit | one tube to three; catalase rule scales by amount; table rows added |
| edit-osmosis-gemini-salt.md | osmosis-gemini | edit | reagent swap: percent salt to `nacl-<M>M` or dissolve; osmosis still fires |
| edit-osmosis-gemini-weigh-all.md | osmosis-gemini | edit | fewer clicks: merge weigh acts; repeats compress (Audit I); still one reading per core |
| edit-strawberry-kiwi.md | strawberry | edit | mash tied to the strawberry prop; food sample missing; substitute declared |
| edit-potato-student-gemini-graph.md | potato-student-gemini | edit | graph panel missing (Order 1); table needs a salt column |
| edit-salt-fizz-lemon.md | salt-fizz | edit | new declared substance (citric acid) and rule beside the existing fizz rule |
| edit-potato-simple-gemini-overnight.md | potato-simple-gemini | edit | 24 h lapse (days clock); osmosis at equilibrium; time display beyond minutes |
