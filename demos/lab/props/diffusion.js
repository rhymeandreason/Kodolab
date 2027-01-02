/* Diffusion and osmosis specimens: a dialysis bag and an agar cube.
 *
 *   const b = makeDialysisBag(mat, { capacity: 20 });      // tubing tied at both ends, lying along x
 *   b.set({ contents: { water: 12, 'starch': 1 } });       // slack at 60% of capacity, taut at 100%
 *   const o = makeDialysisBag(mat, { tied: 0 });           // its +x end open: stand it +x up, pour in, play 'tie'
 *   const c = makeAgarCube(mat, { size: 2 });              // 1, 2 or 3 cm, pink with phenolphthalein
 *   c.set({ cleared: 0.4 });                               // acid has come 0.4 cm in from every face
 *   c.set({ cut: 1 });                                     // opened in half, cut faces up
 *   c.measures.core                                        // the pink core's side, cm, for a ruler
 *
 * Origins: the centre of the base. The chemistry finds the bag by `membrane` and the cube by
 * `agar.size`; it sets the bag's contents and the cube's `cleared`. */
import * as THREE from 'three';
import { V3, clamp, lerp, smooth } from '../core/math.js';
import { mesh, rbox } from '../core/geometry.js';
import { makeLiquid } from '../core/liquid.js';
import { toLinear } from '../materials.js';
import { sheet, merge, curve, ss, live, paint } from './shapes.js';
import { prop, container } from './behaviours.js';

/* ---------- dialysis bag ---------- */

/* The tubing cannot stretch, so its cross-section keeps one perimeter: round when full, a flatter
   ellipse as it empties. SECTION[i] is that ellipse's half-axes [a, b] for a unit circle's perimeter,
   at i / N of the circle's area. */
const N = 100;
const SECTION = (() => {
  const round = (a, b) => { const h = ((a - b) / (a + b)) ** 2; return ((a + b) / 2) * (1 + (3 * h) / (10 + Math.sqrt(4 - 3 * h))); };
  const wide = (b) => { let lo = 1, hi = 2; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (round(m, b) < 1) lo = m; else hi = m; } return lo; };
  return Array.from({ length: N + 1 }, (_, i) => {
    let lo = 0, hi = 1;
    for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (wide(m) * m < i / N) lo = m; else hi = m; }
    return i === N ? [1, 1] : [wide(lo), lo];
  });
})();
const section = (f) => { const x = clamp(f) * N, i = Math.min(N - 1, Math.floor(x)), A = SECTION[i], B = SECTION[i + 1]; return [lerp(A[0], B[0], x - i), lerp(A[1], B[1], x - i)]; };

const IN = 1.2, OUT = 1.4;   // draw order of what is inside a specimen and of its skin
const BASE = 0.02, NECK = 0.2, NU = 72, NV = 72;

/** Clear dialysis tubing tied off with string at both ends, lying along x: 5.7 cm long at 20 mL, so it
 *  lies in a 250 mL beaker. capacity (mL) is what it holds taut. Its shape follows its volume: slack and
 *  creased below, round and smooth at capacity, and it is always full, its liquid touching the wall all
 *  round. string: the tie's colour. v2 (container). membrane: true. anchors top (follows the shape),
 *  floor, mouth (over the middle; in the open end while it is open).
 *  mass: the wet film and string, g, stated since the film's shape changes and its mass does not.
 *  v2 state tied: 1 both ends tied, 0 its +x end held open and round, so it can be filled. The liquid of
 *  an open bag stands level only with +x up. clip tie gathers the end and winds the string on. */
