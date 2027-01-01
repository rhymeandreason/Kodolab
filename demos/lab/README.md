# Lab

Shared pieces for 3D bench-lab simulations: stage, materials, props, clickable objects, and a lesson with Hands-on and Watch modes and a timeline you can step back and forth on. **Building a lab is `docs/AddingALab.md`**; this file is what the library does. **`LABS.md` is the reference: which labs exist, their testing shortcuts, and the wishlists for labs and props.**

Built here; the `Experiments/Lab` repo it came from is archived with the original prototypes the props were taken from.

| Bench | What it checks |
| --- | --- |
| `gallery.html` | every prop on one bench: the catalog, and the check that a change broke nothing |
| `props.html` | one prop on a turntable with its size, anchors and state sliders (`props.html#syringe`), and the catalog to browse: search, group chips, `G` for every prop as a tile. Shows `media/props/<key>.webp`, which `node tools/bake-prop-thumbs.js [keys]` bakes: the prop alone on transparency, square, for UI. The inspector downloads one as PNG |
| `themes.html` | the colour themes side by side, with the UI in each |

## The lesson UI

`createLesson` builds all of it; a lab supplies steps, phases and text.

* **Words live in text files.** `lab/strings.js` is the UI's, `<lab>/text.js` the lab's (`data-text` on the `page.js` tag). `page.js` loads them as classic scripts before any module, plus `strings.<lang>.js` / `text.<lang>.js` for `?lang=`, merged key by key over the English; modules read `T`, `UI` and `fmt` from `lab.js`. A page's own markup names its words with `data-t="key.path"` (Ecoli's plasmid labels, Photosynthesis's data panel).

* **Two modes**, toggled in the top bar. **Hands-on** (default): the student clicks objects and the timeline is hidden. **Watch**: a **Play** button runs the experiment, clicking each step's targets itself. Pause freezes mid-animation (`setPaused` in `core/tween.js`); Space toggles play. Object clicks are ignored and markers hidden. Off the Lab view, a lab's zoom `onChange` calls `lesson.holdWatch(true)`: Watch is forced and Hands-on greyed out until the reader returns, when their mode comes back.
* **Watch is video-like**: the card and procedure list hide, and the step's caption shows large above the timeline. `introCaption` shows before Play, `completeCaption` at the end, a step's `clock` above the caption. Toasts are muted. Zoomed into a level, the level's own caption (`zoom.caption()`, from its world's `cue(t)`) replaces the step's, and Play holds until each has been up long enough to read.
* **Procedure list** (from OnionRoot): numbered *phases*, not steps. The current phase shows one pip per step; clicking a phase jumps to it.
* **Instruction card**, bottom centre (from OnionRoot): a chip numbered like the list ("Step 3b of 6"), `title`, `detail`, then `why` once the object is clicked. When the lab ends it shows `completeHint` and `completeWhy`, gets `.complete`, rises in (`.arrive`) and folds to its title from a caret or a click on the title.
* **Target markers**, `markerStyle: 'circle' | 'dot'` (or `ix.setMarkerStyle()`): a dark pill with a pulsing band on the bench that hugs the object's base (a circle, or a rounded rectangle for a boxy base; for a target resting on nothing, held or hanging, a halo round its silhouette instead, derived, or `ring: 'vertical' | 'flat'`), or a white pill on a stem. Both label the object with its `short` name, never an instruction.
* **Hover lift**: a clickable object rises 0.8 cm under the pointer (`hoverLift`, 0 turns it off). It's an offset dropped before a click runs, so step animations are unaffected. Liquids from `core/liquid.js` follow it. A prop resting on a clickable one lifts with it as its scene-graph child (`spec.js` parents what is placed on or in another), or, in a lab that does not parent, joins its group with `ix.addGroup` while it rests there; otherwise it gets left behind on hover and blocks the host's clicks: `interact.js`'s header.
* **Hover glow**: `ix.register` gives each mesh its own copy of its material. Liquids from `core/liquid.js` set their clip planes on whichever material is drawing; a hand-built liquid that keeps its own plane or material needs `userData.noHL = true`.

