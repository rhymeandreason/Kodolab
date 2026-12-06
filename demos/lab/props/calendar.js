/* Calendars: the days clock on the bench. Both are v2 props with the `dated` behaviour (state start,
 * days; clip tear), and draw their pages from lab/days.js, so a page is a pose of days elapsed and
 * never a stack of torn-off objects. In a spec lab the lab's real clock sets days (spec.js).
 *
 *   makeDayCalendar    a tear-off block pad in a plastic stand: month, big day number, weekday;
 *                      a page peels off as each day ends
 *   makeMonthCalendar  a tent desk calendar on a wire-O binding: the month grid, each day crossed
 *                      off as it ends, the page torn off when its month is done
 *
 * Origin: centre of the base, the page facing +z. anchors.face: the middle of the page. */
import * as THREE from 'three';
import { V3 } from '../core/math.js';
import { mesh } from '../core/geometry.js';
import { makeCanvas, canvasTex, FONT } from '../core/canvas.js';
import { toLinear } from '../materials.js';
import { live, paint } from './shapes.js';
import { prop, dated } from './behaviours.js';
import { START, MONTHS, WEEKDAYS, monthGrid, dayPage, monthPage, dateAt, monthDays, TEAR } from '../days.js';

const PAPER = '#f7f4ec', INK = '#1d2530', RED = '#d23b32';
const smooth = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); };

/** A page hung from its top edge (y = 0, hanging to -h), facing +z, that curls up from its bottom
 *  corner and comes away. pose(k): 0 flat, to 0.6 curled most of the way to the binding, then torn off and falling,
 *  gone at 1. at: where its top edge hangs. Returns { group, front, back, pose }. */
function tearPage(w, h, frontMat, backMat, { roll = 1, at = V3() } = {}) {
  const geo = new THREE.PlaneGeometry(w, h, 8, 32);
  geo.translate(0, -h / 2, 0);
  const P = geo.attributes.position, base = Float32Array.from(P.array);
  const g = new THREE.Group();
  const front = mesh(geo, frontMat, { cast: false }), back = mesh(geo, backMat, { cast: false });
  g.add(front, back);
  let last = -1;
  const pose = (k) => {
    k = Math.round(k * 400) / 400;
    if (k === last) return;
    last = k;
    const c = 0.8 * smooth(k / 0.6), d = smooth((k - 0.55) / 0.45);   // curled most of the way up, then torn
    for (let i = 0; i < P.count; i++) {
      const x = base[i * 3], s = -base[i * 3 + 1];
      // the curl line runs up the page, the right-hand corner leading
      const sc = h * (1 - c) * (1 - 0.4 * Math.sin(Math.PI * c) * (x / w + 0.5));
      if (s <= sc) { P.setXYZ(i, x, -s, 0); continue; }
      const R = roll * (0.8 + 1.4 * c), phi = (s - sc) / R;
      P.setXYZ(i, x, -(sc + R * Math.sin(phi)), R * (1 - Math.cos(phi)));
    }
    P.needsUpdate = true;
    geo.computeVertexNormals();
    g.position.set(at.x, at.y + 1.5 * d - 7 * d * d, at.z + 6 * d);
    g.rotation.set(-1.1 * d, 0, 0.35 * d);
    g.visible = k < 1;
    const op = 1 - smooth((k - 0.75) / 0.25);
    for (const m of [frontMat, backMat]) paint(g, m, (x) => { x.opacity = op; x.transparent = op < 1; x.depthWrite = op >= 1; });
  };
  return { group: g, front, back, pose };
}

/** A canvas-drawn page that redraws only when its key changes. */
function pageTex(w, h, ppc) {
  const c = makeCanvas(Math.round(w * ppc), Math.round(h * ppc)), tex = canvasTex(c);
  let key = null;
  return { tex, ctx: c.getContext('2d'), W: c.width, H: c.height, draw(k, fn) { if (k === key) return; key = k; fn(this.ctx, c.width, c.height); tex.needsUpdate = true; } };
}

/* ---------- the tear-off day calendar ---------- */