export function makeDialysisBag(mat, { capacity = 20, liquidColor = 0x5aa9e6, string = toLinear('#e8823a'), tied = 1 } = {}) {
  const g = new THREE.Group(), K = Math.cbrt(capacity / 20), HL = 2.25 * K;
  const taper = (t) => Math.sqrt(Math.max(0, 1 - Math.abs(t) ** 3));
  const radAt = (R, t) => NECK + (R - NECK) * taper(t);
  const full = (R) => { let v = 0; for (let i = 0; i < 200; i++) v += Math.PI * radAt(R, (i + 0.5) / 100 - 1) ** 2 * (HL / 100); return v; };
  let R = 0.3;
  for (let lo = 0.3, hi = 4 * K, i = 0; i < 40; i++) { R = (lo + hi) / 2; if (full(R) < capacity) lo = R; else hi = R; }

  const MOUTH = 0.8 * R;   // the open end's radius
  const openAt = (t, gape) => gape * ss(0.3, 1, t);
  const rAt = (Rk, t, gape) => lerp(radAt(Rk, t), MOUTH, openAt(t, gape));
  /** How far along (t, -1 to 1) mL stands in a bag open by gape and filled to f of its section. */
  const standsAt = (mL, f, gape) => {
    let v = 0;
    for (let i = 0; i < 200; i++) { const t = (i + 0.5) / 100 - 1, dv = f * Math.PI * rAt(R, t, gape) ** 2 * (HL / 100); if (v + dv >= mL) return t - 0.005 + 0.01 * ((mL - v) / dv); v += dv; }
    return 1;
  };

  /** The wall at (u round, v along) for a fill f, drawn `inset` cm inside itself. gape: how far its +x
   *  end is open. upTo: closed off flat at this t, the surface of what stands in an open bag. */
  const wall = (f, inset, gape = 0, upTo = null) => {
    const k = clamp(f), [a, b] = section(Math.max(0.03, k)), over = Math.cbrt(clamp(f, 1, 1.25)), slack = 1 - k, stiff = k ** 3;
    return (u, v, p) => {
      const t = upTo == null ? 2 * v - 1 : lerp(-1, upTo, Math.min(1, v / 0.94)), lid = upTo == null ? 1 : 1 - clamp((v - 0.94) / 0.06);
      const th = u * Math.PI * 2, c = Math.cos(th), s = Math.sin(th), r = rAt(R * over, t, gape), end = ss(0.92, 1, Math.abs(t));
      const ax = lerp(a, 1, end) * r, by = lerp(b, 1, end) * r, cy = Math.max(0.3 * ss(0.8, 1, Math.abs(t)), lerp(by, b * R * over, stiff));   // the middle rests on the bench; a taut bag holds its ends up
      const pleat = 1 + Math.cos(11 * th + 2 * t) * (0.07 * ss(0.5, 0.97, Math.abs(t)) * (1 - openAt(t, gape)) + 0.035 * slack);   // gathered into the tie
      const mid = 1 - t ** 4, x = t * HL;
      // creases across the slack top: the film folds where nothing holds it out
      const crease = slack * mid * Math.max(0, s) * (0.16 * Math.sin(2.9 * x + 1.6 * c * ax + 0.7) + 0.1 * Math.sin(5.3 * x - 2.3 * c * ax) + 0.07 * Math.sin(9 * x + 4 * c * ax));
      const kx = Math.max(0, ax * pleat - inset) * lid, ky = Math.max(0, by * pleat - inset) * lid;
      p.set(x, BASE + Math.max(0, cy + s * ky + crease * R * 0.8), c * kx);
    };
  };
  const redraw = (geo, fn, nu = NU, nv = NV) => {
    const P = geo.attributes.position, p = V3();
    for (let j = 0, n = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, n++) { fn(i / nu, j / nv, p); P.setXYZ(n, p.x, p.y, p.z); }
    P.needsUpdate = true;
    geo.computeVertexNormals();
    const M = geo.attributes.normal, m = V3();
    for (let j = 0; j <= nv; j++) {   // one normal where the sheet meets itself
      const x = j * (nu + 1), y = x + nu;
      m.set(M.getX(x) + M.getX(y), M.getY(x) + M.getY(y), M.getZ(x) + M.getZ(y)).normalize();
      M.setXYZ(x, m.x, m.y, m.z); M.setXYZ(y, m.x, m.y, m.z);
    }
    geo.computeBoundingSphere(); geo.computeBoundingBox();
  };

  const film = mat.make.widePlastic({ opacity: 0.3, edge: 0.75, envMapIntensity: 0.8, roughness: 0.1, back: 0.2 });
  const shellGeo = sheet(NU, NV, wall(0, 0), true), shell = mesh(shellGeo, film, { cast: false });
  g.add(shell);

  /* The liquid is the bag's own inside, so its level is the height the bag stands at that volume and
     nothing clips it: lifted or tilted, a full bag shows no surface. */
  const inGeo = sheet(NU, NV, wall(0, 0.03), true);
  const liquid = makeLiquid(mat, g, { geometry: inGeo, floor: BASE, max: 2 * R, color: liquidColor, opacity: 0.8, matOpts: { side: THREE.FrontSide } });
  liquid.mesh.onBeforeRender = () => {};
  liquid.mesh.castShadow = true;
  // both draw after a beaker's own liquid (1) and before its glass (3), so the colour inside reads in a tinted bath
  liquid.mesh.renderOrder = IN; shell.renderOrder = OUT;

  /* The cut end past the tie, flared; gape opens it to the mouth's width. */
  const cutEnd = (gape) => (u, v, p) => {
    const th = u * Math.PI * 2, r = (lerp(NECK, MOUTH, gape) + lerp(0.24, 0.06, gape) * v ** 0.8) * (1 + 0.13 * (1 - gape) * v * Math.cos(7 * th));
    p.set(lerp(0.1, 0, gape) + 0.48 * v, Math.sin(th) * r * lerp(1, lerp(0.45, 1, gape), v), Math.cos(th) * r);
  };

  // the ties: string wound three times over the gathered neck, a knot, two tails; the cut end flares past it
  const cord = mat.make.solid(string, 0.85), ends = [-1, 1].map((side) => {
    const e = new THREE.Group(), rings = [];
    for (let i = 0; i < 3; i++) { const t = new THREE.TorusGeometry(NECK + 0.035, 0.055, 8, 28); t.rotateY(Math.PI / 2 + (i - 1) * 0.12); t.translate(0.02 + i * 0.085, 0, 0); rings.push(t); }
    const knot = new THREE.SphereGeometry(0.115, 16, 12); knot.scale(1.25, 0.9, 1); knot.translate(0.1, NECK + 0.1, 0.03); rings.push(knot);
    for (const z of [-1, 1]) rings.push(new THREE.TubeGeometry(curve([[0.1, NECK + 0.1, 0.03], [0.16, NECK + 0.2, 0.18 * z], [0.24, NECK + 0.06, 0.42 * z], [0.3, NECK - 0.14, 0.55 * z]]), 20, 0.045, 8));
    const tie = mesh(merge(rings), cord);
    e.add(tie);
    const flare = mesh(sheet(48, 8, cutEnd(0), true), mat.make.plastic({ opacity: 0.5, edge: 0.85 }), { cast: false });
    flare.renderOrder = OUT;
    e.add(flare);
    e.rotation.y = side < 0 ? Math.PI : 0;
    e.position.x = side * HL;
    g.add(e);
    return { e, tie, flare };
  });

  const anchors = { top: V3(0, BASE, 0), floor: V3(0, BASE + 0.03, 0), mouth: V3(0, BASE + 2 * R + 0.4, 0) };
  const tall = (mL) => { const f = mL / capacity; return 2 * section(Math.max(0, Math.min(1, f)))[1] * R * Math.cbrt(clamp(f, 1, 1.25)); };
  const LAID = anchors.mouth.clone(), WOUND = 0.55;   // the string goes on over the last of the tying
  let held = 0, shut = tied, upTo = 1, drawn = '';
  const shape = (mL) => {
    held = Math.max(0, mL);
    const gape = 1 - clamp(shut), f = lerp(held / capacity, Math.max(1, held / capacity), gape), key = `${held} ${gape}`;
    if (key === drawn) return;
    drawn = key;
    upTo = gape > 0 ? standsAt(held, Math.min(1, f), gape) : 1;
    redraw(shellGeo, wall(f, 0, gape)); redraw(inGeo, wall(f, 0.03, gape, gape > 0 ? upTo : null));
    const p = V3();
    ends.forEach(({ e, tie, flare }, i) => {
      wall(f, 0, gape)(0, i, p); e.position.y = p.y;
      if (!i) return;
      const on = clamp((shut - WOUND) / (1 - WOUND));
      tie.visible = on > 0; tie.scale.set(1, lerp(1.9, 1, on), lerp(1.9, 1, on));
      redraw(flare.geometry, cutEnd(gape), 48, 8);
    });
    anchors.top.y = BASE + Math.max(0.05, 2 * section(Math.min(1, f))[1] * R * Math.cbrt(clamp(f, 1, 1.25)));
    if (gape > 0.5) anchors.mouth.set(HL + 0.48, p.y, 0); else anchors.mouth.copy(LAID);
  };
  const lying = liquid.surfaceY.bind(liquid);
  Object.assign(liquid, {
    volumeAt(level) { let lo = 0, hi = capacity * 1.25; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (tall(m) < level) lo = m; else hi = m; } return lo; },
    levelAt: (mL) => (mL > 0 ? tall(mL) : 0),
    radiusAt: (level) => section(Math.min(1, liquid.volumeAt(level) / capacity))[0] * R,
    setVolume(mL) { shape(mL); this.level = this.levelAt(mL); this._vis(); return this; },
    setLevel(cm) { return this.setVolume(cm > 0 ? this.volumeAt(cm) : 0); },
    surfaceY: () => (shut < 0.5 ? g.localToWorld(V3(upTo * HL, BASE + R, 0)).y : lying()),
  });
  Object.defineProperty(liquid, 'volume', { get: () => held });
  shape(0);

  const tie = { dur: 2.4, stages: { gather: [0, WOUND], wind: [WOUND, 1] }, at: (u, s0) => ({ tied: lerp(s0.tied ?? 1, 1, smooth(clamp(u))) }) };
  const scatter = (rand) => V3((rand() - 0.5) * 1.3 * HL, BASE + 0.12 + rand() * 0.2, (rand() - 0.5) * R);
  const api = prop({ group: g, shell, liquid, capacity, membrane: true, length: 2 * (HL + 0.58), mass: +(0.5 * K * K).toFixed(2), pourInset: 0, anchors },
    [container({ capacity, liquid, clear: liquidColor, depth: 2, scatter })],
    { state: { tied }, keys: ['tied'], react: (s) => { shut = s.tied ?? 1; shape(held); } });
  api.clips.tie = tie;
  return api;
}

