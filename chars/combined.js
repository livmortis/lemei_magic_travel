/** 合并的 28 个角色模型 (02-26, 52-54)。每个角色函数 cXX 已内联于此，避免 28 份重复代码。 */
export default function create(THREE, num) {
const M = (color, opt = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: .5, metalness: 0 }, opt));
function mesh(geo, mat, parent, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  if (parent) parent.add(m);
  return m;
}
const sph = (r, mat, p, x, y, z, sx = 1, sy = 1, sz = 1) => {
  const m = mesh(new THREE.SphereGeometry(r, 32, 24), mat, p, x, y, z);
  m.scale.set(sx, sy, sz); return m;
};
function heartSolid(sz = 1, depth = .1) {
  const sh = new THREE.Shape();
  sh.moveTo(0, -0.5);
  sh.bezierCurveTo(-0.1, -0.3, -0.55, -0.25, -0.55, 0.12);
  sh.bezierCurveTo(-0.55, 0.45, -0.2, 0.5, 0, 0.25);
  sh.bezierCurveTo(0.2, 0.5, 0.55, 0.45, 0.55, 0.12);
  sh.bezierCurveTo(0.55, -0.25, 0.1, -0.3, 0, -0.5);
  const g = new THREE.ExtrudeGeometry(sh, { depth: depth / sz, bevelEnabled: true, bevelThickness: .04 / sz, bevelSize: .04 / sz, bevelSegments: 3, curveSegments: 16 });
  g.scale(sz, sz, sz); g.center();
  return g;
}
function starSolid(sz = 1, depth = .06, points = 5, inner = .45) {
  const sh = new THREE.Shape();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? 0.5 : 0.5 * inner;
    const a = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) sh.moveTo(x, y); else sh.lineTo(x, y);
  }
  sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: depth / sz, bevelEnabled: true, bevelThickness: .02 / sz, bevelSize: .02 / sz, bevelSegments: 2 });
  g.scale(sz, sz, sz); g.center();
  return g;
}
// tapered tube along a curve; radii may be a number or a list
function tubeAlong(pts, radii, mat, seg = 48, radial = 14, flat = 1) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2])));
  const rr = Array.isArray(radii) ? radii : pts.map(() => radii);
  const radiusAt = (u) => { const f = u * (rr.length - 1); const i = Math.min(rr.length - 2, Math.floor(f)); const t = f - i; return rr[i] * (1 - t) + rr[i + 1] * t; };
  const pos = [], idx = [];
  const frames = curve.computeFrenetFrames(seg, false);
  for (let i = 0; i <= seg; i++) {
    const u = i / seg, c = curve.getPointAt(u), r = Math.max(.003, radiusAt(u));
    const Nv = frames.normals[i], Bv = frames.binormals[i];
    for (let j = 0; j <= radial; j++) {
      const v = j / radial * Math.PI * 2, cs = Math.cos(v), sn = Math.sin(v);
      pos.push(c.x + r * (cs * Nv.x + sn * Bv.x * flat), c.y + r * (cs * Nv.y + sn * Bv.y * flat), c.z + r * (cs * Nv.z + sn * Bv.z * flat));
    }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < radial; j++) {
    const a = i * (radial + 1) + j, b = (i + 1) * (radial + 1) + j;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true;
  return m;
}
// flat spiral: points in local XY plane
function spiralPts(cx, cy, cz, r0, r1, turns, a0, n = 40) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, a = a0 + t * turns * Math.PI * 2, r = r0 + (r1 - r0) * t;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, cz]);
  }
  return pts;
}
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
// Face painted on the head surface (transparent decal wrapped on a sphere).
// Coordinates are in a 512 canvas; the head front centre is (256, 256).
function faceTexture(o = {}) {
  return canvasTex(512, 512, (g) => {
    const cx = 256, eyeY = o.eyeY ?? 262, dx = o.eyeDx ?? 86;
    const ew = o.eyeW ?? 54, eh = o.eyeH ?? 70;
    for (const s of [-1, 1]) {
      const x = cx + s * dx;
      const closed = o.closed || (o.wink && s === (o.winkSide ?? 1));
      if (closed) {
        g.strokeStyle = o.lash || '#2a1a24'; g.lineWidth = 13; g.lineCap = 'round';
        if (o.closed === 'sad') { g.beginPath(); g.arc(x, eyeY + 30, 46, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }
        else { g.beginPath(); g.arc(x, eyeY - 18, 46, Math.PI * 0.12, Math.PI * 0.88); g.stroke(); }
        g.lineWidth = 7;
        g.beginPath(); g.moveTo(x + s * 38, eyeY + 8); g.lineTo(x + s * 58, eyeY - 2); g.stroke();
      } else if (o.sleepy) {
        g.save();
        g.beginPath(); g.ellipse(x, eyeY, ew, eh, 0, 0, Math.PI * 2); g.clip();
        g.fillStyle = '#ffffff'; g.fillRect(x - ew - 4, eyeY - eh - 4, ew * 2 + 8, eh * 2 + 8);
        g.fillStyle = o.iris || '#5a3a2a'; g.beginPath(); g.ellipse(x, eyeY + 6, ew * .8, eh * .72, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = o.pupil || '#1c1220'; g.beginPath(); g.ellipse(x, eyeY + 10, ew * .44, eh * .44, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(x - ew * .28, eyeY - eh * .02, ew * .28, eh * .2, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = o.skin || '#f6e2cf'; g.beginPath(); g.rect(x - ew - 4, eyeY - eh - 4, ew * 2 + 8, eh * .62); g.fill();
        g.restore();
        g.strokeStyle = o.lash || '#2a1a24'; g.lineWidth = 12; g.lineCap = 'round';
        g.beginPath(); g.moveTo(x - ew - 2, eyeY - eh * .26); g.quadraticCurveTo(x, eyeY - eh * .02, x + ew + 2, eyeY - eh * .26); g.stroke();
        g.lineWidth = 7;
        g.beginPath(); g.ellipse(x, eyeY, ew + 2, eh + 2, 0, 0, Math.PI * 2); g.stroke();
      } else {
        // white
        g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(x, eyeY, ew, eh, 0, 0, Math.PI * 2); g.fill();
        // iris gradient
        const grd = g.createRadialGradient(x, eyeY + eh * .35, 4, x, eyeY, eh);
        grd.addColorStop(0, o.irisLight || o.iris || '#4a78d8'); grd.addColorStop(.7, o.iris || '#4a78d8'); grd.addColorStop(1, o.irisDark || o.iris || '#203a80');
        g.fillStyle = grd; g.beginPath(); g.ellipse(x, eyeY + 3, ew * .82, eh * .86, 0, 0, Math.PI * 2); g.fill();
        // soft pupil tinted by the iris, not near-black
        g.fillStyle = o.pupil || '#16101e'; g.beginPath(); g.ellipse(x, eyeY + 4, ew * .46, eh * .56, 0, 0, Math.PI * 2); g.fill();
        // highlights: big round sparkle upper-left, small one lower-right
        g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(x - ew * .28, eyeY - eh * .30, ew * .36, eh * .30, -.3, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(x + ew * .30, eyeY + eh * .38, ew * .17, 0, Math.PI * 2); g.fill();
        if (o.sparkle) { g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(x + ew * .25, eyeY - eh * .05, ew * .1, 0, Math.PI * 2); g.fill(); }
        // upper lash line
        g.strokeStyle = o.lash || '#4a3040'; g.lineWidth = 9; g.lineCap = 'round';
        g.beginPath(); g.ellipse(x, eyeY, ew + 2, eh + 2, 0, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
        if (o.lashes !== false) {
          g.lineWidth = 7;
          g.beginPath(); g.moveTo(x + s * (ew - 4), eyeY - eh * .62); g.lineTo(x + s * (ew + 16), eyeY - eh * .86); g.stroke();
          if (o.lashes === 2) { g.beginPath(); g.moveTo(x + s * (ew - 16), eyeY - eh * .8); g.lineTo(x + s * (ew + 2), eyeY - eh * 1.08); g.stroke(); }
        }
        // lower lid tint
        g.strokeStyle = o.lowerLid || 'rgba(120,60,80,.35)'; g.lineWidth = 5;
        g.beginPath(); g.ellipse(x, eyeY, ew, eh, 0, Math.PI * .2, Math.PI * .8); g.stroke();
      }
      if (o.brow) {
        g.strokeStyle = o.browColor || '#6a4a3a'; g.lineWidth = 8; g.lineCap = 'round';
        const by = eyeY - eh - 26;
        g.beginPath();
        if (o.brow === 'angry') { g.moveTo(x - s * 26, by - 12); g.lineTo(x + s * 24, by + 8); }
        else if (o.brow === 'sad') { g.moveTo(x - s * 26, by + 8); g.lineTo(x + s * 24, by - 8); }
        else { g.moveTo(x - 22, by); g.quadraticCurveTo(x, by - 10, x + 22, by); }
        g.stroke();
      }
    }
    if (o.blush !== false) {
      const bx = o.blushDx ?? (dx + ew + 30), byy = eyeY + eh * .95;
      g.fillStyle = o.blushColor || 'rgba(255,120,150,.42)';
      for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * bx, byy, 34, 19, 0, 0, Math.PI * 2); g.fill(); }
    }
    const my = eyeY + eh + (o.mouthDy ?? 22);
    const mc = o.mouthColor || '#b8344f';
    g.lineCap = 'round';
    if (o.mouth === 'open') {
      g.fillStyle = mc; g.beginPath(); g.moveTo(cx - 30, my - 6); g.quadraticCurveTo(cx, my + 2, cx + 30, my - 6); g.quadraticCurveTo(cx + 24, my + 40, cx, my + 42); g.quadraticCurveTo(cx - 24, my + 40, cx - 30, my - 6); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(cx - 25, my - 4); g.quadraticCurveTo(cx, my + 3, cx + 25, my - 4); g.quadraticCurveTo(cx, my + 8, cx - 25, my - 4); g.fill();
      g.fillStyle = '#f58aa0'; g.beginPath(); g.ellipse(cx, my + 30, 15, 8, 0, 0, Math.PI * 2); g.fill();
    } else if (o.mouth === 'o') {
      g.fillStyle = mc; g.beginPath(); g.ellipse(cx, my + 8, 15, 19, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#f58aa0'; g.beginPath(); g.ellipse(cx, my + 15, 8, 7, 0, 0, Math.PI * 2); g.fill();
    } else if (o.mouth === 'frown') {
      g.strokeStyle = mc; g.lineWidth = 8; g.beginPath(); g.arc(cx, my + 26, 20, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
    } else if (o.mouth === 'cat') {
      g.strokeStyle = mc; g.lineWidth = 7;
      g.beginPath(); g.arc(cx - 11, my, 11, 0.05 * Math.PI, 0.95 * Math.PI); g.stroke();
      g.beginPath(); g.arc(cx + 11, my, 11, 0.05 * Math.PI, 0.95 * Math.PI); g.stroke();
    } else if (o.mouth === 'flat') {
      g.strokeStyle = mc; g.lineWidth = 7; g.beginPath(); g.moveTo(cx - 14, my + 4); g.lineTo(cx + 14, my + 4); g.stroke();
    } else if (o.mouth === 'small') {
      g.strokeStyle = mc; g.lineWidth = 7; g.beginPath(); g.arc(cx, my - 6, 13, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
    } else if (o.mouth === 'smirk') {
      g.strokeStyle = mc; g.lineWidth = 7; g.beginPath(); g.moveTo(cx - 20, my + 2); g.quadraticCurveTo(cx + 4, my + 16, cx + 22, my - 6); g.stroke();
    } else {
      g.strokeStyle = mc; g.lineWidth = 8; g.beginPath(); g.arc(cx, my - 10, 22, 0.18 * Math.PI, 0.82 * Math.PI); g.stroke();
    }
    if (o.nose) { g.fillStyle = o.noseColor || '#d8708a'; g.beginPath(); g.ellipse(cx, my - 16, 7, 5, 0, 0, Math.PI * 2); g.fill(); }
    if (o.tongue) { g.fillStyle = '#f27f98'; g.beginPath(); g.ellipse(cx + 6, my + 14, 12, 9, 0, 0, Math.PI * 2); g.fill(); }
    if (o.extra) o.extra(g, cx, eyeY);
  });
}
// head geometry constants
const HEAD = { y: 1.10, r: .56, sx: 1.06, sy: 1.0, sz: .96 };
function headPoint(nx, ny, off = 0) {
  // point on head surface from normalized x,y in [-1,1] (x right, y up), pushed out by off
  const nz = Math.sqrt(Math.max(0.02, 1 - nx * nx - ny * ny));
  return [nx * HEAD.r * HEAD.sx + 0, HEAD.y + ny * HEAD.r * HEAD.sy, nz * HEAD.r * HEAD.sz + off];
}
function faceDecal(body, o = {}) {
  const R = HEAD.r + .006;
  const geo = new THREE.SphereGeometry(R, 64, 40, Math.PI / 2 - 1.25, 2.5, Math.PI / 2 - 1.15, 2.3);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: faceTexture(Object.assign({ skin: o.skin }, o)), transparent: true, depthWrite: false }));
  m.scale.set(HEAD.sx, HEAD.sy, HEAD.sz);
  m.position.set(0, HEAD.y, 0);
  m.renderOrder = 2;
  body.add(m);
  return m;
}
// base chibi body: big head, small separate torso, two short legs, posed arms. feet at y=0, face +z
// cfg.arms: [left, right] pose names: 'down' | 'out' | 'up' | 'hug' | 'hold'
function limb(r, len, mat, parent, from, to) {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to);
  const d = new THREE.Vector3().subVectors(b, a);
  const L = d.length();
  const m = mesh(new THREE.CapsuleGeometry(r, Math.max(.01, L), 8, 16), mat, parent, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
}
const ARM_POSE = {
  down: (s) => [[s * .28, .58, .04], [s * .40, .34, .10]],
  out:  (s) => [[s * .28, .58, .04], [s * .56, .56, .10]],
  up:   (s) => [[s * .28, .58, .04], [s * .52, .80, .12]],
  hug:  (s) => [[s * .28, .56, .06], [s * .14, .44, .38]],
  hold: (s) => [[s * .28, .56, .06], [s * .34, .46, .34]],
};
function basePing(cfg) {
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body); g.userData.body = body;
  const col = M(cfg.color);
  const bw = cfg.bodyW ?? 1;
  // plump torso, narrower than the head but chubby
  sph(.32, col, body, 0, .42, .02, 1.0 * bw, 1.05, .86);
  if (cfg.belly !== false) sph(.21, M(cfg.belly || '#fffaf4'), body, 0, .40, .20, 1.0 * bw, 1.05, .42);
  // two short chubby legs with rounded feet
  for (const s of [-1, 1]) {
    limb(.115, .08, cfg.feetColor ? M(cfg.feetColor) : col, body, [s * .13 * bw, .26, .02], [s * .14 * bw, .12, .05]);
    sph(.125, cfg.feetColor ? M(cfg.feetColor) : col, body, s * .145 * bw, .065, .11, 1.0, .58, 1.3);
  }
  if (cfg.tail) {
    const t = sph(.07, M(cfg.tail), body, 0, .36, -.24, .8, .8, 1.2);
  }
  const poses = cfg.arms || ['down', 'down'];
  const arms = [];
  for (let k = 0; k < 2; k++) {
    const s = k === 0 ? -1 : 1;
    const [p0, p1] = (ARM_POSE[poses[k]] || ARM_POSE.down)(s);
    const arm = limb(.085, .1, col, body, p0, p1);
    sph(.092, col, body, p1[0], p1[1], p1[2]);
    arm.userData.hand = p1;
    arms.push(arm);
  }
  g.userData.arms = arms;
  sph(HEAD.r, col, body, 0, HEAD.y, 0, HEAD.sx, HEAD.sy, HEAD.sz);
  if (cfg.face !== null) faceDecal(body, Object.assign({ skin: cfg.color }, cfg.face || {}));
  return { g, body, arms, col };
}
// hair shell over the crown: theta is how far down it goes, tilt rotates it back
function hairCap(body, mat, o = {}) {
  const r = o.r ?? .655;
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 32, 0, Math.PI * 2, 0, Math.PI * (o.theta ?? .55)), mat);
  m.scale.set(o.sx ?? 1.02, o.sy ?? 1.0, o.sz ?? 1.0);
  m.position.set(o.x ?? 0, o.y ?? 1.06, o.z ?? -.03);
  m.rotation.set(o.rx ?? -.5, o.ry ?? 0, o.rz ?? 0);
  m.castShadow = true;
  body.add(m);
  return m;
}
function normalize(g, target = 1.95) {
  g.updateMatrixWorld(true);
  let box = new THREE.Box3().setFromObject(g);
  g.position.y -= box.min.y;
  g.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(g);
  const h0 = Math.max(1e-6, box.max.y - box.min.y);
  g.scale.setScalar(target / h0);
  g.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(g);
  g.position.y -= box.min.y;
  g.updateMatrixWorld(true);
  const b2 = new THREE.Box3().setFromObject(g);
  g.userData.height = b2.max.y - b2.min.y;
  return g;
}
// bow: two loops + knot
function bow(parent, mat, knotMat, x, y, z, s = 1, rz = 0) {
  const b = new THREE.Group(); b.position.set(x, y, z); b.rotation.z = rz; b.scale.setScalar(s); parent.add(b);
  for (const k of [-1, 1]) {
    const loop = sph(.2, mat, b, k * .2, .02, 0, 1.15, .8, .5);
    loop.rotation.z = k * .25;
  }
  sph(.085, knotMat || mat, b, 0, 0, .05, 1, 1, .8);
  return b;
}

// ---------- 02 淘气萌可 ----------
function c02() {
  const { g, body } = basePing({ arms: ['down', 'up'], color: '#f7d64f', belly: '#fffbe0', face: { iris: '#3fd0c8', irisLight: '#7fe8dc', irisDark: '#1f8f9a', mouth: 'smile', lashes: 2 } });
  const blue = M('#3fb4cf'), blueD = M('#2a97b5'), blueL = M('#63cadd'), yel = M('#f9dc55');
  hairCap(body, blue, { theta: .50, rx: -.75, y: 1.10, z: -.04, sx: 1.02 });
  // curly blue hair: rounded curl puffs across the crown, not a smooth cap
  const puffs = [[-.36, 1.48, .16, .20], [-.16, 1.60, .14, .21], [.08, 1.62, .12, .21], [.30, 1.52, .10, .19],
                 [-.44, 1.40, -.06, .18], [-.20, 1.56, -.14, .19], [.06, 1.58, -.16, .19], [.32, 1.46, -.12, .18],
                 [-.10, 1.40, .34, .14], [.14, 1.42, .34, .13]];
  puffs.forEach(([x, y, z, r], i) => sph(r, i % 3 === 1 ? blueL : blue, body, x, y, z, 1.05, .9, .9));
  // big curl swirl on viewer's left, raised and round
  const sp = spiralPts(-.36, 1.40, .44, .24, .02, 1.35, Math.PI * .1, 56);
  body.add(tubeAlong(sp, sp.map((_, i) => .15 * (1 - i / sp.length) + .03), blueD, 72, 16, 1));
  sph(.06, blueL, body, -.36, 1.40, .60);
  // top curl tuft with yellow tip
  body.add(tubeAlong([[-.04, 1.56, .06], [.02, 1.72, .02], [.14, 1.80, -.02]], [.11, .10, .06], blue, 24, 12));
  sph(.09, yel, body, .17, 1.84, -.02, 1, 1.15, .95);
  // side horns: blue tufts with yellow tips sticking out on both sides
  for (const s2 of [-1, 1]) {
    const t = sph(.15, blue, body, s2 * .62, 1.30, .0, 1.45, .8, .8); t.rotation.z = s2 * .45;
    const y2 = sph(.10, yel, body, s2 * .80, 1.40, .0, 1.2, .85, .8); y2.rotation.z = s2 * .45;
  }
  // lollipop
  const lp = new THREE.Group(); body.add(lp); lp.position.set(.62, 1.22, .30); lp.rotation.z = -.25;
  mesh(new THREE.CylinderGeometry(.022, .026, .62, 10), M('#f3ead2'), lp, -.08, -.40, 0).rotation.z = -.15;
  const disk = sph(.30, M('#f6f8ee'), lp, 0, 0, 0, 1, 1, .42);
  mesh(new THREE.TorusGeometry(.285, .035, 10, 40), M('#e3ecdf'), lp, 0, 0, 0);
  const swirlTex = canvasTex(256, 256, (c) => {
    c.fillStyle = '#eef6ea'; c.fillRect(0, 0, 256, 256);
    c.strokeStyle = '#ef5f8c'; c.lineWidth = 26; c.lineCap = 'round';
    c.beginPath();
    for (let i = 0; i <= 120; i++) { const t = i / 120, a = t * Math.PI * 2 * 2.6, r = t * 118; const x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r; if (i === 0) c.moveTo(x, y); else c.lineTo(x, y); }
    c.stroke();
  });
  for (const zz of [.124, -.124]) {
    const d = new THREE.Mesh(new THREE.CircleGeometry(.29, 40), new THREE.MeshStandardMaterial({ map: swirlTex, roughness: .35 }));
    d.position.set(0, 0, zz); d.scale.setScalar(Math.sqrt(1 - (zz / .30) ** 2) * .99); if (zz < 0) d.rotation.y = Math.PI; lp.add(d);
  }
  normalize(g); return g;
}

// ---------- 03 娇娇萌可 ----------
function c03() {
  const { g, body } = basePing({ arms: ['out', 'hold'], color: '#f8ead0', belly: '#fffaf0', face: { iris: '#b8703a', irisLight: '#f0b070', irisDark: '#7a4218', mouth: 'open', lashes: 2 } });
  const bowP = M('#f8a08e'), bowD = M('#ee7f6c'), knot = M('#f6c945'), pig = M('#f08a78');
  // big pink bow on top: two wide rounded loops, tails, yellow knot
  const bw = new THREE.Group(); body.add(bw); bw.position.set(0, 1.70, .02);
  for (const s of [-1, 1]) {
    const loop = sph(.27, bowP, bw, s * .30, .08, 0, 1.25, .95, .45); loop.rotation.z = s * .22;
    const inner = sph(.13, bowD, bw, s * .16, .05, .10, 1.1, .7, .25);
    const tail = sph(.10, bowP, bw, s * .10, -.22, -.02, .7, 1.4, .35); tail.rotation.z = s * .3;
  }
  sph(.12, knot, bw, 0, .02, .12, 1.15, 1.0, .8);
  sph(.055, M('#ffe07a'), bw, -.05, .07, .20);
  // pigtails: thin strands hanging down beside the head, ending in hearts
  for (const s of [-1, 1]) {
    body.add(tubeAlong([[s * .34, 1.54, .0], [s * .56, 1.52, .0], [s * .76, 1.40, .02], [s * .88, 1.20, .02], [s * .90, 1.04, .02]], [.12, .13, .125, .11, .09], pig, 40, 14, .9));
    const h = mesh(heartSolid(.24, .10), pig, body, s * .91, .90, .02); h.rotation.z = s * .15;
  }
  // small hair tuft on forehead
  sph(.09, M('#f3dcb0'), body, -.06, 1.50, .42, 1.4, .55, .5);
  // heart wand
  const wd = new THREE.Group(); body.add(wd); wd.position.set(.46, .60, .36); wd.rotation.z = -.35;
  mesh(new THREE.CylinderGeometry(.018, .018, .40, 8), M('#f6c945'), wd, 0, -.16, 0);
  mesh(heartSolid(.22, .06), M('#f7c83a'), wd, 0, .14, 0);
  normalize(g); return g;
}

// ---------- 04 乖乖萌可 ----------
function c04() {
  const { g, body, arms } = basePing({ arms: ['hug', 'hug'], color: '#f8ecd2', belly: '#fffaf0', face: { closed: true, mouth: 'small', lashes: false } });
  const white = M('#f2efe8'), pink = M('#ef6aa0'), pinkD = M('#d94f86');
  // side curls: white fluffy puff with pink curl sticking out
  for (const s of [-1, 1]) {
    sph(.15, white, body, s * .50, 1.40, -.02, 1, 1.1, .9);
    sph(.09, white, body, s * .42, 1.52, -.02);
    const cp = [];
    for (let k = 0; k <= 30; k++) { const t = k / 30, a = t * Math.PI * 1.1, r = .12; cp.push([s * (.62 + Math.sin(a) * r), 1.46 + (1 - Math.cos(a)) * r * .9, -.02]); }
    body.add(tubeAlong(cp, cp.map((_, k) => .06 * (1 - k / cp.length) + .025), pink, 36, 12));
  }
  // top curl tuft
  body.add(tubeAlong([[-.02, 1.60, .08], [0, 1.70, .04], [.08, 1.72, .0], [.12, 1.64, .0]], [.055, .065, .055, .02], M('#fdf4b8'), 24, 12));
  // forehead tuft
  body.add(tubeAlong([[-.08, 1.50, .30], [0, 1.56, .36], [.08, 1.48, .38]], [.05, .06, .02], M('#fdf4b8'), 16, 10));
  // pink watering can hugged in front, tilted
  const wc = new THREE.Group(); body.add(wc); wc.position.set(.16, .46, .62); wc.rotation.z = -.35; wc.rotation.x = .15;
  const can = mesh(new THREE.CylinderGeometry(.24, .22, .34, 36), pinkD, wc, 0, 0, 0);
  const top = mesh(new THREE.SphereGeometry(.235, 32, 20), pink, wc, 0, .17, 0); top.scale.set(1, .75, 1);
  sph(.07, pinkD, wc, 0, .33, 0, 1, .7, 1);
  // spout going to viewer's left-up
  const sp = mesh(new THREE.CylinderGeometry(.045, .075, .34, 16), pink, wc, -.26, .18, 0); sp.rotation.z = .95;
  const head = mesh(new THREE.CylinderGeometry(.09, .075, .05, 16), pinkD, wc, -.41, .29, 0); head.rotation.z = .95;
  // handle on the right
  const hd = mesh(new THREE.TorusGeometry(.13, .035, 10, 28, Math.PI * 1.1), pink, wc, .25, .04, 0); hd.rotation.z = -Math.PI * .55;
  // little tail behind on viewer's left
  const tl = sph(.08, pink, body, -.46, .30, -.30, .7, 1.3, .6); tl.rotation.z = .6;
  normalize(g); return g;
}

// ---------- 05 正正萌可 ----------
function c05() {
  const { g, body } = basePing({ arms: ['down', 'down'], color: '#a9d6ee', belly: '#f4fbff', face: { iris: '#3cc878', irisLight: '#9cf0b8', irisDark: '#1f8a4c', mouth: 'cat', nose: true, noseColor: '#e8a0b0' } });
  const blue = M('#2f9fd0'), white = M('#f8faf8');
  // cat ears
  for (const s of [-1, 1]) {
    const ear = sph(.22, blue, body, s * .40, 1.66, -.06, .72, 1.6, .42); ear.rotation.z = s * -.30;
    const inn = sph(.12, M('#7fc4e6'), body, s * .40, 1.66, .02, .6, 1.5, .25); inn.rotation.z = s * -.30;
  }
  // big white fluffy cloud hair
  const puffs = [[-.30, 1.62, .16, .20], [-.14, 1.74, .18, .22], [.08, 1.76, .18, .22], [.28, 1.64, .16, .19],
                 [-.22, 1.60, .34, .16], [0, 1.64, .38, .18], [.20, 1.60, .34, .16], [-.02, 1.70, .06, .24], [.16, 1.50, .40, .12], [-.18, 1.50, .40, .12]];
  for (const [x, y, z, r] of puffs) sph(r, white, body, x, y, z, 1.05, .95, .85);
  // blue side hair framing face
  for (const s of [-1, 1]) {
    body.add(tubeAlong([[s * .56, 1.40, .08], [s * .66, 1.12, .10], [s * .64, .84, .10], [s * .56, .68, .08]], [.10, .13, .11, .03], blue, 30, 12, .7));
  }
  hairCap(body, M('#bfe2f2'), { theta: .40, rx: -.75, y: 1.08 });
  // round glasses
  const gm = M('#2b5f8a', { roughness: .3 });
  for (const s of [-1, 1]) mesh(new THREE.TorusGeometry(.19, .018, 10, 36), gm, body, s * .21, 1.00, .585);
  mesh(new THREE.CylinderGeometry(.014, .014, .08, 8), gm, body, 0, 1.02, .60).rotation.z = Math.PI / 2;
  // blue book at the side
  const bk = new THREE.Group(); body.add(bk); bk.position.set(.50, .36, .16); bk.rotation.z = -.1;
  mesh(new THREE.BoxGeometry(.16, .28, .22), M('#2f7fd0'), bk, 0, 0, 0);
  mesh(new THREE.BoxGeometry(.13, .24, .19), M('#eaf4fb'), bk, .03, 0, .0);
  // collar + emblem
  const col = mesh(new THREE.TorusGeometry(.24, .035, 10, 32), M('#1f5fa8'), body, 0, .64, .02); col.rotation.x = Math.PI / 2;
  mesh(starSolid(.16, .03), M('#f2c43a'), body, 0, .40, .46);
  normalize(g); return g;
}

// ---------- 06 美美萌可 ----------
function c06() {
  const { g, body, arms } = basePing({ arms: ['hold', 'up'], color: '#fbeec2', belly: '#fffbe8', face: { wink: true, winkSide: 1, iris: '#3a5fc0', irisLight: '#7a9cf0', irisDark: '#1e3278', mouth: 'open', lashes: 2 } });
  const gold = M('#f2c41e'), goldL = M('#fadc55'), goldD = M('#d9a40e');
  hairCap(body, gold, { theta: .50, rx: -.95, y: 1.10, z: -.08, sx: 1.05 });
  // swept big top wave
  sph(.34, goldL, body, .10, 1.50, -.06, 1.35, .75, 1.0);
  sph(.22, gold, body, -.30, 1.46, .02, 1.1, .8, .9);
  // long wavy locks on both sides down to the shoulders
  for (const s of [-1, 1]) {
    body.add(tubeAlong([[s * .40, 1.46, -.02], [s * .66, 1.30, .02], [s * .74, 1.02, .04], [s * .66, .76, .04], [s * .76, .52, .0], [s * .66, .40, -.02]], [.16, .19, .18, .16, .13, .04], s < 0 ? gold : goldL, 56, 14, .7));
    body.add(tubeAlong([[s * .70, .80, .10], [s * .62, .62, .12], [s * .70, .50, .08]], [.06, .05, .02], goldD, 20, 10, .7));
  }
  // bangs sweeping to the side
  body.add(tubeAlong([[-.30, 1.52, .30], [-.05, 1.56, .42], [.24, 1.46, .46], [.42, 1.30, .40]], [.10, .13, .11, .03], goldL, 36, 12, .55));
  // crown
  const cr = new THREE.Group(); body.add(cr); cr.position.set(-.10, 1.74, .10);
  mesh(new THREE.CylinderGeometry(.09, .11, .05, 14), M('#f6d24a', { metalness: .3, roughness: .3 }), cr, 0, 0, 0);
  for (let i = -1; i <= 1; i++) mesh(new THREE.ConeGeometry(.028, .12, 8), M('#f6d24a', { metalness: .3 }), cr, i * .07, .08, 0);
  sph(.025, M('#f06a9a'), cr, 0, .05, .10);
  // lipstick
  const lp = new THREE.Group(); body.add(lp); lp.position.set(-.46, .74, .46); lp.rotation.z = .35;
  mesh(new THREE.CylinderGeometry(.05, .055, .20, 14), M('#f06aa0'), lp, 0, -.06, 0);
  mesh(new THREE.CylinderGeometry(.046, .046, .04, 14), M('#f6d24a'), lp, 0, .06, 0);
  mesh(new THREE.CylinderGeometry(.038, .03, .09, 14), M('#ff8ab8'), lp, 0, .125, 0);
  // pink choker with heart
  const ch = mesh(new THREE.TorusGeometry(.20, .02, 8, 28), M('#f06aa0'), body, 0, .62, .04); ch.rotation.x = Math.PI / 2;
  mesh(heartSolid(.08, .02), M('#f06aa0'), body, 0, .56, .30);
  normalize(g); return g;
}

// ---------- 07 贪贪萌可 ----------
function c07() {
  const { g, body } = basePing({ arms: ['down', 'hold'], color: '#f3dcc0', belly: '#fffaf0', face: { iris: '#d8a030', irisLight: '#f8dc78', irisDark: '#9a6a14', mouth: 'small', lashes: 2 } });
  const org = M('#f09a3e'), orgD = M('#e07a28'), cream = M('#f4dcc0'), red = M('#e8453a');
  // orange hair like a big bow: two large loops, red heart in the middle
  for (const s of [-1, 1]) {
    const a = sph(.24, org, body, s * .24, 1.66, .06, 1.3, .85, .8); a.rotation.z = s * .25;
    const b = sph(.18, orgD, body, s * .12, 1.60, .20, 1.0, .8, .6);
    const c = sph(.15, org, body, s * .50, 1.52, .02, 1.0, 1.0, .8);
    sph(.11, orgD, body, s * .56, 1.34, .12, .9, 1.1, .7);
  }
  const hh = mesh(heartSolid(.22, .08), red, body, 0, 1.66, .26);
  // cream ears at the sides
  for (const s of [-1, 1]) { const e = sph(.13, cream, body, s * .60, 1.52, -.14, 1.2, .75, .5); e.rotation.z = s * -.6; }
  // orange collar with pendant
  const cl = mesh(new THREE.TorusGeometry(.20, .035, 8, 28), orgD, body, 0, .62, .04); cl.rotation.x = Math.PI / 2;
  sph(.045, M('#f6e6a0'), body, 0, .56, .30);
  // basket
  const bk = new THREE.Group(); body.add(bk); bk.position.set(.52, .30, .30);
  mesh(new THREE.CylinderGeometry(.18, .15, .20, 20), M('#a8703a'), bk, 0, 0, 0);
  mesh(new THREE.CylinderGeometry(.185, .185, .07, 20), M('#f4efe6'), bk, 0, .08, 0);
  mesh(new THREE.TorusGeometry(.14, .018, 8, 24, Math.PI), M('#8a5828'), bk, 0, .11, 0);
  normalize(g); return g;
}

// ---------- 08 八卦萌可 ----------
function c08() {
  const { g, body } = basePing({ arms: ['up', 'hold'], color: '#a9cdea', belly: '#f6fbfe', face: { iris: '#d8a020', irisLight: '#f6d860', irisDark: '#8a6010', mouth: 'open', lashes: 2 } });
  const blue = M('#4f86cc'), blueL = M('#93bce4'), blueD = M('#3a6cb0');
  hairCap(body, blueL, { theta: .55, rx: -.6, y: 1.08 });
  // large swept hair locks on top, like petals leaning back and outward
  for (const s of [-1, 1]) {
    const t = sph(.20, blue, body, s * .28, 1.70, -.06, .75, 1.45, .6); t.rotation.z = s * -.45;
    const t2 = sph(.15, blueD, body, s * .48, 1.56, -.10, .7, 1.3, .6); t2.rotation.z = s * -.7;
  }
  const mid = sph(.16, blue, body, 0, 1.70, -.08, .8, 1.3, .6);
  // front sweep curl on viewer's left
  body.add(tubeAlong([[.10, 1.56, .34], [-.16, 1.54, .42], [-.40, 1.40, .44], [-.46, 1.24, .44], [-.34, 1.18, .46], [-.28, 1.26, .48]], [.10, .11, .10, .08, .05, .02], blueL, 48, 12, .6));
  // side hair
  for (const s of [-1, 1]) {
    body.add(tubeAlong([[s * .54, 1.36, .08], [s * .64, 1.12, .14], [s * .58, .92, .22], [s * .48, .84, .30]], [.10, .12, .10, .03], blue, 32, 12, .7));
  }
  // yellow glasses
  const gm = M('#f2c230', { roughness: .3 });
  for (const s of [-1, 1]) mesh(new THREE.TorusGeometry(.185, .016, 10, 36), gm, body, s * .21, 1.00, .585);
  mesh(new THREE.CylinderGeometry(.012, .012, .07, 8), gm, body, 0, 1.02, .60).rotation.z = Math.PI / 2;
  // red megaphone
  const mp = new THREE.Group(); body.add(mp); mp.position.set(.56, .70, .34); mp.rotation.z = -Math.PI / 2 - .3;
  mesh(new THREE.CylinderGeometry(.16, .06, .24, 24, 1, true), M('#e0303a', { side: THREE.DoubleSide }), mp, 0, .08, 0);
  sph(.055, M('#c0202a'), mp, 0, -.06, 0, 1, 1.2, 1);
  normalize(g); return g;
}

// ---------- 09 玩具萌可 ----------
function c09() {
  const { g, body } = basePing({ arms: ['hold', 'down'], color: '#bfe0cc', belly: '#f4fbf6', face: { iris: '#4a5cc8', irisLight: '#8a9cf0', irisDark: '#28307e', mouth: 'smile', lashes: 2 } });
  const hatO = M('#f2a03a'), hatY = M('#f8c83a'), blue = M('#4fb8d8'), blueD = M('#3a9cc0');
  // orange cap with rounded ear lobes on both top sides
  sph(.40, hatO, body, 0, 1.46, -.02, 1.15, .72, 1.0);
  for (const s of [-1, 1]) {
    sph(.14, hatO, body, s * .40, 1.62, -.02, .9, 1.05, .8);
    sph(.07, hatY, body, s * .40, 1.64, .08, .8, .9, .3);
  }
  const st = mesh(starSolid(.14, .03), M('#ffd85a'), body, 0, 1.58, .38);
  // blue fringe band under the hat
  body.add(tubeAlong([[-.50, 1.38, .26], [-.24, 1.40, .46], [.10, 1.40, .50], [.40, 1.38, .34], [.52, 1.34, .20]], [.08, .10, .10, .08, .05], blue, 36, 12, .55));
  for (const s of [-1, 1]) sph(.09, blueD, body, s * .50, 1.36, .24);
  // blue side hair, hanging with curled ends
  for (const s of [-1, 1]) {
    body.add(tubeAlong([[s * .58, 1.34, .04], [s * .66, 1.08, .06], [s * .62, .84, .06], [s * .54, .72, .06]], [.10, .12, .10, .04], blue, 30, 12, .7));
  }
  // yo-yo
  const yy = new THREE.Group(); body.add(yy); yy.position.set(-.50, .34, .32);
  const d = mesh(new THREE.CylinderGeometry(.12, .12, .07, 24), M('#f6c23a'), yy, 0, 0, 0); d.rotation.x = Math.PI / 2;
  const d2 = mesh(new THREE.CylinderGeometry(.07, .07, .075, 20), M('#f08a3a'), yy, 0, 0, 0); d2.rotation.x = Math.PI / 2;
  body.add(tubeAlong([[-.44, .80, .32], [-.48, .58, .34], [-.50, .46, .32]], .008, M('#f4f0e0'), 12, 6));
  normalize(g); return g;
}

// ---------- 10 唱唱萌可 ----------
function c10() {
  const { g, body } = basePing({ arms: ['down', 'hold'], color: '#e0b8d6', belly: '#fdf0f8', face: { iris: '#6a3a60', irisLight: '#b07090', irisDark: '#3a1a38', mouth: 'open', lashes: 2 } });
  const pur = M('#a45ca4'), purL = M('#be80bc'), purD = M('#86448a');
  hairCap(body, purL, { theta: .5, rx: -.7, y: 1.08 });
  // big curled twin tails high on the head, curling outward and down
  for (const s of [-1, 1]) {
    sph(.22, pur, body, s * .28, 1.66, -.04, 1.1, 1.0, .9);
    body.add(tubeAlong([[s * .36, 1.74, -.02], [s * .60, 1.78, -.02], [s * .78, 1.64, .0], [s * .76, 1.46, .02], [s * .60, 1.44, .04], [s * .56, 1.56, .04]], [.15, .17, .15, .12, .08, .03], purL, 56, 14, .85));
    sph(.06, M('#f6e05a'), body, s * .20, 1.56, .18);
  }
  // music note on top
  {
    const nt = new THREE.Group(); body.add(nt); nt.position.set(.0, 1.82, .14);
    const hd = sph(.065, M('#f6e05a'), nt, 0, 0, 0, 1.3, .9, .6); hd.rotation.z = -.4;
    mesh(new THREE.CylinderGeometry(.014, .014, .22, 8), M('#f6e05a'), nt, .08, .10, 0);
    const fl = mesh(new THREE.BoxGeometry(.10, .04, .02), M('#f6e05a'), nt, .12, .20, 0); fl.rotation.z = -.3;
  }
  // scalloped bangs
  for (let i = -2; i <= 2; i++) sph(.11, i % 2 ? purD : pur, body, i * .16, 1.44 - Math.abs(i) * .015, .44, .9, 1.05, .5);
  // microphone
  const mc = new THREE.Group(); body.add(mc); mc.position.set(-.30, .58, .46); mc.rotation.z = .4;
  mesh(new THREE.CylinderGeometry(.035, .04, .24, 12), M('#f6d24a'), mc, 0, -.08, 0);
  sph(.08, M('#f8e27a'), mc, 0, .09, 0);
  // gold emblem
  mesh(starSolid(.14, .02), M('#f2c43a'), body, 0, .36, .42);
  normalize(g); return g;
}

// ---------- 11 黏黏萌可 ----------
function c11() {
  const { g, body } = basePing({ arms: ['down', 'hold'], color: '#f2e6a8', belly: '#fffbe6', face: { iris: '#c8901a', irisLight: '#f6d050', irisDark: '#7a5408', mouth: 'open', lashes: 2 } });
  const grn = M('#8cc82a'), grnL = M('#b4e040'), yel = M('#f4e22a'), grnD = M('#6aa81e');
  hairCap(body, grn, { theta: .58, rx: -.5, y: 1.08, sx: 1.04 });
  // yellow stripe over the top
  body.add(tubeAlong([[.10, 1.30, -.50], [.12, 1.62, -.10], [.10, 1.52, .30], [.06, 1.36, .50]], [.06, .08, .08, .04], yel, 30, 10, .5));
  // bangs with a yellow streak
  body.add(tubeAlong([[-.40, 1.40, .36], [-.16, 1.46, .48], [.10, 1.40, .50], [.30, 1.30, .46]], [.08, .10, .09, .03], grnL, 30, 12, .5));
  body.add(tubeAlong([[.02, 1.60, .20], [.04, 1.48, .40], [.02, 1.34, .50]], [.05, .05, .02], yel, 20, 10, .5));
  // side hair hanging, green with lighter tips
  for (const s of [-1, 1]) {
    body.add(tubeAlong([[s * .56, 1.34, .10], [s * .62, 1.10, .16], [s * .60, .86, .14]], [.08, .09, .04], grnD, 24, 12, .7));
  }
  // yellow bow on viewer's left
  const bw = bow(body, yel, M('#f8ee70'), -.46, 1.50, .10, .9, .3);
  // glue stick
  const gs = new THREE.Group(); body.add(gs); gs.position.set(.50, .52, .34); gs.rotation.z = -.15;
  mesh(new THREE.CylinderGeometry(.13, .13, .46, 24), M('#f4f0d8'), gs, 0, .12, 0);
  mesh(new THREE.CylinderGeometry(.135, .135, .30, 24), grnL, gs, 0, -.02, 0);
  mesh(new THREE.CylinderGeometry(.12, .12, .06, 24), M('#ffffff'), gs, 0, .36, 0);
  const lf = mesh(starSolid(.12, .02, 6, .5), yel, gs, 0, -.02, .135);
  normalize(g); return g;
}

// ---------- 12 宝宝萌可 ----------
function c12() {
  const { g, body } = basePing({ arms: ['hug', 'hug'], color: '#fbefea', belly: '#fffaf6', face: { iris: '#e0407a', irisLight: '#ff8ab4', irisDark: '#8a1a48', mouth: 'open', lashes: 2 } });
  const pink = M('#f4a0bc'), pinkD = M('#e880a4'), mint = M('#bfe0c6'), bead = M('#8ccf7a'), white = M('#fbfbf8');
  // big pink ears
  for (const s of [-1, 1]) {
    sph(.22, pink, body, s * .58, 1.46, -.06, .9, 1.25, .5);
    sph(.12, pinkD, body, s * .58, 1.44, .04, .8, 1.1, .25);
  }
  // mint hair cap with scalloped fringe
  hairCap(body, mint, { theta: .46, rx: -.75, y: 1.08, z: -.02 });
  for (let i = -3; i <= 3; i++) sph(.09, mint, body, i * .14, 1.44 - Math.abs(i) * .012, .44 - Math.abs(i) * .03, 1, .9, .6);
  // headband of green beads
  for (let i = -4; i <= 4; i++) {
    const a = i * .27;
    sph(.042, bead, body, Math.sin(a) * .58, 1.40 + Math.cos(a) * .20, Math.cos(a) * .46 - .02);
  }
  // walker: white round tray at chest, pink lower ring, legs and wheels
  const tray = mesh(new THREE.CylinderGeometry(.58, .58, .09, 48), white, body, 0, .58, .10); tray.scale.set(1.05, 1, .95);
  const trayTop = mesh(new THREE.TorusGeometry(.56, .035, 10, 48), M('#f0f0ec'), body, 0, .625, .10); trayTop.rotation.x = Math.PI / 2; trayTop.scale.set(1.05, .95, 1);
  // tray decorations: yellow flowers
  for (const [x, z] of [[-.40, .40], [.36, .44], [.10, .60]]) {
    for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; sph(.035, M('#f6d24a'), body, x + Math.cos(a) * .04, .632, z + Math.sin(a) * .04); }
    sph(.02, M('#f08a3a'), body, x, .64, z);
  }
  const ring = mesh(new THREE.TorusGeometry(.56, .045, 12, 48), pink, body, 0, .16, .06); ring.rotation.x = Math.PI / 2; ring.scale.set(1.05, .95, 1);
  for (const s of [-1, 1]) {
    mesh(new THREE.CylinderGeometry(.02, .02, .38, 8), M('#d8d0dc'), body, s * .46, .36, .40);
    sph(.055, M('#b8b0c4'), body, s * .46, .06, .42, 1, 1, .6);
  }
  // yellow rattle on the tray
  const rt = new THREE.Group(); body.add(rt); rt.position.set(-.24, .72, .50);
  mesh(new THREE.TorusGeometry(.07, .02, 8, 20), M('#f6d24a'), rt, 0, 0, 0);
  sph(.035, M('#f6a83a'), rt, 0, 0, .02);
  normalize(g); return g;
}

