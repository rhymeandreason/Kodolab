/* Open flames: a Bunsen burner and a spirit (alcohol) lamp, sharing one flame.
 *
 *   const b = makeBunsenBurner(mat);
 *   b.setGas(1); b.setAir(0);   // tall, ragged, yellow luminous flame (soot glows in it)
 *   b.setAir(1);                // short roaring blue flame with a sharp inner cone
 *
 * The flame is unlit and animates itself (onBeforeRender), so a lab only sets gas and air. */
import * as THREE from 'three';
import { LIGHT, DECAY } from '../core/three-compat.js';
import { V3, lerp, clamp, smooth } from '../core/math.js';
import { mesh, lathe } from '../core/geometry.js';
import { makeCanvas, canvasTex } from '../core/canvas.js';
import { makeLiquid } from '../core/liquid.js';
import { toLinear } from '../materials.js';

const Y0 = 0.015;

// a unit flame, y 0..1: a little narrower than its widest at the base, pointed at the top
const FLAME_GEO = (() => {
  const pts = [];
  for (let i = 0; i <= 24; i++) {
    const y = i / 24;
    pts.push([Math.max(0.001, Math.pow(1 - y, 0.7) * (0.6 + 0.4 * Math.sin(Math.min(1, y / 0.3) * Math.PI / 2))), y]);
  }
  const g = lathe(pts, 32);
  g.userData.shared = true;
  return g;
})();
const CONE_GEO = (() => {
  const pts = [];
  for (let i = 0; i <= 12; i++) { const y = i / 12; pts.push([Math.max(0.001, Math.pow(1 - y, 0.85)), y]); }
  const g = lathe(pts, 28);
  g.userData.shared = true;
  return g;
})();

/** Flame shader. uAir sets the colour from the bottom up: yellow (glowing soot) above a line that rises
 *  with air until the flame is all blue. uRim draws a shell bright at its edges (an inner cone).
 *  Premultiplied blending: mostly additive, but the luminous part hides a little of what is behind it,
 *  so a yellow flame still reads on a pale bench. */
function flameMaterial(seed) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uAir: { value: 1 }, uK: { value: 0 }, uRim: { value: 0 }, uOcc: { value: 0.45 }, uSway: { value: 0.03 }, uSeed: { value: seed },
      uBlue: { value: new THREE.Color(0.1, 0.22, 0.95) } },
    vertexShader: `
      uniform float uTime, uSway, uSeed;
      varying vec3 vN; varying vec3 vV; varying float vY; varying float vA;
      void main() {
        vec3 p = position; float y = p.y, w = y * y;
        p.x += (sin(uTime * 7.3 + y * 5.0 + uSeed) + 0.5 * sin(uTime * 13.1 + y * 9.0)) * uSway * w;
        p.z += (cos(uTime * 6.1 + y * 4.0 + uSeed * 1.7) + 0.5 * sin(uTime * 11.7 + y * 8.0)) * uSway * w;
        p.y *= 1.0 + uSway * 1.5 * sin(uTime * 17.0 + uSeed);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vN = normalize(normalMatrix * normal); vV = -mv.xyz; vY = y; vA = atan(position.z, position.x);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform float uTime, uAir, uK, uRim, uOcc; uniform vec3 uBlue;
      varying vec3 vN; varying vec3 vV; varying float vY; varying float vA;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        float face = abs(dot(normalize(vN), normalize(vV)));
        float body = pow(face, 1.4);
        float shape = mix(body, pow(1.0 - face, 1.5) * 0.9 + body * 0.35, uRim);
        float n = noise(vec2(vA * 2.0 + 10.0, vY * 5.0 - uTime * 5.0));
        float lumY = mix(0.03, 1.2, uAir);
        float lum = smoothstep(lumY, lumY + mix(0.1, 0.25, uAir), vY) * (1.0 - uRim);
        float tip = 1.0 - smoothstep(mix(0.8, 0.5 + 0.3 * n, lum), 1.0, vY);
        float flick = mix(1.0, 0.55 + 0.8 * n, lum * smoothstep(0.25, 0.9, vY));
        vec3 yellow = mix(vec3(1.0, 0.38, 0.03), vec3(1.0, 0.78, 0.28), body);
        vec3 col = mix(uBlue, yellow, lum);
        float a = clamp(uK * shape * smoothstep(0.0, 0.05, vY) * tip * flick * mix(0.5, 1.2, lum), 0.0, 1.0);
        gl_FragColor = vec4(col * a, a * mix(uOcc, 0.9, lum));
      }`,
    transparent: true, depthWrite: false, side: THREE.FrontSide, toneMapped: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
}

