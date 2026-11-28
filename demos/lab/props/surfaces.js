/* Surfaces and set dressing: the lab bench (speckled worktop, top surface at y = 0,
 * cabinet below), a silicone work mat to use instead of the bench (not on top of it),
 * a paper towel you can lay on either, a shallow tray, a waste bin (from the
 * BloodType lab), a printed bench card (from Ecoli) and a ceramic cutting tile. Origins at the
 * centre of the base. */
import * as THREE from 'three';
import { rand, seeded } from '../core/random.js';
import { makeCanvas, canvasTex, FONT } from '../core/canvas.js';
import { mesh, roundedRectShape, rbox } from '../core/geometry.js';
import { toLinear } from '../materials.js';
import { V2, V3 } from '../core/math.js';

function speckleTexture(base, dots, n, rep) {
  const c = makeCanvas(512, 512); const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < n; i++) {
    g.fillStyle = dots[i % dots.length];
    g.globalAlpha = rand(0.12, 0.4);
    g.beginPath(); g.arc(rand(0, 512), rand(0, 512), rand(0.4, 1.5), 0, 7); g.fill();
  }
  const t = canvasTex(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rep[0], rep[1]);
  return t;
}

export function makeBench(mat, { w = 152, d = 76, color = '#8b9eb4' } = {}) {
  const g = new THREE.Group();
  const top = mesh(new THREE.BoxGeometry(w, 3, d), mat.make.standard({
    map: speckleTexture(color, ['#71849a', '#a2b3c6', '#d6dfe9', '#64778c'], 2600, [5, 2.5]), roughness: 0.55,
  }), { cast: false });
  top.position.y = -1.5;
  g.add(top);
  const cab = mesh(new THREE.BoxGeometry(w - 6, 42, d - 6), mat.make.standard({ color: 0xd3dae1, roughness: 0.7 }), { cast: false });
  cab.position.set(0, -24, -1);
  g.add(cab);
  const doorW = (w - 6) / 5;
  const seamMat = mat.make.standard({ color: 0xc9d0d8 });
  for (let i = -2; i <= 2; i++) {
    const seam = mesh(new THREE.BoxGeometry(0.25, 40, 0.2), seamMat, { cast: false });
    seam.position.set(i * doorW, -24, d / 2 - 3.95);
    g.add(seam);
    if (i < 2) {
      const handle = mesh(new THREE.BoxGeometry(7, 0.6, 0.8), mat.steel, { cast: false });
      handle.position.set(i * doorW + doorW / 2, -6.5, d / 2 - 3.6);
      g.add(handle);
    }
  }
  return { group: g, anchors: {}, size: { w, d } };
}

/** Silicone work mat: an alternative work surface to makeBench (top at y = 0). */
export function makeWorkMat(mat, { w = 34, d = 26, color = 0xc6d8cc } = {}) {
  const geo = new THREE.ShapeGeometry(roundedRectShape(w, d, 2));
  geo.rotateX(-Math.PI / 2);
  const m = mesh(geo, mat.make.standard({ color, roughness: 0.92 }), { cast: false });
  m.position.y = 0.015;
  const g = new THREE.Group(); g.add(m);
  return { group: g, anchors: {} };
}

/** Folded-open paper towel: quilted emboss (bump map), fibre mottling, a centre fold
 * crease along z, and ragged perforation tears on the two short (x) ends. */