// ---------- 13 迷糊萌可 ----------
function c13() {
  const { g, body } = basePing({ arms: ['hug', 'hold'], color: '#f6e2cf', belly: '#fff8f0', face: { sleepy: true, iris: '#b8783a', irisDark: '#7a4a1c', mouth: 'small', lashes: false } });
  const org = M('#f2a83a'), orgL = M('#f6bc52'), yel = M('#f6d24a');
  // plump round orange curl on top, a thick swirl facing the front
  const curl = new THREE.Group(); body.add(curl); curl.position.set(.02, 1.72, .12);
  sph(.20, org, curl, 0, 0, 0, 1, .95, .8);
  const sp2 = spiralPts(.0, .0, .0, .15, .02, 1.15, Math.PI * .35, 48);
  curl.add(tubeAlong(sp2.map(p => [p[0], p[1], .14]), sp2.map(() => .028), M('#d9821e'), 48, 10, 1));
  sph(.06, orgL, curl, -.06, .07, .13);
  body.add(tubeAlong([[-.02, 1.50, .08], [.0, 1.62, .10]], [.10, .11], orgL, 10, 12, 1));
  // yellow side puff on viewer's left
  sph(.17, yel, body, -.56, 1.30, -.02, 1, 1.15, .8);
  // plump striped bread roll held in front, facing the camera
  const pw = new THREE.Group(); body.add(pw); pw.position.set(.22, .36, .62); pw.rotation.z = -.55;
  sph(.23, M('#f3c77e'), pw, 0, 0, 0, 1.0, 1.08, 1.0);
  sph(.07, M('#fbe0a8'), pw, -.08, .08, .19, 1.2, .8, .4);
  for (let i = 0; i < 3; i++) {
    const yy = -.12 + i * .12; const rr = Math.sqrt(Math.max(.01, 1 - (yy / (.23 * 1.08)) ** 2)) * .23;
    const bd = mesh(new THREE.TorusGeometry(rr + .004, .032, 10, 36), i % 2 ? M('#d8702a') : M('#e8a040'), pw, 0, yy, 0);
    bd.rotation.x = Math.PI / 2; bd.scale.set(1, 1.05, 1);
  }
  // small yellow bead on a string at the side
  sph(.03, yel, body, -.40, .46, .30);
  normalize(g); return g;
}

