/* A scene as a zoom level. zoom.js takes worlds; this makes one from a scene, the unit a card,
 * a lesson or a lab can all host (CardStage.mountScene is the card's half).
 *
 *   import * as Granule from './molecule.js';
 *   { key: 'mol', world: () => levelFromScene(Granule, {
 *       env: stage.env, text: T.levels.mol, stepIds: STEP_IDS,
 *       params: (t) => ({ mother: t.mother, pigment: t.pigment }),   // lab state → the scene's params, every frame
 *       view: (stepId) => 'work',                                    // which of the scene's views each step uses
 *   }), name, meta, bg }
 *
 * THE SCENE CONTRACT. A scene module exports create, and may export SCALE, DEFAULTS, camera,
 * lighting and views:
 *
 *   const s = X.create(THREE, root, camera, { params, text, env })
 *     s.set(params, { snap })   any param; what is drawn is a function of params and the scene's
 *                               own clock, so a host that sets the same params poses the same frame
 *     s.step(dt)                advances that clock (idle motion, a pump's stroke); nothing a
 *                               lesson claims may depend on how long it has run
 *     s.state()                 every number a page could print
 *     s.on('frame', fn)         returns an unsubscribe
 *     s.anchors                 name → () => world point, or null while that part is not on stage
 *     s.library                 name → { text, sub, title, card }: the tag, and the card a click
 *                               opens. Any field may be a function, read when shown
 *     s.pick                    [{ root, name, priority }]: what a click lands on; name may be a function
 *     s.views, s.view           name → { pos, target } or { theta, phi, r, target }, and the default
 *     s.cue?()                  what is happening now, { text, note, mark } | null; mark is an anchor
 *     s.backdrop?(bg)           the level's colour now, from its base colour
 *     s.ready?                  a Promise, for a scene that fetches data
 *     s.destroy?()
 *
 * It adds only to root, and adds no lights: the host lights it (here from the module's `lighting`,
 * in a card from Stage's camera-borne lamps), so one scene never carries two rigs. Words come in as
 * `text`, never from a lab global, so a scene runs on a page with no lab around it. An ES-module
 * scene may import 'three' instead of using the THREE it is handed: both hosts run one copy. */
import * as THREE from 'three';
import { LIGHT } from './core/three-compat.js';

const V = (a) => (a && a.isVector3 ? a.clone() : new THREE.Vector3(...a));
const val = (x) => (typeof x === 'function' ? x() : x);

export function levelFromScene(X, { env = null, text = null, params = () => ({}), view = () => null, stepIds = [], lights = X.lighting } = {}) {
  const scene = new THREE.Scene();
  scene.environment = env;
  const L = lights || { hemi: [0xffffff, 0xe4e4e4, 0.7], key: [0xffffff, 0.9, [-30, 60, 50]] };
  if (L.hemi) scene.add(new THREE.HemisphereLight(L.hemi[0], L.hemi[1], L.hemi[2] * LIGHT));
  for (const k of ['key', 'back']) {
    if (!L[k]) continue;
    const d = new THREE.DirectionalLight(L[k][0], L[k][1] * LIGHT);
    d.position.set(...L[k][2]);
    scene.add(d);
  }
  const root = new THREE.Group();
  scene.add(root);
  const s = X.create(THREE, root, null, { params: { ...(X.DEFAULTS || {}) }, text, env });

  const named = s.views || X.views || {};
  const poseOf = (name) => { const v = named[name] || named[s.view] || Object.values(named)[0]; return { pos: V(v.pos), target: V(v.target) }; };
  const views = [...stepIds.map((id) => poseOf(view(id))), poseOf(s.view)];

  const lib = s.library || {};
  const hidden = new THREE.Vector3(0, -1e6, 0);
  const labels = Object.keys(s.anchors || {}).filter((k) => lib[k] && lib[k].text).map((k) => ({
    key: k,
    get text() { return val(lib[k].text); },
    sub: typeof lib[k].sub === 'function' ? lib[k].sub : val(lib[k].sub),
    anchor: () => s.anchors[k]() || hidden,
    show: () => s.anchors[k]() != null,
  }));
  const interactives = (s.pick || []).map((p) => ({
    root: p.root, priority: p.priority || 0,
    info: () => { const e = lib[val(p.name)] || {}; return { title: val(e.title) || val(e.text), text: val(e.card) }; },
  }));

  let last = null;
  const cam = X.camera || {};
  return {
    scene, labels, interactives, views,
    update(t, time) {
      s.set(params(t || {}), { snap: true });
      s.step(last == null ? 0 : Math.max(0, time - last));
      last = time;
    },
    cue: s.cue ? () => s.cue() : undefined,
    insetBg: s.backdrop,
    loaded: s.ready,
    fov: cam.fov, near: cam.near, far: cam.far, minDist: cam.minDist, maxDist: cam.maxDist,
    sceneHandle: s,
  };
}