function drawDay(x, W, H, { y, m, d, wd }) {
  x.fillStyle = PAPER; x.fillRect(0, 0, W, H);
  x.fillStyle = RED; x.fillRect(0, 0, W, H * 0.17);
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = `700 ${Math.round(H * 0.085)}px ${FONT}`;
  x.fillText(`${MONTHS[m].toUpperCase()} ${y}`, W / 2, H * 0.09);
  x.fillStyle = wd === 0 ? RED : INK;
  x.font = `800 ${Math.round(H * 0.5)}px ${FONT}`;
  x.fillText(String(d), W / 2, H * 0.53);
  x.font = `600 ${Math.round(H * 0.08)}px ${FONT}`;
  x.fillText(WEEKDAYS[wd].toUpperCase(), W / 2, H * 0.87);
}

/** Tear-off day calendar, 9.5 × 11 cm pages in a 2.4 cm block, in a blue plastic stand that leans it
 *  back 18°: a red month band, the day number big (Sundays red), the weekday under it. start: the
 *  first day, 'YYYY-MM-DD'. v2 (dated): state start, days (days elapsed; set it and the right page
 *  is on top, a page peeling off across the end of each day); clip tear (the top page off). setDays(d).
 *  anchors face. */
export function makeDayCalendar(mat, { start = START, color = toLinear('#4f7b9e') } = {}) {
  const W = 9.5, H = 11, T = 2.4, A = THREE.MathUtils.degToRad(18), BEV = 0.1;
  const g = new THREE.Group();

  // the stand, a molded side profile extruded across: a front lip, a seat sloped to the lean, a back rest
  const sA = Math.sin(A), cA = Math.cos(A), seatY = 1.25, seatZ = 1.0;
  const back0 = [seatZ - T * cA, seatY - T * sA];
  const restTop = [back0[0] - 6 * sA, back0[1] + 6 * cA];
  const prof = [[2.0, 0], [2.0, 1.9], [seatZ + 0.25, 1.9], [seatZ + 0.25, seatY + 0.25 * Math.tan(A)], back0, restTop,
    [restTop[0] - 0.55 * cA, restTop[1] - 0.55 * sA], [back0[0] - 3.2, 0]];
  const shape = new THREE.Shape(prof.map(([z, y]) => new THREE.Vector2(z, y)));
  const sg = new THREE.ExtrudeGeometry(shape, { depth: W + 0.8 - 2 * BEV, bevelEnabled: true, bevelThickness: BEV, bevelSize: BEV, bevelSegments: 2 });
  sg.rotateY(-Math.PI / 2);
  sg.translate((W + 0.8 - 2 * BEV) / 2, BEV + 0.015, 0);
  g.add(mesh(sg, mat.make.solid(color, 0.4)));

  // the block of pages, leaning back on the seat, its front face at z = 0 of its own frame, held
  // off the seat and the back rest by their bevel and a gap
  const pad = new THREE.Group(), e = BEV + 0.04;
  pad.position.set(0, seatY + e * (cA + sA), seatZ + e * (cA - sA));
  pad.rotation.x = -A;
  const paper = mat.make.standard({ color: toLinear(PAPER), roughness: 0.9 });
  const block = mesh(new THREE.BoxGeometry(W, H - 0.4, T), paper);
  block.position.set(0, (H - 0.4) / 2, -T / 2);
  const glue = mesh(new THREE.BoxGeometry(W + 0.06, 0.45, T + 0.06), mat.make.solid(toLinear('#8c2a24'), 0.6));
  glue.position.set(0, H - 0.2, -T / 2);
  pad.add(block, glue);

  const Hp = H - 0.45;   // a page below the glued band
  const top = pageTex(W, Hp, 56), under = pageTex(W, Hp, 56);
  const underMesh = mesh(new THREE.PlaneGeometry(W, Hp), mat.make.standard({ map: under.tex, roughness: 0.85 }), { cast: false });
  underMesh.position.set(0, Hp / 2, 0.035);
  const frontMat = live(mat.make.standard({ map: top.tex, roughness: 0.85 }));
  const backMat = live(mat.make.standard({ color: toLinear('#ece7dc'), roughness: 0.9, side: THREE.BackSide }));
  const leaf = tearPage(W, Hp, frontMat, backMat, { roll: 0.9, at: V3(0, Hp, 0.07) });
  pad.add(underMesh, leaf.group);
  g.add(pad);

  g.updateMatrixWorld(true);
  const api = { group: g, pad, anchors: { face: pad.localToWorld(V3(0, H / 2, 0.1)) } };
  const draw = (s) => {
    const P = dayPage(s.start, s.days || 0);
    top.draw(`${P.page.y}-${P.page.m}-${P.page.d}`, (x, w, h) => drawDay(x, w, h, P.page));
    under.draw(`${P.next.y}-${P.next.m}-${P.next.d}`, (x, w, h) => drawDay(x, w, h, P.next));
    leaf.pose(P.tear);
  };
  const p = prop(api, [dated({ start, until: (s) => Math.floor(s.days || 0) + 1, lead: TEAR, apply: draw })]);
  p.setDays = (d) => p.set({ days: d });
  p.set({ days: 0 });
  return p;
}

