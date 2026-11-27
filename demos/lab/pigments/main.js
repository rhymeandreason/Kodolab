/* Plant pigments: paper chromatography of spinach. A pencil line, a coin rolled over a leaf to load
 * the pigment, a strip hung in nonpolar solvent, the front climbing and the green line coming apart
 * into four bands, then R_f measured in the panel.
 *
 * Bench state is S, recreated by rebuild(): one 0..1 progress per action (S.pencil, S.load,
 * S.pour, S.hang, S.mark) and the development parameter S.u, which the watch step scrubs. pose()
 * places everything from S alone, so replays and scrubbing agree. The strip, the paper level and
 * the panel all read model.js. */
import * as THREE from 'three';
import {
  V3, Q, clamp, lerp, smooth, Ease, anim, newSession, reseed, gauss, disposeTree, toast, isInstant,
  createStage, createMaterials, createInteraction, createLesson, createFollowCam, createIntro, createZoom, chromeInsets, bindChrome, PHONE,
  makeBench, makeWorkMat, makePencil, makeLeaf, makeReagentBottle, makeTimer, makeTubeRack, makeStream, pour, ph, win, T, fmt,
  makeChromaStrip, makeChromaTube, makeCoin, makeRuler,
} from '../lab.js';
import { STRIP, ORIGIN, DIP, STOP, PASSES, DEV_MIN, secAt, PIGMENTS, RESIDUE, drawRf, bandsAt } from './model.js';
import { createPaper } from './paper.js';
import { createMolecule } from './molecule.js';

const $ = (s) => document.querySelector(s);

// =========================================================================
// Development: the watch step's parameter u, and the front it puts on the strip
// =========================================================================
/* u runs 0..1 over the watch step. front − DIP ∝ u^0.75, so the real clock (secAt, Washburn:
 * t ∝ (front − DIP)²) goes as u^1.5: the time-lapse speeds up as the front slows, and the
 * opening seconds, when the solvent reaches the line, are not over in a blink. */
const U_EXP = 0.75;
const DEV_REAL = 26;                       // real seconds the watch step takes at rate 1
const frontOfU = (u) => DIP + (STOP - DIP) * Math.pow(clamp(u), U_EXP);
/* With the paper level open, the time-lapse crawls while the front crosses its window. */
const SLOW = { lo: ORIGIN - 0.15, hi: ORIGIN + 0.25, rate: 0.035 };

// =========================================================================
// Layout and views
// =========================================================================
/* The towel on the left holds the strip, the leaf and the coin; the pencil and ruler lie beside
 * it; the tube stands in its rack at the back right with the solvent and the timer. The strip lies
 * face up with its point toward the reader. */
const TOWEL = { x: -9, z: 3, w: 18, d: 20 };
const STRIP_AT = { x: -11, z: 11 };       // where the strip's point lies; it runs away along −z
const POS = {
  leaf: V3(-3.6, 0, 1.5), coin: V3(-3.2, 0, 10.5),
  pencil: V3(3.2, 0.34, -5), ruler: V3(7, 0, 13),
  rack: V3(24, 0, -6), bottle: V3(33, 0, -3), timer: V3(19, 0, 7), cork: V3(29.5, 0, -12),
};
const Q_FLAT = Q(-Math.PI / 2, 0, 0);      // strip lying face up, point toward the reader
const Q_UP = new THREE.Quaternion();       // strip hanging, face toward the reader
const Q_PENCIL = Q(Math.PI / 2, 0, 0);     // pencil lying with its point toward the reader
const Q_RULER = Q(0, Math.PI / 2, 0);      // ruler lying along −z, its measuring edge toward +x
const Q_RULER_DRAW = Q(0, Math.PI, 0);     // ruler along −x, its measuring edge toward −z
const COIN_EDGE = Q(Math.PI / 2, 0, 0);    // coin on its edge, rolling along x

const VIEWS = {
  overview: { t: V3(8, 3, 0), p: V3(8, 62, 84) },
  strip: { t: V3(-5, 0, 6), p: V3(-2, 27, 29) },     // pencil clear of the zoom insets on the right
  tube: { t: V3(21, 14, -5), p: V3(20, 28, 68) },   // the bottle and the tube
  hang: { t: V3(4.5, 13, -5), p: V3(3.4, 29, 77) },   // the towel's strip and the tube, high enough for the strip lifted over it
  develop: { t: V3(31, 12.5, -5), p: V3(29, 18.5, 50) },   // the tube left of the card, all of it in frame
  mark: { t: V3(-4, 4, 1), p: V3(-2, 38, 44) },
  measure: { t: V3(-10, 0, 3), p: V3(-9, 30, 24) },
  done: { t: V3(4, 3, 1), p: V3(4, 46, 62) },
};

