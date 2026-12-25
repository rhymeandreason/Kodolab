/* A lab as data: props placed on the bench with what they hold, acts (verbs and props' own clips)
 * laid on one procedure clock t, and steps that move t from rest to rest. Prop state (contents,
 * open, squash, air, foam, formed ...) is recomputed on every pose by replaying the acts up to t,
 * and the props draw themselves from it (props/behaviours.js), so a scrub, Watch and a bake agree.
 * The spec is what a lab template or a generated app writes; this file is the only code that
 * reads it. strawberry/lab-spec.js is the worked example, with every timing hand-tuned;
 * strawberry/simple-spec.js is the same lab with no clock numbers at all, everything derived.
 *
 *   import { runLab } from '../spec.js';
 *   runLab(SPEC, { local: { cell: CellScene } });                     // the whole page
 *   const B = buildBench(SPEC, mat, root, local);                       // or just the bench
 *   B.pose(t); B.tick(t, time); B.props.bag; B.contents(t); B.real(t); B.manifest()
 *
 * SPEC
 *   views, controls, start           stage cameras ({ t: [x,y,z], p: [x,y,z] }), orbit limits, the
 *                                    view the page opens on
 *   watch: { rig, special, keepClose }  follow.js's Watch camera. No rig: the start view's angle at
 *                                    the median distance of the steps' derived views
 *   props: [{ id, prop, opts, at, ry, rot, scale, in, orient, pivot, seat, contents, of, layers, mL, ring }]
 *                                    built in order. prop: a catalog key ('bag'), a lab.js maker
 *                                    without 'make' ('bench'), or a key of `local` (a lab's own
 *                                    make(mat, ctx), ctx = { root, props, point, opts }). opts: the
 *                                    maker's options; an array of them merges, and '@a.b' reads T.a.b.
 *                                    at: a point (below); ry or rot: its rotation (y, or an XYZ
 *                                    euler); in: a prop id to parent it to; orient/pivot wrap it:
 *                                    an inner rotation, and 'center' to turn it about its middle
 *                                    (anchors.center). seat: 'id.anchor', resting on that anchor
 *                                    and turned as that prop is. contents: { substance: amount }
 *                                    a container starts with (lab/substances.js; mL, µg for a
 *                                    solute; none: what its maker filled it with, a jar's powder).
 *                                    of: a container whose rule product this prop shows (the DNA
 *                                    precipitate of the tube). A v1 prop (no behaviours):
 *                                    mL, what its liquid starts with; layers: { name: [color,
 *                                    opacity] } on a prop with addLayer, read as id.layers.name.
 *                                    ring: 'flat' | 'vertical', its highlight's plane (below)
 *                                    PARENTS: a prop placed on or in another (in, seat, or at one
 *                                    of its points) is that prop's scene-graph child, where it was
 *                                    put: it lifts on hover and moves with it, and the ring round
 *                                    the host wraps the stack. A move re-parents (below)
 *   steps: [{ id, beat, view, targets, captions, run, clicks, clock, why, acts }]   everything but id
 *                                    and acts is optional. view: a key of views; none frames the
 *                                    props the acts touch, from the start view's angle, at their
 *                                    step's start and end. targets: none is the first act's subject
 *                                    (obj, or a transfer's from) if it is a target
 *     acts: [{ name, verb, obj, ...timing, ...opts }]   a verb from verbs.js (VERBS) posed across a
 *                                    window of the clock. obj is the prop it acts on (pour: into,
 *                                    the target; move: to, a point; transfer: from and into, no
 *                                    obj; attach: to, 'id.anchor' it holds obj at; release: obj
 *                                    let go where it is when the act is built (the clock reaches
 *                                    it), onto: a prop id it then rides, else the bench; bore: obj a
 *                                    cork borer, into the specimen, core: the prop it cuts (hidden
 *                                    until then), to: where the core is pushed out, lying along its
 *                                    +x, resting on what `to` names; at, depth optional (the
 *                                    specimen's next site and its depth); cut: obj a blade, into the
 *                                    piece, length: cm from the piece's origin it is trimmed to; align: obj a
 *                                    ruler (scale), to: the prop it is laid against, what: which of its
 *                                    measures (default the first), the ruler's end pose worked out from that
 *                                    prop's pose and state at the act's end; scoop: obj a scoop, from: a
 *                                    container holding a powder, into: a container, g: grams, moved in the
 *                                    contents ledger as the bowl rolls over, in as many trips as one heaped
 *                                    load needs (capacity x the powder's bulk density), the last part full;
 *                                    weigh: from a powder jar, g grams, into a container, by obj (a
 *                                    scoop), boat and on (a balance), each the bench's own if not given
 *                                    and a weigh boat added if it has none: written out as boat onto the
 *                                    pan, tare, scoops into it, read, pour it in, boat home and tare again
 *                                    (ledger.js expand), its name and stages (WEIGH_STAGES) answering for
 *                                    those acts; read: obj an instrument with
 *                                    reads, or a ruler an align laid down, a beat Watch frames close, its
 *                                    value taken at the act's end (B.reading); record: obj the row, column:
 *                                    the table's, the last reading before it; play: clip, a
 *                                    clip of obj's, and that clip's options, n: 6; times: k makes the
 *                                    step k clicks, the clip's presses n times k; lapse: a
 *                                    time-lapse on obj, as long as the rules running in it still
 *                                    need, in real time, played over a few seconds, or secs: real
 *                                    seconds the protocol gives it, an amount, not a timing, or days:
 *                                    the same in days; a wait of days plays a little longer). `to`, `home`,
 *                                    `at`, `over`, `floor` are points, `axis` a vector, `ease` and
 *                                    `*Ease` names, the rest pass as they are. One prop through
 *                                    several acts picks up where the last left it, as in chain(),
 *                                    and a tool repeating its verb in a row (pour, scoop, stir,
 *                                    bore, cut) goes straight on and home once (CHAINS), across
 *                                    the steps of one phase too.
 *                                    The hand verbs (HANDS): pipette: obj a micropipette, from,
 *                                    into, uL (or mL), tips: a tip box, bin: a waste bin; drops: obj
 *                                    a dropper bottle or transfer pipette, into, n or mL, from (what
 *                                    a pipette draws from), substance; mix: obj a container, how
 *                                    (shake, invert, swirl, flick), n; fit: obj a stopper, a film
 *                                    (parafilm, tape) or a balloon, into, off; label: obj a marker, on, text.
 *                                    Each is checked against the bench as its start leaves it, and
 *                                    moves liquid in the contents ledger or sets state: a
 *                                    container's mixed (0..1; unset where no mix act works it),
 *                                    closed (0..1) and fitting, a prop's label and ink
 *                                    A move carries obj in the hand, off whatever it rested on, and
 *                                    sets it down as the child of the prop its `to` names when that
 *                                    prop holds things (a container, or a prop with a top, floor or
 *                                    mouth) and obj lands over it, no higher than its top; else on
 *                                    the bench (a balance's pan counts: what rests there is weighed).
 *                                    Scrubbing back before the move restores its parent
 *                                    Acts are built in the order listed. name: what u(), prog(),
 *                                    stageWin(), `after` and `with` call it
 *       timing                       an act starts where the one before it in its step ends (the
 *                                    step's start, for the first) and lasts its verb's or clip's
 *                                    own seconds; a transfer out of a vessel its step fills runs as
 *                                    it fills, from a quarter of the way into the fill to past its
 *                                    end, easing in and out. Overrides: len (its clock), start (offset from
 *                                    the step's start), after (an act's name to follow), delay
 *                                    (added to the start), with (an act's name, sharing its window
 *                                    and, for a transfer, its flow), span: [t0, t1] outright. A step
 *                                    starts where the one before it stops: its last run `to` or
 *                                    click, or, with neither, where its acts end
 *       amounts                      mL on pour and transfer: real mL (or 'all', what the source
 *                                    holds when the act starts: every substance, pieces too; a
 *                                    powder alone tips out past its angle of repose).
 *                                    into/from: a prop, or 'id.layer' on a v1 prop; none is off
 *                                    the bench. A flow carries the mix its source held as it
 *                                    started; a filter keeps back what it holds and passes on to
 *                                    waste whatever no transfer takes from it. pour opens an
 *                                    openable source as it lifts (open: false to leave it), and
 *                                    with no `at` aims over the target's mouth (anchors.mouth: a
 *                                    bag's held-open zip over its middle; else its top), high
 *                                    enough to clear the rim
 *       effects                      pour: stream: { color, width, fade } (on for a measured pour
 *                                    unless false; no color: the source's liquid; width from the
 *                                    flow rate), bubbles: { count, at }; transfer: drips: { count,
 *                                    rate, color, opacity, size } (on from a prop with a stem or tip;
 *                                    no color: what the source passes on). The verb times them, and
 *                                    a measured pour its own lead, trail and fade (verbs.js)
 *     run: [{ to, dur } | { focus, dur }]   override: clock to `to` over dur s; or, outside a
 *                                    replay, hold Watch's camera on a close-up. With no run or
 *                                    clicks a step plays its acts at their own seconds, and a step
 *                                    with a lapse holds Watch close on the lapse's container, one with
 *                                    reads on each display or measured stretch of ruler (B.readFrame)
 *     clicks: [[to, dur], ...]       override: a step clicked several times, one segment each;
 *                                    without, an act's `times`. T.steps[id].hintMore ({n}, {total})
 *                                    is its hint after the first
 *     captions | caption             key: T.steps[id].captions[key] for the whole step; { act: key }
 *                                    from that act's start, { act: { stage: key } } from that stage
 *                                    of its verb (a step's own acts first); [[t, key], ...]
 *                                    (override) the last whose t has passed. Order: the t list, act
 *                                    and stage keys, the step key, then, with none or a key with no
 *                                    text, the default captions.js writes from the acts and rules.
 *                                    runLab's captions: 'default' (or ?captions=default) ignores
 *                                    every authored caption
 *     clock: { over: [t0, t1], secs }   override: a time-lapse, that stretch standing for secs real
 *                                    seconds; without, a lapse act (several: the one under way). The
 *                                    card shows T.steps[id].clock with {m}, {ss}: real time since the
 *                                    rule's inputs met
 *     beat: index into T.why and each level's views (its phase's index); why: false for none
 *   state: { name: 'expr' }, bind: [[path, expr | [expr...]]], frame: [...]   what no prop owns,
 *                                    as expressions of t: bind runs whenever t changes ('x.setY'
 *                                    calls, 'x.visible' assigns, 'x.scale' with three exprs sets a
 *                                    vector); frame every frame, after bind: [path, exprs] as bind,
 *                                    or { turn: id, axis, by }, turning it by `by` rad
 *   phases: [{ key, steps: [ids] }]  T.phases[key]
 *   table: { rows, columns: [{ id, label, unit, from, calc, of, in }] }   the data table its record acts
 *                                    fill, shown as a panel (dataPanel): rows prop ids (default: as records name
 *                                    them); label '@text.path', else T.table[id]; from: [a, b] and calc
 *                                    ('percent', 'difference', 'ratio'), a derived column (lab/measure.js);
 *                                    of: a substance or solute, a setup column: how much of it (unit g, mg,
 *                                    mL, M or mM; substances.js amountOf) is in the row's prop (in: 'row')
 *                                    or in the container it was last put in (in: 'holder'), at t while it
 *                                    is there, as it was when lifted out after; of: 'pH', its pH (unit 'pH'); of: 'temp', its °C (unit
 *                                    °C, lab/thermal.js); groups: the rows that repeat one condition,
 *                                    a column id (rows sharing its value) or [{ name, rows }], each shown
 *                                    as a mean ± SD row (measure.js groupsOf); a list fills the 'group'
 *                                    pseudo column with its names, which a graph may put on x.
 *                                    B.table(t) is what it shows
 *   graph: { kind, x, y, color, fit, error }   two of the table's columns plotted under it (Graph, loaded
 *                                    only then: lab/datagraph.js): kind 'scatter' | 'line' | 'bar', x, y and
 *                                    color column ids, fit 'linear', error 'sd' | 'sem': repeats at each x
 *                                    drawn as their mean with that bar. Rows with x and y filled at t
 *   targets: [{ key, obj, anchor, ringShape, ring, ringAround, group }]   T.objects[key];
 *                                    group: more prop ids that click as this one (what rests on it
 *                                    already does: PARENTS). None: every prop T.objects names, its
 *                                    marker placed by interact.js, and every other prop but the bench
 *                                    clickable too, under its catalog name (runLab). ring: 'flat'
 *                                    lies on what the prop rests on, 'vertical' is a halo round a
 *                                    held or hanging one; the target's, else its prop entry's, else the prop's own,
 *                                    else derived from whether it rests on its support (interact.js)
 *   levels: [{ key, scene, params, views, bg }]   scene: a key of `local` holding a scene module
 *                                    (scene-level.js's contract), text T.levels[key]. params:
 *                                    { param: expr }, the bench's state fed to the scene's set()
 *                                    every frame; { t: 't' } syncs it to the clock, { t: 'phase()' }
 *                                    to one unit per phase. views: one of the scene's views per beat
 *   complete: { view, dur, icon }    all optional
 *
 * POINTS: [x, y, z] in bench space; 'id' or 'id.anchor', a prop's origin or anchor in the world;
 * { at: 'id.anchor', add: [dx, dy, dz], level: f, rest: dy, ry, rot }. level puts y at that
 * fraction of the prop's liquid height (levelY); rest puts y where the prop rests on the bench
 * (its minY) plus dy. As a verb's `to`, ry or rot also turns it (rest with neither sets it down
 * the way it was made), and live: true reads it on every
 * pose instead of once at build (a target that moves). A move whose `to` is a container's anchor
 * puts the prop inside it. A move to a bare anchor of a prop that holds things (or a bore's `to`)
 * lands the prop by the centre of its base, inside the wall or on the surface, clear of what is
 * there (layout.js land); in a generated spec every move and bore point lands so.
 *
 * LAYOUT: a spec with `layout` (a generated one: schema.js toSpec) has its bench props placed by
 * layout.js: places that are clear kept, the rest in reading order; layout.at ({ id: [x, z] }) is a
 * student's own and wins. B.layout is where each went. One that waits gets the clock each lapse
 * needs (layout.js withClocks, by days.js clockFor): under a day a timer, which shows the card's
 * lapse clock (measure.js timerReading); to TEAR_OFF_MAX_DAYS a tear-off day calendar, beyond it a
 * month calendar, each showing the lab's date, its start plus B.real(t) (a `dates` prop's days). A
 * step that only waits on the whole bench (a lapse with no obj) is clicked on its clock, and Watch
 * frames a wait of days with its calendar.
 * A test tube with no size is the smallest stock tube for what it will hold (glassware.js tubeFor),
 * and a bore with no `to` lands its core beside the specimen.
 *
 * TIME: the clock's unit is a second unless overrides say otherwise. Rules run in real seconds,
 * B.real(t): each step's runs and clicks say how many seconds a stretch of clock plays over, and a
 * time-lapse (a lapse act, or a step's clock) replaces that with its own secs. A rule gets its secs
 * only if the protocol leaves it that long: a step the protocol says lasts a minute (strawberry's
 * mix, for lysis) carries a lapse on the container, and the rules size it.
 *
 * CONTENTS AND RULES (rules.js's RULES, asserted by check-lab.mjs): each pose sums every flow into
 * each container's contents, then runs the table over them (rules.js reactor()): for each container
 * and each rule in order, the first clock time its inputs and conditions hold (tested where flows
 * start, clips play, props are put in and earlier rules start), and its product at the progress
 * real time since then gives, or its trigger clip's progress. A rule also sets prop state: on its
 * container (a bag's foam), on the props it holds (the berry's whole), on a prop whose `of` names
 * the container (the DNA's formed). Which props a container holds is holds(), here, alone. This file
 * names no rule: one is a table entry and its assertions. A soft container's air and puff, a
 * prop's open and squash, follow from the same replay. Suspended solids with a look are drawn as
 * particles across the containers they pass through. A v1 prop's liquid is summed the old way (the
 * mL ledger) and set after bind; nothing else should set those levels. B.rules(t) lists the rules
 * under way: where, from when, how far, and for an enzyme rule the enzyme's temperature, rate factor
 * and active fraction there (lab/enzymes.js, which reads each container's temperature history from
 * lab/thermal.js). A rule marked `each` takes each held prop over its own stay.
 *
 * WEIGHING: a prop whose state has `load` (a balance) is set, at every pose, to the mass of what rests
 * on it at t: every prop whose support (where its last move or release, or its placing, left it;
 * nothing while in the hand) leads to it, each its `mass` state (or its mass field; a container with
 * neither, its own glass or plastic, from its geometry) plus its contents by density. Its clips see
 * the load as it was when each played (tare). B.state(t) is every v2 prop's state at t, by id.
 *
 * GAS: a balloon fitted over a container holds what the container's rules have given off since (rules.js
 * caught): its gas state is that many mL and its mass its own plus the gas's, so a balance under a
 * bottle and its balloon loses nothing. The air the balloon displaces is not modelled: on a real 0.01 g
 * balance 200 mL of balloon reads about 0.24 g light. Off the mouth, it is empty.
 *
 * HEAT AND LIGHT (lab/thermal.js, its header the model): on a bench with a heat source (a prop with
 * `heats`: water bath, ice bath, hot plate, incubator) every container has a temp state, from where it
 * has stood (a source anywhere down its supports, switched on, else room air) and what was poured into
 * it, replayed from the acts like everything else; with a lamp (`lights`), light and lit, from the
 * beams and where each container rested at the start or the last act's end. A source or lamp is
 * operated by the run verb (to: °C, on: false), which plays its on or off clip. A thermometer (`senses`) reads the
 * container it stands in, and a pH meter or strip (`tests-pH`) the one under its electrode or last dipped in. These are the conditions rules test: temp, heated, light, lit.
 * B.temp(id, t), B.light(id, t).
 *
 * EXPRESSIONS: numbers, + - * / ( ), < > <= >= && ||, t (the clock), time (s, frame only),
 * state names, and: ramp(a, b, ease?) 0 → 1 across [a, b] (ease: inOut default, linear, in, out);
 * win(a, b, c, d) up then down; pulse(a, b, n) n squeezes across [a, b]; u(act); prog(act,
 * 'stage', pad0, pad1) linear across that verb stage's stretch of t, padded; stageWin(act,
 * 'stage', a, b, c, d) a window round it; lerp, clamp, min, max, sin, cos, abs, pow;
 * mixColor('#hex', '#hex', k); y('point'); levelY('id', f); phase() the phase t is in plus how
 * far through it (2.5: halfway through the third). Colours: '#hex' is the colour as
 * picked (converted to linear), a number is raw.
 *
 * GAPS: what Strawberry needed that this vocabulary says badly, worst first. simple-spec.js is
 * the test: a field it would need that only the hand-tuner knew is a gap.
 *   1. A pour aims at its target's mouth and clears its rim, but nothing steers round other
 *      props: a source carried past one passes through it. A pour's `to` and `home` are bench
 *      points, read as its source's parent space, so a source resting on another prop takes
 *      neither.
 *   2. Captions key to acts and verb stages, not to what the rules make: "strands appear" (a
 *      fraction formed), "no large lumps" (mashed), "the filtrate stays" are dropped in simple.
 *   3. A derived view frames a step's props at its start and end, so a step that carries a prop
 *      across the bench (the skewer) frames wide, and Watch pans only along x, so a pour held high
 *      (the bag over the funnel) leaves the frame above. Close-ups beyond a lapse's are typed.
 *   4. Idle motion after a step (the skewer turning once the DNA is out) has no trigger but t.
 *   5. A rule's onset is tested at instants (a flow's start, a clip, a move in, an earlier rule's
 *      start): a condition read from a `state` expression changes between them unseen. Once under
 *      way a rule runs on if its conditions lapse (a light switched off), and it stops where it is
 *      at the first outflow of anything it consumes, so a vessel half poured out stops reacting.
 *   6. Nothing overflows: a filter passes what no transfer takes to waste, but a vessel takes
 *      whatever mL a transfer names, over its capacity or not.
 *   7. release lets go in place and has no motion of its own: a dropped or set-down prop needs a
 *      move after it. While attached, the prop hovers, lifts and lights with its host.
 *   8. Strawberry's levels take t (or phase()) alone. Cell and molecule are scenes, but each draws
 *      every stage from windows of a 0..6 clock; B.contents(t) is there to bind them to (bag.dna,
 *      tube.dna-fibres).
 *   9. A hand verb reads its containers where the acts before it leave them, once: one moved during
 *      the act is missed. A pipette or dropper into a capped microtube does not open it, and a pour
 *      into a stoppered one is not refused. */
import * as THREE from 'three';
import * as LAB from './lab.js';
import { PROPS as CATALOG } from './props/catalog.js';
import { tubeFor, tubeMouth } from './props/glassware.js';
import { levelFromScene } from './scene-level.js';
import { substance, liquidML, streamColor, scoopOf, declare, grams, amountOf, readPH } from './substances.js';
import { alignPose, fillTable, round, lapseSecs, timerReading, derivedDp, holderAt, amountDp, groupsOf, GROUP } from './measure.js';
import { reactor, rulesFor, caught } from './rules.js';
import { ruleEffects } from './rule-fx.js';
import { defaultCaptions, catalogName } from './captions.js';
import { layout, land, benchItems, withClocks, clockId, TIMERS, BENCH } from './layout.js';
import { realClock, putBack, withWeighing, expand, DROP_ML, dropsOf, MIXING, unmixed } from './ledger.js';
import { loadGraph, graphRows } from './datagraph.js';
import { DAY, clockFor, waitSecs, waits, lapseReal } from './days.js';
import { thermal, setting, standIn, lightAt, isLit, BOIL_C, HEATED_C, ROOM_C } from './thermal.js';

const { clamp, lerp, ph, win, Ease, anim, newSession, disposeTree, toast, isInstant, fmt, T,
  createStage, createMaterials, createInteraction, createLesson, createFollowCam, cueAt, createZoom,
  createIntro, chromeInsets, bindChrome, makeStream, makeBubbles, makeDrips, makeParticles } = LAB;