/* ---------- the month calendar ---------- */

const BLUE = '#3f6f9e';
function drawMonth(x, W, H, { y, m, crossed = [], start = 0, today = 0 }) {
  x.fillStyle = PAPER; x.fillRect(0, 0, W, H);
  const head = H * 0.17, pad = W * 0.035;
  x.fillStyle = BLUE; x.fillRect(0, 0, W, head);
  x.fillStyle = '#fff'; x.textBaseline = 'middle';
  x.font = `700 ${Math.round(head * 0.55)}px ${FONT}`;
  x.textAlign = 'left'; x.fillText(MONTHS[m].toUpperCase(), pad, head * 0.54);
  x.textAlign = 'right'; x.fillText(String(y), W - pad, head * 0.54);
  const gx = pad, gw = W - 2 * pad, cw = gw / 7, wy = head + H * 0.065, gy = head + H * 0.11, ch = (H - gy - pad) / 6;
  x.textAlign = 'center'; x.font = `700 ${Math.round(H * 0.042)}px ${FONT}`;
  ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].forEach((s, c) => { x.fillStyle = c === 0 ? RED : '#5a6675'; x.fillText(s, gx + cw * (c + 0.5), wy); });
  x.strokeStyle = '#c9c3b5'; x.lineWidth = Math.max(1, W * 0.0018);
  for (let r = 0; r <= 6; r++) { x.beginPath(); x.moveTo(gx, gy + r * ch); x.lineTo(gx + gw, gy + r * ch); x.stroke(); }
  for (let c = 0; c <= 7; c++) { x.beginPath(); x.moveTo(gx + c * cw, gy); x.lineTo(gx + c * cw, gy + 6 * ch); x.stroke(); }
  const k = new Map(crossed.map((q) => [q.d, q.k]));
  monthGrid(y, m).forEach((row, r) => row.forEach((d, c) => {
    if (!d) return;
    const x0 = gx + c * cw, y0 = gy + r * ch;
    if (d === today) { x.fillStyle = '#fbe9a6'; x.fillRect(x0 + 1.5, y0 + 1.5, cw - 3, ch - 3); }
    x.fillStyle = c === 0 ? RED : INK; x.textAlign = 'left'; x.textBaseline = 'top';
    x.font = `600 ${Math.round(ch * 0.34)}px ${FONT}`;
    x.fillText(String(d), x0 + cw * 0.1, y0 + ch * 0.08);
    const cx = x0 + cw / 2, cy = y0 + ch * 0.58, rr = Math.min(cw, ch) * 0.32;
    if (d === start) { x.strokeStyle = '#2f8f5b'; x.lineWidth = ch * 0.07; x.beginPath(); x.arc(cx, cy, rr * 1.05, 0, Math.PI * 2); x.stroke(); }
    const kk = k.get(d);
    if (kk > 0) {   // a marker X: the first stroke, then the second
      x.strokeStyle = RED; x.lineWidth = ch * 0.1; x.lineCap = 'round';
      const a = Math.min(1, kk * 2), b = Math.max(0, kk * 2 - 1);
      x.beginPath(); x.moveTo(cx - rr, cy - rr); x.lineTo(cx - rr + 2 * rr * a, cy - rr + 2 * rr * a); x.stroke();
      if (b > 0) { x.beginPath(); x.moveTo(cx + rr, cy - rr); x.lineTo(cx + rr - 2 * rr * b, cy - rr + 2 * rr * b); x.stroke(); }
    }
  }));
  x.textBaseline = 'alphabetic';
}

