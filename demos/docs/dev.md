<!-- KIND: recipe — load when running the site locally, adding a checker, or working on the commit hook. Nothing here is needed to edit a page. Deploying is docs/deploy.md. -->

# Running and checking locally

```bash
node tools/dev-server.js        # http://localhost:8817/ — zero dependencies
```

Live reload, and `no-store` so you never debug a fix that's already correct on disk. **It serves the repo root, not `demos/`**, because the root is what deploys. `/` is the lesson index; a lesson is `/demos/water-lab.html`. `demos/index.html` only redirects up.

**The dev server applies `vercel.json`'s rewrites but not its redirects**, so a short URL works locally and so does the file path behind it. A query string survives the redirect between them in production, which is what keeps the tutor's `?k=` links working whichever form gets shared.

Save a file and the browser reloads; a **CSS-only** change swaps the stylesheet in place, so the scene keeps its camera, selection and toggles.

The reload client is injected into responses, never written to disk. **The site is on Vercel, built by the GitHub integration**, so what deploys is what is committed, and `.vercelignore` decides what is withheld. To see exactly what deploys:

```bash
python3 -m http.server 8818     # from the repo root; no injection, no reload
```

**The pages are dependency-free; the tutor is not.** `water-lab`'s ask box needs SDKs and a key that are not in the working tree; setup is in the root `docs/api.md`. **The tutor is live on `kodolab.org`, behind an access link.** No `?k=` means no Ask button, which is also what every checkout without a key sees, so its absence locally is normal and not a fault to chase.

## Checkers

A checker is `node <path>`, offline and dependency-free.

`check-molecules.js` prints every spec's bond angles, audits each declared `stereo` / `topology` / `chirality` claim, and **fails if any bonded pair's spheres merge** — a merged pair buries the stick, which is how a double bond can be correctly tagged and render as nothing. Run it after any geometry change.

**Checkers run by hand when a piece of work is done**, not on every commit, which is mostly interim work. There is no commit hook and no CI.

```bash
node tools/check.js membrane/chemiosmosis.js   # the checkers that read that file
node tools/check.js molecules          # everything that loads the specs
node tools/check.js deploy             # pages, seo, the tutor: before a deploy
node tools/check.js                    # all but the slow two
```

**Most checkers guard one module**, so the usual run names the file you changed. A file matches a checker whose source names its basename; anything under `lib/` also runs `molecules`, since the specs reach checkers through `lib/lib-node.js` without being named. `--which <file>` prints the match without running it, and `--list` names every checker. A new checker gets a line in `CHECKERS`.

