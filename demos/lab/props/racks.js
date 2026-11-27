/* Racks and holders. The tube rack is from the Strawberry lab: origin at the centre
 * of its base; holes[] are the local positions tubes stand at. The block rack and the tool
 * holder are from Ecoli. */
import * as THREE from 'three';
import { V3, clamp, smooth } from '../core/math.js';
import { mesh, rbox, roundedRectShape } from '../core/geometry.js';
import { makeCanvas, canvasTex } from '../core/canvas.js';
import { seeded } from '../core/random.js';
import { toLinear } from '../materials.js';
import { texCache } from './shapes.js';

/** Tube rack. Two-tier with posts (Strawberry), or block: true for a low solid block with
 *  holes (Ecoli's, for microcentrifuge tubes); depth = how far a tube sinks into the block. */
export function makeTubeRack(mat, { holes = 3, spacing = 3.6, holeR = 1.45, color = toLinear('#f2b134'), block = false, depth = 1.6 } = {}) {
  if (block) return blockRack(mat, { holes, spacing, holeR, color, depth });
  const g = new THREE.Group();
  const w = spacing * (holes - 1) + 4.8, d = 5.5;
  const rackMat = mat.make.solid(color, 0.45);
  const xs = Array.from({ length: holes }, (_, i) => (i - (holes - 1) / 2) * spacing);
  const topShape = roundedRectShape(w, d, 1);
  xs.forEach((x) => { const hp = new THREE.Path(); hp.absarc(x, 0, holeR, 0, Math.PI * 2, true); topShape.holes.push(hp); });
  const ex = { depth: 0.5, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.08, bevelSegments: 2, curveSegments: 24 };
  const topGeo = new THREE.ExtrudeGeometry(topShape, ex); topGeo.rotateX(-Math.PI / 2);
  const baseGeo = new THREE.ExtrudeGeometry(roundedRectShape(w, d, 1), ex); baseGeo.rotateX(-Math.PI / 2);
  const top = mesh(topGeo, rackMat); top.position.y = 4.6;
  const base = mesh(baseGeo, rackMat); base.position.y = 0.08;
  g.add(top, base);
  [-w / 2 + 0.65, w / 2 - 0.65].forEach((x) => {
    const post = mesh(new THREE.CylinderGeometry(0.32, 0.32, 4.1, 16), rackMat);
    post.position.set(x, 2.6, 0);
    g.add(post);
  });
  return { group: g, holes: xs.map((x) => V3(x, 0.66, 0)), anchors: Object.fromEntries(xs.map((x, i) => [`hole${i}`, V3(x, 5.2, 0)])) };
}

/** Small cup a pipette or loop stands in (from Ecoli). Origin at the centre of the base. */
function blockRack(mat, { holes, spacing, holeR, color, depth }) {
  const g = new THREE.Group();
  const w = spacing * (holes - 1) + holeR * 2 + 2.6, d = holeR * 2 + 1.6, h = 2.25;
  const xs = Array.from({ length: holes }, (_, i) => (i - (holes - 1) / 2) * spacing);
  const geo = new THREE.ExtrudeGeometry(roundedRectShape(w, d, 0.5), { depth: h - 0.16, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 });
  geo.rotateX(-Math.PI / 2); geo.translate(0, 0.08, 0);
  g.add(mesh(geo, mat.make.solid(color, 0.55)));
  const holeMat = mat.make.solid(new THREE.Color(color).multiplyScalar(0.62), 0.8);
  xs.forEach((x) => { const hole = mesh(new THREE.CircleGeometry(holeR, 32), holeMat, { cast: false }); hole.rotation.x = -Math.PI / 2; hole.position.set(x, h + 0.01, 0); g.add(hole); });
  return { group: g, holes: xs.map((x) => V3(x, h - depth, 0)), anchors: Object.fromEntries(xs.map((x, i) => [`hole${i}`, V3(x, h, 0)])) };
}

export function makeToolHolder(mat, { color = toLinear('#d7dee8') } = {}) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.LatheGeometry([[0, 0], [1, 0], [1.05, 2.1], [0.95, 2.1], [0.9, 0.2], [0, 0.2]].map(([r, y]) => new THREE.Vector2(r, y)), 32), mat.make.solid(color, 0.5)));
  return { group: g, anchors: { floor: V3(0, 0.2, 0), top: V3(0, 2.1, 0) } };
}

