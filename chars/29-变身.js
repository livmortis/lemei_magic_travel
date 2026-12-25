/** 29 变身 — 淡紫色脸 + 粉框黄色面具眼镜（左眼眨眼）+ 头顶黄爱心 + 粉色大蝴蝶结 + 右侧紫色长耳 */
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
  const lav = M('#ecd2f2', { emissive: '#d8b4e4', emissiveIntensity: 0.12 }), lavBody = M('#f0d8f4', { emissive: '#dcbce8', emissiveIntensity: 0.12 });
  const pink = M('#e8469a'), pinkDeep = M('#d62a86'), yellow = M('#ffe36a');
  const purple = M('#a874c4'), purpleTip = M('#d6247f');

  const HC = [0, 1.20, 0], HR = 0.62, HZ = 0.92;
  sph(HR, lav, g, ...HC, 1.06, 0.95, HZ);
  // 身体
  sph(0.28, lavBody, g, 0, 0.40, 0, 1.0, 1.08, 0.92);
  sph(0.17, M('#ffffff'), g, 0, 0.40, 0.19, 0.95, 1.15, 0.45);
  for (const s of [-1, 1]) sph(0.12, lavBody, g, s * 0.14, 0.10, 0.08, 1.0, 0.75, 1.35);
  // 手臂
  capsuleBetween([-0.2, 0.50, 0.06], [-0.34, 0.36, 0.16], 0.07, lavBody, g);
  capsuleBetween([0.2, 0.50, 0.06], [0.34, 0.40, 0.18], 0.07, lavBody, g);
  // 粉色小领结
  sph(0.05, pink, g, 0, 0.64, 0.22, 1, .8, .6);

  // 头顶淡黄色圆发髻（在花朵后面）
  sph(0.24, M('#f8f0b8'), g, -0.02, 1.80, -0.10, 1.05, 0.95, 0.9);
  // 黄色花朵：几片圆润的黄色花瓣围成一朵花
  {
    const fy = M('#ffe04a', { emissive: '#f0c020', emissiveIntensity: 0.1 }), fyL = M('#fff08a');
    const cx = -0.02, cy = 1.62, cz = 0.42;
    const petals = [[0.0, 0.13, 0.11, 0.13], [-0.12, 0.05, 0.12, 0.10], [0.12, 0.05, 0.12, 0.10], [-0.08, -0.08, 0.11, 0.10], [0.08, -0.08, 0.11, 0.10]];
    for (const [dx, dy, rx, ry] of petals) sph(1, fy, g, cx + dx, cy + dy, cz, rx, ry, 0.06);
    sph(0.06, fyL, g, cx - 0.05, cy + 0.08, cz + 0.05, 1.2, 0.8, 0.4);
  }
  // 花朵下面的紫色叶子：中间一片向上的尖叶，两侧各一片向外斜的尖叶
  {
    const lf = M('#9a55c8');
    function leaf(x, y, z, len, wid, rz) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), lf);
      // 用缩放的球不够尖，改用尖头轮廓
      const sh = new THREE.Shape();
      sh.moveTo(0, 0);
      sh.bezierCurveTo(wid, len * 0.25, wid * 0.8, len * 0.75, 0, len);
      sh.bezierCurveTo(-wid * 0.8, len * 0.75, -wid, len * 0.25, 0, 0);
      const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.025, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012, bevelSegments: 3 });
      const mm = new THREE.Mesh(geo, lf); mm.position.set(x, y, z); mm.rotation.z = rz; g.add(mm);
    }
    leaf(-0.02, 1.50, 0.49, 0.20, 0.06, 0);
    leaf(-0.05, 1.49, 0.485, 0.17, 0.055, 0.75);
    leaf(0.01, 1.49, 0.485, 0.17, 0.055, -0.75);
    sph(0.035, M('#8a3fc0'), g, -0.02, 1.47, 0.52, 0.8, 1.3, 0.5);
  }

  // 右侧紫色长耳/头发，垂到身体旁，末端洋红
  g.add(loft([[0.42, 1.55, -0.06], [0.66, 1.40, -0.08], [0.76, 1.10, -0.06], [0.78, 0.78, -0.02], [0.74, 0.52, 0.0]], [0.16, 0.20, 0.20, 0.17, 0.10], purple, 48, 20));
  g.add(loft([[0.78, 0.80, -0.02], [0.76, 0.62, 0.0], [0.73, 0.50, 0.0]], [0.18, 0.14, 0.04], purpleTip, 20, 18));
  // 左侧粉色蝴蝶结（大）
  const bowL = sph(0.26, pink, g, -0.50, 1.62, 0.02, 1.25, 0.85, 0.55); bowL.rotation.z = 0.55;
  const bowL2 = sph(0.20, pinkDeep, g, -0.62, 1.42, 0.04, 0.8, 1.1, 0.5); bowL2.rotation.z = 0.3;
  sph(0.09, pinkDeep, g, -0.46, 1.52, 0.14);
  // 右侧粉色蝴蝶结翼
  const bowR = sph(0.30, pink, g, 0.46, 1.66, -0.02, 1.35, 0.8, 0.55); bowR.rotation.z = -0.35;
  // 两侧耳边卷起的发尾
  // 左侧：粉色头发在耳边向内卷成一个圈
  {
    const pts = spiralPts(-0.66, 1.30, 0.10, 0.11, 0.035, 1.1, Math.PI * 0.9, -1, 60);
    g.add(tubeAlong(pts, pts.map((_, i) => 0.055 - 0.03 * i / (pts.length - 1)), pinkDeep, 48, 12));
    g.add(loft([[-0.62, 1.50, 0.06], [-0.70, 1.40, 0.08], [-0.70, 1.30, 0.10]], [0.07, 0.065, 0.055], pinkDeep, 20, 12));
  }
  // 右侧：紫色长发的末端向内卷
  {
    const pts = spiralPts(0.70, 0.56, 0.06, 0.12, 0.04, 1.0, -Math.PI * 0.6, 1, 60);
    g.add(tubeAlong(pts, pts.map((_, i) => 0.07 - 0.04 * i / (pts.length - 1)), purpleTip, 48, 12));
  }

  // 面具眼镜：黄色外框 + 粉色内框，两个大圆环
  const glassY = 1.16, gz = 0.50;
  for (const s of [-1, 1]) {
    const cx = s * 0.27;
    const yf = mesh(new THREE.TorusGeometry(0.235, 0.040, 12, 40), yellow, g, cx, glassY, gz);
    yf.scale.set(1.08, 1.0, 1);
    const pf = mesh(new THREE.TorusGeometry(0.205, 0.020, 10, 40), pink, g, cx, glassY, gz + 0.025);
    pf.scale.set(1.08, 1.0, 1);
  }
  // 中间鼻梁
  const br = mesh(new THREE.BoxGeometry(0.12, 0.06, 0.05), yellow, g, 0, glassY + 0.06, gz);
  // 左侧镜腿垂下
  g.add(tubeAlong([[-0.52, 1.12, 0.46], [-0.56, 0.95, 0.42], [-0.55, 0.80, 0.38]], [0.022, 0.02, 0.016], yellow, 16, 8));

  // 眼睛：画面右眼睁开（青绿），画面左眼眨眼
  bigEye(g, HC, HR, HZ, 0.30, -0.07, { r: 0.20, iris: '#2fb7b0', pupil: '#0e2a30', lashes: true });
  bigEye(g, HC, HR, HZ, -0.30, -0.07, { closed: true, line: '#3a2030' });
  // 闭眼的睫毛
  { const p = onSphere(HC, HR, -0.30, -0.07, HZ, 0.0); }
  // 嘴：开心张嘴
  { const p = onSphere(HC, HR, 0.0, -0.40, HZ, -0.004);
    const mo = sph(0.06, M('#c4244a'), g, ...p, 1.25, 0.8, 0.4); orientToSphere(mo, HC, HR, HZ);
    const tt = sph(0.035, M('#f27a90'), g, p[0], p[1] - 0.02, p[2] + 0.012, 1.1, 0.5, 0.3); orientToSphere(tt, HC, HR, HZ);
  }
  return groundToZero(g);
}
