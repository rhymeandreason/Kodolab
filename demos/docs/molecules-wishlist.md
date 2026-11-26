<!-- KIND: argument — the proposed re-partition of the mol-*.js files, and every molecule we have decided is worth adding. Load when deciding WHICH molecule to build next, before moving a spec between domain files, or to find the record a planned spec is generated from. `AddingAMolecule.md` is the recipe for building one once it is chosen; `MolecularGeometry.md` §1 is the rulebook both obey. `mol-sugars.js`, `mol-glycans.js`, `mol-aminoacids.js` and `mol-carriers.js` are built, and `mol-contrast.js`, `mol-compare.js` and `mol-monomers.js` are deleted. The re-partition is DONE except for `mol-cofactors.js`, which is a file for molecules that do not exist yet. The one proposal here that was NOT carried out is renaming `mol-pathways.js` — see the note under the file table. -->

# Molecules wishlist

The library as it should be partitioned, and what is missing from it. **Bold = does not exist yet.**

## Why the partition changes

Files are named for a chemical class rather than for a page. Class tracks builder almost perfectly, so the cost rule the partition exists to serve (`molecules.js`'s `DOMAINS` note: a page must not parse specs it never renders) still holds, and the name becomes something a person can predict.

Two files were named for pages and are dissolved:

* **`mol-contrast.js` — DISSOLVED, and the file is gone.** It held four unrelated chemical classes grouped by "appear side by side on `contrast-lab`". Five pages that are not `contrast-lab` loaded it — `amylase`, `chain/`, `chair/`, `capillary/`, `macromolecule-builder` — and all five wanted only the disaccharides. They were parsing proline and palmitoleate to get maltose, which is the cost failure inverted: the contrast page's convenience billed to everyone else. Its contents went to `mol-glycans.js` (the four disaccharides), `mol-aminoacids.js` (D-alanine, proline, glutamine, glutamate), `mol-nucleic.js` (purine, pyrimidine) and `mol-lipids.js` (palmitoleate). Contrast survives where it always lived, in each spec's `contrast:` block naming its partner and `diff`. It was never a property a file had to carry.
* **`mol-compare.js` — DISSOLVED, and the file is gone.** It held two specs, and every page that loaded it also loaded `mol-pathways.js`, so the split saved nobody anything. It turned out to be worse than that: its own header set the condition "one more consumer of `atpSkel`/`nadhSkel` and the split is costing more than it saves", and by the time anyone looked, **three** lesson pages were drawing their carriers from it. Both specs are in `mol-carriers.js`.

**`mol-vitamins.js` is dissolved and deleted**: one occupant, and `essential:` is a flag on the spec rather than a class. Ascorbate went to `mol-sugars.js` — it is a lactone built from a hexose, and reaching it there costs four small monosaccharides rather than the seventeen glycolysis intermediates its own header was written against. **`mol-monomers.js` is dissolved and deleted** — its amino acids to `mol-aminoacids.js`, palmitate to `mol-lipids.js`, AMP to `mol-carriers.js`.

The trade is that `contrast-lab` goes from three domain files to five, because a contrast page is cross-class by nature. That is the correct place for the cost — it draws six pairs and uses nearly everything it loads.

## The files

| File | Existing | Additions |
| --- | --- | --- |
| `mol-sugars.js` **(built)** | glucose, α-glucose, galactose, ribose, deoxyribose; ascorbate still to come | **fructose**, **acarbose** |
| `mol-glycans.js` **(built)** | maltose, cellobiose, lactose, galactobiose | **sucrose** |
| `mol-aminoacids.js` **(built)** | gly, ala, ser, cys, D-ala, pro, gln, glu | **hydroxyproline**, **tyrosine**, **histidine**, **lysine**, **aspartate**, **tryptophan** |
| `mol-carriers.js` **(built)** | ATP, AMP, Pi, NADH, FAD, FADH₂, CoA, acetyl-CoA, succinyl-CoA, atpSkel, nadhSkel | **ADP**, **NAD⁺**, **2,3-BPG** |
| `mol-pathways.js` **(kept its name — see below)** | G6P, F6P, F16BP, DHAP, G3P, 1,3-BPG, 3PGA, 2PGA, PEP, pyruvate, lactate, acetaldehyde, ethanolSkel | — |
| `mol-krebs.js` | OAA, citrate, isocitrate, αKG, succinate, fumarate, malate | — |
| `mol-lipids.js` | glycerol, palmitate, palmitoleate, POPC | **elaidate**, **triacylglycerol**, **cholesterol**, **retinal (11-cis / all-trans)**, **testosterone / estradiol**, **ouabain** |
| `mol-nucleic.js` | adenine, thymine, guanine, cytosine, purine, pyrimidine | **uracil**, **CMP** |
| `mol-cofactors.js` | — | **heme b**, **chlorophyll a**, **β-carotene** |
| `mol-small.js` | water, ammonia, methane, O₂, CO₂, ethanol, carbonic | **CO**, **urea**, **methanol** |
| `mol-solvation.js` | water, NaCl, KCl, ethanol, ammonia, methane, O₂, CO₂, carbonic, bicarbonate, hydronium | **Zn²⁺**, **Fe²⁺/Fe³⁺** |
| *deleted* | ~~`mol-contrast.js`~~ ~~`mol-compare.js`~~ ~~`mol-monomers.js`~~ ~~`mol-vitamins.js`~~ **(all done)** | dissolved into the rows above |

`mol-small.js` is the only small-molecule domain; the old solvation set moved to `attic/solvation/` with `molecule-lab.html`, its last page. `register()` still throws on a duplicate key, which is what would catch a second scale family arriving.

### The one proposal not carried out: renaming `mol-pathways.js`

This doc's table called for `mol-glycolysis.js`. **That rename was attempted and reverted**, because the file's own header records being renamed *away* from a glycolysis-shaped name, and the argument still holds: the library is partitioned by **derivation and scale family, never by topic**, and a topic-shaped file can take part in neither the load order nor `DOMAIN_ALTERNATES`. The header goes further and says the Krebs and electron-transport intermediates belong *in* that file when they come, not in a file named for respiration.

Two smaller facts back it up. The file holds `lactate`, `acetaldehyde` and `ethanolSkel`, which are fermentation, not glycolysis — so the proposed name is also inaccurate. And `mol-krebs.js` was split off on **cost**, because FAD and CoA were the two largest Skel builds in the repo; those are in `mol-carriers.js` now, so that cost argument has expired too and the seven acids could fold back into `mol-pathways.js`, which is the opposite of splitting the file further by topic.

**If this doc and a file header disagree, read the header.** It is written next to the thing it constrains, and twice in this re-partition it turned out to be the more current of the two.

### Placements that are not obvious

**Glucose goes in `mol-sugars.js`, and `glycolysis-lab` loads both files. DONE.** The alternative leaves the sugar file without the sugar. Six small monosaccharides cost nothing next to ATP — and the move let ten pages stop loading `mol-pathways.js` at all, so it paid for itself twice over.

**`mol-carriers.js` is the biggest structural win. DONE.** FAD and CoA are the two largest Skel builds in the repo and are currently stranded in `mol-krebs.js`, which `glycolysis-lab` does not load. No page draws a pathway without drawing its carriers, so they belong in one file every pathway page loads deliberately — and `mol-krebs.js` shrinks to the eight acids.

**Ions go in `mol-small.js`** because `nacl` and `kcl` already live there as bare dissociation records with no coordinates. A molecule with no geometry has no family, so Zn²⁺ and Fe are the same kind of object.

**Ouabain goes in `mol-lipids.js`, not beside the ions it is grouped with in every pharmacology textbook.** It is a 58-atom steroid glycoside with a rigid fused-ring core, structurally cholesterol's neighbour. That it happens to inhibit a pump is a fact about a protein, not a chemical class, which is the same reasoning that dissolves `mol-vitamins.js`.

**`mol-cofactors.js` is the one genuinely new file**, and the protein gallery is what demands it. Heme is wanted by myoglobin, haemoglobin and ferritin, is too large for `mol-small.js`, is not a carrier in the NAD/FAD sense, and is the shape chlorophyll reads against.

## Why these molecules

Two tests were applied, and a molecule earning its place under either is on the list.

### It completes a protein we already hold

The model is ascorbate, which exists because collagen does. `proteins/proteins.js` names a cast for each entry, and most of those casts have a missing character. **Hexokinase is the only protein whose full cast the library already has** (glucose, ATP, G6P).

* **Hydroxyproline** — collagen's variants hold `1CAG` and "the same helix with the hydroxyls on". Ascorbate is the vitamin; Hyp is what it makes, and it is the residue that makes the helix hold. One oxygen from the proline we have. The strongest single gap in the library.
* **ADP** — ATP synthase's entire purpose. We have ATP, AMP and Pi and not the substrate.
* **Tyrosine, histidine** — GFP's chromophore is Ser-Tyr-Gly cyclised and its blue variant is Y66H. Both residues are named in the entry; neither exists. Serine does.
* **Carbon monoxide** — myoglobin has three CO variants, including the photolysed one caught mid-escape. O₂ is in the library; its competitor is not.
* **Heme b** — myoglobin, haemoglobin, and the chemistry ferritin's iron does on the way in. It currently exists only as coordinates inside one protein.
* **Acarbose** — amylase's own bound ligand, a real diabetes drug, and a transition-state mimic: a sugar that cannot be cut, beside a maltose that can.
* **2,3-BPG** — haemoglobin's allosteric effector, one phosphate moved from the `bpg13` glycolysis already holds. Glycolysis and oxygen delivery as a contrast pair.
* **Uracil, CMP** — RNase A is pyrimidine-specific, and that claim needs U and C as nucleotides rather than free bases.
* **Zn²⁺** — insulin's storage hexamer is six copies around two zincs.
* **Fe²⁺/Fe³⁺** — ferritin's whole job is the oxidation on the way in.
* **Ouabain** — the Na⁺/K⁺ pump's classic inhibitor, an arrow poison and a heart drug.

**The prion has no partner and should not get one.** It is a fold, not chemistry, and adding a molecule for it would be inventing a cast.

### It closes a hole in a lesson we already teach

* **Uracil** — A, T, G and C are all here and U is not. The T-vs-U methyl is the canonical DNA-vs-RNA contrast, and `contrast-lab` is built for exactly that shape.
* **NAD⁺, ADP** — every pathway page narrates NAD⁺→NADH and ADP→ATP with one side of each on screen.
* **Cholesterol** — `membrane-lab` has POPC alone. Membrane fluidity currently has no molecule.
* **Sucrose** — four disaccharides in the library and not the one students eat.
* **Triacylglycerol** — palmitate and glycerol are both here; the fat itself is three condensations away, and "fat" has no model.
* **Charged and aromatic amino acids** — six of twenty, all roughly neutral. Lysine, aspartate, histidine (pKa ~6, the buffering one) and tryptophan would let a protein page argue about folding.
* **Elaidate** — the trans partner to the palmitoleate already here. One geometry change, and the most nutritionally loaded pair in Bio 101.
* **11-cis vs all-trans retinal** — vision as a single bond rotating. Nothing else in the repo is light-driven.
* **Testosterone vs estradiol** — near-identical steroids, wildly different outcome.
* **Chlorophyll a, β-carotene** — photosynthesis has no molecules at all. Chlorophyll is a heme-shaped porphyrin carrying Mg instead of Fe, so it reads directly against the heme in `hemoglobin-lab`.
* **Fructose, urea, methanol** — cheap, familiar, and each answers a question a student actually asks.

## Where each one comes from

`src:{path:…}` is `MolecularGeometry.md` §1.2's five sources. This table chooses one per molecule and names the record to ask for, so the choice is not re-argued at build time.

| Molecule | File | Path | Source | Why this path |
| --- | --- | --- | --- | --- |
| fructose (β-D-fructofuranose) | sugars | `skel` | `ringFuranose` | matches ribose and glucose; the Fischer layout is the lesson |
| sucrose | glycans | `skel` | glucose α1→2β fructose | must share the disaccharide build and its `glycosidic:` block |
| acarbose | sugars | `pubchem` | CID 41774 | four rings and many stereocentres — hand placement would drift |
| hydroxyproline | aminoacids | `pubchem` | CID 5810, trans-4-hydroxy-L- | matches every existing amino acid; expect proline's hand reindex |
| tyrosine | aminoacids | `pubchem` | CID 6057 | ditto |
| histidine | aminoacids | `pubchem` | CID 6274 | ditto |
| lysine | aminoacids | `pubchem` | CID 5962 | ditto |
| aspartate | aminoacids | `pubchem` | CID 5960 | ditto |
| tryptophan | aminoacids | `pubchem` | CID 6305 | ditto |
| ADP | carriers | `skel` | ATP's build, truncated | `glycolysis-lab` draws `atpSkel`; a PubChem ADP would not match it |
| NAD⁺ | carriers | `skel` | NADH's build, minus the C4 hydride | the pair's only visible difference must be the actual difference |
| 2,3-BPG | carriers | `skel` | 1,3-BPG's build, phosphate moved | charged; PubChem has no usable 3D for the 4− anion |
| elaidate | lipids | `built` | palmitoleate's method, trans | topology is the lesson; a real conformer renders as spaghetti |
| triacylglycerol (tripalmitin) | lipids | `built` | glycerol + 3× palmitate | ditto |
| cholesterol | lipids | `pubchem` | CID 5997 | rigid fused rings — the flat plate IS the shape |
| 11-cis retinal | lipids | `pubchem` | CID 1070 | the geometry is the claim, so it must be a real record |
| all-trans retinal | lipids | `pubchem` | CID 638015 | ditto |
| testosterone | lipids | `pubchem` | CID 6013 | rigid steroid |
| estradiol | lipids | `pubchem` | CID 5757 | ditto |
| ouabain | lipids | `pubchem` | CID 439501 | rigid glycoside; it has geometry, so not an ion record |
| uracil | nucleic | `pubchem` | CID 1174 | matches A/T/G/C; declare `tautomer:` like its neighbours |
| CMP | nucleic | `pubchem` | CID 6131 | branching sugar, phosphate and base |
| heme b | cofactors | `pubchem` | PDB component `HEM`, or CID 26945 | not the hemoglobin bake — see below |
| chlorophyll a | cofactors | `pubchem` | PDB component `CLA`, or CID 12085802 | the phytol tail is likely truncated; declare it if so |
| β-carotene | cofactors | `pubchem` | CID 5280489 | long rigid polyene |
| carbon monoxide | small | `hand` | 1.128 Å, one bond | §1.2 case 1, trivially |
| urea | small | `hand` | planar, known angles | the comments are the teaching material |
| methanol | small | `hand` | microwave geometry | the same source as its `mol-small.js` neighbours |
| Zn²⁺ | solvation | `hand` | ionic radius and charge | a dissociation record with no coordinates, like `nacl` |
| Fe²⁺ / Fe³⁺ | solvation | `hand` | ditto | ditto |

**Ask PubChem by CID, never by name** (§1.2 case 2). A name pins neither stereocentre nor charge state, and half this list is chiral or charged.

### Seven of these are the second half of a pair

NAD⁺/NADH · ADP/ATP · elaidate/palmitoleate · hydroxyproline/proline · uracil/thymine · the two retinals · testosterone/estradiol.

Each must follow its partner's build line for line, the way galactose deliberately mirrors glucose in the file it currently sits in. If the two builds drift apart, a difference shows up on screen that is not the difference — and it renders perfectly.

### Heme is sourced from the chemical component, not from the protein

`hemoglobin/` already bakes heme, and `hemoglobin/tools/check-hb.js` asserts what it is: 43 heavy atoms — 34 C, 4 N, 4 O, 1 Fe — bonded from 2HHB's CONECT records, with the iron four-coordinate to its four pyrrole nitrogens.

That heme is IN SITU, and it is a different object from a spec. Everything interesting about it is relative to the pocket: `proxRes`, `prox` and the `o2` site are meaningless the moment it leaves. There are four copies per bake, in the protein's frame, heavy atoms only, in the deoxy state of one particular crystal.

A spec is the SUBSTANCE — one canonical heme b, centred, with its own `view`, its hydrogens present or declared in `optH`, comparable to any other spec. `mol-small.js` and the atticked `mol-solvation.js` were the standing precedent for one substance held twice because the two answered different questions.

Sourcing it from `hemoglobin/data/` would make the spec a derived artefact of a derived artefact, inheriting 2HHB's accidents, and would chain it to a protein it has to outlive: the reason to want a heme spec at all is chlorophyll, the same ring carrying Mg instead of Fe.

THE RISK, and it is the one thing here nothing catches. Unlike `mol-small.js` and `mol-solvation.js`, these two hemes are in different namespaces — one is a registry key, the other is baked data — so `register()` will never throw and a drift is silent. Worth a cheap assertion that the two agree on 34/4/4/1 and on a four-coordinate iron. Topology only: the conformers legitimately differ, and checking coordinates would fail correctly.

## Wanted by the labs (2026-11-26)

Cross-checked against `lab/LabsWishlist.md`. **CIDs are from memory; confirm each before building.**

**Already above, now also wanted by a lab:** chlorophyll a, β-carotene (leaf disk, pigments, Engelmann) · sucrose, fructose, NAD⁺, ADP (yeast fermentation) · uracil (Crick and Brenner) · triacylglycerol (fat food test) · cholesterol (build a membrane).

**New:**

| Molecule | Lab | File | Path | Source | Note |
| --- | --- | --- | --- | --- | --- |
| H₂O₂ | catalase | small | `hand` | | lives only in `lab/catalase/molecule.js` now |
| cyanide, fluoride | how respiration was cracked | small | `hand` | ions | poison-and-pile-up: Complex IV, enolase |
| malonate | how respiration was cracked | krebs | `pubchem` | CID 867 | succinate's lookalike; Krebs's own blocker |
| iodoacetate | how respiration was cracked | small | `pubchem` | CID 5240 | GAPDH blocker |
| I₃⁻ in amylose | food tests, dialysis, amylase | glycans | `built` | amylose helix + linear I₃⁻ | the colour is the complex, not iodine alone |
| peptidoglycan unit | antibiotic disks, Gram stain | glycans | `built` | NAG-NAM + pentapeptide | the wall PBP crosslinks and lysozyme cuts |
| penicillin G / ampicillin | antibiotic disks, transformation | **new file** | `pubchem` | CID 5904 / 6249 | contrast: one amino group apart |
| acetylcholine | Loewi | small | `pubchem` | CID 187 | |
| L-arabinose | E. coli transformation (pGLO) | sugars | `skel` | | the switch that turns GFP on |
| X-gal | lac operon | **new file** | `pubchem` | CID 65181 | colourless until cut |
| DPIP | DPIP photosynthesis (built) | **new file** | `pubchem` | TBC | blue oxidised, clear reduced |
| methylene blue, crystal violet | cheek cells, Gram stain | **new file** | `pubchem` | CID 6099 / 11057 | |
| anthocyanin (cyanidin) | red cabbage, leaf colour | **new file** | `pubchem` | CID 128861 | the shape change with pH is the lesson |
| SDS | strawberry DNA, SDS-PAGE | lipids | `built` | palmitate's method | |
| caffeine | Daphnia heart rate | **new file** | `pubchem` | CID 2519 | |

Dyes, drugs and indicators have no file. A `mol-dyes.js` (stains, indicators, X-gal) and a `mol-drugs.js` (antibiotics, caffeine, ouabain if it ever moves) would follow the partition's chemical-class rule loosely; decide when the first one is built.

## Where to start

**Uracil** is the cheapest and closes a real hole. **Hydroxyproline** is the one that finishes a story already half-told on the page. **Cholesterol** is the one that opens a lesson.