/* ----- foam ice pan ----- */

// outer W × D × H, corner radius, wall, floor, lid thickness, default slot count: a 4 L and a 1 L rectangular foam pan
const ICE_PANS = { 4: [33, 24, 10.5, 3.6, 2.2, 2.0, 2.2, 18], 1: [20, 14.5, 7.6, 2.6, 1.7, 1.6, 1.8, 8] };

/** Expanded-foam beads: a grey-white tile for map and bump, 6 cm across. */
function foamTex() {
  return texCache('icepan-foam', () => {
    const S = 256, c = makeCanvas(S, S), x = c.getContext('2d'), r = seeded(41);
    x.fillStyle = '#e4e4e4'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 900; i++) {
      const px = r() * S, py = r() * S, rad = 3 + r() * 4, v = 225 + Math.floor(r() * 30);
      for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
        x.beginPath(); x.arc(px + ox, py + oy, rad, 0, Math.PI * 2);
        x.fillStyle = `rgb(${v},${v},${v})`; x.fill();
        x.strokeStyle = 'rgba(150,150,150,0.35)'; x.lineWidth = 1; x.stroke();
      }
    }
    const t = canvasTex(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 6, 1 / 6);
    t.userData = { shared: true };
    return t;
  });
}

/** Crushed ice seen from above: angular fragments with bluish gaps, 8 cm across, tileable. */
function crushedIceTex() {
  return texCache('icepan-ice', () => {
    const S = 512, c = makeCanvas(S, S), x = c.getContext('2d'), r = seeded(77);
    x.fillStyle = '#7d9db2'; x.fillRect(0, 0, S, S);
    for (let i = 0; i < 1400; i++) {
      const px = r() * S, py = r() * S, rad = 6 + r() * r() * 22, n = 4 + Math.floor(r() * 4), rot = r() * 6.3;
      const pts = Array.from({ length: n }, (_, k) => { const a = rot + (k / n) * Math.PI * 2 + (r() - 0.5) * 0.7, d = rad * (0.6 + r() * 0.4); return [Math.cos(a) * d, Math.sin(a) * d]; });
      const lit = r(), v = Math.floor(196 + lit * 59), b = Math.min(255, v + 10 + Math.floor(r() * 12));
      for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
        const cx = px + ox, cy = py + oy;
        if (cx < -40 || cx > S + 40 || cy < -40 || cy > S + 40) continue;
        x.beginPath(); pts.forEach(([u, w], k) => (k ? x.lineTo(cx + u, cy + w) : x.moveTo(cx + u, cy + w))); x.closePath();
        const grd = x.createLinearGradient(cx - rad, cy - rad, cx + rad, cy + rad);
        grd.addColorStop(0, `rgb(${v + 8 > 255 ? 255 : v + 8},${Math.min(255, v + 12)},${b})`); grd.addColorStop(1, `rgb(${v - 48},${v - 26},${b - 10})`);
        x.fillStyle = grd; x.fill();
        x.strokeStyle = 'rgba(110,145,165,0.55)'; x.lineWidth = 1.2; x.stroke();
        if (lit > 0.82) { x.fillStyle = 'rgba(255,255,255,0.9)'; x.fillRect(cx - rad * 0.3, cy - rad * 0.35, rad * 0.3, 1.6); }
      }
    }
    const t = canvasTex(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.userData = { shared: true };
    return t;
  });
}

/** A rounded-rect loop: every ring shares its corner centres (±cx, ±cz), so rings at different
 *  offsets line up vertex for vertex. Each [off, y] profile step is its own strip, so creases stay
 *  sharp while the corners shade smooth. u runs along the perimeter, v along the profile (cm). */