// =========================================================================
// Stage and zoom levels
// =========================================================================
const PANEL_W = 340;
const panelOpen = () => document.body.classList.contains('pig-panel-open');
const stage = createStage({
  canvas: $('#scene'),
  views: VIEWS,
  controls: { minDistance: 6, maxDistance: 170 },
  insets: (w, h) => {
    const r = chromeInsets(w, h, { bottom: w > PHONE || !panelOpen() ? [] : ['.pig-panel'] });
    if (w > PHONE && panelOpen()) r.right = Math.min(PANEL_W + 24, w * 0.32);
    return r;
  },
});
const mat = createMaterials(stage);

let S = null, B = null, R = null, root = null;
let lesson, ix;
const MEAS = { picks: {}, answer: null };   // the panel's measurements and the answer: off the bench, a rebuild keeps them

const stepId = () => (lesson && STEPS[lesson.step] ? STEPS[lesson.step].id : null);
const frontNow = () => (S && S.hang >= 1 ? frontOfU(S.u) : 0);
const lineNow = () => (S ? ph(S.load, 0.1, 0.9, Ease.linear) : 0);
/** The coin pressing on the line: one bump per pass. */
function pressNow() {
  if (!S || S.load <= 0.1 || S.load >= 0.9) return 0;
  const p = ((S.load - 0.1) / 0.8) * PASSES;
  return Math.sin(Math.PI * (p % 1));
}
function zoomState() {
  const front = frontNow();
  return {
    step: stepId(), pencil: S ? ph(S.pencil, 0.35, 0.75, Ease.linear) : 0, line: lineNow(), press: pressNow(),
    hung: !!S && S.hang >= 1 && S.mark < 0.3, front, dev: front ? (front - DIP) / (STOP - DIP) : 0, sec: front ? secAt(front) : 0,
    rf: R ? R.rf : PIGMENTS.map((p) => p.rf), dry: S ? ph(S.mark, 0.3, 0.9, Ease.linear) : 0,
  };
}
const zoom = createZoom(stage, {
  levels: [
    { key: 'paper', world: () => createPaper(stage.env), name: T.levels.paper.name, meta: T.levels.paper.meta, bg: '#f4f1e8' },
    { key: 'mol', world: () => createMolecule(stage.env), name: T.levels.mol.name, meta: T.levels.mol.meta, bg: '#eef1ea' },
  ],
  getT: zoomState,
  getStep: () => (lesson ? Math.min(lesson.step, STEPS.length) : 0),
});

// =========================================================================
// The bench
// =========================================================================
function place(prop, pos, q) {
  prop.group.position.copy(pos);
  if (q) prop.group.quaternion.copy(q);
  root.add(prop.group);
  return prop;
}
const objText = (k) => T.objects[k];
const SOLVENT = { color: 0xf3f6e4, level: 1.2 };

function rebuild() {
  if (root) { stage.scene.remove(root); disposeTree(root); }
  ix.clear();
  root = new THREE.Group();
  stage.scene.add(root);
  reseed('rf');
  R = { rf: drawRf(gauss) };
  S = { pencil: 0, load: 0, pour: 0, hang: 0, u: 0, mark: 0, key: {} };

  place(makeBench(mat), V3());
  const towel = place(makeWorkMat(mat, { w: TOWEL.w, d: TOWEL.d, color: 0x2e3a46 }), V3(TOWEL.x, 0, TOWEL.z));   // dark, so the white strip reads
  const towelTop = new THREE.Box3().setFromObject(towel.group).max.y;
  const strip = place(makeChromaStrip(mat), V3(), Q_FLAT);
  const leaf = place(makeLeaf(mat, { seed: 3 }), POS.leaf);
  const coin = place(makeCoin(mat), POS.coin);
  const pencil = place(makePencil(mat), POS.pencil, Q_PENCIL);
  const ruler = place(makeRuler(mat, { len: 20 }), POS.ruler, Q_RULER);
  const rack = place(makeTubeRack(mat, { holes: 1 }), POS.rack);
  const tube = place(makeChromaTube(mat, { liquidColor: SOLVENT.color }), POS.rack.clone().add(rack.holes[0]));
  const bottle = place(makeReagentBottle(mat, { ...T.props.bottle, color: '#b45309', liquidColor: SOLVENT.color, glass: '#6b3d0c', glassOpacity: 0.78 }), POS.bottle, Q(0, -0.5, 0));
  const timer = place(makeTimer(mat), POS.timer, Q(0, -0.3, 0));
  const stream = makeStream(mat, root, { color: SOLVENT.color });
  const leafBox = new THREE.Box3().setFromObject(leaf.group);
  B = { towel, towelTop, strip, leaf, leafLift: towelTop + 0.12 - leafBox.min.y, coin, pencil, ruler, rack, tube, bottle, timer, stream, host: {} };
  tube.liquid.setLevel(0);
  B.pour = buildPour();

  ix.register('pencil', pencil.group, objText('pencil'));
  ix.register('coin', coin.group, objText('coin'));
  ix.register('leaf', leaf.group, objText('leaf'));
  ix.register('ruler', ruler.group, objText('ruler'));
  ix.register('strip', strip.group, objText('strip'));
  ix.register('bottle', bottle.group, objText('bottle'));
  ix.register('tube', tube.group, { ...objText('tube'), anchor: V3(0, 21, 0) });
  pose(true);
}

