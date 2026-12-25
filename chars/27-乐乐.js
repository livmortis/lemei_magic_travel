/** 27 乐乐 — 奶油色大头小身 + 头顶粉红螺旋卷 + 黄/红大耳朵 + 挥手 */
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
  const cream = M('#fff3dc'), creamD = cream;
  const yellow = M('#ffe23a'), gold = M('#f2b20a'), red = M('#f2271a');
  const pink = M('#f4a59c'), pinkD = M('#e08c84');

  // 头：大圆头
  const HC = [0, 1.18, 0], HR = 0.62, HZ = 0.94;
  sph(HR, cream, g, ...HC, 1.04, 0.97, HZ);
  // 身体：小而圆润
  sph(0.30, cream, g, 0, 0.40, 0.0, 1.0, 1.05, 0.92);
  // 白色肚皮
  sph(0.19, M('#ffffff'), g, 0, 0.40, 0.2, 1.0, 1.1, 0.45);
  // 红色小项圈
  const collar = mesh(new THREE.TorusGeometry(0.2, 0.035, 10, 28), M('#f0304a'), g, 0, 0.66, 0.02);
  collar.rotation.x = Math.PI / 2; collar.scale.set(1, 0.95, 1);
  sph(0.035, M('#ffe23a'), g, 0, 0.64, 0.22);
  // 脚
  for (const s of [-1, 1]) sph(0.13, cream, g, s * 0.15, 0.10, 0.08, 1.0, 0.75, 1.35);
  // 手臂：右手（画面右，+x）举起挥手，左手下垂
  capsuleBetween([0.22, 0.50, 0.08], [0.42, 0.66, 0.16], 0.075, cream, g);
  sph(0.085, cream, g, 0.44, 0.69, 0.17);
  capsuleBetween([-0.22, 0.50, 0.06], [-0.36, 0.34, 0.14], 0.075, cream, g);
  sph(0.085, cream, g, -0.37, 0.32, 0.15);
  // 粉色小尾巴
  sph(0.09, M('#f58fb0'), g, 0.27, 0.36, -0.2, 1, .9, 1);

  // 黄色头发：盖住头顶和后脑的一层
  const hair = mesh(new THREE.SphereGeometry(HR * 1.03, 48, 32, 0, Math.PI * 2, 0, Math.PI * 0.40), yellow, g, ...HC);
  hair.scale.set(1.04, 1.0, HZ);
  hair.rotation.x = -0.42; // 前缘抬高，露出奶油色额头

  // 左耳（画面左）：金黄色垂耳，从头侧往下垂，圆润柔软
  g.add(loft([[-0.46, 1.56, -0.02], [-0.66, 1.36, -0.04], [-0.74, 1.06, -0.05], [-0.72, 0.76, -0.05], [-0.64, 0.52, -0.04]],
    [0.10, 0.17, 0.20, 0.17, 0.08], gold, 48, 20, 0.55));
  // 右耳（画面右）：鲜红色垂耳，从头顶侧面斜向上外翻，再往下弯
  g.add(loft([[0.30, 1.62, -0.04], [0.52, 1.74, -0.08], [0.76, 1.72, -0.10], [0.94, 1.56, -0.10], [1.02, 1.34, -0.08]],
    [0.10, 0.16, 0.18, 0.15, 0.07], red, 48, 20, 0.55));

  // 额头粉红螺旋发髻：一个扁平的圆盘，上面绕着一圈圈螺旋纹，中心是小圆
  const SX = -0.14, SY = 1.60, SZ = 0.46;
  const bun = new THREE.Group(); bun.position.set(SX, SY, SZ); bun.rotation.x = -0.35; g.add(bun);
  const disk = mesh(new THREE.SphereGeometry(1, 48, 32), pink, bun, 0, 0, 0);
  disk.scale.set(0.27, 0.25, 0.11);
  // 螺旋纹：深一号的细线，从外圈绕到中心
  const sp = spiralPts(0, 0, 0.0, 0.215, 0.035, 1.75, Math.PI * 0.9, -1, 200, 0.93);
  const groove = tubeAlong(sp, sp.map(() => 0.024), M('#c9645c'), 200, 10, 1);
  groove.position.z = 0.10; bun.add(groove);
  // 中心小圆
  const ctr = mesh(new THREE.SphereGeometry(1, 24, 16), pink, bun, 0.0, 0.0, 0.10);
  ctr.scale.set(0.055, 0.05, 0.03);
  // 发髻后面上方翘起的粉色小圆耳状装饰
  const pet = sph(0.09, pink, g, SX + 0.02, SY + 0.26, SZ - 0.22, 0.9, 1.0, 0.55);

  // 脸
  const face = { iris: '#1f6fd0' };
  bigEye(g, HC, HR, HZ, -0.31, -0.12, { r: 0.25, iris: '#1d6fd6', w: 1.0, h: 1.12 });
  bigEye(g, HC, HR, HZ, 0.31, -0.12, { r: 0.25, iris: '#1d6fd6', w: 1.0, h: 1.12 });
  // 额头上的粉色小点
  for (const [dx, dy] of [[-0.36, 0.30], [-0.02, 0.40]]) {
    const p = onSphere(HC, HR, dx, dy, HZ, 0.0);
    const d = sph(0.035, pink, g, ...p, 1.3, 0.8, 0.35); orientToSphere(d, HC, HR, HZ);
  }
  // 小鼻子
  { const p = onSphere(HC, HR, 0, -0.27, HZ, 0.0); sph(0.014, M('#b9a58c'), g, ...p); }
  // 张嘴笑
  { const p = onSphere(HC, HR, 0.0, -0.42, HZ, -0.005);
    const mo = sph(0.06, M('#b8202f'), g, ...p, 1.15, 0.8, 0.4); orientToSphere(mo, HC, HR, HZ);
    const tg = sph(0.035, M('#f27a86'), g, p[0], p[1] - 0.02, p[2] + 0.012, 1.1, 0.55, 0.35); orientToSphere(tg, HC, HR, HZ);
  }
  return groundToZero(g);
}