**Two checkers are slow and almost never need running**, so a bare run skips them: `diffusion/check-diffusion.js` (~65 s) and `folding/tools/check-folding.js` (~45 s). `kit/ribbon.js` does not run the folding one, which reads only its `parseBackbone` and `dssp`. After changing either, run `folding/tools/check-folding.js` by name: it is the only check of DSSP against an experiment (1VII's HELIX records). `tools/check.js`'s `IGNORE` holds exclusions like this one, and `ALSO` the files a checker judges without naming them (a protein's data, the SDF inputs, the DNA pages). A new baked input or a page a checker asserts against gets a line there.

`check-hb.js` runs `--quick`; pass `--full` after changing a bake input (`bake-unfold.js`, `bake-hb.js`, `folding/folding.js`, `kit/ribbon.js`), about 60 s. Re-run a bake's checker after any bake: nothing about a stale one is visible from the page that plays it.

Not in `check.js`: `tools/check-props.js` (every catalog prop against the names verbs read, `docs/AddingAProp.md`; needs the dev server and the CDN, so run it after touching `lab/props/`), `tools/check-handedness.js` below, `tools/check-docs.js` (after editing §-references or SCIENCE.md headings), and `chain/`'s and `chair/`'s, while those pages are test-status.

**`tools/check-handedness.js` is separate on purpose** — it needs the network and RDKit, and it is the only global-mirror check (why: `MolecularGeometry.md` §1.3). Run it after touching a ring builder or adding a stereocentre:

```bash
npm i && node tools/check-handedness.js
```

`tools/seo.js` writes `robots.txt`, `sitemap.xml` and each public page's description and share-card block from its own table; `--check` is the hook's run. A new rewrite fails it until the route is listed as indexed or hidden.

`tools/check-docs.js` audits what the docs *claim*. Framing, spacing, rotation and captions the human tests in the browser.

## Screenshots

```bash
node tools/shot.js pigments --step hang            # a lab step; --steps for every one
node tools/shot.js water-lab.html --dpr 0.5        # any page under demos/, at half size
node tools/shot-panels.js gel egg                  # every panel state of those labs → lab/screenshots/; none = all published
node tools/bake-prop-thumbs.js beaker tube         # bench prop thumbnails → media/props/<key>.webp; no keys = all
```

Headless Chromium at 1440x900 on the Metal GPU, so rAF, glides and shader compiles all run, and the shot waits for them to settle. `--eval "<js>"` drives the page first (click a target, scrub a slider); `--size`, `--dark`, `--out` are in its header. It prints the paths it wrote. **An agent runs it with the Bash sandbox off**, since the pages load three.js from a CDN. Chromium, not Safari: a Safari-only bug still needs the human. `tools/fit-views.js <lab>` is the same harness walking every step and reporting the camera's target-fit moves. `tools/shot-panels.js` walks the bench labs for review, playing the student's answers; what it shoots is `lab/LABS.md` "Panel screenshots", and its `ANSWERS` table needs an entry for each new step the student answers.

`tools/snapshot.js compare changed` is the same harness recording every object's pose, liquid levels and captions across a bench lab's procedure, for the labs that ran code you changed since HEAD (`tools/lab-runs.js`: each recording keeps the functions its lab ran), against a baseline worktree it makes at `--ref`. Recordings are kept and stand in for the baseline while the code their lab ran is the same, so a commit already compared is not recorded again. It also diffs the generated fixtures' checker output when the checker's inputs changed. Exit 1 on any change. `compare all` before a merge; `--base <port>` compares against a dev server you run; `replay` jumps every lab to its end and fails on page errors. Usage in its header.

## How much to check a bench lab change

For `lab/`: its library, rules, props and labs. **Before running a check, say what it could catch in this change. If you can't, skip it.**

**Always: play the thing you changed in the browser.** No checker stands in for this, and it comes first.

* Look **during** the action as well as after it. Leaf disks stayed behind while their beaker was carried off, and every check and end-of-lab shot passed.
* `shot.js --step` shows a step before it plays. For a moment inside one, pass `--eval "LAB.B.tick(t, t)"` (a spec lab; `LAB.B.recs` has each act's `t0` and `t1`). `pose(t)` alone draws no particles.
* Close up on what should have changed: a wrong colour is invisible in a full-bench shot.
* For a bug, reproduce it first, then run the same steps after the fix.

**Then only the row that fits:**

| What changed | Run |
| --- | --- |
| Words, docs, colours | nothing more |
| One lab's own files | nothing more |
| A prop | `check-props.js`, and its thumbnail if its look changed |
| A rule or substance | `check-chemistry.mjs` (3 s), its expected result written in `experiments.js` or `pairs.js` first; then `check-lab.mjs` (30 s) |
| The reactor (`reactor()` in `rules.js`, `substances.js`, `acids.js`, `enzymes.js`, `eggs.js`) | the row above, and `fuzz-substances.mjs --trials 200 --quiet` once at the end |
| The validator (`gen/schema.js`, `gen/replay.js`, `acts/*.check.js`) | `check-lab.mjs`; `check-lab-spec.js <name>` on two or three `gen/` labs |
| What a generated lab may use (catalog, verbs, rules, substances) | `lab-reference.js`, to regenerate `LabSpec.md` and `library.json` |
| A small fix in shared bench code (`verbs.js`, `spec.js`, `layout.js`, `acts/`, `core/`) | `snapshot.js compare <lab>` on one or two labs that use it |
| A refactor, or a wide change to shared bench code | `snapshot.js compare changed`, once, when the edits are finished |
| A merge | `snapshot.js compare all` |

`eval-labs.js --run <run> --rescore` only when scores are about to be compared across a rule or validator change.

**What `snapshot.js compare` can say**: that a lab looks different from the last commit. It can't say a lab is right, and it can't see a bug that was already there. So it suits changes meant to alter nothing, and says little about a new feature.

* Run it with no other heavy job: under load its pages time out and the run is lost.
* A difference is one of three things: meant (say so), a bug (fix it, rerun only the labs that differed), or a shifted random layout. Building a geometry or material as a module loads causes the last, since three.js draws its id from `Math.random`: build it on first use.

**Cost**: run quick checks together in one command, and anything over two minutes in the background, and wait for it before calling the work done. Don't repeat a check that passed unless something it reads has changed.

**Report** what was looked at and what wasn't. A count of passed checks says nothing about what they don't cover.

## Driving a page from a probe tab

Prefer `tools/shot.js` for anything animated: the probe tab below is hidden, so it runs no frames.


* **The browser probe tab is hidden**, so `requestAnimationFrame`, `ResizeObserver` and `IntersectionObserver` delivery never fire. Drive `box.pump(dt)` and the page's own `step()` directly. `pump()` exists for this.
* **`setTimeout` is throttled there too**, so a debounce does not fire on the schedule you typed against. A dropdown that looks empty a second after typing is usually this and not a bug.
* **Screenshots with 4 live contexts come back blank** — the compositor does not pick up four WebGL layers. Verify with `readPixels` or `snapshot()` instead, and ask the human to look in Safari.
* **`querySelectorAll` finds a control that `opacity: 0` has hidden.** Anything gated by `.near`, `.hub` or a class is verified with computed style, or it is not verified. And a synthetic `click` skips the pointer sequence half these bugs live in, so it passes on a completely dead button. Test controls with a real click.