// =========================================================================
// pose(): the bench from S
// =========================================================================
const _a = V3(), _b = V3(), _q = new THREE.Quaternion(), _m = new THREE.Matrix4();
const up = (p, y) => V3(p.x, y, p.z);
/** A point along keyframes [[w, Vector3], ...], eased per segment. */
function track(w, keys, out) {
  if (w <= keys[0][0]) return out.copy(keys[0][1]);
  for (let k = 1; k < keys.length; k++) {
    if (w <= keys[k][0]) {
      const [w0, p0] = keys[k - 1], [w1, p1] = keys[k];
      return out.lerpVectors(p0, p1, smooth((w - w0) / (w1 - w0)));
    }
  }
  return out.copy(keys[keys.length - 1][1]);
}

/** The strip lying on the towel: its group position with the point at STRIP_AT. */
const stripFlatPos = () => V3(STRIP_AT.x, B.towelTop + 0.02, STRIP_AT.z);
/** A point on the lying strip, `y` cm up from the point. */
const onStrip = (y, x = 0, lift = 0) => V3(STRIP_AT.x + x, B.towelTop + 0.03 + lift, STRIP_AT.z - y);

/** The cork, in world space: seated, lifted aside for the pour, or carrying the strip. */
function corkPose(out) {
  const seat = B.tube.group.localToWorld(B.tube.anchors.seat.clone()), seatedY = seat.y, aside = POS.cork.clone();
  aside.y = 0.4;
  const hover = up(seat, seatedY + STRIP.len + 1.5);
  const k1 = S.pour, k2 = S.hang, k3 = S.mark;
  if (k3 > 0) {   // lift the strip out and carry it over the towel, then the cork goes back
    const over = V3(STRIP_AT.x, B.towelTop + STRIP.len + 6, STRIP_AT.z - STRIP.len / 2);
    return track(k3, [[0, seat], [0.12, hover], [0.3, over], [0.36, over], [0.5, hover], [0.6, seat]], out);
  }
  if (k2 > 0) return track(k2, [[0, seat], [0.18, hover], [0.45, hover], [0.85, seat]], out);
  return track(k1, [[0, seat], [0.08, up(seat, seatedY + 4)], [0.18, aside], [0.8, aside], [0.88, up(seat, seatedY + 4)], [0.95, seat]], out);
}
/** Is the strip on the cork's clip right now? */
const stripHung = () => (S.hang >= 0.42 && S.mark < 0.34);

/* The solvent pour: the bottle tips in place with its spout pinned just over the tube's mouth
   (clear at zero), and the tube's level stays the lab's. */
function buildPour() {
  B.tube.group.updateWorldMatrix(true, false);
  const mouth = B.tube.group.localToWorld(B.tube.anchors.mouth.clone());
  return pour(B.bottle, B.tube, { at: V3(mouth.x + 0.4, mouth.y + 1.2, mouth.z), clear: V3(), axis: V3(0, 0, 1), tilt: 1.95, arc: 6 });
}
// S.pour at the edges of approach, tip, flow, untip, return
const POUR_AT = [0.12, 0.3, 0.38, 0.64, 0.72, 0.88];

