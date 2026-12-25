// ==== 共用建模小工具（内联，无 import）====
function H(THREE) {
  const V3 = THREE.Vector3;
  const M = (color, opt = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 0.62, metalness: 0 }, opt));
  const mesh = (geo, mat, parent, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true; m.receiveShadow = true;
    if (parent) parent.add(m);
    return m;
  };
  const sph = (r, mat, p, x, y, z, sx = 1, sy = 1, sz = 1) => {
    const m = mesh(new THREE.SphereGeometry(r, 32, 22), mat, p, x, y, z);
    m.scale.set(sx, sy, sz);
    return m;
  };
  // 沿曲线的变半径管子
  function tubeAlong(pts, radii, mat, seg = 48, radial = 16, flat = 1) {
    const curve = new THREE.CatmullRomCurve3(pts.map(p => new V3(p[0], p[1], p[2])));
    const rr = Array.isArray(radii) ? radii : pts.map(() => radii);
    const radiusAt = (u) => { const f = u * (rr.length - 1); const i = Math.min(rr.length - 2, Math.floor(f)); const t = f - i; return rr[i] * (1 - t) + rr[i + 1] * t; };
    const pos = [], idx = [];
    const frames = curve.computeFrenetFrames(seg, false);
    for (let i = 0; i <= seg; i++) {
      const u = i / seg, c = curve.getPointAt(u), r = Math.max(0.004, radiusAt(u));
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
    const cap = (u, sign) => {
      const c = curve.getPointAt(u);
      const base = pos.length / 3; pos.push(c.x, c.y, c.z);
      const i0 = (u === 0 ? 0 : seg) * (radial + 1);
      for (let j = 0; j < radial; j++) {
        if (sign > 0) idx.push(base, i0 + j, i0 + j + 1); else idx.push(base, i0 + j + 1, i0 + j);
      }
    };
    cap(0, -1); cap(1, 1);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true;
    return m;
  }
  // 沿曲线排布的一串球（珠子、卷发）
  function beads(parent, pts, radii, mat, n = 24, flat = 1) {
    const curve = new THREE.CatmullRomCurve3(pts.map(p => new V3(p[0], p[1], p[2])));
    const rr = Array.isArray(radii) ? radii : pts.map(() => radii);
    const radiusAt = (u) => { const f = u * (rr.length - 1); const i = Math.min(rr.length - 2, Math.floor(f)); const t = f - i; return rr[i] * (1 - t) + rr[i + 1] * t; };
    for (let i = 0; i <= n; i++) {
      const u = i / n, c = curve.getPointAt(u);
      sph(radiusAt(u), mat, parent, c.x, c.y, c.z, 1, 1, flat);
    }
  }
  function heartSolid(sz = 1, depth = 0.1) {
    const sh = new THREE.Shape();
    sh.moveTo(0, -0.5);
    sh.bezierCurveTo(-0.1, -0.3, -0.55, -0.25, -0.55, 0.12);
    sh.bezierCurveTo(-0.55, 0.45, -0.2, 0.5, 0, 0.25);
    sh.bezierCurveTo(0.2, 0.5, 0.55, 0.45, 0.55, 0.12);
    sh.bezierCurveTo(0.55, -0.25, 0.1, -0.3, 0, -0.5);
    const g = new THREE.ExtrudeGeometry(sh, { depth: depth / sz, bevelEnabled: true, bevelThickness: 0.04 / sz, bevelSize: 0.03 / sz, bevelSegments: 2, curveSegments: 14 });
    g.scale(sz, sz, sz); g.translate(0, 0, -depth / 2); return g;
  }
  function starSolid(s = 1, depth = 0.08, points = 5, inner = 0.45) {
    const sh = new THREE.Shape();
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 === 0 ? 0.5 : 0.5 * inner;
      const a = (i / (points * 2)) * Math.PI * 2 + Math.PI / 2;
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      if (i === 0) sh.moveTo(x, y); else sh.lineTo(x, y);
    }
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: depth / s, bevelEnabled: true, bevelThickness: 0.03 / s, bevelSize: 0.025 / s, bevelSegments: 2, curveSegments: 3 });
    g.scale(s, s, s); g.translate(0, 0, -depth / 2); return g;
  }
  // 闪电折线形状（平面挤出）
  function boltSolid(s = 1, depth = 0.05) {
    const P = [[0.05, 0.5], [-0.32, -0.02], [-0.08, -0.02], [-0.2, -0.5], [0.34, 0.08], [0.08, 0.08]];
    const sh = new THREE.Shape();
    P.forEach((p, i) => i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1]));
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: depth / s, bevelEnabled: false });
    g.scale(s, s, s); g.translate(0, 0, -depth / 2); return g;
  }
  /** 脸部贴图。opt: skin 底色, iris, wink(-1 画面左眼闭 / +1 画面右眼闭 / 'both'), smile 'open'|'arc'|'o'|'cat'|'fang', brows 'angry'|'sad'|null, star 额头星星颜色 */
  function faceDecal(opt = {}) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 512, 512);
    const cx = 256, eyeY = opt.eyeY ?? 250, dx = opt.eyeDx ?? 86;
    const ES = opt.eyeS ?? 1.15;
    const iris = opt.iris || '#3b6fd8';
    const iris2 = opt.iris2 || iris;
    const line = opt.line || '#2a1a25';
    if (opt.skin) { g.fillStyle = opt.skin; g.fillRect(0, 0, 512, 512); }
    for (const s of [-1, 1]) {
      const x = cx + s * dx;
      const closed = (opt.wink === s) || (opt.wink === 'both');
      if (closed) {
        g.strokeStyle = line; g.lineWidth = 13; g.lineCap = 'round';
        g.beginPath(); g.arc(x, eyeY - 4, 40 * ES, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
        g.lineWidth = 7;
        g.beginPath(); g.moveTo(x + s * 30, eyeY + 18); g.lineTo(x + s * 52, eyeY + 30); g.stroke();
      } else {
        // 眼白
        g.fillStyle = '#ffffff';
        g.beginPath(); g.ellipse(x, eyeY, 50 * ES, 62 * ES, 0, 0, Math.PI * 2); g.fill();
        // 虹膜渐变
        const grd = g.createRadialGradient(x, eyeY + 10, 4, x, eyeY + 4, 56 * ES);
        grd.addColorStop(0, iris2); grd.addColorStop(1, iris);
        g.fillStyle = grd;
        g.beginPath(); g.ellipse(x, eyeY + 3, 41 * ES, 54 * ES, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = opt.pupil || '#16122c';
        g.beginPath(); g.ellipse(x, eyeY + 2, 25 * ES, 36 * ES, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#ffffff';
        g.beginPath(); g.arc(x - 14 * ES, eyeY - 18 * ES, 15 * ES, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.arc(x + 13 * ES, eyeY + 20 * ES, 7 * ES, 0, Math.PI * 2); g.fill();
        // 上眼线
        g.strokeStyle = line; g.lineWidth = 9; g.lineCap = 'round';
        g.beginPath(); g.ellipse(x, eyeY, 50 * ES, 62 * ES, 0, Math.PI * 1.08, Math.PI * 1.92); g.stroke();
        if (opt.lashes !== false) {
          g.lineWidth = 6;
          g.beginPath(); g.moveTo(x + s * 42 * ES, eyeY - 32 * ES); g.lineTo(x + s * 60 * ES, eyeY - 48 * ES); g.stroke();
          g.beginPath(); g.moveTo(x + s * 30 * ES, eyeY - 50 * ES); g.lineTo(x + s * 40 * ES, eyeY - 64 * ES); g.stroke();
        }
        if (opt.lowerLid) {
          g.strokeStyle = opt.lowerLid; g.lineWidth = 5;
          g.beginPath(); g.ellipse(x, eyeY, 48 * ES, 60 * ES, 0, Math.PI * 0.2, Math.PI * 0.8); g.stroke();
        }
      }
      if (opt.brows) {
        g.strokeStyle = opt.browColor || line; g.lineWidth = 8; g.lineCap = 'round';
        g.beginPath();
        if (opt.brows === 'angry') { g.moveTo(x - s * 34, eyeY - 92); g.lineTo(x + s * 30, eyeY - 74); }
        else if (opt.brows === 'sad') { g.moveTo(x - s * 34, eyeY - 76); g.lineTo(x + s * 30, eyeY - 92); }
        else { g.moveTo(x - s * 30, eyeY - 84); g.quadraticCurveTo(x, eyeY - 96, x + s * 30, eyeY - 84); }
        g.stroke();
      }
      if (opt.blush !== false) {
        g.fillStyle = opt.blushColor || 'rgba(255,130,160,0.5)';
        g.beginPath(); g.ellipse(x + s * 34, eyeY + 74, 32, 17, 0, 0, Math.PI * 2); g.fill();
      }
    }
    const my = eyeY + (opt.mouthDy ?? 80);
    const mc = opt.mouthColor || '#8a2c45';
    if (opt.smile === 'open') {
      g.fillStyle = '#9c2a44';
      g.beginPath(); g.moveTo(cx - 38, my - 8); g.quadraticCurveTo(cx, my + 4, cx + 38, my - 8);
      g.quadraticCurveTo(cx + 30, my + 44, cx, my + 46); g.quadraticCurveTo(cx - 30, my + 44, cx - 38, my - 8); g.fill();
      g.fillStyle = '#ffffff';
      g.beginPath(); g.moveTo(cx - 31, my - 5); g.quadraticCurveTo(cx, my + 4, cx + 31, my - 5);
      g.quadraticCurveTo(cx, my + 9, cx - 31, my - 5); g.fill();
      g.fillStyle = '#f27a92';
      g.beginPath(); g.ellipse(cx, my + 31, 17, 9, 0, 0, Math.PI * 2); g.fill();
    } else if (opt.smile === 'fang') {
      g.fillStyle = '#9c2a44';
      g.beginPath(); g.moveTo(cx - 30, my - 6); g.quadraticCurveTo(cx, my + 2, cx + 30, my - 6);
      g.quadraticCurveTo(cx + 22, my + 34, cx, my + 36); g.quadraticCurveTo(cx - 22, my + 34, cx - 30, my - 6); g.fill();
      g.fillStyle = '#ffffff';
      g.beginPath(); g.moveTo(cx + 8, my - 2); g.lineTo(cx + 20, my - 3); g.lineTo(cx + 14, my + 12); g.fill();
      g.fillStyle = '#f27a92';
      g.beginPath(); g.ellipse(cx, my + 24, 13, 7, 0, 0, Math.PI * 2); g.fill();
    } else if (opt.smile === 'cat') {
      g.strokeStyle = mc; g.lineWidth = 8; g.lineCap = 'round';
      g.beginPath(); g.arc(cx - 12, my, 13, 0.1 * Math.PI, 0.9 * Math.PI); g.stroke();
      g.beginPath(); g.arc(cx + 12, my, 13, 0.1 * Math.PI, 0.9 * Math.PI); g.stroke();
    } else if (opt.smile === 'o') {
      g.fillStyle = mc;
      g.beginPath(); g.ellipse(cx, my + 6, 11, 14, 0, 0, Math.PI * 2); g.fill();
    } else if (opt.smile === 'dot') {
      g.fillStyle = mc;
      g.beginPath(); g.ellipse(cx, my + 6, 9, 7, 0, 0, Math.PI * 2); g.fill();
    } else if (opt.smile !== 'none') {
      g.strokeStyle = mc; g.lineWidth = 9; g.lineCap = 'round';
      g.beginPath(); g.arc(cx, my - 6, 24, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
    }
    if (opt.nose !== false) {
      g.fillStyle = opt.noseColor || '#e07088';
      g.beginPath(); g.ellipse(cx, eyeY + 50, 7, 5, 0, 0, Math.PI * 2); g.fill();
    }
    if (opt.star) {
      const sx = cx + (opt.starX || 0), sy = opt.starY ?? (eyeY - 120), R = opt.starR ?? 26;
      g.fillStyle = opt.star;
      g.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? R * 0.45 : R, a = i / 10 * Math.PI * 2 - Math.PI / 2;
        const x = sx + Math.cos(a) * r, y = sy + Math.sin(a) * r;
        i ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.closePath(); g.fill();
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    const mat = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false });
    return new THREE.Mesh(new THREE.PlaneGeometry(opt.size || 1.0, opt.size || 1.0), mat);
  }
  // 把贴图包在球面上：返回一块球面补片（thetaLength 弧度宽，phiLength 弧度高）
  function facePatch(R, opt = {}, theta = 1.9, phi = 1.7, cy = Math.PI / 2) {
    const fm = faceDecal(opt);
    const geo = new THREE.SphereGeometry(R, 48, 32, Math.PI / 2 - theta / 2, theta, cy - phi / 2, phi);
    fm.geometry = geo;
    fm.renderOrder = 2;
    return fm;
  }
  function settleFeet(group) {
    group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(group);
    group.position.y -= box.min.y;
    group.updateMatrixWorld(true);
    return group;
  }
  // 平滑曲面：球面上叠加平滑鼓包（用于云朵卷发、发缕）
  function blobSurface(R, bumps, mat, seg = 96) {
    const geo = new THREE.SphereGeometry(R, seg, Math.round(seg * 0.7));
    const p = geo.attributes.position;
    const v = new THREE.Vector3();
    const dirs = bumps.map(b => new THREE.Vector3(b.d[0], b.d[1], b.d[2]).normalize());
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const n = v.clone().normalize();
      let s = 1;
      bumps.forEach((b, k) => {
        const ang = Math.acos(Math.max(-1, Math.min(1, n.dot(dirs[k]))));
        const w = b.w;
        if (ang < w) { const t = ang / w; const f = (1 - t * t); s += b.h * f * f; }
      });
      v.copy(n).multiplyScalar(R * s);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true;
    return m;
  }
  // 沿曲线的螺旋麻花辫：strands 股圆管绕中心线扭转
  function ropeAlong(pts, radii, strands, turns, mat, opt = {}) {
    const curve = new THREE.CatmullRomCurve3(pts.map(p => new V3(p[0], p[1], p[2])));
    const seg = 160;
    const frames = curve.computeFrenetFrames(seg, false);
    const rr = Array.isArray(radii) ? radii : pts.map(() => radii);
    const radiusAt = (u) => { const f = u * (rr.length - 1); const i = Math.min(rr.length - 2, Math.floor(f)); const t = f - i; return rr[i] * (1 - t) + rr[i + 1] * t; };
    const grp = new THREE.Group();
    const off = opt.off ?? 0.42, sr = opt.sr ?? 0.62;
    for (let s = 0; s < strands; s++) {
      const sp = [], srad = [];
      for (let i = 0; i <= seg; i++) {
        const u = i / seg, c = curve.getPointAt(u), R = radiusAt(u);
        const a = u * turns * Math.PI * 2 + s / strands * Math.PI * 2 + (opt.phase || 0);
        const o = R * off;
        const Nv = frames.normals[i], Bv = frames.binormals[i];
        sp.push([c.x + o * (Math.cos(a) * Nv.x + Math.sin(a) * Bv.x), c.y + o * (Math.cos(a) * Nv.y + Math.sin(a) * Bv.y), c.z + o * (Math.cos(a) * Nv.z + Math.sin(a) * Bv.z)]);
        srad.push(Math.max(0.004, R * sr));
      }
      grp.add(tubeAlong(sp, srad, mat, seg, 14));
    }
    return grp;
  }
  // 两点之间的直杆
  function rod(a, b, r, mat, parent) {
    const A = new V3(a[0], a[1], a[2]), Bv = new V3(b[0], b[1], b[2]);
    const len = A.distanceTo(Bv);
    const m = mesh(new THREE.CylinderGeometry(r, r, len, 8), mat, parent);
    m.position.copy(A).add(Bv).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new V3(0, 1, 0), Bv.clone().sub(A).normalize());
    return m;
  }

  // 朝向稳定的变截面管：截面可分别指定“上下”厚度和“前后”厚度，避免 Frenet 标架扭转
  function lockTube(pts, radii, mat, opt = {}) {
    const up = opt.up ?? 1, fwd = opt.fwd ?? 1, seg = opt.seg ?? 64, radial = opt.radial ?? 24;
    const curve = new THREE.CatmullRomCurve3(pts.map(p => new V3(p[0], p[1], p[2])));
    const rr = Array.isArray(radii) ? radii : pts.map(() => radii);
    const radiusAt = (u) => { const f = u * (rr.length - 1); const i = Math.min(rr.length - 2, Math.floor(f)); const t = f - i; return rr[i] * (1 - t) + rr[i + 1] * t; };
    const pos = [], idx = [];
    const ref = new V3(0, 1, 0);
    for (let i = 0; i <= seg; i++) {
      const u = i / seg, c = curve.getPointAt(u), T = curve.getTangentAt(u).normalize();
      let U = ref.clone().sub(T.clone().multiplyScalar(ref.dot(T)));
      if (U.length() < 1e-3) U = new V3(0, 0, 1).sub(T.clone().multiplyScalar(T.z));
      U.normalize();
      const F = new V3().crossVectors(T, U).normalize();
      const r = Math.max(0.004, radiusAt(u));
      for (let j = 0; j <= radial; j++) {
        const v = j / radial * Math.PI * 2, cs = Math.cos(v) * up, sn = Math.sin(v) * fwd;
        pos.push(c.x + r * (cs * U.x + sn * F.x), c.y + r * (cs * U.y + sn * F.y), c.z + r * (cs * U.z + sn * F.z));
      }
    }
    for (let i = 0; i < seg; i++) for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j, b = (i + 1) * (radial + 1) + j;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    for (const [u, sg] of [[0, -1], [1, 1]]) {
      const c = curve.getPointAt(u); const base = pos.length / 3; pos.push(c.x, c.y, c.z);
      const i0 = (u === 0 ? 0 : seg) * (radial + 1);
      for (let j = 0; j < radial; j++) { if (sg > 0) idx.push(base, i0 + j, i0 + j + 1); else idx.push(base, i0 + j + 1, i0 + j); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true;
    return m;
  }
  return { lockTube, blobSurface, ropeAlong, rod, M, mesh, sph, tubeAlong, beads, heartSolid, starSolid, boltSolid, faceDecal, facePatch, settleFeet, V3 };
}

export default function create(THREE) {
  const { rod, M, mesh, sph, tubeAlong, beads, settleFeet, facePatch, starSolid, heartSolid } = H(THREE);
  const g = new THREE.Group(); const B = new THREE.Group(); g.add(B);

  const skin = M('#f3ddf2');
  const hair = M('#c9a6e6'), hairD = M('#a984cf'), hairL = M('#dcc2f0');
  const gold = M('#e8b93c', { roughness: 0.35, metalness: 0.3 });
  const goldL = M('#f6d36a', { roughness: 0.32, metalness: 0.25 });
  const gemPink = M('#f06ab0', { roughness: 0.25, metalness: 0.1 });
  const gemPurple = M('#b58ae6', { roughness: 0.25, metalness: 0.1 });
  const gemBlue = M('#7fb4ea', { roughness: 0.25, metalness: 0.1 });
  const dress = M('#bfe3f2'), dressD = M('#9fd0e8'), dressL = M('#e4f4fb');
  const white = M('#fbf8ff'), pearl = M('#fffdf4', { roughness: 0.3 });

  // 身后白色薄纱：从头后方向两侧和背后披下来，半透明、很薄，边缘柔软起伏
  {
    const veilMat = M('#f4efe0', { transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false, roughness: 0.9 });
    const NU = 48, NV = 28;
    const smooth = t => t * t * (3 - 2 * t);
    const P = (u, v) => {
      // u: -1 左 .. 1 右；v: 0 头顶后方 .. 1 下摆
      const au = Math.abs(u);
      // 披开的宽度：上方窄，往下逐渐展开
      const halfW = 0.22 + 0.70 * smooth(Math.min(1, v * 1.15));
      const x = u * halfW;
      // 纵向：从冠后垂下，先向后鼓出再落到地面附近
      const top = 1.50 - 0.10 * au * au;
      const hem = 0.05 + 0.07 * (0.5 + 0.5 * Math.cos(u * Math.PI * 5)) + 0.05 * au * au;
      const y = top + (hem - top) * v;
      // 前后：贴着后脑，中段向后飘，下摆略收回；横向加柔软的波浪褶皱
      const back = -0.40 - 0.30 * Math.sin(Math.min(1, v * 1.05) * Math.PI * 0.9) + 0.10 * v * v;
      const fold = 0.045 * Math.sin(u * Math.PI * 4 + v * 1.5) * (0.3 + 0.7 * v);
      const curveSide = -0.10 * (1 - au) * v; // 中间比两侧更往后
      return [x, y, back + fold + curveSide];
    };
    const pos = [], idx = [];
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) pos.push(...P(-1 + 2 * i / NU, j / NV));
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
      const k = j * (NU + 1) + i;
      idx.push(k, k + NU + 1, k + 1, k + 1, k + NU + 1, k + NU + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    const veil = new THREE.Mesh(geo, veilMat); veil.renderOrder = 2; B.add(veil);
    // 边缘一圈细细的浅色滚边，让薄纱的轮廓看得清
    {
      const edgeMat = M('#e6dcc4', { transparent: true, opacity: 0.9, roughness: 0.9 });
      const pts = [];
      for (let j = 0; j <= 12; j++) { const [x, y, z] = P(-1, j / 12); pts.push([x, y, z]); }
      for (let i = 1; i <= 40; i++) { const [x, y, z] = P(-1 + 2 * i / 40, 1); pts.push([x, y, z]); }
      for (let j = 11; j >= 0; j--) { const [x, y, z] = P(1, j / 12); pts.push([x, y, z]); }
      const curve = new THREE.CatmullRomCurve3(pts.map(q => new THREE.Vector3(...q)));
      B.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 160, 0.009, 6, false), edgeMat));
    }
    // 下摆和两侧边缘的金色小点，沿纱的边缘走
    for (let i = 0; i <= 14; i++) {
      const u = -1 + 2 * i / 14;
      const [x, y, z] = P(u, 0.97);
      sph(0.016, goldL, B, x, y + 0.03, z - 0.01);
    }
    for (const s of [-1, 1]) for (let j = 1; j <= 4; j++) {
      const [x, y, z] = P(s, 0.25 + 0.15 * j);
      sph(0.015, goldL, B, x - s * 0.01, y, z - 0.01);
    }
  }

  // 头
  const head = new THREE.Group(); head.position.set(0, 1.10, 0); B.add(head);
  sph(0.46, skin, head, 0, -0.02, 0.02, 1.06, 0.98, 0.98);
  const face = facePatch(0.465, { iris: '#6a3fc0', iris2: '#b48af0', smile: 'open', size: 1 }, 2.0, 1.8);
  face.scale.set(1.06, 0.98, 0.98); face.position.set(0, -0.02, 0.02); head.add(face);

  // 粉紫色长发：后脑一大片，两侧波浪长发垂到裙边
  sph(0.48, hair, head, 0, 0.02, -0.08, 1.1, 1.04, 1.0);
  sph(0.30, hair, head, 0, 0.30, -0.04, 1.4, 0.6, 1.1);
  const lock = (pts, radii, mat, flat = 0.75, parent = head) => { const m = tubeAlong(pts, radii, mat, 72, 18, flat); parent.add(m); return m; };
  // 刘海：中间分开，向两边弯
  lock([[-0.02, 0.40, 0.30], [-0.18, 0.36, 0.36], [-0.32, 0.26, 0.36], [-0.40, 0.12, 0.30]], [0.10, 0.12, 0.10, 0.04], hairL, 0.6);
  lock([[0.02, 0.40, 0.30], [0.18, 0.36, 0.36], [0.32, 0.26, 0.36], [0.40, 0.12, 0.30]], [0.10, 0.12, 0.10, 0.04], hairL, 0.6);
  // 左侧波浪长发
  lock([[-0.40, 0.22, 0.02], [-0.52, -0.02, 0.04], [-0.50, -0.30, 0.04], [-0.58, -0.56, 0.0], [-0.52, -0.82, -0.04], [-0.62, -1.00, -0.08]],
    [0.12, 0.15, 0.15, 0.14, 0.12, 0.04], hair, 0.8);
  lock([[-0.34, 0.10, -0.22], [-0.46, -0.20, -0.26], [-0.44, -0.52, -0.28], [-0.52, -0.82, -0.28], [-0.46, -1.02, -0.26]],
    [0.13, 0.16, 0.15, 0.13, 0.04], hairD, 0.8);
  // 右侧波浪长发
  lock([[0.40, 0.22, 0.02], [0.52, -0.02, 0.04], [0.50, -0.30, 0.04], [0.58, -0.56, 0.0], [0.52, -0.82, -0.04], [0.62, -1.00, -0.08]],
    [0.12, 0.15, 0.15, 0.14, 0.12, 0.04], hair, 0.8);
  lock([[0.34, 0.10, -0.22], [0.46, -0.20, -0.26], [0.44, -0.52, -0.28], [0.52, -0.82, -0.28], [0.46, -1.02, -0.26]],
    [0.13, 0.16, 0.15, 0.13, 0.04], hairD, 0.8);
  // 背后长发
  sph(0.36, hairD, head, 0, -0.40, -0.30, 1.25, 1.7, 0.6);
  // 右侧白色花饰
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2;
    sph(0.055, white, head, 0.44 + Math.cos(a) * 0.06, 0.12 + Math.sin(a) * 0.06, 0.22, 1, 1, 0.6);
  }
  sph(0.035, M('#f6d36a'), head, 0.44, 0.12, 0.27);

  // 珍珠发带 + 额头金色星饰
  {
    const band = [];
    for (let i = 0; i <= 16; i++) {
      const a = Math.PI * (0.12 + 0.76 * i / 16);
      band.push([-Math.cos(a) * 0.47, 0.20 + Math.sin(a) * 0.16, Math.sin(a) * 0.40 + 0.02]);
    }
    for (let i = 0; i < band.length; i++) {
      const p = band[i];
      sph(0.04, i % 3 === 1 ? M('#f6dc6a') : pearl, head, p[0], p[1], p[2]);
    }
    const star = mesh(starSolid(0.16, 0.03), gold, head, 0.0, 0.27, 0.45);
  }

  // 金色高皇冠：立体的冠圈，尖角是有厚度的立体尖，外面一圈金色镶边，镶粉色、紫色宝石
  {
    const crown = new THREE.Group(); crown.position.set(0, 0.40, -0.02); head.add(crown);
    const band = mesh(new THREE.CylinderGeometry(0.35, 0.38, 0.16, 48), gold, crown, 0, 0.06, 0);
    band.scale.z = 0.92;
    const rim = mesh(new THREE.TorusGeometry(0.38, 0.03, 12, 48), goldL, crown, 0, -0.01, 0);
    rim.rotation.x = Math.PI / 2; rim.scale.y = 0.92;
    const rim2 = mesh(new THREE.TorusGeometry(0.355, 0.025, 12, 48), goldL, crown, 0, 0.14, 0);
    rim2.rotation.x = Math.PI / 2; rim2.scale.y = 0.92;
    // 冠圈上的彩色珠子
    const beadCols = ['#f06ab0', '#f6d36a', '#7fd0e0', '#b58ae6', '#f6a0c8'];
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * Math.PI * 2;
      sph(0.03, M(beadCols[i % 5], { roughness: 0.3 }), crown, Math.cos(a) * 0.375, 0.065, Math.sin(a) * 0.345);
    }
    // 立体尖角：圆锥压扁成尖瓣，但前后仍有厚度；外面套一层稍大的金色镶边
    const spike = (w, h, mat, x, z, rz, goldEdge = true) => {
      const grp = new THREE.Group(); grp.position.set(x, 0.13, z); grp.rotation.z = rz; crown.add(grp);
      if (goldEdge) {
        const e = mesh(new THREE.ConeGeometry(w * 1.22, h * 1.06, 24), gold, grp, 0, h * 0.5, -0.012);
        e.scale.z = 0.62;
      }
      const c = mesh(new THREE.ConeGeometry(w, h, 24), mat, grp, 0, h * 0.5, 0.004);
      c.scale.z = 0.62;
      return grp;
    };
    const yel = M('#f7dc86', { roughness: 0.35, metalness: 0.15 });
    const pnk = M('#f28cc0', { roughness: 0.3 });
    const blu = M('#86c0ee', { roughness: 0.3 });
    // 后排金色尖角
    spike(0.08, 0.50, goldL, -0.27, -0.18, 0.38, false);
    spike(0.08, 0.50, goldL, 0.27, -0.18, -0.38, false);
    spike(0.09, 0.64, goldL, 0.0, -0.24, 0, false);
    // 前排
    spike(0.085, 0.40, yel, -0.31, 0.05, 0.48);
    spike(0.10, 0.52, pnk, -0.16, 0.13, 0.22);
    spike(0.11, 0.70, yel, 0.0, 0.17, 0);
    spike(0.10, 0.52, blu, 0.16, 0.13, -0.22);
    spike(0.085, 0.40, yel, 0.31, 0.05, -0.48);
    // 宝石：立体多面体
    const gem = (mat, x, y, z, sx, sy) => { const m = mesh(new THREE.OctahedronGeometry(1, 0), mat, crown, x, y, z); m.scale.set(sx, sy, sx * 0.55); return m; };
    gem(gemPurple, 0.0, 0.50, 0.27, 0.075, 0.11);
    gem(gemPink, -0.16, 0.38, 0.22, 0.05, 0.075);
    gem(gemPink, 0.16, 0.38, 0.22, 0.05, 0.075);
    gem(gemBlue, -0.30, 0.28, 0.13, 0.04, 0.055);
    gem(gemBlue, 0.30, 0.28, 0.13, 0.04, 0.055);
    // 尖顶金色小珠
    const tip = (x, y, z, r) => { sph(r, goldL, crown, x, y, z); sph(r * 0.55, goldL, crown, x, y + r * 1.6, z); };
    tip(0, 0.86, 0.17, 0.032);
    tip(-0.19, 0.68, 0.13, 0.026);
    tip(0.19, 0.68, 0.13, 0.026);
    tip(-0.40, 0.55, 0.05, 0.022);
    tip(0.40, 0.55, 0.05, 0.022);
    tip(-0.30, 0.66, -0.18, 0.022);
    tip(0.30, 0.66, -0.18, 0.022);
    tip(0, 0.80, -0.24, 0.026);
  }

  // 身体：浅蓝白长裙
  mesh(new THREE.CylinderGeometry(0.16, 0.20, 0.22, 28), dressL, B, 0, 0.60, 0);
  mesh(new THREE.CylinderGeometry(0.20, 0.40, 0.42, 32), dress, B, 0, 0.32, 0);
  // 金色裙摆边
  const hem = mesh(new THREE.TorusGeometry(0.39, 0.03, 10, 40), goldL, B, 0, 0.12, 0);
  hem.rotation.x = Math.PI / 2;
  // 裙上白色花纹
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2 + 0.3;
    sph(0.035, white, B, Math.cos(a) * 0.31, 0.30, Math.sin(a) * 0.31, 1, 0.6, 0.5);
  }
  // 胸前金色吊坠
  const pend = mesh(heartSolid(0.10, 0.03), gold, B, 0, 0.62, 0.19);
  sph(0.025, gemPink, B, 0, 0.62, 0.21);
  // 手臂
  sph(0.06, skin, B, -0.22, 0.60, 0.06, 1, 1.3, 1);
  sph(0.055, skin, B, -0.28, 0.52, 0.14);
  sph(0.06, skin, B, 0.22, 0.60, 0.06, 1, 1.3, 1);
  sph(0.055, skin, B, 0.28, 0.52, 0.14);
  // 腿和金色小鞋
  for (const s of [-1, 1]) {
    sph(0.05, skin, B, s * 0.09, 0.10, 0.02, 1, 1.1, 1);
    sph(0.06, goldL, B, s * 0.09, 0.04, 0.05, 1, 0.6, 1.4);
  }

  settleFeet(g); g.userData.name = '曙光'; return g;
}
