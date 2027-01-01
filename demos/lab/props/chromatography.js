/* Paper chromatography: the paper strip, the big test tube with its cork and paper clip, a coin
 * (rolled over a leaf to load the origin line) and a clear ruler.
 *
 *   const strip = makeChromaStrip(mat);      // origin at the tip of the point, +Y up, printed face +Z
 *   strip.setPencil(k); strip.setPigment(line); strip.setWet(front);
 *   strip.setBands(bandsAt(front, rf, line), RESIDUE); strip.setFrontMark(y); strip.setDry(k);
 *
 *   const leaf = makePigmentStrip(mat);      // v2, the same strip: leaf.set({ spotted: 1, front: 0.8 })
 *
 *   const tube = makeChromaTube(mat);        // origin at the lowest point of the bottom
 *   tube.liquid.setLevel(1.2);               // solvent depth, cm above the inner floor
 *   strip.group.position.copy(tube.cork.anchors.clip).sub(strip.anchors.clip);
 *   tube.cork.group.add(strip.group);        // hangs centred, tip DIP below the surface
 *
 * Strip defaults (len 16, w 1.8, point 1, origin 1.5) match pigments/model.js's STRIP and ORIGIN;
 * pass them as opts if those change. The strip is one shader over an extruded outline, its
 * uniforms shared by every material copy through onBeforeCompile's closure, so a setter is a
 * few uniform writes and reaches the copies ix.register makes. Pencil marks are on +Z only;
 * pigment and solvent go through the paper and show on both faces.
 *
 * setBands hands over from the loaded line: each pigment's share of the line fades as its band
 * leaves the origin (first 3 mm of travel), and the residue rises as the first one leaves, so a
 * lab can call setPigment and setBands together every frame without drawing the pigment twice.
 *
 * Tube numbers, cm: glass 2.5 outer × 20, wall 0.12, inner radius 1.13, hemispherical bottom with
 * the inner floor at y 0.12. 1.2 of solvent puts the surface at 1.32. The cork (a #4 stopper:
 * 2.0 → 2.64 across, 2.5 long) seats with its bottom at y 18.95 (anchors.seat, the cork group's
 * origin); its clip anchor is 2.63 below that, at y 16.32. A 16 cm strip hung there by its clip
 * anchor (0.4 below its top) has its tip at 0.72, 0.6 under the surface, and its origin line at
 * 2.22, 0.9 above it. Half-width 0.9 clears the 1.13 wall; the point clears the round bottom.
 * The tube stands in makeTubeRack(mat) (holeR 1.45) at rack.holes[i].
 */
import * as THREE from 'three';
import { V3, clamp } from '../core/math.js';
import { makeCanvas, canvasTex, FONT } from '../core/canvas.js';
import { mesh, lathe, roundedRectShape } from '../core/geometry.js';
import { makeLiquid } from '../core/liquid.js';
import { seeded } from '../core/random.js';
import { toLinear } from '../materials.js';
import { texCache } from './shapes.js';
import { prop, container, openable } from './behaviours.js';

const lin = (hex, out = new THREE.Color()) => out.set(hex).convertSRGBToLinear();
const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/* ------------------------------------------------------------------ strip */

const PAPER_GLSL = /* glsl */`
uniform float uPencil, uLine, uFront, uWet, uMark, uOrigin, uHalfW, uGain;
uniform vec4 uBand[4];
uniform vec3 uBandCol[4];
uniform vec4 uRes;
uniform vec3 uLeaf;
varying vec3 vPaper;
varying vec3 vPaperN;
float cph(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float cpn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(cph(i), cph(i + vec2(1, 0)), f.x), mix(cph(i + vec2(0, 1)), cph(i + vec2(1, 1)), f.x), f.y); }
float csn(vec2 p){ return cpn(p) * 2.0 - 1.0; }
// an octave of freq cycles per cm fades out before it would shimmer at this pixel size
float cfade(float px, float freq){ return 1.0 - smoothstep(0.18, 0.5, px * freq); }
`;