/* ---------- agar cube ---------- */

/** A cube of agar holding phenolphthalein, pink until acid reaches it. size: its side, 1, 2 or 3 cm.
 *  v2 state: cleared, cm the acid has come in from every face (0 to size / 2), so the pink core is a cube
 *  of side size - 2 × cleared; cut, 0 whole to 1 opened in half, each half laid on its back with its cut
 *  face up. clip halve plays the cut. measures side and core, a ruler laid across the top (the right
 *  half's cut face once it is open). agar: { size }. anchors top, center, floor. */
export function makeAgarCube(mat, { size = 2 } = {}) {
  const g = new THREE.Group(), S = size, LIFT = 0.02, SKIN = 0.012;
  const gel = live(mat.make.physical({ color: toLinear('#cddfdd'), roughness: 0.16, transparent: true, opacity: 0.5, clearcoat: 0.9, clearcoatRoughness: 0.1, depthWrite: false }));
  const pink = mat.make.physical({ color: toLinear('#e0207f'), roughness: 0.35, transparent: true, opacity: 0.92, clearcoat: 0.3, clearcoatRoughness: 0.3 });
  const put = (geo, m, order, to) => { const x = mesh(geo, m, { cast: order === IN }); x.renderOrder = order; to.add(x); return x; };

  const cubeGeo = rbox(1, 1, 1, 0.065); cubeGeo.translate(0, -0.5, 0);
  const whole = new THREE.Group(); whole.position.y = LIFT; g.add(whole);
  put(rbox(S, S, S, 0.13), gel, OUT, whole);
  const core = put(cubeGeo, pink, IN, whole); core.position.y = S / 2;

  /* A half hinges on the bottom edge of its outer face. Its cut face is at local x = -S / 2, the hinge at 0. */
  const halves = [-1, 1].map((side) => {
    const turn = new THREE.Group(), h = new THREE.Group(); turn.rotation.y = side < 0 ? Math.PI : 0; turn.add(h); g.add(turn);
    const geo = rbox(S / 2, S, S, 0.05); geo.translate(-S / 4, 0, 0);
    put(geo, gel, OUT, h);
    const c = put(new THREE.BoxGeometry(1, 1, 1), pink, IN, h);
    return { h, c };
  });

  const GAP = 0.15, left = (s) => Math.max(0, S - 2 * clamp(s.cleared || 0, 0, S / 2)), open = (s) => (s.cut || 0) > 0.5;
  const top = V3(0, S + LIFT, 0), center = V3(0, S / 2 + LIFT, 0);
  const draw = (s) => {
    const side = left(s), k = clamp(s.cut || 0), d = Math.max(1e-4, side - 2 * SKIN), seen = side > 0.02;
    whole.visible = k <= 0;
    core.visible = seen; core.scale.setScalar(d);
    const a = (Math.PI / 2) * k;
    for (const { h, c } of halves) {
      h.visible = k > 0;
      h.rotation.z = -a;
      h.position.set(S / 2 - (S / 2 - GAP) * (1 - Math.cos(a)), LIFT, 0);
      c.visible = seen; c.scale.set(d / 2, d, d); c.position.set(-S / 2 + SKIN + d / 4, S / 2, 0);
    }
    // a thin colourless skin barely veils the pink under it; a deep one is seen as cleared gel
    paint(g, gel, (m) => { m.opacity = lerp(0.1, 0.42, ss(0, 0.2, S - side)); });
    top.y = LIFT + lerp(S, S / 2, k); center.y = top.y / 2;
  };
  // across the top at mid depth: whole, over the core inside; open, on the right half's cut face
  const from = (s, inset) => [(open(s) ? GAP : -S / 2) + inset, LIFT + (open(s) ? S / 2 : S) + 0.01, 0];
  const across = { axis: [1, 0, 0], face: [0, 1, 0] };
  const halve = { dur: 0.9, stages: { halve: [0, 1] }, at: (u, s0) => ({ cut: lerp(s0.cut ?? 0, 1, smooth(clamp(u))) }) };
  const api = {
    group: g, size: S, height: S, agar: { size: S }, anchors: { top, center, floor: V3(0, LIFT, 0) },
    measures: {
      core: { is: 'the side of its pink core, where the acid has not reached', ...across, at: (s) => from(s, (S - left(s)) / 2), value: left },
      side: { is: 'its side', ...across, at: (s) => from(s, 0), value: () => S },
    },
  };
  const p = prop(api, [], { state: { cleared: 0, cut: 0 }, keys: ['cleared', 'cut'], react: draw });
  p.clips.halve = halve;
  draw(p.state);
  return p;
}