// verbs whose options are all points, vectors and numbers, and the hand verbs, whose options HANDS works out
const VERBS = { pour: LAB.pour, move: LAB.move, spin: LAB.spin, transfer: LAB.transfer, attach: LAB.attach, release: LAB.release, discard: LAB.discard, lid: LAB.lid, stir: LAB.stir, dip: LAB.dip, play: LAB.play, run: LAB.run, bore: LAB.bore, cut: LAB.cut,
  align: LAB.align, scoop: LAB.scoop, read: LAB.read, record: LAB.record,
  pipette: (pip, from, into, o) => LAB.pipette(pip, o),
  drops: (tool, into, o) => LAB.drops(tool, o),
  mix: LAB.mix,
  fit: (fitting, into, o) => LAB.fit(fitting, o),
  label: (marker, on, o) => LAB.label(marker, o),
  lapse: (obj, { dur, secs, days } = {}) => LAB.lapse(0, dur ?? lapseReal(waitSecs({ secs, days }) ?? 0)) };   // how much real time it stands for is the rules' call (below)
const ROLES = { weigh: ['from', 'into'], pour: ['obj', 'into'], move: ['obj', 'to'], transfer: ['from', 'into'], attach: ['obj', 'to'], bore: ['obj', 'into'], cut: ['obj', 'into'], align: ['obj', 'to'], scoop: ['obj', 'from', 'into'],   // a verb's positional arguments; the rest take obj alone
  pipette: ['obj', 'from', 'into'],
  drops: ['obj', 'into'],
  fit: ['obj', 'into'],
  label: ['obj', 'on'],
};
/** Where a tube stands in a rack's hole or a float's slot named by anchor (holeN, slotN: the anchor is the rim), local; null for any other anchor. */
const holeAt = (host, anchor) => { const m = /^(?:hole|slot)(\d+)$/.exec(anchor || ''), v = m && (host.holes || host.slots)?.[+m[1]]; return v?.isVector3 ? v : null; };
const HAND = ['pipette', 'drops', 'mix', 'fit', 'label'];   // verbs HANDS checks and sets up against the bench at their start
const ON_TWO = ['release', 'bore', 'cut', 'scoop', ...HAND];   // verbs built on the whole bench as the acts before them leave it at their start
const PROP_OPTS = ['core', 'from', 'tips', 'bin'];   // option keys that name a prop
const LOOSE = ['transfer', 'lapse', 'record'];
/* Tool verbs with a trip home a repeat skips, and the option that sends the chain's last act back to
   where its first began (a pose in the hand's space for a carried tool, else its parent's). */
const CHAINS = { bore: 'origin', cut: 'origin', scoop: 'origin', stir: 'origin', pour: 'to' };
const CARRIED = ['move', 'bore', 'cut', 'align', 'scoop', 'pipette', 'mix', 'fit', 'label'];   // verbs that carry their prop in the hand (bench space)
const PROP_ROLES = ['align', 'scoop'];        // verbs whose roles are all prop ids
const LIQUID_ROLES = ['into', 'from'];        // read as a liquid: 'id' or 'id.layer'
const TIMING = ['span', 'start', 'after', 'delay', 'len', 'with', 'times'];
const POSES = ['to', 'home'];                 // option keys read as a point, turned by ry / rot
const POINTS = ['at', 'over', 'floor'];       // option keys read as points
const VECTORS = ['axis', 'swingAxis', 'clear'];
/** How this file reads an act, for the generated reference (tools/lab-reference.js). */
export const VOCAB = { verbs: [...Object.keys(VERBS), 'weigh'], defaults: { pour: { open: true } }, roles: ROLES, loose: LOOSE, liquidRoles: LIQUID_ROLES, timing: TIMING, poses: POSES, points: POINTS, vectors: VECTORS };

/** What a prop is to a weigh act (lab/ledger.js withWeighing), by its catalog maker. */
const WEIGHING = { Scoop: 'scoop', WeighBoat: 'boat', Balance: 'balance' };
const weighKind = (d) => WEIGHING[(CATALOG.find((p) => p.key === d.prop)?.call.match(/^make(\w+)\(/) || [])[1]] || null;
/** A generated bench's micropipette placed nowhere hangs on a stand of its own, as a lab keeps
 *  one: it stands on its tip point, so on the bench without a tip it would float. */
function withStands(spec) {
  if (!spec.layout) return spec;
  const loose = spec.props.filter((d) => d.prop === 'micropipette' && d.at == null && d.seat == null && d.in == null);
  if (!loose.length) return spec;
  const ids = new Set(spec.props.map((d) => d.id)), props = [];
  for (const d of spec.props) {
    if (!loose.includes(d)) { props.push(d); continue; }
    let id = `${d.id}Stand`;
    while (ids.has(id)) id = '_' + id;
    ids.add(id);
    props.push({ id, prop: 'pipettestand' }, { ...d, seat: `${id}.hang` });
  }
  return { ...spec, props };
}

/* ---------- values ---------- */

const vec = (a) => (a && a.isVector3 ? a.clone() : new THREE.Vector3(...a));
const UP = new THREE.Vector3(0, 1, 0), V0 = new THREE.Vector3();
const euler = (r) => new THREE.Quaternion().setFromEuler(new THREE.Euler(...r));
const linHex = (c) => (typeof c === 'string' ? new THREE.Color(c).convertSRGBToLinear().getHex() : c);
const linColor = (c) => (typeof c === 'string' ? new THREE.Color(c).convertSRGBToLinear() : new THREE.Color(c));
const textAt = (path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), T);
function resolveOpts(o) {
  if (Array.isArray(o)) return Object.assign({}, ...o.map(resolveOpts));
  if (typeof o === 'string' && o[0] === '@') return textAt(o.slice(1));
  if (o && typeof o === 'object' && !o.isVector3 && !o.isColor) return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, resolveOpts(v)]));
  return o;
}

/** A catalog key, a lab.js maker without 'make', or a lab's own. A catalog variant (a key that is
 *  not its maker's own name: beaker1000, yeastjar, peroxide) is built with its call's arguments,
 *  the spec's opts merged over the last of them, so the key means what the catalog says. */