// ---------- 14 画画萌可 ----------
function c14() {
  const { g, body } = basePing({ arms: ['hold', 'hold'], color: '#f8f2e4', belly: '#fffdf6', face: { iris: '#c0306a', irisLight: '#f0709a', irisDark: '#6a1440', mouth: 'open', lashes: 2 } });
  const blue = M('#5b79b3'), blueL = M('#7f97c8'), navy = M('#0c2a6a');
  hairCap(body, blue, { theta: .56, rx: -.55, y: 1.08 });
  // side hair, curled outward at the ends like the reference
  for (const s of [-1, 1]) {
    body.add(tubeAlong([[s * .50, 1.44, .02], [s * .66, 1.26, .06], [s * .68, 1.00, .10], [s * .60, .82, .14], [s * .48, .80, .18], [s * .46, .90, .18]], [.11, .14, .13, .10, .07, .025], blueL, 52, 12, .75));
  }
  // bangs with a small side sweep
  body.add(tubeAlong([[-.34, 1.42, .40], [-.08, 1.48, .50], [.18, 1.44, .48], [.38, 1.34, .40]], [.08, .10, .09, .04], blue, 30, 12, .5));
  // navy beret tilted to viewer's right
  const br = new THREE.Group(); body.add(br); br.position.set(.10, 1.58, -.02); br.rotation.z = -.30;
  sph(.40, navy, br, 0, 0, 0, 1.25, .36, 1.05);
  sph(.05, navy, br, .10, .15, 0);
  // paintbrush
  const pb = new THREE.Group(); body.add(pb); pb.position.set(.46, .46, .36); pb.rotation.z = -.8;
  mesh(new THREE.CylinderGeometry(.028, .032, .40, 10), M('#8a5a3a'), pb, 0, -.06, 0);
  mesh(new THREE.CylinderGeometry(.032, .032, .06, 10), M('#d0d0d8'), pb, 0, .17, 0);
  mesh(new THREE.ConeGeometry(.038, .13, 10), M('#8a3ab0'), pb, 0, .26, 0);
  normalize(g); return g;
}

