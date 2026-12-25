/** 28 仿仿 — 橙黄尖帽带铃铛 + 黄色锯齿刘海 + 橙色眉毛 + 望远镜 */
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
  const face = M('#ffedbe'), bodyC = M('#f5a23a', { emissive: '#e07e1a', emissiveIntensity: 0.10 });
  const orange = M('#ffc02a'), orangeDeep = M('#f58a2a'), bang = M('#fff07a'), bangD = M('#f2d64a');

  const HC = [0, 1.16, 0], HR = 0.60, HZ = 0.94;
  sph(HR, face, g, ...HC, 1.05, 0.96, HZ);
  // 身体
  sph(0.29, bodyC, g, 0, 0.40, 0, 1.0, 1.05, 0.92);
  sph(0.18, M('#fff6e0'), g, 0, 0.40, 0.19, 1.0, 1.1, 0.45);
  for (const s of [-1, 1]) sph(0.12, bodyC, g, s * 0.14, 0.10, 0.08, 1.0, 0.75, 1.35);

  // 橙色软帽：底部罩住头顶，向右上方立起成圆润的峰，再向右下方斜倒，末端挂金色小球
  const hatC = M('#ffab12', { emissive: '#f08a00', emissiveIntensity: 0.12 });
  const hatRed = M('#f2541a');
  {
    // 帽身：按原图轮廓挤出的橙色软帽（左下起，向上到圆峰，再向右下斜倒到帽尖）
    const sh = new THREE.Shape();
    const P = [[-0.40, 1.46], [-0.38, 1.64], [-0.28, 1.82], [-0.14, 1.98], [0.02, 2.10], [0.16, 2.17],
      [0.28, 2.19], [0.38, 2.15], [0.45, 2.06], [0.50, 1.92], [0.56, 1.76], [0.66, 1.60], [0.80, 1.50],
      [0.66, 1.44], [0.50, 1.44], [0.30, 1.42], [0.00, 1.42], [-0.24, 1.43]];
    const c = new THREE.SplineCurve(P.map(p => new THREE.Vector2(p[0], p[1])));
    const pts = c.getPoints(120);
    sh.moveTo(pts[0].x, pts[0].y);
    for (const q of pts.slice(1)) sh.lineTo(q.x, q.y);
    sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.34, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.10, bevelSegments: 8, curveSegments: 12 });
    geo.translate(0, 0, -0.17 - 0.06);
    const m = new THREE.Mesh(geo, hatC); m.castShadow = true; g.add(m);
  }
  // 左侧：橙红色的折叠部分，露在刘海上方
  const fold = sph(0.26, hatRed, g, -0.40, 1.72, -0.06, 1.05, 0.85, 0.75); fold.rotation.z = 0.25;
  const fold2 = sph(0.16, M('#ff7a1a'), g, -0.22, 1.76, 0.02, 1.1, 0.7, 0.6); fold2.rotation.z = 0.2;
  // 金色小球挂在帽尖下方
  g.add(tubeAlong([[0.79, 1.50, 0.02], [0.88, 1.45, 0.10]], [0.012, 0.012], M('#f2c21e'), 6, 6));
  sph(0.08, M('#f6c514', { emissive: '#c89000', emissiveIntensity: 0.15 }), g, 0.92, 1.40, 0.12);

  // 黄色刘海：帽檐前一大片黄色刘海，左叶、右叶，上沿中间一道凹口，下沿圆润
  const bangY = M('#fff36a', { emissive: '#f0d830', emissiveIntensity: 0.12 });
  {
    const sh = new THREE.Shape();
    const P = [[-0.52, 1.50], [-0.52, 1.62], [-0.44, 1.72], [-0.30, 1.77], [-0.18, 1.74], [-0.08, 1.66],
      [0.02, 1.74], [0.14, 1.79], [0.26, 1.74], [0.33, 1.64], [0.30, 1.52], [0.22, 1.42], [0.10, 1.36],
      [-0.02, 1.40], [-0.14, 1.35], [-0.30, 1.33], [-0.44, 1.38]];
    const c = new THREE.SplineCurve(P.map(p => new THREE.Vector2(p[0], p[1])));
    const pts = c.getPoints(120);
    sh.moveTo(pts[0].x, pts[0].y);
    for (const q of pts.slice(1)) sh.lineTo(q.x, q.y);
    sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.10, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.05, bevelSegments: 6, curveSegments: 12 });
    geo.translate(0, 0, 0.36);
    g.add(new THREE.Mesh(geo, bangY));
  }
  // 左侧露出的橙红色头发
  sph(0.15, hatRed, g, -0.56, 1.40, 0.10, 0.65, 1.3, 0.7);

  // 橙色小眉毛（两撇）
  for (const s of [-1, 1]) {
    const p = onSphere(HC, HR, s * 0.30, 0.30, HZ, 0.005);
    const b = sph(0.05, M('#f26a1e'), g, ...p, 1.5, 0.55, 0.4); orientToSphere(b, HC, HR, HZ); b.rotateZ(s * -0.25);
  }
  // 眼睛：琥珀色
  bigEye(g, HC, HR, HZ, -0.31, -0.08, { r: 0.23, iris: '#c2621a', lashes: true });
  bigEye(g, HC, HR, HZ, 0.31, -0.08, { r: 0.23, iris: '#c2621a', lashes: true });
  { const p = onSphere(HC, HR, 0, -0.25, HZ, 0.0); sph(0.013, M('#b08a60'), g, ...p); }
  // 微笑露齿
  { const p = onSphere(HC, HR, 0.0, -0.40, HZ, -0.004);
    const mo = sph(0.065, M('#8a2a1a'), g, ...p, 1.3, 0.7, 0.4); orientToSphere(mo, HC, HR, HZ);
    const tt = sph(0.045, M('#ffffff'), g, p[0], p[1] + 0.018, p[2] + 0.012, 1.4, 0.35, 0.3); orientToSphere(tt, HC, HR, HZ);
  }

  // 红色围巾/背带
  const collar = mesh(new THREE.TorusGeometry(0.2, 0.035, 10, 28), M('#e8262a'), g, 0, 0.64, 0.02);
  collar.rotation.x = Math.PI / 2;
  // 手臂抱着望远镜
  capsuleBetween([-0.2, 0.50, 0.08], [-0.16, 0.40, 0.28], 0.07, bodyC, g);
  capsuleBetween([0.2, 0.50, 0.08], [0.14, 0.40, 0.28], 0.07, bodyC, g);
  // 望远镜：黄色横杆 + 两个浅蓝镜筒
  const bino = new THREE.Group(); bino.position.set(-0.02, 0.40, 0.34); g.add(bino);
  const bar = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.2, 12), M('#ffd23a'), bino, 0, 0.05, 0); bar.rotation.z = Math.PI / 2;
  for (const s of [-1, 1]) {
    const t = mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.16, 16), M('#8fd3e8'), bino, s * 0.065, -0.02, 0.0); t.rotation.x = 0.2;
  }
  sph(0.07, bodyC, bino, -0.16, 0.04, -0.02);
  sph(0.07, bodyC, bino, 0.16, 0.04, -0.02);

  // 身后的尾巴
  g.add(tubeAlong([[0.05, 0.35, -0.25], [0.25, 0.30, -0.40], [0.45, 0.36, -0.42], [0.55, 0.50, -0.38]], [0.08, 0.10, 0.08, 0.03], bodyC, 30, 12));
  return groundToZero(g);
}