function pose(force = false) {
  const changed = (k, v) => { if (!force && S.key[k] === v) return false; S.key[k] = v; return true; };
  const front = frontNow();

  // the pencil: draw along the ruler at the origin, later tick the front
  if (changed('pencil', `${S.pencil}|${S.mark}`)) {
    const P = B.pencil, tipL = P.anchors.end;
    const lean = V3(0.42, 0.85, 0.32).normalize().negate();
    const qW = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), lean);
    const writeAt = (y, k) => onStrip(y, lerp(-STRIP.w / 2 - 0.15, STRIP.w / 2 + 0.15, k), 0.02);
    let tip = null, w = 0;
    if (S.mark > 0.52 && S.mark < 0.86) { const k = (S.mark - 0.52) / 0.34; w = win(k, 0, 0.2, 0.8, 1); tip = writeAt(STOP, ph(k, 0.25, 0.7)); }
    else if (S.pencil > 0 && S.pencil < 1) { w = win(S.pencil, 0.1, 0.3, 0.8, 0.95); tip = writeAt(ORIGIN, ph(S.pencil, 0.35, 0.75)); }
    if (tip && w > 0) {
      const rest = POS.pencil.clone().add(tipL.clone().applyQuaternion(Q_PENCIL));
      _a.lerpVectors(rest, tip, w); _a.y += Math.sin(Math.PI * w) * 4 * (1 - w);
      _q.copy(Q_PENCIL).slerp(qW, w);
      P.group.quaternion.copy(_q);
      P.group.position.copy(_a).sub(tipL.clone().applyQuaternion(_q));
    } else { P.group.quaternion.copy(Q_PENCIL); P.group.position.copy(POS.pencil); }
  }

  // the ruler: under the line while it is drawn; then alongside the dried strip, 0 on the line
  if (changed('ruler', `${S.pencil}|${S.mark}`)) {
    const home = POS.ruler, R0 = B.ruler;
    // drawing: turned so its body covers the point and its edge runs along the line
    const draw = V3(STRIP_AT.x + 10, B.towelTop + 0.03, STRIP_AT.z - ORIGIN + 0.06);
    // measuring: left of the strip, edge against it, 0 on the line
    const meas = V3(STRIP_AT.x - STRIP.w / 2 - 0.08, B.towelTop + 0.03, STRIP_AT.z - ORIGIN);
    const kd = win(S.pencil, 0, 0.2, 0.85, 1), km = ph(S.mark, 0.86, 1);
    if (km > 0) { R0.group.position.lerpVectors(home, meas, km); R0.group.quaternion.copy(Q_RULER); }
    else { R0.group.position.lerpVectors(home, draw, kd); R0.group.quaternion.copy(Q_RULER).slerp(Q_RULER_DRAW, kd); }
    R0.group.position.y += Math.sin(Math.PI * Math.max(kd, km > 0 && km < 1 ? km : 0)) * 2;
  }

  // the leaf and the coin: lay the leaf over the line, roll the coin along it PASSES times
  if (changed('load', S.load)) {
    const k = S.load, L = B.leaf, C = B.coin, r = C.radius;
    const over = onStrip(ORIGIN + 0.2, 0.6); over.y = B.leafLift + 0.02;
    const home = V3(POS.leaf.x, B.leafLift, POS.leaf.z);
    const pass = clamp(((k - 0.1) / 0.8) * PASSES, 0, PASSES), pi = Math.min(PASSES - 1, Math.floor(pass));
    const shift = V3((pi - PASSES / 2) * 0.25, 0, 0);   // fresh leaf each pass
    const kl = win(k, 0, 0.09, 0.91, 1);
    L.group.position.lerpVectors(home, over.clone().add(k > 0.1 && k < 0.9 ? shift : V3()), kl);
    L.group.position.y += Math.sin(Math.PI * kl) * (kl < 1 ? 2.5 : 0);
    L.group.rotation.set(0, lerp(0, Math.PI / 2, kl), 0);
    const kc = win(k, 0.02, 0.1, 0.9, 0.98);
    const surf = B.leafLift + 0.2;
    if (kc > 0) {
      const span = STRIP.w / 2 + 0.6, f = pass - pi, dir = pi % 2 ? -1 : 1;
      const x = k <= 0.1 ? -span : k >= 0.9 ? span * (PASSES % 2 ? 1 : -1) : -span * dir + 2 * span * dir * smooth(f);
      const onLine = onStrip(ORIGIN, x); onLine.y = surf + r;
      const rest = POS.coin.clone(); rest.y = 0;
      _a.lerpVectors(rest, onLine, kc); _a.y += Math.sin(Math.PI * kc) * 3;
      const qRoll = new THREE.Quaternion().setFromAxisAngle(V3(0, 0, 1), -x / r).multiply(COIN_EDGE);
      _q.identity().slerp(qRoll, kc);
      C.group.quaternion.copy(_q);
      C.group.position.copy(_a).sub(V3(0, C.t / 2, 0).applyQuaternion(_q));
    } else { C.group.quaternion.identity(); C.group.position.copy(POS.coin); }
  }

  // the solvent: cork aside, the bottle pours ~1 cm into the tube, cork back on
  if (changed('pour', S.pour)) {
    const k = S.pour, tube = B.tube;
    B.pour.along(k, POUR_AT);
    B.bottle.cap.visible = !(k > 0.1 && k < 0.9);
    tube.liquid.setLevel(SOLVENT.level * ph(k, 0.38, 0.68, Ease.linear));
  }

  // the cork, and the strip: lying, flying to the clip, hanging in the tube, back on the towel
  if (changed('strip', `${S.pour}|${S.hang}|${S.mark}`)) {
    const cork = B.tube.cork.group, tube = B.tube;
    corkPose(_a);
    cork.position.copy(tube.group.worldToLocal(_a.clone()));
    tube.group.updateMatrixWorld(true);
    const clipW = cork.localToWorld(B.tube.cork.anchors.clip.clone());
    const St = B.strip, hangPos = clipW.clone().sub(St.anchors.clip);
    if (stripHung()) {
      St.group.quaternion.copy(Q_UP); St.group.position.copy(hangPos);
    } else if (S.hang > 0 && S.mark <= 0) {   // flying to the clip
      const k = ph(S.hang, 0, 0.42);
      const flat = stripFlatPos(), lift = up(flat, flat.y + 8);
      St.group.position.copy(track(k, [[0, flat], [0.3, lift], [1, hangPos]], _b));
      St.group.quaternion.copy(Q_FLAT).slerp(Q_UP, ph(k, 0.15, 0.8));
    } else if (S.mark >= 0.34) {              // unclipped and laid back down
      const k = ph(S.mark, 0.34, 0.5);
      const flat = stripFlatPos();
      St.group.position.lerpVectors(hangPos, flat, k);
      St.group.quaternion.copy(Q_UP).slerp(Q_FLAT, k);
      if (k >= 1) St.group.position.copy(flat);
    } else { St.group.quaternion.copy(Q_FLAT); St.group.position.copy(stripFlatPos()); }
    const host = stripHung() ? 'tube' : 'strip';
    if (B.host.strip !== host) { ix.addGroup(host, St.group); B.host.strip = host; }
  }

  // what the paper shows
  const pen = ph(S.pencil, 0.35, 0.75, Ease.linear), line = lineNow();
  const dry = ph(S.mark, 0.3, 0.9, Ease.linear);
  const markY = S.mark > 0.6 ? STOP : null;
  if (changed('paper', [pen, line, front, dry, markY].join())) {
    const St = B.strip;
    St.setPencil(pen);
    St.setPigment(line);   // the strip fades each pigment off the line as its band leaves
    St.setWet(front);
    St.setBands(front > 0 ? bandsAt(front, R.rf, line) : [], { ...RESIDUE, amount: RESIDUE.amount * line });
    St.setFrontMark(markY);
    St.setDry(dry);
  }

  // the timer reads the development clock
  if (changed('timer', front)) B.timer.draw(front ? secAt(front) : 0, front > 0 && S.u < 1);
  root.updateMatrixWorld(true);
}