// ---------- 15 聪明萌可 ----------
function c15() {
  const { g, body } = basePing({ arms: ['down', 'down'], color: '#d8cbe2', belly: '#f8f4fb', face: { iris: '#5a4aa8', irisLight: '#9a8ae0', irisDark: '#2a2060', mouth: 'smile', lashes: 2 } });
  const pur = M('#a884bc'), purL = M('#c2a4d2'), purD = M('#8a66a4'), navy = M('#1e2258');
  // curly purple hair: ring of curls across the top and down the sides
  const curls = [[-.40, 1.50, .16], [-.26, 1.62, .18], [-.08, 1.68, .20], [.10, 1.66, .20], [.28, 1.58, .18], [.44, 1.46, .14],
                 [-.52, 1.34, .10], [.56, 1.30, .08], [-.58, 1.16, .06], [.60, 1.12, .04]];
  curls.forEach(([x, y, z], i) => {
    sph(.14, i % 2 ? purL : pur, body, x, y, z, 1.05, .95, .8);
    const c = spiralPts(x, y, z + .11, .07, .01, 1.1, 0, 24);
    body.add(tubeAlong(c, .022, purD, 24, 8));
  });
  // graduation cap tilted, sitting behind the curls
  const cap = new THREE.Group(); body.add(cap); cap.position.set(.16, 1.74, -.16); cap.rotation.z = -.30; cap.rotation.x = -.15;
  mesh(new THREE.BoxGeometry(.62, .06, .56), navy, cap, 0, .06, 0);
  mesh(new THREE.CylinderGeometry(.20, .24, .16, 20), navy, cap, 0, -.04, 0);
  sph(.035, M('#f2c43a'), cap, 0, .10, 0);
  body.add(tubeAlong([[.16, 1.84, -.14], [.46, 1.74, -.06], [.52, 1.52, .0]], .012, M('#f2c43a'), 16, 6));
  // round glasses
  const gm = M('#5a5a88', { roughness: .3 });
  for (const s of [-1, 1]) mesh(new THREE.TorusGeometry(.19, .016, 10, 36), gm, body, s * .21, 1.00, .588);
  mesh(new THREE.CylinderGeometry(.012, .012, .07, 8), gm, body, 0, 1.02, .60).rotation.z = Math.PI / 2;
  // open book held in front
  const bk = new THREE.Group(); body.add(bk); bk.position.set(-.06, .40, .48); bk.rotation.x = -.3;
  for (const s of [-1, 1]) {
    const pg = mesh(new THREE.BoxGeometry(.20, .16, .025), M('#f8f6fc'), bk, s * .10, 0, .01); pg.rotation.y = s * -.35;
    const cv = mesh(new THREE.BoxGeometry(.21, .17, .015), pur, bk, s * .10, 0, -.012); cv.rotation.y = s * -.35;
  }
  normalize(g); return g;
}