/** Tent desk calendar, 21 cm wide and 16 cm tall, two kraft board panels on a wire-O binding, the
 *  month pages on the front panel: a blue band with the month and year, the weekdays (Sunday
 *  first), the grid. start: the first day, 'YYYY-MM-DD', circled. v2 (dated): state start, days
 *  (days elapsed; every finished day carries a red X, drawn as the day ends; when the last day of a
 *  month is crossed its page tears off to the next); clip tear (on to the next month, crossing the
 *  days left). setDays(d). anchors face. */
export function makeMonthCalendar(mat, { start = START, color = toLinear('#b98f5e') } = {}) {
  const W = 21, Ht = 16, D = 5, A = Math.atan2(D, Ht), L = Math.hypot(D, Ht);
  const g = new THREE.Group();
  const board = mat.make.solid(color, 0.8);
  const front = new THREE.Group(), back = new THREE.Group();
  front.position.set(0, 0.1, D); front.rotation.x = -A;
  back.position.set(0, 0.1, -D); back.rotation.x = A;
  const fp = mesh(new THREE.BoxGeometry(W, L - 0.2, 0.25), board);
  fp.position.set(0, (L - 0.2) / 2, -0.125);
  const bp = mesh(new THREE.BoxGeometry(W - 0.06, L - 0.6, 0.25), board);
  bp.position.set(0, (L - 0.6) / 2, 0.125);
  front.add(fp); back.add(bp);

  // the month pages under the top one, a few sheets thick
  const PH = L - 1.6, PW = W - 0.6, paper = mat.make.standard({ color: toLinear(PAPER), roughness: 0.9 });
  const stack = mesh(new THREE.BoxGeometry(PW, PH - 0.3, 0.3), paper);
  stack.position.set(0, L - 0.9 - (PH - 0.3) / 2 - 0.3, 0.15);
  const top = pageTex(PW, PH, 50), under = pageTex(PW, PH, 50);
  const underMesh = mesh(new THREE.PlaneGeometry(PW, PH), mat.make.standard({ map: under.tex, roughness: 0.85 }), { cast: false });
  underMesh.position.set(0, L - 0.9 - PH / 2, 0.335);
  const frontMat = live(mat.make.standard({ map: top.tex, roughness: 0.85 }));
  const backMat = live(mat.make.standard({ color: toLinear('#ece7dc'), roughness: 0.9, side: THREE.BackSide }));
  const leaf = tearPage(PW, PH, frontMat, backMat, { roll: 1.6, at: V3(0, L - 0.9, 0.37) });
  front.add(stack, underMesh, leaf.group);

  // wire-O binding along the top: loops through the pages and both panels
  const n = 34, ring = new THREE.TorusGeometry(0.5, 0.06, 6, 18);
  ring.rotateY(Math.PI / 2);
  const wire = new THREE.InstancedMesh(ring, mat.make.solid(toLinear('#3a4048'), 0.35, { metalness: 0.7 }), n);
  const M = new THREE.Matrix4();
  for (let i = 0; i < n; i++) { M.makeTranslation(-PW / 2 + 0.4 + (PW - 0.8) * (i / (n - 1)), Ht - 0.35, 0.05); wire.setMatrixAt(i, M); }
  wire.castShadow = true;
  g.add(front, back, wire);

  g.updateMatrixWorld(true);
  const api = { group: g, anchors: { face: front.localToWorld(V3(0, L - 0.9 - PH / 2, 0.5)) } };
  const draw = (s) => {
    const P = monthPage(s.start, s.days || 0);
    top.draw(`${P.y}-${P.m}:${P.today}:${P.crossed.map((q) => `${q.d}/${q.k.toFixed(2)}`).join(',')}`, (x, w, h) => drawMonth(x, w, h, P));
    under.draw(`${P.next.y}-${P.next.m}`, (x, w, h) => drawMonth(x, w, h, { ...P.next, today: 1 }));
    leaf.pose(P.tear);
  };
  const until = (s) => {   // the days value once the current month's last day is crossed and torn
    const n0 = Math.floor(s.days || 0), cur = dateAt(s.start, n0);
    return n0 + monthDays(cur.y, cur.m) - cur.d + 1;
  };
  const p = prop(api, [dated({ start, until, apply: draw })]);
  p.setDays = (d) => p.set({ days: d });
  p.set({ days: 0 });
  return p;
}