/** Effects posed from S plus the wall clock: the pour stream. */
function tickFx() {
  if (!S) return;
  const kTilt = win(S.pour, 0.3, 0.38, 0.64, 0.72);
  if (kTilt > 0.5) {
    const L = B.tube.liquid;
    B.stream.set(B.bottle.group.localToWorld(B.bottle.anchors.neck.clone()), L.level > 0.01 ? L.surfaceY() : B.tube.group.localToWorld(B.tube.anchors.floor.clone()).y, 0.5);
  } else B.stream.hide();
}

// =========================================================================
// The panel: the dried strip drawn large, a ruler, and the R_f table
// =========================================================================
const PX = 26;                       // px per cm on the panel's strip
const PAD = { t: 14, b: 14 };
const CAN_H = Math.round(STRIP.len * PX + PAD.t + PAD.b), CAN_W = 112;
const STRIP_X = 16;                  // left edge of the drawn strip, px
const yPx = (cm) => PAD.t + (STRIP.len - cm) * PX;
const cmOf = (py) => STRIP.len - (py - PAD.t) / PX;
const mm = (cm) => Math.round(cm * 10);
const FRONT_MM = () => mm(STOP - ORIGIN);
const finalBands = () => bandsAt(STOP, R.rf, 1);
const hex = (c) => new THREE.Color(c);

function buildPanel() {
  const P = T.panel;
  $('#pigPanel').innerHTML = `
    <div class="panel-head"><span class="panel-title"><i class="ph ph-ruler"></i>${P.title}</span><span class="pig-hint" id="pigHint"></span></div>
    <div class="pig-body">
      <canvas id="pigStrip" width="${CAN_W * 2}" height="${CAN_H * 2}" style="width:${CAN_W}px;height:${CAN_H}px"></canvas>
      <div class="pig-side">
        <table class="pig-table"><tbody id="pigRows"></tbody></table>
        <div class="pig-front"><span>${P.front}</span><b id="pigFront"></b></div>
      </div>
    </div>`;
  $('#pigStrip').addEventListener('click', onStripClick);
}

/** The strip's colour at height y (cm): white paper with each band's density multiplied over it. */
function paperAt(y, bands) {
  const c = new THREE.Color(0.985, 0.98, 0.955);
  const dye = (col, d) => { const k = clamp(d); c.r *= 1 - k * (1 - col.r); c.g *= 1 - k * (1 - col.g); c.b *= 1 - k * (1 - col.b); };
  for (const b of bands) dye(hex(b.color), b.amount * (0.07 / b.sigma) * Math.exp(-((y - b.y) ** 2) / (2 * b.sigma ** 2)) * 3.2);
  dye(hex(RESIDUE.color), RESIDUE.amount * Math.exp(-((y - ORIGIN) ** 2) / (2 * 0.06 ** 2)));
  return c;
}

