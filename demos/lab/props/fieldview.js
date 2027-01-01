/* What the eyepiece shows, as a lit disc on a stand beside the microscope, and the slide it is a view of.
 *
 *   const v = makeFieldView(mat, { sample: 'elodea' });   // or 'gram-positive' | 'gram-negative' | 'gram-mix'
 *   v.set({ plasmolysed: 0.6 })                           // elodea: 0 turgid, 1 the protoplast balled up
 *   v.set({ crystal: 1, fixed: 1, washed: 1, counter: 1 })   // a gram stain, in the order it is done
 *   const sl = makeSampleSlide(mat, { sample: 'elodea' });   // the slide: same samples, same states
 *
 * Gram: crystal is crystal violet taken up, fixed the iodine that locks it in, washed the alcohol (1 a
 * proper rinse, up to 2 overwashed), counter the safranin. Colour is worked out per organism here:
 * alcohol strips gram-negative cells, and gram-positive ones where iodine has not fixed the dye or the
 * wash runs over. Safranin shows in whatever is no longer purple.
 *
 * Illustrative sizes: bacteria are drawn several times larger than a 1000x field shows them, so their
 * shape and colour read from across the bench. The picture is one canvas, redrawn when a state it reads
 * changes. Origin: the centre of the stand's base, picture facing +Z. */
import * as THREE from 'three';
import { V3, clamp, lerp } from '../core/math.js';
import { seeded } from '../core/random.js';
import { mesh, lathe, rbox, roundedRectShape } from '../core/geometry.js';
import { makeCanvas, canvasTex } from '../core/canvas.js';
import { toLinear } from '../materials.js';
import { ss, sheet, live, paint, texCache } from './shapes.js';
import { prop } from './behaviours.js';
import { violetLeft } from '../rules.js';

const N = 1024, C = N / 2, F = 506;   // canvas, its centre, the field's radius in px
const SAMPLES = ['elodea', 'gram-positive', 'gram-negative', 'gram-mix'];
const TAU = Math.PI * 2;
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, t) => a.map((x, i) => lerp(x, b[i], t));
const css = (c, a = 1) => `rgba(${c.map((x) => Math.round(clamp(x, 0, 255))).join(',')},${a})`;
const WHITE = [255, 255, 255];

/** A small canvas drawn once, centred. */
function sprite(size, draw) {
  const c = makeCanvas(size, size), g = c.getContext('2d');
  g.translate(size / 2, size / 2);
  draw(g);
  return c;
}
/** The lamp's light: brightest at the middle, a little warm at the edge. */
function light(g, mid, edge) {
  const l = g.createRadialGradient(C - 40, C - 50, 60, C, C, F);
  l.addColorStop(0, mid); l.addColorStop(0.7, mid); l.addColorStop(1, edge);
  g.fillStyle = l; g.fillRect(0, 0, N, N);
}
function vignette(g) {
  const v = g.createRadialGradient(C, C, F * 0.74, C, C, F);
  v.addColorStop(0, 'rgba(30,36,30,0)'); v.addColorStop(0.75, 'rgba(30,36,30,0.07)'); v.addColorStop(1, 'rgba(20,24,22,0.5)');
  g.fillStyle = v; g.fillRect(0, 0, N, N);
}

/* ---------- elodea ---------- */

const CELL = { w: 318, h: 146, wall: 6 };
/** Rows of a leaf are never ruler straight: one gentle warp for walls and contents alike. */
const bendX = (x, y) => x + 7 * Math.sin(y * 0.011 + 1) + 4 * Math.sin(y * 0.031 + x * 0.006);
const bendY = (x, y) => y + 12 * Math.sin(x * 0.0062 + 0.4) + 4 * Math.sin(x * 0.019 + y * 0.01);

