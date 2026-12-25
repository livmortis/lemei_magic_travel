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
  const { lockTube, ropeAlong, M, mesh, sph, tubeAlong, beads, settleFeet, facePatch } = H(THREE);
  const g = new THREE.Group(); const B = new THREE.Group(); g.add(B);
  const skin = M('#fff1d6'), skinD = M('#f6e2bd');
  const hair = M('#f6cc2a'), hairD = M('#d9a814');
  const hatC = M('#f3d27e'), hatD = M('#e2b95e');
  const white = M('#fffdf8'), dress = M('#fffaf0'), yellow = M('#f8d64a');
  const green = M('#86c42c'), pink = M('#f08ab0'), pinkL = M('#f7c3d6');
  const gold = M('#e8b82a', { roughness: 0.4 });

  // 头
  const head = new THREE.Group(); head.position.set(0, 1.08, 0); B.add(head);
  sph(0.5, skin, head, 0, 0, 0, 1.06, 0.96, 0.98);
  const face = facePatch(0.5 * 1.005, { iris: '#1f5fa8', iris2: '#5fb4ea', wink: 1, smile: 'open', size: 1 }, 2.0, 1.75);
  face.scale.set(1.06, 0.96, 0.98); head.add(face);

  // 头发：后脑 + 两侧金色卷发
  sph(0.5, hair, head, 0, 0.02, -0.08, 1.08, 1.0, 0.98);
  // 刘海（帽檐下露出的一缕）
  beads(head, [[-0.3, 0.3, 0.36], [-0.12, 0.36, 0.42], [0.1, 0.37, 0.42], [0.3, 0.3, 0.36]], [0.08, 0.1, 0.1, 0.08], hair, 14);
  for (const s of [-1, 1]) {
    // 侧边粗麻花辫：连续的双股螺旋，末端向外卷起
    const pts = s < 0
      ? [[-0.42, 0.22, 0.08], [-0.56, 0.0, 0.1], [-0.62, -0.3, 0.08], [-0.66, -0.58, 0.02], [-0.78, -0.78, -0.02], [-0.98, -0.8, -0.04], [-1.04, -0.62, -0.04], [-0.92, -0.52, -0.02], [-0.86, -0.6, 0.0]]
      : [[0.42, 0.22, 0.06], [0.56, 0.05, 0.08], [0.62, -0.22, 0.06], [0.6, -0.48, 0.0], [0.72, -0.64, -0.04], [0.88, -0.58, -0.06], [0.88, -0.4, -0.04], [0.78, -0.38, -0.02]];
    const radii = s < 0 ? [0.18, 0.22, 0.23, 0.22, 0.2, 0.16, 0.12, 0.08, 0.04] : [0.18, 0.22, 0.22, 0.2, 0.17, 0.13, 0.09, 0.05];
    const rope = ropeAlong(pts, radii, 2, s < 0 ? 4.2 : 3.4, hair, { off: 0.44, sr: 0.66 });
    head.add(rope);
    // 辫子中心的填充，避免股间透空
    const core = lockTube(pts, radii.map(r => r * 0.72), hair, { up: 1, fwd: 1 });
    head.add(core);
  }
  // 粉色发带
  for (const s of [-1, 1]) {
    const tie = mesh(new THREE.TorusGeometry(0.225, 0.03, 10, 24), pink, head, s * 0.61, -0.34, 0.08);
    tie.rotation.y = Math.PI / 2; tie.rotation.x = 0.2;
  }

  // 女巫帽：宽檐 + 高尖顶（略向后弯）
  const hat = new THREE.Group(); hat.position.set(0, 1.36, 0.02); hat.rotation.z = 0.06; hat.rotation.x = -0.08; B.add(hat);
  const brim = mesh(new THREE.CylinderGeometry(0.9, 0.95, 0.05, 56), hatC, hat, 0, 0, 0);
  brim.scale.set(1.0, 1, 0.86);
  const under = mesh(new THREE.CylinderGeometry(0.93, 0.93, 0.02, 56), hatD, hat, 0, -0.03, 0);
  under.scale.set(1.0, 1, 0.86);
  // 白色荷叶边
  for (let i = 0; i < 26; i++) {
    const a = i / 26 * Math.PI * 2;
    sph(0.085, white, hat, Math.cos(a) * 0.92, 0.0, Math.sin(a) * 0.79, 1.2, 0.55, 1.05);
  }
  // 帽身
  const cone = tubeAlong([[0, 0.0, 0], [0, 0.2, -0.02], [0.0, 0.42, -0.05], [0.02, 0.62, -0.1], [0.08, 0.8, -0.18], [0.16, 0.9, -0.3]], [0.47, 0.4, 0.32, 0.23, 0.12, 0.02], hatC, 40, 32);
  hat.add(cone);
  // 白色大花
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2;
    sph(0.085, white, hat, -0.2 + Math.cos(a) * 0.1, 0.5 + Math.sin(a) * 0.1, 0.27, 1, 1, 0.45);
  }
  sph(0.04, gold, hat, -0.2, 0.5, 0.32);
  // 绿色月牙
  const moon = mesh(new THREE.TorusGeometry(0.1, 0.036, 10, 24, Math.PI * 1.4), green, hat, 0.17, 0.58, 0.2);
  moon.rotation.z = Math.PI * 0.55;

  // 身体：白色连衣裙
  const torso = mesh(new THREE.CylinderGeometry(0.2, 0.34, 0.42, 32), dress, B, 0, 0.42, 0.0);
  sph(0.21, dress, B, 0, 0.6, 0, 1, 0.7, 0.95);
  // 黄色裙摆荷叶边
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * Math.PI * 2;
    sph(0.06, yellow, B, Math.cos(a) * 0.32, 0.22, Math.sin(a) * 0.32, 1.1, 0.6, 1.1);
  }
  // 腿和鞋
  for (const s of [-1, 1]) {
    sph(0.075, white, B, s * 0.1, 0.13, 0.02, 1, 1.3, 1);
    sph(0.08, white, B, s * 0.1, 0.05, 0.05, 1, 0.6, 1.3);
  }
  // 手臂抱着娃娃
  sph(0.07, skin, B, -0.25, 0.52, 0.1, 1, 1.3, 1);
  sph(0.065, skin, B, -0.2, 0.42, 0.24);
  sph(0.07, skin, B, 0.25, 0.52, 0.1, 1, 1.3, 1);
  sph(0.065, skin, B, 0.3, 0.44, 0.22);

  // 娃娃（抱在右侧）
  const doll = new THREE.Group(); doll.position.set(0.36, 0.5, 0.3); doll.rotation.z = -0.15; B.add(doll);
  sph(0.13, M('#fbe3d8'), doll, 0, 0.12, 0, 1, 0.95, 0.95);
  sph(0.1, pinkL, doll, 0, -0.04, 0.0, 1.1, 0.9, 0.95);
  const df = facePatch(0.132, { iris: '#2a6fc0', iris2: '#6fb8ee', smile: 'arc', lashes: false, size: 1, eyeS: 1.0 }, 1.8, 1.6);
  doll.add(df); df.position.y = 0.12;
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2;
    sph(0.03, pink, doll, Math.cos(a) * 0.04, 0.25 + Math.sin(a) * 0.04, 0.06, 1, 1, 0.5);
  }
  sph(0.05, skin, doll, -0.12, 0.0, 0.04); sph(0.05, skin, doll, 0.12, 0.0, 0.04);

  settleFeet(g); g.userData.name = '月光'; return g;
}