/* Paper colour in linear space, then the marks on it in the order they happen: graphite on the
 * fibres, pigment soaked in (Beer-Lambert: transmitted = colour ^ density), then the solvent
 * darkening it and letting light through. Writes cWet and cGraph for the roughness chunk. */
const PAPER_FRAG = /* glsl */`
  float cWet = 0.0, cGraph = 0.0;
  {
  vec2 p = vPaper.xy;
  float px = max(length(fwidth(p)), 1e-5);
  float face = step(0.5, vPaperN.z);
  float side = 1.0 - abs(vPaperN.z);

  // formation (flocs a few mm across), fibres in two directions, fine grain
  float form = cpn(p * 2.3 + 17.31) * 0.6 + cpn(p * 6.1 + 3.57) * 0.4;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  float fib = csn(vec2(p.x * 42.0, p.y * 9.0)) * cfade(px, 42.0) * 0.6
            + csn((rot * p) * vec2(9.0, 47.0)) * cfade(px, 47.0) * 0.5
            + csn(p * 170.0) * cfade(px, 170.0) * 0.5;
  vec3 col = vec3(0.985, 0.982, 0.966) * (1.0 - 0.08 * form + 0.05 * fib);
  col *= 1.0 - 0.12 * side;

  // solvent: soft uneven front, drying in blotches and from the edges first
  float fy = uFront + 0.05 * csn(vec2(p.x * 2.1 + 7.0, 1.3)) + 0.016 * csn(vec2(p.x * 9.0 + 3.0, 2.0));
  float zone = uFront > 0.001 ? 1.0 - smoothstep(fy - 0.06, fy + 0.008, p.y) : 0.0;
  float blot = cpn(p * 2.7 + 11.43) * 0.6 + cpn(p * 7.9 + 5.29) * 0.4;
  float edge = smoothstep(uHalfW * 0.5, uHalfW, abs(p.x));
  cWet = zone * clamp(uWet * 1.7 - 0.7 * blot - 0.3 * edge * (1.0 - uWet), 0.0, 1.0);
  float frontLine = uFront > 0.001 ? exp(-pow((p.y - fy + 0.018) / 0.016, 2.0)) : 0.0;
  col *= 1.0 - frontLine * vec3(0.07, 0.08, 0.12);

  // graphite: the origin line drawn left to right, and the tick at the front
  float gr = 0.5 + 0.5 * smoothstep(0.15, 0.7, cpn(p * vec2(95.0, 150.0)) * 0.6 + cpn(p * 260.0 + 9.0) * 0.4);
  gr = mix(0.8, gr, cfade(px, 50.0));
  float yl = uOrigin + 0.006 * csn(vec2(p.x * 3.0, 9.0));
  float lw = 0.024 + 0.005 * csn(vec2(p.x * 13.0, 5.0));
  float drawn = smoothstep(0.0, 0.025, (-uHalfW + 2.06 * uHalfW * uPencil) - p.x - 0.03);
  cGraph = face * drawn * (1.0 - smoothstep(lw * 0.55, lw, abs(p.y - yl))) * gr;
  if (uMark > 0.0) {
    float ym = uMark + 0.012 * p.x / uHalfW + 0.004 * csn(vec2(p.x * 5.0, 3.0));
    float span = smoothstep(-uHalfW - 0.02, -uHalfW + 0.06, p.x) * (1.0 - smoothstep(uHalfW - 0.12, uHalfW - 0.02, p.x));
    cGraph = max(cGraph, face * span * (1.0 - smoothstep(0.009, 0.017, abs(p.y - ym))) * gr);
  }
  col = mix(col, vec3(0.07, 0.072, 0.078), cGraph * 0.9);

  // the loaded line: a coin-rolled smear, ragged top and bottom, streaked along x
  float lt = uOrigin + 0.085 + 0.024 * csn(vec2(p.x * 6.5, 1.0)) + 0.009 * csn(vec2(p.x * 27.0, 3.0));
  float lb = uOrigin - 0.075 + 0.02 * csn(vec2(p.x * 5.5, 4.0)) + 0.008 * csn(vec2(p.x * 31.0, 6.0));
  float inL = smoothstep(lb - 0.02, lb + 0.016, p.y) * (1.0 - smoothstep(lt - 0.02, lt + 0.012, p.y));
  float streak = 0.5 + 0.5 * cpn(vec2(p.x * 3.2, p.y * 75.0));
  float blotch = 0.55 + 0.75 * cpn(vec2(p.x * 8.0 + 2.0, p.y * 16.0));
  float dens = inL * streak * blotch * (0.75 + 0.5 * cpn(p * vec2(22.0, 40.0))) + 0.2 * inL * csn(p * 140.0) * cfade(px, 140.0);
  float through = mix(0.8, 1.0, face);
  col *= pow(uLeaf, vec3(uLine * dens * through * 1.7));
  col *= pow(uRes.rgb, vec3(uRes.a * inL * (0.6 + 0.6 * blotch) * uGain * 0.7));

  // bands: Gaussian across y, a faint tail back to the origin, waviness that grows with travel
  float tex = 0.9 + 0.2 * cpn(p * vec2(26.0, 48.0));
  for (int i = 0; i < 4; i++) {
    vec4 b = uBand[i];
    if (b.z <= 0.0) continue;
    float fi = float(i);
    float wav = (0.03 * csn(vec2(p.x * 2.4 + fi * 3.1, 7.0)) + 0.01 * csn(vec2(p.x * 9.5 + fi * 5.0, 2.0)))
              * clamp((b.x - uOrigin) / 3.0, 0.0, 1.0);
    float d = (p.y - b.x - wav) / b.y;
    float D = b.z * exp(-0.5 * d * d);
    D += b.w * smoothstep(uOrigin, uOrigin + 0.2, p.y) * (1.0 - smoothstep(-1.4, 0.2, d));
    col *= pow(uBandCol[i], vec3(D * tex * uGain));
  }

  col *= mix(vec3(1.0), vec3(0.5, 0.51, 0.54), cWet);
  diffuseColor.rgb *= col;
  diffuseColor.a *= mix(1.0, 0.9, cWet);
  }
`;