function elodea(rnd) {
  const cells = [], { w, h } = CELL;
  for (let j = -1; j < 8; j++) for (let i = -1; i < 5; i++) {
    const cx = (i + (j % 2 ? 0.5 : 0) + 0.12 * Math.sin(j * 2.3)) * w, cy = (j + 0.5) * h - 8;
    if (Math.hypot(Math.max(0, Math.abs(cx - C) - w / 2), Math.max(0, Math.abs(cy - C) - h / 2)) > F) continue;
    const bodies = [], n = 32 + Math.floor(rnd() * 5);
    for (let k = 0; k < n; k++) {
      // spaced along the edge of the unit square, a few lying on the near face of the cell
      const inner = k >= n - 7, s = ((k + rnd() * 0.5) / (n - 7)) * 2 * (w + h);
      let u, v;
      if (inner) { u = (rnd() - 0.5) * 1.3; v = (rnd() - 0.5) * 0.9; }
      else {
        const d = 0.83 + rnd() * 0.05, e = 0.74 + rnd() * 0.06;
        if (s < w) { u = -1 + (2 * s) / w; v = -e; } else if (s < w + h) { u = d; v = -1 + (2 * (s - w)) / h; } else if (s < 2 * w + h) { u = 1 - (2 * (s - w - h)) / w; v = e; } else { u = -d; v = 1 - (2 * (s - 2 * w - h)) / h; }
        u = clamp(u, -d, d); v = clamp(v, -e, e);
      }
      bodies.push({ u, v, a: rnd() * 0.9 - 0.45 + (!inner && Math.abs(u) > 0.8 ? Math.PI / 2 : 0), s: 0.88 + rnd() * 0.26, t: Math.floor(rnd() * 3), inner });
    }
    bodies.sort((a, b) => b.inner - a.inner);
    cells.push({ cx, cy, bodies, dx: (rnd() - 0.5) * 0.16, dy: (rnd() - 0.5) * 0.1, late: rnd() * 0.16, nu: (rnd() - 0.5) * 0.9, threads: [...Array(9)].map(() => rnd() * TAU) });
  }
  const plastid = ['#4f9e33', '#5cab3a', '#438f35'].map((hex) => sprite(64, (g) => {
    const c = rgb(hex), b = g.createRadialGradient(-6, -6, 1, 0, 0, 19);
    b.addColorStop(0, css(mix(c, [205, 235, 120], 0.5))); b.addColorStop(0.55, css(c)); b.addColorStop(1, css(mix(c, [18, 66, 28], 0.55)));
    g.fillStyle = b; g.beginPath(); g.ellipse(0, 0, 18, 13, 0, 0, TAU); g.fill();
    g.fillStyle = css(mix(c, [14, 62, 26], 0.55), 0.5);   // grana
    for (const [x, y] of [[-8, 2], [-2, -5], [1, 4], [7, -2], [9, 4], [-9, -4]]) { g.beginPath(); g.arc(x, y, 2, 0, TAU); g.fill(); }
    g.fillStyle = 'rgba(245,255,215,0.45)'; g.beginPath(); g.ellipse(-5, -6, 6, 2.4, -0.3, 0, TAU); g.fill();
  }));

  /** The square [-1, 1]² onto a cell's inside: a brick when round is 0, an ellipse when 1. */
  const place = (c, a, b, round, ox = 0, oy = 0) => (u, v) => {
    const x = c.cx + ox + a * u * lerp(1, Math.sqrt(1 - v * v / 2), round), y = c.cy + oy + b * v * lerp(1, Math.sqrt(1 - u * u / 2), round);
    return [bendX(x, y), bendY(x, y)];
  };
  const rim = (at, k = 1) => {
    const p = new Path2D(), M = 20;
    for (let e = 0; e < 4; e++) for (let i = 0; i < M; i++) {
      const t = -1 + (2 * i) / M, [u, v] = [[t, -1], [1, t], [-t, 1], [-1, -t]][e];
      const [x, y] = at(u * k, v * k);
      if (e || i) p.lineTo(x, y); else p.moveTo(x, y);
    }
    p.closePath();
    return p;
  };

  return (g, s) => {
    light(g, '#a9c97a', '#94b768');   // the walls: everything between the cells
    const A = CELL.w / 2 - CELL.wall, B = CELL.h / 2 - CELL.wall;
    for (const c of cells) {
      const lumen = rim(place(c, A, B, 0.14));
      g.fillStyle = '#f0f5e2'; g.fill(lumen);
      const k = clamp((clamp(s.plasmolysed) * (1 + c.late) - c.late) / 1), q = ss(0, 1, k);
      // corners come away first, then the whole protoplast draws in
      const a = A * lerp(0.985, 0.6, q), b = B * lerp(0.965, 0.78, q), round = lerp(0.16, 1, ss(0, 0.6, k));
      const ox = c.dx * A * q, oy = c.dy * B * q, at = place(c, a, b, round, ox, oy), skin = rim(at);

      if (k > 0.06) {   // threads of membrane still tied to the wall
        g.strokeStyle = `rgba(104,140,70,${0.42 * ss(0.06, 0.3, k) * (1 - 0.6 * ss(0.7, 1, k))})`; g.lineWidth = 1.3;
        const out = place(c, A, B, 0.14);
        for (const th of c.threads) {
          const m = Math.max(Math.abs(Math.cos(th)), Math.abs(Math.sin(th))), u = Math.cos(th) / m, v = Math.sin(th) / m;
          g.beginPath(); g.moveTo(...at(u, v)); g.lineTo(...out(u, v)); g.stroke();
        }
      }
      g.fillStyle = css(mix([202, 224, 150], [170, 204, 108], q)); g.fill(skin);   // cytoplasm
      const [vx, vy] = at(0, 0);
      const vac = g.createRadialGradient(vx, vy, 4, vx, vy, a * 0.95);
      vac.addColorStop(0, css(mix([236, 245, 212], [206, 227, 158], q))); vac.addColorStop(1, css(mix([217, 234, 178], [182, 212, 122], q)));
      g.fillStyle = vac; g.fill(rim(at, 0.72));   // vacuole
      const [nx, ny] = at(c.nu, 0.34);
      g.fillStyle = 'rgba(176,196,128,0.65)'; g.beginPath(); g.ellipse(nx, ny, 19, 16, 0.3, 0, TAU); g.fill();
      g.fillStyle = 'rgba(128,154,92,0.7)'; g.beginPath(); g.arc(nx + 4, ny - 2, 5, 0, TAU); g.fill();
      for (const o of c.bodies) {   // each keeps its share of the way out to the edge, so they round up with it
        const m = Math.max(Math.abs(o.u), Math.abs(o.v)), [ex, ey] = at(o.u / m, o.v / m), [mx, my] = at(0, 0), n = m * lerp(1, 0.97, q);
        const x = mx + (ex - mx) * n, y = my + (ey - my) * n;
        g.save(); g.translate(x, y); g.rotate(o.a); g.scale(o.s, o.s); g.drawImage(plastid[o.t], -32, -32); g.restore();
      }
      g.strokeStyle = `rgba(84,124,52,${lerp(0.3, 0.9, q)})`; g.lineWidth = lerp(1.5, 2.8, q); g.stroke(skin);
      g.strokeStyle = '#5f8a3c'; g.lineWidth = 2.4; g.stroke(lumen);   // the wall's inner edge, which never moves
    }
    vignette(g);
  };
}

