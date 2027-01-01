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

For `lab/`: its library, rules, props and labs.

**While building**, only these:

1. The changed lab in the browser first (`shot.js`, or a fixture that uses the new rule), read against the numbers it should show. Node misses load crashes and wrong values on the real bench.
2. `node lab/check-lab.mjs`, about 30 s, when a rule, substance or behaviour changed.
   And `node tools/check-chemistry.mjs`, about 3 s, when a rule or substance did: known experiments against their textbook results (`lab/experiments.js`), and every pair of substances against what should react (`lab/pairs.js`). Write a new rule's expected results there before running it. It lists the known gaps.

**Once, when the edits are finished**:

3. `snapshot.js compare changed`, with no other heavy job running: under load its pages time out and the run is lost. An edit after it makes it out of date, so if it finds a difference, fix that and rerun only the labs that differed. It names the labs it left out and what the others ran; `compare all` is for a merge.
4. `node tools/fuzz-substances.mjs --trials 200 --quiet`, one round, only if the reactor (`rules.js` `reactor`, `substances.js`, `acids.js`, `enzymes.js`, `eggs.js`) changed.
5. `node tools/eval-labs.js --run <run> --rescore`, only if a rule or the validator changed.

A copy or doc change needs none of these.

## Driving a page from a probe tab

Prefer `tools/shot.js` for anything animated: the probe tab below is hidden, so it runs no frames.


* **The browser probe tab is hidden**, so `requestAnimationFrame`, `ResizeObserver` and `IntersectionObserver` delivery never fire. Drive `box.pump(dt)` and the page's own `step()` directly. `pump()` exists for this.
* **`setTimeout` is throttled there too**, so a debounce does not fire on the schedule you typed against. A dropdown that looks empty a second after typing is usually this and not a bug.
* **Screenshots with 4 live contexts come back blank** — the compositor does not pick up four WebGL layers. Verify with `readPixels` or `snapshot()` instead, and ask the human to look in Safari.
* **`querySelectorAll` finds a control that `opacity: 0` has hidden.** Anything gated by `.near`, `.hub` or a class is verified with computed style, or it is not verified. And a synthetic `click` skips the pointer sequence half these bugs live in, so it passes on a completely dead button. Test controls with a real click.
