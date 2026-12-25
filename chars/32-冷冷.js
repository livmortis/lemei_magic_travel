/** 32 冷冷 — 浅冰蓝身体 + 白色蓬松向上的冰发 + 半闭的冷淡眼神 + 蓝色冰棍 */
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
  const ice = M('#d6f3fa', { emissive: '#bfeaf4', emissiveIntensity: 0.25 }), iceD = M('#c4e9f3', { emissive: '#bfeaf4', emissiveIntensity: 0.2 });
  const white = M('#f8fcff'), whiteD = M('#e4f0fb');
  const hairBlue = M('#e6f1fb');

  const HC = [0, 1.20, 0], HR = 0.60, HZ = 0.93;
  sph(HR, ice, g, ...HC, 1.04, 0.98, HZ);
  // 身体
  sph(0.30, ice, g, 0, 0.42, 0, 1.0, 1.08, 0.92);
  sph(0.18, M('#ffffff'), g, 0, 0.40, 0.20, 1.0, 1.15, 0.45);
  // 蓝色衣领
  const col = mesh(new THREE.TorusGeometry(0.19, 0.04, 10, 28), M('#4aa8e0'), g, 0, 0.68, 0.02);
  col.rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) { const c = sph(0.07, M('#4aa8e0'), g, s * 0.08, 0.64, 0.22, 1.2, 0.6, 0.5); c.rotation.z = s * 0.4; }
  // 腿
  for (const s of [-1, 1]) { const l = capsuleBetween([s * 0.13, 0.26, 0.02], [s * 0.16, 0.08, 0.06], 0.085, ice, g); }
  for (const s of [-1, 1]) sph(0.10, ice, g, s * 0.17, 0.07, 0.10, 1.0, 0.7, 1.3);

  // 手臂：画面左（-x）抬起拿冰棍
  capsuleBetween([-0.22, 0.52, 0.06], [-0.40, 0.62, 0.18], 0.075, ice, g);
  sph(0.08, ice, g, -0.42, 0.64, 0.20);
  capsuleBetween([0.22, 0.52, 0.06], [0.36, 0.40, 0.12], 0.075, ice, g);
  // 冰棍
  const pop = new THREE.Group(); pop.position.set(-0.50, 0.80, 0.26); pop.rotation.z = 0.35; g.add(pop);
  const pb = mesh(new THREE.BoxGeometry(0.16, 0.26, 0.07), M('#6cc4f0'), pop, 0, 0.06, 0);
  sph(0.08, M('#6cc4f0'), pop, 0, 0.19, 0, 1, 0.6, 0.45);
  mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.12, 8), M('#f2dcae'), pop, 0, -0.12, 0);

  // 头发：后脑淡蓝底层 + 白色向上蓬起的发束
  const back = mesh(new THREE.SphereGeometry(HR * 1.04, 40, 28, 0, Math.PI * 2, 0, Math.PI * 0.62), hairBlue, g, 0, 1.22, -0.03);
  back.scale.set(1.04, 1.0, HZ);
  back.rotation.x = -0.35;
  // 白色火焰状头发：一整片连贯的白发，从额头向后上方扫起；每缕是从发根宽、到发梢收尖并带卷的曲面，
  // 各缕底部互相重叠连成一片，只有上半段分开，发梢是尖的
  {
    const locks = [
      // [中心线点 [x,y,z]..., 根部半宽, 厚度, 卷曲方向]
      { p: [[-0.10, 1.52, 0.30], [-0.30, 1.66, 0.16], [-0.46, 1.84, -0.02], [-0.52, 2.00, -0.14], [-0.40, 2.06, -0.16]], w: 0.30, t: 0.10, curl: -1 },
      { p: [[-0.04, 1.54, 0.30], [-0.16, 1.76, 0.16], [-0.28, 1.98, -0.02], [-0.32, 2.16, -0.16], [-0.18, 2.22, -0.20]], w: 0.30, t: 0.11, curl: -1 },
      { p: [[0.02, 1.56, 0.30], [0.00, 1.80, 0.16], [-0.06, 2.04, 0.00], [-0.10, 2.22, -0.14], [0.04, 2.28, -0.18]], w: 0.30, t: 0.11, curl: 1 },
      { p: [[0.08, 1.56, 0.28], [0.16, 1.78, 0.14], [0.20, 2.00, -0.02], [0.18, 2.16, -0.14], [0.30, 2.20, -0.16]], w: 0.28, t: 0.10, curl: 1 },
      { p: [[0.12, 1.54, 0.24], [0.30, 1.70, 0.10], [0.40, 1.88, -0.06], [0.38, 2.02, -0.16], [0.48, 2.06, -0.18]], w: 0.26, t: 0.09, curl: 1 },
    ];
    const mat = new THREE.MeshStandardMaterial({ color: '#fbfdff', roughness: 0.7, side: THREE.DoubleSide });
    const NU = 40, NV = 20;
    for (const L of locks) {
      const curve = new THREE.CatmullRomCurve3(L.p.map(q => new V3(q[0], q[1], q[2])));
      const pos = [], idx = [];
      const frames = curve.computeFrenetFrames(NU, false);
      for (let side = 0; side < 2; side++) {
        const base = pos.length / 3;
        for (let i = 0; i <= NU; i++) {
          const u = i / NU, c = curve.getPointAt(u);
          const Nv = frames.normals[i], Bv = frames.binormals[i];
          // 宽度：根部宽，后半段逐渐收窄，末端收成尖
          let wf;
          if (u < 0.45) wf = 1 - 0.15 * (u / 0.45);
          else wf = 0.85 * Math.pow(1 - (u - 0.45) / 0.55, 0.55);
          const hw = L.w * wf;
          // 发梢处的卷：末端沿厚度方向弯
          const curlAmt = u > 0.7 ? L.curl * 0.10 * Math.pow((u - 0.7) / 0.3, 1.5) : 0;
          for (let k = 0; k <= NV; k++) {
            const v = k / NV * 2 - 1;
            const dome = Math.sqrt(Math.max(0, 1 - v * v));
            const th = (side === 0 ? L.t : -L.t * 0.6) * dome * (0.4 + 0.6 * wf);
            const px = c.x + v * hw * Nv.x + (th + curlAmt * dome) * Bv.x;
            const py = c.y + v * hw * Nv.y + (th + curlAmt * dome) * Bv.y;
            const pz = c.z + v * hw * Nv.z + (th + curlAmt * dome) * Bv.z;
            pos.push(px, py, pz);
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
      g.add(new THREE.Mesh(geo, mat));
    }
  }
  // 发根处的白色底，把各缕根部连成一片，盖住与头的接缝
  sph(0.40, white, g, -0.02, 1.58, 0.06, 1.25, 0.62, 0.95);
  sph(0.30, white, g, -0.22, 1.66, -0.02, 1.0, 0.8, 0.9);

  // 刘海：额头上白色斜分，与发根连成一片
  const fringe = sph(0.26, white, g, 0.14, 1.55, 0.38, 1.5, 0.6, 0.5); fringe.rotation.z = -0.35;
  const fringe2 = sph(0.18, white, g, -0.24, 1.52, 0.40, 1.3, 0.6, 0.5); fringe2.rotation.z = 0.4;

  // 眼睛：半闭、冷淡，蓝色
  bigEye(g, HC, HR, HZ, -0.30, -0.08, { r: 0.20, iris: '#2f86d8', pupil: '#0c1a33', lashes: true });
  bigEye(g, HC, HR, HZ, 0.30, -0.08, { r: 0.20, iris: '#2f86d8', pupil: '#0c1a33', lashes: true });
  // 上眼睑：用肤色盖住眼睛上半部
  for (const s of [-1, 1]) {
    const p = onSphere(HC, HR, s * 0.30, -0.02, HZ, 0.012);
    const lid = sph(0.125, ice, g, ...p, 1.15, 0.55, 0.45); orientToSphere(lid, HC, HR, HZ);
    // 上眼线
    const lp = onSphere(HC, HR, s * 0.30, -0.035, HZ, 0.03);
    const line = mesh(new THREE.TorusGeometry(0.125, 0.012, 6, 20, Math.PI), M('#2a6fb8'), g, ...lp);
    orientToSphere(line, HC, HR, HZ);
  }
  // 冷淡的眉毛，向中间下压
  for (const s of [-1, 1]) {
    const p = onSphere(HC, HR, s * 0.28, 0.13, HZ, 0.006);
    const b = sph(0.05, M('#6f93c8'), g, ...p, 1.5, 0.11, 0.3); orientToSphere(b, HC, HR, HZ); b.rotateZ(s * 0.35);
  }
  // 小嘴，平/微撇
  { const p = onSphere(HC, HR, 0.0, -0.40, HZ, -0.002);
    const mo = mesh(new THREE.CapsuleGeometry(0.008, 0.05, 4, 8), M('#6a8aa8'), g, ...p);
    orientToSphere(mo, HC, HR, HZ); mo.rotateZ(Math.PI / 2);
  }
  return groundToZero(g);
}