// ---------- 16 赛赛萌可 ----------
function c16() {
  const { g, body, arms } = basePing({ arms: ['down', 'hold'], color: '#e8a8c4', belly: '#fbe4ee', face: { iris: '#5a3aa0', irisLight: '#9a78e0', irisDark: '#2c1a58', mouth: 'open', lashes: 2 } });
  const pink = M('#f26aac'), pinkD = M('#e04a92'), teal = M('#4cc4c8');
  hairCap(body, pinkD, { theta: .5, rx: -.7, y: 1.10 });
  // spiky pink hair: separate pointed locks standing up
  const spikes = [[-.46, 1.50, .10, .7], [-.28, 1.64, .12, .35], [-.08, 1.72, .10, .1], [.12, 1.72, .10, -.1], [.32, 1.64, .12, -.35], [.50, 1.50, .10, -.7],
                  [-.36, 1.54, .30, .4], [-.16, 1.62, .34, .2], [.06, 1.64, .34, -.1], [.26, 1.58, .32, -.3]];
  spikes.forEach(([x, y, z, rz], i) => {
    const c = mesh(new THREE.ConeGeometry(.11, .34, 14), i % 2 ? pink : pinkD, body, x, y, z);
    c.rotation.z = rz; c.scale.set(1, 1, .75);
  });
  for (const s of [-1, 1]) { const t = sph(.12, pink, body, s * .62, 1.28, .02, .8, 1.1, .8); }
  // teal headband high on the forehead
  const hb = mesh(new THREE.TorusGeometry(.64, .035, 10, 48), teal, body, 0, 1.40, .0); hb.rotation.x = Math.PI / 2 + .12; hb.scale.set(1.0, 1, .97);
  // flag
  const fl = new THREE.Group(); body.add(fl); fl.position.set(.56, .50, .30);
  mesh(new THREE.CylinderGeometry(.015, .015, .56, 8), M('#f2c43a'), fl, 0, .05, 0);
  const flag = mesh(new THREE.ConeGeometry(.09, .26, 3), M('#f06aa8'), fl, .13, .26, 0); flag.rotation.z = -Math.PI / 2;
  normalize(g); return g;
}

// ---------- 17 否否萌可 ----------
function c17() {
  const { g, body } = basePing({ arms: ['hold', 'hold'], color: '#8fd0d8', belly: '#f2fbfc', face: { iris: '#3a6ad0', irisLight: '#7aa0f0', irisDark: '#1e3a80', mouth: 'small', lashes: 2 } });
  const pink = M('#ee3a86'), pinkD = M('#d0246e');
  // pink flame-like hair tuft swept up
  const t1 = sph(.20, pink, body, -.02, 1.60, .06, .9, 1.35, .7); t1.rotation.z = .35;
  const t2 = sph(.14, pinkD, body, .18, 1.56, .04, .8, 1.3, .65); t2.rotation.z = -.45;
  const t3 = sph(.12, pink, body, -.20, 1.54, .08, .8, 1.2, .65); t3.rotation.z = .6;
  sph(.10, pinkD, body, .04, 1.46, .30, 1.4, .6, .5);
  // sign with red X
  const sg = new THREE.Group(); body.add(sg); sg.position.set(.52, .62, .30);
  mesh(new THREE.CylinderGeometry(.018, .018, .22, 8), M('#e8e8ee'), sg, -.06, -.16, 0).rotation.z = .6;
  const disc = mesh(new THREE.CylinderGeometry(.19, .19, .03, 32), M('#f8f8fa'), sg, 0, 0, 0); disc.rotation.x = Math.PI / 2;
  mesh(new THREE.TorusGeometry(.19, .012, 8, 32), M('#d8d8e0'), sg, 0, 0, .0);
  for (const r of [Math.PI / 4, -Math.PI / 4]) { const b = mesh(new THREE.BoxGeometry(.24, .045, .02), M('#e0303a'), sg, 0, 0, .025); b.rotation.z = r; }
  normalize(g); return g;
}

