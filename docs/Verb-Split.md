<!-- KIND: recipe, scoped. The brief for moving each verb's code out of bench() in demos/lab/spec.js. Load whole when doing a step of it. Part 1 moves the verbs (steps 0 to 8); Part 2 is what that leaves (9 to 12). Retired after step 12. -->

# Splitting the verbs out of `bench()`

**Status: Part 1 is done (steps 0 to 8), and step 9 of Part 2.** Every verb has an entry in `lab/acts/index.js`. All 24 have their bench code in `lab/acts/`. Line numbers are `demos/lab/spec.js` at `99470a17`, before step 1; find by content.

`bench()` was 1,654 lines before the split, and is 1,103 after it. About 550 of them belong to one verb or a pair. They sat in up to seven places per verb, so adding a verb meant editing the function everything else runs through. Now a verb's bench code is one entry in one file. `bench()` still names a verb in four places: clicks (`times`), a pH strip's wetting, and the reads and records that Watch and the table collect.

**Nothing on screen may change.** Any fix found on the way is its own commit.

## The shape

`verbs.js` stays as it is: motion only, shared with the 12 hand-built labs that never load `spec.js`. The new files say how the runner uses a verb. One file per family, as `props/` does it:

| File in `lab/acts/` | Verbs | Lines moving, about |
| --- | --- | --- |
| `pouring.js` | pour, transfer | 57 |
| `pipetting.js` | pipette, drops | 92 |
| `carrying.js` | move, attach, release, discard | 72 |
| `vessels.js` | fit, lid, mix | 111 |
| `tools.js` | stir, dip, spin, bore, cut, label | 77 |
| `measuring.js` | align, scoop, read, record | 116 |
| `devices.js` | play, run, lapse | 32 |
| `index.js` | the table `spec.js` reads. `VOCAB` stays in `spec.js`, built from it: most of it is how options are read | new |

`weigh` gets no entry. `ledger.js` already rewrites it as other acts, and `gen/replay.js` shares that code.

### One entry

```js
export const label = {
  build: (marker, on, o) => V.label(marker, o),   // V: verbs.js
  roles: ['obj', 'on'],
  carried: true,            // in the hand while it moves
  atStart: true,            // set up on the bench as the acts before it leave it
  setup(A, B) {             // A: this act { rest, pos, opts, t0, prior }   B: the bench
    // check, fill A.opts
    return (rec) => { /* once it has its clock: flows, events, moves */ };
  },
};
```

**Flags replaced the lists at the top of `spec.js`** (then lines 305 to 334). `acts/index.js`'s header says what each one means:

| Flag | Replaces | Verbs |
| --- | --- | --- |
| `roles` | `ROLES` | those that take more than `obj` |
| `propRoles` | `PROP_ROLES` | align, scoop |
| `carried` | `CARRIED` | move, bore, cut, align, scoop, pipette, mix, fit, label |
| `atStart` | `ON_TWO`, `HAND` | release, bore, cut, scoop, pipette, drops, mix, fit, label |
| `chains: 'origin'` or `'to'` | `CHAINS` | bore, cut, scoop, stir, pour |
| `loose` | `LOOSE` | transfer, lapse, record |
| `raw` | tests for one verb as roles are read | attach, run (`to`), lapse (`obj`) |
| `late` | a test in the act's record | attach, release |
| `paced: false` | the test in `paceOf` | lapse, read |

**Hooks, in the order the runner calls them.** All are optional; `cut` needs none.