export function makerOf(key, local = {}) {
  if (local[key]) return local[key];
  const c = CATALOG.find((p) => p.key === key);
  const name = c ? (c.call.match(/^(make\w+)\(/) || [])[1] : 'make' + key[0].toUpperCase() + key.slice(1);
  if (!LAB[name]) throw new Error(`spec: no prop '${key}'`);
  const args = c && name.slice(4).toLowerCase() !== key.toLowerCase() ? variantArgs(c.call, name) : null;
  if (!args || !args.length) return LAB[name];
  return (mat, opts = {}) => {
    const last = args[args.length - 1];
    const tail = last && typeof last === 'object' ? [{ ...last, ...opts }] : [last, opts];
    return LAB[name](mat, ...args.slice(0, -1), ...tail);
  };
}
/** "makeJar(mat, { ingredient: 'yeast' })" → [{ ingredient: 'yeast' }]; null for a call that
 *  is not makeX(mat, literals). The catalog is library code, so its literals are evaluated. */
function variantArgs(call, name) {
  const m = call.match(new RegExp(`^${name}\\(mat(?:,\\s*([^]*))?\\)$`));
  if (!m) return null;
  if (!m[1]) return [];
  try { return new Function('toLinear', `return [${m[1]}];`)(LAB.toLinear); } catch { return null; }
}

/* ---------- expressions ---------- */

const EASE = { linear: Ease.linear, inOut: Ease.inOut, in: Ease.in, out: Ease.out };

function tokenize(src) {
  const re = /\s*(?:(\d*\.\d+|\d+)|([A-Za-z_]\w*)|('[^']*'|"[^"]*")|(<=|>=|&&|\|\||[-+*/(),<>]))/y;
  const out = [];
  let m;
  re.lastIndex = 0;
  while (re.lastIndex < src.length && (m = re.exec(src))) {
    if (m[1]) out.push({ n: +m[1] }); else if (m[2]) out.push({ id: m[2] }); else if (m[3]) out.push({ s: m[3].slice(1, -1) }); else if (m[4]) out.push({ op: m[4] });
    if (re.lastIndex === m.index) break;
  }
  if (src.slice(re.lastIndex).trim()) throw new Error(`spec: can't read '${src}' at '${src.slice(re.lastIndex)}'`);
  return out;
}

/** Compile an expression to (env) => value. env: { t, time, q(name), fn: { name: (...args) } }. */
export function compile(src) {
  if (typeof src === 'number' || typeof src === 'boolean') return () => src;
  const tk = tokenize(String(src));
  let i = 0;
  const peek = (op) => tk[i] && tk[i].op === op;
  const take = (op) => { if (!peek(op)) throw new Error(`spec: expected '${op}' in '${src}'`); i++; };
  const bin = (next, ops) => () => {
    let a = next();
    while (tk[i] && ops[tk[i].op]) { const f = ops[tk[i++].op], l = a, r = next(); a = (e) => f(l(e), r(e)); }
    return a;
  };
  const primary = () => {
    const x = tk[i++];
    if (!x) throw new Error(`spec: '${src}' ends early`);
    if (x.n != null) return () => x.n;
    if (x.s != null) return () => x.s;
    if (x.op === '(') { const a = or(); take(')'); return a; }
    if (x.op === '-') { const a = primary(); return (e) => -a(e); }
    if (x.id && peek('(')) {
      i++;
      const args = [];
      if (!peek(')')) { args.push(or()); while (peek(',')) { i++; args.push(or()); } }
      take(')');
      const name = x.id;
      return (e) => { const f = e.fn[name]; if (!f) throw new Error(`spec: no function ${name}()`); return f(...args.map((a) => a(e))); };
    }
    if (x.id) {
      const name = x.id;
      if (name === 't') return (e) => e.t;
      if (name === 'time') return (e) => e.time;
      if (EASE[name]) return () => EASE[name];
      return (e) => e.q(name);
    }
    throw new Error(`spec: unexpected '${x.op}' in '${src}'`);
  };
  const mul = bin(primary, { '*': (a, b) => a * b, '/': (a, b) => a / b });
  const add = bin(mul, { '+': (a, b) => a + b, '-': (a, b) => a - b });
  const cmp = bin(add, { '<': (a, b) => a < b, '>': (a, b) => a > b, '<=': (a, b) => a <= b, '>=': (a, b) => a >= b });
  const and = bin(cmp, { '&&': (a, b) => a && b });
  const or = bin(and, { '||': (a, b) => a || b });
  const out = or();
  if (i < tk.length) throw new Error(`spec: '${src}' has more after position ${i}`);
  return out;
}

/* ---------- the bench ---------- */

const isBox = (p) => !!(p && p.state && p.state.contents);
const addTo = (c, moves, k) => { for (const [s, v] of Object.entries(moves)) c[s] = (c[s] || 0) + v * k; };
const AFTER = 1e-6;   // just past a flow's start, where its first drop has moved
const DROPS_SHOWN = 12;   // drops beyond this play as this many squeezes; the ledger moves them all
const BALLOON_ROOM = 5;   // cm each side of a container a balloon goes over, on a generated bench
const LABEL_MAX = 12;   // characters a marker writes on a tube's tape

/** Build the bench a spec describes under root. pose(t) whenever t changes; tick(t, time) every
 *  frame (it poses first if t moved). */
/** A stopper number n's seat: whether a mouth of inner radius r (cm) takes it. */
const seats = (n) => (r) => !!LAB.STOPPER_SIZES[n] && LAB.STOPPER_SIZES[n][1] / 20 < r && r < LAB.STOPPER_SIZES[n][0] / 20;
/** A generated bench sizes a tube it was not given a size for by its liquid (tubeFor); what the
 *  rules then make in it (foam) is only known once the bench is built. Built once, and again with
 *  the stock tube that holds liquid and foam if any such tube would overflow. */
export function buildBench(spec, mat, root, local = {}) {
  const before = new Set(root.children);
  const B = bench(spec, mat, root, local);
  if (!spec.layout || local.tube) return B;
  const end = Math.max(0, ...B.recs.map((r) => r.t1)), S = B.state(end), C = B.contents(end), grow = {};
  for (const d of spec.props) {
    if (d.prop !== 'tube' || ['od', 'r', 'h'].some((k) => d.opts?.[k] != null)) continue;
    const p = B.props[d.id], need = liquidML(C[d.id] || {}) + (S[d.id]?.froth || 0);
    const fit = spec.steps.flatMap((s) => s.acts || []).map((a) => (a.args ? { ...a, ...a.args } : a)).find((a) => a.verb === 'fit' && !a.off && a.into === d.id && B.props[a.obj]?.number != null);   // keep the neck its stopper seats
    if (p?.capacity && need > p.capacity * 0.95) grow[d.id] = tubeFor(need, 0.9, fit ? seats(B.props[fit.obj].number) : undefined);
  }
  if (!Object.keys(grow).length) return B;
  for (const o of [...root.children]) if (!before.has(o)) { root.remove(o); disposeTree(o); }
  return bench({ ...spec, props: spec.props.map((d) => (grow[d.id] ? { ...d, opts: { ...(d.opts || {}), ...grow[d.id] } } : d)) }, mat, root, local);
}

function bench(spec, mat, root, local = {}) {
  spec = withStands(withWeighing(withClocks(spec), weighKind));
  declare(spec.substances);   // a generated spec's own substances, before anything holds them
  const props = {};
  const objOf = (id) => { const p = props[id]; if (!p) throw new Error(`spec: no prop '${id}'`); return p; };
  const space = (p) => p.inner || p.group;

  /** A point ref → a world Vector3 (bench space: root carries no transform). self: the prop
   *  the point is for, whose minY `rest` reads. */
  let building = true;
  function point(ref, self = null) {
    if (Array.isArray(ref) || (ref && ref.isVector3)) return vec(ref);
    if (typeof ref === 'string') ref = { at: ref };
    const [id, anchor] = ref.at.split('.');
    const p = objOf(id);
    if (building) root.updateMatrixWorld(true); else space(p).updateWorldMatrix(true, false);
    const out = anchor ? space(p).localToWorld(p.anchors[anchor].clone()) : p.group.getWorldPosition(new THREE.Vector3());
    if (ref.level != null) out.y = levelY(p, ref.level);
    if (ref.add) out.add(vec(ref.add));
    if (ref.rest != null) out.y = -((self && self.minY) ?? 0) + ref.rest;
    return out;
  }
  // a pose's turn: rot or ry, and set down on the bench (rest) with neither, the way it was made
  const turnOf = (ref) => (ref && ref.rot ? euler(ref.rot) : ref && ref.ry != null ? euler([0, ref.ry, 0]) : ref && ref.rest != null ? new THREE.Quaternion() : null);
  const levelY = (p, f) => (p.levelY ? p.levelY(f) : p.liquid.yAt(f * p.liquid.max));
  const idOf = (ref) => (typeof ref === 'string' ? ref : ref && typeof ref.at === 'string' ? ref.at : null)?.split('.')[0];

  /** obj's meshes bounded in frame's space; riders: also the props resting on or in it. */
  const boxIn = (obj, frame = obj, riders = false) => {
    obj.updateWorldMatrix(true, true);
    const inv = frame.matrixWorld.clone().invert(), b = new THREE.Box3(), tb = new THREE.Box3(), m = new THREE.Matrix4();
    const walk = (o) => {
      if (o !== obj && o.userData.prop && !riders) return;
      if (o.isMesh && !o.isInstancedMesh && o.geometry) {
        o.geometry.computeBoundingBox();
        b.union(tb.copy(o.geometry.boundingBox).applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld)));
      }
      o.children.forEach(walk);
    };
    walk(obj);
    return b;
  };
  /** A generated bench: the props standing on it placed by layout.js, a student's spec.layout.at
   *  ({ id: [x, z] }) over all. → { id: [x, y, z] }, B.layout. */
  function arrange() {
    const items = benchItems(spec, {
      footprint: (d) => {   // about its origin, with what rests on or in it
        const g = props[d.id]?.group;
        if (!g || g.parent !== root) return null;
        const b = boxIn(g, root, true), f = [b.min.x - g.position.x, b.min.z - g.position.z, b.max.x - g.position.x, b.max.z - g.position.z];
        const swells = spec.steps.some((s) => (s.acts || []).some((a) => { const r = a.args ? { ...a, ...a.args } : a; return r.verb === 'fit' && idOf(r.into) === d.id && LAB.can(props[idOf(r.obj)], 'balloon'); }));
        return swells ? f.map((v, i) => (i < 2 ? Math.min(v, -BALLOON_ROOM) : Math.max(v, BALLOON_ROOM))) : f;   // room for a balloon to swell beside the next one's
      },
      holds: (d) => isBox(props[d.id]),
    });
    const pos = layout(items), out = {};
    for (const it of items) for (const id of [it.id, ...it.riders]) {   // what stands in it moves as it does
      const g = props[id].group, h = props[it.id].group, dx = pos[it.id][0] - h.position.x, dz = pos[it.id][1] - h.position.z;
      if (id !== it.id) { g.position.x += dx; g.position.z += dz; }
      out[id] = [g.position.x + (id === it.id ? dx : 0), g.position.y, g.position.z + (id === it.id ? dz : 0)];
    }
    for (const it of items) { const g = props[it.id].group; g.position.x = pos[it.id][0]; g.position.z = pos[it.id][1]; }
    root.updateMatrixWorld(true);
    return out;
  }

  const bornOn = new Map();   // a prop → the prop it was placed on or in
  const starts = new Map();   // v1 liquid → the mL its prop's `mL` starts it with
  const init = new Map();     // v2 container → its contents at t = 0
  const showsOf = new Map();  // a prop → the container whose rule product it shows (`of`)
  /* A container given contents and no label is labelled with what it holds ("0.4 M sucrose"),
     over any sample label a catalog variant prints, the way a student labels each one. A generated
     lab labels every prop through the one `label` every labelled maker reads: what it holds, unless
     that is only water standing in for a reagent the library lacks, then the text's name for it
     (not a bare catalog word like "Beaker"), else nothing, so no catalog example text shows. */
  const labelOf = (contents) => {
    const k = Object.keys(contents).find((x) => substance(x).phase === 'liquid') || Object.keys(contents)[0];
    const n = k ? substance(k).name : '';
    return n ? n[0].toUpperCase() + n.slice(1) : undefined;
  };
  const words = (s) => String(s).replace(/<[^>]*>/g, '').toLowerCase().match(/[a-z]+/g) || [];
  const textName = (d) => {
    const cat = new Set(words(CATALOG.find((c) => c.key === d.prop)?.name || d.prop)), o = T.objects?.[d.id] || {};
    const n = [o.short, o.name].find((x) => x && words(x).some((w) => !cat.has(w)));
    return n && n.replace(/<[^>]*>/g, '');
  };
  const labelFor = (d) => {
    const c = d.contents && Object.keys(d.contents).length ? d.contents : null;
    if (!spec.layout) return c ? labelOf(c) : undefined;
    if (c && Object.keys(c).some((k) => k !== 'water')) return labelOf(c);
    return textName(d) || (c ? labelOf(c) : '');
  };
  const holdsOwn = (p) => isBox(p) && Object.values(p.state.contents).some((v) => v > 0);
  /* A generated lab's test tube with no size is the smallest stock tube (glassware.js tubeFor) for
     the most liquid it could hold: what it starts with plus every measured pour, transfer, pipette
     and drops in; one a numbered stopper is fit into, the smallest whose neck that stopper seats.
     A stopper with no number fit into such a tube takes the middle size its neck seats. */
  const flat = spec.steps.flatMap((s) => s.acts || []).map((a) => (a.args ? { ...a, ...a.args } : a));
  const inflow = (id) => flat.reduce((v, a) => {
    if (idOf(a.into) !== id) return v;
    if (a.verb === 'pour' || a.verb === 'transfer') return v + (typeof a.mL === 'number' ? a.mL : 0);
    if (a.verb === 'pipette') return v + (typeof a.uL === 'number' ? a.uL / 1000 : typeof a.mL === 'number' ? a.mL : 0);
    if (a.verb === 'drops') return v + (dropsOf({ n: a.n, mL: a.mL }).mL || 0);
    return v;
  }, 0);
  const tubeOpts = (d) => resolveOpts(d.opts || {});
  const autoTube = (d) => d?.prop === 'tube' && !local.tube && ['od', 'r', 'h'].every((k) => tubeOpts(d)[k] == null);
  const fits = flat.filter((a) => a.verb === 'fit' && !a.off).map((a) => ({ stopper: spec.props.find((q) => q.id === idOf(a.obj)), tube: spec.props.find((q) => q.id === idOf(a.into)) })).filter((f) => f.stopper?.prop === 'stopper' && f.tube);
  const neckFor = (tubeId) => { const n = fits.find((f) => f.tube.id === tubeId)?.stopper; const k = n && resolveOpts(n.opts || {}).number; return k != null ? seats(k) : undefined; };
  const sizeOf = (d, need = liquidML(d.contents || {}) + inflow(d.id), fill = 0.7) => tubeFor(need, fill, neckFor(d.id));
  const stopperFor = (d) => {
    const f = fits.find((x) => x.stopper.id === d.id);
    if (!f || !autoTube(f.tube)) return null;
    const r = tubeMouth(sizeOf(f.tube).od), ns = Object.keys(LAB.STOPPER_SIZES).filter((n) => seats(n)(r));
    return ns.length ? +ns[Math.floor((ns.length - 1) / 2)] : null;
  };
  const inBath = (id) => [...spec.props.filter((q) => idOf(q.at) === id).map((q) => q.id),
    ...spec.steps.flatMap((st) => st.acts || []).filter((a) => ['to', 'at', 'into'].some((k) => idOf(a[k] ?? a.args?.[k]) === id)).map((a) => idOf(a.obj ?? a.args?.obj))].filter(Boolean);
  for (const d of spec.props) {
    const make = makerOf(d.prop, local);
    const opts = resolveOpts(d.opts || {});
    /* a water bath's foam float holds tubes: anything else set in the bath stands on its false bottom, floatless */
    if (spec.layout && d.prop === 'waterbath' && opts.float == null && inBath(d.id).some((id) => !/tube/i.test(spec.props.find((q) => q.id === id)?.prop || ''))) opts.float = false;
    if (spec.layout && autoTube(d)) Object.assign(opts, sizeOf(d));
    if (spec.layout && d.prop === 'stopper' && opts.number == null) { const n = stopperFor(d); if (n != null) opts.number = n; }
    const own = opts.label != null || (spec.layout && ['title', 'line', 'sub'].some((k) => opts[k] != null));
    if (!own && d.prop !== 'waterbath') { const l = labelFor(d); if (l !== undefined) opts.label = l; }   // a water bath's label is its panel's mode, not a name
    let p = local[d.prop] ? make(mat, { root, props, point, opts }) : make(mat, opts);
    /* nothing to call it but a prop its maker filled (a salt jar): its maker's words name what it
       holds, so it is built again with them */
    if (spec.layout && !own && opts.label === '' && !d.contents && !local[d.prop] && holdsOwn(p)) { disposeTree(p.group); delete opts.label; p = make(mat, opts); }
    let g = p.group;
    if (d.orient || d.pivot) {
      if (d.pivot === 'center') p.group.position.y = -p.anchors.center.y;
      let inner = p.group;
      if (d.orient) { inner = new THREE.Group(); inner.rotation.set(...d.orient); inner.add(p.group); }
      g = new THREE.Group();
      g.add(inner);
      p.inner = p.group;
      p.group = g;
    }
    if (d.layers) { p.layers = {}; for (const [k, [c, o]] of Object.entries(d.layers)) p.layers[k] = p.addLayer(linHex(c), o); }
    if (isBox(p)) init.set(p, { ...(d.contents || (d.mL != null ? { [d.substance || 'water']: d.mL } : p.state.contents)) });   // none given: what its maker filled it with (a jar's powder)
    else if (d.mL != null) starts.set(p.liquid, d.mL);
    if (d.of) showsOf.set(p, d.of);
    if (d.seat) {
      const [id, anchor] = d.seat.split('.');
      const host = objOf(id);
      root.updateMatrixWorld(true);
      const spot = host.rest && anchor === 'hang' ? host.rest(p) : holeAt(host, anchor) || host.anchors[anchor];   // a pipette stand's hang is the hook's point; rest(pip) its origin
      g.position.copy(space(host).localToWorld(spot.clone()));
      space(host).getWorldQuaternion(g.quaternion);
      if (host.ry) g.rotateY(host.ry);
    } else if (d.at && g) {
      g.position.copy(d.in ? vec(d.at) : point(d.at));
    }
    if (g) {
      if (d.rot) g.rotation.set(...d.rot); else if (d.ry != null) g.rotation.y = d.ry;
      /* a tool its maker builds standing (a rod, a skewer) lies on a generated bench, as the catalog
         shows it; ry still turns it about vertical */
      const rest = spec.layout && !d.rot && !d.orient && !d.seat && !d.in && CATALOG.find((c) => c.key === d.prop)?.rest;
      if (rest) { g.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...rest.rot))); g.position.y += rest.y; }
      if (d.scale != null) g.scale.setScalar(d.scale);
      if (g.parent == null) (d.in ? objOf(d.in).group : root).add(g);
      // placed on or in another prop (seat, or at one of its points): its child from here, where it is
      const on = d.in ? null : d.seat ? d.seat.split('.')[0] : idOf(d.at);
      if (on && props[on]) { root.updateMatrixWorld(true); props[on].group.attach(g); bornOn.set(p, props[on]); }
      if (d.in) bornOn.set(p, objOf(d.in));
      g.userData.prop = d.id;
    }
    if (p?.hatch) p.set(p.hatch(d.id));   // an egg is its own from the start
    props[d.id] = p;
  }
  for (const [p, of] of showsOf) showsOf.set(p, objOf(of));
  root.updateMatrixWorld(true);
  const placed = spec.layout ? arrange() : {};
  const v2 = Object.values(props).filter((p) => p && p.set && p.state);
  const born = new Map(v2.map((p) => [p, JSON.parse(JSON.stringify(p.state))]));   // each prop's state before any act
  // a container a mix act works starts unmixed, so a rule that waits for mixing waits there; elsewhere mixed is unset
  for (const s of spec.steps) for (const a of s.acts || []) if (a.verb === 'mix' && born.has(props[a.obj])) born.get(props[a.obj]).mixed = 0;
  const ownerOf = new Map();   // liquid → its v2 container
  for (const p of v2) if (isBox(p) && p.liquid) ownerOf.set(p.liquid, p);

  /* Liquids: refs, and the v1 ledger that sums every transfer into them. */
  const vessel = (ref) => {   // 'id' → the prop; 'id.layer' → a prop-like view of that layer
    if (ref == null) return null;
    const [id, layer] = ref.split('.');
    const p = objOf(id);
    if (!layer) return p;
    const l = p.layers && p.layers[layer];
    if (!l) throw new Error(`spec: '${id}' has no layer '${layer}'`);
    return { group: p.group, anchors: p.anchors, radius: p.radius, liquid: l };
  };
  const stackOf = new Map();   // layer liquid → its prop's layers, bottom up
  for (const p of Object.values(props)) if (p.layers) { const list = Object.values(p.layers); list.forEach((l) => stackOf.set(l, list)); }
  const held = (l) => l.volumeAt(l.level) - l.volumeAt(l.base);
  const owned = new Map(starts);   // v1 liquid → mL at t = 0
  const own = (l) => { if (!l || ownerOf.has(l)) return; for (const x of stackOf.get(l) || [l]) if (!owned.has(x)) owned.set(x, held(x)); };
  [...starts.keys()].forEach(own);
  const flows = [];   // v1: { from, into, mL, k(u), rec }
  const volumes = (t) => {
    const vol = new Map(owned);
    for (const f of flows) {
      const m = f.mL * f.k(f.rec.u(t));
      if (f.from && vol.has(f.from)) vol.set(f.from, vol.get(f.from) - m);
      if (f.into && vol.has(f.into)) vol.set(f.into, vol.get(f.into) + m);
    }
    return vol;
  };
  const setLevels = (t) => {
    const vol = volumes(t), done = new Set();
    for (const [l, v] of vol) {
      const stack = stackOf.get(l);
      if (!stack) { l.setVolume(Math.max(0, v)); continue; }
      if (done.has(stack)) continue;
      done.add(stack);
      let c = 0;
      for (const x of stack) {
        const f0 = x.levelAt(c) / x.max;
        c += Math.max(0, vol.get(x));
        x.setRange(f0, x.levelAt(c) / x.max);
      }
    }
  };

  /* Wall and real time. The steps' runs and clicks say how many seconds each stretch of the clock
     plays over; a step's time-lapse (clock: { over, secs }) says how many real seconds it stands
     for. Rules run in real seconds. */
  const knots = [[0, 0]];
  const lapses = [];
  const wall = (t) => {
    let k = 1;
    while (k < knots.length - 1 && t > knots[k][0]) k++;
    const [t0, w0] = knots[k - 1], [t1, w1] = knots[k] || [t0 + 1, w0 + 1];
    return t1 > t0 ? w0 + ((w1 - w0) * (t - t0)) / (t1 - t0) : w0 + (t - t0);
  };
  const real = realClock(wall, lapses);   // overlapping lapses stand for the longest, not the sum

  /* Contents: v2 containers' ledger, by substance. A flow moves a fixed mix (what its source held
     when it started) at its own progress; a filter keeps back what it holds. */
  const flows2 = [];   // { from, into, moves, k(t), raw(t), start, end }
  const baseAt = (t) => {
    const C = new Map([...init].map(([p, c]) => [p, { ...c }]));
    for (const f of flows2) {
      const k = f.k(t);
      if (!(k > 0)) continue;
      if (f.from) addTo(C.get(f.from), f.moves, -k);
      if (f.into) addTo(C.get(f.into), f.moves, k);
    }
    return C;
  };
  let rx = null;   // the rules table run over the containers (rules.js reactor), made once acts exist
  const contentsAt = (t) => rx.contentsAt(t);
  /** Clock time at real second r: real() inverted. */
  const clockAt = (r) => {
    if (r <= real(0)) return 0;
    let lo = 0, hi = 1;
    while (real(hi) < r && hi < 1e7) hi *= 2;
    for (let k = 0; k < 60; k++) { const m = (lo + hi) / 2; if (real(m) < r) lo = m; else hi = m; }
    return hi;
  };
  /** A verb's transfer as a v2 flow: what it moves, from the source's contents as it starts, or
   *  at mixAt (a vessel still filling: the mix it holds once full). */
  const addFlow = (f, rec, all, act, mixAt = null) => {
    const from = ownerOf.get(f.from) || null, into = ownerOf.get(f.into) || null;
    if (!from && !into) return;
    const span = () => rec.t1 - rec.t0;
    const g = { from, into, rec, k: (t) => f.k(rec.u(t)), raw: (t) => (f.raw || f.k)(rec.u(t)) };
    Object.defineProperties(g, { start: { get: () => rec.t0 + f.over[0] * span() }, end: { get: () => rec.t0 + f.over[1] * span() } });
    if (from) {
      /* a pour takes no more than is there, unless its source is being filled while it runs (a filter
         draining as the bag pours in): then it takes from what passes through */
      const fed = mixAt != null || flows2.some((x) => x.into === from && x.start < g.end && x.end > g.start);
      const c = contentsAt(mixAt ?? g.start + AFTER).get(from), L = liquidML(c), factor = all ? 1 : L > 0 ? (fed ? f.mL / L : Math.min(1, f.mL / L)) : 0;
      g.moves = {};
      for (const [s, v] of Object.entries(c)) if (v > 0 && !(from.holds && from.holds(s))) g.moves[s] = v * factor;
    } else {
      g.moves = { [act.substance || 'water']: f.mL };
    }
    flows2.push(g);
  };

  /* Effects a verb owns, made here because verbs.js has no materials. A stream with no colour is its
     source's liquid. */
  const effects = (verb, o, src, dripColor) => {
    const out = {};
    const stream = o.stream ?? (verb === 'pour' && o.mL != null ? {} : null);   // a measured pour shows its stream unless stream: false
    if (stream) {
      const color = stream.color != null ? linHex(stream.color) : src?.liquid?.mesh?.material.color.getHex() ?? 0x5aa9e6;
      Object.assign(out, { stream: makeStream(mat, root, { color }), width: stream.width ?? null, fade: stream.fade ?? null });
    }
    if (o.bubbles) out.bubbles = { mesh: makeBubbles(mat, root, { count: o.bubbles.count || 16 }), at: o.bubbles.at };
    const drips = o.drips ?? (verb === 'transfer' && src?.anchors && (src.anchors.stem || src.anchors.tip) ? {} : null);   // a transfer from a stem drips
    if (drips) {
      const d = drips;
      out.drips = { mesh: makeDrips(mat, root, { count: d.count, color: d.color != null ? linHex(d.color) : dripColor ?? src?.liquid?.mesh?.material.color.getHex() ?? 0x5aa9e6, opacity: d.opacity, size: d.size }), rate: d.rate ?? 1.4 };
    }
    return out;
  };
  /** The colour of what a container passes on at t: its contents, less what it holds back. */
  const passColor = (p, t) => {
    const c = Object.fromEntries(Object.entries(contentsAt(t).get(p) || {}).filter(([k]) => !(p.holds && p.holds(k))));
    return liquidML(c) > 0 ? streamColor(c) : null;
  };

  /* Acts, built in the order listed, each on the bench as its start leaves it; one object's later
     acts pick up where its earlier ones end. An act lasts its `len` of clock, or its verb's or
     clip's own seconds. */
  const byName = {}, chains = new Map(), loose = [], recs = [], events = new Map();
  const spans = [];   // each step's [s0, s1]
  const touched = [];   // each step's prop ids, the ones its acts move, fill or empty
  const clickEnds = [];   // each step's clicks from its acts (`times`): the clock each click runs to, or null
  const lapseOf = [];   // each step's first lapse act: { rec, over, secs, since }, or null
  const lapsesOf = [];  // each step's lapse acts, in clock order
  const readsOf = [];   // each step's read acts, which Watch frames close
  const named = [];   // each step's own acts by name, which its captions read first
  const eventsOf = (p) => { if (!events.has(p)) events.set(p, []); return events.get(p); };
  /* What a prop carried to `ref` ends up resting on or in: the prop the point names, if it holds
     things (a container, or anything with a top, floor or mouth; not what a rule makes or unmakes)
     and the point is its floor or mouth, or the moved prop, posed where it lands, sits over it and
     no higher than its top. Else null, the bench. */
  const SUPPORTS = ['top', 'floor', 'mouth', 'pan'];
  /** The prop a point names, if things can rest on or in it. */
  const hostOf = (ref) => {
    const id = idOf(ref), host = id && props[id];
    if (!host || !(isBox(host) || SUPPORTS.some((k) => host.anchors?.[k]))) return null;
    return host.behaviours?.some((b) => b === 'forms' || b === 'becomes') ? null : host;
  };
  const supportOf = (g, ref) => {
    const host = hostOf(ref);
    if (!host || host.group === g) return null;
    for (let o = host.group; o; o = o.parent) if (o === g) return null;
    const at = typeof ref === 'string' ? ref : ref.at;
    if (!ref.add && /\.(floor|mouth|pan)$/.test(at)) return host.group;
    root.updateMatrixWorld(true);
    const a = new THREE.Box3().setFromObject(g), b = new THREE.Box3().setFromObject(host.group), c = a.getCenter(new THREE.Vector3());
    return c.x > b.min.x && c.x < b.max.x && c.z > b.min.z && c.z < b.max.z && a.min.y < b.max.y + 0.3 ? host.group : null;
  };
  const idOfProp = (p) => Object.keys(props).find((k) => props[k] === p);
  const movesOf = new Map();   // prop → [{ into, rec }]: each move or release, and the container it parents the prop to, or null
  /** Whether container holds prop at clock t: the last move or release of prop ended by then
   *  parented it to the container. The only place containment is decided. */
  const holds = (box, p, t = Infinity) => {
    let last = null;
    for (const m of movesOf.get(p) || []) if (m.rec.t1 <= t && (!last || m.rec.t1 >= last.rec.t1)) last = m;
    return last ? last.into === box : !!(p.egg || p.tissue) && bornOn.get(p) === box;   // set in it from the start
  };
  const allProps = () => Object.values(props).filter(Boolean);
  /** What q rests on at t: where its last move or release (or its placing) left it, null in the hand. */
  const supportAt = (q, t) => {
    let last = null;
    for (const m of movesOf.get(q) || []) if ((m.rec.t0 < t || m.rec.t1 <= t) && (!last || m.rec.t0 >= last.rec.t0)) last = m;
    if (!last) return bornOn.get(q) || null;
    return t >= last.rec.t1 ? last.on : null;
  };
  const restsOn = (q, host, t) => { for (let s = supportAt(q, t), n = 0; s && n < 32; s = supportAt(s, t), n++) if (s === host) return true; return false; };
  let labState = () => undefined;   // a spec `state` expression's value at t, once they are compiled
  let stateV = 0;   // bumped when they are, so onsets found before then are found again
  /* Every list it counts is append-only, so their total length changes whenever the bench does. */
  const benchV = () => {
    let n = flows2.length + recs.length + lapses.length + knots.length + events.size + movesOf.size;
    for (const l of events.values()) n += l.length;
    for (const l of movesOf.values()) n += l.length;
    return stateV + ':' + n;
  };
  /* Temperature and light (lab/thermal.js). A prop's own state at t from its clips (a hot plate
     switched on, a lamp off); a container's temperature from what it has stood in and what was
     poured into it; its light from the lamps' beams where everything rested at the last act's end. */
  const ownState = (p, t) => {
    const st = JSON.parse(JSON.stringify(born.get(p) || {}));
    for (const e of events.get(p) || []) if (t >= e.t0) Object.assign(st, e.at(t, st));
    return st;
  };
  const sources = v2.filter((p) => p.caps.includes('heats')), lamps = v2.filter((p) => p.caps.includes('lights'));
  const TH = thermal({
    env: (box, t) => { for (let s = supportAt(box, t), n = 0; s && n < 32; s = supportAt(s, t), n++) if (s.caps?.includes('heats')) return standIn(s.heats, ownState(s, t), s); return null; },
    heater: (p) => (p.caps?.includes('heats') ? { heats: p.heats, state: (t) => ownState(p, t) } : null),
    volume: (box, t) => liquidML(baseAt(t).get(box) || {}),
    inflows: (box) => flows2.filter((f) => f.into === box).map((f) => ({ from: f.from, start: f.start, end: f.end, mL: liquidML(f.moves) })),
    edges: () => recs.flatMap((r) => [r.t0, r.t1]),
    own: (p, t) => { if (!p.caps?.includes('heats')) return null; const s = setting(p.heats, ownState(p, t)); return s ? Math.min(BOIL_C, s.target) : ROOM_C; },
    real, clockAt, version: benchV,
  });
  /** What a thermometer reads at t: the nearest container (or heat source) down its supports. */
  const probeAt = (p, t) => { for (let s = supportAt(p, t), n = 0; s && n < 32; s = supportAt(s, t), n++) if (isBox(s) || s.caps?.includes('heats')) return TH.tempAt(s, t); return ROOM_C; };
  /** The container a pH meter's electrode stands in at t: the one last moved (or placed) to the meter's
   *  spot. { box, from, until }, until when it is next picked up; null with none there. */
  const underAt = (meter, t) => {
    const id = idOfProp(meter);
    for (const q of allProps()) {
      if (!isBox(q)) continue;
      const list = (movesOf.get(q) || []).slice().sort((a, b) => a.rec.t0 - b.rec.t0), done = list.filter((m) => m.rec.t1 <= t).pop();
      if (idOf(done ? done.rec.act.to : spec.props.find((d) => props[d.id] === q)?.at) !== id) continue;
      return { box: q, from: done ? done.rec.t1 : -Infinity, until: list.find((m) => m.rec.t0 >= (done ? done.rec.t1 : 0))?.rec.t0 ?? Infinity };
    }
    return null;
  };
  const ARM = 0.6;   // clock seconds the meter's arm takes down, and up again
  let places = null;   // [{ t, at: Map box → centre, lamps: Map lamp → { head, aim } }], by clock, once the acts are built
  const lightOf = (box, t) => {
    if (!places || !lamps.length) return 0;
    let k = 0;
    while (k < places.length - 1 && places[k + 1].t <= t) k++;
    const P = places[k], c = P.at.get(box);
    return c ? lamps.reduce((a, L) => a + lightAt({ ...L.beam, ...P.lamps.get(L), on: ownState(L, t).on }, c), 0) : 0;
  };
  const condOf = { temp: (box, t) => TH.tempAt(box, t), heated: (box, t) => TH.tempAt(box, t) >= HEATED_C, light: lightOf, lit: (box, t) => isLit(lightOf(box, t)) };
  const benchHas = (name) => (name === 'temp' || name === 'heated' ? sources.length > 0 : lamps.length > 0);
  rx = reactor({
    rules: rulesFor(spec),
    boxes: [...init.keys()], base: baseAt, flows: flows2, real, clockAt,
    version: benchV,
    temp: (box, t) => TH.tempAt(box, t), breaks: () => recs.flatMap((r) => [r.t0, r.t1]),
    triggers: (box) => [
      ...flows2.filter((f) => f.into === box).map((f) => ({ on: 'pour-in', t0: f.start, t1: f.rec.t1, u: f.rec.u })),   // until the pour is set down
      ...(events.get(box) || []).filter((e) => e.clip).map((e) => ({ on: e.clip, t0: e.rec.t0, t1: e.rec.t1, u: e.rec.u })),
    ],
    edges: (box, rule, lim) => [   // a condition from state changes at an act's edge; a temperature, where it crosses the test's range
      ...recs.flatMap((r) => [r.t0, r.t1]),
      ...Object.entries(rule.conditions || {}).flatMap(([name, test]) => (sources.length && (name === 'temp' || name === 'heated') && test.range ? [test.range.min, test.range.max].filter(Number.isFinite).flatMap((c) => TH.crossings(box, c, lim)) : [])),
    ],
    moments: (box) => [
      ...[...events.values()].flat().map((e) => e.t0),
      ...[...movesOf.values()].flat().filter((m) => m.into === box).map((m) => m.rec.t1),
    ],
    held: (box, t) => allProps().filter((p) => holds(box, p, t)), idOf: (p) => idOfProp(p),
    stays: () => allProps().filter((p) => p.egg).flatMap((p) => {
      const L = (movesOf.get(p) || []).slice().sort((a, b) => a.rec.t0 - b.rec.t0);
      const from = isBox(bornOn.get(p) || {}) ? [{ id: idOfProp(p), box: bornOn.get(p), t0: 0, t1: L[0]?.rec.t0 ?? null }] : [];
      return [...from, ...L.flatMap((m, i) => (m.into ? [{ id: idOfProp(p), box: m.into, t0: m.rec.t1, t1: L[i + 1]?.rec.t0 ?? null }] : []))];
    }),
    cond: (box, name, t) => {
      if (condOf[name] && benchHas(name)) return condOf[name](box, t);
      const st = JSON.parse(JSON.stringify(born.get(box) || {}));
      for (const e of events.get(box) || []) if (t >= e.t0) Object.assign(st, e.at(t, st));
      return name in st ? st[name] : labState(name, t);
    },
  });
  const setAt = (t) => { const C = contentsAt(t); for (const [p, c] of C) p.set({ contents: c }); [...volumes(t)].forEach(([l, v]) => (stackOf.has(l) ? null : l.setVolume(Math.max(0, v)))); };
  const stepEnd = (s) => {
    const tos = s.clicks ? s.clicks.map((c) => c[0]) : (s.run || []).filter((r) => r.to != null).map((r) => r.to);
    return tos.length ? tos[tos.length - 1] : null;
  };
  /* Measuring acts, checked as they are built. align: the measure it lays the tool along (its end
     pose is worked out once the bench is built, below); scoop: what it takes, from the source's
     contents as it starts; read: something with a display, or a ruler an align laid down; record:
     a reading before it and a column of the table. Pops align's target off pos. */
  const table = spec.table || null;
  function measure(verb, rest, pos, opts, t0) {
    if (verb === 'align') {
      const target = pos.pop(), tool = pos[0], what = rest.what ?? Object.keys(target.measures || {})[0], m = target.measures?.[what];
      if (!LAB.can(tool, 'scale')) throw new Error(`spec: align '${rest.obj}': not a scale tool (a ruler)`);
      if (!m) throw new Error(`spec: align to '${rest.to}': it offers no measure${rest.what ? ` '${rest.what}'` : ''} (${Object.keys(target.measures || {}).join(', ') || 'none'})`);
      const al = { target, tool, what, m, end: null };
      opts.to = () => al.end;
      return { al };
    }
    if (verb === 'scoop') {
      const [tool, src, dst] = pos;
      if (!LAB.can(tool, 'scoops')) throw new Error(`spec: scoop '${rest.obj}': not a scoop`);
      if (!(rest.g > 0)) throw new Error('spec: scoop needs g, the grams it carries');
      const moves = isBox(src) ? scoopOf(contentsAt(t0).get(src), rest.g) : {};
      const [key, mL] = Object.entries(moves)[0] || [];
      if (!key) throw new Error(`spec: scoop from '${rest.from}', which holds no powder then`);
      if (!isBox(dst)) throw new Error(`spec: scoop into '${rest.into}', which is not a container`);
      Object.assign(opts, { fill: clamp(mL / tool.capacity, 0.35, 1), color: linHex(substance(key).color) });
      return { scoop: { from: src, into: dst, moves } };
    }
    if (verb === 'read') {
      const p = pos[0];
      if (!p.reads && !recs.some((r) => r.al && r.al.tool === p)) throw new Error(`spec: read '${rest.obj}': it has no display, and no align before it laid it against anything`);
      return null;
    }
    if (verb === 'record') {
      const read = recs.filter((r) => r.verb === 'read' && r.t1 <= t0 + 1e-9).pop();
      if (!read) throw new Error(`spec: record '${rest.obj}' before any read`);
      const col = table && (table.columns || []).find((c) => c.id === rest.column);
      if (!col || col.calc || col.of) throw new Error(`spec: record into '${rest.column}': ${!table ? 'the spec has no table' : col?.of ? 'a setup column fills itself' : col ? 'a derived column fills itself' : 'no such column'}`);
      return { reads: read };
    }
    return null;
  }
  /** A scoop as a flow: its load leaves the bowl, at a steady rate, as it rolls over. */
  const scoopFlow = (rec) => {
    const [u0, u1] = rec.v.powder.over, raw = (t) => clamp((rec.u(t) - u0) / (u1 - u0));
    const f = { from: rec.scoop.from, into: rec.scoop.into, moves: rec.scoop.moves, rec, raw, k: raw };
    return Object.defineProperties(f, { start: { get: () => lerp(rec.t0, rec.t1, u0) }, end: { get: () => lerp(rec.t0, rec.t1, u1) } });
  };
  /* A balance weighs what rests on it; a sample already read is put back as the next lands
     (lab/ledger.js putBack, which lab/gen/replay.js runs too). */
  const homeOf = new Map();   // prop → its last place off a balance
  for (const d of spec.props) { const h = placed[d.id] ?? d.at; if (h != null) homeOf.set(d.id, h); }
  const clearPans = putBack({
    weighs: (id) => !!props[id]?.behaviours?.includes('weighs'),
    holdsSample: (id) => isBox(props[id]) || !!props[id]?.anchors?.floor,
    home: homeOf,
  });
  /* A weigh written out as the acts it stands for, a scoop past one heaped load as several trips,
     and a pipette's drops past its bulb as several draws (lab/ledger.js expand, which lab/gen/replay.js runs too). */
  const expandActs = expand({
    heaped: (tool, jar) => {
      const sc = props[tool], src = props[jar];
      const [key] = sc?.capacity && isBox(src) ? Object.keys(scoopOf(contentsAt(clock).get(src), 1)) : [];
      return key ? sc.capacity * substance(key).density : 0;
    },
    home: (id) => homeOf.get(id) ?? (() => { const b = bornBox.get(props[id]); return [(b.min.x + b.max.x) / 2, 0, (b.min.z + b.max.z) / 2]; })(),
    bulb: (id) => (props[id]?.capacity ? { capacity: props[id].capacity, drop: props[id].dropML } : null),
  });
  /* Landing (layout.js land): a sample carried into or onto something rests by the centre of its
     own base, inside a container's wall or on a surface, clear of what already rests there. A bare
     anchor of a prop that holds things ('b0.floor', 'b0', 'balance.pan', 'tile.top') lands in
     every spec; a generated spec (layout) also lands every other point a move or bore aims at,
     on the surface under it, else the bench. A point with live, rest or level is the author's own
     pose, and so, outside a generated spec, is one with add, ry or rot. */
  /** Inner radius at the floor: the prop's own, else on a generated bench its liquid's wall a
   *  little above the floor (a cup, a reagent bottle, a bag declare none). */
  const innerR = (h) => (h.radius > 0 ? h.radius : spec.layout && h.liquid?.radiusAt ? h.liquid.radiusAt((h.anchors?.floor?.y ?? 0) + 0.3) || 0 : 0);
  const walled = (h) => innerR(h) > 0 && (isBox(h) || !!h.anchors?.floor);
  const flats = new Map();
  const flatTop = (h) => { if (!flats.has(h)) flats.set(h, !!h.anchors?.pan || (!!h.anchors?.top && boxIn(space(h)).getSize(new THREE.Vector3()).y <= 2) || (!!h.caps?.includes('heats') && !walled(h))); return flats.get(h); };   // a hot plate's top, an incubator's shelf
  const benchProps = new Set(spec.props.filter((d) => d.prop === 'bench').map((d) => props[d.id]));
  const bornBox = new Map(allProps().map((q) => [q, boxIn(q.group, root)]));
  const landings = [];   // { q, on: the Object3D it rests in, rect there, t1, until }
  const firstMove = new Map();   // prop → the clock its first move or bore starts
  const leave = (q, t0) => { for (const l of landings) if (l.q === q && l.until == null) l.until = t0; if (!firstMove.has(q)) firstMove.set(q, t0); };
  const rectIn = (b, frame) => {   // a world box's footprint in frame's space
    const xs = [], zs = [], v = new THREE.Vector3();
    for (const x of [b.min.x, b.max.x]) for (const z of [b.min.z, b.max.z]) { frame.worldToLocal(v.set(x, b.min.y, z)); xs.push(v.x); zs.push(v.z); }
    return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
  };
  /** Footprints of what rests in frame at t0, self aside. */
  /* What a prop stands on the bench with: its box, or for a lamp or a pH meter the parts that touch the
     bench, so a sample can be set in its beam or under its electrode. */
  const footOf = (q) => {
    if (!q.caps?.includes('lights') && !q.spot) return bornBox.get(q);
    const b = new THREE.Box3(), mb = new THREE.Box3(), floor = bornBox.get(q).min.y + 0.5;
    q.group.traverse((o) => { if (o.isMesh && o.geometry && !o.userData.noHL) { mb.setFromObject(o); if (mb.min.y < floor) b.union(mb); } });
    return b.isEmpty() ? bornBox.get(q) : b;
  };
  const occupants = (frame, t0, self) => {
    const out = [];
    for (const q of allProps()) {
      if (q === self || q.group === frame || benchProps.has(q)) continue;
      const mine = landings.filter((l) => l.q === q && l.t1 <= t0 + 1e-9).pop();
      if (mine) { if (mine.on === frame && !(mine.until != null && mine.until <= t0)) out.push(mine.rect); continue; }
      if ((firstMove.get(q) ?? Infinity) <= t0 || !q.group.visible) continue;
      const on = bornOn.get(q);
      if (on ? space(on) === frame : frame === root && q.group.parent === root) { const b = footOf(q); out.push([...rectIn(b, frame), b.max.y - b.min.y]); }
    }
    return out;
  };
  /** The surface or container under a world point: the highest whose footprint holds it. */
  const surfaceUnder = (w, self) => {
    let best = null;
    for (const h of allProps()) {
      if (h === self || benchProps.has(h) || !(walled(h) || flatTop(h)) || h.behaviours?.some((b) => b === 'forms' || b === 'becomes')) continue;
      const b = bornBox.get(h);
      if (w.x > b.min.x && w.x < b.max.x && w.z > b.min.z && w.z < b.max.z && (!best || b.max.y > bornBox.get(best).max.y)) best = h;
    }
    return best;
  };
  /** The sample's box in its own space, at its state at t (the cut a move comes after). */
  const sampleBox = (q, t, then = null) => {
    if (!q.set || !born.has(q)) return boxIn(q.group, q.group);
    const st = JSON.parse(JSON.stringify(born.get(q)));
    for (const e of [...(events.get(q) || [])].sort((a, b) => a.t0 - b.t0)) if (e.t0 <= t) Object.assign(st, e.at(t, st));
    if (then) Object.assign(st, then(st));
    q.set(st);
    const b = boxIn(q.group, q.group);
    q.set(JSON.parse(JSON.stringify(born.get(q))));
    return b;
  };
  /** Where self comes to rest when carried to ref at t0: { host (a prop, or null: the bench), frame,
   *  rect, pose: { pos, quat } in bench space, rim: world y a carry must clear }, or null to go as the
   *  point says. */
  function landing(self, ref, t0, then = null) {
    if (!self || ref == null || ref.isVector3 || ref.live || ref.rest != null || ref.level != null) return null;
    const named = typeof ref === 'string' || typeof ref?.at === 'string' ? hostOf(ref) : null;
    const anchor = (typeof ref === 'string' ? ref : typeof ref.at === 'string' ? ref.at : '').split('.')[1];
    /* a rack's hole or a float's slot: stood upright in it (holeAt), the rack its holder */
    const rack = props[idOf(typeof ref === 'string' ? ref : ref.at)], standAt = rack && holeAt(rack, anchor);
    if (standAt) {
      const frame = space(rack);
      frame.updateWorldMatrix(true, false);
      const box = sampleBox(self, t0, then);
      const pos = frame.localToWorld(standAt.clone()).add(new THREE.Vector3(0, -box.min.y, 0));
      // its footprint in the rack's space, so what lands on the rack next steers round it
      const rect = [standAt.x + box.min.x, standAt.z + box.min.z, standAt.x + box.max.x, standAt.z + box.max.z];
      return { host: rack, frame, rect, rim: frame.localToWorld(rack.anchors[anchor].clone()).y, size: box.getSize(new THREE.Vector3()), pose: { pos, quat: frame.getWorldQuaternion(new THREE.Quaternion()) } };
    }
    let host = null, want = null;
    if (!spec.layout) {
      if (!named || ref.add || ref.ry != null || ref.rot) return null;
      host = named;
    } else if (named && (walled(named) || flatTop(named))) {
      host = named;
      if (ref.add) want = point(ref, self);
    } else {
      want = point(ref, self);
      host = surfaceUnder(want, self);
    }
    const frame = host ? space(host) : root;
    frame.updateWorldMatrix(true, false);
    const turn = spec.layout ? turnOf(ref) : null;
    let box = sampleBox(self, t0, then);
    if (turn) box = box.clone().applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(turn));
    const b = [box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z];
    let H, rim = null;
    if (host && walled(host)) {
      const fl = host.anchors.floor || V0, wall = host.profile;
      const lift = wall ? (r) => { for (let i = 1; i < wall.length; i++) if (wall[i][0] >= r) { const [r0, y0] = wall[i - 1], [r1, y1] = wall[i]; return Math.max(0, lerp(y0, y1, r1 > r0 ? clamp((r - r0) / (r1 - r0)) : 1) - fl.y); } return 0; } : null;
      H = { kind: 'round', axis: [fl.x, fl.z], floor: fl.y, radius: innerR(host), lift };
      rim = frame.localToWorld((host.anchors.top || fl).clone()).y;
    } else if (host) {
      const name = ['pan', 'top', 'floor'].includes(anchor) ? anchor : ['top', 'pan', 'floor'].find((k) => host.anchors[k]);
      const area = name === 'pan' && host.pan ? boxIn(host.pan, frame) : boxIn(host.group, frame);
      H = { kind: 'flat', y: host.anchors[name].y, area: [area.min.x, area.min.z, area.max.x, area.max.z] };
    } else H = { kind: 'flat', y: 0, area: BENCH };
    const w = want ? frame.worldToLocal(want.clone()) : null;
    const L = land({ box: b }, H, { want: w && H.kind === 'flat' ? [w.x, w.z] : null, occupants: rack?.spot && anchor === 'under' ? [] : occupants(frame, t0, self) });   // under an electrode it stands exactly there
    const quat = frame.getWorldQuaternion(new THREE.Quaternion())
      .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), L.tilt))
      .multiply(new THREE.Quaternion().setFromAxisAngle(UP, L.yaw));
    if (turn) quat.multiply(turn);
    return { host, frame, rect: L.rect, rim, size: box.getSize(new THREE.Vector3()), pose: { pos: frame.localToWorld(new THREE.Vector3(...L.pos)), quat } };
  }
  /** The bench as the acts built so far leave it at t0. */
  const poseBench = (t0) => {
    for (const list of [...chains.values()].sort((x, y) => x.some((r) => r.late) - y.some((r) => r.late))) {
      let i = -1;
      while (i < list.length - 1 && t0 >= list[i + 1].t0) i++;
      for (let k = list.length - 1; k > i; k--) list[k].v.pose(0);
      for (let k = 0; k <= i; k++) list[k].v.pose(k < i ? 1 : list[k].u(t0));
    }
  };
  const restsIn = (q, t0) => { const l = landings.filter((x) => x.q === q && x.t1 <= t0 + 1e-9).pop(); return l && !(l.until != null && l.until <= t0) ? l : null; };
  /* The hand verbs (pipette, drops, mix, fit, label): each checked against the bench as its start
     leaves it (what a container holds, whether it is stoppered or shut), its options worked out from
     there (points over and in each mouth, the colour drawn), and, once the act has its clock, what it
     moves in the ledger or sets on a prop. A pipette or a dropper's load leaves the source as it is
     drawn and reaches the target as it is dispensed, so a µL is in the tip, in neither, between. */
  const stateNow = (p, t) => {
    const st = JSON.parse(JSON.stringify(born.get(p) || {}));
    for (const e of [...(events.get(p) || [])].sort((a, b) => a.t0 - b.t0)) if (t >= e.t0) Object.assign(st, e.at(t, st));
    return st;
  };
  const shut = (p, t) => { const st = stateNow(p, t); return st.closed > 0.5 || st.sealed > 0.5 || ('open' in st && st.open < 0.5); };
  const worldAt = (p, a) => { space(p).updateWorldMatrix(true, false); return space(p).localToWorld(a.clone()); };
  /** A vessel's mouth, floor and liquid surface, world, as the levels stand (setAt the act's start first). */
  const levelsOf = (p, t) => {
    const mouth = worldAt(p, LAB.mouthOf(p)), floor = p.anchors.floor ? worldAt(p, p.anchors.floor).y : mouth.y - 2;
    const wet = isBox(p) ? liquidML(contentsAt(t).get(p)) > 0 : (p.liquid?.volume ?? 0) > 0;
    return { mouth, floor, surf: wet && p.liquid?.surfaceY ? Math.max(floor, p.liquid.surfaceY()) : floor };
  };
  const colorOf = (p, t) => (isBox(p) && liquidML(contentsAt(t).get(p)) > 0 ? streamColor(contentsAt(t).get(p)) : p.liquid?.mesh?.material.color.getHex() ?? 0x5aa9e6);
  /** A stretch [u0, u1] of an act as a flow's clock: k(t) 0..1 across it (or kU(u), the verb's own). */
  const stretch = (rec, [u0, u1], kU = null) => {
    const raw = (t) => (kU ? kU(rec.u(t)) : clamp((rec.u(t) - u0) / (u1 - u0)));
    return Object.defineProperties({ rec, raw, k: raw }, { start: { get: () => lerp(rec.t0, rec.t1, u0) }, end: { get: () => lerp(rec.t0, rec.t1, u1) } });
  };
  /** mL of src's mix, as it holds it at t. */
  const mixOf = (src, t, mL) => {
    const c = contentsAt(t + AFTER).get(src) || {}, L = liquidML(c), k = L > 0 ? mL / L : 0;
    return Object.fromEntries(Object.entries(c).filter(([, v]) => v > 0).map(([s, v]) => [s, v * k]));
  };
  /** mL out of from over `out` and into `into` over `inn` (a stretch, or [u0, u1, kU]): from's mix,
   *  or `what` when it holds no contents. */
  const carryLiquid = (rec, from, into, mL, out, inn, what = 'water') => {
    const src = isBox(from) ? from : null, dst = isBox(into) ? into : null;
    const leave = stretch(rec, out);
    const moves = src ? mixOf(src, leave.start, mL) : { [what]: mL };
    if (src) flows2.push(Object.assign(leave, { from: src, into: null, moves }));
    if (dst) flows2.push(Object.assign(stretch(rec, inn.slice(0, 2), inn[2] || null), { from: null, into: dst, moves }));
  };
  const enough = (verb, ref, p, mL, t) => {
    if (!isBox(p)) return;
    const has = liquidML(contentsAt(t).get(p));
    if (has < mL - 1e-9) throw new Error(`spec: ${verb} from '${ref}', which holds ${round(has, 3)} mL then, not the ${round(mL, 3)} mL taken`);
  };
  const unstoppered = (verb, role, ref, p, t) => { if (isBox(p) && stateNow(p, t).closed > 0.5) throw new Error(`spec: ${verb} ${role} '${ref}': it is stoppered then; fit it off first`); };
  const tipsTaken = new Map();   // tip box → tips taken so far, in act order
  const films = [];   // { host, kind, g }: film over a mouth, shown from the host's closed state
  const filmOver = (box, F) => {
    let f = films.find((x) => x.host === box && x.kind === F.kind);
    if (f) return f;
    const r = (box.outerRadius ?? box.radius + 0.15) + 0.2, m = mat.make.standard({ color: linHex(F.color), roughness: 0.5, transparent: F.opacity < 1, opacity: F.opacity, side: THREE.DoubleSide });
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.04, 40), m), skirt = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.02, r + 0.02, 1, 40, 1, true), m);
    cap.renderOrder = skirt.renderOrder = 4;
    skirt.position.y = -0.5;
    const g = new THREE.Group();
    g.add(cap, skirt);
    g.position.copy(box.anchors.top).add(new THREE.Vector3(0, 0.03, 0));
    g.visible = false;
    space(box).add(g);
    f = { host: box, kind: F.kind, g, skirt };
    films.push(f);
    return f;
  };
  const balloonsOn = new Map();   // balloon → its fit acts in order: { box, rec, off }
  const balloonHome = new Map();   // balloon → { pos, quat } on the bench before it was first fitted
  /** What a balloon has caught by t: { mL, g }, from when it closed over a mouth until it is taken off. */
  const caughtIn = (p, t) => {
    let on = null, end = t;
    for (const f of balloonsOn.get(p) || []) {
      if (f.off) { if (on && f.rec.t0 <= t) end = f.rec.t0; } else if (f.rec.edge('press')[1] <= t) { on = f; end = t; }
    }
    return on ? caught(occs, on.box, on.rec.edge('press')[1], end) : { mL: 0, g: 0 };
  };
  /** The stopper sizes whose taper takes a neck of inner radius r. */
  const stoppersFor = (r) => Object.entries(LAB.STOPPER_SIZES).filter(([, [t, b]]) => b / 20 < r && r < t / 20).map(([n]) => '#' + n);
  const HANDS = {
    pipette(rest, [pip, src, dst], opts, t0) {
      const uL = rest.uL ?? (rest.mL != null ? rest.mL * 1000 : null);
      if (!(uL > 0)) throw new Error(`spec: pipette '${rest.obj}' needs uL, the µL it moves`);
      if (pip.min != null && (uL < pip.min - 1e-9 || uL > pip.max + 1e-9)) {
        const fits = Object.entries(LAB.PIPETTE_RANGES).filter(([, [a, b]]) => uL >= a && uL <= b).map(([k]) => k);
        throw new Error(`spec: pipette '${rest.obj}' is a ${pip.size}, set from ${pip.min} to ${pip.max} µL, not ${uL}${fits.length ? `; a ${fits.join(' or ')} sets it (opts { size: '${fits[fits.length - 1]}' })` : ''}`);
      }
      for (const [r, p] of [['from', src], ['into', dst]]) { if (!p || !p.liquid) throw new Error(`spec: pipette ${r} '${rest[r]}': it holds no liquid`); unstoppered('pipette', r, rest[r], p, t0); }
      const mL = uL / 1000;
      enough('pipette', rest.from, src, mL, t0);
      setAt(t0);
      const a = levelsOf(src, t0), b = levelsOf(dst, t0), V = (x, y, z) => new THREE.Vector3(x, y, z);
      Object.assign(opts, {
        volume: uL,
        from: { above: a.mouth.clone().add(V(0, 1.5, 0)), into: V(a.mouth.x, clamp(a.surf - 0.3, a.floor + 0.15, a.mouth.y), a.mouth.z), color: colorOf(src, t0) },
        to: { above: b.mouth.clone().add(V(0, 2, 0)), into: V(b.mouth.x, clamp(b.surf + 0.3, b.floor + 0.2, b.mouth.y - 0.2), b.mouth.z) },
      });
      if (opts.tips) {
        const box = opts.tips, i = tipsTaken.get(box) || 0;
        if (!box.tips || !box.tips[i]) throw new Error(`spec: pipette tips '${rest.tips}': ${box.tips ? 'no tips left' : 'not a tip box'}`);
        tipsTaken.set(box, i + 1);
        if (!(chains.get(pip.group) || []).length) pip.setTip(false);   // its first transfer starts bare
        opts.tip = { at: worldAt(box, box.tips[i]), onSeat: (on) => box.setTaken?.(i + (on ? 1 : 0)) };
      }
      if (opts.bin) {
        const bin = opts.bin, top = worldAt(bin, bin.anchors.top || bin.anchors.mouth || new THREE.Vector3());
        opts.eject = { parent: root, over: top.clone().add(V(0, 4, 0)), floor: bin.anchors.floor ? worldAt(bin, bin.anchors.floor) : top.clone().setY(1), within: 1.5 };
      }
      return (rec) => carryLiquid(rec, src, dst, mL, rec.v.drawn, rec.v.blown);
    },
    drops(rest, [tool, dst], opts, t0) {
      if (!dst || !dst.liquid) throw new Error(`spec: drops into '${rest.into}': it holds no liquid`);
      unstoppered('drops', 'into', rest.into, dst, t0);
      const { n, mL } = dropsOf(rest, tool.dropML ?? DROP_ML), from = opts.from || null;
      if (!(n > 0)) throw new Error(`spec: drops '${rest.obj}' needs n (drops) or mL`);
      const src = from || (isBox(tool) ? tool : null);
      if (!tool.dropper && !src) throw new Error(`spec: drops '${rest.obj}': a transfer pipette draws first: give from, the container it draws from`);
      if (from) {
        if (!from.liquid) throw new Error(`spec: drops from '${rest.from}': it holds no liquid`);
        unstoppered('drops', 'from', rest.from, from, t0);
        if (tool.capacity && mL > tool.capacity * 1.001) throw new Error(`spec: drops '${rest.obj}' draws ${round(mL, 2)} mL, more than its ${tool.capacity} mL bulb`);
      }
      if (src) enough('drops', rest.from ?? rest.obj, src, mL, t0);
      setAt(t0);
      const b = levelsOf(dst, t0), color = src ? colorOf(src, t0) : linHex(substance(rest.substance || 'water').color);
      const toY = () => { const wet = dst.liquid.surfaceY && (isBox(dst) ? liquidML(dst.state.contents) > 0 : (dst.liquid.volume ?? 0) > 0); return wet ? Math.max(b.floor, dst.liquid.surfaceY()) : b.floor; };
      Object.assign(opts, { at: { at: b.mouth.clone().add(new THREE.Vector3(0, 1.6, 0)), toY, n: Math.min(n, DROPS_SHOWN) }, material: mat.make.liquid(color, 0.85) });
      if (tool.dropper) Object.assign(opts, { move: tool.dropper, lift: { parent: root, up: 6 }, idle: 0, charge: 0.8, fill: (f) => tool.setFill(f) });
      else {
        opts.lift = { parent: root, up: 3 };
        if (from) { const a = levelsOf(from, t0); opts.draw = { above: a.mouth.clone().add(new THREE.Vector3(0, 1.5, 0)), into: new THREE.Vector3(a.mouth.x, clamp(a.surf - 0.5, a.floor + 0.15, a.mouth.y), a.mouth.z) }; }
        const cap = tool.capacity || 3;
        opts.fill = tool.setFill ? (f) => tool.setFill((mL / cap) * f, color) : tool.setVolume ? (f) => { tool.setColor?.(color); tool.setVolume(mL * f); } : null;
      }
      return (rec) => {
        const v = rec.v, d = v.stages.draw, s = v.stages.drops;
        carryLiquid(rec, src, dst, mL, d || [s[0], s[0] + 1e-6], [s[0], Math.min(1, s[1] + 0.15), v.landed], rest.substance || 'water');
      };
    },
    mix(rest, [box], opts, t0) {
      if (!isBox(box)) throw new Error(`spec: mix '${rest.obj}': not a container`);
      const how = rest.how ?? 'shake';
      if (!LAB.MIX_HOW.includes(how)) throw new Error(`spec: mix how is ${LAB.MIX_HOW.join(', ')}, not '${how}'`);
      if ((how === 'invert' || how === 'shake') && !shut(box, t0)) throw new Error(`spec: mix '${rest.obj}' (${how}): it is open then; fit a stopper or film, or close its cap, first`);
      return (rec) => {
        const [a0, a1] = rec.v.agitate, u = (t) => clamp((rec.u(t) - a0) / (a1 - a0));
        // under way from the moment it is picked up, worked up to 1 across the strokes
        eventsOf(box).push({ t0: rec.t0, rec, u, ...(how === 'shake' ? { clip: 'shake' } : {}), at: (t, st) => ({ mixed: Math.max(st.mixed || 0, MIXING + (1 - MIXING) * u(t)) }) });
      };
    },
    fit(rest, [fitting, box], opts, t0) {
      if (!isBox(box) || !box.anchors.top) throw new Error(`spec: fit into '${rest.into}': not a container with a mouth`);
      const film = LAB.can(fitting, 'film'), off = !!rest.off, balloon = LAB.can(fitting, 'balloon'), kind = film ? fitting.sealer.kind : balloon ? 'balloon' : 'stopper';
      if (!film && !balloon && !LAB.can(fitting, 'stopper')) throw new Error(`spec: fit '${rest.obj}': not a stopper, parafilm, tape or balloon`);
      if ('open' in (born.get(box) || {})) throw new Error(`spec: fit into '${rest.into}': it has its own cap; close it (lid)`);
      const st = stateNow(box, t0);
      if (!off && st.closed > 0.5) throw new Error(`spec: fit into '${rest.into}': it is closed already (${st.fitting})`);
      if (off && !(st.closed > 0.5 && st.fitting === kind)) throw new Error(`spec: fit off '${rest.into}': no ${kind} on it then`);
      const rim = box.outerRadius;
      if (balloon) {
        const S = fitting.stretches, sp = space(box);
        if (!(rim >= S.min && rim <= S.max)) throw new Error(`spec: fit '${rest.obj}' into '${rest.into}': a balloon's neck goes over a round mouth ${round(2 * S.min, 1)} to ${round(2 * S.max, 1)} cm across, a bottle's, flask's or test tube's${rim > 0 ? `, not one ${round(2 * rim, 1)} cm across` : ''}`);
        const worn = (balloonsOn.get(fitting) || []).slice(-1)[0];
        if (!off && worn && !worn.off) throw new Error(`spec: fit '${rest.obj}' into '${rest.into}': it is on another container already`);
        sp.updateWorldMatrix(true, false);
        const g = fitting.group;
        if (off) {   // back where it was picked up, which the layout keeps clear
          const home = balloonHome.get(fitting) || { pos: worldAt(box, new THREE.Vector3()).add(new THREE.Vector3(4.5, 0, 8)).setY(0.12), quat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -Math.PI / 2)) };
          Object.assign(opts, { to: home, into: root });
        } else {
          g.updateWorldMatrix(true, false);
          if (!balloonHome.has(fitting)) balloonHome.set(fitting, { pos: g.getWorldPosition(new THREE.Vector3()), quat: g.getWorldQuaternion(new THREE.Quaternion()) });
          Object.assign(opts, { seat: { pos: worldAt(box, box.anchors.top), quat: sp.getWorldQuaternion(new THREE.Quaternion()) }, into: sp });
        }
      } else if (!film) {
        const r = box.radius, y = r > 0 ? fitting.seatY(r) : null;
        if (y == null) {
          const ok = r > 0 ? stoppersFor(r) : [];
          throw new Error(`spec: fit '${rest.obj}' (stopper #${fitting.number}) into '${rest.into}': ${!(r > 0) ? 'its mouth has no inner radius' : `its ${round(20 * r, 0)} mm neck takes ${ok.length ? `${ok.join(' or ')} (opts { number: ${ok[ok.length - 1].slice(1)} })` : 'no stopper'}`}`);
        }
        const sp = space(box);
        sp.updateWorldMatrix(true, false);
        if (off) {
          const at = worldAt(box, new THREE.Vector3()).add(new THREE.Vector3(4.5, 0, 2));
          Object.assign(opts, { to: { pos: at.setY(0.05), quat: new THREE.Quaternion() }, into: root });
        } else {
          Object.assign(opts, { seat: { pos: worldAt(box, box.anchors.top.clone().sub(new THREE.Vector3(0, y, 0))), quat: sp.getWorldQuaternion(new THREE.Quaternion()) }, into: sp });
        }
      } else if (!off) filmOver(box, fitting.sealer);
      return (rec) => {
        const [c0, c1] = rec.v.closes, u = (t) => clamp((rec.u(t) - c0) / (c1 - c0));
        eventsOf(box).push({ get t0() { return lerp(rec.t0, rec.t1, c0); }, rec, at: (t, s) => (off ? { closed: Math.min(s.closed ?? 1, 1 - u(t)), ...(u(t) >= 1 ? { fitting: '' } : {}) } : { closed: u(t), fitting: kind }) });
        if (balloon) {
          if (!balloonsOn.has(fitting)) balloonsOn.set(fitting, []);
          balloonsOn.get(fitting).push({ box, rec, off });
          eventsOf(fitting).push({ get t0() { return lerp(rec.t0, rec.t1, c0); }, rec, at: (t) => ({ rim, fitted: off ? 1 - u(t) : u(t) }) });
        }
        if (!film) { if (!movesOf.has(fitting)) movesOf.set(fitting, []); movesOf.get(fitting).push({ into: null, on: off ? null : box, rec }); }
      };
    },
    label(rest, [marker, host], opts, t0) {
      if (!LAB.can(marker, 'marks')) throw new Error(`spec: label '${rest.obj}': not a marker`);
      if (!LAB.can(host, 'labels')) throw new Error(`spec: label on '${rest.on}': it takes no label`);
      const text = String(rest.text ?? '').trim();
      if (!text || text.length > LABEL_MAX) throw new Error(`spec: label needs text, 1 to ${LABEL_MAX} characters`);
      const at = worldAt(host, host.anchors.label), mid = worldAt(host, new THREE.Vector3(0, host.anchors.label.y, 0));
      Object.assign(opts, { at, normal: at.clone().sub(mid).setY(0), w: clamp(0.22 * text.length, 0.4, 1.6) });
      return (rec) => {
        const [w0, w1] = rec.v.writes, u = (t) => clamp((rec.u(t) - w0) / (w1 - w0));
        eventsOf(host).push({ get t0() { return lerp(rec.t0, rec.t1, w0); }, rec, at: (t) => { const k = Math.ceil(u(t) * text.length - 1e-9); return k > 0 ? { label: text.slice(0, k), ink: marker.ink } : {}; } });
      };
    },
  };


  let clock = 0;
  /* An act repeating one earlier in its step, or in the steps before it in the same phase (the
     second of six cores weighed, one core per step or all in one), plays faster each time, down to
     a floor: the first shows how, the rest keep the procedure moving. An act's own len is kept, and
     a read is not paced: it is the beat Watch frames the reading for (readHold). */
  const seen = new Map();
  const phaseOf = (id) => (spec.phases || []).findIndex((p) => p.steps.includes(id));
  let lastPhase = -1;
  /* each step's acts with their put-backs, built as the loop reaches it (a put-back reads where an
     earlier step left a core); a step not reached yet is read as written, its first act unchanged */
  const stepActs = [], chainHome = new Map();
  /** The act just before or after acts[ai] of step si, across a step boundary within one phase. */
  const beside = (si, ai, d) => {
    const own = stepActs[si][ai + d];
    if (own || (d > 0 ? ai < stepActs[si].length - 1 : ai > 0)) return own;
    const sj = si + d, other = stepActs[sj] ?? spec.steps[sj]?.acts;
    if (!other?.length || phaseOf(spec.steps[sj].id) !== phaseOf(spec.steps[si].id)) return undefined;
    return d > 0 ? other[0] : other[other.length - 1];
  };
  for (const [si, s] of spec.steps.entries()) {
    const s0 = clock, given = stepEnd(s);
    const ph = phaseOf(s.id);
    if (ph < 0 || ph !== lastPhase) seen.clear();
    lastPhase = ph;
    let prev = null, end = s0, timed = null;
    const lapsed = [];   // the step's lapses: the first is the wait Watch holds on, the card shows the one under way
    const ids = new Set(), mine = {};
    const paceOf = (a) => {
      if (a.len != null || a.verb === 'lapse' || a.verb === 'read') return 1;
      const kind = (spec.props.find((d) => d.id === (typeof a.obj === 'string' ? a.obj : null)) || {}).prop;
      const key = `${a.verb}:${kind}`, n = seen.get(key) || 0;
      seen.set(key, n + 1);
      return Math.max(0.3, 0.5 ** n);
    };
    const acts = stepActs[si] = clearPans(expandActs(s.acts || []));
    for (const [ai, a] of acts.entries()) {
      const { name, verb, ...rest } = a;
      const pace = paceOf(a);
      /* A tool going straight on to the same act again (the next core bored, the next cup stirred,
         the bottle on to the next tube) chains: it skips its trip home, and the last one goes back to
         where the first began. A chained pour keeps its cap off until the last. The chain runs on
         into the next step of the same phase (one scoop per step): the tool waits where it stopped. */
      const next = beside(si, ai, 1), prevAct = beside(si, ai, -1);
      const chained = (x) => x && x.verb === verb && x.obj === rest.obj && x.back == null;
      const link = CHAINS[verb] && rest.back == null && typeof rest.obj === 'string' ? (chained(prevAct) ? (chained(next) ? 'mid' : 'last') : chained(next) ? 'first' : null) : null;
      if (link === 'first' || link === 'mid') rest.back = false;
      if (link && verb === 'pour') rest.close = link === 'last';
      if (!VERBS[verb]) throw new Error(`spec: no verb '${verb}'`);
      const ref = (nm) => { const r = byName[nm]; if (!r) throw new Error(`spec: no earlier act '${nm}'`); return r; };
      let t0 = a.span ? a.span[0] : a.with ? ref(a.with).t0 : (a.start != null ? s0 + a.start : a.after ? ref(a.after).t1 : prev ? prev.t1 : s0) + (a.delay || 0);
      const roles = ROLES[verb] || ['obj'];
      if (verb !== 'record') for (const r of [...roles, 'to', ...PROP_OPTS]) { const id = idOf(rest[r]); if (id && props[id]) ids.add(id); }
      if (verb === 'lapse' && clockFor(waitSecs(rest) ?? 0) !== 'timer') { const c = clockId(spec, rest); if (c && props[c]) ids.add(c); }   // a wait of days frames its calendar
      /* A transfer out of a vessel this step fills runs as it fills, unless the act times itself:
         from a quarter of the way into the fill (the filter wets first) to past its end. */
      const fill = verb === 'transfer' && !TIMING.some((k) => a[k] != null) && rest.from
        ? flows2.filter((f) => f.into === objOf(idOf(rest.from)) && f.rec.t0 >= s0).pop() : null;
      if (fill) t0 = lerp(fill.start, fill.end, 0.25);
      const self = rest.obj ? objOf(rest.obj) : null;
      /* A generated lab's bore with no `to` pushes its core out beside the specimen, landing clear of
         the cores already there, and that is where a put-back returns it. */
      if (verb === 'bore' && spec.layout && rest.core && rest.to == null && rest.into) {
        const b = bornBox.get(objOf(idOf(rest.into)));
        rest.to = [b.max.x + 3.5, 0, (b.min.z + b.max.z) / 2];
        homeOf.set(rest.core, rest.to);
      }
      let live = false;
      const asPoint = (k, v) => {
        const at = () => (POSES.includes(k) && turnOf(v) ? { pos: point(v, self), quat: turnOf(v) } : point(v, self));
        if (v && v.live) { live = true; return at; }
        return at();
      };
      const pos = roles.map((r) => {
        if (verb === 'lapse' && rest[r] == null) return null;   // the whole bench
        if (PROP_ROLES.includes(verb)) return objOf(rest[r]);
        if (verb === 'attach' && r === 'to') return null;
        if (LIQUID_ROLES.includes(r)) return vessel(rest[r]);
        return POSES.includes(r) || POINTS.includes(r) ? asPoint(r, rest[r]) : objOf(rest[r]);
      });
      const opts = {};
      for (const [k, v] of Object.entries(rest)) {
        if (roles.includes(k) || TIMING.includes(k) || ['stream', 'bubbles', 'drips', 'substance', 'onto'].includes(k)) continue;
        if (PROP_OPTS.includes(k)) opts[k] = objOf(v);
        else if (verb === 'run' && k === 'to') opts[k] = v;   // a setting (°C), not a place
        else if (POSES.includes(k) || POINTS.includes(k)) opts[k] = asPoint(k, v);
        else if (VECTORS.includes(k) && Array.isArray(v)) opts[k] = vec(v);
        else if (/^ease$|Ease$/.test(k) && typeof v === 'string') opts[k] = EASE[v];
        else opts[k] = v;
      }
      if (verb === 'attach') {   // to: 'id.anchor', held in that prop's own space
        const [id, anchor] = rest.to.split('.'), host = objOf(id);
        pos[1] = space(host);
        if (anchor) opts.at = host.anchors[anchor];
        const at = spec.layout && holeAt(host, anchor);
        if (at) opts.at = at;   // in the hole, on the tier the rack's holes[] says
      }
      /* A tool put into a vessel (stir, dip) goes in below its liquid whichever anchor names it (a
         model writes "beaker.mouth" as it would for a pour), a stir circles inside the walls, and a
         tool lying on the bench turns tip-down to go in. */
      const atId = typeof rest.at === 'string' ? idOf(rest.at) : typeof rest.at?.at === 'string' ? idOf(rest.at.at) : null;
      if (spec.layout && (verb === 'stir' || verb === 'dip') && atId && props[atId] && walled(objOf(atId))) {
        const host = objOf(atId), sp = space(host), exact = typeof rest.at !== 'string';   // a level or offset given: its height stands
        setAt(t0);
        sp.updateWorldMatrix(true, false);
        const fl = sp.localToWorld((host.anchors.floor || new THREE.Vector3()).clone());
        const topY = sp.localToWorld((host.anchors.top || host.anchors.mouth || host.anchors.floor).clone()).y;
        const sy = host.liquid?.surfaceY ? host.liquid.surfaceY() : null, wet = sy != null && sy > fl.y + 0.3;
        const y = verb === 'stir' ? (wet ? Math.min(fl.y + 0.5, sy - 0.2) : fl.y + 0.4) : wet ? Math.max(fl.y + 0.3, sy - 0.8) : fl.y + 0.3;
        if (!exact) opts.at = new THREE.Vector3(fl.x, y, fl.z);
        const R = innerR(host);
        if (verb === 'stir') {
          opts.r = Math.min(opts.r ?? 1.3, Math.max(0.15, R * 0.45));
          opts.lean = Math.min(opts.lean ?? 0.16, Math.atan2(Math.max(0, R - 0.15 - opts.r), Math.max(0.1, topY - (opts.at?.y ?? y))));
        }
        if (verb === 'dip' && opts.quat == null && self) {
          const g = self.group;
          g.updateMatrixWorld(true);
          const lb = new THREE.Box3(), inv = g.matrixWorld.clone().invert();   // the tool's box in its own space
          g.traverse((o) => { if (o.isMesh && o.geometry) { o.geometry.computeBoundingBox?.(); lb.union(o.geometry.boundingBox.clone().applyMatrix4(inv.clone().multiply(o.matrixWorld))); } });
          const size = lb.getSize(new THREE.Vector3()), long = Math.max(size.x, size.y, size.z);
          let along = lb.getCenter(new THREE.Vector3());   // origin at the tip: the handle runs toward the centre
          const tip = self.anchors?.tip?.isVector3 && self.anchors.tip.length() > 0.2 * long ? self.anchors.tip : null;   // a pH strip's pad: origin mid-way, tip at one end
          if (tip) along = tip.clone().negate();
          else if (along.length() < 0.2 * long) along = new THREE.Vector3(+(size.x === long), +(size.y === long && size.x !== long), +(size.z === long && size.x !== long && size.y !== long));   // origin mid-way (a strip): its long axis
          if (along.lengthSq() > 1e-6 && along.clone().normalize().applyQuaternion(g.quaternion).y < 0.9) opts.quat = new THREE.Quaternion().setFromUnitVectors(along.normalize(), UP);
          if (tip) opts.at = (opts.at || point(rest.at)).clone().sub(tip.clone().applyQuaternion(opts.quat || g.quaternion));
        }
        if (verb === 'dip' && rest.back == null && !(next && next.obj === rest.obj && next.verb !== 'read')) opts.back = true;   // home unless its next act carries it on
      }
      /* A discard drops into the bin in bench space (a tube taken from a rack would read the bin's
         points in the rack's), and a long prop leans in at the angle the bin's width allows. */
      if (spec.layout && verb === 'discard' && self) {
        opts.parent ??= root;
        const binId = idOf(rest.floor) || idOf(rest.over), bin = binId && props[binId];
        if (bin && opts.within == null) {
          const g = self.group, lb = new THREE.Box3(), inv = g.matrixWorld.clone().invert();   // its box in its own space: which way it is long
          g.updateMatrixWorld(true);
          g.traverse((o) => { if (o.isMesh && o.geometry) { o.geometry.computeBoundingBox?.(); lb.union(o.geometry.boundingBox.clone().applyMatrix4(inv.clone().multiply(o.matrixWorld))); } });
          const size = lb.getSize(new THREE.Vector3()), len = Math.max(size.x, size.y, size.z);
          const R = Math.max(0.5, (innerR(bin) || new THREE.Box3().setFromObject(bin.group).getSize(new THREE.Vector3()).x / 2) - 0.3);
          const thick = [size.x, size.y, size.z].sort((p, q) => q - p)[1];
          if (len < 2 * thick) Object.assign(opts, { within: Math.max(0, R - Math.hypot(size.x, size.z) / 2), len: 0, tip: [0.05, 0.2], spread: 0 });   // squat: dropped near upright, all of it inside
          else {
            const c = lb.getCenter(new THREE.Vector3()), k = ['x', 'y', 'z'].find((a) => size[a] === len);
            const body = new THREE.Vector3(); body[k] = c[k] < 0 ? -1 : 1;   // its long way, toward where most of it is
            const rz = Math.asin(Math.min(1, (1.6 * R) / len));   // tipped from upright as far as the bin is wide
            /* dropPlan centres a span that starts at the origin; a prop whose origin is mid-way (a core)
               spans less from it, and its far half eats into the room to scatter */
            const off = 2 * Math.abs(c[k]), reach = len * Math.sin(rz);
            Object.assign(opts, { within: Math.max(0, R - reach / 2) + (off * Math.sin(rz)) / 2, len: off, body, tip: [rz * 0.8, rz], spread: 0 });
          }
        }
      }
      /* lid on a v2 openable plays its open or close clip, which the state replay keeps (a plain
         setOpen would be overwritten by it) */
      /* on a generated bench a spin turns a prop about its middle, and attach carries it onto the
         anchor and holds it by its neck or top, not its base */
      if (spec.layout && verb === 'spin' && self && opts.pivot == null) {
        const g = self.group, par = g.parent || root;
        g.updateWorldMatrix(true, false);
        const c = self.anchors?.center ? g.localToWorld(self.anchors.center.clone()) : new THREE.Box3().setFromObject(g).getCenter(new THREE.Vector3());
        opts.pivot = par.worldToLocal(c);
      }
      if (spec.layout && verb === 'attach' && self) {
        if (/jaw|clamp|grip/.test(String(rest.to).split('.')[1] || '')) opts.grip ??= self.anchors?.grip || self.anchors?.neck || self.anchors?.top || null;   // a clamp holds the neck; a seat (a rack hole) takes the base
        if (a.len == null) opts.dur ??= 0.8;
      }
      let verb_ = null;
      if (verb === 'lid' && spec.layout) opts.aside = true;
      if (verb === 'lid' && !rest.to && self?.clips?.[rest.open === false ? 'close' : 'open']) {
        verb_ = 'play'; opts.clip = rest.open === false ? 'close' : 'open'; delete opts.open;
      }
      if (fill && opts.ease == null) opts.ease = Ease.inOut;   // it starts slowly and tails off
      if (a.times) {   // one click per time: a clip with presses plays them all
        if (verb !== 'play') throw new Error(`spec: times is for play, not ${verb}`);
        opts.n = (opts.n ?? 1) * a.times;
      }
      let all = false;
      if (verb === 'pour' || verb === 'transfer') {
        opts.levels = false;
        if (verb === 'pour' && opts.open == null) opts.open = true;
        setAt(t0);   // what the verb reads as it builds (pour's tilt)
        if (rest.mL === 'all') {
          const src = pos[0];
          if (isBox(src)) {
            const c = contentsAt(t0).get(src), dry = Object.entries(c).filter(([k, v]) => v > 0 && substance(k).powder).sort((x, y) => y[1] - x[1]);
            opts.mL = liquidML(c); all = true;
            /* a powder alone (a weigh boat's) slides off past its angle of repose, a thin stream of its colour */
            if (!(opts.mL > 0) && dry.length) {
              opts.mL = dry.reduce((m, [, v]) => m + v, 0);
              opts.tilt ??= 1.2;
              rest.stream ??= { color: substance(dry[0][0]).color };
            }
          } else {
            const vol = volumes(t0), l = src?.liquid;
            if (!l || !vol.has(l)) throw new Error(`spec: mL 'all' needs a source the ledger holds`);
            opts.mL = vol.get(l);
          }
        }
        if (rest.with) {
          const w = byName[rest.with];
          if (!w || !w.v.transfers) throw new Error(`spec: '${rest.with}' moves no liquid to flow with`);
          Object.assign(opts, { over: w.v.transfers[0].over, ease: w.v.transfers[0].ease });
        }
      }
      Object.assign(opts, effects(verb, rest, pos[0], verb === 'transfer' && isBox(pos[0]) ? passColor(pos[0], fill ? fill.end : t0) : null));
      const g = LOOSE.includes(verb) ? null : pos[0].group;
      const prior = g ? chains.get(g) || [] : [];
      prior.forEach((r) => r.v.pose(1));
      if (link === 'first') {   // where the tool lies as the chain begins
        const pos = g.position.clone(), quat = g.quaternion.clone();
        if (CARRIED.includes(verb)) { root.updateMatrixWorld(true); root.matrixWorld.clone().invert().multiply(g.matrixWorld).decompose(pos, quat, new THREE.Vector3()); }
        chainHome.set(rest.obj, { pos, quat });
      }
      if (link === 'last') opts[CHAINS[verb]] = chainHome.get(rest.obj);
      /* where a moved prop or a bored core comes to rest, and a carry high enough to clear the rim
         of a container it leaves or enters */
      const lander = verb === 'move' ? self : verb === 'bore' && rest.core ? objOf(rest.core) : null;
      const from = lander && restsIn(lander, t0);
      // a core is as long as the borer goes in (verbs.js bore: the next site's depth, else 4)
      const cored = verb === 'bore' && lander?.clips?.bore ? (st) => {
        const tg = pos[1], site = !rest.at && tg.sites?.length ? tg.sites[Math.min((tg._bores || 0) + 1, tg.sites.length) - 1] : null;
        return lander.clips.bore.at(1, st, { length: rest.depth ?? site?.depth ?? 4, diameter: 2 * (pos[0].ri ?? 0.4) });
      } : null;
      if (lander && rest.to != null) poseBench(t0);   // its host where the acts before it left it (a beaker moved into a bath)
      const landed = lander ? landing(lander, rest.to, t0, cored) : null;
      if (lander) leave(lander, t0);
      if (landed) {
        if (verb === 'move') pos[1] = landed.pose; else opts.to = landed.pose;
        const rims = [landed.rim, from && from.rim].filter((y) => y != null);
        if (verb === 'move' && rims.length && rest.clear == null) {
          g.updateWorldMatrix(true, false);
          const y0 = g.getWorldPosition(new THREE.Vector3()).y, top = Math.max(...rims) + Math.max(landed.size.x, landed.size.y, landed.size.z) + 0.5;
          opts.clear = Math.max(0.5, top - Math.max(y0, landed.pose.pos.y));
        }
        /* any carry lifts over what stands in its path (a tile, a rack's plate), not through it */
        if (spec.layout && verb === 'move' && rest.clear == null && rest.arc == null) {
          root.updateMatrixWorld(true);
          const a0 = new THREE.Box3().setFromObject(g);
          const a1 = a0.clone().translate(landed.pose.pos.clone().sub(g.getWorldPosition(new THREE.Vector3())));
          const lane = a0.clone().union(a1);
          let top = -Infinity;
          for (const q of allProps()) {
            if (q === self || benchProps.has(q)) continue;
            let mine = false;
            for (let o = q.group; o; o = o.parent) if (o === g) mine = true;
            for (let o = g.parent; o; o = o.parent) if (o === q.group) mine = true;   // what it stands in now
            if (mine) continue;
            const b = new THREE.Box3().setFromObject(q.group);
            if (b.isEmpty() || b.max.x < lane.min.x || b.min.x > lane.max.x || b.max.z < lane.min.z || b.min.z > lane.max.z) continue;
            top = Math.max(top, b.max.y);
          }
          if (top > -Infinity) opts.clear = Math.max(opts.clear || 0, top + 0.5 - Math.min(a0.min.y, a1.min.y));
          else if (!opts.clear) opts.arc = 1.5;
        }
      }
      if (CARRIED.includes(verb)) opts.carry = root;   // in the hand while it moves
      const measuring = measure(verb, rest, pos, opts, t0);
      if (verb === 'release') opts.into = rest.onto ? objOf(rest.onto).group : root;
      if (verb === 'bore') { const h = landed ? landed.host : hostOf(rest.to); opts.onto = h ? h.group : root; }   // what the core is pushed out onto
      if (ON_TWO.includes(verb)) poseBench(t0);
      const hand = HANDS[verb] ? HANDS[verb](rest, pos, opts, t0) : null;
      let v = VERBS[verb_ || verb](...pos, opts);
      let parent = null;   // the group a move or release leaves the prop in
      if (verb === 'move') {   // set down on or in what it was carried to, it rides that
        v.pose(1);
        parent = landed ? landed.host?.group ?? null : supportOf(g, rest.to);
        v.pose(0);
        if (parent) v = VERBS.move(...pos, { ...opts, into: parent });
      }
      if (verb === 'release') parent = opts.into;
      const t1 = a.span ? a.span[1] : a.with ? ref(a.with).t1 : fill ? Math.max(t0 + v.dur, fill.end + v.dur / 2) : t0 + (a.len ?? v.dur * pace);
      const rec = { v, t0, t1, obj: g, late: live || verb === 'attach' || verb === 'release', verb, act: a };
      rec.u = (t) => clamp((t - rec.t0) / (rec.t1 - rec.t0));
      rec.secs = (t) => ((t - rec.t0) / (rec.t1 - rec.t0)) * v.dur;   // past either end too, for effects that outlast the verb
      rec.edge = (stage) => { const [u0, u1] = v.stages[stage]; return [lerp(rec.t0, rec.t1, u0), lerp(rec.t0, rec.t1, u1)]; };
      if (g) { prior.push(rec); chains.set(g, prior); } else loose.push(rec);
      for (const sd of v.sides || []) {   // a second prop the verb poses (bore's core), on its own chain
        const sr = { ...rec, v: sd, obj: sd.obj, late: true };
        if (!chains.has(sd.obj)) chains.set(sd.obj, []);
        chains.get(sd.obj).push(sr);
        const q = allProps().find((x) => x.group === sd.obj), on = verb === 'bore' ? (landed ? landed.host : hostOf(rest.to)) : null;
        if (q) { if (!movesOf.has(q)) movesOf.set(q, []); movesOf.get(q).push({ into: on && isBox(on) ? on : null, on, rec: sr }); }
      }
      for (const f of v.transfers || []) {
        own(f.from); own(f.into);
        flows.push({ ...f, from: ownerOf.has(f.from) ? null : f.from, into: ownerOf.has(f.into) ? null : f.into, rec });
        addFlow(f, rec, all, a, fill ? fill.end : null);
      }
      for (const pl of v.plays || []) {   // clips the verb plays, replayed with the prop's state
        const c = pl.prop.clips[pl.clip], w0 = () => lerp(rec.t0, rec.t1, pl.over[0]), w1 = () => lerp(rec.t0, rec.t1, pl.over[1]);
        const u = (t) => clamp((t - w0()) / (w1() - w0()));
        eventsOf(pl.prop).push({ get t0() { return w0(); }, at: (t, st) => c.at(u(t), st, pl.opts || {}), clip: pl.clip, u, rec });
      }
      if (self?.caps?.includes('tests-pH') && !self.spot && (verb === 'dip' || verb === 'move')) {   // a strip takes the pH of what it is wetted in, and keeps it
        const cup = props[idOf(verb === 'dip' ? rest.at : rest.to)], wet = () => (verb === 'dip' ? (rec.t0 + rec.t1) / 2 : rec.t1);
        if (cup && isBox(cup)) eventsOf(self).push({ get t0() { return wet(); }, at: () => ({ pH: readPH(contentsAt(wet()).get(cup)) }), rec });
      }
      if (measuring) Object.assign(rec, measuring);
      if (rec.scoop) flows2.push(scoopFlow(rec));
      if (hand) hand(rec);
      if (verb === 'read') (readsOf[spans.length] ??= []).push(rec);
      if (verb === 'move' || verb === 'release' || verb === 'align') {
        const into = allProps().find((q) => q.group === parent);
        if (!movesOf.has(self)) movesOf.set(self, []);
        movesOf.get(self).push({ into: into && isBox(into) ? into : null, on: into || null, rec });
      }
      if (verb === 'lapse') {
        /* On one container, as long as its rules still need; with no obj, on the whole bench, as
           long as the slowest rule running anywhere (six cores soaking at once is one wait). */
        const boxes = rest.obj ? [objOf(rest.obj)] : allProps().filter(isBox);
        const L = { rec, id: rest.obj ?? null, box: boxes[0], over: [t0, t1], memo: null, ids: rest.obj ? [rest.obj] : [] };
        let busy = false;
        const done = () => {
          if (L.memo) return L.memo;
          if (busy) throw new Error(`spec: the lapse on '${rest.obj ?? 'the bench'}' needs its own length to size itself`);
          busy = true;
          try {
            let best = { left: 0, since: 0 };
            for (const b of boxes) {
              const d = rx.untilDone(b, t0);
              if (d.left > 0 && !rest.obj) L.ids.push(Object.keys(props).find((k) => props[k] === b));
              if (d.left > best.left) best = d;
            }
            return (L.memo = best);
          } finally { busy = false; }
        };
        Object.defineProperty(L, 'secs', { get: () => waitSecs(rest) ?? done().left });
        Object.defineProperty(L, 'since', { get: () => done().since });
        lapses.push(L);
        lapsed.push(L);
      }
      if (landed) landings.push({ q: lander, on: landed.frame, rect: landed.rect, rim: landed.rim, t1, until: null });
      if (a.times) timed = { rec, n: a.times };
      recs.push(rec);
      if (name) byName[name] = mine[name] = rec;
      if (a.part) {   // an act a weigh or a scoop's trips wrote: its name answers for them all, its stages are theirs
        const P = a.part;
        let c = mine[P.of];
        if (!c) {
          c = byName[P.of] = mine[P.of] = { verb: P.verb, act: P.act, t0: rec.t0, t1: rec.t1, parts: [] };
          c.u = (t) => clamp((t - c.t0) / (c.t1 - c.t0));
          c.edge = (stage) => {
            const own = c.parts.filter((r) => r.act.part.stage === stage);
            if (own.length) return [own[0].t0, own[own.length - 1].t1];
            const r = c.parts.find((x) => x.v.stages[stage]);
            return r ? r.edge(stage) : [c.t0, c.t0];
          };
        }
        c.parts.push(rec);
        c.t1 = Math.max(c.t1, rec.t1);
      }
      prev = rec;
      end = Math.max(end, t1);
    }
    const s1 = given ?? end;
    spans.push([s0, s1]);
    touched.push([...ids]);
    lapseOf.push(lapsed[0] || null);
    lapsesOf.push(lapsed);
    readsOf[spans.length - 1] ??= [];
    named.push(mine);
    clickEnds.push(timed && !s.clicks && !s.run ? Array.from({ length: timed.n }, (_, j) => (j === timed.n - 1 ? s1 : lerp(timed.rec.t0, timed.rec.t1, (j + 1) / timed.n))) : null);
    if (s.clicks) s.clicks.forEach(([to, dur]) => knots.push([to, knots[knots.length - 1][1] + dur]));
    else if (s.run) s.run.filter((r) => r.to != null).forEach((r) => knots.push([r.to, knots[knots.length - 1][1] + r.dur]));
    else if (s1 > s0) knots.push([s1, knots[knots.length - 1][1] + (s1 - s0)]);
    if (s.clock) lapses.push(s.clock);
    clock = s1;
  }
  /* Where every container and lamp rests at the start and at each act's end, the bench posed there
     and back: light is read from these, never from the frame on screen. */
  if (lamps.length) {
    const sorted = [...chains.values()].sort((x, y) => x.some((r) => r.late) - y.some((r) => r.late));
    places = [...new Set([0, ...recs.map((r) => r.t1)])].sort((a, b) => a - b).map((t) => {
      for (const list of sorted) {
        let i = -1;
        while (i < list.length - 1 && t >= list[i + 1].t0) i++;
        for (let k = list.length - 1; k > i; k--) list[k].v.pose(0);
        for (let k = 0; k <= i; k++) list[k].v.pose(k < i ? 1 : list[k].u(t));
      }
      root.updateMatrixWorld(true);
      const at = new Map([...init.keys()].map((b) => [b, boxIn(b.group, root).getCenter(new THREE.Vector3()).toArray()]));
      const ls = new Map(lamps.map((L) => [L, { head: space(L).localToWorld(vec(L.beam.head)).toArray(), aim: vec(L.beam.aim).transformDirection(space(L).matrixWorld).toArray() }]));
      return { t, at, lamps: ls };
    });
    for (const list of chains.values()) for (let k = list.length - 1; k >= 0; k--) list[k].v.pose(0);
  }
  stateV++;   // conditions read while acts were still being built are read again
  /* A filter passes on what no vessel takes from it, to waste, as it arrives. */
  for (const p of init.keys()) {
    if (!p.holds) continue;
    const ins = flows2.filter((f) => f.into === p), outs = flows2.filter((f) => f.from === p);
    const pass = (m) => Object.fromEntries(Object.entries(m).filter(([s]) => !p.holds(s)));
    const In = ins.reduce((a, f) => a + liquidML(pass(f.moves)), 0), Out = outs.reduce((a, f) => a + liquidML(f.moves), 0);
    if (In - Out <= 1e-6) continue;
    for (const f of ins) {
      const moves = {};
      addTo(moves, pass(f.moves), (In - Out) / In);
      flows2.push({ from: p, into: null, moves, rec: f.rec, k: f.k, raw: f.raw, get start() { return f.start; }, get end() { return f.end; } });
    }
  }
  /* Rule products and the prop states they set. */
  for (const p of init.keys()) {   // stacked vessels make their layers before anything is clicked
    if (!p.prepare) continue;
    const seen = {};
    for (const f of flows2) if (f.into === p) Object.assign(seen, f.moves);
    p.prepare(Object.assign(seen, init.get(p)));
  }
  /* Liquid added to a mixed container unmixes it in proportion: what was there stays mixed, what
     arrives is not. Volumes from the flows alone, so no rule is consulted. */
  for (const f of flows2) {
    if (!f.into || !('mixed' in (born.get(f.into) || {}))) continue;
    const add = liquidML(f.moves);
    eventsOf(f.into).push({ get t0() { return f.start; }, at: (t, st) => {
      const k = f.k(t);
      return st.mixed > 0 && k > 0 ? { mixed: unmixed(st.mixed, liquidML(baseAt(f.start).get(f.into) || {}), add, k) } : {};
    } });
  }
  for (const f of flows2) for (const p of [f.from, f.into]) {   // liquid in or out pushes a soft container's air out
    if (!p || !p.flowHooks.length) continue;
    eventsOf(p).push({ get t0() { return f.start; }, at: (t, st) => Object.assign({}, ...p.flowHooks.map((h) => h(f.k(t), st))) });
  }
  for (const [, list] of events) list.sort((a, b) => a.t0 - b.t0);
  const holdsAttach = (p) => recs.find((r) => r.verb === 'attach' && r.act.obj && objOf(r.act.obj) === p);
  const winds = new Map();   // a forms prop → the spins of the tool it rides
  for (const p of v2) {
    if (!p.behaviours.includes('forms')) continue;
    const at = holdsAttach(p);
    if (!at) continue;
    const host = objOf(at.act.to.split('.')[0]);
    winds.set(p, recs.filter((r) => r.verb === 'spin' && r.obj === host.group && r.t0 >= at.t0));
  }
  /* Particles: a solid with a look, drawn across the containers it passes through. */
  const occs = rx.occurrences();   // every rule under way in every container, at any t
  const makes = occs.filter((o) => o.rule.product).map((o) => ({ from: null, into: o.box, moves: rx.made(o), start: o.on, shows: o.rule.particles ? o : null }));
  const looks = new Map();   // look → { holders, moves, T: the occurrence whose particles they are }
  for (const f of [...makes, ...flows2].sort((a, b) => a.start - b.start)) for (const s of Object.keys(f.moves)) {
    const look = substance(s).look;
    if (!look) continue;
    const L = looks.get(look) || { holders: [], moves: [], T: null };
    if (f.shows) L.T = f.shows;
    if (f.into && !L.holders.includes(f.into)) {
      if (f.from && L.holders.includes(f.from)) L.moves.push(f);
      L.holders.push(f.into);
    }
    looks.set(look, L);
  }
  const particles = [...looks].filter(([, L]) => L.holders.length && L.holders.every((h) => h.scatter)).map(([look, L]) => ({ ...L, fx: makeParticles(mat, root, look, L.holders) }));
  for (const list of chains.values()) for (let k = list.length - 1; k >= 0; k--) list[k].v.pose(0);
  // chains that read another prop as they pose (a live target, an attach) go after the rest
  const order = [...chains.values()].sort((a, b) => a.some((r) => r.late) - b.some((r) => r.late));
  const showing = recs.filter((r) => r.v.fx);
  showing.push(...ruleEffects(mat, root, occs, { made: rx.made }));   // what rules show beyond contents
  building = false;

  /** Every v2 prop's state at t: as built, then each clip and flow event up to t, then contents and
   *  what the rules make of them. Containers first: what is inside reads its host. */
  /** For a rule taking held props one at a time: { secs, from, to }, the real seconds p has spent in
   *  o's container by t and the clock window they span, from when it went in (or the rule began) to
   *  when it was lifted out or t; null if it never went in. */
  const stay = (o, p, t) => {
    const list = movesOf.get(p) || [];
    let inn = null;
    for (const m of list) if (m.into === o.box && m.rec.t1 <= t && (!inn || m.rec.t1 >= inn.rec.t1)) inn = m;
    if (!inn) return null;
    const out = list.filter((m) => m !== inn && m.rec.t0 >= inn.rec.t1).reduce((a, m) => Math.min(a, m.rec.t0), Infinity);
    const from = Math.max(inn.rec.t1, o.on), to = Math.min(t, out);
    return t < from ? null : { secs: Math.max(0, real(to) - real(from)), from, to };
  };
  const weighs = (p) => 'load' in (born.get(p) || {});
  /* A container with no mass of its own weighs its wall: the inner profile's area (else a cylinder
     its own size, base and side), times its thickness (the maker's wall, else a typical one) and the
     density of what its meshes are made of (materials.js userData.solid). A 50 mL beaker comes to
     about 35 g, a 16 x 150 tube 14 g, a zip bag 1 g. */
  const SOLIDS = { glass: { rho: 2.23, wall: 0.15 }, plastic: { rho: 1.05, wall: 0.04 } };
  const shells = new Map();
  const shellOf = (q) => {
    if (shells.has(q)) return shells.get(q);
    let solid = null;
    q.group.traverse((o) => { const k = o.isMesh && o.material?.userData?.solid; if (k && solid !== 'glass') solid = k; });
    const S = SOLIDS[solid || 'plastic'], film = q.behaviours?.includes('inflates');
    let area;
    if (q.profile?.length > 1) area = q.profile.reduce((a, [r, y], i) => (i ? a + Math.PI * (r + q.profile[i - 1][0]) * Math.hypot(r - q.profile[i - 1][0], y - q.profile[i - 1][1]) : a), 0);
    else { const sz = boxIn(q.group).getSize(new THREE.Vector3()), R = (sz.x + sz.z) / 4; area = Math.PI * R * R + 2 * Math.PI * R * sz.y; }
    const g = area * (film ? 0.006 : typeof q.wall === 'number' ? q.wall : S.wall) * S.rho;
    shells.set(q, g);
    return g;
  };
  const massIn = (q, st) => {
    let g = (st && st.mass != null ? st.mass : q.mass ?? (isBox(q) ? shellOf(q) : 0)) || 0;
    for (const [k, v] of Object.entries((st && st.contents) || {})) g += grams(k, v);
    return g;
  };
  const loadOn = (w, t, S) => allProps().reduce((g, q) => (q !== w && restsOn(q, w, t) ? g + massIn(q, S.get(q)) : g), 0);
  /** Every v2 prop's state at t: as built, then each clip and flow event up to t, then contents and
   *  what the rules make of them. Containers first: what is inside reads its host; balances last,
   *  weighing what rests on them. weigh: false leaves balances out. */
  const stateAt = (t, C, { weigh = true } = {}) => {
    const out = new Map();
    const boxes = v2.filter(isBox), rest = v2.filter((p) => !isBox(p) && !weighs(p)), scales = weigh ? v2.filter((p) => weighs(p) && !isBox(p)) : [];
    for (const p of [...boxes, ...rest, ...scales]) {
      const st = JSON.parse(JSON.stringify(born.get(p)));
      const scale = weighs(p);
      for (const e of events.get(p) || []) if (t >= e.t0) {
        if (scale) st.load = loadOn(p, e.t0, stateAt(e.t0, contentsAt(e.t0), { weigh: false }));
        Object.assign(st, e.at(t, st));
      }
      if (isBox(p)) st.contents = C.get(p);
      for (const o of occs) {   // what each rule under way sets: on its container, what it holds, what shows it
        if (t < o.on || !o.rule.state) continue;
        const ctx = { box: out.get(o.box) || st, input: () => o.input(t) };
        let role = o.box === p ? 'box' : null, k = o.k(t);
        if (!role && o.rule.each) {
          const S = stay(o, p, t);
          if (S) {
            const { secs, from, to } = S;
            role = 'held'; ctx.secs = secs; k = o.rule.progress ? o.rule.progress({ secs }) : clamp(secs / o.rule.secs);
            ctx.heat = (C, f) => o.time(to).heat(C, f) - (from > o.on ? o.time(from).heat(C, f) : 0);
          }
        } else if (!role && o.held.includes(p)) role = 'held';
        if (!role && showsOf.get(p) === o.box) role = 'of';
        if (!role) continue;
        if (role === 'held') Object.assign(ctx, { prop: p, id: idOfProp(p), self: { ...st }, ...(p.egg ? { egg: rx.egg(idOfProp(p), t) } : {}) });
        const set = o.rule.state(k, ctx)[role] || {};
        for (const [key, v] of Object.entries(set)) if (key in st) st[key] = v;
      }
      if (balloonsOn.has(p)) { const G = caughtIn(p, t); st.gas = G.mL * st.fitted; st.mass += G.g * st.fitted; }
      if (p.caps.includes('dates')) st.days = (st.days || 0) + real(t) / DAY;   // a calendar shows the lab's date
      if (isBox(p) && sources.length) st.temp = TH.tempAt(p, t);
      if (p.heats?.ramp > 0) st.temp = TH.tempAt(p, t);   // a bath's water as it warms
      if (isBox(p) && lamps.length) { st.light = lightOf(p, t); st.lit = isLit(st.light); }
      if (p.caps.includes('senses')) st.temp = probeAt(p, t);   // a thermometer reads what it stands in
      if (p.spot) {   // a pH meter reads what stands under its electrode, and lifts it clear to let it go
        const U = underAt(p, t);
        st.pH = null; st.arm = 1;
        if (U) {
          const down = ease(clamp(Math.min(t - U.from, U.until - t) / ARM));
          Object.assign(st, { pH: t <= U.until ? readPH(C.get(U.box)) : null, temp: sources.length ? TH.tempAt(U.box, t) : ROOM_C, arm: lerp(1, p.armRest(U.box.anchors.top?.y ?? 0), down) });
        }
      }
      if (winds.has(p)) st.wound = winds.get(p).reduce((m, r) => Math.max(m, ease(r.u(t))), 0);
      if (scale) st.load = loadOn(p, t, out);
      out.set(p, st);
    }
    return out;
  };
  const ease = Ease.inOut;
  const poseParticles = (t) => {
    for (const P of particles) {
      const o = P.T, k = o ? o.k(t) : 1;
      P.fx.pose({
        t, appear: o ? o.rule.particles.appear(k) : 1, spread: o ? o.rule.particles.spread(k) : 1,
        moves: P.moves.map((f) => f.raw(t)),
      });
    }
  };

  /* Expressions */
  const env = { t: 0, time: 0, memo: {}, q: null, fn: null };
  const stateFns = Object.fromEntries(Object.entries(spec.state || {}).map(([k, src]) => [k, compile(src)]));
  env.q = (name) => {
    if (name in env.memo) return env.memo[name];
    if (!stateFns[name]) { if (byName[name]) return name; throw new Error(`spec: no quantity or act '${name}'`); }   // an act, as u(), prog() and stageWin() take it
    return (env.memo[name] = stateFns[name](env));
  };
  const actOf = (name) => { const a = byName[name]; if (!a) throw new Error(`spec: no act '${name}'`); return a; };
  env.fn = {
    ramp: (a, b, ease) => ph(env.t, a, b, ease || Ease.inOut),
    win: (a, b, c, d) => win(env.t, a, b, c, d),
    pulse: (a, b, n) => Math.pow(Math.max(0, Math.sin(((env.t - a) / (b - a)) * Math.PI * 2 * n)), 2),
    u: (name) => actOf(name).u(env.t),
    prog: (name, stage, p0 = 0, p1 = 0) => { const [f0, f1] = actOf(name).edge(stage); return ph(env.t, f0 + p0, f1 + p1, Ease.linear); },
    stageWin: (name, stage, a, b, c, d) => { const [f0, f1] = actOf(name).edge(stage); return win(env.t, f0 + a, f0 + b, f1 + c, f1 + d); },
    lerp, clamp, min: Math.min, max: Math.max, sin: Math.sin, cos: Math.cos, abs: Math.abs, pow: Math.pow,
    mixColor: (a, b, k) => linColor(a).lerp(linColor(b), k),
    y: (ref) => point(ref).y,
    levelY: (id, f) => levelY(objOf(id), f),
    phase: () => phaseAt(env.t),
  };
  const evalAt = (fn) => fn(env);
  stateV++;
  labState = (name, t) => {   // a rule's condition, read at a clock time other than the pose's
    if (!stateFns[name]) return undefined;
    const keep = [env.t, env.memo];
    env.t = t; env.memo = {};
    try { return stateFns[name](env); } finally { [env.t, env.memo] = keep; }
  };

  /** 'bag.liquid.setFraction' → { target, key } */
  const pathOf = (path) => {
    const parts = path.split('.');
    const p = objOf(parts[0]);
    let o = p.group && !(parts[1] in p) ? p.group : p;   // 'berry.scale' is the prop's group's
    for (const k of parts.slice(1, -1)) o = o[k];
    return { o, key: parts[parts.length - 1] };
  };
  const binder = ([path, src]) => {
    const fns = (Array.isArray(src) ? src : [src]).map(compile);
    const { o, key } = pathOf(path);
    if (typeof o[key] === 'function') return () => o[key](...fns.map(evalAt));
    if (o[key] && o[key].isVector3) return () => o[key].set(...(fns.length === 1 ? [0, 0, 0].map(() => evalAt(fns[0])) : fns.map(evalAt)));
    return () => { o[key] = evalAt(fns[0]); };
  };
  const binds = (spec.bind || []).map(binder);

  /* Frame entries */
  const tmpQ = new THREE.Quaternion();
  const base = new Map();   // an object's turn as pose() left it, for frame turns
  const frames = (spec.frame || []).map((f) => {
    if (Array.isArray(f)) return binder(f);
    if (f.turn) {
      const g = objOf(f.turn).group, ax = vec(f.axis || [0, 1, 0]).normalize(), by = compile(f.by);
      base.set(g, null);
      return () => { g.quaternion.copy(base.get(g)).multiply(tmpQ.setFromAxisAngle(ax, evalAt(by))); };
    }
    throw new Error(`spec: frame entry ${JSON.stringify(f)}`);
  });
  const drawEffects = () => { root.updateMatrixWorld(); for (const r of showing) r.v.fx(r.secs(env.t), env.time); };
  const framed = v2.filter((p) => p.frame);

  let posedAt = NaN;
  /* The bench's timer or stopwatch reads the card's clock: the last lapse under a day begun by t,
     running across it, holding its last reading until the next, 0 before any. Replayed from t, never
     kept. A longer lapse is a calendar's (stateAt). */
  const clocks = lapsesOf.flat();
  const timers = spec.props.filter((d) => TIMERS.includes(d.prop)).map((d) => props[d.id]);
  const timerAt = (t) => timerReading(clocks.filter((L) => clockFor(L.secs) === 'timer'), t);
  const showTimers = (t) => {
    if (!timers.length) return;
    const { secs, running } = timerAt(t);
    for (const p of timers) if (p.draw) p.draw(secs, running); else p.setTime?.(secs);
  };
  function pose(t) {
    posedAt = env.t = t;
    env.memo = {};
    for (const list of order) {
      let i = 0;
      while (i < list.length - 1 && t >= list[i + 1].t0) i++;
      for (let k = list.length - 1; k > i; k--) list[k].v.pose(0);
      for (let k = 0; k < i; k++) list[k].v.pose(1);
      list[i].v.pose(list[i].u(t));
    }
    for (const r of loose) r.v.pose(r.u(t));
    root.updateMatrixWorld();
    binds.forEach((b) => b());
    const C = contentsAt(t), S = stateAt(t, C);
    for (const [p, st] of S) p.set(st);
    for (const F of films) { const st = S.get(F.host) || {}, k = st.fitting === F.kind ? st.closed || 0 : 0; F.g.visible = k > 0.02; F.skirt.scale.y = Math.max(0.01, k); F.skirt.position.y = -0.5 * k; }
    showTimers(t);
    setLevels(t);
    root.updateMatrixWorld();
    poseParticles(t);
    drawEffects();
    for (const g of base.keys()) base.set(g, g.quaternion.clone());
  }
  function tick(t, time) {
    if (t !== posedAt) pose(t);
    env.time = time;
    frames.forEach((f) => f());
    framed.forEach((p) => p.frame(time));
    particles.forEach((P) => P.fx.frame());
    drawEffects();
  }
  /** Which phase t is in, plus how far through its clock: 2.5 is halfway through the third. A scene
   *  drawn one unit per phase (strawberry's cell and molecules) follows any spec's clock with it. */
  const phaseRanges = (spec.phases || []).map((ph) => {
    const ix = ph.steps.map((id) => spec.steps.findIndex((st) => st.id === id)).filter((i) => i >= 0);
    return [spans[Math.min(...ix)][0], spans[Math.max(...ix)][1]];
  });
  function phaseAt(t) {
    for (let k = 0; k < phaseRanges.length; k++) {
      const [a, b] = phaseRanges[k];
      if (t < b || k === phaseRanges.length - 1) return k + (b > a ? clamp((t - a) / (b - a)) : 1);
    }
    return 0;
  }
  /** The box round step i's props, at its start and at its end (or round ids at times ats): what a
   *  derived camera frames. */
  const box = new THREE.Box3(), tmpBox = new THREE.Box3();
  function frameOf(i, ids = touched[i], ats = spans[i]) {
    const t = posedAt;
    box.makeEmpty();
    for (const at of ats) {
      pose(at);
      for (const id of ids) { const g = props[id].group; g.updateWorldMatrix(true, true); tmpBox.setFromObject(g); if (!tmpBox.isEmpty()) box.union(tmpBox); }
    }
    if (Number.isNaN(t)) pose(0); else pose(t);
    return box.isEmpty() ? null : { center: box.getCenter(new THREE.Vector3()), radius: box.getSize(new THREE.Vector3()).length() / 2 };
  }
  /* Where each align leaves its tool: from the measured prop's pose and state at the act's end
     (lab/measure.js), in bench space, which is the tool's carry space. */
  const aligned = recs.filter((r) => r.al);
  for (const r of aligned) {
    pose(r.t1);
    const { target, tool, m } = r.al, sp = space(target);
    sp.updateWorldMatrix(true, false);
    const A = alignPose(sp.matrixWorld.elements, m, stateAt(r.t1, contentsAt(r.t1)).get(target) || target.state || {}, target, tool.scale);
    const R = A.R, M = new THREE.Matrix4().set(R[0][0], R[0][1], R[0][2], 0, R[1][0], R[1][1], R[1][2], 0, R[2][0], R[2][1], R[2][2], 0, 0, 0, 0, 1);
    Object.assign(r.al, { end: { pos: vec(A.pos), quat: new THREE.Quaternion().setFromRotationMatrix(M) }, zero: vec(A.zero), axis: vec(A.axis) });
    /* on a generated bench the scale lies beside what it measures, not through it or through what
       holds it (a rack's plate): pushed out across its axis, away from the target, until clear. A
       `level` measure (a balloon's width) keeps it in the plane it is read in, since perspective
       would make so deep a body read small from in front: only what is not level itself moves it */
    if (spec.layout) {
      const g = tool.group, keep = [g.position.clone(), g.quaternion.clone()], end = r.al.end;
      const level = (q) => m.level && Object.values(q.measures || {}).some((x) => x.level);
      const levels = new Set(allProps().filter(level).map((q) => q.group));   // a fitted balloon hangs in its bottle's group
      const others = allProps().filter((q) => q !== tool && !benchProps.has(q) && !level(q)).map((q) => {
        const b = new THREE.Box3();
        if (levels.size) { for (const c of q.group.children) if (!levels.has(c)) b.expandByObject(c); } else b.setFromObject(q.group);
        return b.expandByScalar(-0.1);   // resting on a tile or against the target is not passing through it
      }).filter((b) => !b.isEmpty());
      const tc = new THREE.Box3().setFromObject(target.group).getCenter(new THREE.Vector3());   // for a scale lying along z
      const ax = r.al.axis.clone().normalize(), out = new THREE.Vector3();
      const hits = () => { g.position.copy(end.pos); g.quaternion.copy(end.quat); g.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(g); out.copy(b.getCenter(new THREE.Vector3())).sub(tc); return others.some((o) => o.intersectsBox(b)); };
      if (hits()) {
        // toward the camera (it looks from +z), across the scale's axis, where a hand holds it in front
        let away = new THREE.Vector3(0, 0, 1).addScaledVector(ax, -ax.z).setY(0);
        if (away.lengthSq() < 1e-6) away = out.addScaledVector(ax, -out.dot(ax)).setY(0);
        if (away.lengthSq() < 1e-6) away.set(1, 0, 0);
        away.normalize();
        for (let k = 0; k < 30 && hits(); k++) end.pos.addScaledVector(away, 0.25);
      }
      g.position.copy(keep[0]); g.quaternion.copy(keep[1]); g.updateMatrixWorld(true);
    }
  }
  if (aligned.length) pose(0);

  /** A read act's value at its end: an instrument's own display, or what an aligned ruler shows of
   *  the measured prop's state, to the ruler's millimetre. { value, unit, dp, of, what, al }, and
   *  for a measure drawn exaggerated, drawn (where its end sits on the scale) and exaggerated (by how much) */
  const readings = new Map();
  const readingOf = (r) => {
    if (readings.has(r)) return readings.get(r);
    const p = objOf(r.act.obj), t = r.t1, S = stateAt(t, contentsAt(t));
    let out;
    if (p.reads) out = { value: p.reads.value(S.get(p) || p.state || {}), unit: p.reads.unit, dp: p.reads.dp ?? 1, of: r.act.obj, what: null, al: null };
    else {
      const al = recs.filter((x) => x.al && x.al.tool === p && x.t1 <= r.t0 + 1e-9).pop().al, st = S.get(al.target) || al.target.state;
      out = { value: round(al.m.value(st, al.target), 1), unit: p.scale.unit || 'cm', dp: 1, of: idOfProp(al.target), what: al.what, al };
      // a measure drawn exaggerated (a swollen core): where the drawn end sits on the scale, and by how much
      if (al.m.drawn) Object.assign(out, { drawn: round(al.m.drawn(st, al.target), 1), exaggerated: al.m.exaggerated });
    }
    readings.set(r, out);
    return out;
  };
  /** What Watch frames for a read: the display, or the stretch of ruler the reading spans. */
  const readFrame = (r) => {
    const R = readingOf(r), keep = posedAt;
    pose(r.t1);
    let out;
    if (R.al) {   // the measured stretch of ruler and the whole prop it measures (a tube's rim with its foam)
      const b = boxIn(R.al.target.group, root).expandByPoint(R.al.zero).expandByPoint(R.al.zero.clone().addScaledVector(R.al.axis, R.drawn ?? R.value));
      out = { center: b.getCenter(new THREE.Vector3()), radius: Math.max(1.5, b.getSize(new THREE.Vector3()).length() / 2 + 0.5) };
    }
    else {
      const p = objOf(r.act.obj), a = p.reads.at && p.anchors[p.reads.at];
      space(p).updateWorldMatrix(true, true);
      /* The whole instrument and what sits on it (the core on the pan), leaning toward the
         display so its number stays legible. */
      const b = new THREE.Box3().setFromObject(p.group), c = b.getCenter(new THREE.Vector3());
      if (a) c.lerp(space(p).localToWorld(a.clone()), 0.35);
      out = { center: c, radius: Math.max(6, b.getSize(new THREE.Vector3()).length() * 0.42) };
    }
    if (Number.isNaN(keep)) pose(0); else pose(keep);
    return out;
  };
  /** The lab's table at t: every record reached by then, derived columns computed. */
  const records = recs.filter((r) => r.verb === 'record');
  const rowIds = table ? table.rows || [...new Set(records.map((r) => r.act.obj))] : [];
  /* A setup column (`of`) reads its row's contents (in: 'row') or the container the row prop was
     put in (in: 'holder', measure.js holderAt) at t, so it fills and un-fills with the replay. */
  const setupCols = table ? (table.columns || []).filter((c) => c.of) : [];
  const setupAt = (t) => setupCols.flatMap((c) => rowIds.flatMap((row) => {
    const p = props[row];
    const h = c.in === 'holder' ? holderAt((movesOf.get(p) || []).map((m) => ({ t0: m.rec.t0, t1: m.rec.t1, into: m.into })), t) : isBox(p) ? { box: p, at: t } : null;
    return h ? [{ row, column: c.id, value: c.of === 'temp' ? TH.tempAt(h.box, h.at) : c.of === 'pH' ? readPH(contentsAt(h.at).get(h.box)) ?? 7 : amountOf(contentsAt(h.at).get(h.box) || {}, c.of, c.unit) }] : [];
  }));
  /* an explicit group list names each row's group in a pseudo column, for a graph's x */
  const groupNames = Array.isArray(table?.groups) ? table.groups.flatMap((g) => g.rows.map((row) => ({ row, column: GROUP, value: g.name }))) : [];
  let setupDp = null, tableMemo = null;
  const tableAt = (t) => {
    if (!table) return null;
    if (tableMemo && tableMemo.t === t) return tableMemo.D;
    setupDp ??= Object.fromEntries(setupCols.map((c) => [c.id, amountDp(Math.max(0, ...setupAt(spans.length ? spans[spans.length - 1][1] : 0).filter((r) => r.column === c.id).map((r) => Math.abs(r.value))))]));
    const D = {
      columns: table.columns, rows: rowIds,
      cells: fillTable(table, [...setupAt(t), ...groupNames, ...records.filter((r) => r.t0 <= t).map((r) => ({ row: r.act.obj, column: r.act.column, value: readingOf(r.reads).value }))]),
      dp: { ...setupDp, ...Object.fromEntries(records.map((r) => [r.act.column, readingOf(r.reads).dp])) },
    };
    tableMemo = { t, D };
    return D;
  };

  /** fn compiled by compile(), at the last pose and frame */
  const value = (fn) => fn(env);
  return {
    pose, tick, props, point, q: env.q, value, acts: byName, recs, volumes, spans, real, frameOf, clickEnds, lapseOf, lapsesOf, readsOf, touched, named,
    reading: readingOf, readFrame, table: tableAt,
    contents: (t) => Object.fromEntries([...contentsAt(t)].map(([p, c]) => [Object.keys(props).find((k) => props[k] === p), c])),
    // each rule under way: where, from when (clock), and how far through at t (or when poured out)
    rules: (t) => occs.map((o) => ({ rule: o.key, box: Object.keys(props).find((k) => props[k] === o.box), on: o.on, k: o.k(Math.min(t, o.stop)), ...(o.enzyme ? { enzyme: o.enzyme(Math.min(t, o.stop)) } : {}) })),
    manifest: () => LAB.manifest(props),
    layout: placed, timerAt,
    state: (t) => Object.fromEntries([...stateAt(t, contentsAt(t))].map(([p, st]) => [idOfProp(p), st])),
    temp: (id, t) => (isBox(objOf(id)) ? TH.tempAt(objOf(id), t) : probeAt(objOf(id), t)), light: (id, t) => lightOf(objOf(id), t),
  };
}

