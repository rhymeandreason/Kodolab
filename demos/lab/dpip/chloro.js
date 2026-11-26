/* Chloroplast level (≈ 10 µm): a drop of the focus cuvette. 1 unit = 1 µm, +Y up, the camera on +Z.
 *
 * Literal: isolated spinach chloroplasts are lenses about CHL_A·2 µm across and CHL_B·2 thick; the
 * blender bursts most envelopes, so a few intact chloroplasts float among loose thylakoid systems
 * (grana 0.4-0.6 µm discs, stacks of 6-18 thylakoids at an 18 nm repeat, joined by stroma lamellae),
 * torn envelope shells and small membrane fragments. Boiling denatures the photosystem proteins:
 * the grana unstack into flat sheets and the membranes clump, still green because chlorophyll
 * survives. Light only does anything where the membranes are live.
 *
 * Schematic: DPIP molecules are far too small to see here, so the dye is a blue tint through the
 * liquid (backdrop, fog and soft puffs that filter like a dye). The clearer halo around working
 * thylakoids is exaggerated: diffusion mixes reduced DPIP through a drop this size in well under a
 * second, so really the whole drop fades together. Sparkles on the grana stand for electron flow,
 * each for a great many electrons. Lamellae are flat straight sheets with no thickness, sloping a
 * few discs from one granum to the next; real ones wind helically round the grana. A 10 µm field sits wholly inside the lamp's light or
 * the spectrophotometer's beam, so both are a wash over the whole scene plus a few streaks.
 *
 * Posed from Z alone (drops, dpip, ox, chl, lamp, lit, reading, focus, step); `time` only drifts
 * and wobbles the membranes and flickers the light. Its look is fixed by a seed. */
import * as THREE from 'three';
import { LIGHT } from '../core/three-compat.js';
import { clamp, smooth } from '../core/math.js';
import { seeded } from '../core/random.js';
import { cueAt } from '../lesson.js';
import { T, fmt } from '../text.js';
import { COLORS, CUVETTES, NM, PREP, STEP_IDS } from './model.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const sm = (x) => smooth(clamp(x));
const STEPS = STEP_IDS;

/* sizes in µm */
const CHL_A = 2.5, CHL_B = 1.05;                  // an intact chloroplast's semi-axes
const GRANUM_R = [0.2, 0.3], DISCS = [6, 18], REPEAT = 0.018;
const LAM_W = [0.3, 0.5];
const GRANA = { intact: 50, loose: 38 }, SPACING = 0.56;
const SPECKS = 120, PUFFS = 320, SPARKS = 520, SHAFTS = 7, STREAKS = 46;

/* Where each system floats, authored so every view frames something. Loose index 0 carries the
   granum and lamella labels; loose 1's torn envelope carries the envelope label. */
const HOMES = [
  { kind: 'intact', p: [-6.6, 4.4, -1.5] }, { kind: 'intact', p: [7.6, -3.2, -1.0] }, { kind: 'intact', p: [11.5, 5.2, -6.5] },
  { kind: 'loose', p: [-3.0, 0.4, 1.5] }, { kind: 'loose', p: [3.6, 2.9, -0.5] }, { kind: 'loose', p: [-9.2, -4.2, 0.0] },
  { kind: 'loose', p: [1.0, -4.4, -2.0] }, { kind: 'loose', p: [-13.5, 1.2, -5.5] }, { kind: 'loose', p: [12.6, -0.6, -4.5] },
  { kind: 'loose', p: [5.0, 6.8, -6.5] }, { kind: 'loose', p: [-5.0, 7.0, -7.5] }, { kind: 'loose', p: [-1.5, -8.0, -6.5] },
];
const CLUMPS = [V(-4.5, -0.8, -1.5), V(5.5, 1.2, -3.0)];   // boiled membranes aggregate toward these

/** A visible wavelength as a display colour (piecewise-linear approximation of the spectrum). */
function nmColor(nm) {
  let r = 0, g = 0, b = 0;
  if (nm < 440) { r = (440 - nm) / 60; b = 1; } else if (nm < 490) { g = (nm - 440) / 50; b = 1; } else if (nm < 510) { g = 1; b = (510 - nm) / 20; } else if (nm < 580) { r = (nm - 510) / 70; g = 1; } else if (nm < 645) { r = 1; g = (645 - nm) / 65; } else r = 1;
  return new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace);
}

