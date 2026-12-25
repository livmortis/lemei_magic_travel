/** 35 幸福 — 浅粉身体 + 头顶一圈粉红/玫红花瓣发 + 额前玫红大花瓣 + 红领圈 + 白肚金皇冠 + 花朵权杖 */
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
  const skin = M('#fbe3ea'), body = M('#f6cdd9'), petalL = M('#ff8fbe'), petalM = M('#f5539a'), petalD = M('#e3136a');
  const red = M('#e01a2b'), gold = M('#f2c21e'), white = M('#fff8f6');

  const HC = [0, 1.20, 0], HR = 0.58, HZ = 0.92;
  sph(HR, skin, g, ...HC, 1.05, 0.96, HZ);
  // 身体：浅粉，圆胖
  sph(0.27, body, g, 0, 0.42, 0, 1.0, 1.15, 0.95);
  // 白色肚皮 + 金色皇冠
  sph(0.17, white, g, 0, 0.40, 0.17, 1.0, 1.15, 0.45);
  mesh(new THREE.BoxGeometry(0.13, 0.035, 0.02), gold, g, 0, 0.36, 0.255);
  for (const sx of [-0.045, 0, 0.045]) { const c = mesh(new THREE.ConeGeometry(0.024, 0.06, 8), gold, g, sx, 0.405, 0.255); }
  // 红领圈
  const collar = mesh(new THREE.TorusGeometry(0.17, 0.04, 10, 28), red, g, 0, 0.66, 0.02);
  collar.rotation.x = Math.PI / 2;
  // 腿、脚
  for (const s of [-1, 1]) sph(0.10, body, g, s * 0.12, 0.09, 0.06, 1.0, 0.8, 1.3);
  // 手臂
  capsuleBetween([-0.20, 0.52, 0.06], [-0.38, 0.66, 0.26], 0.065, body, g);
  capsuleBetween([0.20, 0.52, 0.06], [0.34, 0.36, 0.12], 0.065, body, g);
  // 粉色小尾巴
  sph(0.07, petalM, g, -0.18, 0.34, -0.24, 0.8, 1.2, 0.8);

  // 头发底座：浅粉覆盖后脑和头顶
  const cap = mesh(new THREE.SphereGeometry(HR * 1.04, 40, 28, 0, Math.PI * 2, 0, Math.PI * 0.55), M('#f9c6d8'), g, ...HC);
  cap.scale.set(1.03, 0.80, HZ); cap.rotation.x = -1.25; // 只盖后脑，露出头顶张开的花瓣 // 压低，露出头顶张开的花瓣
  // 尖头花瓣：莲花/郁金香状，底部圆、顶端收成尖，略带厚度；分后层（玫红/深粉）和前层（深粉/浅粉）
  function petalGeo(len, wid, th) {
    const NU = 28, NV = 20;
    const pos = [], idx = [];
    for (let side = 0; side < 2; side++) {
      const base = pos.length / 3;
      for (let i = 0; i <= NU; i++) {
        const u = i / NU;
        // 宽度轮廓：底部圆，向上渐宽，再收到尖顶
        const wf = Math.pow(Math.sin(Math.PI * Math.pow(u, 0.75)), 0.9) * (1 - 0.15 * u);
        for (let k = 0; k <= NV; k++) {
          const v = k / NV * 2 - 1;
          const x = v * wid * 0.5 * wf;
          const y = u * len;
          // 花瓣沿长度略向前弯，横截面微凹
          const cup = 0.10 * len * v * v * wf;
          const bend = 0.06 * len * u * u;
          const t = th * Math.sqrt(Math.max(0, 1 - v * v)) * wf * (side === 0 ? 1 : -0.5);
          pos.push(x, y, cup + bend + t);
        }
      }
      for (let i = 0; i < NU; i++) for (let k = 0; k < NV; k++) {
        const a = base + i * (NV + 1) + k, b = a + NV + 1;
        if (side) idx.push(a, a + 1, b, a + 1, b + 1, b); else idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    return geo;
  }
  function petal(mat, x, y, z, len, wid, rz, rx = 0) {
    const m = new THREE.Mesh(petalGeo(len, wid, 0.10), mat);
    m.position.set(x, y, z); m.rotation.z = rz; m.rotation.x = rx; m.castShadow = true;
    g.add(m); return m;
  }
  const mag = M('#e8176c'), deep = M('#d9055a'), rose = M('#ef4a8c'), light = M('#f58ab4');
  // 圆头花瓣：原图是一层层张开的圆润花瓣，顶端圆，不是尖头。按花瓣中心摆放，从头顶向四周张开。
  function cpetal(mat, cx, cy, cz, len, wid, rz, rx = 0, th = 0.08) {
    const m = sph(1, mat, g, cx, cy, cz, wid / 2, len / 2, th);
    m.rotation.set(rx, 0, -rz); // rz 为正时花瓣顶端朝 +x
    return m;
  }
  const spread = (rz, r) => [Math.sin(rz) * r, Math.cos(rz) * r];
  const OX = 0.0, OY = 1.62;
  // 后层：外圈玫红花瓣
  const backP = [
    [-2.05, 0.34, 0.50, 0.34, deep, -0.22], [-1.45, 0.36, 0.54, 0.36, mag, -0.24],
    [-0.80, 0.38, 0.56, 0.38, rose, -0.26], [-0.25, 0.38, 0.54, 0.38, deep, -0.26],
    [0.30, 0.38, 0.56, 0.38, mag, -0.26], [0.85, 0.38, 0.54, 0.36, rose, -0.24],
    [1.50, 0.36, 0.52, 0.34, deep, -0.22], [2.05, 0.34, 0.48, 0.32, mag, -0.22],
  ];
  for (const [rz, r, len, wid, m, z] of backP) { const [dx, dy] = spread(rz, r); cpetal(m, OX + dx, OY + dy, z, len, wid, rz, 0.15); }
  // 中层：浅粉与玫红相间
  const midP = [
    [-1.70, 0.30, 0.46, 0.32, light, -0.06], [-1.05, 0.32, 0.50, 0.36, rose, -0.08],
    [-0.40, 0.33, 0.52, 0.36, light, -0.08], [0.35, 0.33, 0.52, 0.36, rose, -0.08],
    [1.05, 0.32, 0.50, 0.34, light, -0.08], [1.70, 0.30, 0.46, 0.32, rose, -0.06],
  ];
  for (const [rz, r, len, wid, m, z] of midP) { const [dx, dy] = spread(rz, r); cpetal(m, OX + dx, OY + dy, z, len, wid, rz, 0.0); }
  // 前层：较短的花瓣
  const frontP = [
    [-1.30, 0.26, 0.38, 0.30, rose, 0.08], [-0.55, 0.27, 0.40, 0.32, light, 0.10],
    [0.20, 0.27, 0.40, 0.32, rose, 0.10], [1.00, 0.26, 0.38, 0.30, light, 0.08],
  ];
  for (const [rz, r, len, wid, m, z] of frontP) { const [dx, dy] = spread(rz, r); cpetal(m, OX + dx, OY + dy, z, len, wid, rz, -0.1); }

  // 额前大花瓣：从中间向画面右侧斜扫下来的玫红花瓣，带粉色高光
  const bang = sph(0.25, petalM, g, 0.14, 1.57, 0.42, 1.35, 0.70, 0.40); bang.rotation.z = -0.45;
  const bang2 = sph(0.15, petalL, g, 0.08, 1.62, 0.48, 1.3, 0.45, 0.28); bang2.rotation.z = -0.45;
  const bangL = sph(0.15, petalL, g, -0.28, 1.59, 0.40, 1.2, 0.6, 0.40); bangL.rotation.z = 0.45;

  // 眼睛：绿色
  bigEye(g, HC, HR, HZ, -0.30, -0.08, { r: 0.21, iris: '#3fbf6a', lashes: true });
  bigEye(g, HC, HR, HZ, 0.30, -0.08, { r: 0.21, iris: '#3fbf6a', lashes: true });
  // 腮红
  for (const s of [-1, 1]) { const p = onSphere(HC, HR, s * 0.55, -0.28, HZ, -0.006); const b = sph(0.06, M('#f7a6bf'), g, ...p, 1.2, 0.7, 0.3); orientToSphere(b, HC, HR, HZ); }
  // 张嘴笑
  { const p = onSphere(HC, HR, 0.0, -0.40, HZ, -0.004);
    const mo = sph(0.065, M('#b3152a'), g, ...p, 1.2, 0.8, 0.4); orientToSphere(mo, HC, HR, HZ);
    const tg = sph(0.035, M('#f27a8a'), g, ...p, 1.0, 0.5, 0.42); orientToSphere(tg, HC, HR, HZ); tg.position.y -= 0.02;
  }

  // 花朵权杖：画面左侧举起
  const wand = new THREE.Group(); wand.position.set(-0.42, 0.80, 0.32); wand.rotation.z = 0.25; g.add(wand);
  mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.40, 8), M('#ffd93a'), wand, 0, 0.02, 0);
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; sph(0.05, petalL, wand, Math.cos(a) * 0.055, 0.25 + Math.sin(a) * 0.055, 0, 1, 1, 0.6); }
  sph(0.032, gold, wand, 0, 0.25, 0.03);
  sph(0.08, body, g, -0.41, 0.68, 0.33);
  return groundToZero(g);
}