// ---------- 18 妒妒萌可 ----------
function c18() {
  const { g, body } = basePing({ arms: ['hold', 'down'], color: '#ecc6de', belly: '#fbf0f8', face: { iris: '#7a3aa0', irisLight: '#b070d8', irisDark: '#3e1860', mouth: 'smirk', lashes: 2, brow: 'angry', browColor: '#6a3a70' } });
  const pur = M('#a8489a'), purL = M('#c060b0'), purD = M('#7e2f78');
  hairCap(body, pur, { theta: .5, rx: -.75, y: 1.10 });
  // hair swept up and over to viewer's right, with a curl on top
  sph(.26, purL, body, .04, 1.58, .02, 1.5, .6, .9);
  body.add(tubeAlong([[-.30, 1.52, .10], [-.10, 1.66, .10], [.18, 1.70, .06], [.44, 1.60, .02]], [.10, .14, .15, .06], purL, 36, 12, .6));
  // long side lock on viewer's right, falling and curling inward
  body.add(tubeAlong([[.34, 1.60, -.02], [.58, 1.50, .0], [.72, 1.24, .02], [.72, .96, .04], [.64, .78, .04], [.52, .80, .06]], [.16, .19, .18, .16, .11, .03], pur, 60, 14, .7));
  body.add(tubeAlong([[.62, .86, .08], [.56, .96, .10]], [.05, .02], purD, 10, 10));
  // left side shorter
  body.add(tubeAlong([[-.42, 1.46, .02], [-.58, 1.26, .06], [-.58, 1.04, .08]], [.10, .11, .04], purD, 24, 12, .7));
  // bang sweeping across forehead
  body.add(tubeAlong([[-.36, 1.38, .42], [-.10, 1.50, .48], [.18, 1.50, .46], [.40, 1.38, .36]], [.07, .11, .10, .03], purL, 36, 12, .5));
  // palette
  const pl = new THREE.Group(); body.add(pl); pl.position.set(-.30, .50, .48); pl.rotation.z = .2;
  sph(.17, M('#b8b0b8'), pl, 0, 0, 0, 1.25, .9, .25);
  ['#f05a5a', '#f6c23a', '#5ac07a', '#4a8ae0'].forEach((c, i) => sph(.035, M(c), pl, -.10 + i * .065, .05 - (i % 2) * .08, .05));
  normalize(g); return g;
}

// ---------- 19 勇气萌可 ----------
function c19() {
  const { g, body } = basePing({ arms: ['hold', 'down'], color: '#fbea78', belly: '#fffbe0', face: { iris: '#5a3aa0', irisLight: '#9070d8', irisDark: '#2c1a58', mouth: 'open', lashes: 2 } });
  const mane = M('#f2a828'), maneD = M('#e08a14'), yel = M('#f8dc40');
  // lion mane: ring of rounded tufts around the head
  const N = 9;
  for (let i = 0; i < N; i++) {
    const a = Math.PI * (0.08 + 0.84 * i / (N - 1));
    const x = -Math.cos(a) * .62, y = 1.06 + Math.sin(a) * .60;
    const t = sph(.17, i % 2 ? mane : maneD, body, x, y, -.06, 1, 1.15, .7);
    t.rotation.z = a - Math.PI / 2;
  }
  // front mane tufts on forehead
  for (let i = -1; i <= 1; i++) { const t = sph(.15, yel, body, i * .18, 1.52, .30, .85, 1.2, .55); t.rotation.z = -i * .3; }
  // belly emblem
  mesh(starSolid(.15, .02), M('#f2c43a'), body, 0, .38, .46);
  normalize(g); return g;
}

// ---------- 20 害羞萌可 ----------
function c20() {
  const { g, body, arms } = basePing({ arms: ['hug', 'hug'], color: '#ecc8d6', belly: '#fdf0f4', face: { iris: '#7a3a98', irisLight: '#b070d0', irisDark: '#3e1858', mouth: 'small', lashes: 2, blushColor: 'rgba(255,110,140,.6)' } });
  const pur = M('#8a3a90'), purL = M('#a854a8'), purD = M('#6e2a76');
  hairCap(body, pur, { theta: .54, rx: -.65, y: 1.08 });
  // long purple hair on viewer's left, falling past the shoulder and curling at the end
  body.add(tubeAlong([[-.26, 1.60, -.02], [-.56, 1.50, .0], [-.74, 1.22, .02], [-.76, .90, .04], [-.66, .66, .06], [-.50, .60, .08], [-.42, .72, .08]], [.16, .20, .19, .17, .13, .08, .03], pur, 64, 14, .7));
  sph(.18, purL, body, -.30, 1.58, .06, 1.3, .55, .8);
  // right side
  body.add(tubeAlong([[.42, 1.46, .02], [.58, 1.24, .06], [.58, 1.02, .08], [.52, .92, .08]], [.10, .12, .09, .03], purD, 30, 12, .7));
  // bangs
  body.add(tubeAlong([[-.36, 1.36, .42], [-.10, 1.46, .50], [.18, 1.44, .48], [.36, 1.34, .40]], [.08, .10, .09, .04], purL, 30, 12, .5));
  // yellow flower with pink centre on viewer's right
  const fl = new THREE.Group(); body.add(fl); fl.position.set(.28, 1.52, .38);
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + .3; sph(.085, M('#f8ee6a'), fl, Math.cos(a) * .10, Math.sin(a) * .10, 0, 1, 1, .5); }
  sph(.05, M('#f07aa0'), fl, 0, 0, .045);
  // carrot pillow hugged in front: plump rounded carrot, diagonal, wide at the top
  const cr = new THREE.Group(); body.add(cr); cr.position.set(-.02, .44, .50); cr.rotation.z = -.95;
  const prof = [];
  for (let k = 0; k <= 28; k++) {
    const t = k / 28; const y = -.34 + t * .62;
    // rounded tip, bulging middle, rounded shoulder
    const r = .21 * Math.pow(Math.sin(Math.PI * Math.min(1, .08 + t * .92)), .55) * (0.55 + 0.45 * t) / Math.pow(Math.sin(Math.PI * .92) , .0);
    prof.push(new THREE.Vector2(Math.max(.001, r), y));
  }
  prof.push(new THREE.Vector2(.15, .31), new THREE.Vector2(.08, .34), new THREE.Vector2(.001, .35));
  const cm = mesh(new THREE.LatheGeometry(prof, 32), M('#f58a2e'), cr, 0, 0, 0);
  for (let k = 0; k < 3; k++) { const yy = .16 - k * .15; const rr = [.185, .16, .12][k]; const rg = mesh(new THREE.TorusGeometry(rr, .014, 6, 28), M('#e06a1c'), cr, 0, yy, 0); rg.rotation.x = Math.PI / 2; }
  // leafy greens, rounded and full at the wide end
  for (let i = 0; i < 3; i++) { const l = sph(.10, M(i === 1 ? '#7fce55' : '#62b842'), cr, (i - 1) * .09, .44, (i === 1 ? .03 : 0), .7, 1.3, .75); l.rotation.z = (i - 1) * -.55; }
  normalize(g); return g;
}

// ---------- 21 花花萌可 ----------
function c21() {
  const { g, body } = basePing({ arms: ['hug', 'hug'], color: '#c6e8df', belly: '#f4fcfa', face: { wink: true, winkSide: 1, iris: '#d88a1a', irisLight: '#f6c04a', irisDark: '#8a4a08', mouth: 'smile', lashes: 2 } });
  const leaf = M('#9ad63a'), leafD = M('#6cb82a'), teal = M('#3fb49a'), tealD = M('#2e9a82');
  // teal hair on the sides, curling at the ends
  for (const s of [-1, 1]) {
    body.add(tubeAlong([[s * .30, 1.56, -.04], [s * .58, 1.40, .0], [s * .66, 1.10, .02], [s * .62, .82, .04], [s * .50, .70, .06], [s * .44, .80, .08]], [.12, .15, .14, .12, .08, .03], s < 0 ? teal : tealD, 56, 14, .7));
  }
  // puffy leaf hat like the reference: big rounded leaf draped over the crown, folded ridge, tip to viewer's right
  const back = sph(.40, leafD, body, -.02, 1.50, -.02, 1.2, 1.0, .95); back.rotation.z = .22;
  const front = sph(.36, leaf, body, -.08, 1.48, .24, 1.2, .85, .75); front.rotation.z = .30;
  const fold = sph(.30, M('#aee44e'), body, -.02, 1.66, .16, 1.25, .55, .7); fold.rotation.z = .26;
  const tipL = sph(.16, leaf, body, .40, 1.66, .12, 1.6, .55, .8); tipL.rotation.z = .38;
  const tipE = sph(.05, leaf, body, .62, 1.74, .08, 1.3, .7, .7); tipE.rotation.z = .45;
  body.add(tubeAlong([[-.40, 1.52, .46], [-.12, 1.64, .48], [.20, 1.70, .42], [.52, 1.72, .26]], [.016, .02, .016, .006], leafD, 24, 8));
  // yellow flower on viewer's left
  const fl = new THREE.Group(); body.add(fl); fl.position.set(-.36, 1.66, .40); fl.scale.setScalar(1.3);
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + .4; sph(.075, M('#f8e05a'), fl, Math.cos(a) * .08, Math.sin(a) * .08, 0, 1, 1, .5); }
  sph(.04, M('#ffffff'), fl, 0, 0, .04);
  // blue drop under the flower
  sph(.035, M('#4aa8e0'), body, -.26, 1.40, .50, .8, 1.2, .5);
  // strawberry
  sph(.11, M('#e0303a'), body, .30, .50, .46, 1, 1.15, .9);
  sph(.06, M('#5aa82a'), body, .30, .62, .46, 1.2, .4, .8);
  normalize(g); return g;
}

// ---------- 22 恋恋萌可 ----------
function c22() {
  const { g, body } = basePing({ arms: ['hold', 'hold'], color: '#fdf0dc', belly: '#fffaf0', face: { wink: true, winkSide: -1, iris: '#2aa0a8', irisLight: '#70d8d8', irisDark: '#146068', mouth: 'open', lashes: 2 } });
  const gold = M('#f8cc2a'), goldL = M('#ffe066'), goldD = M('#eab41a');
  hairCap(body, gold, { theta: .46, rx: -1.0, y: 1.12, z: -.06 });
  // swept blonde hair: puffy rounded locks, each starting on the crown and sweeping to viewer's right with a rounded tip
  sph(.26, gold, body, -.08, 1.56, .02, 1.45, .85, 1.0);
  const locks = [
    [[-.36, 1.58, .14], [-.14, 1.74, .20], [.14, 1.80, .18], [.36, 1.74, .12]],
    [[-.32, 1.52, .28], [-.06, 1.66, .34], [.24, 1.72, .30], [.50, 1.66, .20]],
    [[-.24, 1.44, .36], [.04, 1.56, .42], [.34, 1.60, .38], [.62, 1.52, .26]],
    [[-.12, 1.36, .40], [.16, 1.46, .44], [.42, 1.48, .38], [.66, 1.38, .26]],
    [[.02, 1.30, .40], [.24, 1.36, .42], [.44, 1.32, .36], [.60, 1.24, .26]],
  ];
  locks.forEach((pts, i) => {
    const r = [.13, .14, .135, .125, .11][i];
    const mat = i % 2 ? goldL : gold;
    // darker underside edge for separation between layers
    body.add(tubeAlong(pts.map(p => [p[0], p[1] - .035, p[2] - .01]), [r * .8, r * 1.02, r * .98, r * .4], goldD, 40, 16, 1));
    body.add(tubeAlong(pts, [r * .8, r, r * .95, r * .3], mat, 40, 16, 1));
    const tip = pts[pts.length - 1];
    sph(r * .55, mat, body, tip[0] + .01, tip[1], tip[2], 1.2, .9, .9);
  });
  // small bun at back left
  sph(.12, goldD, body, -.44, 1.62, -.12, 1, .9, .9);
  // small forehead curl
  const cp = spiralPts(-.12, 1.42, .52, .09, .01, 1.0, Math.PI, 30);
  body.add(tubeAlong(cp, cp.map((_, i) => .045 * (1 - i / cp.length) + .015), goldL, 30, 10, 1));
  // side lock by left cheek
  body.add(tubeAlong([[-.42, 1.40, .08], [-.52, 1.22, .14], [-.50, 1.02, .16]], [.10, .10, .04], gold, 24, 12, 1));
  // bow and heart arrow at viewer's left
  const bw = new THREE.Group(); body.add(bw); bw.position.set(-.54, .58, .34); bw.rotation.z = .25;
  const arc = mesh(new THREE.TorusGeometry(.18, .045, 12, 36, Math.PI * 1.15), M('#f6d24a'), bw, 0, 0, 0); arc.rotation.z = Math.PI * .42;
  for (const e of [[-.15, -.10], [.10, .15]]) sph(.05, M('#f6d24a'), bw, e[0], e[1], 0, 1, 1, 1);
  // bowstring and heart-tipped arrow, held in front
  body.add(tubeAlong([[-.70, .44, .40], [-.38, .74, .40]], .016, M('#f07a9a'), 8, 8));
  body.add(tubeAlong([[-.74, .40, .40], [-.30, .80, .42]], .018, M('#f6d24a'), 8, 8));
  const hh = mesh(heartSolid(.15, .06), M('#f0507a'), body, -.28, .82, .42); hh.rotation.z = -.8;
  // red bow tie and yellow pendant
  for (const s of [-1, 1]) sph(.06, M('#e83a4a'), body, s * .06, .60, .36, 1.2, .8, .5);
  sph(.03, M('#c02030'), body, 0, .60, .38);
  sph(.06, M('#f6d24a'), body, 0, .48, .40);
  normalize(g); return g;
}

