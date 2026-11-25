/* Paper level (≈ 1 mm): the chromatography strip face-on at the origin line.
 * 1 unit = 1 µm; the origin line runs along x at y = 0, +y up the strip, the face toward +Z.
 *
 * Literal: the paper is a felt of flattened, twisted cotton-cellulose ribbons (15-30 µm wide)
 * with pores between; pencil leaves graphite smeared on the fibre crests; the coin crushes leaf into
 * the line (chloroplast fragments, cell-wall flakes, pigment); the wetting front climbs from below,
 * ragged because capillarity is uneven; wet fibres go darker and glossy. Each pigment particle
 * alternates held on a fibre and moving with the solvent, moving a fraction rf of the solvent's
 * travel past it, so a population's centre is at rf × that travel. That also compresses each band
 * to (1 − rf) of the line's width as the front crosses it, which is real.
 *
 * Schematic: a pigment "particle" is a cloud standing for billions of molecules (one is ~nm);
 * its stop-go cycles are tens of µm, where a molecule's are far shorter and far more numerous;
 * the loaded line is drawn narrower (σ LINE_SIG) than the strip's, so the parting fits the window.
 *
 * Everything is posed from Z (pencil, line, press, front, rf, dry) so the timeline scrubs;
 * `time` only shimmers the liquid and jiggles moving particles. Its look is fixed by a seed. */
import * as THREE from 'three';
import { LIGHT, srgb } from '../core/three-compat.js';
import { clamp, smooth } from '../core/math.js';
import { seeded } from '../core/random.js';
import { cueAt } from '../lesson.js';
import { T, fmt } from '../text.js';
import { ORIGIN, STRIP, PIGMENTS, RESIDUE, LEAF_GREEN, bandsAt, mobileFraction } from './model.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const FACE = V(0, 0, 1);
const sm = (x) => smooth(clamp(x));
const CM = 1e4;   // µm per cm

/* sizes in µm */
const XF = 1250, YF = 950;                       // the drawn field: x ±XF, y ±YF
const FIBRES = 240, DEPTH = 70;                  // stacked from z = -2 down to -DEPTH
const FIB_W = [14, 28], FIB_FLAT = [0.2, 0.3], FIB_LEN = [900, 2600];
const PENCIL_HALF = 170, FLAKES = 700, FLAKE_R = [1.2, 6];
const LINE_SIG = 110;                            // the pressed-in line's σ across y
const PER_AMOUNT = 5000;                         // pigment particles per unit of PIGMENTS[i].amount
const CLOUD_R = [9, 18];
const CHLOROPLASTS = 700, WALLS = 110;
const CYCLE = [18, 60];                          // one held-then-moving cycle, in µm of solvent travel
const LIQ_Z = -DEPTH * 0.4;

const COL = {
  fibreTop: '#fbf8f1', fibreDeep: '#8f8676', back: '#3e392f',
  graphite: '#26282c', graphiteFine: '#7a7d83', chloro: '#24561f', chloroOut: '#b5ad86', wall: '#7f9a4c', wallOut: '#c9c09c',
  liquid: '#3f3d38',
};

/* The wetting front, µm, at x when its mean height is F. A few sines whose phase also drifts with
 * F, slowly enough (Σ a·f ≈ 0.25) that the front never moves backward. JS and GLSL share it. */
const FRONT_TERMS = [[34, 1 / 420, 1 / 700, 0.4], [18, 1 / 170, 1 / 350, 2.1], [10, 1 / 63, 1 / 160, 4.0], [7, 1 / 31, 1 / 130, 2.7], [3, 1 / 13, 1 / 90, 1.3]];
const frontY = (x, F) => FRONT_TERMS.reduce((y, [a, k, f, p]) => y + a * Math.sin(k * x + f * F + p), F);
const f1 = (v) => v.toFixed(6);
const FRONT_GLSL = `
float frontY(float x, float F) {
  return F${FRONT_TERMS.map(([a, k, f, p]) => ` + ${f1(a)} * sin(${f1(k)} * x + ${f1(f)} * F + ${f1(p)})`).join('')};
}
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1, 0)), f.x), mix(hash2(i + vec2(0, 1)), hash2(i + vec2(1, 1)), f.x), f.y);
}
/* how wet a point is: below the front, and not yet evaporated (patches dry at their own pace) */
float wetAt(vec3 p, float F, float wet) {
  float fy = frontY(p.x, F) + 16.0 * (vnoise(p.xy * 0.045) - 0.5) + 6.0 * (vnoise(p.xy * 0.2) - 0.5);
  float w = 1.0 - smoothstep(-10.0, 4.0, p.y - fy);
  float n = 0.12 + 0.88 * (0.65 * vnoise(p.xy * 0.03 + 3.7) + 0.35 * vnoise(p.xy * 0.09));
  return w * smoothstep(-0.2, 0.2, n - (1.0 - wet));
}`;

/** One held-then-moving schedule: distance moved after `s` µm of solvent travel past it, moving a
 *  fraction f of each cycle of length lam, starting `ph` (0..1) into a cycle. */
