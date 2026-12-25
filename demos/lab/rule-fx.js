/* What a rule shows beyond its container's contents: the effect presets (rules.js SHOWS) that need
 * drawing, posed from the rule's progress at t and wall time, so a scrub, Watch and a bake agree.
 * Colour, layers and dissolving follow from contents and foam from container state, so only
 * bubbles, gas, glow, warming and precipitate are drawn here. spec.js adds the result to the effects
 * it draws each frame.
 *
 *   const fx = ruleEffects(mat, root, occurrences, { made });   // [{ secs, v: { fx(t, time) } }]
 *
 * occurrences: the reactor's ({ rule, box, k(t) }); made(o): what one makes at full progress.
 * Instanced pools, capped in props/effects.js, one set per occurrence that shows something. */
import * as THREE from 'three';
import { makeBubbles, makeSteam } from './props/effects.js';
import { substance, linear } from './substances.js';
import { seeded } from './core/random.js';

const DRAWN = ['bubbles', 'gas', 'glow', 'warming', 'precipitate'];
const GRAINS = 40;
const v = new THREE.Vector3();

/** 0 before the rule starts and once it is done; 1 while it runs, easing in and out at its ends. */
const running = (k) => (k > 0 && k < 1 ? Math.min(1, k / 0.05, (1 - k) / 0.08) : 0);

export function ruleEffects(mat, root, occurrences, { made = () => ({}) } = {}) {
  const out = [];
  for (const o of occurrences) {
    const shows = (o.rule.fx || []).filter((x) => DRAWN.includes(x));
    const box = o.box, L = box && box.liquid;
    if (!shows.length || !L || !L.surfaceY) continue;
    const r = Math.max(0.3, (box.radius || 1) * 0.75);
    const solid = Object.keys(made(o)).find((s) => substance(s).phase === 'solid');
    const tint = solid ? new THREE.Color().setRGB(...linear(substance(solid).color)) : new THREE.Color(0xffffff);
    const bub = shows.some((x) => x === 'bubbles' || x === 'gas') ? makeBubbles(mat, root, { count: 24, radius: r }) : null;
    const wisp = shows.some((x) => x === 'gas' || x === 'warming') ? makeSteam(mat, root, { count: 12, radius: r * 0.6, rise: shows.includes('gas') ? 4 : 2.5 }) : null;
    let glow = null;
    if (shows.includes('glow')) {
      glow = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      glow.userData.noHL = true; glow.raycast = () => {}; glow.renderOrder = 7;
      root.add(glow);
    }
    let grains = null, seats = null;
    if (shows.includes('precipitate')) {
      grains = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.06, 0), mat.make.standard({ color: tint, roughness: 0.8 }), GRAINS);
      grains.frustumCulled = false; grains.userData.noHL = true; grains.raycast = () => {};
      root.add(grains);
      const R = seeded(9);
      seats = Array.from({ length: GRAINS }, () => ({ a: R() * Math.PI * 2, r: Math.sqrt(R()) * r, h: R(), s: 0.6 + 0.8 * R() }));
    }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), sc = new THREE.Vector3();
    out.push({
      secs: (t) => t,
      v: {
        fx(t, time = 0) {
          const k = o.k(t), on = running(k), c = box.group.getWorldPosition(v);
          const top = L.surfaceY(), floor = L.yAt(L.base);
          const wet = L.volume == null || L.volume > 0;
          if (bub) bub.set(wet ? on : 0, time, c.x, c.z, floor + 0.2, top - 0.1);
          if (wisp) wisp.set(on * (shows.includes('gas') ? 1 - (box.state?.closed || 0) : 0.5), time, c.x, top + 0.2, c.z);
          if (glow) {
            glow.visible = wet && k > 0;
            const own = L.mesh?.material?.color;
            if (own) glow.material.color.copy(own);
            glow.material.opacity = 0.35 * Math.min(1, k / 0.05) * (1 - 0.8 * k);
            glow.position.set(c.x, (top + floor) / 2, c.z);
            glow.scale.set(r * 1.4, Math.max(0.2, (top - floor) / 2 + 0.3), r * 1.4);
          }
          if (grains) {
            const n = Math.round(GRAINS * Math.min(1, k));
            seats.forEach((g, i) => {
              const fall = Math.min(1, Math.max(0, k * 1.5 - g.h * 0.5));   // each grain drifts down from where it formed
              m4.compose(p.set(c.x + Math.cos(g.a) * g.r, floor + 0.06 + (top - floor) * g.h * (1 - fall), c.z + Math.sin(g.a) * g.r), q, sc.setScalar(i < n ? g.s : 0));
              grains.setMatrixAt(i, m4);
            });
            grains.instanceMatrix.needsUpdate = true;
          }
        },
      },
    });
  }
  return out;
}