function stripGeometry(len, w, point) {
  const s = new THREE.Shape();
  s.moveTo(0, 0); s.lineTo(w / 2, point); s.lineTo(w / 2, len); s.lineTo(-w / 2, len); s.lineTo(-w / 2, point); s.lineTo(0, 0);
  const T = 0.02;
  const g = new THREE.ExtrudeGeometry(s, { depth: T, bevelEnabled: false });
  g.translate(0, 0, -T / 2);
  return g;
}

/** Chromatography paper, standing along +Y from the tip of its point, printed face +Z. */
export function makeChromaStrip(mat, { len = 16, w = 1.8, point = 1.0, origin = 1.5 } = {}) {
  const u = {
    uPencil: { value: 0 }, uLine: { value: 0 }, uFront: { value: 0 }, uWet: { value: 1 }, uMark: { value: -1 },
    uOrigin: { value: origin }, uHalfW: { value: w / 2 }, uGain: { value: 5.5 },
    uBand: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 1, 0, 0)) },
    uBandCol: { value: [0, 1, 2, 3].map(() => new THREE.Color(1, 1, 1)) },
    uRes: { value: new THREE.Vector4(1, 1, 1, 0) },
    uLeaf: { value: lin('#2f6b2a') },
  };
  const m = mat.make.standard({ color: 0xffffff, roughness: 0.92, transparent: true });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'varying vec3 vPaper;\nvarying vec3 vPaperN;\n' +
      sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vPaper = position; vPaperN = normal;');
    sh.fragmentShader = PAPER_GLSL + sh.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + PAPER_FRAG)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.5, cWet);
        roughnessFactor = mix(roughnessFactor, 0.48, cGraph * 0.8);`);
  };
  m.customProgramCacheKey = () => 'lab-chroma-strip';
  const paper = mesh(stripGeometry(len, w, point), m);
  const g = new THREE.Group();
  g.add(paper);

  let line = 0, lineLeft = 1;
  const hexes = ['', '', '', ''];
  let resHex = '';
  return {
    group: g, paper, uniforms: u, len, w, point, origin,
    anchors: { tip: V3(0, 0, 0), origin: V3(0, origin, 0.01), top: V3(0, len, 0), clip: V3(0, len - 0.4, 0) },
    /** 0..1 of the origin line drawn, left to right. */
    setPencil(k) { u.uPencil.value = clamp(k); },
    /** 0..1 leaf green loaded on the origin line. */
    setPigment(k) { line = clamp(k); u.uLine.value = line * lineLeft; },
    /** Wetted from the point up to `front` cm (0 = dry paper). */
    setWet(front) { u.uFront.value = Math.max(0, front); },
    /** bands: [{ color, y, sigma, amount }] from bandsAt(); residue: { color, amount } left at the origin. */
    setBands(bands, residue) {
      let left = 0, tot = 0, moved = 0;
      for (let i = 0; i < 4; i++) {
        const b = bands && bands[i], v = u.uBand.value[i];
        if (!b) { v.set(0, 1, 0, 0); continue; }
        const h = ss(0.02, 0.3, b.y - origin);
        v.set(b.y, b.sigma, (b.amount * 0.07 / b.sigma) * h, b.amount * 0.004 * h);
        if (b.color !== hexes[i]) { hexes[i] = b.color; lin(b.color, u.uBandCol.value[i]); }
        left += b.amount * (1 - h); tot += b.amount; moved = Math.max(moved, h);
      }
      lineLeft = tot > 0 ? left / tot : 1;
      u.uLine.value = line * lineLeft;
      const r = u.uRes.value;
      if (residue && residue.amount > 0) {
        if (residue.color !== resHex) { resHex = residue.color; const c = lin(residue.color); r.x = c.r; r.y = c.g; r.z = c.b; }
        r.w = residue.amount * moved;
      } else r.w = 0;
    },
    /** A pencil tick across the strip at y cm, or null for none. */
    setFrontMark(y) { u.uMark.value = y == null ? -1 : y; },
    /** 0 wet … 1 the solvent has evaporated; bands stay. */
    setDry(k) { u.uWet.value = 1 - clamp(k); },
  };
}

/* ------------------------------------------------------------------ pigment strip */

/** Spinach's pigments on a strip, top band first. rf: distance run over the solvent's, in petroleum
 *  ether : acetone; amount: how dense the band is. */
export const LEAF_PIGMENTS = [
  { key: 'carotene', is: 'carotene', rf: 0.95, color: '#ffae1f', amount: 0.3 },
  { key: 'xanthophyll', is: 'xanthophyll', rf: 0.71, color: '#ecd21e', amount: 0.46 },
  { key: 'chlorophyllA', is: 'chlorophyll a', rf: 0.65, color: '#1f9a78', amount: 0.52 },
  { key: 'chlorophyllB', is: 'chlorophyll b', rf: 0.45, color: '#93a83a', amount: 0.42 },
];

/** A makeChromaStrip driven by state (v2): `spotted` 0..1 (1), the extract loaded on the pencil line, and
 *  `front` 0..1, how far the solvent has climbed from that line to 1 cm below the top. Each band stands
 *  at its Rf times the front's distance, so Rf measured with a ruler comes out as the one it was given. */
export function makePigmentStrip(mat, opts = {}) {
  const strip = makeChromaStrip(mat, opts), { len, w, origin } = strip, RUN = len - 1 - origin;
  const runOf = (s) => clamp(s.front) * RUN;
  const measure = (is, rf) => ({ is: `how far ${is} has run, from the pencil line`, axis: [0, 1, 0], face: [0, 0, 1], at: () => [-(w / 2 + 0.06), origin, 0], value: (s) => rf * runOf(s) });
  strip.setPencil(1);
  return prop({
    group: strip.group, paper: true, len, w, origin, run: RUN, anchors: strip.anchors,
    measures: { front: measure('the solvent front', 1), ...Object.fromEntries(LEAF_PIGMENTS.map((b) => [b.key, measure(b.is, b.rf)])) },
  }, [], {
    state: { spotted: 1, front: 0 }, keys: ['spotted', 'front'],
    react: (s) => {
      const run = runOf(s), line = clamp(s.spotted);
      strip.setPigment(line);
      strip.setWet(run > 0 ? run + origin * ss(0, 0.25, run) : 0);   // up the dipped foot first, then the line
      strip.setBands(LEAF_PIGMENTS.map((b) => { const d = b.rf * run; return { color: b.color, y: origin + d, sigma: 0.06 + 0.03 * Math.sqrt(d) * (1.3 - b.rf), amount: b.amount * line }; }), { color: '#6b7040', amount: 0.12 * line });
    },
  }).set({ spotted: opts.spotted ?? 1, front: 0 });
}

/* ------------------------------------------------------------------ tube, cork, clip */

const TUBE = { r: 1.25, h: 20, wall: 0.12 };
const CORK = { rb: 1.0, rt: 1.32, h: 2.5, seat: 18.95 };
const CLIP_DROP = 2.63;  // cork bottom to the strip's clip anchor

function corkTexture() {
  return texCache('chroma-cork', () => {
    const W = 512, H = 256, c = makeCanvas(W, H), x = c.getContext('2d'), rnd = seeded(41);
    x.fillStyle = '#b4855a'; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 3200; i++) {   // granules of bark, each a slightly different tan
      const l = 44 + rnd() * 20, s = 32 + rnd() * 22;
      x.fillStyle = `hsla(${26 + rnd() * 10}, ${s}%, ${l}%, ${0.3 + rnd() * 0.4})`;
      x.beginPath(); x.ellipse(rnd() * W, rnd() * H, 1.5 + rnd() * 5, 1 + rnd() * 3.5, rnd() * 3, 0, Math.PI * 2); x.fill();
    }
    for (let i = 0; i < 700; i++) {    // lenticels: dark pores and short streaks
      x.fillStyle = `rgba(${60 + rnd() * 30 | 0}, ${38 + rnd() * 18 | 0}, ${20 + rnd() * 12 | 0}, ${0.4 + rnd() * 0.45})`;
      x.beginPath(); x.ellipse(rnd() * W, rnd() * H, 0.6 + rnd() * 2.4, 0.5 + rnd() * 1.1, (rnd() - 0.5) * 0.6, 0, Math.PI * 2); x.fill();
    }
    const t = canvasTex(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  });
}

/** Points along a polyline with each corner rounded to radius r, as one curve. */
function roundedPath(pts, r) {
  const path = new THREE.CurvePath();
  let from = pts[0].clone();
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i - 1], b = pts[i], c = pts[i + 1];
    const ra = Math.min(r, a.distanceTo(b) / 2), rc = Math.min(r, c.distanceTo(b) / 2);
    const p0 = b.clone().add(a.clone().sub(b).setLength(ra)), p1 = b.clone().add(c.clone().sub(b).setLength(rc));
    path.add(new THREE.LineCurve3(from, p0));
    path.add(new THREE.QuadraticBezierCurve3(p0, b.clone(), p1));
    from = p1;
  }
  path.add(new THREE.LineCurve3(from, pts[pts.length - 1].clone()));
  return path;
}

function makeCork(mat) {
  const g = new THREE.Group();
  const { rb, rt, h } = CORK, e = 0.07;
  const prof = [[0.001, 0], [rb - e, 0], [rb - e * 0.3, e * 0.3], [rb, e]];
  for (let i = 1; i <= 6; i++) { const y = e + (h - 2 * e) * (i / 6); prof.push([rb + (rt - rb) * (y / h), y]); }
  prof.push([rt - e * 0.3, h - e * 0.3], [rt - e, h], [0.001, h]);
  const tex = corkTexture();
  const corkMat = mat.make.standard({ map: tex, bumpMap: tex, bumpScale: 1.5, roughness: 0.88, color: 0xffffff });
  const body = mesh(lathe(prof, 48), corkMat);
  g.add(body);
  // the paper clip: a straightened end pushed into the cork, then a small loop either side of the strip
  const T = -CLIP_DROP + 0.4, zf = 0.052, zb = -0.052;
  const P = [
    V3(0, 0.9, 0), V3(0, T + 0.3, 0), V3(0.22, T + 0.12, zb), V3(0.22, T - 0.78, zb), V3(-0.22, T - 0.78, zb),
    V3(-0.22, T + 0.12, zb), V3(-0.13, T + 0.12, zf), V3(-0.13, T - 0.6, zf), V3(0.13, T - 0.6, zf), V3(0.13, T - 0.06, zf),
  ];
  const wire = mesh(new THREE.TubeGeometry(roundedPath(P, 0.09), 260, 0.036, 8, false), mat.chrome);
  g.add(wire);
  return {
    group: g, body, wire,
    anchors: { clip: V3(0, -CLIP_DROP, 0), bottom: V3(0, 0, 0), top: V3(0, h, 0) },
  };
}

/** 25 × 200 mm round-bottomed tube with a solvent `liquid` and a corked paper clip (see header).
 *  capacity (mL to the rim), radius (inner), height; r is the outer radius. anchors.top is the
 *  mouth (mouth kept too), floor, seat. */
export function makeChromaTube(mat, { solvent = 1.2, liquidColor = 0xeef0d8 } = {}) {
  const { r, h, wall } = TUBE, ri = r - wall;
  const g = new THREE.Group();
  const outer = [];
  for (let i = 0; i <= 14; i++) { const a = (i / 14) * Math.PI / 2; outer.push([r * Math.sin(a), r - r * Math.cos(a)]); }
  outer.push([r, h], [r + 0.15, h + 0.06], [r + 0.1, h + 0.16], [ri, h]);
  const glass = mesh(lathe(outer, 56), mat.glass, { cast: false });
  glass.renderOrder = 3;
  const lip = mesh(new THREE.TorusGeometry(r + 0.05, 0.08, 8, 64), mat.glassEdge, { cast: false });
  lip.rotation.x = Math.PI / 2; lip.position.y = h + 0.08; lip.renderOrder = 4;
  g.add(glass, lip);
  const inner = [];
  for (let i = 0; i <= 14; i++) { const a = (i / 14) * Math.PI / 2; inner.push([ri * Math.sin(a), r - ri * Math.cos(a)]); }
  inner.push([ri, h - 0.2]);
  const liquid = makeLiquid(mat, g, { wall: inner, inset: 0.01, segments: 40, color: liquidColor, opacity: 0.4, matOpts: { roughness: 0.04, clearcoat: 0.8 } });
  liquid.setLevel(solvent);
  const cork = makeCork(mat);
  cork.group.position.set(0, CORK.seat, 0);
  g.add(cork.group);
  const api = {
    group: g, glass, liquid, cork, capacity: liquid.volumeAt(liquid.max), radius: ri, outerRadius: r, height: h,
    anchors: { top: V3(0, h, 0), mouth: V3(0, h, 0), floor: V3(0, wall, 0), seat: V3(0, CORK.seat, 0) },
  };
  // the cork is its cap: open lifts it 4 cm by 0.98 and sets it aside at 1
  return prop(api, [
    container({ capacity: api.capacity, liquid, clear: liquidColor }),
    openable({ style: 'lift', apply: (k) => { cork.group.position.y = CORK.seat + Math.min(1, k / 0.98) * 4; cork.group.visible = k < 1; } }),
  ]);
}

/* ------------------------------------------------------------------ coin */

/** Height map for a coin face: a leaf on the obverse, a star on the reverse, a beaded ring. */
function coinBump(face) {
  return texCache('chroma-coin-' + face, () => {
    const S = 512, c = makeCanvas(S, S), x = c.getContext('2d'), m = S / 2;
    x.fillStyle = '#5a5a5a'; x.fillRect(0, 0, S, S);
    x.fillStyle = '#9a9a9a';
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      x.beginPath(); x.arc(m + Math.cos(a) * 214, m + Math.sin(a) * 214, 5, 0, Math.PI * 2); x.fill();
    }
    x.translate(m, m);
    if (face === 'leaf') {
      x.rotate(-0.5);
      x.fillStyle = '#d8d8d8';
      x.beginPath(); x.moveTo(0, -150);
      x.bezierCurveTo(95, -105, 100, 55, 0, 125); x.bezierCurveTo(-100, 55, -95, -105, 0, -150); x.fill();
      x.strokeStyle = '#6e6e6e'; x.lineCap = 'round';
      x.lineWidth = 7; x.beginPath(); x.moveTo(0, -132); x.lineTo(0, 175); x.stroke();
      x.lineWidth = 4;
      for (let k = 0; k < 5; k++) {
        const y = -95 + k * 42, l = 62 - Math.abs(k - 1.6) * 9;
        [-1, 1].forEach((s) => { x.beginPath(); x.moveTo(0, y + 18); x.quadraticCurveTo(s * l * 0.5, y + 4, s * l, y - 14); x.stroke(); });
      }
    } else {
      x.fillStyle = '#d4d4d4';
      x.beginPath();
      for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? 58 : 140; x.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      x.closePath(); x.fill();
      x.strokeStyle = '#a8a8a8'; x.lineWidth = 6;
      x.beginPath(); x.arc(0, 0, 178, 0, Math.PI * 2); x.stroke();
    }
    // blur so the relief has slopes, not just edges
    const b = makeCanvas(S, S), bx = b.getContext('2d');
    bx.filter = 'blur(2px)'; bx.drawImage(c, 0, 0);
    const t = new THREE.CanvasTexture(b);
    t.anisotropy = 8;
    return t;
  });
}

/** Silver coin, 2.4 cm, reeded edge, lying flat; origin at the centre of its base. */
export function makeCoin(mat, { r = 1.2, t = 0.17 } = {}) {
  const g = new THREE.Group();
  const y0 = 0.015, y1 = y0 + t, rim = 0.1, lift = 0.014, e = 0.012;
  const metal = (o) => mat.make.standard(Object.assign({ color: toLinear('#efebe4'), metalness: 1, roughness: 0.22 }, o));
  const rimMat = metal({ roughness: 0.16 });
  // lathe profiles run outward along the bottom and inward along the top, so normals face out
  const bot = mesh(lathe([[r - rim - 0.02, y0 + lift], [r - rim, y0 + 0.004], [r - e, y0], [r, y0 + e]], 96), rimMat);
  const top = mesh(lathe([[r, y1 - e], [r - e, y1], [r - rim, y1 - 0.004], [r - rim - 0.02, y1 - lift]], 96), rimMat);
  g.add(top, bot);
  // reeding: every vertex pair alternates in and out round the edge
  const reeds = 118, edge = new THREE.CylinderGeometry(r, r, t - 2 * e, reeds * 4, 1, true);
  const p = edge.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = Math.round(((Math.atan2(p.getZ(i), p.getX(i)) + Math.PI) / (Math.PI * 2)) * reeds * 4) % 4;
    const s = k < 2 ? 1 : (r - 0.012) / r;
    p.setX(i, p.getX(i) * s); p.setZ(i, p.getZ(i) * s);
  }
  edge.computeVertexNormals();
  const em = mesh(edge, metal({ roughness: 0.34 }));
  em.position.y = (y0 + y1) / 2;
  g.add(em);
  const disc = (y, face, up) => {
    const geo = new THREE.CircleGeometry(r - rim - 0.01, 64);
    const d = mesh(geo, metal({ bumpMap: coinBump(face), bumpScale: 3, roughness: 0.28 }));
    d.rotation.x = up ? -Math.PI / 2 : Math.PI / 2;
    d.position.y = y;
    return d;
  };
  g.add(disc(y1 - lift, 'leaf', true), disc(y0 + lift, 'star', false));
  return { group: g, radius: r, t, anchors: { center: V3(0, y0 + t / 2, 0), top: V3(0, y1, 0) } };
}

/* ------------------------------------------------------------------ ruler */

/** Clear plastic ruler, mm and cm, lying flat; origin at the 0 mark on the measuring edge
 *  (the +Z edge), scale along +X. */
export function makeRuler(mat, { len = 30, w = 3.2, t = 0.2 } = {}) {
  const g = new THREE.Group();
  const L = len + 2, x0 = -1, y0 = 0.015;
  const geo = new THREE.ExtrudeGeometry(roundedRectShape(L, w, 0.28), { depth: t, bevelEnabled: false, curveSegments: 6 });
  geo.rotateX(-Math.PI / 2);
  geo.translate(x0 + L / 2, y0, -w / 2);
  const face = mat.make.physical({ color: toLinear('#cfe3ef'), roughness: 0.05, transparent: true, opacity: 0.38, clearcoat: 1, clearcoatRoughness: 0.03, depthWrite: false, envMapIntensity: 1.3 });
  const sides = mat.make.physical({ color: toLinear('#9fc3da'), roughness: 0.12, transparent: true, opacity: 0.85, depthWrite: false, envMapIntensity: 1.4 });
  const body = mesh(geo, [face, sides], { cast: false });
  body.renderOrder = 3;
  g.add(body);

  const ppc = Math.min(110, Math.floor(4096 / L)), W = Math.round(L * ppc), H = Math.round(w * ppc);
  const c = makeCanvas(W, H), x = c.getContext('2d');
  const X = (cm) => (cm - x0) * ppc;
  x.fillStyle = 'rgba(22, 30, 40, 0.92)';
  for (let mm = 0; mm <= len * 10; mm++) {
    const l = mm % 10 === 0 ? 0.62 : mm % 5 === 0 ? 0.45 : 0.3;
    const lw = mm % 10 === 0 ? 0.022 : 0.016;
    x.fillRect(X(mm / 10) - (lw * ppc) / 2, H - l * ppc, lw * ppc, l * ppc);
  }
  x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  x.font = `500 ${Math.round(0.42 * ppc)}px ${FONT}`;
  for (let cm = 0; cm <= len; cm++) x.fillText(String(cm), X(cm), H - 0.74 * ppc);
  x.textAlign = 'left'; x.font = `500 ${Math.round(0.3 * ppc)}px ${FONT}`;
  x.fillText('cm', X(0) + 0.22 * ppc, H - 1.32 * ppc);
  const tex = canvasTex(c);
  const print = mesh(new THREE.PlaneGeometry(L, w), mat.make.standard({ map: tex, transparent: true, roughness: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), { cast: false, receive: false });
  print.rotation.x = -Math.PI / 2;
  print.position.set(x0 + L / 2, y0 + t + 0.002, -w / 2);
  print.renderOrder = 5;
  print.userData.noSketch = true;
  g.add(print);
  /* scale: what verbs.js align lines up: the 0 mark on the measuring edge, on the back face, and
     the scale running along +x with the printed face up +y. */
  return {
    group: g, len, w, t, anchors: { zero: V3(0, y0 + t, 0), end: V3(len, y0 + t, 0), center: V3(len / 2, y0 + t, -w / 2) },
    scale: { zero: V3(0, y0, 0), axis: [1, 0, 0], face: [0, 1, 0], unit: 'cm', len },
  };
}