function stopGo(s, f, lam, ph) {
  const g = (u) => Math.floor(u) * f + Math.min(u - Math.floor(u), f);
  return lam * (g(s / lam + ph) - g(ph));
}
const isMoving = (s, f, lam, ph) => { const u = s / lam + ph; return s > 0 && u - Math.floor(u) < f; };

/* fibrils: stripes running along the fibre (v goes around its cross-section) */
function fibrilTexture(R) {
  const c = document.createElement('canvas'); c.width = 4; c.height = 64;
  const x = c.getContext('2d');
  for (let i = 0; i < 64; i++) { const g = Math.round(214 + R() * 41); x.fillStyle = `rgb(${g},${g},${g - 4})`; x.fillRect(0, i, 4, 1); }
  const tex = srgb(new THREE.CanvasTexture(c));
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/* leaf epidermis seen through the coin's pressure: wavy-walled cells (a tiling Voronoi) */
function leafTexture(R) {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N;
  const x = c.getContext('2d'), img = x.createImageData(N, N);
  const pts = Array.from({ length: 22 }, () => [R() * N, R() * N]);
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      let d1 = 1e9, d2 = 1e9;
      for (const [px, py] of pts) {
        for (let ox = -N; ox <= N; ox += N) {
          for (let oy = -N; oy <= N; oy += N) {
            const wob = 3 * Math.sin((i + j) * 0.21) + 2 * Math.sin(i * 0.13 - j * 0.17);
            const d = Math.hypot(i - px - ox + wob, j - py - oy);
            if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
          }
        }
      }
      const wall = 1 - sm((d2 - d1) / 4), k = (j * N + i) * 4, v = 0.75 + 0.25 * sm(d1 / 30);
      img.data[k] = 255 * v * (1 - 0.5 * wall); img.data[k + 1] = 255 * v * (1 - 0.35 * wall); img.data[k + 2] = 255 * v * (1 - 0.5 * wall); img.data[k + 3] = 255;
    }
  }
  x.putImageData(img, 0, 0);
  const tex = srgb(new THREE.CanvasTexture(c));
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/* The paper's own surface on a standard material: wet below the front (darker, flatter, glossier)
 * and, with `graphite`, a pencil smear on the fibre crests along the line, laid left to right. */
function paperSurface(mat, U, { dark = 0.76, rough = 0.38, graphite = false } = {}) {
  const smear = graphite ? `
        float gx = 0.5 + 2.0 * vWp.x / ${f1(STRIP.w * CM)} + 0.06 * vnoise(vWp.xy * 0.05);
        float gB = 1.0 - smoothstep(${f1(PENCIL_HALF * 0.7)}, ${f1(PENCIL_HALF * 1.05)}, abs(vWp.y) + 50.0 * (vnoise(vWp.xy * vec2(0.01, 0.03)) - 0.5));
        gGraph = gB * smoothstep(gx, gx + 0.06, uPencil) * smoothstep(0.5, 0.92, vWn.z)
          * smoothstep(0.2, 0.7, vnoise(vWp.xy * vec2(0.03, 0.05)) * 0.8 + vnoise(vWp.xy * 0.25) * 0.2) * smoothstep(-24.0, -6.0, vWp.z);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.165, 0.175), gGraph * 0.85);` : '';
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    // after the normal is known, before lighting reads the material
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWp;\nuniform float uF, uWet, uPencil;\n${FRONT_GLSL}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec3 vWn = inverseTransformDirection(normal, viewMatrix);
        float gGraph = 0.0;${smear}
        float gWet = wetAt(vWp, uF, uWet);
        // solvent fills the fibre walls: less scattering, so a darker, flatter tone
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.33))), 0.35) * vec3(${dark}, ${dark - 0.01}, ${dark - 0.04}), gWet);
        roughnessFactor = mix(mix(roughnessFactor, ${rough.toFixed(2)}, gWet), 0.3, gGraph);
        metalnessFactor = mix(metalnessFactor, 0.55, gGraph);`);
  };
  mat.customProgramCacheKey = () => `pigments-paper-${dark}-${rough}-${graphite}`;
  return mat;
}

/* A pigment cloud on white paper: a dye filter. Multiply blending with premultiplied output
 * leaves dst × (1 − a(1 − colour)), so overlapping clouds mix subtractively, as dyes do. */
const CLOUD_VS = `attribute float aA; attribute float aS; varying vec2 vUv; varying float vA; varying float vS;
void main() {
  vUv = uv * 2.0 - 1.0; vA = aA; vS = aS;
  vec4 p = vec4(position, 1.0);
  #ifdef USE_INSTANCING
    p = instanceMatrix * p;
  #endif
  gl_Position = projectionMatrix * modelViewMatrix * p;
}`;
const CLOUD_FS = `uniform vec3 uColor; uniform float uOpacity; varying vec2 vUv; varying float vA; varying float vS;
void main() {
  float r = length(vUv), an = atan(vUv.y, vUv.x);
  r *= 1.0 + 0.07 * sin(3.0 * an + vS) + 0.04 * sin(5.0 * an - 2.0 * vS);
  float a = uOpacity * vA * exp(-r * r * 2.6) * (1.0 - smoothstep(0.75, 1.0, r));
  if (a < 0.004) discard;
  gl_FragColor = vec4(uColor * a, a);
}`;
const cloudMat = (hex) => new THREE.ShaderMaterial({
  uniforms: { uColor: { value: new THREE.Color(hex) }, uOpacity: { value: 1 } },
  vertexShader: CLOUD_VS, fragmentShader: CLOUD_FS,
  transparent: true, depthWrite: false, depthTest: false, premultipliedAlpha: true, blending: THREE.MultiplyBlending,
});

/* the solvent in the pores: a cool film, a glint that shimmers, a bright meniscus at the front */
const LIQ_VS = `varying vec3 vWp; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const LIQ_FS = `uniform float uF, uWet, uTime; uniform vec3 uColor; varying vec3 vWp;
${FRONT_GLSL}
void main() {
  float w = wetAt(vWp, uF, uWet);
  float d = vWp.y - frontY(vWp.x, uF);
  float rim = exp(-pow((d + 3.0) / 3.5, 2.0)) * uWet;
  // a slow sheen over the film, and the meniscus: a bright lip with a shadow just behind it
  float sheen = vnoise(vWp.xy * 0.006 + vec2(uTime * 0.05, -uTime * 0.03));
  float lip = exp(-pow((d + 9.0) / 9.0, 2.0)) * uWet * 0.5;
  float n = vnoise(vWp.xy * 0.25 + vec2(0.0, uTime * 0.6));
  float spark = smoothstep(0.82, 0.95, n) * exp(-pow((d + 14.0) / 20.0, 2.0)) * uWet;
  vec3 c = mix(uColor, vec3(1.0), clamp(rim + spark + 0.5 * smoothstep(0.55, 0.9, sheen) * w, 0.0, 1.0));
  float a = clamp(w * (0.24 + 0.1 * sheen) + rim * 0.3 + lip * 0.25 + spark * 0.5, 0.0, 0.85);
  if (a < 0.003) discard;
  gl_FragColor = vec4(c, a);
  #include <colorspace_fragment>
}`;

