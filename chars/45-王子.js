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
  const { lockTube, blobSurface, M, mesh, sph, tubeAlong, beads, settleFeet, facePatch, starSolid } = H(THREE);
  const g = new THREE.Group(); const B = new THREE.Group(); g.add(B);
  const skin = M('#fbe9d6');
  const hair = M('#fbfcfe'), hairS = M('#c9d4e4');
  const blue = M('#3f8fd0'), blueD = M('#2a6fb0'), blueL = M('#6fb3e4');
  const white = M('#f8f9fb'), gold = M('#eec21a', { roughness: 0.38, metalness: 0.15 });

  // 头
  const head = new THREE.Group(); head.position.set(0, 1.12, 0); B.add(head);
  sph(0.46, skin, head, 0, -0.04, 0.02, 1.08, 0.98, 0.98);
  const face = facePatch(0.465, { iris: '#155a9c', iris2: '#4fc3ea', smile: 'arc', size: 1 }, 2.0, 1.75);
  face.scale.set(1.08, 0.98, 0.98); face.position.set(0, -0.04, 0.02); head.add(face);

  // 白色蓬松云朵卷发：一整块连贯的云朵，表面有柔和的鼓包
  const cloud = blobSurface(0.5, [
    { d: [0, 1, -0.2], h: 0.14, w: 1.0 },
    { d: [-0.8, 0.6, -0.3], h: 0.12, w: 0.8 },
    { d: [0.8, 0.6, -0.3], h: 0.12, w: 0.8 },
    { d: [0, 0.3, -1], h: 0.1, w: 1.0 },
    { d: [-1, 0.1, -0.4], h: 0.1, w: 0.8 },
    { d: [1, 0.1, -0.4], h: 0.1, w: 0.8 },
  ], hair, 128);
  cloud.scale.set(1.08, 1.0, 1.0); cloud.position.set(0, 0.1, -0.1); head.add(cloud);
  // 头顶云朵鼓包
  const lobe = (x, y, z, r, sx, sy, sz) => { const m = blobSurface(r, [{ d: [0, 1, 0], h: 0.08, w: 1.5 }], hair, 40); m.position.set(x, y, z); m.scale.set(sx, sy, sz); head.add(m); return m; };
  lobe(-0.25, 0.58, -0.02, 0.2, 1.25, 0.9, 1.0);
  lobe(0.22, 0.6, -0.04, 0.2, 1.25, 0.9, 1.0);
  lobe(-0.02, 0.6, -0.26, 0.17, 1.3, 0.85, 1.0);
  lobe(-0.5, 0.36, -0.1, 0.16, 1.0, 1.0, 1.0);
  lobe(0.5, 0.36, -0.1, 0.16, 1.0, 1.0, 1.0);
  lobe(-0.32, 0.52, 0.18, 0.15, 1.25, 0.8, 0.9);
  lobe(0.3, 0.52, 0.16, 0.15, 1.25, 0.8, 0.9);
  const puff = (x, y, z, r, sx, sy, sz) => sph(r, hair, head, x, y, z, sx, sy, sz);
  // 前额大片刘海：从画面左上向画面右下斜扫，末端收成圆润的尖（画面右）
  const sweep = lockTube([[-0.46, 0.24, 0.28], [-0.34, 0.36, 0.36], [-0.12, 0.4, 0.4], [0.12, 0.34, 0.42], [0.32, 0.24, 0.4], [0.46, 0.13, 0.34], [0.54, 0.04, 0.26]], [0.13, 0.2, 0.23, 0.23, 0.19, 0.11, 0.03], hair, { up: 1.0, fwd: 0.62 });
  head.add(sweep);
  // 刘海上方一层云朵，从左向右
  const top1 = lockTube([[-0.44, 0.4, 0.16], [-0.26, 0.5, 0.24], [0.0, 0.52, 0.26], [0.24, 0.48, 0.22], [0.42, 0.4, 0.14]], [0.08, 0.13, 0.14, 0.12, 0.05], hair, { up: 0.9, fwd: 0.8 });
  head.add(top1);
  // 两侧卷起的发卷：贴着头侧的螺旋卷，从云朵边缘向下卷进去
  for (const s of [-1, 1]) {
    const pts = [], rad = [];
    const N = 9, cx = s * 0.57, cy = 0.1;
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1);
      const ang = Math.PI * 0.55 + t * Math.PI * 1.75;
      const R = 0.17 * (1 - 0.62 * t);
      const x = cx + s * Math.cos(ang) * R * 0.9;
      const y = cy + Math.sin(ang) * R;
      pts.push([x, y, 0.08 + 0.03 * t]);
      rad.push(0.115 - 0.085 * t);
    }
    head.add(tubeAlong(pts, rad, hair, 72, 20, 0.9));
    // 卷心的小凹点
    sph(0.024, hairS, head, cx + s * 0.01, cy - 0.01, 0.2, 1, 1, 0.5);
  }
  // 后侧发
  sph(0.2, hair, head, 0, -0.08, -0.38, 1.9, 1.1, 0.8);

  // 发片之间的浅阴影线，表现云朵卷发的层次
  const g1 = lockTube([[-0.42, 0.2, 0.34], [-0.28, 0.27, 0.44], [-0.06, 0.27, 0.48], [0.16, 0.2, 0.48], [0.34, 0.1, 0.44], [0.46, 0.02, 0.36]], 0.011, hairS, { up: 1, fwd: 1, seg: 48, radial: 8 });
  head.add(g1);
  const g2 = lockTube([[-0.36, 0.4, 0.3], [-0.18, 0.45, 0.34], [0.04, 0.45, 0.34], [0.24, 0.41, 0.3]], 0.01, hairS, { up: 1, fwd: 1, seg: 32, radial: 8 });
  head.add(g2);

  // 金色皇冠
  const crown = new THREE.Group(); crown.position.set(0, 0.56, -0.02); B.add(crown);
  head.add(crown); crown.position.set(0.0, 0.66, -0.04);
  const band = mesh(new THREE.CylinderGeometry(0.21, 0.22, 0.13, 32, 1, true), gold, crown, 0, 0, 0); band.material.side = THREE.DoubleSide;
  band.material = gold; 
  mesh(new THREE.TorusGeometry(0.22, 0.024, 8, 32), gold, crown, 0, -0.05, 0).rotation.x = Math.PI / 2;
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2 + Math.PI / 2;
    const pk = mesh(new THREE.ConeGeometry(0.06, 0.17, 4), gold, crown, Math.cos(a) * 0.2, 0.13, Math.sin(a) * 0.2);
    pk.rotation.y = -a;
    sph(0.03, gold, crown, Math.cos(a) * 0.2, 0.225, Math.sin(a) * 0.2);
  }
  const cs = mesh(starSolid(0.12, 0.03), gold, crown, 0, 0.07, 0.215);

  // 身体：蓝色背心 + 白衬衫
  sph(0.22, white, B, 0, 0.5, 0, 1.1, 1.0, 0.95);
  // 背心
  const vest = mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.3, 32, 1, true), blue, B, 0, 0.5, 0);
  vest.material.side = THREE.DoubleSide;
  sph(0.2, blue, B, 0, 0.37, 0, 1.22, 0.35, 1.05);
  // 背心下摆锯齿
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    const t = mesh(new THREE.ConeGeometry(0.05, 0.08, 3), blue, B, Math.cos(a) * 0.24, 0.33, Math.sin(a) * 0.21);
    t.rotation.x = Math.PI;
  }
  // 金色星星与月亮
  mesh(starSolid(0.1, 0.02), gold, B, 0.1, 0.5, 0.245);
  const moon = mesh(new THREE.TorusGeometry(0.045, 0.014, 8, 20, Math.PI * 1.4), gold, B, -0.08, 0.52, 0.24);
  moon.rotation.z = Math.PI * 0.6;
  // 白色衣领
  for (const s of [-1, 1]) {
    const col = sph(0.07, white, B, s * 0.07, 0.66, 0.14, 1.2, 0.6, 0.8);
    col.rotation.z = s * 0.5;
  }
  // 袖子
  for (const s of [-1, 1]) {
    sph(0.08, white, B, s * 0.27, 0.56, 0.0, 1, 1.1, 1);
    sph(0.065, white, B, s * 0.31, 0.46, 0.04, 1, 1.2, 1);
    sph(0.055, skin, B, s * 0.32, 0.38, 0.07);
  }
  // 白色蓬蓬裤
  sph(0.2, white, B, 0, 0.27, 0, 1.35, 0.8, 1.1);
  for (const s of [-1, 1]) {
    sph(0.1, white, B, s * 0.11, 0.2, 0.0, 1, 1.1, 1);
    // 蓝鞋
    sph(0.075, blueD, B, s * 0.12, 0.06, 0.03, 1, 0.8, 1.35);
    mesh(starSolid(0.05, 0.01), gold, B, s * 0.12, 0.08, 0.13);
  }

  settleFeet(g); g.userData.name = '王子'; return g;
}