/* ---------- gram stain ---------- */

const DYE = { bare: rgb('#d3dad5'), violet: rgb('#8a4fd0'), locked: rgb('#5a2bab'), pink: rgb('#ea4c86') };
/** How much violet and how much pink an organism shows. */
function stain(positive, s) {
  const violet = violetLeft(positive, s);
  return { violet, pink: clamp(s.counter) * (1 - violet) };
}
function dyed(positive, s) {
  const { violet, pink } = stain(positive, s);
  const body = mix(mix(DYE.bare, mix(DYE.violet, DYE.locked, clamp(s.fixed)), violet), DYE.pink, pink);
  return { body, ink: Math.max(violet, pink) };
}

function gram(sample, rnd) {
  const cocci = [], rods = [], taken = [], r = 15;
  const free = (x, y, d) => Math.hypot(x - C, y - C) < F - d * 0.4 && taken.every((t) => Math.hypot(t.x - x, t.y - y) > t.d + d);
  const clusters = sample === 'gram-positive' ? 13 : sample === 'gram-mix' ? 7 : 0;
  for (let k = 0, tries = 0; k < clusters && tries < 4000; tries++) {
    const n = 7 + Math.floor(rnd() * 20), d = r * (1.15 * Math.sqrt(n) + 1);
    const x = C + (rnd() - 0.5) * 2 * F, y = C + (rnd() - 0.5) * 2 * F;
    if (!free(x, y, d)) continue;
    const mine = [{ x, y }];   // each coccus buds off against one already there: a bunch of grapes
    while (mine.length < n) {
      let best = null, near = 1e9;
      for (let j = 0; j < 40; j++) {
        const from = mine[Math.floor(rnd() * mine.length)], a = rnd() * TAU, px = from.x + Math.cos(a) * r * 1.8, py = from.y + Math.sin(a) * r * 1.8;
        const far = Math.hypot(px - x, py - y) + rnd() * r * 1.5;
        if (far < near && mine.every((o) => Math.hypot(o.x - px, o.y - py) > r * 1.6)) { near = far; best = { x: px, y: py }; }
      }
      if (!best) break;
      mine.push(best);
    }
    mine.forEach((o) => cocci.push({ ...o, s: 0.94 + rnd() * 0.12, t: Math.floor(rnd() * 3) }));
    taken.push({ x, y, d }); k++;
  }
  const want = sample === 'gram-negative' ? 120 : sample === 'gram-mix' ? 62 : 0;
  for (let tries = 0; rods.length < want && tries < 12000; tries++) {
    const x = C + (rnd() - 0.5) * 2 * F, y = C + (rnd() - 0.5) * 2 * F, L = 27 + rnd() * 19, a = rnd() * Math.PI;
    if (Math.hypot(x - C, y - C) > F + 10) continue;
    const ends = [-1, 0, 1].map((e) => ({ x: x + Math.cos(a) * e * L / 2, y: y + Math.sin(a) * e * L / 2, d: 13 }));
    if (!ends.every((e) => taken.every((t) => Math.hypot(t.x - e.x, t.y - e.y) > t.d + e.d + 2))) continue;
    taken.push(...ends); rods.push({ x, y, a, L, t: Math.floor(rnd() * 3), pair: rnd() < 0.22 });
  }
  const TONE = [0, 0.07, -0.07];
  const shade = (c, t) => (t >= 0 ? mix(c, WHITE, t) : mix(c, [20, 8, 40], -t));

  return (g, s) => {
    light(g, '#fbfaf4', '#f0eee4');
    const P = dyed(true, s), M = dyed(false, s);
    const balls = TONE.map((t) => sprite(48, (c) => {
      const b = shade(P.body, t), f = c.createRadialGradient(-5, -6, 1, 0, 0, r);
      f.addColorStop(0, css(mix(b, WHITE, 0.42))); f.addColorStop(0.5, css(b)); f.addColorStop(0.86, css(mix(b, [24, 10, 48], 0.16 + 0.14 * P.ink))); f.addColorStop(1, css(mix(b, [30, 20, 50], 0.38)));
      c.fillStyle = f; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.5)'; c.beginPath(); c.ellipse(-5, -6.5, 3.6, 2.2, -0.6, 0, TAU); c.fill();
    }));
    g.lineCap = 'round';
    for (const o of rods) {
      const b = shade(M.body, TONE[o.t]), h = o.L / 2;
      g.save(); g.translate(o.x, o.y); g.rotate(o.a);
      const line = (w, style, dy = 0, cut = 0) => { g.lineWidth = w; g.strokeStyle = style; g.beginPath(); g.moveTo(-h + cut, dy); g.lineTo(h - cut, dy); g.stroke(); };
      line(21, css(mix(b, [40, 20, 50], 0.4))); line(18, css(mix(b, [40, 10, 50], 0.1)));
      const lit = Math.sin(o.a + Math.PI / 2) >= 0 ? -1 : 1;   // the lit flank faces up whichever way the rod lies
      line(11, css(mix(b, WHITE, 0.14)), lit * 1.6); line(3, 'rgba(255,255,255,0.42)', lit * 4.4, 3);
      if (o.pair) { g.lineWidth = 2.2; g.strokeStyle = css(mix(b, [40, 15, 50], 0.45)); g.beginPath(); g.moveTo(0, -8); g.lineTo(0, 8); g.stroke(); }   // dividing
      g.restore();
    }
    for (const o of cocci) { g.save(); g.translate(o.x, o.y); g.scale(o.s, o.s); g.drawImage(balls[o.t], -24, -24); g.restore(); }
    vignette(g);
  };
}