// ---------- 23 幻幻萌可 ----------
function c23() {
  const { g, body } = basePing({ arms: ['down', 'down'], color: '#cfe6ee', belly: '#f6fcfe', face: { iris: '#3a6ad0', irisLight: '#80a8f0', irisDark: '#1e3a80', mouth: 'smile', lashes: 2 } });
  const blue = M('#8fd0dc'), blueL = M('#aee0e8'), pink = M('#f08ac0'), green = M('#a8dc6a');
  hairCap(body, blueL, { theta: .42, rx: -.8, y: 1.10 });
  // cloud hair tuft in the middle top
  for (let i = -1; i <= 1; i++) sph(.12, blue, body, i * .13, 1.56 - Math.abs(i) * .03, .22, 1.1, .8, .7);
  sph(.09, blue, body, 0, 1.64, .16, 1.1, .8, .7);
  // pink heart-shaped bow on viewer's left
  const hb = new THREE.Group(); body.add(hb); hb.position.set(-.42, 1.62, -.02); hb.rotation.z = .55;
  const h1 = mesh(heartSolid(.40, .12), pink, hb, 0, .08, 0);
  // green bow on viewer's right: two rounded loops
  const gb = new THREE.Group(); body.add(gb); gb.position.set(.40, 1.60, -.02); gb.rotation.z = -.5;
  const g1 = sph(.15, green, gb, -.08, .10, 0, .8, 1.2, .55); g1.rotation.z = .4;
  const g2 = sph(.15, green, gb, .12, .06, 0, .8, 1.2, .55); g2.rotation.z = -.5;
  sph(.06, M('#8cc850'), gb, 0, 0, .05);
  // bead necklace
  for (let i = -3; i <= 3; i++) sph(.032, M(['#f08ac0', '#f6d24a', '#6cc8d8'][(i + 3) % 3]), body, i * .06, .60 - (3 - Math.abs(i)) * .014, .37);
  normalize(g); return g;
}

// ---------- 24 泪泪萌可 ----------
function c24() {
  const { g, body } = basePing({ arms: ['hold', 'hold'], color: '#f6ee8e', belly: '#fffde0', face: { iris: '#c8883a', irisLight: '#f4c070', irisDark: '#8a5418', mouth: 'frown', lashes: 2 } });
  const grn = M('#12a880'), grnL = M('#34c49a'), grnD = M('#0a8464');
  // leaf hair: big pointed leaf in front, smaller leaves at sides
  const lf = sph(.24, grn, body, 0, 1.50, .30, .95, 1.3, .45); 
  const lf2 = sph(.15, grnL, body, -.30, 1.50, .10, .8, 1.1, .6); lf2.rotation.z = .6;
  const lf3 = sph(.15, grnD, body, .30, 1.50, .10, .8, 1.1, .6); lf3.rotation.z = -.6;
  sph(.18, grn, body, 0, 1.60, .0, 1.2, .6, 1.0);
  // long vine growing from the top, curling to viewer's right, with a long leaf
  body.add(tubeAlong([[.0, 1.66, -.02], [.16, 1.88, -.02], [.48, 1.94, -.02], [.78, 1.80, 0], [.88, 1.54, 0], [.78, 1.40, .02]], [.06, .058, .052, .045, .036, .024], grnD, 56, 12));
  const tip = sph(.26, grnL, body, .56, 1.80, .0, 1.8, .28, .3); tip.rotation.z = .15;
  normalize(g); return g;
}

// ---------- 25 盼盼萌可 ----------
function c25() {
  const { g, body } = basePing({ arms: ['hold', 'hold'], color: '#f3ef86', belly: '#fbf9c8', face: { iris: '#2a6ad0', irisLight: '#70a8f0', irisDark: '#143a80', mouth: 'smile', lashes: 2 } });
  const grn = M('#5cb832'), grnL = M('#a8dc46'), grnM = M('#86cc3a'), grnD = M('#2f8e24');
  hairCap(body, grnM, { theta: .58, rx: -.5, y: 1.08, sx: 1.04 });
  // clover leaves on top
  const clover = (x, y, z, s) => {
    const c = new THREE.Group(); body.add(c); c.position.set(x, y, z); c.scale.setScalar(s);
    for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; sph(.075, grnD, c, Math.cos(a) * .07, Math.sin(a) * .07, 0, 1, 1, .55); }
  };
  clover(-.30, 1.62, .22, 1.15);
  clover(.30, 1.62, .22, 1.15);
  // side hair: big rounded lobes curling outward, lighter at the tips
  for (const s of [-1, 1]) {
    body.add(tubeAlong([[s * .46, 1.50, .02], [s * .66, 1.40, .04], [s * .76, 1.20, .06], [s * .70, 1.04, .08], [s * .58, 1.02, .10], [s * .56, 1.12, .10]], [.13, .16, .15, .12, .08, .03], s < 0 ? grnL : grn, 48, 14, .75));
  }
  // front fringe
  body.add(tubeAlong([[-.30, 1.46, .40], [-.06, 1.50, .50], [.18, 1.46, .48], [.34, 1.38, .40]], [.08, .09, .08, .03], grnM, 30, 12, .5));
  // watering can
  const wc = new THREE.Group(); body.add(wc); wc.position.set(.46, .40, .34);
  mesh(new THREE.CylinderGeometry(.11, .12, .17, 20), M('#f6ee9a'), wc, 0, 0, 0);
  body.add(tubeAlong([[.55, .40, .36], [.68, .44, .36], [.76, .50, .36]], [.03, .025, .035], M('#f6ee9a'), 12, 8));
  mesh(new THREE.TorusGeometry(.08, .015, 8, 20, Math.PI), M('#e8dc7a'), wc, -.02, .10, 0);
  normalize(g); return g;
}

// ---------- 26 玩玩萌可 ----------
function c26() {
  const { g, body } = basePing({ arms: ['up', 'out'], color: '#fdf3dc', belly: '#ffffff', face: { iris: '#2a4a90', irisLight: '#6080d0', irisDark: '#142850', mouth: 'open', lashes: 2 } });
  const teal = M('#4cc0c4'), tealL = M('#7ad6d6'), blue = M('#4a90d8'), yel = M('#f8d44a'), pink = M('#f4a0b8'), pinkD = M('#ee8aa8');
  // big round teal ball on top left
  sph(.26, teal, body, -.40, 1.70, -.06, 1, 1.05, .95);
  sph(.10, tealL, body, -.48, 1.80, .12, 1, 1, .4);
  // blue ball on the right
  sph(.19, blue, body, .54, 1.34, -.04, 1, 1.05, .9);
  // yellow headband
  const hb = mesh(new THREE.TorusGeometry(.60, .045, 10, 48), yel, body, 0, 1.40, -.02); hb.rotation.x = Math.PI / 2 + .3; hb.scale.set(1.02, 1, .98);
  // pink swirl curls / flower on top right of head
  const sp = spiralPts(.10, 1.64, .30, .17, .02, 1.6, Math.PI * .2, 48);
  body.add(tubeAlong(sp, sp.map((_, i) => .075 * (1 - i / sp.length) + .02), pink, 60, 12, .9));
  const sp2 = spiralPts(.30, 1.58, .28, .11, .02, 1.4, Math.PI, 40);
  body.add(tubeAlong(sp2, sp2.map((_, i) => .06 * (1 - i / sp2.length) + .015), pinkD, 48, 12, .9));
  sph(.10, pink, body, -.04, 1.60, .34, 1.1, .8, .6);
  normalize(g); return g;
}

// ---------- shared helpers for season 7 princesses ----------
function princessBase(cfg) {
  const r = basePing(Object.assign({ belly: false }, cfg));
  return r;
}
function dress(body, topMat, skirtMat, o = {}) {
  // fitted bodice over the torso
  sph(.325, topMat, body, 0, .46, .02, 1.0, .95, .88);
  // flared skirt
  const skirt = mesh(new THREE.CylinderGeometry(o.top ?? .22, o.bot ?? .40, o.h ?? .30, 40, 1, true), skirtMat, body, 0, o.y ?? .30, .02);
  skirt.material = skirtMat; skirtMat.side = THREE.DoubleSide;
  const hem = mesh(new THREE.TorusGeometry(o.bot ?? .40, .035, 10, 48), o.hemMat || skirtMat, body, 0, (o.y ?? .30) - (o.h ?? .30) / 2, .02);
  hem.rotation.x = Math.PI / 2;
  return skirt;
}
function crown(body, mat, gemMat, x, y, z, s = 1, rz = 0) {
  const c = new THREE.Group(); body.add(c); c.position.set(x, y, z); c.scale.setScalar(s); c.rotation.z = rz; c.rotation.x = -.25;
  const band = mesh(new THREE.CylinderGeometry(.17, .19, .06, 28, 1, true), mat, c, 0, 0, 0); mat.side = THREE.DoubleSide;
  const pts = [[-.15, .07, .09], [-.075, .10, .13], [0, .13, .18], [.075, .10, .13], [.15, .07, .09]];
  pts.forEach(([px, py, h]) => { const p = mesh(new THREE.ConeGeometry(.045, h, 12), mat, c, px, py + h / 2 - .03, .0); });
  pts.forEach(([px, py, h]) => sph(.028, gemMat, c, px, py + h - .03, .035));
  sph(.035, gemMat, c, 0, .0, .18, 1, 1.2, .5);
  return c;
}
function emblem(body, gold, x, y, z, s = 1) {
  // gold lyre/harp pendant on the chest
  const e = new THREE.Group(); body.add(e); e.position.set(x, y, z); e.scale.setScalar(s);
  const arc = mesh(new THREE.TorusGeometry(.07, .016, 8, 28, Math.PI * 1.15), gold, e, 0, .0, 0); arc.rotation.z = Math.PI * .92;
  for (const sx of [-1, 1]) { const arm = mesh(new THREE.TorusGeometry(.045, .014, 8, 20, Math.PI * .9), gold, e, sx * .035, .02, 0); arm.rotation.z = sx < 0 ? Math.PI * .5 : Math.PI * .6; }
  sph(.022, gold, e, 0, -.075, 0);
  return e;
}