function drawStrip() {
  const cv = $('#pigStrip'), x = cv.getContext('2d');
  x.setTransform(2, 0, 0, 2, 0, 0);
  x.clearRect(0, 0, CAN_W, CAN_H);
  const W = STRIP.w * PX, bands = finalBands();
  const shape = () => {
    x.beginPath();
    x.moveTo(STRIP_X, yPx(STRIP.len)); x.lineTo(STRIP_X + W, yPx(STRIP.len));
    x.lineTo(STRIP_X + W, yPx(STRIP.point)); x.lineTo(STRIP_X + W / 2, yPx(0)); x.lineTo(STRIP_X, yPx(STRIP.point)); x.closePath();
  };
  x.save(); shape(); x.shadowColor = 'rgba(30,40,30,0.18)'; x.shadowBlur = 8; x.shadowOffsetY = 2; x.fillStyle = '#fff'; x.fill(); x.restore();
  x.save(); shape(); x.clip();
  for (let py = Math.floor(yPx(STRIP.len)); py < yPx(0); py++) {
    const c = paperAt(cmOf(py + 0.5), bands);
    x.fillStyle = `rgb(${c.r * 255 | 0},${c.g * 255 | 0},${c.b * 255 | 0})`;
    x.fillRect(STRIP_X, py, W, 1);
  }
  x.restore();
  // pencil lines: the origin and the front
  x.strokeStyle = 'rgba(70,70,75,0.75)'; x.lineWidth = 1;
  for (const y of [ORIGIN, STOP]) { x.beginPath(); x.moveTo(STRIP_X + 2, yPx(y)); x.lineTo(STRIP_X + W - 2, yPx(y)); x.stroke(); }
  // the ruler, 0 on the origin line
  const rx = STRIP_X + W + 8;
  x.fillStyle = 'rgba(214,232,240,0.55)'; x.fillRect(rx, yPx(STOP + 0.4), 30, (STOP + 0.4 - ORIGIN + 0.4) * PX);
  x.strokeStyle = '#4a5866'; x.fillStyle = '#4a5866'; x.font = '600 9px Inter, system-ui'; x.textBaseline = 'middle';
  for (let m = 0; m <= mm(STOP + 0.3 - ORIGIN); m++) {
    const py = yPx(ORIGIN + m / 10), len = m % 10 === 0 ? 10 : m % 5 === 0 ? 7 : 4;
    x.beginPath(); x.moveTo(rx, py + 0.5); x.lineTo(rx + len, py + 0.5); x.lineWidth = 0.6; x.stroke();
    if (m % 10 === 0) x.fillText(String(m / 10), rx + 13, py);
  }
  // the student's measurements
  PIGMENTS.forEach((p) => {
    const d = MEAS.picks[p.key]; if (d == null) return;
    const py = yPx(ORIGIN + d / 10);
    x.strokeStyle = '#111'; x.lineWidth = 1.5;
    x.beginPath(); x.moveTo(STRIP_X - 8, py); x.lineTo(STRIP_X + W + 4, py); x.stroke();
    x.beginPath(); x.arc(STRIP_X - 11, py, 3, 0, 7); x.fillStyle = p.color; x.fill(); x.stroke();
  });
}

function renderPanel() {
  const P = T.panel, F = FRONT_MM();
  $('#pigFront').innerHTML = fmt(P.mm, { d: F });
  const order = PIGMENTS.map((p, i) => ({ p, i }));
  $('#pigRows').innerHTML = order.map(({ p }) => {
    const d = MEAS.picks[p.key];
    return `<tr class="${d == null ? 'todo' : 'got'}"><td><span class="sw" style="background:${d == null ? 'transparent' : p.color}"></span></td>
      <td><b>${d == null ? '<span class="dash">?</span>' : P.names[p.key]}</b>${d == null ? '' : `<small>${fmt(P.rfFormula, { d, f: F, rf: (d / F).toFixed(2) })}</small>`}</td>
      <td class="num">${d == null ? '' : fmt(P.mm, { d })}</td></tr>`;
  }).join('');
  const n = Object.keys(MEAS.picks).length;
  $('#pigHint').textContent = n === PIGMENTS.length ? P.done : `${n} / ${PIGMENTS.length}`;
  drawStrip();
}

function onStripClick(ev) {
  if (!lesson || lesson.step !== MEASURE || lesson.mode === 'watch') return;
  const r = ev.currentTarget.getBoundingClientRect();
  const y = cmOf((ev.clientY - r.top) * (CAN_H / r.height));
  const xpx = (ev.clientX - r.left) * (CAN_W / r.width);
  if (xpx < STRIP_X - 12 || xpx > STRIP_X + STRIP.w * PX + 40) return;
  const bands = finalBands();
  let best = -1, bd = Infinity;
  bands.forEach((b, i) => { const d = Math.abs(y - b.y); if (d < Math.max(0.25, 1.6 * b.sigma) && d < bd) { bd = d; best = i; } });
  if (best < 0) { toast(T.panel.miss, { icon: 'ph-crosshair' }); return; }
  const key = PIGMENTS[best].key;
  if (MEAS.picks[key] != null) { toast(T.panel.again, { icon: 'ph-check' }); return; }
  MEAS.picks[key] = Math.max(0, mm(y - ORIGIN));
  renderPanel();
  if (Object.keys(MEAS.picks).length === PIGMENTS.length) setTimeout(() => { if (lesson.step === MEASURE) lesson.jumpTo(MEASURE + 1); }, 900);
}
/** Watch fills the table itself, with the true centres. */
function autoMeasure() {
  finalBands().forEach((b, i) => { MEAS.picks[PIGMENTS[i].key] = mm(b.y - ORIGIN); });
}