/* ---------- the disc ---------- */

const DISC = { r: 3.72, ring: 4.1, y: 5.0, lean: 0.12 };

/** The microscope's field, stood up where the class can see it. */
export function makeFieldView(mat, { sample = 'elodea', seed = 11 } = {}) {
  if (!SAMPLES.includes(sample)) sample = 'elodea';
  const g = new THREE.Group(), leaf = sample === 'elodea';
  const canvas = makeCanvas(N, N), ctx = canvas.getContext('2d'), tex = canvasTex(canvas);
  const paintField = (leaf ? elodea : (rnd) => gram(sample, rnd))(seeded(seed));

  const body = mat.make.standard({ color: toLinear('#2b3038'), roughness: 0.42 });
  const head = new THREE.Group();
  head.position.y = DISC.y; head.rotation.x = -DISC.lean;
  g.add(head);
  const face = mesh(new THREE.CircleGeometry(DISC.r, 96), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), { cast: false, receive: false });
  face.position.z = 0.3;
  const R = DISC.ring, housing = lathe([[0.001, -0.3], [R - 0.35, -0.3], [R - 0.1, -0.22], [R, -0.05], [R, 0.3], [R - 0.06, 0.42], [R - 0.16, 0.46], [DISC.r + 0.06, 0.4], [DISC.r - 0.05, 0.24], [0.001, 0.24]], 96);
  housing.rotateX(Math.PI / 2);
  head.add(mesh(housing, body), face);

  const teal = mat.make.standard({ color: toLinear('#82bdb3'), roughness: 0.45 });
  const base = mesh(rbox(5.2, 0.55, 3.2, 0.7), teal); base.position.y = 0.02;
  const neck = mesh(rbox(1.5, 1.35, 0.62, 0.22), teal); neck.position.set(0, 0.5, 0.12);
  g.add(base, neck);

  const state = leaf ? { plasmolysed: 0 } : { crystal: 0, fixed: 0, washed: 0, counter: 0 };
  const keys = Object.keys(state);
  let shown = '';
  const p = prop({
    group: g, view: { sample }, radius: DISC.r,
    anchors: { top: V3(0, DISC.y + R * Math.cos(DISC.lean), -R * Math.sin(DISC.lean)), center: V3(0, DISC.y + 0.3 * Math.sin(DISC.lean), 0.3 * Math.cos(DISC.lean)) },
  }, [], {
    state, keys,
    react: (s) => {
      const now = keys.map((k) => (+s[k] || 0).toFixed(3)).join();
      if (now === shown) return;
      shown = now;
      paintField(ctx, s);
      tex.needsUpdate = true;
    },
  });
  return p.set({ ...state });
}