| Hook | When | Used by |
| --- | --- | --- |
| `brings(act)` | before any prop is built, to size a test tube by what goes in | pour, transfer, pipette, drops |
| `neck`, `suits` | then too: the tube's neck its part needs, the part's size a neck needs | fit (a stopper) |
| `room(act, p)` | laying out a generated bench: cm to keep clear | fit (a balloon) |
| `begins` (data) | once every prop is built: state its `obj` starts the lab with | mix |
| `start(A, B)` | before roles are read: to choose its own start, or fill in what the act leaves out | transfer, bore |
| `aim(A, B)` | **before** the prop's earlier acts are posed to their ends | pour, transfer, attach, stir, dip, discard, spin, play |
| `setup(A, B)` | **after** them, and with `atStart` the whole bench posed there | move, bore, release, align, scoop, read, record, pipette, drops, mix, fit, label |
| the function `setup` returns | once the act has its clock | those that move liquid, set state or change what a prop rests on |
| `finish(B)` | once every act exists | align |
| `state(B, p, t, st)` | each state replay | fit (a balloon's gas), spin (what it winds up) |
| `draw(B, t, S)` | each pose | fit (film over a mouth) |

`aim` and `setup` stay separate because today's code measures some props before that posing step and some after. Merging them could move things, so it is not part of this work.

### What `B` offers

Built so far: `root`, `mat`, `space`, `worldAt`, `contentsAt`, `setAt`, `bornWith`, `stateNow`, `shut`, `caught`, `flow`, `event`, `moved`, `own`, and since step 4 `objOf`, `allProps`, `benchProps`, `idOfProp`, `boxIn`, `recs`, `table`, `generated`, `pose`, `stateAt`, `during`, and since step 5 `props`, `idOf`, `point`, `walled`, `innerR`, `clockId`, `untilDone`, `lapse`, and since step 6 `byName`, `flows`, `volumes`, and since step 7 the landing ones: `landing`, `lands`, `leave`, `restsIn`, `hostOf`, `supportOf`, `poseBench`, `bornBox`, `home`. **Add a helper when a verb that moves needs it**, never ahead. `isBox`, `linHex` and `AFTER` know nothing of a bench, so they are plain imports from `acts/shared.js`. The full list, as planned:

The helpers more than one verb uses, passed as one object instead of reached by closure:

* **Props and points**: `props`, `objOf`, `idOf`, `point`, `space`, `boxIn`, `worldAt`, `holeAt`, `innerR`, `walled`, `root`, `mat`, `generated` (today's `spec.layout` test)
* **Contents and state**: `contentsAt`, `setAt`, `volumes`, `stateNow`, `shut`, `stateAt`
* **Writing to the replay**: `flow(f)`, `event(prop, e)`, `moved(prop, { into, on, rec })`. Verbs stop pushing to `flows2`, `events` and `movesOf` themselves
* **Landing**: `land(prop, ref, t0)`, `hostOf`, `supportOf`, `poseBench`
* **Acts so far**: `recs`, `byName`, `table`

A verb's own memory (tips taken, films, where a balloon came from) goes in `B.own(verb)`, a fresh object per bench. **Never at the top of the file**: `buildBench` can build a bench twice, and Restart builds another.

## Verb by verb

| Verb | What moves | Lines today | Watch for |
| --- | --- | --- | --- |
| **pour** | `mL: 'all'`, powder tipping, opens its cap, its stream | 775 to 796, 1517 to 1544 | `setAt(t0)` must run before the verb is built: the tilt reads the level |
| **transfer** | runs as its source fills, flows with another act, drips | 1392 to 1396, 1511, and pour's lines | picks its own start and end, from the fill |
| **move** | clears rims and what is in its path, then rides what it lands on | 1568 to 1594, 1602 to 1608 | built twice when it lands on something; keep that |
| **attach** | its anchor, a rack hole, what a clamp grips | 1414, 1428 to 1434, 1502 to 1505 | posed after the others (`late`) |
| **release** | what it rides next | 1597, 1609 | only `verbs-sampler-2` uses it |
| **discard** | how a prop fits the bin | 1468 to 1491 | only `verbs-sampler-2` and one eval lab use it |
| **fit** | stopper, film and balloon checks; film meshes; balloon gas; room to swell; stopper and tube sizing | 485 to 486, 543 to 544, 600 to 607, 1174 to 1202, 1274 to 1323, 1865, 1986 | the most scattered. Split inside its file by kind: stopper, film, balloon |
| **lid** | plays the prop's own open or close clip | 1492 to 1493, 1507 to 1510 | it becomes `play`, but its record still says `lid` |
| **mix** | needs a closed container, sets `mixed` | 672, 1263 to 1273 | the unmixing at 1749 is about flows and stays |
| **stir, dip** | below the surface, inside the walls, tip down | 1435 to 1467 | one shared helper, then each its own part |
| **spin** | turns about its middle; winds up DNA on a skewer | 1494 to 1501, 1762 to 1770 | winding also reads `attach` |
| **bore** | where the core lands, how long it is | 1398 to 1404, 1558 to 1562, 1598, 1620 | moves two props; a put-back reads the default it sets |
| **cut** | nothing, flags only | none | |
| **label** | text and ink | 468, 1324 to 1335 | |
| **align** | the ruler's end pose, pushed clear | 942 to 949, 2028 to 2065 | `finish` poses the whole bench, so it runs last |
| **scoop** | grams as a flow | 950 to 960, 975 to 980 | reads contents only, so running it after `poseBench` is safe |
| **read** | its value, and what Watch frames | 961 to 965, 1640, 2067 to 2105 | captions, the table and Watch call these through the bench: same names |
| **record** | needs a reading and a column | 966 to 972, 2107 | |
| **pipette** | range, tips, bin | 1141 to 1172 (shared with drops), 1173, 1204 to 1233 | |
| **drops** | count, draw, bulb | 1234 to 1262 | |
| **play** | `times` | 1512 to 1515 | |
| **run** | `to` is °C, not a place | 1422 | |
| **lapse** | sizes itself from the rules | 1391, 1412, 1646 to 1670 | its length is worked out late, on purpose. Keep it lazy |

**Stays in `bench()`**: building props, the contents and rules replay, heat and light, landing, chaining and pacing, state replay, expressions, the table. A pH strip taking the pH of what it is dipped in (1633 to 1636) also stays: that belongs to the strip, whichever verb wets it.

## Before moving anything: a safety net

Of the hand-built labs, only Strawberry runs `bench()`, and it uses 7 of the 24 verbs. So each step is checked on **five labs that between them run all 24**:

```bash
node tools/snapshot.js compare verbs
```

| Lab | Verbs it is there for |
| --- | --- |
| `strawberry` | pour, transfer, spin, attach, play |
| `gen/verbs-sampler` | label, pipette, drops, mix, fit (stopper) |
| `gen/verbs-sampler-2` | release, discard, lid, dip, run, film, and each fitting taken off. A test lab, written for this |
| `gen/potato-student-gemini` | move, stir, bore, cut, scoop, read, record, and `weigh`. A real generated lab, so chains, landing and put-backs run too |
| `gen/yeast-balloons` | align, fit (balloon) |

**Every generated fixture is recorded once, at the end**, before the last step lands. That is the only full run.

Snapshots only cover acts that work. `tools/bad-acts.js` covers the ones the bench must refuse, and compares the words of each error with another tree:

```bash
node tools/bad-acts.js --base 8871
```

Add a case there for any check a step moves that has none.

## Order

One commit per step. Each must pass with **zero differences** on `compare verbs`, with `lab-reference.js --check` clean, so the model's reference does not change.

| Step | What | Why here |
| --- | --- | --- |
| 0 | Done: the safety net | Nothing is safe without it |
| 1 | Done: `acts/index.js` with flags only; delete the lists | Shows the table carries everything, with no logic moved |
| 2 | Done: label, mix, pipette, drops | Already written as separate functions; they set the shape of `B` |
| 3 | Done: fit | The hardest test of the hooks. Reviewed below |
| 4 | Done: scoop, read, record, align | Already half separate, in `measure()` |
| 5 | Done: play, run, lid, lapse, spin, attach, release, discard, stir, dip, cut | Small and mostly independent |
| 6 | Done: pour, transfer | Share the amounts and effects code |
| 7 | Done: move, bore | Share landing, and most later acts depend on where they leave things |
| 8 | Done: every fixture recorded once against the tree before step 1, no differences. `AddingALab.md`, `lab/README.md` and the `spec.js` header updated | Part 1 done: stop here and it is still worth having |

Do not add verbs to `spec.js` from another session while a step is open.

### Review after step 3

**The contract holds.** `setup` and the function it returns carried all five verbs with no change to their shape, and `bench()` no longer mentions a stopper, film or balloon outside comments.

* **What it cost**: fit alone needed five more hooks. `state` and `draw` were planned. `neck`, `suits` and `room` run before the bench exists, so `setup` cannot do their work. No other verb is expected to need them
* **What to watch**: if step 5 or 7 wants another hook for one verb, leave that code in `bench()` instead. The hooks are worth having only while a new verb can ignore most of them
* **Then untested**: `aim`, `start` and `finish`. Steps 4 and 5 have since used `finish` and `aim`. `defaults` was dropped: `lid` did not need it, and `start` covers `bore`

# Part 2: what the split leaves

Three jobs, each worth doing on its own, all after step 8. In this order:

| Step | Job | Worth it because |
| --- | --- | --- |
| 9 | Done: captions join their verb | Small, and one less file per new verb |
| 10 | Each rule about a verb written once | The checker and the bench can disagree today |
| 11 | Landing and expressions leave `bench()` | `bench()` drops to about 940 lines |
| 12 | A lab loads only its own props | Generated labs download about 40% less. Do it with the bundler, before students use the Builder |

## A new verb touches too many files

Today: motion and description in `verbs.js`, bench code in `spec.js`, checks in `gen/schema.js`, replay in `gen/replay.js`. Part 1 moved the second, and step 9 the caption, from `captions.js` into the verb's entry.

**Target: three places.** Motion in `verbs.js`, bench code and caption in `acts/<family>.js`, and everything that must run without three.js in `acts/<family>.check.js`.

### Step 9: captions

Done. The `switch` in `captions.js` is now a `caption(rec, C)` hook on each verb's entry; `acts/index.js`'s header lists what `C` carries. Names, rule captions, merging a run of moves, and pacing stay in `captions.js`. The words both use are in `acts/words.js`.

**Snapshots do not check captions**: the fixtures bring their own, which hide the default ones. This step was checked by comparing the default captions as text before and after, with each lab's names and without.

**Left as they were**: `run` and `release` have no caption, so a step of only those shows its title. Step 10's assertion needs one for each. `mix` says a prop's short name on its first mention, unless it is shaken.

### Step 10: checks and replay

The two halves cannot merge. The bench measures real 3D props; the checker runs in node on `library.json`, before anything is built. But they repeat the same rules, worded separately:

| Rule | Bench | Checker |
| --- | --- | --- |
| A pipette's range | `HANDS.pipette` | `hands()` |
| Shake and invert need it closed | `HANDS.mix` | `hands()` |
| Has its own cap, already closed, nothing to take off | `HANDS.fit` | `hands()` |
| Which stopper or balloon goes on which neck | `HANDS.fit` | `hands()` |
| A label is 12 characters at most | `LABEL_MAX` | a typed `12` |
| The ways to mix | `verbs.js` | a copied list, held equal by `check-lab.mjs` |
| Read before record, align before read | `measure()` | `measuring()` |

Each `acts/<family>.check.js` has no three.js and holds, per verb:

* **`info`**: its entry from `VERB_INFO`, so what the model is told sits beside what is enforced
* **`rules`**: small functions on plain numbers, such as `inRange(size, uL)` or `seats(number, radius)`. The bench passes measured sizes, the checker passes `library.json`'s
* **`check(args, C)`**: its branch of `hands()`, `measuring()` or the inline checks
* **`moves(args, R)`**: what it takes and gives, for `gen/replay.js`

**The two keep their own messages.** The bench's are for us; the checker's are quoted back to the model for its retry, and rewording one can change what it writes. So this step must leave the checker's output on every fixture and eval lab identical.

`schema.js` imports nothing today. `api/_lab-builder.js` already follows imports, if they are relative and in single quotes. `tools/lab-reference.js` (line 372) does not, and needs the same loader first.

**Then make a missing piece fail.** `check-lab.mjs` should assert that every verb has a motion, an entry, `info`, a check, a caption, and a place in the five snapshot labs. The verb sheet has no rows for mix, fit, label, run or record: add them here.

**Leave alone**: `ledger.js` and the rules reactor. The bench and the checker already share those, and they are the pattern this step copies.

## `bench()` is still long

After Part 1 it is about 1,120 lines. The test for what else should leave: **can it be called with a few plain inputs?** Length alone is no reason.

| Piece | Lines today | Do it? |
| --- | --- | --- |
| **Landing**: where a carried thing comes to rest | 1001 to 1118 | **Step 11.** One question in, one pose out. After step 7 only move and bore ask it |
| **Expressions**: `state`, `bind`, `frame`, and `compile()` above | 398 to 459, 1896 to 1955 | **Step 11.** Only hand-written specs use it, so work on generated labs never has to open it |
| Heat and light wiring | 858 to 900 | When next edited. `thermal.js` already holds the model |
| Weighing | 1808 to 1832 | When next edited |
| The table | 2106 to 2131 | When next edited, beside `read` in `measuring.js` |
| Building props: labels, tube sizes, placing | 496 to 668 | When next edited |
| **The act loop, contents replay, state replay, `pose`** | the rest | **No.** They read each other on every frame, and splitting them would only hide that |

Files go in `lab/bench/`. Step 11 is checked with `compare verbs`; Strawberry is the lab that runs the expressions.

## Every prop loads

A generated lab downloads 97 files, 725 KB compressed. It needs about 57 files and 400 to 430 KB, measured over the 19 generated fixtures. The bundler cannot fix this alone, because `spec.js` finds props by name as the page runs.

Step 12:

1. **Generate `props/index.js` from the catalog**: key, name, group, call, resting pose, and `load: () => import('./glassware.js')`. The catalog already names each prop's file. Write the paths out in full, so the bundler can follow them. `check-lab.mjs` fails if the index is stale.
2. **`spec.js` reads the index instead of the catalog and `lab.js`.** That also drops the catalog's 44 KB of demo code. `lab.js` stays for the hand-built labs.
3. **`await loadProps(spec)` before `runLab`**, in `gen/boot.js` and Strawberry. It must count what the library adds by itself: weigh boat, pipette stand, timers and calendars. `buildBench` stays synchronous, so rebuild and Restart do not change.
4. **Move stopper sizes and pipette ranges into a file with no 3D in it**, or the verbs that check them pull those props in. Step 10 wants the same file.

A prop missing from the load must fail with its name, not draw nothing. Check it by running every fixture to its end and looking for page errors: `check-lab-spec.js <name> --run`.

**About 300 KB remains**: the library itself, comments included. That part is the bundler's to shrink.

When step 12 lands, the contract moves into `AddingALab.md` and this file is retired.