/* a camera-facing soft sprite, centre and size from the instance matrix */
const SPRITE_VS = `attribute float aA; attribute float aS; uniform float uTime; varying vec2 vUv; varying float vA; varying float vS;
void main() {
  vUv = uv * 2.0 - 1.0; vA = aA; vS = aS;
  vec3 c = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
  float s = length(instanceMatrix[0].xyz);
  vec4 mv = modelViewMatrix * vec4(c, 1.0);
  mv.xy += position.xy * s;
  gl_Position = projectionMatrix * mv;
}`;
/* the dye: multiply blending leaves dst × (1 − a(1 − colour)), a filter, as a dissolved dye is */
const HAZE_FS = `uniform vec3 uColor; uniform float uHaze; varying vec2 vUv; varying float vA; varying float vS;
void main() {
  float r = length(vUv), an = atan(vUv.y, vUv.x);
  r *= 1.0 + 0.09 * sin(3.0 * an + vS) + 0.05 * sin(5.0 * an - 2.0 * vS);
  float a = uHaze * vA * exp(-r * r * 2.4) * (1.0 - smoothstep(0.8, 1.0, r));
  if (a < 0.003) discard;
  gl_FragColor = vec4(uColor * a, a);
}`;
/* clearer liquid round a working thylakoid system, laid over the tint */
const HALO_FS = `uniform vec3 uColor; varying vec2 vUv; varying float vA; varying float vS;
void main() {
  float r = length(vUv);
  float a = vA * exp(-r * r * 3.2) * (1.0 - smoothstep(0.85, 1.0, r));
  if (a < 0.003) discard;
  gl_FragColor = vec4(uColor, a);
  #include <colorspace_fragment>
}`;
/* electron flow: a glint that flashes and fades, each on its own clock */
const SPARK_FS = `uniform vec3 uColor; uniform float uOn, uTime; varying vec2 vUv; varying float vA; varying float vS;
void main() {
  float r = length(vUv);
  float k = pow(max(0.0, sin(uTime * vA + vS)), 18.0) * uOn;
  float a = k * (exp(-r * r * 9.0) + 0.35 * exp(-r * r * 2.0)) * (1.0 - smoothstep(0.8, 1.0, r));
  if (a < 0.003) discard;
  gl_FragColor = vec4(uColor * a, a);
}`;
/* light: long soft bands, additive, a slow shimmer running along them */
const BAND_VS = `varying vec2 vUv; varying float vS; attribute float aS;
void main() { vUv = uv; vS = aS; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`;
const BAND_FS = `uniform vec3 uColor; uniform float uOn, uTime, uSpeed, uSharp; varying vec2 vUv; varying float vS;
void main() {
  float across = exp(-pow((vUv.y - 0.5) * uSharp, 2.0));
  float along = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x);
  float sh = 0.65 + 0.35 * sin(vUv.x * 9.0 - uTime * uSpeed + vS * 7.0) * sin(vUv.x * 3.7 + uTime * 0.4 * uSpeed + vS);
  float a = uOn * across * along * sh;
  if (a < 0.002) discard;
  gl_FragColor = vec4(uColor * a, a);
}`;
/* the liquid all round: the tint, brighter where the light comes from */
const BACK_VS = `varying vec3 vD; void main() { vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const BACK_FS = `uniform vec3 uColor, uGlow; uniform float uGlowK; varying vec3 vD;
void main() {
  vec3 d = normalize(vD);
  float lit = 0.92 + 0.12 * d.y + 0.05 * d.x;
  float glow = pow(max(dot(d, normalize(vec3(-0.75, 0.35, 0.55))), 0.0), 3.0) * uGlowK;
  gl_FragColor = vec4(uColor * lit + uGlow * glow, 1.0);
  #include <colorspace_fragment>
}`;
/* an envelope membrane: clear in the middle, a soft edge where it is seen side-on */
const ENV_VS = `#include <common>
#include <fog_pars_vertex>
varying vec3 vN; varying vec3 vV;
void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal); vV = normalize(-mvPosition.xyz);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const ENV_FS = `#include <common>
#include <fog_pars_fragment>
uniform vec3 uColor; uniform float uAlpha, uKey; varying vec3 vN; varying vec3 vV;
void main() {
  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
  vec3 v = normalize(vV);
  float f = pow(1.0 - abs(dot(n, v)), 2.0);
  float spec = pow(max(dot(reflect(-v, n), normalize(vec3(-0.4, 0.65, 0.65))), 0.0), 36.0) * uKey;
  vec3 c = uColor * (0.7 + 0.4 * f) + spec;
  float a = clamp((0.07 + 0.62 * f) * uAlpha + spec * 0.5, 0.0, 0.9);
  gl_FragColor = vec4(c, a);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

/** A lens shell, crumpled by a few sines, with an optional ragged tear facing `tear`. */
function lensShell(R, a, b, crumple, tear = null, tearCos = 2) {
  const g = new THREE.SphereGeometry(1, 64, 40);
  const ph = Array.from({ length: 6 }, () => R() * 6.28);
  const n = (d) => Math.sin(d.x * 5 + ph[0]) * Math.sin(d.y * 4 + ph[1]) * Math.sin(d.z * 6 + ph[2])
    + 0.5 * Math.sin(d.x * 11 + d.z * 9 + ph[3]) * Math.sin(d.y * 13 + ph[4]);
  const p = g.attributes.position, d = V();
  for (let i = 0; i < p.count; i++) {
    d.fromBufferAttribute(p, i).normalize();
    const k = 1 + crumple * n(d);
    p.setXYZ(i, d.x * a * k, d.y * b * k, d.z * a * k);
  }
  g.computeVertexNormals();
  if (!tear) return g;
  const flat = g.toNonIndexed(), fp = flat.attributes.position, fn = flat.attributes.normal;
  const keepP = [], keepN = [], c = V(), q = V();
  for (let t = 0; t < fp.count; t += 3) {
    c.set(0, 0, 0);
    for (let k = 0; k < 3; k++) c.add(q.fromBufferAttribute(fp, t + k));
    c.set(c.x / a, c.y / b, c.z / a).normalize();
    // a ragged edge: the noise moves the tear line by up to ±0.25 in cosine
    if (c.dot(tear) > tearCos + 0.25 * Math.sin(c.x * 17 + ph[5]) * Math.sin(c.z * 13 + c.y * 9)) continue;
    for (let k = 0; k < 3; k++) {
      keepP.push(fp.getX(t + k), fp.getY(t + k), fp.getZ(t + k));
      keepN.push(fn.getX(t + k), fn.getY(t + k), fn.getZ(t + k));
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(keepP, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(keepN, 3));
  return out;
}

/** One granum: a lathed disc with a rounded rim, unit radius and unit height, centred. */
function granumGeometry() {
  const pts = [new THREE.Vector2(0, 0.5)];
  for (let k = 0; k <= 5; k++) { const a = (Math.PI / 2) * (1 - k / 5); pts.push(new THREE.Vector2(0.86 + 0.14 * Math.cos(a), 0.3 + 0.2 * Math.sin(a))); }
  for (let k = 0; k <= 5; k++) { const a = -(Math.PI / 2) * (k / 5); pts.push(new THREE.Vector2(0.86 + 0.14 * Math.cos(a), -0.3 + 0.2 * Math.sin(a))); }
  pts.push(new THREE.Vector2(0, -0.5));
  return new THREE.LatheGeometry(pts, 22);
}

/** One stroma lamella: a flat sheet, unit length along x and unit width along z, flaring where it
 *  meets the grana at either end. */
function lamellaGeometry() {
  const s = new THREE.Shape(), N = 10, half = (x) => 0.5 * (0.45 + 0.55 * (2 * x) ** 2);
  for (let i = 0; i <= N; i++) { const x = i / N - 0.5; i ? s.lineTo(x, half(x)) : s.moveTo(x, half(x)); }
  for (let i = N; i >= 0; i--) { const x = i / N - 0.5; s.lineTo(x, -half(x)); }
  const g = new THREE.ShapeGeometry(s);
  g.rotateX(-Math.PI / 2);
  return g;
}

export function createChloro(env) {
  const TX = T.levels.chloro, L = TX.labels;
  const R = seeded(605);
  const rr = (a, b) => a + (b - a) * R();
  const scene = new THREE.Scene();
  scene.environment = env;
  const hemi = new THREE.HemisphereLight(0xffffff, 0xc9d8bf, 0.75 * LIGHT);
  const key = new THREE.DirectionalLight(0xffffff, 1.0 * LIGHT);
  key.position.set(-10, 8, 12);
  const rim = new THREE.DirectionalLight(0xeef3ff, 0.3 * LIGHT);
  rim.position.set(8, -5, 6);
  scene.add(hemi, key, rim);

  const C_DPIP = new THREE.Color(COLORS.dpip), C_WATER = new THREE.Color(COLORS.water);
  const C_LIVE = new THREE.Color(COLORS.live), C_BOIL = new THREE.Color(COLORS.boiled);
  const C_BEAM = nmColor(NM), C_LAMP = new THREE.Color(0xfff1d6), C_WHITE = new THREE.Color(1, 1, 1);
  // linear-space factors: the grana are the darkest green, the single-membrane lamellae paler
  const GRANA_LIVE = C_LIVE.clone().multiplyScalar(0.13), GRANA_BOIL = C_BOIL.clone().multiplyScalar(0.16);
  const LAM_LIVE = C_LIVE.clone().multiplyScalar(0.3), LAM_BOIL = C_BOIL.clone().multiplyScalar(0.3);
  const ENV_LIVE = C_LIVE.clone().lerp(C_WHITE, 0.3), ENV_BOIL = C_BOIL.clone().lerp(C_WHITE, 0.2);
  const liq = new THREE.Color(), tmpC = new THREE.Color();

  scene.fog = new THREE.Fog(C_WATER.clone(), 26, 120);
  const backMat = new THREE.ShaderMaterial({
    uniforms: { uColor: { value: liq }, uGlow: { value: new THREE.Color() }, uGlowK: { value: 0 } },
    vertexShader: BACK_VS, fragmentShader: BACK_FS, side: THREE.BackSide, depthWrite: false, fog: false,
  });
  const back = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), backMat);
  back.renderOrder = -10;
  scene.add(back);

  /* ---------- the thylakoid systems: grana in a lens-shaped volume, lamellae between neighbours ---------- */
  const UPL = V(0, 1, 0), basis = new THREE.Matrix4(), mtx = new THREE.Matrix4();
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  const systems = [], grana = [], lams = [];
  HOMES.forEach((h, si) => {
    const intact = h.kind === 'intact';
    const a = intact ? CHL_A * 0.86 : CHL_A * 1.12, b = intact ? CHL_B * 0.68 : CHL_B * 0.72;
    const bend = intact ? 0 : rr(-0.12, 0.12), want = intact ? GRANA.intact : GRANA.loose;
    const home = V(...h.p);
    const toClump = CLUMPS.reduce((m, c) => (c.distanceTo(home) < m.distanceTo(home) ? c : m));
    const sys = {
      intact, home, ph: R() * 6.28, thr: si < 3 ? rr(0.1, 0.5) : rr(0, 0.55), dx: rr(-4, 4),
      q0: new THREE.Quaternion().setFromEuler(new THREE.Euler(rr(-1.3, 1.3), R() * 6.28, rr(-0.6, 0.6))),
      qB: new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 6.28, R() * 6.28, R() * 6.28)),
      homeB: home.clone().lerp(toClump, 0.55).add(V(rr(-1, 1), rr(-1, 1), rr(-1, 1))),
      g0: grana.length, gN: 0, pivot: new THREE.Object3D(), k: 0, a,
    };
    scene.add(sys.pivot);
    const local = [];
    for (let tries = 0; local.length < want && tries < 6000; tries++) {
      const x = rr(-1, 1), z = rr(-1, 1), y = rr(-1, 1);
      if (x * x + y * y + z * z > 1) continue;
      const p = V(x * a, y * b * Math.sqrt(Math.max(0, 1 - x * x - z * z)) + bend * (x * x + z * z) * a * a, z * a);
      if (local.some((o) => o.distanceTo(p) < SPACING)) continue;
      local.push(p);
    }
    local.forEach((p) => {
      const r = rr(GRANUM_R[0], GRANUM_R[1]), n = Math.round(rr(DISCS[0], DISCS[1])), hgt = n * REPEAT;
      const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(rr(-0.08, 0.08), R() * 6.28, rr(-0.08, 0.08)));
      // boiled: unstacked into a wider, thin sheet, the system packed tighter and tumbled
      const pB = p.clone().multiplyScalar(0.55).add(V(rr(-0.3, 0.3), rr(-0.3, 0.3), rr(-0.3, 0.3)));
      const tiltB = new THREE.Quaternion().setFromEuler(new THREE.Euler(rr(-1, 1), R() * 6.28, rr(-1, 1)));
      grana.push({
        sys, r, n, p, pB,
        mL: new THREE.Matrix4().compose(p, tilt, V(r, hgt, r)),
        mB: new THREE.Matrix4().compose(pB, tiltB, V(r * 1.4, Math.max(0.025, hgt * 0.2), r * rr(0.9, 1.4))),
        w: new THREE.Matrix4(), wp: V(),
      });
    });
    sys.gN = grana.length - sys.g0;
    // each granum to its two nearest neighbours, one or two sheets per pair at different disc levels
    const seen = new Set();
    for (let i = 0; i < sys.gN; i++) {
      const gi = grana[sys.g0 + i];
      const near = [];
      for (let j = 0; j < sys.gN; j++) if (j !== i) near.push([gi.p.distanceTo(grana[sys.g0 + j].p), j]);
      near.sort((u, v) => u[0] - v[0]);
      for (const [dist, j] of near.slice(0, 3)) {
        const id = Math.min(i, j) * 1000 + Math.max(i, j);
        if (seen.has(id) || dist > SPACING * 2.4) continue;
        seen.add(id);
        const gj = grana[sys.g0 + j], count = R() < 0.5 ? 3 : 2;
        const hA = gi.n * REPEAT, hB = gj.n * REPEAT;
        for (let c = 0; c < count; c++) {
          // a sheet leaves one disc and meets the neighbour a few discs lower: a straight stand-in for the helix
          const yA = ((c + 0.5) / count - 0.5) * hA * 0.9, yB = clamp(yA / hA - rr(0.25, 0.5), -0.45, 0.45) * hB;
          const w = rr(LAM_W[0], LAM_W[1]);
          const lamOf = (pa, pb, ra, rb, wid, ya, yb) => {
            const A = pa.clone().add(V(0, ya, 0)), B = pb.clone().add(V(0, yb, 0)), u = B.clone().sub(A).normalize();
            const s = A.clone().addScaledVector(u, ra * 0.8), e = B.clone().addScaledVector(u, -rb * 0.8), l = s.distanceTo(e);
            if (l < 0.04) return ZERO.clone();
            const zA = V().crossVectors(u, UPL); if (zA.lengthSq() < 1e-6) zA.set(0, 0, 1); zA.normalize();
            const yAx = V().crossVectors(zA, u);
            const q = new THREE.Quaternion().setFromRotationMatrix(basis.makeBasis(u, yAx, zA));
            return new THREE.Matrix4().compose(s.add(e).multiplyScalar(0.5), q, V(l, 1, wid));
          };
          lams.push({
            sys, mL: lamOf(gi.p, gj.p, gi.r, gj.r, w, yA, yB),
            mB: lamOf(gi.pB, gj.pB, gi.r * 1.5, gj.r * 1.5, w * 0.7, yA * 0.3, yB * 0.3),
          });
        }
      }
    }
    systems.push(sys);
  });

  /* grana: the stacked thylakoids show as grooves round the rim, fading to an average tone when finer than a pixel */
  const granaU = { uUnstack: { value: 0 } };
  const granaMat = new THREE.MeshStandardMaterial({ color: GRANA_LIVE.clone(), roughness: 0.42, metalness: 0, envMapIntensity: 0.3 });
  granaMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, granaU);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aN;\nvarying float vLy, vN, vSide;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLy = position.y; vN = aN; vSide = 1.0 - abs(normal.y);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uUnstack;\nvarying float vLy, vN, vSide;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float st = (vLy + 0.5) * vN, fw = fwidth(st), s = fract(st);
        float groove = 1.0 - smoothstep(0.0, max(fw * 1.5, 0.14), min(s, 1.0 - s));
        float side = smoothstep(0.55, 0.9, vSide) * (1.0 - uUnstack);
        float vis = 1.0 - smoothstep(0.3, 0.7, fw);
        diffuseColor.rgb *= 1.0 - side * (0.55 * groove * vis + 0.14 * (1.0 - vis));`);
  };
  granaMat.customProgramCacheKey = () => 'dpip-grana';
  const gGeo = granumGeometry();
  gGeo.setAttribute('aN', new THREE.InstancedBufferAttribute(new Float32Array(grana.map((g) => g.n)), 1));
  const granaMesh = new THREE.InstancedMesh(gGeo, granaMat, grana.length);
  const lamMat = new THREE.MeshStandardMaterial({ color: LAM_LIVE.clone(), roughness: 0.55, metalness: 0, envMapIntensity: 0.3,
    transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false });
  const lamMesh = new THREE.InstancedMesh(lamellaGeometry(), lamMat, lams.length);
  lamMesh.renderOrder = 1;
  const speckMat = new THREE.MeshStandardMaterial({ color: LAM_LIVE.clone(), roughness: 0.55, metalness: 0, envMapIntensity: 0.3 });
  const BIG = new THREE.Sphere(V(), 60);
  for (const m of [granaMesh, lamMesh]) { m.frustumCulled = false; m.boundingSphere = BIG; scene.add(m); }

  /* small membrane fragments the blender broke off, most near a system they came from */
  const specks = [];
  for (let i = 0; i < SPECKS; i++) {
    const sys = systems[Math.floor(R() * systems.length)];
    const near = R() < 0.65;
    const d = V(rr(-1, 1), rr(-1, 1), rr(-1, 1)).normalize().multiplyScalar(near ? rr(2.4, 4.5) : rr(4, 9));
    const s = rr(0.06, 0.2);
    specks.push({ sys, off: d, offB: d.clone().multiplyScalar(0.45), ph: R() * 6.28,
      q: new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 6.28, R() * 6.28, R() * 6.28)), s: V(s, s * 0.35, s * rr(0.6, 1)) });
  }
  const speckMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), speckMat, SPECKS);
  speckMesh.frustumCulled = false; speckMesh.boundingSphere = BIG;
  scene.add(speckMesh);

  /* ---------- envelopes: whole round the intact ones, torn shells beside most loose systems ---------- */
  const envMat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uColor: { value: ENV_LIVE.clone() }, uAlpha: { value: 1 }, uKey: { value: 0.6 } }]),
    vertexShader: ENV_VS, fragmentShader: ENV_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true,
  });
  const stromaMat = new THREE.MeshStandardMaterial({ color: C_LIVE.clone().lerp(C_WHITE, 0.45), roughness: 0.8, metalness: 0, transparent: true, opacity: 0.2, depthWrite: false });
  const intactEnv = [], tornEnv = [];
  systems.forEach((s, i) => {
    if (s.intact) {
      const m = new THREE.Mesh(lensShell(R, CHL_A, CHL_B, 0.025), envMat);
      m.renderOrder = 3;
      const st = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), stromaMat);
      st.scale.set(CHL_A * 0.96, CHL_B * 0.94, CHL_A * 0.96);
      st.renderOrder = 2;
      s.pivot.add(st, m);
      s.env = m; s.stroma = st;
      intactEnv.push(m);
    } else if (i % 3 !== 2) {
      const dir = V(rr(-1, 1), rr(-0.4, 0.4), rr(-1, 1)).normalize();
      const m = new THREE.Mesh(lensShell(R, CHL_A * 0.95, CHL_B * 1.1, 0.07, dir.clone().negate(), rr(-0.15, 0.2)), envMat);
      m.position.copy(dir).multiplyScalar(rr(1.6, 2.2));
      m.quaternion.setFromEuler(new THREE.Euler(rr(-0.4, 0.4), 0, rr(-0.4, 0.4)));
      m.renderOrder = 3;
      s.pivot.add(m);
      s.env = m; s.envPos = m.position.clone();
      tornEnv.push(m);
    }
  });

  /* ---------- the dye, and the clearer liquid round working membranes ---------- */
  const spriteGeo = new THREE.PlaneGeometry(2, 2);
  const sprites = (n, fs, uniforms, blend, order, aA, aS) => {
    const g = spriteGeo.clone();
    g.setAttribute('aA', new THREE.InstancedBufferAttribute(aA, 1));
    g.setAttribute('aS', new THREE.InstancedBufferAttribute(aS, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms, vertexShader: SPRITE_VS, fragmentShader: fs, transparent: true, depthWrite: false, fog: false,
      ...(blend === 'multiply' ? { premultipliedAlpha: true, blending: THREE.MultiplyBlending } : {}),
      ...(blend === 'add' ? { premultipliedAlpha: true, blending: THREE.AdditiveBlending } : {}),
    });
    const m = new THREE.InstancedMesh(g, mat, n);
    m.frustumCulled = false; m.renderOrder = order;
    scene.add(m);
    return m;
  };
  const puffs = Array.from({ length: PUFFS }, () => ({ p: V(rr(-19, 19), rr(-13, 13), rr(-13, 7)), r: rr(2.2, 4.6), base: rr(0.07, 0.2) }));
  const puffA = new Float32Array(PUFFS);
  const hazeMesh = sprites(PUFFS, HAZE_FS, { uColor: { value: C_DPIP.clone().lerp(C_WHITE, 0.1) }, uHaze: { value: 0 } }, 'multiply', 4,
    puffA, new Float32Array(puffs.map(() => R() * 6.28)));
  puffs.forEach((p, i) => hazeMesh.setMatrixAt(i, mtx.makeScale(p.r, p.r, p.r).setPosition(p.p)));
  const haloA = new Float32Array(systems.length);
  const haloMesh = sprites(systems.length, HALO_FS, { uColor: { value: new THREE.Color() } }, 'normal', 1, haloA, new Float32Array(systems.length));

  /* ---------- light: lamp shafts, glints of electron flow, the spectrophotometer's beam ---------- */
  const sparks = Array.from({ length: SPARKS }, () => {
    const g = grana[Math.floor(R() * grana.length)], an = R() * 6.28, rad = Math.sqrt(R()) * 0.85;
    return { g, off: V(Math.cos(an) * rad, R() < 0.5 ? 0.55 : -0.55, Math.sin(an) * rad) };
  });
  const sparkMesh = sprites(SPARKS, SPARK_FS, { uColor: { value: new THREE.Color(0xfff2b8) }, uOn: { value: 0 }, uTime: { value: 0 } }, 'add', 6,
    new Float32Array(sparks.map(() => rr(1.2, 3.2))), new Float32Array(sparks.map(() => R() * 6.28)));
  const bands = (n, color, speed, sharp, place) => {
    const g = new THREE.PlaneGeometry(1, 1);
    g.translate(0.5, 0.5, 0);
    g.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: n }, () => R())), 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: color }, uOn: { value: 0 }, uTime: { value: 0 }, uSpeed: { value: speed }, uSharp: { value: sharp } },
      vertexShader: BAND_VS, fragmentShader: BAND_FS, transparent: true, depthWrite: false, fog: false,
      premultipliedAlpha: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const m = new THREE.InstancedMesh(g, mat, n);
    m.frustumCulled = false; m.renderOrder = 5;
    for (let i = 0; i < n; i++) m.setMatrixAt(i, place(i));
    scene.add(m);
    return m;
  };
  // from the lamp, upper left: slanting through the drop
  const LAMP_DIR = V(1, -0.32, -0.25).normalize();
  const shaftQ = new THREE.Quaternion().setFromRotationMatrix(basis.makeBasis(LAMP_DIR, V().crossVectors(V(0, 0, 1), LAMP_DIR).normalize(), V(0, 0, 1)));
  const shafts = bands(SHAFTS, C_LAMP.clone(), 0.6, 3.2, (i) => {
    const w = rr(1.2, 3.2), c = V(-26, rr(-3, 15) - i * 0.4, rr(-8, 3));
    const across = V(0, 1, 0).applyQuaternion(shaftQ);
    return new THREE.Matrix4().compose(c.addScaledVector(across, -w / 2), shaftQ, V(64, w, 1));
  });
  const streakList = Array.from({ length: STREAKS }, () => ({ x0: R() * 44, y: rr(-11, 11), z: rr(-9, 6), w: rr(0.05, 0.16), l: rr(5, 13), v: rr(4, 9) }));
  const streaks = bands(STREAKS, C_BEAM.clone(), 3, 2.6, () => ZERO);

  /* ---------- pose ---------- */
  const qT = new THREE.Quaternion(), eT = new THREE.Euler(), pT = V(), sT = V(1, 1, 1), lastT = { ox: 1, dpip: 0 };
  const sysPose = (s, boiled, time, k) => {
    pT.copy(boiled ? s.homeB : s.home);
    pT.x += 0.16 * Math.sin(time * 0.21 + s.ph) + (1 - k) * s.dx;
    pT.y += 0.12 * Math.sin(time * 0.17 + s.ph * 1.7) + (1 - k) * 24;
    pT.z += 0.1 * Math.sin(time * 0.13 + s.ph * 2.3);
    eT.set(0.05 * Math.sin(time * 0.11 + s.ph) + (1 - k) * 1.2, 0.09 * Math.sin(time * 0.07 + s.ph * 2), 0.04 * Math.sin(time * 0.09 + s.ph * 3));
    qT.setFromEuler(eT).premultiply(boiled ? s.qB : s.q0);
    s.pivot.position.copy(pT);
    s.pivot.quaternion.copy(qT);
    s.pivot.scale.setScalar(boiled && s.intact ? 0.88 : 1);
    s.pivot.updateMatrixWorld(true);
  };
  const stepIndex = (t) => (t.step == null ? STEPS.length : STEPS.indexOf(t.step));
  const foiled = (t) => CUVETTES[t.focus] && !CUVETTES[t.focus].light && STEPS.includes('foil') && stepIndex(t) >= STEPS.indexOf('foil');

  function update(t, time) {
    Object.assign(lastT, t);
    const boiled = t.chl === 'boiled', none = t.chl === 'none', drops = clamp(t.drops || 0);
    const dpip = clamp(t.dpip || 0), ox = clamp(t.ox ?? 1), blue = dpip * ox;
    const lamp = clamp(t.lamp || 0), lit = !!t.lit && !t.reading, reading = !!t.reading;
    const shine = lit ? lamp : 0;
    const active = !none && !boiled ? shine : 0;
    const dark = !reading && foiled(t);

    // the membranes
    granaU.uUnstack.value = boiled ? 1 : 0;
    granaMat.color.copy(boiled ? GRANA_BOIL : GRANA_LIVE);
    granaMat.roughness = boiled ? 0.75 : 0.42;
    lamMat.color.copy(boiled ? LAM_BOIL : LAM_LIVE);
    speckMat.color.copy(lamMat.color);
    envMat.uniforms.uColor.value.copy(boiled ? ENV_BOIL : ENV_LIVE);
    stromaMat.color.copy(boiled ? C_BOIL : C_LIVE).lerp(C_WHITE, 0.45);
    for (const s of systems) {
      s.k = none ? 0 : sm((drops - s.thr) / 0.45);
      s.pivot.visible = s.k > 0.001;
      // boiled: the torn shells shrivel onto the clump
      if (s.envPos) { s.env.position.copy(s.envPos).multiplyScalar(boiled ? 0.45 : 1); s.env.scale.setScalar(boiled ? 0.65 : 1); }
      sysPose(s, boiled, time, s.k);
    }
    grana.forEach((g, i) => {
      if (g.sys.k <= 0.001) { granaMesh.setMatrixAt(i, ZERO); g.wp.set(0, -1e4, 0); return; }
      g.w.multiplyMatrices(g.sys.pivot.matrixWorld, boiled ? g.mB : g.mL);
      g.wp.setFromMatrixPosition(g.w);
      granaMesh.setMatrixAt(i, g.w);
    });
    lams.forEach((l, i) => lamMesh.setMatrixAt(i, l.sys.k <= 0.001 ? ZERO : mtx.multiplyMatrices(l.sys.pivot.matrixWorld, boiled ? l.mB : l.mL)));
    specks.forEach((s, i) => {
      if (s.sys.k <= 0.001) { speckMesh.setMatrixAt(i, ZERO); return; }
      pT.copy(boiled ? s.offB : s.off).add(s.sys.pivot.position);
      pT.x += 0.2 * Math.sin(time * 0.3 + s.ph); pT.y += 0.2 * Math.sin(time * 0.23 + s.ph * 2);
      speckMesh.setMatrixAt(i, mtx.compose(pT, s.q, sT.copy(s.s).multiplyScalar(boiled ? 1.4 : 1)));
    });
    granaMesh.instanceMatrix.needsUpdate = lamMesh.instanceMatrix.needsUpdate = speckMesh.instanceMatrix.needsUpdate = true;

    // the liquid: DPIP blue over water, the suspension's pale green, the beam's colour, the foil's dark
    liq.copy(C_WATER).lerp(C_DPIP, 0.58 * blue);
    if (!none) liq.lerp(boiled ? C_BOIL : C_LIVE, 0.4 * drops);
    if (reading) liq.multiply(tmpC.copy(C_WHITE).lerp(C_BEAM, 0.55));
    if (dark) liq.multiplyScalar(0.5);
    scene.fog.color.copy(liq).multiplyScalar(0.96);
    backMat.uniforms.uGlow.value.copy(reading ? C_BEAM : C_LAMP);
    backMat.uniforms.uGlowK.value = reading ? 0.35 : 0.22 * shine;

    // the dye: thinner near working membranes, in proportion to their rate (first order in DPIP, so the relative clearing is steady)
    const halo = 0.55 * active;
    hazeMesh.material.uniforms.uHaze.value = 0.62 * blue;
    puffs.forEach((p, i) => {
      let near = 0;
      if (halo > 0) for (const s of systems) if (s.k > 0.5) near = Math.max(near, Math.exp(-((p.p.distanceToSquared(s.pivot.position)) / (s.a * s.a * 2.2))));
      puffA[i] = p.base * (1 - halo * near);
    });
    hazeMesh.geometry.attributes.aA.needsUpdate = true;
    hazeMesh.visible = blue > 0.002;
    haloMesh.material.uniforms.uColor.value.copy(C_WATER).lerp(C_LIVE, 0.12);
    systems.forEach((s, i) => {
      haloA[i] = s.k > 0.5 ? 0.5 * halo * Math.min(1, blue * 3) : 0;
      haloMesh.setMatrixAt(i, mtx.makeScale(s.a * 2.4, 1, 1).setPosition(s.pivot.position));
    });
    haloMesh.instanceMatrix.needsUpdate = haloMesh.geometry.attributes.aA.needsUpdate = true;
    haloMesh.visible = halo > 0.001 && blue > 0.002;

    // light reaching the drop; electrons moving only where the photosystems work
    sparkMesh.material.uniforms.uOn.value = active * 1.6;
    sparkMesh.material.uniforms.uTime.value = time;
    sparkMesh.visible = active > 0.001;
    if (sparkMesh.visible) {
      sparks.forEach((s, i) => sparkMesh.setMatrixAt(i, s.g.sys.k < 0.9 ? ZERO
        : mtx.makeScale(0.16, 0.16, 0.16).setPosition(pT.copy(s.off).applyMatrix4(s.g.w))));
      sparkMesh.instanceMatrix.needsUpdate = true;
    }
    shafts.material.uniforms.uOn.value = 0.11 * shine;
    shafts.material.uniforms.uTime.value = time;
    shafts.visible = shine > 0.001;
    streaks.visible = reading;
    if (reading) {
      streaks.material.uniforms.uOn.value = 0.5 * (0.6 + 0.4 * blue);
      streaks.material.uniforms.uTime.value = time;
      streakList.forEach((s, i) => {
        const x = ((s.x0 + time * s.v) % 44) - 22 - s.l / 2;
        streaks.setMatrixAt(i, mtx.makeScale(s.l, s.w, 1).setPosition(x, s.y - s.w / 2, s.z));
      });
      streaks.instanceMatrix.needsUpdate = true;
    }

    // the scene's own lights: lamp warmth, the beam's colour, or the foil's dark
    key.color.copy(C_WHITE).lerp(C_LAMP, shine);
    key.intensity = (0.95 + 0.55 * shine) * LIGHT;
    hemi.intensity = 0.75 * LIGHT;
    if (reading) { key.color.copy(C_BEAM); key.intensity = 1.3 * LIGHT; hemi.intensity = 0.4 * LIGHT; }
    if (dark) { key.intensity *= 0.35; hemi.intensity *= 0.5; }
    envMat.uniforms.uKey.value = dark ? 0.2 : 0.6;
  }

  /* ---------- labels, hover info, views ---------- */
  const loose0 = systems[3], loose1 = systems[4], intact0 = systems[0];
  // the label granum: loose 0's one nearest its centre and toward the camera
  const gLab = grana.slice(loose0.g0, loose0.g0 + loose0.gN).reduce((b, g) => (g.p.length() - g.p.y * 0.3 < b.p.length() - b.p.y * 0.3 ? g : b));
  // the label lamella: loose 0's longest one well clear of the granum label
  const lLab = lams.filter((l) => l.sys === loose0 && l.mL.elements[0] !== 0)
    .map((l) => ({ l, p: V().setFromMatrixPosition(l.mL), len: V().setFromMatrixColumn(l.mL, 0).length() }))
    .filter((o) => o.p.distanceTo(gLab.p) > 1.2)
    .reduce((b, o) => (o.len > b.len ? o : b), { l: lams[0], len: -1 }).l;
  const anchorOf = (fn) => { const v = V(); return () => fn(v); };
  // open liquid inside the close view's frame too, so a cue that marks DPIP finds its tag
  const dpipAnchor = V(0.4, -1.7, 3.2), bufferAnchor = V(-6.2, -0.8, 3);
  const C = {};
  const labels = [
    { key: 'chloroplast', text: L.chloroplast.text, sub: fmt(L.chloroplast.sub, { d: Math.round(CHL_A * 2) }),
      anchor: anchorOf((v) => v.set(0, CHL_B, 0).applyMatrix4(intact0.pivot.matrixWorld)), show: (t) => t.chl === 'live' && (t.drops || 0) > 0.85 },
    { key: 'granum', text: L.granum.text, sub: fmt(L.granum.sub, { n: gLab.n, d: (gLab.r * 2).toFixed(1) }),
      anchor: () => gLab.wp, show: (t) => t.chl === 'live' && (t.drops || 0) > 0.85 },
    { key: 'lamella', text: L.lamella.text, sub: L.lamella.sub,
      anchor: anchorOf((v) => v.setFromMatrixPosition(mtx.multiplyMatrices(loose0.pivot.matrixWorld, lLab.mL))),
      show: (t) => t.chl === 'live' && (t.drops || 0) > 0.85 && !t.reading },
    { key: 'envelope', text: L.envelope.text, sub: L.envelope.sub,
      anchor: anchorOf((v) => (loose1.env ? loose1.env.getWorldPosition(v).add(V(0, CHL_B, 0)) : v.copy(loose1.pivot.position))),
      show: (t) => t.chl === 'live' && (t.drops || 0) > 0.85 && !t.lit && !t.reading },
    { key: 'clump', text: L.clump.text, sub: L.clump.sub, anchor: () => loose0.pivot.position, show: (t) => t.chl === 'boiled' && (t.drops || 0) > 0.85 },
    { key: 'dpip', text: L.dpip.text, anchor: () => dpipAnchor,
      sub: () => (lastT.ox > 0.03 ? fmt(L.dpip.sub, { p: Math.round(clamp(lastT.ox) * 100) }) : L.dpipClear),
      show: (t) => (t.dpip || 0) > 0.25 },
    { key: 'buffer', text: L.buffer.text, sub: L.buffer.sub, anchor: () => bufferAnchor,
      show: (t) => stepIndex(t) >= STEPS.indexOf('fill') && ((t.dpip || 0) < 0.25 || t.step === 'fill') },
    { key: 'beam', text: fmt(L.beam.text, { nm: NM }), sub: L.beam.sub, anchor: () => V(-3.5, -2.8, 3), show: (t) => !!t.reading },
    { key: 'light', text: L.light.text, sub: L.light.sub, anchor: () => V(-5, 2.7, 2.5), show: (t) => !!t.lit && !t.reading && (t.lamp || 0) > 0.3 },
  ];
  const I = TX.info, inf = (k, vars = {}) => ({ title: I[k].title, text: fmt(I[k].text, vars) });
  const interactives = [
    { root: granaMesh, priority: 1, info: (t) => (t.chl === 'boiled' ? inf('boiled') : inf('granum', { n: gLab.n })) },
    { root: lamMesh, priority: 1, info: (t) => (t.chl === 'boiled' ? inf('boiled') : inf('lamella')) },
    { root: speckMesh, priority: 1, info: (t) => (t.chl === 'boiled' ? inf('boiled') : inf('fragment')) },
    ...intactEnv.map((m) => ({ root: m, priority: 1, info: (t) => (t.chl === 'boiled' ? inf('boiled') : inf('chloroplast', { d: Math.round(CHL_A * 2) })) })),
    ...tornEnv.map((m) => ({ root: m, priority: 1, info: () => inf('envelope') })),
    { root: back, priority: 0,
      info: (t) => (t.reading ? inf('beam', { nm: NM }) : (t.dpip || 0) > 0.05 ? inf('dpip', { p: Math.round(clamp(t.ox ?? 1) * 100) }) : inf('buffer')) },
  ];

  const view = (tx, ty, tz, px, py, pz) => ({ pos: V(px, py, pz), target: V(tx, ty, tz) });
  const wide = view(0, 0, -1, 2.5, 3.5, 27), arrive = view(0, 0.5, -1, 1.5, 3, 24), read = view(0, 0, -1, 2, 2, 25);
  const close = view(loose0.home.x, loose0.home.y, loose0.home.z, loose0.home.x + 2.6, loose0.home.y + 2.6, loose0.home.z + 11.5);
  // a camera per step id, wide for any step not named; zoom.js indexes them by step, then the complete card
  const VIEW_OF = { blend: arrive, start: arrive, read0: read, run5: close, read5: read, run10: close, read10: read, run15: close, read15: read };
  const views = [...STEPS.map((id) => VIEW_OF[id] || wide), wide];

  /* Watch's caption: one line per step; the run's beats follow how much DPIP is left */
  const Q = TX.cues;
  const cueOf = (k, mark = null) => (C['cue:' + k] = C['cue:' + k] || { text: fmt(Q[k], { nm: NM, c: PREP.boilC }), mark });
  const RUN_CUES = [[0, cueOf('light', 'light')], [0.06, cueOf('electrons', 'granum')], [0.3, cueOf('fading', 'dpip')], [0.9, cueOf('clear', 'dpip')]];
  const byChl = (t, live, boiled, none) => (t.chl === 'none' ? none : t.chl === 'boiled' ? boiled : live);
  function cue(t) {
    const s = t.step;
    if (t.reading) return cueOf('read', 'beam');
    switch (s) {
      case 'blend': return (t.drops || 0) < 0.05 ? cueOf('prepEmpty') : cueOf('prepBlend', 'envelope');
      case 'filter': return cueOf('prepFilter', 'granum');
      case 'boil': return t.chl === 'boiled' ? cueOf('prepBoil', 'clump') : cueOf('prepBoilWait', 'granum');
      case 'store': return cueOf('prepStore', 'granum');
      case 'fill': return (t.dpip || 0) < 0.05 ? cueOf('fillBuffer', 'buffer') : cueOf('fillDpip', 'dpip');
      case 'foil': return foiled(t) ? cueOf('foilOn') : cueOf('foilOther', 'dpip');
      case 'blank': return cueOf('blank', 'dpip');
      case 'start':
        if ((t.drops || 0) < 0.05) return t.chl === 'none' ? cueOf('startNone') : cueOf('startWait', 'dpip');
        return byChl(t, cueOf('arriveLive', 'envelope'), cueOf('arriveBoiled', 'clump'), cueOf('arriveNone', 'dpip'));
      case 'read0': return cueOf('read0', 'dpip');
      case 'run5': case 'run10': case 'run15':
        if (!t.lit) return foiled(t) ? cueOf('dark', 'dpip') : cueOf('readWait');
        return byChl(t, cueAt(RUN_CUES, 1 - clamp(t.ox ?? 1)), cueOf('boiledLit', 'clump'), cueOf('noneLit', 'dpip'));
      case 'read5': case 'read10': case 'read15': return cueOf('readWait');
      case 'ask': return cueOf('ask');
      default:
        if (foiled(t)) return cueOf('doneDark', 'dpip');
        return byChl(t, cueOf('doneLive', 'granum'), cueOf('doneBoiled', 'clump'), cueOf('doneNone', 'dpip'));
    }
  }

  const IBG = new THREE.Color();
  return {
    scene, update, labels, interactives, views, cue,
    insetBg: () => IBG.copy(liq),
    fov: 38, near: 0.05, far: 900, minDist: 2.5, maxDist: 60,
  };
}