/** A flame standing on its group's origin: an outer flame, an optional inner cone, and a warm light
 *  that only the luminous part gives off. set({ h, r, air, k, cone }) shapes it; cone is the inner cone's height. */
function makeFlame({ light = 1, seed = 0 } = {}) {
  const g = new THREE.Group();
  const fx = (geo, m, order) => {
    const o = mesh(geo, m, { cast: false, receive: false });
    o.renderOrder = order; o.userData.noSketch = o.userData.noHL = true; o.raycast = () => {};
    g.add(o);
    return o;
  };
  const outer = fx(FLAME_GEO, flameMaterial(seed), 9);
  const inner = fx(CONE_GEO, flameMaterial(seed + 3), 10);
  inner.material.uniforms.uRim.value = 1;
  inner.material.uniforms.uBlue.value.setRGB(0.12, 0.5, 1.0);
  inner.material.uniforms.uOcc.value = 0.75;
  inner.material.uniforms.uSway.value = 0.01;
  const lamp = new THREE.PointLight(0xffb45a, 0, 0, DECAY);
  lamp.position.y = 3;
  g.add(lamp);
  let glow = 0;
  outer.onBeforeRender = () => {
    const t = performance.now() / 1000;
    outer.material.uniforms.uTime.value = inner.material.uniforms.uTime.value = t;
    lamp.intensity = glow * (0.9 + 0.1 * Math.sin(t * 23 + seed));
  };
  return {
    group: g,
    set({ h, r, air, k, cone = 0 }) {
      outer.visible = k > 0.001 && h > 0.01;
      outer.scale.set(r, Math.max(0.01, h), r);
      const u = outer.material.uniforms;
      u.uAir.value = air; u.uK.value = k;
      u.uSway.value = lerp(0.11, 0.025, air);
      inner.visible = outer.visible && cone > 0.05;
      inner.scale.set(Math.min(r * 0.62, 0.55), Math.max(0.01, cone), Math.min(r * 0.62, 0.55));
      inner.material.uniforms.uK.value = 1.8 * k * clamp((air - 0.25) / 0.45);
      glow = light * LIGHT * k * (1 - smooth(clamp(air / 0.8)));
      lamp.position.y = h * 0.45;
      if (!outer.visible) lamp.intensity = glow = 0;
    },
  };
}

/** Holes cut round a tube: an alpha map with `n` rounded slots, each `frac` of the circumference wide. */
function slotTexture(n, frac) {
  const c = makeCanvas(256, 64), x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 64);
  x.fillStyle = '#000';
  for (let i = 0; i < n; i++) {
    const cx = ((i + 0.25) / n) * 256, w = frac * 256;
    x.beginPath(); x.roundRect(cx - w / 2, 14, w, 36, 12); x.fill();
  }
  return canvasTex(c);
}

/** Bunsen burner, 15 cm, base 9.2 cm across. Gas comes in the hose barb (-x) and the needle valve knob
 *  (+x) meters it; the sleeve on the collar turns to open the air holes. hose: false leaves off the
 *  rubber hose stub. anchors.top is the barrel's mouth, anchors.flameTip the flame's tip (moves with
 *  the setters), anchors.barb the hose end. setGas(0..1) sets the flow (0 is out), setAir(0..1) the air holes. */
