/** 30 孤独 — 蓝色圆帽（顶上绿叶、白色波浪纹）+ 两侧橙色长发末端卷起 + 黄色卷发 + 钓鱼竿 */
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
  const cream = M('#f8f3dc');
  const hatC = M('#6cc6d8'), brimC = M('#1f86ad');
  const orange = M('#f5a623'), orangeD = M('#e8801a'), yel = M('#f8d42a');

  const HC = [0, 1.16, 0], HR = 0.60, HZ = 0.93;
  sph(HR, cream, g, ...HC, 1.04, 0.96, HZ);
  // 身体：白色，橙色上衣
  sph(0.28, cream, g, 0, 0.40, 0, 1.0, 1.05, 0.92);
  sph(0.285, M('#f28a2a'), g, 0, 0.46, -0.02, 1.0, 0.75, 0.92);
  sph(0.17, M('#ffffff'), g, 0, 0.36, 0.19, 1.0, 1.0, 0.45);
  for (const s of [-1, 1]) sph(0.12, cream, g, s * 0.14, 0.10, 0.08, 1.0, 0.75, 1.35);

  // 帽子：浅蓝圆顶 + 深蓝帽檐
  const dome = mesh(new THREE.SphereGeometry(HR * 1.07, 40, 28, 0, Math.PI * 2, 0, Math.PI * 0.47), hatC, g, 0, 1.20, -0.01);
  dome.scale.set(1.04, 1.0, HZ + 0.04);
  dome.rotation.x = -0.05;
  const brim = mesh(new THREE.SphereGeometry(HR * 1.09, 40, 20, 0, Math.PI * 2, Math.PI * 0.30, Math.PI * 0.13), brimC, g, 0, 1.20, -0.01);
  brim.scale.set(1.05, 1.0, HZ + 0.05);
  brim.rotation.x = -0.05;
  // 白色波浪纹
  const wave = [];
  for (let i = 0; i <= 40; i++) {
    const a = -Math.PI * 0.42 + (i / 40) * Math.PI * 0.84;
    const yy = 1.40 + Math.sin(i / 40 * Math.PI * 7) * 0.035;
    const rr = 0.635;
    wave.push([Math.sin(a) * rr * 1.05, yy, Math.cos(a) * rr * (HZ + 0.06)]);
  }
  g.add(tubeAlong(wave, 0.024, M('#ffffff'), 80, 8));
  // 帽顶绿叶
  const leaf = sph(0.11, M('#8cc63a'), g, 0.10, 1.90, -0.04, 0.7, 1.25, 0.35); leaf.rotation.z = -0.45;
  g.add(tubeAlong([[0.02, 1.80, -0.03], [0.07, 1.86, -0.04]], [0.018, 0.014], M('#6aa82a'), 8, 6));

  // 黄色卷发（额头两侧，画面左 more）
  const yc1 = sph(0.19, yel, g, -0.38, 1.32, 0.36, 1.0, 1.2, 0.7); yc1.rotation.z = 0.3;
  const yc2 = sph(0.17, yel, g, -0.17, 1.36, 0.47, 1.15, 0.95, 0.6);
  sph(0.10, yel, g, 0.30, 1.40, 0.40, 1.1, 0.7, 0.6);

  // 两侧橙色长发，垂到身体两侧，末端向外上方卷起
  for (const s of [-1, 1]) {
    g.add(loft([[s * 0.50, 1.36, -0.02], [s * 0.63, 1.10, -0.02], [s * 0.68, 0.78, 0.0], [s * 0.66, 0.48, 0.02], [s * 0.70, 0.32, 0.05], [s * 0.82, 0.36, 0.07], [s * 0.84, 0.50, 0.08]],
      [0.15, 0.17, 0.17, 0.15, 0.13, 0.10, 0.03], orange, 70, 18));
  }

  // 眼睛：绿色
  bigEye(g, HC, HR, HZ, -0.30, -0.08, { r: 0.21, iris: '#5aa83a', lashes: true });
  bigEye(g, HC, HR, HZ, 0.30, -0.08, { r: 0.21, iris: '#5aa83a', lashes: true });
  { const p = onSphere(HC, HR, 0, -0.26, HZ, 0.0); sph(0.012, M('#9a9070'), g, ...p); }
  // 小嘴
  { const p = onSphere(HC, HR, 0.0, -0.40, HZ, -0.004);
    const mo = mesh(new THREE.TorusGeometry(0.035, 0.009, 6, 16, Math.PI), M('#8a4a3a'), g, p[0], p[1], p[2]);
    mo.rotation.z = Math.PI; orientToSphere(mo, HC, HR, HZ); mo.rotateZ(Math.PI);
  }

  // 钓鱼竿：握在身前两手之间，从右下斜向画面左上，连成一根
  const rodA = [0.24, 0.26, 0.34], rodB = [-0.80, 1.02, 0.34];
  const rodMid = [(rodA[0] + rodB[0]) / 2, (rodA[1] + rodB[1]) / 2, 0.34];
  g.add(tubeAlong([rodA, rodMid, rodB], [0.024, 0.017, 0.009], M('#e8a62e'), 24, 8));
  // 竿尾握把（略粗）
  g.add(tubeAlong([rodA, [0.16, 0.32, 0.34]], [0.032, 0.030], M('#c77f1a'), 6, 8));
  // 手臂伸到竿上握住
  capsuleBetween([-0.20, 0.52, 0.06], [-0.22, 0.58, 0.30], 0.07, cream, g);
  capsuleBetween([0.20, 0.50, 0.06], [0.02, 0.42, 0.30], 0.07, cream, g);
  sph(0.075, cream, g, -0.22, 0.59, 0.35);
  sph(0.075, cream, g, 0.02, 0.42, 0.35);
  // 鱼线：从竿尖垂下，挂着小浮标，浮标贴在竿旁
  const bob = [-0.86, 0.66, 0.34];
  g.add(tubeAlong([rodB, [-0.84, 0.84, 0.34], bob], 0.005, M('#8a8a8a'), 12, 5));
  sph(0.045, M('#f5a623'), g, bob[0], bob[1] - 0.04, bob[2], 1.0, 1.4, 0.8);
  sph(0.045, M('#ffffff'), g, bob[0], bob[1] + 0.03, bob[2], 1.0, 0.9, 0.8);
  return groundToZero(g);
}