/* ---------- the slide ---------- */

const SLIDE = { w: 7.6, d: 2.6, t: 0.1, y: 0.015, frost: 1.9, at: 0.5 };   // at: x of the sample
const paperInk = (c, out) => out.setRGB(...c.map((x) => x / 255)).convertSRGBToLinear();

/** A smear dried onto the glass: a mottled oval breaking into flecks at its margin, light so the stain
 *  tints it. Cut out by alphaTest, not blended: a beaker's liquid writes depth and would hide it. */
const smearTex = () => texCache('fieldview:smear', () => {
  const W = 768, H = 528, c = makeCanvas(W, H), g = c.getContext('2d'), rnd = seeded(23);
  const at = (a, k) => [W / 2 + Math.cos(a) * k * W * 0.44 * (1 + 0.04 * Math.sin(a * 3 + 1) + 0.02 * Math.sin(a * 7)), H / 2 + Math.sin(a) * k * H * 0.42 * (1 + 0.05 * Math.sin(a * 2 + 2) + 0.02 * Math.sin(a * 9))];
  g.fillStyle = '#d2d2d2'; g.beginPath();
  for (let i = 0; i < 240; i++) g.lineTo(...at((i / 240) * TAU, 0.9));
  g.fill();
  for (let i = 0; i < 420; i++) {
    const [x, y] = at(rnd() * TAU, 0.88 + rnd() * rnd() * 0.16);
    g.beginPath(); g.ellipse(x, y, 2 + rnd() * 7, 1.5 + rnd() * 4, rnd() * 3, 0, TAU); g.fill();
  }
  g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 1500; i++) {
    const [x, y] = at(rnd() * TAU, Math.sqrt(rnd())), l = rnd() < 0.55 ? 255 : 120;
    g.fillStyle = `rgba(${l},${l},${l},${0.06 + rnd() * 0.16})`;
    g.beginPath(); g.ellipse(x, y, 4 + rnd() * 16, 2 + rnd() * 7, 0.2 + rnd() * 0.5, 0, TAU); g.fill();
  }
  return canvasTex(c);
});
/** An Elodea leaf's face: a pale midrib and rows of cells just fine enough to see. Light, for the leaf's green to tint. */
const leafTex = () => texCache('fieldview:leaf', () => {
  const W = 512, H = 160, c = makeCanvas(W, H), g = c.getContext('2d'), rnd = seeded(31);
  g.fillStyle = '#e4e8d8'; g.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += 7) for (let x = -rnd() * 16; x < W; x += 16) {
    g.fillStyle = rnd() < 0.5 ? `rgba(40,80,20,${0.05 + rnd() * 0.16})` : `rgba(255,255,225,${0.1 + rnd() * 0.3})`;
    g.fillRect(x, y, 14.5, 5.8);
  }
  g.fillStyle = 'rgba(255,255,220,0.85)'; g.beginPath(); g.moveTo(0, H / 2 - 7); g.lineTo(W, H / 2 - 1); g.lineTo(W, H / 2 + 1); g.lineTo(0, H / 2 + 7); g.fill();
  return canvasTex(c);
});