export function makeBunsenBurner(mat, { color = toLinear('#2f3a46'), hose = true, gas = 0.8, air = 1 } = {}) {
  const g = new THREE.Group();
  const paint = mat.make.solid(color, 0.4, { metalness: 0.3 });
  const brass = mat.make.standard({ color: toLinear('#c9a45c'), roughness: 0.32, metalness: 0.9 });
  const base = mesh(lathe([[0.001, Y0], [4.5, Y0], [4.62, 0.22], [4.55, 0.55], [3.7, 0.9], [2.3, 1.45], [1.55, 2.05], [1.4, 2.4], [0.001, 2.4]], 56), paint);
  const hub = mesh(new THREE.CylinderGeometry(0.95, 1.05, 1.5, 24), brass);
  hub.position.y = 2.95;
  // hose barb: three ridges, narrowing to the end
  const barbPts = [[0.001, 0], [0.42, 0]];
  for (let i = 0; i < 3; i++) barbPts.push([0.36, 0.9 + i * 0.75], [0.5, 1.4 + i * 0.75]);
  barbPts.push([0.3, 3.4], [0.001, 3.4]);
  const barb = mesh(lathe(barbPts, 20), brass);
  barb.rotation.z = Math.PI / 2; barb.position.set(-0.8, 2.8, 0);
  // needle valve: body, then a knurled knob with a white index line
  const vbody = mesh(new THREE.CylinderGeometry(0.4, 0.45, 1.3, 16), brass);
  vbody.rotation.z = Math.PI / 2; vbody.position.set(1.4, 2.8, 0);
  const knob = new THREE.Group();
  knob.position.set(2.45, 2.8, 0);
  const knurl = mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.8, 28), mat.make.solid(toLinear('#262b31'), 0.6, { flatShading: true }));
  knurl.rotation.z = Math.PI / 2;
  const index = mesh(new THREE.BoxGeometry(0.82, 0.08, 0.14), mat.white, { cast: false });
  index.position.y = 0.84;
  knob.add(knurl, index);

  // air collar: a slotted tube over a dark gas jet, and a slotted sleeve that turns over it
  const slots = 2, frac = 0.22;
  const body = mesh(new THREE.CylinderGeometry(0.72, 0.72, 1.6, 36, 1, true),
    mat.make.standard({ color: toLinear('#d9dde2'), roughness: 0.25, metalness: 1, alphaMap: slotTexture(slots, frac), alphaTest: 0.5, side: THREE.DoubleSide }));
  body.position.y = 4.4; body.rotation.y = Math.PI / 2;   // holes front and back
  const jet = mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.6, 16), mat.make.solid(toLinear('#14171b'), 0.9));
  jet.position.y = 4.4;
  const sleeve = mesh(new THREE.CylinderGeometry(0.8, 0.8, 1.2, 36, 1, true),
    mat.make.standard({ color: toLinear('#e3e7ec'), roughness: 0.2, metalness: 1, alphaMap: slotTexture(slots, frac), alphaTest: 0.5, side: THREE.DoubleSide }));
  sleeve.position.y = 4.4;
  const lip = (y) => { const r = mesh(new THREE.TorusGeometry(0.8, 0.07, 6, 36), mat.chrome); r.rotation.x = Math.PI / 2; r.position.y = y; return r; };
  // barrel: a chrome tube with wall thickness, dark down its throat
  const TOP = 15;
  const barrel = mesh(lathe([[0.5, 5.15], [0.62, 5.15], [0.62, TOP - 0.05], [0.58, TOP], [0.5, TOP - 0.03], [0.5, 5.15]], 36), mat.chrome);
  const neck = mesh(new THREE.CylinderGeometry(0.66, 0.74, 0.25, 36), mat.chrome);
  neck.position.y = 5.25;
  const throat = mesh(new THREE.CircleGeometry(0.5, 20), mat.make.solid(toLinear('#101215'), 1), { cast: false });
  throat.rotation.x = -Math.PI / 2; throat.position.y = TOP - 1.2;
  g.add(base, hub, barb, vbody, knob, body, jet, sleeve, lip(3.78), lip(5.02), barrel, neck, throat);

  if (hose) {
    const curve = new THREE.CatmullRomCurve3([V3(-2.6, 2.8, 0), V3(-4.6, 2.75, 0), V3(-6.8, 2.2, 0.4), V3(-8.4, 0.75, 1.4), V3(-11, 0.6, 2.6), V3(-15, 0.6, 3.4)], false, 'centripetal');
    const tube = mesh(new THREE.TubeGeometry(curve, 48, 0.58, 14), mat.make.solid(toLinear('#c4632f'), 0.55));
    const end = mesh(new THREE.RingGeometry(0.3, 0.58, 20), mat.make.solid(toLinear('#8a3d1c'), 0.7));
    end.position.copy(curve.getPoint(1)); end.lookAt(end.position.clone().add(curve.getTangent(1)));
    g.add(tube, end);
  }

  const flame = makeFlame({ light: 2.2, seed: 1.3 });
  flame.group.position.y = TOP;
  g.add(flame.group);
  const anchors = { top: V3(0, TOP, 0), flameTip: V3(0, TOP, 0), barb: V3(-4.2, 2.8, 0) };
  const api = {
    group: g, flame: flame.group, gas: 0, air: 0, anchors,
    /** Gas flow, 0 (off) … 1 (valve wide open). */
    setGas(k) { api.gas = clamp(k); knob.rotation.x = -api.gas * Math.PI * 1.5; api._shape(); },
    /** Air holes, 0 (closed) … 1 (fully open). */
    setAir(k) { api.air = clamp(k); sleeve.rotation.y = Math.PI / 2 + (1 - api.air) * frac * Math.PI * 2 * 1.15; api._shape(); },
    _shape() {
      const { gas: q, air: a } = api;
      const h = q * lerp(13, 8, a);
      flame.set({ h, r: Math.pow(q, 0.4) * lerp(1.75, 1.15, a), air: a, k: q > 0.02 ? 1 : 0, cone: q * lerp(1.2, 3, a) });
      anchors.flameTip.y = TOP + h;
    },
  };
  api.setGas(gas); api.setAir(air);
  return api;
}