// ---------- 52 优雅萌可 ----------
function c52() {
  const skin = '#f6dde6';
  const { g, body } = princessBase({ arms: ['down', 'out'], color: skin, face: { iris: '#2f6fd0', irisLight: '#6fb0f0', irisDark: '#183a80', mouth: 'small', lashes: 2, blushColor: 'rgba(255,130,160,.4)' } });
  const blue = M('#8fd0ee'), blueL = M('#b4e4f6'), blueD = M('#6fb8de'), pink = M('#e9a6dc'), lilac = M('#c9a4e6');
  const white = M('#f8fbff'), sky = M('#bfe6f6'), skyD = M('#9fd4ee'), gold = M('#e8b83a', { metalness: .3, roughness: .35 });
  // long light-blue hair covering the crown
  hairCap(body, blue, { theta: .58, rx: -.5, y: 1.10, z: -.02, sx: 1.05 });
  // side-swept bangs
  body.add(tubeAlong([[-.40, 1.36, .36], [-.18, 1.50, .46], [.10, 1.52, .44], [.34, 1.40, .36]], [.09, .12, .11, .04], blueL, 36, 12, 1));
  body.add(tubeAlong([[.10, 1.52, .40], [.30, 1.46, .40], [.46, 1.30, .30]], [.08, .09, .03], blue, 24, 12, 1));
  // viewer's left: straight lock falling beside the face
  body.add(tubeAlong([[-.40, 1.50, -.06], [-.58, 1.26, -.10], [-.62, .96, -.12], [-.60, .66, -.10], [-.56, .46, -.08]], [.14, .16, .16, .13, .07], blueD, 48, 14, 1));
  body.add(tubeAlong([[-.60, .52, -.08], [-.57, .42, -.07]], [.09, .04], lilac, 12, 12, 1));
  // viewer's right: big fluffy wavy long hair swept out to the side, S-shaped, fading to lavender-purple
  const wave = [[.30, 1.58, -.16], [.60, 1.52, -.22], [.86, 1.34, -.26], [.98, 1.08, -.28], [.94, .82, -.26], [1.02, .60, -.24], [1.16, .44, -.22], [1.26, .30, -.18]];
  body.add(tubeAlong(wave, [.24, .32, .36, .38, .38, .40, .40, .30], blue, 96, 18, .75));
  // fluffy lower mass spreading out, lavender
  sph(.34, blue, body, 1.10, .40, -.24, 1.35, .85, .6);
  sph(.30, lilac, body, 1.26, .28, -.22, 1.3, .75, .55);
  sph(.22, pink, body, 1.40, .22, -.20, 1.2, .7, .5);
  // lighter strand along the wave
  body.add(tubeAlong(wave.map(p => [p[0] - .10, p[1] + .03, p[2] + .16]), [.07, .10, .10, .10, .10, .10, .09, .06], blueL, 96, 10, .7));
  // soft purple tint at the ends
  body.add(tubeAlong([[1.02, .60, -.22], [1.16, .44, -.20], [1.28, .30, -.16]], [.40, .40, .30], lilac, 30, 16, .75));
  // viewer's left bottom: small purple curl of the hair behind
  sph(.22, lilac, body, -.62, .40, -.20, 1.1, .8, .6);
  sph(.16, pink, body, -.70, .32, -.18, 1.0, .7, .5);
  // back mass
  sph(.46, blue, body, .10, 1.04, -.38, 1.1, 1.05, .5);
  // silver-lilac tiara
  crown(body, M('#d8c8ee', { metalness: .35, roughness: .3 }), M('#f2a8e0'), -.02, 1.70, .16, 1.45, -.06);
  // dress: white bodice, light blue ruffled skirt
  dress(body, white, sky, { top: .26, bot: .50, h: .36, y: .36, hemMat: skyD });
  const ruffle = mesh(new THREE.TorusGeometry(.44, .045, 10, 48), skyD, body, 0, .27, .02); ruffle.rotation.x = Math.PI / 2;
  emblem(body, gold, 0, .50, .31, 1.0);
  // white tights and ballet shoes
  for (const s of [-1, 1]) {
    sph(.12, white, body, s * .145, .10, .06, 1, .8, 1.1);
    sph(.125, white, body, s * .15, .06, .12, 1, .55, 1.3);
    sph(.03, sky, body, s * .15, .11, .20);
  }
  normalize(g); return g;
}

// ---------- 53 纯真萌可 ----------
function c53() {
  const skin = '#fbe6ea';
  const { g, body } = princessBase({ arms: ['out', 'out'], color: skin, face: { iris: '#8a3ab0', irisLight: '#c070e0', irisDark: '#4a1468', mouth: 'open', lashes: 2 } });
  const pk = M('#f7a6cf'), pkL = M('#fcc2e0'), pkD = M('#ee86ba'), yel = M('#f8d27a'), org = M('#f6b86a');
  const white = M('#fffafd'), rose = M('#f7a8cc'), roseD = M('#ee8ab8'), gold = M('#e8b83a', { metalness: .3, roughness: .35 });
  hairCap(body, pk, { theta: .58, rx: -.45, y: 1.10, z: -.02, sx: 1.05 });
  // straight bangs with rounded tips, side lock on viewer's right curling up
  for (let i = 0; i < 5; i++) { const x = -.34 + i * .17; const b = sph(.13, i % 2 ? pkL : pk, body, x, 1.42, .44, .8, 1.0, .55); }
  const curl = sph(.12, pkL, body, .44, 1.52, .30, 1.1, .8, .7); curl.rotation.z = -.5;
  sph(.06, yel, body, .55, 1.50, .30);
  // long pink hair down the sides, yellow-orange at the tips
  for (const s of [-1, 1]) {
    body.add(tubeAlong([[s * .42, 1.46, -.08], [s * .62, 1.22, -.14], [s * .66, .92, -.16], [s * .62, .62, -.14], [s * .56, .42, -.10]], [.15, .18, .18, .15, .10], s < 0 ? pkD : pk, 52, 14, 1));
    body.add(tubeAlong([[s * .56, .46, -.10], [s * .52, .34, -.08]], [.11, .05], s < 0 ? org : yel, 16, 12, 1));
  }
  sph(.46, pk, body, 0, 1.00, -.34, 1.0, 1.05, .55);
  sph(.36, yel, body, 0, .52, -.34, 1.15, .7, .55);
  // pink tiara
  crown(body, M('#f6a4d0', { metalness: .3, roughness: .35 }), M('#ffe08a'), .0, 1.70, .16, 1.4, .04);
  // dress: white bodice, pink skirt with white petal apron and hearts
  dress(body, white, rose, { top: .26, bot: .52, h: .36, y: .36, hemMat: roseD });
  const apron = mesh(new THREE.CylinderGeometry(.27, .47, .22, 40, 1, true), white, body, 0, .40, .02); white.side = THREE.DoubleSide;
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; sph(.08, white, body, Math.sin(a) * .46, .29, .02 + Math.cos(a) * .46, 1, .7, 1); }
  for (const [hx, hz] of [[-.16, .36], [.16, .36], [0, .40]]) { const h = mesh(heartSolid(.10, .02), M('#f27aa8'), body, hx * 1.15, .38, hz + .07); }
  // puffed sleeves
  for (const s of [-1, 1]) sph(.10, white, body, s * .30, .58, .05, 1, .85, .9);
  emblem(body, gold, 0, .52, .31, .9);
  for (const s of [-1, 1]) { sph(.125, white, body, s * .15, .06, .12, 1, .55, 1.3); sph(.03, rose, body, s * .15, .11, .20); }
  normalize(g); return g;
}

// ---------- 54 漂亮萌可 ----------
function c54() {
  const skin = '#fbeedb';
  const { g, body } = princessBase({ arms: ['up', 'out'], color: skin, face: { iris: '#1fa8b8', irisLight: '#6fe0e0', irisDark: '#0e6070', mouth: 'open', lashes: 2 } });
  const yel = M('#f8e05a'), pink = M('#f58cc0'), grn = M('#9fdc8a'), yelD = M('#ecc840');
  const white = M('#fffdf8'), gold = M('#e8b83a', { metalness: .3, roughness: .35 });
  hairCap(body, yel, { theta: .56, rx: -.5, y: 1.10, z: -.02, sx: 1.05 });
  // big swirled fringe: yellow, pink and green bands sweeping across the forehead
  const fringe = [
    [[-.46, 1.34, .34], [-.30, 1.56, .42], [.00, 1.66, .42], [.30, 1.56, .36], [.42, 1.40, .30]],
    [[-.40, 1.30, .40], [-.22, 1.50, .48], [.06, 1.58, .48], [.32, 1.48, .42]],
    [[-.30, 1.28, .44], [-.12, 1.44, .52], [.12, 1.50, .50], [.34, 1.40, .42]],
  ];
  const fm = [yel, pink, grn];
  fringe.forEach((pts, i) => body.add(tubeAlong(pts, [.10, .14, .14, .11, .04].slice(0, pts.length), fm[i], 44, 14, 1)));
  // huge wavy rainbow ponytail flung out to viewer's right: yellow mass with pink and green waves
  const tail = [[.34, 1.50, -.12], [.66, 1.74, -.16], [1.00, 1.70, -.18], [1.20, 1.42, -.18], [1.12, 1.10, -.16], [1.26, .82, -.14], [1.46, .62, -.12], [1.36, .40, -.08], [1.10, .30, -.04]];
  body.add(tubeAlong(tail, [.22, .32, .38, .40, .40, .42, .42, .34, .14], yel, 110, 18, .9));
  // pink wave running through the ponytail
  const pinkW = [[.62, 1.62, .06], [.92, 1.56, .10], [1.06, 1.32, .12], [.98, 1.06, .14], [1.12, .80, .14], [1.32, .62, .12], [1.26, .44, .08]];
  body.add(tubeAlong(pinkW, [.10, .15, .16, .16, .17, .16, .06], pink, 90, 14, .8));
  // green wave on the outer edge
  const grnW = [[.80, 1.84, -.02], [1.12, 1.78, -.04], [1.34, 1.50, -.04], [1.28, 1.16, -.02], [1.42, .88, .0], [1.62, .66, .0], [1.52, .44, .02]];
  body.add(tubeAlong(grnW, [.07, .11, .12, .12, .12, .11, .04], grn, 90, 14, .8));
  // rounded curl at the ponytail end
  sph(.30, yel, body, 1.22, .40, -.06, 1.3, .75, .8);
  // left side hair, yellow with pink streak
  body.add(tubeAlong([[-.40, 1.46, -.06], [-.60, 1.22, -.10], [-.62, .92, -.10], [-.56, .66, -.06]], [.14, .16, .15, .08], yelD, 44, 14, 1));
  sph(.44, yel, body, -.04, 1.04, -.34, 1.0, 1.05, .55);
  // small silver crown with pink gem
  crown(body, M('#dfe6ee', { metalness: .4, roughness: .3 }), M('#f27ab0'), -.10, 1.70, .16, 1.15, -.1);
  // dress: white bodice and pink-yellow checkered skirt with white hem
  const check = canvasTex(256, 64, (c) => {
    for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#f7d84a' : '#f58cc0'; c.fillRect(i * 32, 0, 32, 64); }
  });
  const skirtMat = new THREE.MeshStandardMaterial({ map: check, roughness: .5, side: THREE.DoubleSide });
  dress(body, white, skirtMat, { top: .26, bot: .51, h: .36, y: .36, hemMat: white });
  emblem(body, gold, 0, .51, .31, .9);
  // small golden hand mirror held up on viewer's left
  const mr = new THREE.Group(); body.add(mr); mr.position.set(-.58, .84, .16); mr.rotation.z = .3;
  mesh(new THREE.CylinderGeometry(.018, .018, .16, 8), gold, mr, 0, -.16, 0);
  const frame = mesh(new THREE.CylinderGeometry(.12, .12, .025, 32), gold, mr, 0, .02, 0); frame.rotation.x = Math.PI / 2;
  const glass = mesh(new THREE.CylinderGeometry(.095, .095, .03, 32), M('#dff4fb', { roughness: .15, metalness: .2 }), mr, 0, .02, 0); glass.rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) { sph(.125, white, body, s * .15, .06, .12, 1, .55, 1.3); sph(.045, pink, body, s * .15, .07, .22, 1, .6, 1); }
  normalize(g); return g;
}


  const FN = { "02": c02,"03": c03,"04": c04,"05": c05,"06": c06,"07": c07,"08": c08,"09": c09,"10": c10,"11": c11,"12": c12,"13": c13,"14": c14,"15": c15,"16": c16,"17": c17,"18": c18,"19": c19,"20": c20,"21": c21,"22": c22,"23": c23,"24": c24,"25": c25,"26": c26,"52": c52,"53": c53,"54": c54 };
  return FN[num] ? FN[num]() : c02();
}
export { create };