function panShell(cx, cz, R, prof, n = 8) {
  const pos = [], uv = [], idx = [], per = 4 * (n + 1);
  const ring = (off, y) => {
    const out = [];
    for (let c = 0; c < 4; c++) {
      const sx = c === 0 || c === 3 ? 1 : -1, sz = c < 2 ? 1 : -1;
      for (let k = 0; k <= n; k++) { const a = (c + k / n) * Math.PI / 2; out.push([sx * cx + Math.cos(a) * (R + off), y, sz * cz + Math.sin(a) * (R + off)]); }
    }
    out.push(out[0]);
    return out;
  };
  let v0 = 0;
  for (let s = 0; s < prof.length - 1; s++) {
    const A = ring(...prof[s]), B = ring(...prof[s + 1]), base = pos.length / 3;
    const v1 = v0 + Math.hypot(prof[s + 1][0] - prof[s][0], prof[s + 1][1] - prof[s][1]);
    let u = 0;
    for (let j = 0; j <= per; j++) {
      if (j) u += Math.hypot(A[j][0] - A[j - 1][0], A[j][2] - A[j - 1][2]);
      pos.push(...A[j], ...B[j]); uv.push(u, v0, u, v1);
    }
    for (let j = 0; j < per; j++) { const a = base + j * 2, b = a + 2, c = a + 3, d = a + 1; idx.push(a, c, b, a, d, c); }
    v0 = v1;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/** Flat rounded-rect cap at y; up faces +y, else −y. UVs in cm. */
function panCap(w, d, r, y, up = true) {
  const g = new THREE.ShapeGeometry(roundedRectShape(w, d, r), 10);
  g.rotateX(up ? -Math.PI / 2 : Math.PI / 2); g.translate(0, y, 0);
  return g;
}

/** Rectangular foam ice pan, 4 L (33 × 24 × 10.5 cm) or 1 L (20 × 14.5 × 7.6 cm), the bucket a
 *  molecular bench keeps tubes cold in: thick foam walls with a moulded top band, a lid with a plug
 *  that seats in the opening, and crushed ice. color tints the foam (labs mix blue, orange, green…);
 *  lidColor defaults to it.
 *  slots[i]        { pos, quat }: where a tube enters the ice (on the surface, local) and its lean, a
 *                  few degrees off vertical; tube +y follows the quat.
 *  seat(tube, i, depth)  pushes a tube (origin at its tip: makeMicroTube, makePcrTube, makeConicalTube)
 *                  depth cm into the ice at slot i, half its height by default; it follows setIce.
 *  setIce(0..1)    ice level as a fraction of the inner depth (default 0.8); 0 empties the pan.
 *  setOpen(0..1)   0 seated, 1 lifted off and leaning against the back wall (opts open, default 1);
 *                  open reads it back. capacity: the pan's rated mL (size in L).
 *  anchors top (opening centre), floor, surface (ice). */
export function makeIceBucket(mat, { size = 4, color = toLinear('#6f9fd6'), lidColor = color, slots: nSlots, ice = 0.8, seed = 5, open = 1 } = {}) {
  const [W, D, H, R, WALL, FLOOR, LT, defSlots] = ICE_PANS[size] || ICE_PANS[4];
  const g = new THREE.Group(), r = seeded(seed);
  const cx = W / 2 - R, cz = D / 2 - R;
  const foam = (c) => mat.make.standard({ color: c, map: foamTex(), bumpMap: foamTex(), bumpScale: 0.6, roughness: 0.92 });
  const foamM = foam(color);

  // one closed profile: foot, outer wall, moulded top band, rim, inner wall with a little draft, floor
  const IN = -WALL, DR = 0.35, BAND = Math.min(2.2, H * 0.22);
  g.add(mesh(panShell(cx, cz, R, [
    [-0.55, 0.02], [-0.3, 0.25], [-0.05, H - BAND - 0.15], [0.22, H - BAND + 0.05], [0.25, H - 0.25], [0.05, H],
    [IN + 0.25, H], [IN, H - 0.3], [IN - DR, FLOOR + 0.35], [IN - DR - 0.3, FLOOR],
  ]), foamM));
  g.add(mesh(panCap(2 * (cx + R + IN - DR - 0.3), 2 * (cz + R + IN - DR - 0.3), R + IN - DR - 0.3, FLOOR), foamM));
  g.add(mesh(panCap(2 * (cx + R - 0.55), 2 * (cz + R - 0.55), R - 0.55, 0.02, false), foamM));

  // crushed ice: a mounded heightfield under faceted translucent chunks, raised and lowered together
  const iceG = new THREE.Group(); g.add(iceG);
  const IW = 2 * (cx + R + IN) + 0.3, ID = 2 * (cz + R + IN) + 0.3, IR = R + IN + 0.15;
  const DEPTH = H - FLOOR;
  const holes = [];
  const hn = Math.max(1, nSlots ?? defSlots), cols = Math.max(1, Math.round(Math.sqrt(hn * (IW / ID)))), rows = Math.ceil(hn / cols);
  for (let i = 0; i < hn; i++) {
    const cI = i % cols, rI = Math.floor(i / cols), inRow = Math.min(cols, hn - rI * cols);
    const x = ((cI - (inRow - 1) / 2) / cols) * (IW - 4) + (r() - 0.5) * 0.5;
    const z = ((rI - (rows - 1) / 2) / Math.max(rows, 1.6)) * (ID - 4) + (r() - 0.5) * 0.5;
    holes.push([x, z]);
  }
  const bump = (() => {
    const k = Array.from({ length: 6 }, () => [r() * 6.3, r() * 6.3, 0.5 + r() * 1.4, r() * 6.3]);
    return (x, z) => {
      let h = 0.35 * (1 - (x / (IW / 2)) ** 2) * (1 - (z / (ID / 2)) ** 2);
      for (const [a, b, f, p] of k) h += 0.05 * Math.sin(x * f * Math.cos(a) + z * f * Math.sin(b) + p);
      for (const [hx, hz] of holes) { const d = Math.hypot(x - hx, z - hz); if (d < 1.1) h -= 0.35 * smooth(1 - d / 1.1); }
      return h;
    };
  })();
  const sg = new THREE.PlaneGeometry(IW, ID, 90, 66), sp = sg.attributes.position, suv = sg.attributes.uv;
  const ax = IW / 2 - IR, az = ID / 2 - IR;
  for (let i = 0; i < sp.count; i++) {
    let x = sp.getX(i), y = sp.getY(i);
    const dx = Math.abs(x) - ax, dy = Math.abs(y) - az;
    if (dx > 0 && dy > 0 && Math.hypot(dx, dy) > IR) { const k = IR / Math.hypot(dx, dy); x = Math.sign(x) * (ax + dx * k); y = Math.sign(y) * (az + dy * k); sp.setXY(i, x, y); }
    sp.setZ(i, bump(x, -y));
    suv.setXY(i, x / 8, y / 8);
  }
  sg.rotateX(-Math.PI / 2); sg.computeVertexNormals();
  const iceTex = crushedIceTex();
  iceG.add(mesh(sg, mat.make.physical({ color: 0xffffff, map: iceTex, bumpMap: iceTex, bumpScale: 1.2, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 1.1 }), { cast: false }));

  const chunkGeo = (() => {
    const b = new THREE.IcosahedronGeometry(0.5, 0), p = b.attributes.position, cr = seeded(9), map = new Map();
    for (let i = 0; i < p.count; i++) {
      const key = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
      if (!map.has(key)) map.set(key, 0.7 + cr() * 0.5);
      const s = map.get(key); p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * 0.75, p.getZ(i) * s);
    }
    b.computeVertexNormals();
    return b;
  })();
  const nChunks = Math.round(IW * ID * 0.55);
  const chunkM = mat.make.physical({ color: toLinear('#d8ecf6'), roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.04, transparent: true, opacity: 0.72, flatShading: true, envMapIntensity: 1.4 });
  const chunks = new THREE.InstancedMesh(chunkGeo, chunkM, nChunks);
  chunks.castShadow = false; chunks.receiveShadow = true; chunks.renderOrder = 3;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sv = V3(), pv = V3(), col = new THREE.Color();
  let ci = 0;
  for (let tries = 0; ci < nChunks && tries < nChunks * 4; tries++) {
    const x = (r() - 0.5) * (IW - 0.9), z = (r() - 0.5) * (ID - 0.9);
    const dx = Math.abs(x) - ax, dz = Math.abs(z) - az;
    if (dx > 0 && dz > 0 && Math.hypot(dx, dz) > IR - 0.4) continue;
    if (holes.some(([hx, hz]) => Math.hypot(x - hx, z - hz) < 0.9)) continue;
    const s = 0.45 + r() * r() * 1.3;
    q.setFromEuler(e.set(r() * 6.3, r() * 6.3, r() * 6.3));
    m4.compose(pv.set(x, bump(x, z) + 0.05 + s * 0.12, z), q, sv.set(s, s, s));
    chunks.setMatrixAt(ci, m4);
    const v = 0.9 + r() * 0.1; chunks.setColorAt(ci, col.setRGB(v * 0.97, v, 1));
    ci++;
  }
  chunks.count = ci;
  iceG.add(chunks);

  // lid: a foam slab whose plug seats in the opening; pivot on its back lower edge
  const PLUG = 0.9, lidM = lidColor === color ? foamM : foam(lidColor);
  const lidPivot = new THREE.Group(); g.add(lidPivot);
  const slab = mesh(rbox(W + 0.5, LT, D + 0.5, R + 0.25), lidM); slab.position.z = (D + 0.5) / 2;
  const plug = mesh(rbox(2 * (cx + R + IN) - 0.25, PLUG + 0.05, 2 * (cz + R + IN) - 0.25, R + IN - 0.1), lidM); plug.position.set(0, -PLUG, (D + 0.5) / 2);
  const grip = mesh(rbox(W * 0.3, 0.4, 1.2, 0.3), mat.make.standard({ color: new THREE.Color(lidColor).multiplyScalar(0.8), roughness: 0.9 })); grip.position.set(0, LT - 0.25, D + 0.5 - 1.6);
  lidPivot.add(slab, plug, grip);
  const LEAN = 0.15, Z0 = -(D + 0.5) / 2, ZP = -D / 2 - (PLUG + 0.05) / Math.cos(LEAN) - H * Math.tan(LEAN), LIFT = PLUG + 0.6;

  const slots = holes.map(([x, z]) => {
    const a = r() * Math.PI * 2, tilt = (5 + r() * 7) * Math.PI / 180;
    return { pos: V3(x, 0, z), quat: new THREE.Quaternion().setFromAxisAngle(V3(Math.cos(a), 0, Math.sin(a)), tilt) };
  });
  const seated = [], box = new THREE.Box3(), up = V3();
  const api = {
    group: g, slots, ice: 0, open: 0, iceGroup: iceG, lidPivot, capacity: (ICE_PANS[size] ? size : 4) * 1000,
    get lid() { return this.open; },   // alias, removed after migration
    anchors: { top: V3(0, H, 0), floor: V3(0, FLOOR, 0), surface: V3(0, FLOOR, 0) },
    setIce(k) {
      this.ice = clamp(k);
      const y = FLOOR + 0.05 + this.ice * (DEPTH - 0.6);
      iceG.visible = this.ice > 0.001; iceG.position.y = y;
      this.anchors.surface.y = this.ice > 0.001 ? y + bump(0, 0) : FLOOR;
      slots.forEach((s) => { s.pos.y = this.ice > 0.001 ? y + bump(s.pos.x, s.pos.z) + 0.1 : FLOOR; });
      seated.forEach(([t, i, d]) => this._place(t, i, d));
      return this;
    },
    _place(tube, i, depth) {
      const s = slots[i]; up.set(0, 1, 0).applyQuaternion(s.quat);
      const room = (s.pos.y - FLOOR - 0.15) / up.y;
      tube.group.quaternion.copy(s.quat);
      tube.group.position.copy(s.pos).addScaledVector(up, -Math.min(depth, room));
    },
    seat(tube, i, depth) {
      if (depth == null) { const q0 = tube.group.quaternion.clone(); tube.group.quaternion.identity(); tube.group.updateMatrixWorld(true); depth = 0.45 * box.setFromObject(tube.group).getSize(up).y; tube.group.quaternion.copy(q0); }
      g.add(tube.group);
      const k = seated.findIndex(([t]) => t === tube); if (k >= 0) seated.splice(k, 1);
      seated.push([tube, i, depth]); this._place(tube, i, depth);
      return tube;
    },
    setLid(k) { return this.setOpen(k); },   // alias, removed after migration
    setOpen(k) {
      this.open = clamp(k);
      const a = smooth(clamp(this.open / 0.15)), b = smooth(clamp((this.open - 0.15) / 0.5)), c = smooth(clamp((this.open - 0.65) / 0.35));
      lidPivot.position.set(0, H + a * LIFT + (0 - H - LIFT) * c, Z0 + (ZP - Z0) * b);
      lidPivot.rotation.x = -(Math.PI / 2 - LEAN) * b;
      return this;
    },
  };
  return api.setIce(ice).setOpen(open);
}