/** Spirit lamp, about 200 mL: a squat glass bottle, a metal wick holder, a cotton wick down to the
 *  bottom, and a glass cap. setLit(0..1) grows its small flame; setOpen(k) takes the cap off (open
 *  1, the default) or puts it on (0), and open reads it back; a lab can carry `cap` itself.
 *  liquid is the alcohol (core/liquid.js); capacity in mL, radius and height of the neck's mouth.
 *  anchors.top is the wick tip, flameTip the flame's tip, floor the inside bottom. */
export function makeAlcoholLamp(mat, { level = 0.55, liquidColor = toLinear('#d6e6fb'), lit = 1, open = 1, cap } = {}) {
  if (cap !== undefined) open = cap ? 0 : 1;   // alias, removed after migration
  const g = new THREE.Group();
  const outer = [[0.001, Y0], [3.7, Y0], [4.05, 0.25], [4.25, 1.0], [4.25, 3.6], [3.9, 5.0], [2.8, 6.2], [1.6, 6.85], [1.48, 7.15], [1.48, 7.7]];
  const glass = mesh(lathe(outer, 56), mat.wideGlass, { cast: false });
  glass.renderOrder = 3;
  const inner = [[3.85, 0.4], [4.02, 1.0], [4.02, 3.6], [3.68, 4.9], [2.62, 6.02], [1.42, 6.68], [1.28, 7.0], [1.28, 7.6]];
  const liquid = makeLiquid(mat, g, { wall: inner, color: liquidColor, opacity: 0.3, lip: V3(1.3, 7.6, 0) });
  liquid.setFraction(level);
  const foot = mesh(new THREE.TorusGeometry(3.9, 0.12, 8, 64), mat.glassEdge, { cast: false });
  foot.rotation.x = Math.PI / 2; foot.position.y = 0.22; foot.renderOrder = 4;
  // wick holder: a screw collar on the neck, a flange, the wick tube
  const tin = mat.make.standard({ color: toLinear('#c7ccd2'), roughness: 0.35, metalness: 0.85 });
  const collar = mesh(lathe([[1.5, 7.2], [1.72, 7.25], [1.72, 8.25], [1.6, 8.35], [0.45, 8.4], [0.42, 9.5], [0.36, 9.5], [0.36, 8.5], [1.4, 8.4], [1.5, 7.2]], 36), tin);
  const ridge = mesh(new THREE.TorusGeometry(1.74, 0.05, 4, 36), tin);
  ridge.rotation.x = Math.PI / 2; ridge.position.y = 7.75;
  const cotton = mat.make.solid(toLinear('#efe8d8'), 0.95);
  const wickTop = 10.0;
  const wick = mesh(new THREE.CylinderGeometry(0.28, 0.33, wickTop - 9.3, 12), cotton);
  wick.position.y = (wickTop + 9.3) / 2;
  const char = mesh(new THREE.SphereGeometry(0.29, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat.make.solid(toLinear('#2c2620'), 0.9));
  char.scale.y = 0.45; char.position.y = wickTop;
  const tail = new THREE.CatmullRomCurve3([V3(0, 8.4, 0), V3(0.1, 6.5, 0.1), V3(0.6, 3, 0.4), V3(1.5, 0.9, 0.8), V3(2.6, 0.55, 1.1), V3(3.1, 0.55, 0.6)]);
  const wickIn = mesh(new THREE.TubeGeometry(tail, 30, 0.28, 8), cotton, { cast: false });
  g.add(glass, foot, collar, ridge, wick, char, wickIn);

  const capG = new THREE.Group();
  const capM = mesh(lathe([[1.86, 7.95], [1.86, 9.3], [1.7, 10.3], [1.2, 10.85], [0.001, 11.0]], 40), mat.glass, { cast: false });
  capM.renderOrder = 3;
  const capRim = mesh(new THREE.TorusGeometry(1.86, 0.08, 6, 40), mat.glassEdge, { cast: false });
  capRim.rotation.x = Math.PI / 2; capRim.position.y = 7.97; capRim.renderOrder = 4;
  capG.add(capM, capRim);
  g.add(capG);

  const flame = makeFlame({ light: 0.6, seed: 4.1 });
  flame.group.position.y = wickTop - 0.05;
  g.add(flame.group);
  const anchors = { top: V3(0, wickTop, 0), flameTip: V3(0, wickTop, 0), floor: V3(0, 0.4, 0) };
  const api = {
    group: g, liquid, cap: capG, lit: 0, open: 1, anchors,
    capacity: liquid.volumeAt(liquid.max), radius: 1.28, height: 7.7,
    /** Flame size, 0 (out) … 1 (a full 4 cm flame). */
    setLit(k) {
      api.lit = clamp(k);
      const h = 4 * Math.pow(api.lit, 0.7);
      flame.set({ h, r: 0.62 * Math.pow(api.lit, 0.4), air: 0.42, k: api.lit > 0.02 ? 1 : 0 });
      anchors.flameTip.y = wickTop + h;
    },
    /** 0 cap on … 1 cap off; the cap shows below 0.5. */
    setOpen(k) { api.open = clamp(+k); capG.visible = api.open < 0.5; return api; },
    setCap(on) { return api.setOpen(on ? 0 : 1); },   // alias, removed after migration
  };
  api.setLit(lit); api.setOpen(open);
  return api;
}