/** The ask step's card: the question, three answers, and right / try again. */
const canAnswer = () => lesson && lesson.mode !== 'watch' && lesson.step === ASK;
function mountAsk(el) {
  const P = T.panel;
  el.innerHTML = `<div class="card-ask">
    <p class="ask-q">${P.ask}</p>
    <div class="ask-answers">${Object.entries(P.answers).map(([k, a]) => `<button type="button" data-a="${k}">${a.text}</button>`).join('')}</div>
    <p class="ask-verdict" hidden></p>
  </div>`;
  const v = el.querySelector('.ask-verdict');
  const sync = () => {
    const pick = MEAS.answer, right = pick && P.answers[pick].right;
    el.querySelectorAll('button[data-a]').forEach((b) => {
      b.className = b.dataset.a === pick ? (right ? 'right' : 'wrong') : '';
      b.disabled = !canAnswer() || !!right;
    });
    v.hidden = !pick;
    if (!pick) return;
    const rfOf = (k) => { const d = MEAS.picks[k] ?? mm(finalBands()[PIGMENTS.findIndex((p) => p.key === k)].y - ORIGIN); return (d / FRONT_MM()).toFixed(2); };
    v.className = 'ask-verdict ' + (right ? 'ok' : 'no');
    v.innerHTML = `<i class="ph-fill ${right ? 'ph-check-circle' : 'ph-x-circle'}"></i><span>${right ? fmt(P.right, { a: rfOf('chlA'), b: rfOf('chlB') }) : P.wrong[pick]}</span>`;
  };
  el.onclick = (ev) => {
    const btn = ev.target.closest('button[data-a]');
    if (!btn || !canAnswer()) return;
    MEAS.answer = btn.dataset.a;
    sync();
    if (P.answers[MEAS.answer].right) setTimeout(() => { if (lesson.step === ASK) lesson.jumpTo(ASK + 1); }, 2200);
  };
  sync();
}

// =========================================================================
// Steps
// =========================================================================
const C = Object.fromEntries(Object.entries(T.steps).map(([k, v]) => [k, v.captions]));
const card = (id, vars = {}) => {
  const { title, short, action, hint, detail, why } = T.steps[id];
  const f = (s) => (s === undefined ? undefined : fmt(s, vars));
  return Object.fromEntries(Object.entries({ title, short, action, hint: f(hint), detail: f(detail), why: f(why) }).filter(([, v]) => v !== undefined));
};
const go = (key, dur) => anim(dur, (e, k) => { S[key] = k; }, Ease.linear);
/* The mark step's camera, locked to S.mark rather than timed: it rises with the lift out of the
 * tube, then pans from wherever the step left it to the towel on the same window and easing as corkPose's carry (0.12..0.3), so
 * the strip never leaves frame. */
const CARRY = { t: V3(), p: V3() };
function carryCam(k, from) {
  if (stage.lastView === VIEWS.mark) return;
  if (k >= 0.3) { stage.glide(VIEWS.mark, 0); return; }
  const w = k < 0.12 ? 0 : smooth((k - 0.12) / 0.18);
  const rise = k < 0.24 ? 8 * Math.sin(Math.PI * k / 0.24) : 0;
  CARRY.t.lerpVectors(from.t, VIEWS.mark.t, w).y += rise;
  CARRY.p.lerpVectors(from.p, VIEWS.mark.p, w).y += rise;
  stage.glide(CARRY, 0);
}
const clockOf = (sec) => fmt(T.steps.develop.clock, { m: Math.floor(sec / 60), s: String(Math.floor(sec % 60)).padStart(2, '0') });