/* ---------- the page ---------- */

/** The lab's data table (spec `table`), as a panel on the right like the hand-built labs' (egg's
 *  masses): rows the records name, columns as declared, each cell filled once Watch or the student
 *  reaches its record. Words: a column's label ('@table.key' reads the text) else T.table[id], a
 *  row's T.objects name else its catalog name, numbered ('Potato core 1'), the title T.table.title.
 *  A spec `graph` plots two of its columns under the table (lab/datagraph.js), mounted once and set
 *  whenever the cells change. */
function dataPanel(table, spec) {
  const el = document.createElement('section');
  el.className = 'panel lab-data';
  document.getElementById('app').appendChild(el);
  const TT = T.table || {};
  const word = (c) => { const l = c.label ?? TT[c.id] ?? c.id; return typeof l === 'string' && l[0] === '@' ? textAt(l.slice(1)) ?? c.id : l; };
  const rowName = (id) => (T.objects && T.objects[id] && (T.objects[id].short || T.objects[id].name)) || catalogName(spec, CATALOG, id);
  el.innerHTML = `<div class="panel-head"><span class="panel-title"><i class="ph ph-table"></i>${TT.title || 'Data'}</span></div><div class="lab-data-body"></div>`;
  const body = el.lastChild;
  const g = spec.graph || null, col = (id) => (id === GROUP && Array.isArray(table.groups) ? { id, label: TT.group ?? 'Group' } : (table.columns || []).find((c) => c.id === id));
  let graph = null, last = null, key = '', end = null;
  const dpOf = (D) => (id, v) => { const c = col(id); if (!c) return 0; return c.calc ? derivedDp(c.calc, (c.from || []).map((k) => D.dp[k]), v) : D.dp[c.id] ?? 1; };
  /* A setup column on x is the lab's design, known before anything is measured, so its levels are
     the axis from the start: ticks at each, and the axis does not rescale as points land. */
  let xFixed = null;
  const plot = (D) => {
    if (!graph) return;
    if (!xFixed && end && col(g.x).of) {
      const E = end(), dp = dpOf(E), lv = [...new Set(E.rows.map((r) => E.cells[r]?.[g.x]).filter(Number.isFinite).map((v) => round(v, dp(g.x, v))))].sort((a, b) => a - b);
      const d = Math.max(0, ...lv.map((v) => dp(g.x, v)));
      xFixed = lv.length > 1 && lv.length <= 12 ? { domain: [Math.min(0, lv[0]), lv[lv.length - 1]], ticks: lv, tickFormat: (v) => (+v.toFixed(d)).toString() } : {};
    }
    graph.set({ x: xFixed || {}, data: graphRows(D, g, dpOf(D)) });
  };
  if (g) {
    const box = document.createElement('div');
    box.className = 'lab-data-graph';
    el.appendChild(box);
    loadGraph().then(() => {
      const axis = (c) => ({ field: c.id, label: word(c), unit: c.unit && c.unit !== 'pH' ? c.unit : undefined });   // a pH has no unit
      graph = Graph.mount(box, { kind: g.kind || 'scatter', x: axis(col(g.x)), y: axis(col(g.y)), color: g.color || null, fit: g.fit || 'none', error: g.error || null, height: 200, data: [] });
      if (last) plot(last);
    }).catch((e) => { box.remove(); console.error(e); });
  }
  return {
    insets(r, w) { if (w > 820 && el.offsetWidth) r.right = Math.max(r.right, el.offsetWidth + 24); return r; },
    /** D: the table at t (B.table); end: the table at the procedure's end, for a setup x axis */
    render(D, endTable) {
      end ??= endTable;
      const k = JSON.stringify(D.cells);
      if (k === key) return;
      key = k;
      last = D;
      const dp = dpOf(D);
      const sign = (c, v) => (c.calc && v > 0 && c.calc !== 'ratio' ? '+' : '');
      const cell = (row, c) => {
        const v = D.cells[row]?.[c.id];
        if (v == null) return '<span class="dash">–</span>';
        return `${sign(c, v)}${v.toFixed(dp(c.id, v))}`;
      };
      /* a group's mean shows one place finer than its rows, its SD to the same places */
      const groups = groupsOf(table, D.cells, D.rows, dp);
      const byCol = typeof table.groups === 'string' ? col(table.groups) : null;
      const groupName = (G) => (byCol ? `${G.name}${byCol.unit ? ` ${byCol.unit}` : ''}` : G.name);
      const stat = (G, c) => {
        if (c.of != null) return byCol && c.id === byCol.id ? groupName(G) : '';
        const m = G.mean[c.id];
        if (m == null) return '<span class="dash">–</span>';
        const d = dp(c.id, m) + 1, s = G.sd[c.id];
        return `${sign(c, m)}${m.toFixed(d)}${s != null ? ` <span class="sd">± ${s.toFixed(d)}</span>` : ''}`;
      };
      const meanRows = groups.length ? `<tbody class="lab-data-means"><tr class="lab-data-means-head"><td colspan="${D.columns.length + 1}">${TT.mean || 'Mean ± SD'}</td></tr>${groups.map((G) => `<tr><td><b>${byCol ? '' : G.name}</b>${byCol ? '' : ` <small>n = ${G.n}</small>`}</td>${D.columns.map((c) => `<td class="${c.calc ? 'calc' : ''}">${stat(G, c)}</td>`).join('')}</tr>`).join('')}</tbody>` : '';
      body.innerHTML = `<table class="lab-data-table"><thead><tr><th></th>${D.columns.map((c) => `<th>${word(c)}${c.unit && c.unit !== 'pH' ? ` <small>(${c.unit})</small>` : ''}</th>`).join('')}</tr></thead>
        <tbody>${D.rows.map((row) => `<tr><td><b>${rowName(row)}</b></td>${D.columns.map((c) => `<td class="${c.calc ? 'calc' : ''}">${cell(row, c)}</td>`).join('')}</tr>`).join('')}</tbody>${meanRows}</table>`;
      plot(D);
    },
  };
}