### Watch camera

`follow.js` takes every `stage.focus()` in Watch mode (`stage.setFocusFilter`). Hands-on plays each authored view, then slides the camera once if a target to click, label included, sits outside the free area (`stage.insets()`), so a view need not be framed for every screen. Too much motion in a lab: `createFollowCam(..., { fitTargets: false })`; `?fit=0` turns it off in any lab, to compare. `node tools/fit-views.js <lab>` walks every step at 1440x900 and prints each move with the view it settled on, to copy into the lab's `VIEWS`. Its Watch rules avoid nausea:

* **One default zoom per lab** (`rig`). Normal moves only pan left and right, keeping the rig's height, distance and angle.
* **Only named close-ups zoom in** (`special`). The next normal view zooms back out, unless it's in `keepClose` (a step between two close-ups, like Strawberry's 'spool').
* **Move only when needed.** A view whose subject is already well inside the free width is dropped, and so is a pan shorter than 15% of it. Only horizontal position counts.
* **At most 4 moves in any 30 s, and 3 s between pans.** A view over budget waits. Zooming into or out of a close-up, and an action that has left the screen, are exempt.
* **No continuous tracking.** If the action pokes more than 8% of the free width past an edge, the camera makes one slow pan to bring it in.
* `follow.stats.history` lists every move with its reason (`window.LAB.follow` in each lab).

### Zoom levels

`zoom.js` draws the levels you're not looking at into circles (render-to-texture) and runs the lens transition when you click one; keys 1, 2, 3 switch too. It takes over the frame's render with `stage.setRender()` and gives each level its own camera and orbit controls on the same `stage.insets()`. Pass the zoom to `createLesson({ zoom, levelWhy })` and `createInteraction(stage, { zoom })`: the card and Watch follow the level, and picking, hover and markers turn off outside the Lab view (`AddingALab.md` §6).

**The zoom ladder.** Each level has its own unit, so props at one level fit together:

| Level | Unit | What you see |
| --- | --- | --- |
| Bench | 1 unit = 1 cm | glassware, hands, equipment |
| Microscope field | 1 unit = 1 µm, seen through an eyepiece | a field of many stained cells, 40× to 1000× |
| Cell | 1 unit = 1 µm, free 3D camera | one cell and its organelles, cut away |
| Molecule | 1 unit = 1 nm | molecules moving, binding, reacting |

Three ways between levels: a scale switcher (the whole view jumps), an inset (the smaller level live in a picture-in-picture while the bench runs), an eyepiece (click the microscope). Every level reads the lesson's timeline, so scrubbing moves the bench and the molecules together.

A level can be a **scene** instead of a hand-built world: `levelFromScene(X, { params, view, stepIds, text, env })` in `scene-level.js`, whose header is the scene contract. The same module then mounts in a card with `CardStage.mountScene`. Fly's molecule level is the first (`fly/levels.js` binds it; `fly/granule-card.html` is the card).

### Colour themes

A lab picks its accent with `data-lab-theme` on its root: green (default), teal, sky, blue, indigo, violet, rose, orange. Each sets five tokens in `lab.css`, and every Lab component uses only these:

| Token | Used for |
| --- | --- |
| `--accent` | fills: buttons, current step, markers, the 3D rings |
| `--accent-2` | lighter partner: gradients, pulse dots, the 3D hover glow |
| `--accent-soft` | tinted backgrounds: current list row, chips |
| `--accent-ink` | accent-coloured *text* on light backgrounds |
| `--accent-glow` | accent on dark backgrounds: icons in dark pills, the clock |