export function createPaper(env) {
  const TX = T.levels.paper;
  const R = seeded(1907);
  const rr = (a, b) => a + (b - a) * R();
  const gs = () => { let u = 0; while (!u) u = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2832 * R()); };
  const scene = new THREE.Scene();
  scene.environment = env;
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb9ae98, 0.6 * LIGHT));
  const key = new THREE.DirectionalLight(0xfff4e2, 1.0 * LIGHT);
  key.position.set(-500, 700, 900);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xeef3ff, 0.3 * LIGHT);
  rim.position.set(600, -400, 500);
  scene.add(rim);

  const U = { uF: { value: -1e4 }, uWet: { value: 1 }, uPencil: { value: 0 } };
  const mtx = new THREE.Matrix4(), tA = V(), nT = V();
  const HIDE = new THREE.Matrix4().makeScale(1e-4, 1e-4, 1e-4).setPosition(0, -1e5, 0);

  /* ---------- fibres: one merged mesh of flattened, twisted ribbons lying in the xy plane ---------- */
  const fibres = [];
  for (let i = 0; i < FIBRES; i++) {
    const a = R() * Math.PI, d = V(Math.cos(a), Math.sin(a), 0), nrm = V(-d.y, d.x, 0);
    const c = V(rr(-XF - 200, XF + 200), rr(-YF - 200, YF + 200), 0);
    const len = rr(FIB_LEN[0], FIB_LEN[1]), bow = rr(-60, 60), depth = R();
    const z0 = -2 - Math.pow(depth, 0.9) * DEPTH;
    const pts = [];
    for (let k = 0; k <= 10; k++) {
      const s = k / 10;
      pts.push(c.clone().addScaledVector(d, (s - 0.5) * len).addScaledVector(nrm, bow * Math.sin(Math.PI * s) + rr(-12, 12)).setZ(z0 + rr(-4, 4)));
    }
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    const w = rr(FIB_W[0], FIB_W[1]);
    fibres.push({ curve, len: curve.getLength(), w, h: w * rr(FIB_FLAT[0], FIB_FLAT[1]), depth,
      twA: rr(0.2, 1.25), twK: (2 * Math.PI) / rr(140, 300), twP: R() * 6.28 });
  }
  fibres.sort((p, r) => p.depth - r.depth);
  const NS = 64, NC = 10, NV = (NS + 1) * (NC + 1);
  const se = (c) => Math.sign(c) * Math.pow(Math.abs(c), 0.55);   // squarer than an ellipse
  const taper = (s) => Math.sqrt(clamp(Math.min(s, 1 - s) / 0.02));
  const fibreGeo = new THREE.BufferGeometry();
  {
    const pos = new Float32Array(FIBRES * NV * 3), nor = new Float32Array(FIBRES * NV * 3);
    const uv = new Float32Array(FIBRES * NV * 2), col = new Float32Array(FIBRES * NV * 3), idx = [];
    const cTop = new THREE.Color(COL.fibreTop), cDeep = new THREE.Color(COL.fibreDeep), cF = new THREE.Color();
    const P0 = V(), T0 = V(), S0 = V(), N0 = V();
    fibres.forEach((f, fi) => {
      f.P = []; f.S = []; f.N = []; f.E = [];
      cF.copy(cTop).lerp(cDeep, Math.pow(f.depth, 1.3)).multiplyScalar(rr(0.95, 1.02));
      const base = fi * NV;
      for (let i = 0; i <= NS; i++) {
        const s = i / NS;
        f.curve.getPointAt(s, P0); f.curve.getTangentAt(s, T0);
        S0.crossVectors(T0, FACE).normalize(); N0.crossVectors(S0, T0).normalize();   // N0 faces the camera
        const th = f.twA * Math.sin(s * f.len * f.twK + f.twP), c0 = Math.cos(th), s0 = Math.sin(th);
        const Sx = S0.clone().multiplyScalar(c0).addScaledVector(N0, s0);
        const Nx = N0.clone().multiplyScalar(c0).addScaledVector(S0, -s0);
        const e = taper(s);
        f.P.push(P0.clone()); f.S.push(Sx); f.N.push(Nx); f.E.push(e);
        for (let j = 0; j <= NC; j++) {
          const an = (j / NC) * Math.PI * 2, c = Math.cos(an), sn = Math.sin(an), k = base + i * (NC + 1) + j;
          tA.copy(P0).addScaledVector(Sx, se(c) * f.w * e / 2).addScaledVector(Nx, se(sn) * f.h * e / 2);
          pos[k * 3] = tA.x; pos[k * 3 + 1] = tA.y; pos[k * 3 + 2] = tA.z;
          tA.copy(Sx).multiplyScalar(c / f.w).addScaledVector(Nx, sn / f.h).normalize();
          nor[k * 3] = tA.x; nor[k * 3 + 1] = tA.y; nor[k * 3 + 2] = tA.z;
          uv[k * 2] = (s * f.len) / 80; uv[k * 2 + 1] = j / NC;
          col[k * 3] = cF.r; col[k * 3 + 1] = cF.g; col[k * 3 + 2] = cF.b;
        }
      }
      for (let i = 0; i < NS; i++) {
        for (let j = 0; j < NC; j++) {
          const a = base + i * (NC + 1) + j, b = a + NC + 1;
          idx.push(a, b, a + 1, b, b + 1, a + 1);
        }
      }
    });
    fibreGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    fibreGeo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    fibreGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    fibreGeo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    fibreGeo.setIndex(idx);
    fibreGeo.computeBoundingSphere();
  }
  const fibreMat = paperSurface(new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, map: fibrilTexture(R), roughness: 0.82, metalness: 0, envMapIntensity: 0.45 }), U, { graphite: true, dark: 0.36, rough: 0.45 });
  const fibreMesh = new THREE.Mesh(fibreGeo, fibreMat);
  scene.add(fibreMesh);
  // the rest of the sheet's thickness, seen through the pores
  const back = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000),
    paperSurface(new THREE.MeshStandardMaterial({ color: COL.back, roughness: 1, metalness: 0 }), U, { dark: 0.55, rough: 0.5 }));
  back.position.z = -DEPTH - 12;
  scene.add(back);

  /** A point on fibre f's surface at s (0..1), angle ang around it (π/2 = the face toward the camera), and its normal. */
  function onFibre(f, s, ang, out, n) {
    const i = Math.round(s * NS), e = f.E[i], c = Math.cos(ang), sn = Math.sin(ang);
    out.copy(f.P[i]).addScaledVector(f.S[i], se(c) * f.w * e / 2).addScaledVector(f.N[i], se(sn) * f.h * e / 2);
    n.copy(f.S[i]).multiplyScalar(c / f.w).addScaledVector(f.N[i], sn / f.h).normalize();
  }
  /** A random point on the exposed face of an upper fibre whose (x, y) passes ok(). */
  function onTop(ok, maxDepth = 0.45, spread = 0.9) {
    for (let k = 0; k < 4000; k++) {
      const f = fibres[Math.floor(R() * FIBRES * maxDepth)], s = rr(0.03, 0.97);
      onFibre(f, s, Math.PI / 2 + rr(-spread, spread), tA, nT);
      if (Math.abs(tA.x) < XF && ok(tA)) {
        const i = Math.min(NS - 1, Math.round(s * NS));
        return { p: tA.clone(), n: nT.clone(), t: f.P[i + 1].clone().sub(f.P[i]).normalize() };
      }
    }
    return { p: V(0, 0, -2), n: FACE.clone(), t: V(1, 0, 0) };
  }
  const basis = new THREE.Matrix4();
  const quatOn = (n, along = null) => {   // a frame with z along n, x along `along` or spun at random
    const t = along ? along.clone() : V(Math.cos(R() * 6.28), Math.sin(R() * 6.28), 0);
    t.addScaledVector(n, -t.dot(n)).normalize();
    return new THREE.Quaternion().setFromRotationMatrix(basis.makeBasis(t, V().crossVectors(n, t), n));
  };

  const tornFlake = (n, depth) => {   // an irregular flat flake, a little domed
    const s = new THREE.Shape();
    for (let k = 0; k < n; k++) { const an = (k / n) * 6.2832, r = 0.55 + 0.45 * R(); k ? s.lineTo(r * Math.cos(an), r * Math.sin(an)) : s.moveTo(r, 0); }
    return depth ? new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }) : new THREE.ShapeGeometry(s);
  };

  /* ---------- graphite: loose platelets over the smear paperSurface paints on the crests ---------- */
  const flakeGeo = tornFlake(7, 0.12);
  const flakeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.22, metalness: 0.8, envMapIntensity: 1.5 });
  const flakeMesh = new THREE.InstancedMesh(flakeGeo, flakeMat, FLAKES);
  flakeMesh.frustumCulled = false;
  const flakes = [], C_GRAPH = new THREE.Color(COL.graphite), C_GRAPH_FINE = new THREE.Color(COL.graphiteFine), cT = new THREE.Color();
  let flakeMax = 0;
  for (let i = 0; i < FLAKES; i++) {
    const edge = PENCIL_HALF * (0.75 + 0.35 * R());
    const { p, n, t } = onTop((v) => Math.abs(v.y) < edge, 0.35, 1.0);
    const r = FLAKE_R[0] + (FLAKE_R[1] - FLAKE_R[0]) * Math.pow(R(), 2);
    flakeMax = Math.max(flakeMax, r * 2);
    p.addScaledVector(n, 0.4);
    // the pencil crosses the strip left to right, so the window fills as it passes the middle
    const thr = 0.5 + p.x / (STRIP.w * CM) * 2 + rr(0, 0.12);
    flakes.push({ m: new THREE.Matrix4().compose(p, quatOn(n, t), V(r * rr(1.4, 3), r * rr(0.5, 0.9), r)), thr, p });
    flakeMesh.setColorAt(i, cT.copy(C_GRAPH_FINE).lerp(C_GRAPH, sm(r / 4)));   // fine dust reads paler
  }
  scene.add(flakeMesh);

  /* ---------- crushed leaf: chloroplast fragments (lens shapes) and cell-wall flakes ---------- */
  const lineY = () => clamp(gs(), -2.6, 2.6) * LINE_SIG;
  const chloros = [];
  for (let i = 0; i < CHLOROPLASTS; i++) {
    const y = lineY(), { p, n } = onTop((v) => Math.abs(v.y - y) < 25, 0.6);
    const a = rr(2.2, 3.8) * (R() < 0.3 ? 0.55 : 1);
    p.addScaledVector(n, 0.8);
    chloros.push({ p, m: new THREE.Matrix4().compose(p, quatOn(n), V(a, a * rr(0.6, 0.9), a * 0.42)), thr: R(), k: -1 });
  }
  const chloroMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0, envMapIntensity: 0.5 });
  const chloroMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 7), chloroMat, CHLOROPLASTS);
  chloroMesh.frustumCulled = false;
  const walls = [];
  const wallGeo = tornFlake(9, 0);
  for (let i = 0; i < WALLS; i++) {
    const y = lineY(), { p, n } = onTop((v) => Math.abs(v.y - y) < 30, 0.5);
    const r = rr(8, 20);
    p.addScaledVector(n, 1.1);
    walls.push({ p, m: new THREE.Matrix4().compose(p, quatOn(n), V(r, r * rr(0.5, 0.9), 1)), thr: R(), k: -1 });
  }
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, metalness: 0, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false });
  const wallMesh = new THREE.InstancedMesh(wallGeo, wallMat, WALLS);
  wallMesh.frustumCulled = false;
  const debris = new THREE.Group();
  debris.add(chloroMesh, wallMesh);
  scene.add(debris);
  const C_CHL = new THREE.Color(COL.chloro), C_CHL_OUT = new THREE.Color(COL.chloroOut), C_WALL = new THREE.Color(COL.wall), C_WALL_OUT = new THREE.Color(COL.wallOut);

  /* ---------- pigment clouds: one instanced mesh per pigment, plus the residue that stays ---------- */
  const cloudGeo = new THREE.PlaneGeometry(2, 2);
  const makeClouds = (color, amount, drift) => {
    const n = Math.round(PER_AMOUNT * amount), list = [];
    const aA = new Float32Array(n), aS = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      aA[i] = rr(0.16, 0.34); aS[i] = R() * 6.28;
      list.push({ x0: rr(-XF, XF), y0: lineY(), z: rr(-26, 3), r: rr(CLOUD_R[0], CLOUD_R[1]), thr: R(),
        fk: drift ? 1 + 0.05 * clamp(gs(), -2.5, 2.5) : 0, lam: rr(CYCLE[0], CYCLE[1]), ph: R(), wob: R() * 6.28 });
    }
    const g = cloudGeo.clone();
    g.setAttribute('aA', new THREE.InstancedBufferAttribute(aA, 1));
    g.setAttribute('aS', new THREE.InstancedBufferAttribute(aS, 1));
    const mesh = new THREE.InstancedMesh(g, cloudMat(color), n);
    mesh.frustumCulled = false;
    mesh.renderOrder = 4;
    scene.add(mesh);
    return { mesh, list };
  };
  // drawn over the fibres without a depth test: the dye coats whatever surface is uppermost
  const clouds = PIGMENTS.map((p) => makeClouds(p.color, p.amount, true));
  const residue = makeClouds(RESIDUE.color, RESIDUE.amount, false);

  /* ---------- the solvent film in the pores, and the leaf pressed down under the coin ---------- */
  const liquidMat = new THREE.ShaderMaterial({
    uniforms: { ...U, uTime: { value: 0 }, uColor: { value: new THREE.Color(COL.liquid) } },
    vertexShader: LIQ_VS, fragmentShader: LIQ_FS, transparent: true, depthWrite: false,
  });
  const liquid = new THREE.Mesh(new THREE.PlaneGeometry(2 * XF + 1600, 2 * YF + 1600), liquidMat);
  liquid.position.z = LIQ_Z;
  liquid.renderOrder = 2;
  scene.add(liquid);
  const veilTex = leafTexture(R);
  veilTex.repeat.set(30, 30);
  const veilMat = new THREE.MeshBasicMaterial({ color: LEAF_GREEN, map: veilTex, transparent: true, opacity: 0, depthWrite: false });
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000), veilMat);
  veil.position.z = 25;
  veil.renderOrder = 8;
  scene.add(veil);

  /* ---------- update ---------- */
  let lastT = { front: 0, rf: PIGMENTS.map((p) => p.rf) }, lastPencil = -1, lastLine = -1, lastF = NaN;
  /* mean front height above the origin, µm. Front 0 means not hung: dry and unrun, unless the
     strip has been pulled and is drying, when the run is long over. */
  const frontUm = (t) => (t.front > 0 ? (t.front - ORIGIN) * CM : (t.dry > 0 ? 1e6 : -1e6));
  const solventPast = (x, y, F) => frontY(x, F) - y;
  const outAt = (rf) => (YF + 2.6 * LINE_SIG * (1 - rf)) / rf;   // solvent travel that carries a whole band out of the field
  const GONE = outAt(Math.min(...PIGMENTS.map((p) => p.rf)));
  const LEAVE = (YF * 0.55) / Math.min(...PIGMENTS.map((p) => p.rf));

  function poseStatic(pencil, line) {
    if (pencil !== lastPencil) {
      flakes.forEach((f, i) => flakeMesh.setMatrixAt(i, pencil >= f.thr ? f.m : HIDE));
      flakeMesh.instanceMatrix.needsUpdate = true;
      flakeMesh.boundingSphere = null;
      flakeMesh.visible = pencil > 0.001;
      lastPencil = pencil;
    }
    if (line !== lastLine) {
      chloros.forEach((c, i) => chloroMesh.setMatrixAt(i, line >= c.thr ? c.m : HIDE));
      walls.forEach((c, i) => wallMesh.setMatrixAt(i, line >= c.thr ? c.m : HIDE));
      chloroMesh.instanceMatrix.needsUpdate = wallMesh.instanceMatrix.needsUpdate = true;
      chloroMesh.boundingSphere = wallMesh.boundingSphere = null;
      debris.visible = line > 0.001;
      lastLine = line;
    }
  }

  /* debris goes pale as the solvent leaches its pigment out */
  function poseDebris(F) {
    const tint = (list, mesh, c0, c1) => {
      let dirty = false;
      list.forEach((c, i) => {
        const k = sm(solventPast(c.p.x, c.p.y, F) / 160);
        if (Math.abs(k - c.k) < 0.004) return;
        c.k = k; dirty = true;
        mesh.setColorAt(i, cT.copy(c0).lerp(c1, k * 0.85));
      });
      if (dirty) mesh.instanceColor.needsUpdate = true;
    };
    tint(chloros, chloroMesh, C_CHL, C_CHL_OUT);
    tint(walls, wallMesh, C_WALL, C_WALL_OUT);
  }

  let cloudKey = '';
  function poseClouds(t, F, line, time, flowing) {
    const wet = 1 - clamp(t.dry || 0);
    const k = `${F}|${line}|${wet > 0.5}|${t.rf}`;
    if (k === cloudKey && !flowing) return;
    cloudKey = k;
    clouds.forEach(({ mesh, list }, pi) => {
      const f = mobileFraction(t.rf ? t.rf[pi] : PIGMENTS[pi].rf);
      list.forEach((c, i) => {
        if (line < c.thr) { mesh.setMatrixAt(i, HIDE); return; }
        const s = solventPast(c.x0, c.y0, F), fi = Math.min(0.995, f * c.fk);
        let x = c.x0, y = c.y0, sy = 1;
        if (s > 0) {
          const d = stopGo(s, fi, c.lam, c.ph);
          y += d;
          x += 6 * Math.sin(d / 41 + c.wob);
          if (y > YF + 40) { mesh.setMatrixAt(i, HIDE); return; }
          if (wet > 0.5 && isMoving(s, fi, c.lam, c.ph)) {
            sy = 1.35;   // a carried cloud smears along the flow
            if (flowing) { x += 0.6 * Math.sin(time * 5 + c.wob * 9); y += 0.8 * Math.sin(time * 4.3 + c.wob * 7); }
          }
        }
        mesh.setMatrixAt(i, mtx.makeScale(c.r / Math.sqrt(sy), c.r * sy, 1).setPosition(x, y, c.z));
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.boundingSphere = null;
      mesh.visible = line > 0.001;
    });
    if (line !== residue.last) {
      residue.list.forEach((c, i) => residue.mesh.setMatrixAt(i, line < c.thr ? HIDE : mtx.makeScale(c.r, c.r, 1).setPosition(c.x0, c.y0, c.z)));
      residue.mesh.instanceMatrix.needsUpdate = true;
      residue.mesh.boundingSphere = null;
      residue.mesh.visible = line > 0.001;
      residue.last = line;
    }
  }

  function update(t, time) {
    lastT = t;
    const F = frontUm(t), wet = 1 - clamp(t.dry || 0);
    U.uF.value = clamp(F, -4000, 4000);
    U.uWet.value = wet;
    liquidMat.uniforms.uTime.value = time;
    liquid.visible = F > -YF - 300 && wet > 0.001;
    const press = clamp(t.press || 0);
    veilMat.opacity = 0.5 * sm(press * 1.4);
    veil.visible = press > 0.001;
    key.intensity = (1 - 0.45 * press) * LIGHT;
    const pencil = clamp(t.pencil || 0), line = clamp(t.line || 0);
    U.uPencil.value = pencil;
    poseStatic(pencil, line);
    const flowing = F !== lastF;
    if (flowing) poseDebris(F);
    lastF = F;
    poseClouds(t, F, line, time, flowing);
  }

  /* ---------- labels, hover info, views ---------- */
  const L = TX.labels;
  const nearestTo = (list, x, y, get = (c) => c.p) => list.reduce((b, c) => (Math.hypot(get(c).x - x, get(c).y - y) < Math.hypot(get(b).x - x, get(b).y - y) ? c : b));
  // the fibre label sits on whichever top fibre passes closest to (-300, 330)
  let fLab = fibres[0], fS = 0, fD = Infinity;
  fibres.slice(0, 12).forEach((f) => f.P.forEach((p, k) => {
    const d = Math.hypot(p.x + 300, p.y - 330);
    if (d < fD && f.E[k] > 0.9) { fD = d; fLab = f; fS = k / NS; }
  }));
  const fibreAnchor = V();
  onFibre(fLab, fS, Math.PI / 2, fibreAnchor, nT);
  // the most open pore near (260, 330): farthest from the edges of the upper fibres
  const poreAnchor = V();
  {
    let best = -Infinity;
    for (let x = 140; x <= 400; x += 6) {
      for (let y = 220; y <= 440; y += 6) {
        let d = Infinity;
        for (const f of fibres.slice(0, 120)) for (let k = 0; k <= NS; k += 2) d = Math.min(d, Math.hypot(f.P[k].x - x, f.P[k].y - y) - f.w / 2);
        if (d > best) { best = d; poreAnchor.set(x, y, -DEPTH * 0.6); }
      }
    }
  }
  const flakeLab = nearestTo(flakes.filter((f) => f.thr < 0.9), -200, 40);
  const chloroLab = nearestTo(chloros, -120, -90);
  const resLab = nearestTo(walls, -180, -30);
  const lineAnchor = V(120, 30, 0), frontAnchor = V(), bandsAnchor = V(0, YF * 0.5, 0);
  const STREAM_X = [-380, -160, 60, 280];
  const streamAnchors = PIGMENTS.map(() => V());
  const rfOf = (i) => (lastT.rf ? lastT.rf[i] : PIGMENTS[i].rf);
  const inWindow = (y) => y > -YF * 0.5 && y < YF * 0.55;
  const streamY = (i, F) => rfOf(i) * frontY(STREAM_X[i], F);
  const developing = (t) => t.front > 0 && (t.dry || 0) < 0.5;
  const streamsUp = (t) => { const F = frontUm(t); return developing(t) && F > 60 && F < LEAVE; };
  const labels = [
    { key: 'fibre', text: L.fibre.text, sub: fmt(L.fibre.sub, { w: Math.round(fLab.w) }), anchor: () => fibreAnchor, show: (t) => !streamsUp(t) },
    { key: 'pore', text: L.pore.text, sub: L.pore.sub, anchor: () => poreAnchor, show: (t) => frontUm(t) < -YF && (t.line || 0) < 0.05 },
    { key: 'graphite', text: L.graphite.text, sub: fmt(L.graphite.sub, { d: Math.round(flakeMax) }), anchor: () => flakeLab.p,
      show: (t) => (t.pencil || 0) > 0.6 && (t.line || 0) < 0.15 },
    { key: 'line', text: L.line.text, sub: fmt(L.line.sub, { n: PIGMENTS.length }), anchor: () => lineAnchor,
      show: (t) => (t.line || 0) > 0.15 && frontUm(t) < -40 },
    { key: 'debris', text: L.debris.text, sub: L.debris.sub, anchor: () => chloroLab.p, show: (t) => (t.line || 0) > 0.3 && t.step === 'load' },
    { key: 'front', text: L.front.text, sub: () => fmt(L.front.sub, { cm: (lastT.front || 0).toFixed(2) }),
      anchor: () => frontAnchor.set(300, frontY(300, frontUm(lastT)), 0),
      show: (t) => developing(t) && inWindow(frontY(300, frontUm(t))) },
    ...PIGMENTS.map((p, i) => ({
      key: p.key, text: TX.names[p.key], sub: () => fmt(L.stream.sub, { p: Math.round(mobileFraction(rfOf(i)) * 100) }),
      anchor: () => streamAnchors[i].set(STREAM_X[i], streamY(i, frontUm(lastT)), 0),
      show: (t) => developing(t) && frontUm(t) > 60 && inWindow(streamY(i, frontUm(t))) && streamY(i, frontUm(t)) > 50,
    })),
    { key: 'residue', text: L.residue.text, sub: L.residue.sub, anchor: () => resLab.p,
      show: (t) => (t.line || 0) > 0.15 && frontUm(t) > 250 },
    { key: 'bands', text: L.bands.text, anchor: () => bandsAnchor,
      sub: () => {
        const b = bandsAt(Math.max(lastT.front || 0, ORIGIN), lastT.rf || PIGMENTS.map((p) => p.rf));
        const up = b.map((x) => x.y - ORIGIN);
        return fmt(L.bands.sub, { lo: Math.min(...up).toFixed(1), hi: Math.max(...up).toFixed(1) });
      },
      show: (t) => (t.line || 0) > 0.15 && frontUm(t) > GONE && (t.front > 0) },
  ];
  const oxy = (n) => fmt(TX.info.oxygens[Math.min(n, 2)], { n });
  const interactives = [
    { root: fibreMesh, priority: 0, info: () => TX.info.fibre },
    { root: flakeMesh, priority: 2, info: () => TX.info.graphite },
    { root: debris, priority: 2, info: () => TX.info.debris },
    { root: liquid, priority: -1, info: () => TX.info.solvent },
    ...clouds.map(({ mesh }, i) => ({
      root: mesh, priority: 1,
      info: (t) => {
        if (frontUm(t) < -LINE_SIG * 2) return TX.info.mixed;
        const p = Math.round(mobileFraction(t.rf ? t.rf[i] : PIGMENTS[i].rf) * 100);
        return { title: TX.names[PIGMENTS[i].key], text: fmt(TX.info.pigment.text, { p, o: oxy(PIGMENTS[i].O) }) };
      },
    })),
    { root: residue.mesh, priority: 1, info: () => TX.info.debris },
  ];

  const view = (d, ty, tx = 0) => ({ pos: V(tx + d * 0.06, ty - d * 0.16, d), target: V(tx, ty, 0) });
  const views = [
    view(1250, 0),     // line
    view(1350, 0),     // load
    view(1500, 0),     // solvent
    view(1600, -80),   // hang
    view(1650, 90),    // develop
    view(1600, 40),    // mark
    view(1600, 60),    // measure
    view(1600, 60),    // ask
    view(1600, 60),    // complete
  ];

  /* Watch's caption: one line per step; develop's beats follow the front */
  const C = {};
  const cueOf = (k, mark = null) => (C[k] = C[k] || { text: TX.cues[k], mark });
  const DEV_CUES = [[-Infinity, cueOf('climb')], [-YF * 0.5, cueOf('front', 'front')], [0, cueOf('pickup', 'carotene')],
    [260, cueOf('part', 'chlB')], [GONE, cueOf('gone', 'bands')]];
  function cue(t) {
    switch (t.step) {
      case 'line': return (t.pencil || 0) < 0.02 ? cueOf('paper', 'fibre') : cueOf('pencil', 'graphite');
      case 'load':
        if ((t.press || 0) > 0.1) return cueOf('press', 'debris');
        return (t.line || 0) < 0.02 ? cueOf('leaf') : cueOf('loaded', 'line');
      case 'solvent': return cueOf('solvent');
      case 'hang': return frontUm(t) > -YF * 0.5 ? cueOf('front', 'front') : cueOf('hang');
      case 'develop': return cueAt(DEV_CUES, frontUm(t));
      case 'mark': return (t.dry || 0) < 0.6 ? cueOf('mark') : cueOf('dried', 'residue');
      case 'measure': return cueOf('measure', 'bands');
      case 'ask': return cueOf('ask');
      default: return cueOf('done', 'residue');
    }
  }

  return {
    scene, update, labels, interactives, views, cue,
    fov: 38, near: 5, far: 8000, minDist: 150, maxDist: 2600,
  };
}
