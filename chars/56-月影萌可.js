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

  const skin = M('#f1e2f4');
  const hair = M('#cfc3e2'), hairD = M('#b3a4cc'), hairL = M('#e2d8f0');
  const dark = M('#2a2238', { roughness: 0.4, metalness: 0.2 });
  const darkL = M('#3d3152', { roughness: 0.4, metalness: 0.2 });
  const gem = M('#a45ad8', { roughness: 0.22, metalness: 0.15 });
  const gemL = M('#d29af0', { roughness: 0.22, metalness: 0.1 });
  const dress = M('#4a2a6e'), dressD = M('#341c52'), dressL = M('#6a3f96');
  const gold = M('#e8b93c', { roughness: 0.35, metalness: 0.3 });
  const white = M('#f6f2fb');

  // 头
  const head = new THREE.Group(); head.position.set(0, 1.10, 0); B.add(head);
  sph(0.46, skin, head, 0, -0.02, 0.02, 1.06, 0.98, 0.98);
  const face = facePatch(0.465, { iris: '#8a3fb8', iris2: '#d08ae8', smile: 'arc', size: 1 }, 2.0, 1.8);
  face.scale.set(1.06, 0.98, 0.98); face.position.set(0, -0.02, 0.02); head.add(face);

  // 淡紫灰长发
  sph(0.48, hair, head, 0, 0.02, -0.08, 1.1, 1.04, 1.0);
  const lock = (pts, radii, mat, flat = 0.75) => { const m = tubeAlong(pts, radii, mat, 72, 18, flat); head.add(m); return m; };
  // 刘海：左右两缕分开的斜刘海，中间留出额头，额头中央垂下一缕卷起来的小刘海
  const bangD = M('#9a8ab8');
  const bangL = M('#d8cdea');
  // 左刘海：从左侧太阳穴向上，再斜向中间，末端停在额头左侧
  lock([[-0.46, 0.16, 0.20], [-0.42, 0.30, 0.32], [-0.30, 0.34, 0.40], [-0.20, 0.26, 0.44], [-0.14, 0.14, 0.45], [-0.12, 0.06, 0.445]], [0.07, 0.11, 0.12, 0.10, 0.06, 0.015], bangD, 0.6);
  // 右刘海
  lock([[0.46, 0.16, 0.20], [0.42, 0.30, 0.32], [0.30, 0.34, 0.40], [0.20, 0.26, 0.44], [0.14, 0.14, 0.45], [0.12, 0.06, 0.445]], [0.07, 0.11, 0.12, 0.10, 0.06, 0.015], bangD, 0.6);
  // 额头中央的小卷：原图是一缕浅色的问号形小卷，从发际垂到额头中间再向一侧卷起
  const curl = M('#e6ddf4');
  lock([[0.02, 0.42, 0.36], [0.05, 0.34, 0.43], [0.04, 0.26, 0.47], [-0.02, 0.19, 0.485], [-0.10, 0.20, 0.48], [-0.13, 0.27, 0.465], [-0.08, 0.32, 0.455], [-0.03, 0.28, 0.465]],
    [0.05, 0.065, 0.065, 0.06, 0.05, 0.038, 0.026, 0.012], curl, 0.75);

  // 左侧长发，向外展开再垂下
  lock([[-0.40, 0.20, 0.02], [-0.54, 0.00, 0.04], [-0.58, -0.30, 0.02], [-0.66, -0.56, -0.02], [-0.78, -0.76, -0.06], [-0.92, -0.84, -0.08]],
    [0.12, 0.15, 0.15, 0.14, 0.11, 0.03], hair, 0.8);
  lock([[-0.34, 0.08, -0.22], [-0.48, -0.22, -0.26], [-0.54, -0.52, -0.28], [-0.66, -0.78, -0.28], [-0.80, -0.88, -0.26]],
    [0.13, 0.16, 0.15, 0.12, 0.03], hairD, 0.8);
  // 右侧长发
  lock([[0.40, 0.20, 0.02], [0.54, 0.00, 0.04], [0.58, -0.30, 0.02], [0.66, -0.56, -0.02], [0.78, -0.76, -0.06], [0.92, -0.84, -0.08]],
    [0.12, 0.15, 0.15, 0.14, 0.11, 0.03], hair, 0.8);
  lock([[0.34, 0.08, -0.22], [0.48, -0.22, -0.26], [0.54, -0.52, -0.28], [0.66, -0.78, -0.28], [0.80, -0.88, -0.26]],
    [0.13, 0.16, 0.15, 0.12, 0.03], hairD, 0.8);
  // 背后长发
  sph(0.36, hairD, head, 0, -0.42, -0.30, 1.25, 1.7, 0.6);

  // 黑色尖皇冠
  {
    const crown = new THREE.Group(); crown.position.set(0, 0.40, -0.02); head.add(crown);
    const band = mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.16, 40), dark, crown, 0, 0.06, 0);
    band.scale.z = 0.92;
    const rim = mesh(new THREE.TorusGeometry(0.375, 0.022, 10, 40), darkL, crown, 0, -0.01, 0);
    rim.rotation.x = Math.PI / 2; rim.scale.y = 0.92;
    // 冠圈上的紫色菱形宝石
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * (0.08 + 0.84 * i / 6);
      const m = mesh(new THREE.OctahedronGeometry(i === 3 ? 0.06 : 0.045, 0), i % 2 ? gem : gemL, crown, -Math.cos(a) * 0.38, 0.06, Math.sin(a) * 0.35);
      m.scale.set(0.8, 1.2, 0.5);
    }
    // 立体尖角：圆锥压扁，前后仍有厚度
    const spike = (w, h, mat, x, z, rz) => {
      const grp = new THREE.Group(); grp.position.set(x, 0.13, z); grp.rotation.z = rz; crown.add(grp);
      const c = mesh(new THREE.ConeGeometry(w, h, 5), mat, grp, 0, h * 0.5, 0);
      c.scale.z = 0.7; c.rotation.y = Math.PI / 5;
      return grp;
    };
    // 后排尖角
    spike(0.08, 0.50, darkL, -0.24, -0.18, 0.3);
    spike(0.08, 0.50, darkL, 0.24, -0.18, -0.3);
    // 前排：中间最高的尖，两侧向外斜的尖
    spike(0.085, 0.42, dark, -0.32, 0.04, 0.55);
    spike(0.095, 0.56, darkL, -0.17, 0.12, 0.25);
    spike(0.11, 0.74, dark, 0.0, 0.16, 0);
    spike(0.095, 0.56, darkL, 0.17, 0.12, -0.25);
    spike(0.085, 0.42, dark, 0.32, 0.04, -0.55);
    // 中间尖上的紫色宝石
    const cg = mesh(new THREE.OctahedronGeometry(0.055, 0), gem, crown, 0, 0.52, 0.28); cg.scale.set(0.8, 1.3, 0.5);
    // 尖顶小珠
    sph(0.028, darkL, crown, 0, 0.90, 0.16);
    const top = mesh(new THREE.OctahedronGeometry(0.035, 0), gemL, crown, 0, 0.93, 0.16);
    sph(0.02, darkL, crown, -0.44, 0.56, 0.02);
    sph(0.02, darkL, crown, 0.44, 0.56, 0.02);
  }

  // 身体：深紫色长裙，波浪裙摆
  mesh(new THREE.CylinderGeometry(0.16, 0.20, 0.22, 28), dressD, B, 0, 0.60, 0);
  mesh(new THREE.CylinderGeometry(0.20, 0.40, 0.42, 32), dress, B, 0, 0.32, 0);
  // 裙摆波浪边
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2;
    sph(0.06, i % 2 ? dress : dressL, B, Math.cos(a) * 0.39, 0.12, Math.sin(a) * 0.39, 1.1, 0.6, 1.1);
  }
  // 胸前蝴蝶结和金色心形吊坠
  for (const s of [-1, 1]) { const bw = sph(0.07, dressD, B, s * 0.07, 0.66, 0.19, 1.2, 0.7, 0.5); bw.rotation.z = s * 0.4; }
  const pend = mesh(heartSolid(0.11, 0.03), gold, B, 0, 0.60, 0.21);
  sph(0.022, gem, B, 0, 0.60, 0.23);
  // 手臂
  sph(0.06, skin, B, -0.22, 0.60, 0.06, 1, 1.3, 1);
  sph(0.055, skin, B, -0.28, 0.52, 0.14);
  sph(0.06, skin, B, 0.22, 0.60, 0.06, 1, 1.3, 1);
  sph(0.055, skin, B, 0.28, 0.52, 0.14);
  // 腿和白色小鞋
  for (const s of [-1, 1]) {
    sph(0.05, skin, B, s * 0.09, 0.10, 0.02, 1, 1.1, 1);
    sph(0.06, white, B, s * 0.09, 0.04, 0.05, 1, 0.6, 1.4);
  }

  settleFeet(g); g.userData.name = '月影'; return g;
}
