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
  const skin = M('#fbe3f0');
  const hair = M('#e27fb2'), hairD = M('#c75f9a'), hairL = M('#ee9cc6');
  const white = M('#fff8fc'), pink = M('#f4b9d8'), pinkD = M('#e996c2');
  const gold = M('#e9c14a', { roughness: 0.38, metalness: 0.2 });
  const lav = M('#d9c6ee');

  // 身后（画面右侧）：彩虹翅膀 + 金色竖琴
  const back = new THREE.Group(); back.position.set(0.02, 0.06, -0.1); back.rotation.y = 0.15; B.add(back);
  const cols = ['#9fdcf2', '#c9d99a', '#f6cf78', '#f29a86', '#c46fb0'];
  const wing = new THREE.Group(); back.add(wing);
  // 翅膀：几片叠在一起的彩虹羽毛，向外上方展开，末端向上卷
  const feather = (pts, radii, col, flat) => { const m = tubeAlong(pts, radii, M(col, { roughness: 0.5 }), 56, 18, flat); wing.add(m); return m; };
  feather([[0.42, 0.74, -0.16], [0.66, 0.7, -0.17], [0.9, 0.58, -0.18], [1.04, 0.46, -0.19], [1.0, 0.56, -0.19]], [0.1, 0.2, 0.22, 0.16, 0.05], cols[0], 0.35);
  feather([[0.42, 0.68, -0.18], [0.7, 0.6, -0.19], [0.96, 0.48, -0.2], [1.08, 0.42, -0.21], [1.06, 0.52, -0.21]], [0.1, 0.22, 0.24, 0.17, 0.05], cols[1], 0.35);
  feather([[0.42, 0.62, -0.2], [0.72, 0.52, -0.21], [1.0, 0.4, -0.22], [1.14, 0.38, -0.23], [1.12, 0.5, -0.23]], [0.1, 0.22, 0.24, 0.17, 0.05], cols[2], 0.35);
  feather([[0.42, 0.56, -0.22], [0.72, 0.44, -0.23], [1.0, 0.32, -0.24], [1.16, 0.32, -0.25], [1.14, 0.44, -0.25]], [0.1, 0.22, 0.24, 0.17, 0.05], cols[3], 0.35);
  feather([[0.4, 0.5, -0.24], [0.68, 0.36, -0.25], [0.94, 0.26, -0.26], [1.1, 0.26, -0.27], [1.08, 0.36, -0.27]], [0.1, 0.2, 0.22, 0.16, 0.05], cols[4], 0.35);
  // 竖琴：外框从左下的卷涡沿外侧弯到右上的卷涡；内侧一条斜边（音板边缘），中间一排琴弦
  const goldL = M('#f0c85a', { roughness: 0.32, metalness: 0.25 });
  const frame = [
    [0.5, 0.2, 0.3], [0.42, 0.16, 0.3], [0.36, 0.2, 0.3], [0.38, 0.28, 0.3], [0.45, 0.28, 0.3],
    [0.46, 0.38, 0.3], [0.5, 0.52, 0.3], [0.58, 0.68, 0.3], [0.68, 0.82, 0.3], [0.8, 0.92, 0.3],
    [0.9, 0.98, 0.3], [0.98, 0.96, 0.3], [1.0, 0.89, 0.3], [0.95, 0.85, 0.3], [0.9, 0.89, 0.3]
  ];
  back.add(tubeAlong(frame, [0.024, 0.032, 0.034, 0.03, 0.034, 0.038, 0.04, 0.04, 0.04, 0.038, 0.034, 0.03, 0.032, 0.026, 0.014], goldL, 140, 12));
  // 音板斜边：从左下卷涡附近斜向右上，接到彩虹翅膀根部
  const board = [[0.5, 0.2], [0.6, 0.3], [0.7, 0.4], [0.8, 0.5], [0.9, 0.6], [0.98, 0.68]];
  back.add(tubeAlong(board.map(p => [p[0], p[1], 0.29]), 0.02, goldL, 40, 10));
  // 琴弦：从外侧弯框连到音板斜边，大致竖向、略斜
  const strMat = M('#fff6dc', { roughness: 0.4 });
  const strings = [
    [[0.47, 0.36], [0.55, 0.25]],
    [[0.51, 0.5], [0.63, 0.33]],
    [[0.57, 0.64], [0.71, 0.41]],
    [[0.65, 0.77], [0.79, 0.49]],
    [[0.75, 0.87], [0.87, 0.57]],
    [[0.86, 0.95], [0.95, 0.65]],
  ];
  for (const [t, btm] of strings) rod([t[0], t[1], 0.3], [btm[0], btm[1], 0.3], 0.0065, strMat, back);

  // 头
  const head = new THREE.Group(); head.position.set(0, 1.12, 0); B.add(head);
  sph(0.47, skin, head, 0, -0.03, 0.02, 1.06, 0.98, 0.98);
  const face = facePatch(0.475, { iris: '#6a2a9a', iris2: '#b45ad0', smile: 'open', star: '#f6dc55', starX: -6, starY: 118, starR: 24, size: 1 }, 2.0, 1.8);
  face.scale.set(1.06, 0.98, 0.98); face.position.set(0, -0.03, 0.02); head.add(face);

  // 粉紫色长发：后脑、侧分刘海、右侧垂到腰的长发
  sph(0.48, hair, head, 0, 0.03, -0.08, 1.1, 1.04, 1.0);
  // 侧分刘海：从画面右上往左扫过额头
  beads(head, [[0.36, 0.26, 0.3], [0.18, 0.36, 0.36], [-0.06, 0.38, 0.38], [-0.28, 0.32, 0.34], [-0.42, 0.2, 0.26]], [0.12, 0.15, 0.15, 0.13, 0.09], hairL, 30);
  beads(head, [[0.3, 0.14, 0.36], [0.1, 0.24, 0.43], [-0.14, 0.25, 0.42], [-0.34, 0.16, 0.34]], [0.08, 0.1, 0.1, 0.07], hair, 24);
  // 左侧短发
  beads(head, [[-0.44, 0.16, 0.1], [-0.5, -0.08, 0.12], [-0.48, -0.32, 0.1], [-0.42, -0.48, 0.06]], [0.12, 0.13, 0.12, 0.07], hair, 24);
  // 右侧（画面右）垂下的长发：分成几缕，在头侧向前垂下，缕与缕之间有分界，末端带卷
  const lock = (pts, radii, mat, flat = 0.8) => { const m = tubeAlong(pts, radii, mat, 64, 18, flat); head.add(m); return m; };
  // 靠后一缕（略深），末端向后卷
  lock([[0.34, 0.3, -0.26], [0.46, 0.02, -0.32], [0.48, -0.36, -0.34], [0.46, -0.7, -0.32], [0.5, -0.94, -0.3], [0.6, -1.0, -0.28], [0.64, -0.9, -0.28]], [0.12, 0.14, 0.14, 0.13, 0.1, 0.06, 0.025], hairD, 0.85);
  // 中间一缕，最长，末端向外卷
  lock([[0.42, 0.28, -0.06], [0.54, 0.0, -0.1], [0.56, -0.36, -0.12], [0.54, -0.7, -0.12], [0.58, -0.98, -0.1], [0.7, -1.06, -0.08], [0.76, -0.96, -0.06], [0.7, -0.9, -0.06]], [0.11, 0.14, 0.14, 0.13, 0.11, 0.08, 0.05, 0.02], hair, 0.8);
  // 靠前外侧一缕（略浅），末端向内卷
  lock([[0.44, 0.22, 0.12], [0.54, -0.02, 0.1], [0.58, -0.3, 0.08], [0.56, -0.56, 0.08], [0.54, -0.78, 0.08], [0.62, -0.9, 0.08], [0.7, -0.84, 0.08], [0.66, -0.76, 0.08]], [0.09, 0.12, 0.12, 0.11, 0.1, 0.07, 0.045, 0.02], hairL, 0.8);
  // 贴着脸的一缕，较短，末端向外卷
  lock([[0.4, 0.2, 0.28], [0.48, 0.0, 0.28], [0.5, -0.22, 0.26], [0.52, -0.42, 0.24], [0.6, -0.54, 0.22], [0.66, -0.46, 0.22]], [0.07, 0.09, 0.09, 0.075, 0.05, 0.02], hair, 0.8);
  // 缕与缕之间的深色分界线
  const seam = (pts) => head.add(tubeAlong(pts, 0.012, hairD, 40, 8));
  seam([[0.5, 0.2, -0.17], [0.57, -0.06, -0.2], [0.58, -0.36, -0.21], [0.56, -0.66, -0.2], [0.58, -0.86, -0.18]]);
  seam([[0.52, 0.16, 0.02], [0.58, -0.08, 0.0], [0.6, -0.34, -0.01], [0.58, -0.6, 0.0], [0.58, -0.78, 0.0]]);
  seam([[0.48, 0.14, 0.21], [0.53, -0.06, 0.2], [0.55, -0.26, 0.18], [0.56, -0.44, 0.16]]);
  // 头顶发
  sph(0.26, hair, head, 0.06, 0.38, -0.02, 1.5, 0.7, 1.2);

  // 皇冠：白色/粉色小冠 + 金星
  const crown = new THREE.Group(); crown.position.set(0.12, 0.56, 0.1); crown.rotation.z = -0.12; crown.rotation.x = -0.1; crown.scale.setScalar(1.25); head.add(crown);
  for (let i = 0; i < 5; i++) {
    const a = (i - 2) / 2 * 0.5;
    const p = mesh(new THREE.ConeGeometry(0.06, 0.2 - Math.abs(i - 2) * 0.04, 12), white, crown, (i - 2) * 0.1, 0.08, 0.0);
    p.rotation.z = -a * 0.5;
  }
  sph(0.2, pink, crown, 0, -0.03, -0.02, 1.4, 0.4, 0.6);
  mesh(starSolid(0.15, 0.03), gold, crown, 0, 0.1, 0.08);

  // 身体：粉色连衣裙，白色荷叶边
  mesh(new THREE.CylinderGeometry(0.17, 0.22, 0.26, 28), pink, B, 0, 0.56, 0);
  mesh(new THREE.ConeGeometry(0.36, 0.3, 32), white, B, 0, 0.32, 0);
  mesh(new THREE.ConeGeometry(0.3, 0.26, 32), pink, B, 0, 0.4, 0.005);
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * Math.PI * 2;
    sph(0.055, white, B, Math.cos(a) * 0.34, 0.18, Math.sin(a) * 0.34, 1.1, 0.55, 1.1);
  }
  // 胸前金色吊坠
  sph(0.035, gold, B, 0, 0.64, 0.2);
  // 手臂
  sph(0.065, skin, B, -0.24, 0.58, 0.04, 1, 1.3, 1);
  sph(0.06, skin, B, -0.32, 0.52, 0.16);
  sph(0.065, skin, B, 0.24, 0.58, 0.02, 1, 1.3, 1);
  // 腿
  for (const s of [-1, 1]) {
    sph(0.06, skin, B, s * 0.09, 0.12, 0.02, 1, 1.2, 1);
    sph(0.065, lav, B, s * 0.09, 0.045, 0.05, 1, 0.6, 1.4);
  }

  // 爱心权杖（左手，画面左侧）
  const wand = new THREE.Group(); wand.position.set(-0.36, 0.52, 0.2); wand.rotation.z = 0.25; B.add(wand);
  mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 10), gold, wand, 0, 0.2, 0);
  const ring = mesh(new THREE.TorusGeometry(0.11, 0.02, 10, 28), gold, wand, 0, 0.56, 0);
  mesh(heartSolid(0.15, 0.04), M('#f48ab8'), wand, 0, 0.56, 0.005);
  sph(0.03, gold, wand, 0, 0.67, 0);
  sph(0.03, gold, wand, 0, -0.12, 0);

  settleFeet(g); g.userData.name = '极光'; return g;
}