/** The slide a field of view looks at: a leaf or a dried smear on glass, 76 × 26 mm, lying flat with
 *  its frosted end at -x. It takes makeFieldView's states under the same names, and its smear the same
 *  dyes. Both faces show the sample, so it reads standing in a beaker of stain. */
export function makeSampleSlide(mat, { sample = 'elodea' } = {}) {
  if (!SAMPLES.includes(sample)) sample = 'elodea';
  const g = new THREE.Group(), leaf = sample === 'elodea', { w, d, t, y, frost, at } = SLIDE, top = y + t;
  const slab = (W, D, h, hole) => {
    const sh = roundedRectShape(W, D, 0.06);
    if (hole) sh.holes.push(new THREE.Path(roundedRectShape(W - hole, D - hole, 0.04).getPoints(4)));
    const q = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: false, curveSegments: 4 });
    return q.rotateX(-Math.PI / 2);
  };
  const glass = mesh(slab(w - 0.06, d - 0.06, t - 0.012), mat.make.glass({ color: '#e4f2fb', opacity: 0.5 }), { cast: false });
  glass.position.y = y + 0.006; glass.renderOrder = 3;
  // the cut edge, where light piped along the glass comes out green
  const edge = mesh(slab(w, d, t, 0.07), mat.make.standard({ color: toLinear('#86bfae'), roughness: 0.2, transparent: true, opacity: 0.8, depthWrite: false }));
  edge.position.y = y; edge.renderOrder = 4;
  const end = mesh(slab(frost, d + 0.012, t + 0.012), mat.make.standard({ color: toLinear('#a8cfe4'), roughness: 0.95 }));
  end.position.set(-w / 2 + frost / 2 - 0.006, y - 0.006, 0);
  g.add(glass, edge, end);

  let draw;
  if (leaf) {
    const L = 1.5, B = 0.24, FRESH = new THREE.Color(toLinear('#55b03c')), DULL = new THREE.Color(toLinear('#8aa351'));
    const geo = sheet(48, 12, (u, v, o) => {
      const half = B * Math.pow(Math.sin(Math.PI * Math.pow(0.04 + 0.96 * u, 0.72)), 0.75) * (1 + 0.025 * Math.sin(u * 130)) || 0, k = v * 2 - 1;
      o.set((u - 0.5) * L, 0.014 + 0.035 * k * k * Math.sin(Math.PI * u) + 0.02 * u * u, 0.05 * Math.sin(u * 2.6) - k * half);
    });
    const m = live(mat.make.physical({ map: leafTex(), color: FRESH.clone(), roughness: 0.4, clearcoat: 0.35, side: THREE.DoubleSide }));
    const blade = mesh(geo, m);
    blade.position.set(at, top, 0); blade.rotation.y = 0.28;
    g.add(blade);
    draw = (s) => paint(g, m, (x) => x.color.copy(FRESH).lerp(DULL, 0.5 * clamp(s.plasmolysed)));
  } else {
    const m = live(mat.make.standard({ map: smearTex(), alphaTest: 0.5, roughness: 0.8, side: THREE.DoubleSide }));
    const smear = mesh(new THREE.PlaneGeometry(1.6, 1.1).rotateX(-Math.PI / 2), m, { cast: false });
    smear.position.set(at, top + 0.008, 0);
    g.add(smear);
    const kinds = { 'gram-positive': [true], 'gram-negative': [false], 'gram-mix': [true, false] }[sample];
    const color = new THREE.Color();
    draw = (s) => {   // to the eye, the organisms' colours run together
      const all = kinds.map((k) => dyed(k, s).body);
      paperInk([0, 1, 2].map((i) => all.reduce((a, c) => a + c[i], 0) / all.length), color);
      paint(g, m, (x) => x.color.copy(color));
    };
  }
  const state = leaf ? { plasmolysed: 0 } : { crystal: 0, fixed: 0, washed: 0, counter: 0 };
  return prop({
    group: g, sample: { kind: sample }, thickness: t,
    anchors: { top: V3(at, top, 0), center: V3(0, y + t / 2, 0), end: V3(-w / 2 + 0.6, y + t / 2, 0) },
  }, [], { state, keys: Object.keys(state), react: draw }).set({ ...state });
}