export function makePaperTowel(mat, { w = 17, d = 14, seed = 7 } = {}) {
  const r = seeded(seed), R = (a, b) => a + (b - a) * r();
  const N = 256, cell = 32;
  const col = makeCanvas(N, N), cx = col.getContext('2d');
  const bmp = makeCanvas(N, N), bx = bmp.getContext('2d');
  cx.fillStyle = '#e4d6bd'; cx.fillRect(0, 0, N, N);
  for (let i = 0; i < 2600; i++) {
    cx.strokeStyle = r() < 0.5 ? 'rgba(245,235,215,0.45)' : 'rgba(140,115,80,0.2)';
    cx.lineWidth = R(0.4, 1); const x0 = R(0, N), y0 = R(0, N), a = R(0, 7), l = R(2, 7);
    cx.beginPath(); cx.moveTo(x0, y0); cx.lineTo(x0 + Math.cos(a) * l, y0 + Math.sin(a) * l); cx.stroke();
  }
  for (let i = 0; i < 90; i++) {
    cx.fillStyle = `rgba(${r() < 0.7 ? '90,70,45' : '60,70,90'},${R(0.25, 0.5)})`;
    cx.beginPath(); cx.arc(R(0, N), R(0, N), R(0.4, 1.1), 0, 7); cx.fill();
  }
  bx.fillStyle = '#555'; bx.fillRect(0, 0, N, N);
  for (let y = -cell; y <= N + cell; y += cell / 2) for (let x = -cell; x <= N + cell; x += cell) {
    const px = x + ((y / (cell / 2)) % 2 ? cell / 2 : 0);
    const gr = bx.createRadialGradient(px, y, 0, px, y, cell * 0.42);
    gr.addColorStop(0, '#fff'); gr.addColorStop(1, 'rgba(85,85,85,0)');
    bx.fillStyle = gr; bx.beginPath(); bx.arc(px, y, cell * 0.42, 0, 7); bx.fill();
  }
  // Valleys between the quilted pillows: the emboss has to read at bench distance, where a bump map alone washes out.
  cx.strokeStyle = 'rgba(120,95,60,0.16)'; cx.lineWidth = 2.2;
  for (let k = -N; k <= 2 * N; k += cell) {
    cx.beginPath(); cx.moveTo(k, 0); cx.lineTo(k + N, N); cx.stroke();
    cx.beginPath(); cx.moveTo(k, 0); cx.lineTo(k - N, N); cx.stroke();
  }
  bx.globalAlpha = 0.25;
  for (let i = 0; i < 4000; i++) { bx.fillStyle = r() < 0.5 ? '#000' : '#fff'; bx.fillRect(R(0, N), R(0, N), 1, 1); }
  const rep = [w / 4, d / 4];
  const map = canvasTex(col), bump = canvasTex(bmp);
  bump.colorSpace = THREE.NoColorSpace;
  [map, bump].forEach((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); });

  const sx = 60, sz = 48;
  const geo = new THREE.PlaneGeometry(w, d, sx, sz); geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, tear = [];
  let top = 0;
  for (let j = 0; j <= sz; j++) tear.push([R(-0.35, 0.15), R(-0.15, 0.35)]);
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i); const z = pos.getZ(i), j = Math.round((z / d + 0.5) * sz);
    if (Math.abs(x - w / 2) < 1e-4) x += tear[j][0];
    if (Math.abs(x + w / 2) < 1e-4) x += tear[j][1];
    const crease = 0.035 * Math.exp(-((z / 0.5) ** 2));
    const lift = 0.012 * Math.sin(x * 0.7 + z * 0.4) * Math.sin(z * 0.9) + 0.025;
    const curl = 0.25 * Math.max(0, Math.abs(x) / (w / 2) - 0.8) ** 2 * 25;
    const y = Math.max(0.02, lift + crease + curl * 0.04);
    pos.setXYZ(i, x, y, z); top = Math.max(top, y);
  }
  geo.computeVertexNormals();
  const m = mesh(geo, mat.make.standard({
    map, bumpMap: bump, bumpScale: 1.2, roughness: 1, side: THREE.DoubleSide,
  }), { cast: false });
  m.receiveShadow = true;
  const g = new THREE.Group(); g.add(m);
  // A flat sample set on top sits above the highest wrinkle, or the crease shows through it.
  return { group: g, anchors: { top: V3(0, top + 0.01, 0) } };
}

/** Shallow sky-blue plastic tray. anchors top (rim height, centre), floor. */
export function makeTray(mat, { w = 17, d = 10.5, h = 1.1, color = toLinear('#8fc3ea') } = {}) {
  const th = 0.25;
  const m = mat.make.solid(color, 0.55);
  const g = new THREE.Group();
  g.add(mesh(rbox(w, 0.18, d, 0.8), m, { cast: false }));
  [[0, d / 2 - th / 2, w, th], [0, -d / 2 + th / 2, w, th], [w / 2 - th / 2, 0, th, d], [-w / 2 + th / 2, 0, th, d]].forEach(([x, z, ww, dd]) => {
    const wall = mesh(new THREE.BoxGeometry(ww, h, dd), m, { cast: false });
    wall.position.set(x, h / 2, z);
    g.add(wall);
  });
  return { group: g, anchors: { top: V3(0, h, 0), floor: V3(0, 0.18, 0) } };
}

/** symbol: 'biohazard' or null. color/inside/rim: body, interior and rim colours. radius is the
 *  inside of the rim, height the rim height; outerRadius the rim's outside. */
export function makeWasteBin(mat, { label = 'BIOHAZARD', symbol = 'biohazard', color = 0xad150d, inside = 0x5a120d, rim: rimColor = 0x9e170f, ink = '#1c0d0b' } = {}) {
  const g = new THREE.Group();
  const H = 6.5;
  const body = mesh(new THREE.LatheGeometry([[0, 0], [3.0, 0], [3.15, 0.2], [3.6, 6.4], [3.6, H]].map((p) => V2(p[0], p[1])), 56),
    mat.make.standard({ color, roughness: 0.62, envMapIntensity: 0.2 }));
  g.add(body);
  const insideMat = mat.make.standard({ color: inside, roughness: 0.9, side: THREE.DoubleSide, envMapIntensity: 0.2 });
  g.add(mesh(new THREE.LatheGeometry([[0, 0.6], [2.95, 0.6], [3.42, 6.45]].map((p) => V2(p[0], p[1])), 56), insideMat, { cast: false }));
  const floor = mesh(new THREE.CircleGeometry(3.0, 40), insideMat, { cast: false });
  floor.rotation.x = -Math.PI / 2; floor.position.y = 0.62;
  g.add(floor);
  const rim = mesh(new THREE.TorusGeometry(3.55, 0.22, 16, 64), mat.make.standard({ color: rimColor, roughness: 0.5, envMapIntensity: 0.25 }));
  rim.rotation.x = Math.PI / 2; rim.position.y = H;
  g.add(rim);

  const c = makeCanvas(640, 320); const x = c.getContext('2d');
  x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle';
  if (symbol === 'biohazard') {
    drawBiohazard(x, 320, 128, 92, ink);
    x.font = `800 46px ${FONT}`; x.fillText(label, 320, 270);
  } else {
    x.font = `800 ${label.length > 6 ? 72 : 92}px ${FONT}`; x.fillText(label, 320, 160);
  }
  const lab = mesh(new THREE.CylinderGeometry(3.52, 3.3, 3.4, 56, 1, true, -Math.PI * 0.35, Math.PI * 0.7),
    mat.make.standard({ map: canvasTex(c), transparent: true, roughness: 0.5, alphaTest: 0.05 }), { cast: false });
  lab.position.y = 3.6;
  g.add(lab);
  return { group: g, height: H, anchors: { top: V3(0, H, 0), floor: V3(0, 0.62, 0) }, radius: 3.42, outerRadius: 3.8 };
}