Colours that carry meaning in the experiment (cup A's line on the chart, a stain) are content, not theme, and stay fixed. In JS, `themeColor('--accent')` reads a token and `setTheme(name)` switches. The neutrals and type follow `css/lesson-shell.css`, so a lab reads as kodolab.

## Props

One file per category in `props/`, every prop listed in `props/catalog.js`, a transparent thumbnail of each in `media/props/`. How to write one (units, origin, anchors, liquids, materials, flicker) and the bar it is held to: `docs/AddingAProp.md`.

## What's in Lab, and where it came from

| File | What | From |
| --- | --- | --- |
| `core/stage.js` | renderer, studio and glass reflection maps, lights, `focus(view)`, frame loop, `setRender()` | Photosynthesis, plus Ecoli's glass reflection map |
| `materials.js` | `glassMaterial` and the shared material set | Ecoli (glass), Photosynthesis (the rest) |
| `interact.js` | picking, hover highlight, target markers, hover label with a status line | Photosynthesis, BloodType, OnionRoot |
| `halo.js` | a screen-space band round an object's silhouette, for a held target (ring `'vertical'`) | Strawberry |
| `lesson.js` | steps, both modes and autoplay, procedure list, instruction card, timeline | Strawberry (timeline, play), OnionRoot (list, card) |
| `follow.js` | Watch mode's camera; Hands-on's one correction for an off-screen target | new |
| `zoom.js` | zoom levels: live circles, lens transition, a camera and labels per level | Strawberry |
| `intro.js` | the intro card, and `createPropArt` (a prop turning on its own renderer) | Ecoli |
| `microscope.js` | the microscope view: eyepiece, objectives, focus, light, panning, scale bar, and a side panel either side for the lab. The lab draws its specimen into `view.scene` in µm (Onion's squash, Calf's blood slides) | OnionRoot |
| `verbs.js` | actions as pose functions of progress: `pour`, `pipette`, `drops`, `move`, `spin`, `discard`, `lid`, `stir`, `dip`, `lapse`, `play` (a prop's clip), `chain`, `makeVerb`; `v.pose(u)`, `v.run()`, `v.along(x, marks)` | every bench lab |
| `spec.js` | a lab as data on one clock: props with contents, verbs and clips on clock windows, prop state replayed from them, reaction rules, steps, levels; `runLab(spec, { local })` mounts the page. Its header is the vocabulary | Strawberry (`lab-spec.js`) |
| `acts/` | what each verb does on `spec.js`'s bench beyond its motion: its flags, its checks, the liquid and state it sets. One file a family; `acts/index.js` is the table and its header the contract | `spec.js` |
| `acts/*.check.js` | each verb's half with no THREE: what the model is told of it, what a generated act is checked for, what it moves, and the limits the bench shares. `acts/checks.js` is the table and its header the contract; the numbers are in `limits.js` | `gen/schema.js`, `gen/replay.js`, `acts/` |
| `gen/` | generated labs: plain JSON a model writes from `docs/LabSpec.md` (`tools/gen-lab.js`), run by `gen/run.html?lab=<name>` through `gen/boot.js`, which also runs a lab the builder stores as one page (`api/_lab-builder.js`); `schema.js` converts and checks it, `library.json` is what it checks against. `tools/lab-reference.js` regenerates both docs from the library; `gen/strawberry/` is simple-spec.js as JSON | new |
| `days.js` | the days clock with no THREE: real dates (UTC), month grids, which clock shows a lapse (`clockFor`, `TEAR_OFF_MAX_DAYS`), and a calendar's page as a pose of days elapsed. `props/calendar.js` draws it | new |
| `ledger.js` | the bench's bookkeeping with no THREE: one real clock from the lapses (overlaps stand for the longest), the balance's put-back of a read sample. `spec.js` runs it, and so does `gen/replay.js` | new |
| `gen/replay.js` | a generated lab's bench replayed in node (ledger, rules, put-backs) for the validator: waits of 0 s, rules nothing shows, bores past a tissue's sites, cuts that cannot shorten, records of what was not read, numbers typed in the text. `tools/check-lab-spec.js` runs it | new |
| `props/behaviours.js` | v2 props: `prop(api, [container, pourable, openable, squeezable, sealable, inflates, filters, becomes, forms])`, each bringing state, a reaction, clips, anchors, capabilities and a description | Strawberry |
| `substances.js`, `rules.js` | what can be in a container (phase, colour, density, blend group, filterable; solutions by molarity, `'sucrose-0.4M'`, and their water potential; plant tissues' water relations) and how contents look; reaction rules as a table run by `reactor()` (dissolve, shell, fizz, mash, lysis, precipitate, lather, catalase, scald, swell, osmosis, dpip, amylase, ferment, indicator, food tests). A generated spec's own substances (`declare`) and rules (`declaredRules`, run after the table) join them, marked student-defined. `acids.js`: a mix's pH from the acids, bases and buffers in it (charge balance over their pKas), read by enzymes, indicators, `fizz`, the pH meter and strips. `enzymes.js`: an enzyme as substance data (`enzyme: { kind }`), its rate by temperature and pH, and denaturation read from each container's temperature history, which the catalase, amylase and ferment rules run on. `check-lab.mjs` asserts them all | Strawberry |
| `eggs.js` | an egg over time, through every container it sits in: its shell in acid, then water in or out through its membranes; the shell and swell rules read it | eggs in generated labs |
| `rule-fx.js` | what a rule shows beyond contents (bubbles, gas, glow, warming, precipitate), posed from its progress; `spec.js` draws it with the verbs' effects | new |
| `props/particles.js` | suspended solids as pieces that travel with each pour (strawberry pulp) | Strawberry |
| `page.js` | the page around a lab: head (import map, fonts, icons, lab.css) and chrome (topbar, procedure panel, info modal, intro frame), so a lab page holds only its content | new |
| `chrome.js` | `chromeInsets` (the camera's free area) and `bindChrome` (view and restart buttons, `window.LAB`) | new |
| `core/liquid.js` | the liquid in every container | new, merging three versions |
| `core/labels.js` | label drawers: tape, band, card | Photosynthesis, plus the jar and bottle labels |
| `core/random.js` | `rand()`/`gauss()` for the lesson, plus `seeded(seed)`, a fixed stream for props whose look is set by a seed | Photosynthesis, Strawberry |
| `props/catalog.js` | every prop with its example call and sliders, read by both benches | |
| `props/*` | bench glassware, syringe, pipette, lamp, timer, punch, jars | Photosynthesis |
| `props/*` | strawberry, zip-top bag, test tubes, funnel and filter, reagent bottle, ice bath, skewer, DNA precipitate | Strawberry |
| `props/*` | microcentrifuge tube, agar plate (colonies, lawn, UV glow), loop, block rack, water bath, UV lamp, bench card | Ecoli |
| `props/surfaces.js`, `props/serology.js`, `makeNozzleBottle` | waste bin, typing tray and its agglutination shader, stir sticks and their cup, nozzle dropper bottle | BloodType |
| `props/*` | onion, scalpel, pencil, slide, coverslip, filter paper, compound microscope | OnionRoot |

## Upgrading three.js

Every lab and bench runs r186.1, pinned by `THREE_VERSION` in `page.js`. The rest of the site loads the same version as a global script, `lib/three.r186.min.js`, which `tools/vendor-three.js` rebuilds from that pin. `?three=128` on any page loads r128 instead, to compare, and still works for a lab built on `core/` alone (a classic kit/ scene loaded through `kit.js` is written for r186): `core/three-compat.js` holds every difference the labs hit (colour space, the ×π on lights, punctual decay, the glass shader's chunk name, render targets that are no longer tone mapped, and r163+ ignoring a material's `envMapIntensity` under `scene.environment`). It keeps colour management off, so a hex means the same on both. Once r128 is no longer worth comparing against, inline it and delete the file.

`core/sketch.js` is the sketch outline: ink silhouettes and creases from a normal + depth pass, liquid edges stronger. Every stage has it (`stage.sketch`), on the bench only, never inside a zoom level. Off in the labs while it is tuned: `?sketch=1` turns it on, and `?sketch=0` off on the benches, which default it on (`createStage({ sketch: true })`). Tune it in `props.html` (Glass and outline). A marker or effect that should not be inked sets `userData.noSketch`.