/** Mount a whole lab from its spec: stage, bench, steps, Watch camera, zoom levels, intro. */
export function runLab(spec, { local = {}, captions = new URLSearchParams(location.search).get('captions') } = {}) {
  spec = withStands(withWeighing(withClocks(spec), weighKind));
  const $ = (s) => document.querySelector(s);
  const views = Object.fromEntries(Object.entries(spec.views).map(([k, v]) => [k, { t: vec(v.t), p: vec(v.p) }]));
  const data = spec.table ? dataPanel(spec.table, spec) : null;
  const stage = createStage({ canvas: $('#scene'), views, controls: spec.controls, insets: (w, h) => (data ? data.insets(chromeInsets(w, h), w) : chromeInsets(w, h)) });
  const mat = createMaterials(stage);
  // a step's beat (its why, its levels' view) is its phase's index unless it says
  const beatOf_ = (d) => d.beat ?? Math.max(0, (spec.phases || []).findIndex((p) => p.steps.includes(d.id)));
  const lastBeat = Math.max(...spec.steps.map(beatOf_));
  // clickable: what the spec lists, else every prop the text names
  const targetDefs = spec.targets || spec.props.filter((d) => T.objects && T.objects[d.id]).map((d) => ({ key: d.id }));
  const targetKeys = new Set(targetDefs.map((d) => d.key));
  /* A step that only waits on the whole bench (a lapse with no obj) is clicked on the clock that
     shows the wait: the spec's timer, stopwatch or calendar, else the one withClocks added. */
  const subjectOf = (a) => (a.verb === 'transfer' ? a.from : a.verb === 'weigh' ? a.obj ?? a.from : a.obj);
  const waitsOnly = (d) => !(d.acts || []).map(subjectOf).some((id) => targetKeys.has(id)) && (d.acts || []).some((a) => a.verb === 'lapse' && a.obj == null);
  const clockOf = (d) => { const a = (d.acts || []).find(waits); return a ? clockId(spec, a) : null; };
  for (const d of spec.steps) {
    const c = !spec.targets && waitsOnly(d) && clockOf(d);
    if (c && !targetKeys.has(c)) { targetDefs.push({ key: c }); targetKeys.add(c); }
  }
  /* Every other prop answers clicks too, under its catalog name, so a tile or towel no text names
     still passes a click on to the sample it holds (interact.js heldTarget). Not the bench itself. */
  const pickDefs = spec.targets ? [] : spec.props.filter((d) => !targetKeys.has(d.id) && d.prop !== 'bench').map((d) => ({ key: d.id }));

  let S = { t: 0, clicks: {} };
  let root = null, B = null, lesson, ix, follow;
  const beatOf = () => { const s = STEPS[lesson ? lesson.step : 0]; return s ? s.beat : lastBeat; };
  const levelOf = (l) => {
    const params = Object.entries(l.params || {}).map(([k, src]) => [k, compile(src)]);
    return levelFromScene(local[l.scene], {
      env: stage.env, text: T.levels[l.key], stepIds: l.views, view: (v) => v,
      params: () => (B ? Object.fromEntries(params.map(([k, fn]) => [k, B.value(fn)])) : {}),
    });
  };
  const zoom = spec.levels && spec.levels.length ? createZoom(stage, {
    levels: spec.levels.map((l) => ({ key: l.key, world: levelOf(l), name: T.levels[l.key].name, meta: T.levels[l.key].meta, bg: l.bg })),
    getT: () => S.t,
    getStep: beatOf,
  }) : null;

  function rebuild() {
    if (root) { stage.scene.remove(root); disposeTree(root); }
    ix.clear();
    root = new THREE.Group();
    stage.scene.add(root);
    S = { t: 0, clicks: {} };
    B = buildBench(spec, mat, root, local);
    for (const d of [...targetDefs, ...pickDefs]) {
      const info = { ...(T.objects?.[d.key] || { name: catalogName(spec, CATALOG, d.key) }) };
      if (d.anchor) info.anchor = vec(d.anchor);
      const ring = d.ring || spec.props.find((p) => p.id === (d.obj || d.key))?.ring;   // the scene's word, over the prop's own and the derived
      if (ring) info.ring = ring;
      if (d.ringShape) info.ringShape = d.ringShape;
      if (d.ringAround) info.ringAround = B.props[d.ringAround].group;
      ix.register(d.key, B.props[d.obj || d.key].group, info);
      (d.group || []).forEach((id) => ix.addGroup(d.key, B.props[id].group));
    }
  }

  const clockTo = (t1, dur) => { const t0 = S.t; return anim(dur, (e, k) => { S.t = lerp(t0, t1, k); }, Ease.linear); };
  const close = (v, dur) => { if (!isInstant()) { follow.hold(); stage.focus(v, dur); } };
  const runList = async (list) => { for (const r of list) { if (r.focus) close(r.focus, r.dur); else await clockTo(r.to, r.dur); } };

  /* A step with no view frames the props its acts touch, from the start view's angle, at the
     distance that fits them; with none, the start view. */
  const framed = new Map();
  const startView = views[spec.start] || Object.values(views)[0];
  const viewOf = (key, frame) => {
    if (!B) return startView;
    if (!framed.has(key)) {
      const f = frame();
      if (!f) framed.set(key, startView);
      else {
        const dir = startView.p.clone().sub(startView.t).normalize();
        const fit = f.radius / Math.sin(THREE.MathUtils.degToRad(stage.camera.fov) / 2);
        const dist = clamp(fit * 1.1, stage.controls.minDistance, stage.controls.maxDistance);
        framed.set(key, { t: f.center, p: f.center.clone().addScaledVector(dir, dist) });
      }
    }
    return framed.get(key);
  };
  const derivedView = (i) => viewOf(i, () => B.frameOf(i));
  /* A lapse is watched close up: Watch holds on its container, framed as the lapse ends, the way
     the hand-tuned lab focuses on the tube while the DNA forms. */
  const special = [...((spec.watch && spec.watch.special) || [])];
  const lapseHold = (i) => {
    const L = B.lapseOf[i], name = `lapse:${i}`;
    // a wait of days frames its calendar with what it waits on
    const cal = (ids) => { const c = clockFor(L.secs) !== 'timer' && clockId(spec, { verb: 'lapse', secs: L.secs }); return c && B.props[c] && !ids.includes(c) ? [...ids, c] : ids; };
    stage.views[name] = viewOf(name, () => B.frameOf(i, (L.since, cal(L.ids.length ? L.ids : B.touched[i])), [L.over[1]]));
    if (!special.includes(name)) special.push(name);
    return [{ to: L.over[0], dur: L.over[0] - B.spans[i][0] }, { focus: name, dur: 1.6 }, { to: B.spans[i][1], dur: B.spans[i][1] - L.over[0] }];
  };
  /* A read is watched close up too: on the display, or on the ruler across what it measures, for
     the read's beat. */
  const readHold = (i) => {
    const list = B.readsOf[i] || [];
    if (!list.length) return null;
    const out = [];
    let t = B.spans[i][0];
    list.forEach((r, j) => {
      const name = `read:${i}:${j}`;
      stage.views[name] = viewOf(name, () => B.readFrame(r));
      if (!special.includes(name)) special.push(name);
      out.push({ to: r.t0, dur: r.t0 - t }, { focus: name, dur: 1.2 }, { to: r.t1, dur: r.t1 - r.t0 });
      t = r.t1;
    });
    if (B.spans[i][1] > t) out.push({ to: B.spans[i][1], dur: B.spans[i][1] - t });
    return out;
  };
  /* Captions keyed to acts: { act: 'key' } shows from the act's start, { act: { stage: 'key' } }
     from that stage's start; before the first, the first. */
  const actCues = (map, i) => {
    let list = null;
    return () => {
      if (!list) {
        list = [];
        for (const [name, v] of Object.entries(map)) {
          const r = B.named[i][name] || B.acts[name];
          if (!r) throw new Error(`spec: captions name no act '${name}'`);
          if (typeof v === 'string') list.push([r.t0, v]);
          else for (const [stage, k] of Object.entries(v)) list.push([stage === '*' ? r.t0 : r.edge(stage)[0], k]);   // '*': the act's start
        }
        list.sort((a, b) => a[0] - b[0]);
      }
      return list;
    };
  };

  // captions: 'default' ignores every authored caption, so each one shown is generated
  const authored = captions !== 'default';
  const generated = new WeakMap();   // bench → its default captions
  const defaults = () => {
    if (!generated.has(B)) generated.set(B, defaultCaptions({ spec, B, T, catalog: CATALOG, now: () => S.t }));
    return generated.get(B);
  };
  const generatedAt = (i) => { const list = defaults().steps[i]; return list.length ? cueAt(list, S.t) : STEPS[i].title; };
  /* A generated lab's words, read the way they were meant: an action written as "Click the borer to
     cut a core" follows the tooltip's own "Click to"; a prop id in bold is that prop's name. */
  const asAction = (a) => (spec.layout && typeof a === 'string' ? a.replace(/^\s*click\s+(?:on\s+)?(?:[^]*?\s)?to\s+/i, '') : a);
  const asNamed = (h) => (spec.layout && typeof h === 'string' ? h.replace(/<b>\s*([A-Za-z]\w*)\s*<\/b>/g, (m, id) => { const o = T.objects?.[id]; return o && spec.props.some((d) => d.id === id) ? `<b>${o.short || o.name}</b>` : m; }) : h);
  const STEPS = spec.steps.map((d, i) => {
    const tx = T.steps[d.id];
    const C = tx.captions || {};
    const beat = beatOf_(d);
    const first = (d.acts || []).map(subjectOf).find((id) => targetKeys.has(id));
    const s = { id: d.id, beat, title: tx.title, short: tx.short, action: asAction(tx.action), hint: asNamed(tx.hint), detail: asNamed(tx.detail), targets: d.targets || (first ? [first] : waitsOnly(d) && clockOf(d) ? [clockOf(d)] : []) };
    if (d.view) s.view = d.view; else Object.defineProperty(s, 'view', { get: () => derivedView(i), enumerable: true });
    /* A caption, in order: a t-keyed list, act and stage keys, the step's one caption, and where
       none is written (or its key has no text) the default generated from the acts (captions.js). */
    /* None written: the text's captions keyed by this step's act names, 'act' from its start and
       'act.stage' from that stage of its verb. */
    const own = {};
    for (const a of d.acts || []) {
      if (!a.name) continue;
      const stages = Object.keys(C).filter((k) => k.startsWith(a.name + '.')).map((k) => [k.slice(a.name.length + 1), k]);
      if (stages.length) own[a.name] = Object.fromEntries(C[a.name] !== undefined ? [['*', a.name], ...stages] : stages);
      else if (C[a.name] !== undefined) own[a.name] = a.name;
    }
    const caps = authored ? d.captions ?? d.caption ?? (Object.keys(own).length ? own : undefined) : null;
    const fallback = () => generatedAt(i);
    if (Array.isArray(caps)) { const list = caps.map(([t, k]) => [t, C[k]]); s.caption = list.every(([, c]) => c !== undefined) ? () => cueAt(list, S.t) : () => cueAt(list, S.t) ?? fallback(); }
    else if (caps && typeof caps === 'object') { const cues = actCues(caps, i); s.caption = () => cueAt(cues().map(([t, k]) => [t, C[k]]), S.t) ?? fallback(); }
    else if (caps && C[caps] !== undefined) s.caption = C[caps];
    else s.caption = fallback;
    const why = T.why && T.why[d.why ?? beat];
    if (d.why === false || !why) s.noWhy = true; else s.why = why.lab;
    const times = (d.acts || []).find((a) => a.times);
    const clicks = d.clicks || (times && !d.run ? Array.from({ length: times.times }, (_, k) => k) : null);
    if (clicks) {
      const n = clicks.length;
      const count = () => S.clicks[d.id] || 0;
      const seg = (k) => {   // a typed [to, dur], or the act's k-th share at its own seconds
        if (d.clicks) return d.clicks[k];
        const ends = B.clickEnds[i], from = k ? ends[k - 1] : B.spans[i][0];
        return [ends[k], ends[k] - from];
      };
      s.run = async () => { const k = count(); if (k >= n) return; S.clicks[d.id] = k + 1; await clockTo(...seg(k)); };
      s.isDone = () => count() >= n;
      s.progress = () => count() / n;
      if (tx.hintMore) s.hint = () => (count() === 0 ? asNamed(tx.hint) : fmt(asNamed(tx.hintMore), { n: count(), total: n }));
    } else {
      // a step with no run plays its acts at their own seconds, holding close on a lapse
      s.run = () => runList(d.run || (B.lapseOf[i] ? lapseHold(i) : readHold(i) || [{ to: B.spans[i][1], dur: B.spans[i][1] - B.spans[i][0] }]));
    }
    // the card's clock: a typed time-lapse, or the step's lapse under way at t (the last begun; a tie keeps the first)
    const lapse = () => {
      if (d.clock) return { over: d.clock.over, secs: d.clock.secs, since: 0 };
      if (!B) return null;
      let L = B.lapseOf[i];
      for (const x of B.lapsesOf[i]) if (x.over[0] <= S.t && x.over[0] > L.over[0]) L = x;
      return L;
    };
    if (d.clock || (d.acts || []).some(waits)) {
      s.clock = () => {
        const L = lapse();
        if (!L) return null;
        const [c0, c1] = L.over;
        if (S.t < c0) return null;
        const sec = lapseSecs(L, S.t);
        const h = Math.floor(sec / 3600), mm = String(Math.floor((sec % 3600) / 60)).padStart(2, '0');
        const d = Math.floor(sec / DAY), dh = Math.floor((sec % DAY) / 3600);
        const vars = { m: Math.floor(sec / 60), ss: String(sec % 60).padStart(2, '0'), h, mm, d, dh };
        // no clock text written (a generated lab): the elapsed time on its own
        if (tx.clock) return fmt(tx.clock, vars);
        if (L.since + L.secs >= DAY) return `${d} ${d === 1 ? 'day' : 'days'}${dh ? ` ${dh} h` : ''}`;   // a wait of days by the hour
        if (L.since + L.secs < 600) return `${vars.m}:${vars.ss}`;   // a short wait by the second; a soak by the minute
        return sec >= 3600 ? `${h} h ${mm} min` : `${vars.m} min`;
      };
    }
    return s;
  });
  const PHASES = spec.phases.map((p) => ({ ...T.phases[p.key], steps: p.steps }));

  let firstEnter = true;
  lesson = createLesson({
    zoom,
    levelWhy: (k, s) => (s && s.noWhy ? null : T.why?.[s ? s.beat : lastBeat]?.[k]),
    steps: STEPS,
    phases: PHASES,
    rebuild,
    panel: $('#stepsPanel'),
    completeHint: T.complete?.hint,
    completeWhy: T.why?.[lastBeat]?.lab,
    completeCaption: authored && T.complete?.caption ? T.complete.caption : () => defaults().complete,
    onEnter: (step) => {
      requestAnimationFrame(() => stage.resize());   // the card's new height changes the free area
      zoom?.onStep();
      if (!step) { const c = spec.complete || {}; if (c.view) stage.focus(c.view, c.dur); if (T.complete?.toast) toast(T.complete.toast, { icon: c.icon }); return; }
      if (firstEnter) { firstEnter = false; intro.started.then(() => stage.focus(step.view, 2.2)); return; }   // the opening move, after Start
      stage.focus(step.view);
    },
  });
  ix = createInteraction(stage, {
    zoom, targets: lesson.targets, busy: lesson.isBusy, onClick: lesson.click, status: lesson.status,
    markerStyle: new URLSearchParams(location.search).get('marker') || 'circle',
  });
  /* Watch's rig: the spec's, else the start view's angle at the distance the steps' own framings
     take (their median), so the camera sits as close as a typical step and pans along the bench. */
  const w = spec.watch || {};
  let rig = w.rig ? { t: vec(w.rig.t), p: vec(w.rig.p) } : null;
  if (!rig && spec.steps.some((d) => !d.view)) {
    rebuild();
    const vs = spec.steps.map((d, i) => derivedView(i)).filter((v) => v !== startView);
    if (vs.length) {
      const mid = (a) => a.sort((x, y) => x - y)[a.length >> 1];
      const t = new THREE.Vector3(startView.t.x, mid(vs.map((v) => v.t.y)), mid(vs.map((v) => v.t.z)));
      rig = { t, p: t.clone().addScaledVector(startView.p.clone().sub(startView.t).normalize(), mid(vs.map((v) => v.p.distanceTo(v.t)))) };
    }
  }
  follow = createFollowCam(stage, ix, {
    acting: lesson.acting,
    watching: () => lesson.mode === 'watch',
    ...(rig ? { rig } : {}),
    special, keepClose: w.keepClose,
  });

  function restart() { newSession(); firstEnter = false; lesson.restart(); }

  stage.onFrame((dt, now) => {
    lesson.update(dt);
    follow.update(dt);
    if (B) B.tick(S.t, now / 1000);
    if (B && data) data.render(B.table(S.t), () => B.table(B.spans[B.spans.length - 1][1]));
    zoom?.update(dt);
    ix.update();
  });

  const intro = createIntro(stage);
  bindChrome({ stage, zoom, restart, expose: { get S() { return S; }, get B() { return B; }, lesson, ix, stage, follow, zoom, STEPS, intro, spec } });
  stage.focus(views[spec.start], 0);
  lesson.start();
  stage.start();
  return { stage, lesson, get B() { return B; }, get S() { return S; } };
}