const STEPS = [
  { id: 'line', ...card('line', { cm: ORIGIN }), targets: ['pencil'], view: 'strip', caption: T.steps.line.caption, run: () => go('pencil', 4.2) },
  { id: 'load', ...card('load', { n: PASSES }), targets: ['coin'], view: 'strip',
    caption: () => (S.load < 0.9 ? C.load.roll : C.load.dark), run: () => go('load', 11) },
  { id: 'solvent', ...card('solvent', { cm: SOLVENT.level }), targets: ['bottle'], view: 'tube', caption: T.steps.solvent.caption, run: () => go('pour', 7) },
  { id: 'hang', ...card('hang'), targets: ['strip'], view: 'hang', caption: T.steps.hang.caption, run: () => go('hang', 6.5) },
  { id: 'develop', ...card('develop', { min: DEV_MIN, top: STRIP.len - STOP }), targets: [], view: 'develop',
    clock: () => clockOf(secAt(frontNow() || DIP)),
    caption: () => {
      const f = frontNow(), c = C.develop;
      if (f < ORIGIN) return c.wick;
      if (f < ORIGIN + 0.8) return c.reach;
      return S.u < 0.55 ? c.part : c.near;
    },
    watch: {
      duration: 1, get: () => S.u, set: (u) => { S.u = u; },
      rate: () => { const f = frontNow(); return (zoom.scale === 'paper' && f > SLOW.lo && f < SLOW.hi ? SLOW.rate : 1) / DEV_REAL; },
    } },
  // opens on the tube so it can be clicked; the camera moves to the towel as the strip comes out
  { id: 'mark', ...card('mark'), targets: ['tube'], view: 'develop', caption: T.steps.mark.caption,
    run: () => {
      follow.hold();
      const from = { t: stage.lastView.t.clone(), p: stage.lastView.p.clone() };   // the step's view, as the camera left it
      return anim(8, (e, k) => { S.mark = k; carryCam(k, from); }, Ease.linear);
    } },
  /* Measuring and answering happen in the panel and on the card, off the bench: they read MEAS,
     so a rebuild leaves them alone. Watch fills the table and skips the answer. */
  { id: 'measure', respond: true, ...card('measure'), targets: [], view: 'measure', caption: T.steps.measure.caption,
    isDone: () => lesson.mode === 'watch' || Object.keys(MEAS.picks).length === PIGMENTS.length,
    progress: () => Object.keys(MEAS.picks).length / PIGMENTS.length },
  { id: 'ask', respond: true, ...card('ask'), targets: [], view: 'measure', caption: T.steps.ask.caption, card: mountAsk,
    isDone: () => lesson.mode === 'watch' || (MEAS.answer && T.panel.answers[MEAS.answer].right),
    progress: () => (MEAS.answer ? 1 : 0) },
];
const MEASURE = STEPS.findIndex((s) => s.id === 'measure');
const ASK = STEPS.findIndex((s) => s.id === 'ask');
const PHASES = [
  { ...T.phases.prepare, icon: 'ph-pencil-simple', steps: ['line', 'load'] },
  { ...T.phases.run, icon: 'ph-drop', steps: ['solvent', 'hang', 'develop', 'mark'] },
  { ...T.phases.analyse, icon: 'ph-ruler', steps: ['measure', 'ask'] },
];

// =========================================================================
// Wire it together
// =========================================================================
function showPanel(on) {
  if (panelOpen() === on) return;
  document.body.classList.toggle('pig-panel-open', on);
  if (on) renderPanel();
  requestAnimationFrame(() => stage.resize());
}

let firstEnter = true;
lesson = createLesson({
  steps: STEPS,
  phases: PHASES,
  rebuild,
  panel: $('#stepsPanel'),
  zoom,
  levelCaption: zoom.caption,
  completeHint: T.complete.hint,
  completeWhy: T.complete.why,
  completeCaption: T.complete.caption,
  onEnter: (step) => {
    requestAnimationFrame(() => stage.resize());
    zoom.onStep();
    const i = lesson.step;
    if (i >= MEASURE && lesson.mode === 'watch' && Object.keys(MEAS.picks).length < PIGMENTS.length) autoMeasure();
    showPanel(i >= MEASURE);
    if (panelOpen()) renderPanel();
    if (!step) { stage.focus('done', 1.6); toast(T.complete.toast, { icon: 'ph-leaf' }); return; }
    if (firstEnter) { firstEnter = false; intro.started.then(() => stage.focus(step.view, 2.2)); return; }
    stage.focus(step.view);
  },
});
ix = createInteraction(stage, {
  targets: lesson.targets,
  busy: lesson.isBusy,
  onClick: lesson.click,
  status: lesson.status,
  zoom,
  markerStyle: new URLSearchParams(location.search).get('marker') || 'circle',
});
const follow = createFollowCam(stage, ix, {
  acting: lesson.acting,
  watching: () => lesson.mode === 'watch',
  rig: { t: V3(8, 4, 0), p: V3(8, 46, 66) },
  special: ['strip', 'develop', 'measure', 'done'],
});

function restart() {
  newSession();
  MEAS.picks = {};
  MEAS.answer = null;
  firstEnter = false;
  lesson.restart();
}

buildPanel();
stage.onFrame((dt) => {
  lesson.update(dt);
  follow.update(dt);
  zoom.update(dt);
  if (S) { pose(); tickFx(); }
  ix.update();
});

const intro = createIntro(stage);
bindChrome({ stage, restart, expose: { get S() { return S; }, get B() { return B; }, get R() { return R; }, zoomState, MEAS, lesson, ix, stage, follow, zoom, STEPS, intro } });

stage.focus(VIEWS.overview, 0);
lesson.start();
stage.start();