function drawBiohazard(c, cx, cy, R, color) {
  const off = makeCanvas(Math.ceil(R * 2.6), Math.ceil(R * 2.6));
  const o = off.getContext('2d');
  const m = off.width / 2;
  o.translate(m, m);
  o.fillStyle = color; o.strokeStyle = color;
  const angs = [0, 1, 2].map((i) => -Math.PI / 2 + (i * Math.PI * 2) / 3);
  angs.forEach((a) => { o.beginPath(); o.arc(Math.cos(a) * R * 0.5, Math.sin(a) * R * 0.5, R * 0.56, 0, Math.PI * 2); o.fill(); });
  o.lineWidth = R * 0.13;
  o.beginPath(); o.arc(0, 0, R * 0.52, 0, Math.PI * 2); o.stroke();
  o.globalCompositeOperation = 'destination-out';
  angs.forEach((a) => { o.beginPath(); o.arc(Math.cos(a) * R * 0.66, Math.sin(a) * R * 0.66, R * 0.4, 0, Math.PI * 2); o.fill(); });
  o.beginPath(); o.arc(0, 0, R * 0.16, 0, Math.PI * 2); o.fill();
  angs.forEach((a) => { o.save(); o.rotate(a); o.fillRect(0, -R * 0.035, R * 0.36, R * 0.07); o.restore(); });
  c.drawImage(off, cx - m, cy - m);
}

/** A printed card lying on the bench, naming what stands behind it (from Ecoli's plate
 *  cards). title, sub: two lines of text; subColor: the second line's colour. 7 × 2 cm. */
export function makeBenchCard(mat, { title, sub, subColor = '#64748b', w = 7.1, d = 2 } = {}) {
  const c = makeCanvas(640, 180); const x = c.getContext('2d');
  const r = 28;
  x.beginPath(); x.moveTo(4 + r, 4); x.arcTo(636, 4, 636, 176, r); x.arcTo(636, 176, 4, 176, r); x.arcTo(4, 176, 4, 4, r); x.arcTo(4, 4, 636, 4, r); x.closePath();
  x.fillStyle = '#ffffff'; x.fill(); x.lineWidth = 3; x.strokeStyle = 'rgba(15,23,42,.1)'; x.stroke();
  x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = '#0f172a'; x.font = `800 ${sub ? 54 : 64}px ${FONT}`; x.fillText(title, 320, sub ? 70 : 92);
  if (sub) { x.font = `600 38px ${FONT}`; x.fillStyle = subColor; x.fillText(sub, 320, 128); }
  const card = mesh(new THREE.PlaneGeometry(w, d), mat.make.standard({ map: canvasTex(c), transparent: true, roughness: 0.8 }), { cast: false });
  card.rotation.x = -Math.PI / 2; card.position.y = 0.03;
  const g = new THREE.Group(); g.add(card);
  return { group: g, anchors: {} };
}

/** White glazed ceramic tile to cut on, 15 × 15 cm, 6.5 mm thick, edges rounded, the glaze faintly
 *  scored by old knife cuts. size (cm). anchors top (centre of the glazed face). */
export function makeCuttingTile(mat, { size = 15.2 } = {}) {
  const h = 0.65, c = makeCanvas(512, 512), x = c.getContext('2d'), R = seeded(29), rnd = (a, b) => a + R() * (b - a);
  x.fillStyle = '#f6f5f0'; x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 70; i++) {
    const px = rnd(40, 472), py = rnd(40, 472), a = rnd(0, Math.PI), l = rnd(12, 70);
    x.strokeStyle = `rgba(150,150,140,${rnd(0.08, 0.2)})`; x.lineWidth = rnd(0.5, 1.2);
    x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
  }
  const tile = mesh(rbox(size, h, size, 0.3), mat.make.physical({ map: canvasTex(c), color: 0xffffff, roughness: 0.18, clearcoat: 0.8, clearcoatRoughness: 0.12 }));
  tile.position.y = 0.015;
  const g = new THREE.Group(); g.add(tile);
  return { group: g, size, height: h + 0.015, anchors: { top: V3(0, h + 0.015, 0) } };
}
