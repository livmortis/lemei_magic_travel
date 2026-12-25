/** 33 速速 — 黄色头盔 + 青色火焰状头饰 + 青色头带 + 右侧黄色螺旋卷 + 滑板车 */
export default function create(THREE) {
// ---- 通用建模工具（内联，不引用外部模块）----
const V3 = THREE.Vector3;
const M = (color, opt = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: .5, metalness: 0 }, opt));
const mesh = (geo, mat, parent, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  if (parent) parent.add(m); return m;
};
const sph = (r, mat, p, x, y, z, sx = 1, sy = 1, sz = 1) => {
  const m = mesh(new THREE.SphereGeometry(r, 32, 24), mat, p, x, y, z);
  m.scale.set(sx, sy, sz); return m;
};
// 胶囊：从 a 到 b 的圆头粗肢体
function capsuleBetween(a, b, r, mat, parent, r2) {
  const A = new V3(...a), B = new V3(...b);
  const len = A.distanceTo(B);
  const g = new THREE.Group();
  const body = mesh(new THREE.CylinderGeometry(r2 ?? r, r, len, 20, 1), mat, g, 0, 0, 0);
  sph(r2 ?? r, mat, g, 0, len / 2, 0);
  sph(r, mat, g, 0, -len / 2, 0);
  const mid = A.clone().add(B).multiplyScalar(.5);
  g.position.copy(mid);
  g.quaternion.setFromUnitVectors(new V3(0, 1, 0), B.clone().sub(A).normalize());
  if (parent) parent.add(g);
  return g;
}
// 沿折线/曲线放样的圆润锥体：用平行移动标架，避免 Frenet 标架在拐点翻转
function loft(pts, radii, mat, seg = 48, radial = 20, flatZ = 1) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new V3(p[0], p[1], p[2])));
  const rr = Array.isArray(radii) ? radii : pts.map(() => radii);
  const radiusAt = (u) => { const f = u * (rr.length - 1); const i = Math.min(rr.length - 2, Math.floor(f)); const t = f - i; return rr[i] * (1 - t) + rr[i + 1] * t; };
  const pos = [], idx = [];
  const T0 = curve.getTangentAt(0).normalize();
  let N = new V3(0, 0, 1);
  if (Math.abs(N.dot(T0)) > 0.9) N = new V3(0, 1, 0);
  N = N.clone().sub(T0.clone().multiplyScalar(N.dot(T0))).normalize();
  let prevT = T0.clone();
  for (let i = 0; i <= seg; i++) {
    const u = i / seg, c = curve.getPointAt(u), r = Math.max(.002, radiusAt(u));
    const T = curve.getTangentAt(u).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(prevT, T);
    N = N.clone().applyQuaternion(q);
    N = N.sub(T.clone().multiplyScalar(N.dot(T))).normalize();
    prevT = T.clone();
    const B = new V3().crossVectors(T, N).normalize();
    for (let j = 0; j <= radial; j++) {
      const v = j / radial * Math.PI * 2, cs = Math.cos(v), sn = Math.sin(v);
      pos.push(c.x + r * (cs * N.x + sn * B.x * flatZ), c.y + r * (cs * N.y + sn * B.y * flatZ), c.z + r * (cs * N.z + sn * B.z * flatZ));
    }
  }
  for (let i = 0; i < seg; i++) for (let j = 0; j < radial; j++) {
    const a = i * (radial + 1) + j, b = (i + 1) * (radial + 1) + j;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const cap = (i, sign) => {
    const c = curve.getPointAt(i / seg); const base = pos.length / 3; pos.push(c.x, c.y, c.z);
    const i0 = i * (radial + 1);
    for (let j = 0; j < radial; j++) { if (sign > 0) idx.push(base, i0 + j, i0 + j + 1); else idx.push(base, i0 + j + 1, i0 + j); }
  };
  cap(0, -1); cap(seg, 1);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true;
  return m;
}
function tubeAlong(pts, radii, mat, seg = 48, radial = 14, flat = 1) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new V3(p[0], p[1], p[2])));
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
  // 两端封口
  const addCap = (i, sign) => {
    const c = curve.getPointAt(i / seg); const base = pos.length / 3; pos.push(c.x, c.y, c.z);
    const i0 = i * (radial + 1);
    for (let j = 0; j < radial; j++) { if (sign > 0) idx.push(base, i0 + j, i0 + j + 1); else idx.push(base, i0 + j + 1, i0 + j); }
  };
  addCap(0, -1); addCap(seg, 1);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true;
  return m;
}
// 平面螺旋（XY 平面，正面朝 +z）：从外向内
function spiralPts(cx, cy, cz, r0, r1, turns, startAng, dir = 1, n = 120, squashY = 1) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, ang = startAng + dir * t * turns * Math.PI * 2, rad = r0 + (r1 - r0) * t;
    pts.push([cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad * squashY, cz]);
  }
  return pts;
}
function heartSolid(sz = 1, depth = .1) {
  const sh = new THREE.Shape();
  sh.moveTo(0, -0.5);
  sh.bezierCurveTo(-0.1, -0.3, -0.55, -0.25, -0.55, 0.12);
  sh.bezierCurveTo(-0.55, 0.45, -0.2, 0.5, 0, 0.25);
  sh.bezierCurveTo(0.2, 0.5, 0.55, 0.45, 0.55, 0.12);
  sh.bezierCurveTo(0.55, -0.25, 0.1, -0.3, 0, -0.5);
  const g = new THREE.ExtrudeGeometry(sh, { depth: depth / sz, bevelEnabled: true, bevelThickness: .05 / sz, bevelSize: .04 / sz, bevelSegments: 3, curveSegments: 16 });
  g.scale(sz, sz, sz); g.translate(0, 0, -depth / 2);
  return g;
}
// 把 2D 形状沿 z 拉伸（带倒角），shape 坐标为实际尺寸
function extrudeShape(sh, depth, bevel = .02) {
  const g = new THREE.ExtrudeGeometry(sh, { depth: Math.max(.001, depth - 2 * bevel), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 20 });
  g.translate(0, 0, -depth / 2 + bevel);
  return g;
}
// 头部球面上的贴片：给定方向(单位向量)，返回位置；用于把五官贴在头表面
function onSphere(c, R, dx, dy, scaleZ = 1, lift = 0) {
  const dz = Math.sqrt(Math.max(0.01, 1 - dx * dx - dy * dy));
  return [c[0] + dx * (R + lift), c[1] + dy * (R + lift), c[2] + dz * (R * scaleZ + lift)];
}
function orientToSphere(obj, c, R, scaleZ = 1) {
  const p = obj.position;
  const n = new V3((p.x - c[0]) / R, (p.y - c[1]) / R, (p.z - c[2]) / (R * scaleZ)).normalize();
  obj.quaternion.setFromUnitVectors(new V3(0, 0, 1), n);
  return obj;
}
// 大眼睛：虹膜 + 瞳孔 + 高光，贴在头表面
function bigEye(parent, c, R, sz, dx, dy, opt = {}) {
  const e = new THREE.Group();
  const p = onSphere(c, R, dx, dy, sz, -0.012 * R);
  e.position.set(...p); parent.add(e); orientToSphere(e, c, R, sz);
  const w = opt.w ?? 1, h = opt.h ?? 1.12;
  const iris = opt.iris || '#2f7fe0', irisDark = opt.irisDark || null;
  const rx = (opt.r ?? 0.15) * R;
  if (opt.closed) {
    const lid = mesh(new THREE.TorusGeometry(rx * .8, rx * .13, 8, 20, Math.PI), M(opt.line || '#2a1a25'), e, 0, 0, .01);
    lid.rotation.z = Math.PI;
    return e;
  }
  // 眼白边（细）
  sph(rx, M('#ffffff'), e, 0, 0, 0, 1.04 * w, 1.04 * h, .42);
  sph(rx * .93, M(iris), e, 0, -rx * .02, rx * .2, .98 * w, .98 * h, .42);
  if (irisDark) sph(rx * .93, M(irisDark), e, 0, rx * .25, rx * .24, .9 * w, .62 * h, .3);
  sph(rx * .50, M('#16122c'), e, 0, -rx * .03, rx * .54, .92 * w, .98 * h, .22);
  sph(rx * .22, M('#ffffff'), e, -rx * .28 * w, rx * .30 * h, rx * .64);
  sph(rx * .10, M('#ffffff'), e, rx * .26 * w, -rx * .28 * h, rx * .62);
  if (opt.lash !== false) {
    const lash = mesh(new THREE.TorusGeometry(rx * 1.0, rx * .075, 6, 24, Math.PI * .95), M(opt.line || '#1d1420'), e, 0, rx * .04, rx * .2);
    lash.rotation.z = Math.PI * .03; lash.scale.set(1.04 * w, 1.04 * h, 1);
  }
  if (opt.lashes) {
    const s = dx < 0 ? -1 : 1;
    for (let i = 0; i < 2; i++) {
      const l = mesh(new THREE.CapsuleGeometry(rx * .05, rx * .3, 3, 6), M(opt.line || '#1d1420'), e, s * rx * (1.02 + i * .1), rx * (.55 - i * .25), rx * .25);
      l.rotation.z = s * (-.9 + i * .25);
    }
  }
  if (opt.lid) { // 半闭眼：上眼睑盖住上部
    const lid = sph(rx * 1.06, M(opt.lidColor || '#ffffff'), e, 0, rx * .62, rx * .18, 1.08 * w, .62 * h, .5);
  }
  return e;
}
function groundToZero(group) {
  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group);
  if (Number.isFinite(box.min.y)) group.position.y -= box.min.y;
  return group;
}
  const g = new THREE.Group();
  const face = M('#fbf4b0'), bodyC = M('#fbf4a8');
  const helm = M('#f8ee3a'), teal = M('#5fc6c2'), tealD = M('#3fb0ad'), yel = M('#fbcc14');

  const HC = [0, 1.30, 0], HR = 0.58, HZ = 0.93;
  sph(HR, face, g, ...HC, 1.04, 0.96, HZ);

  // 滑板车
  const deck = mesh(new THREE.BoxGeometry(0.46, 0.035, 0.16), M('#f6d326'), g, 0.0, 0.10, 0.10);
  for (const [x, z] of [[-0.22, 0.20], [0.22, 0.20]]) {
    const w = mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 20), yel, g, x, 0.09, z); w.rotation.x = Math.PI / 2;
    const hub = mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.055, 14), teal, g, x, 0.09, z); hub.rotation.x = Math.PI / 2;
  }
  const w3 = mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 20), yel, g, 0.0, 0.08, -0.02); w3.rotation.z = Math.PI / 2;
  // 车把立柱
  g.add(tubeAlong([[0.0, 0.10, 0.24], [0.0, 0.40, 0.30], [0.0, 0.66, 0.32]], [0.025, 0.025, 0.025], teal, 16, 10));
  const bar = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.30, 10), teal, g, 0, 0.67, 0.33); bar.rotation.z = Math.PI / 2;
  for (const s of [-1, 1]) { const grip = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.07, 10), tealD, g, s * 0.15, 0.67, 0.33); grip.rotation.z = Math.PI / 2; }

  // 身体
  sph(0.27, bodyC, g, 0, 0.52, -0.02, 1.0, 1.05, 0.92);
  sph(0.17, M('#ffffff'), g, 0, 0.52, 0.17, 0.95, 1.1, 0.45);
  // 红色背带
  g.add(tubeAlong([[0.16, 0.74, 0.10], [0.24, 0.56, 0.16], [0.24, 0.38, 0.12]], [0.025, 0.025, 0.025], M('#f0403a'), 16, 8));
  // 腿：踩在车上
  for (const s of [-1, 1]) capsuleBetween([s * 0.12, 0.36, 0.0], [s * 0.14, 0.16, 0.08], 0.075, bodyC, g);
  // 手臂握车把
  capsuleBetween([-0.20, 0.62, 0.04], [-0.14, 0.66, 0.30], 0.065, bodyC, g);
  capsuleBetween([0.20, 0.62, 0.04], [0.14, 0.66, 0.30], 0.065, bodyC, g);
  // 黄色小尾巴
  sph(0.08, yel, g, 0.0, 0.50, -0.28, 1.2, .8, 1);

  // 头盔：黄色，罩住头顶和后脑
  const cap = mesh(new THREE.SphereGeometry(HR * 1.06, 40, 28, 0, Math.PI * 2, 0, Math.PI * 0.56), helm, g, 0, 1.32, -0.02);
  cap.scale.set(1.05, 1.0, HZ + 0.03); cap.rotation.x = -0.30;
  // 青色头带：沿着头盔前缘
  const band = mesh(new THREE.TorusGeometry(HR * 1.02, 0.035, 10, 48, Math.PI * 1.05), teal, g, 0, 1.46, 0.10);
  band.rotation.x = Math.PI / 2 - 0.55; band.rotation.z = Math.PI * -0.02; band.scale.set(1.05, 0.95, 1);
  // 青色火焰头饰
  const flame = new THREE.Shape();
  flame.moveTo(0, -0.16);
  flame.bezierCurveTo(-0.20, -0.12, -0.22, 0.06, -0.12, 0.16);
  flame.bezierCurveTo(-0.10, 0.06, -0.06, 0.10, -0.05, 0.20);
  flame.bezierCurveTo(-0.02, 0.32, 0.02, 0.40, 0.0, 0.46);
  flame.bezierCurveTo(0.10, 0.36, 0.12, 0.24, 0.08, 0.16);
  flame.bezierCurveTo(0.14, 0.18, 0.20, 0.10, 0.18, 0.0);
  flame.bezierCurveTo(0.16, -0.10, 0.10, -0.16, 0, -0.16);
  const fl = mesh(extrudeShape(flame, 0.10, 0.025), teal, g, -0.06, 1.66, 0.40);
  fl.rotation.x = -0.25;
  // 右侧黄色螺旋卷
  const SPX = 0.42, SPY = 1.70, SPZ = 0.34;
  const spts = spiralPts(SPX, SPY, SPZ, 0.17, 0.02, 1.6, 0, 1, 100, 1);
  g.add(tubeAlong(spts, spts.map((_, i) => 0.07 - 0.02 * i / spts.length), yel, 100, 12));
  sph(0.16, yel, g, SPX, SPY, SPZ - 0.05, 1, 1, 0.6);
  // 左侧黄色小耳片
  const ear = sph(0.12, yel, g, -0.52, 1.60, 0.10, 0.6, 1.2, 0.7); ear.rotation.z = 0.3;

  // 眼睛：金棕色
  bigEye(g, HC, HR, HZ, -0.30, -0.08, { r: 0.21, iris: '#e0a020', lashes: true });
  bigEye(g, HC, HR, HZ, 0.30, -0.08, { r: 0.21, iris: '#e0a020', lashes: true });
  { const p = onSphere(HC, HR, 0, -0.26, HZ, 0.0); sph(0.012, M('#9a8a50'), g, ...p); }
  // 张嘴笑
  { const p = onSphere(HC, HR, 0.0, -0.40, HZ, -0.004);
    const mo = sph(0.055, M('#a8242a'), g, ...p, 1.2, 0.85, 0.4); orientToSphere(mo, HC, HR, HZ);
    const tt = sph(0.032, M('#f07a80'), g, p[0], p[1] - 0.02, p[2] + 0.012, 1.1, 0.5, 0.3); orientToSphere(tt, HC, HR, HZ);
  }
  return groundToZero(g);
}
