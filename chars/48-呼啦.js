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
  return { M, mesh, sph, tubeAlong, beads, heartSolid, starSolid, boltSolid, faceDecal, facePatch, settleFeet, V3 };
}

export default function create(THREE) {
  const { M, mesh, sph, tubeAlong, beads, settleFeet, facePatch, heartSolid, starSolid } = H(THREE);

  // 顶点色渐变圆管
  function gradTube(pts, radii, stops, seg = 48, radial = 20) {
    const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2])));
    const radiusAt = (u) => { const f = u * (radii.length - 1); const i = Math.min(radii.length - 2, Math.floor(f)); const t = f - i; return radii[i] * (1 - t) + radii[i + 1] * t; };
    const colAt = (u) => {
      let a = stops[0], b = stops[stops.length - 1];
      for (let i = 0; i < stops.length - 1; i++) if (u >= stops[i][0] && u <= stops[i + 1][0]) { a = stops[i]; b = stops[i + 1]; }
      const t = b[0] === a[0] ? 0 : (u - a[0]) / (b[0] - a[0]);
      return new THREE.Color(a[1]).lerp(new THREE.Color(b[1]), t);
    };
    const pos = [], col = [], idx = [];
    const fr = curve.computeFrenetFrames(seg, false);
    for (let i = 0; i <= seg; i++) {
      const u = i / seg, c = curve.getPointAt(u), r = radiusAt(u), cc = colAt(u);
      for (let j = 0; j <= radial; j++) {
        const v = j / radial * Math.PI * 2, cs = Math.cos(v), sn = Math.sin(v);
        pos.push(c.x + r * (cs * fr.normals[i].x + sn * fr.binormals[i].x), c.y + r * (cs * fr.normals[i].y + sn * fr.binormals[i].y), c.z + r * (cs * fr.normals[i].z + sn * fr.binormals[i].z));
        col.push(cc.r, cc.g, cc.b);
      }
    }
    for (let i = 0; i < seg; i++) for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j, b = (i + 1) * (radial + 1) + j;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    for (const [u, sign] of [[0, -1], [1, 1]]) {
      const c = curve.getPointAt(u), cc = colAt(u);
      const base = pos.length / 3; pos.push(c.x, c.y, c.z); col.push(cc.r, cc.g, cc.b);
      const i0 = (u === 0 ? 0 : seg) * (radial + 1);
      for (let j = 0; j < radial; j++) { if (sign > 0) idx.push(base, i0 + j, i0 + j + 1); else idx.push(base, i0 + j + 1, i0 + j); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }));
    m.castShadow = true; return m;
  }
  const g = new THREE.Group();
  const skin = M('#fbf1f8');
  const hairTop = M('#3fb4ec'), hairMid = M('#6cc8ee'), hairEnd = M('#e6ee86'), hairTip = M('#eef4a0');
  const gold = M('#f2c83c', { roughness: 0.4 });
  const dressB = M('#3fc0ea'), dressY = M('#ffe25a'), bowY = M('#ffe45c'), pinkH = M('#ff8fc4');
  const white = M('#fbfbff');

  // 身体
  const body = new THREE.Group(); g.add(body);
  mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.2, 28), white, body, 0, 0.5, 0);
  // 裙子：蓝黄条纹
  mesh(new THREE.ConeGeometry(0.3, 0.26, 32), dressB, body, 0, 0.36, 0);
  const band = mesh(new THREE.CylinderGeometry(0.255, 0.285, 0.06, 32), dressY, body, 0, 0.29, 0);
  mesh(new THREE.ConeGeometry(0.31, 0.07, 32), dressB, body, 0, 0.24, 0);
  // 胸前黄色蝴蝶结 + 粉心
  const bw = new THREE.Group(); bw.position.set(0, 0.55, 0.18); body.add(bw);
  mesh(heartSolid(0.1, 0.03), bowY, bw, -0.055, 0.0, 0).rotation.z = Math.PI / 2;
  mesh(heartSolid(0.1, 0.03), bowY, bw, 0.055, 0.0, 0).rotation.z = -Math.PI / 2;
  mesh(heartSolid(0.06, 0.035), pinkH, bw, 0, -0.005, 0.02);
  // 手臂
  sph(0.06, white, body, -0.2, 0.47, 0.04, 1, 1.2, 1);
  sph(0.055, skin, body, -0.25, 0.4, 0.1);
  sph(0.06, white, body, 0.2, 0.47, 0.04, 1, 1.2, 1);
  sph(0.055, skin, body, 0.25, 0.4, 0.1);
  // 腿
  for (const s of [-1, 1]) {
    sph(0.06, white, body, s * 0.09, 0.13, 0.02, 1, 1.3, 1.1);
    sph(0.065, white, body, s * 0.1, 0.05, 0.06, 1, 0.6, 1.5);
  }

  // 头
  const head = new THREE.Group(); head.position.set(0, 1.02, 0); g.add(head);
  sph(0.47, skin, head, 0, 0, 0, 1.02, 0.96, 0.95);
  const face = facePatch(0.475, { iris: '#4a2a9a', iris2: '#8a5ad8', smile: 'open' }, 1.9, 1.7);
  face.scale.set(1.02, 0.96, 0.95); head.add(face);

  // 头发：后脑蓝色发壳
  sph(0.49, hairTop, head, 0, 0.05, -0.08, 1.03, 0.98, 0.95);
  // 刘海：几缕蓝色向右下方扫
  const bangs = [
    [[-0.36, 0.3, 0.28], [-0.22, 0.4, 0.36], [-0.02, 0.4, 0.4], [0.16, 0.33, 0.4]],
    [[-0.4, 0.22, 0.26], [-0.2, 0.33, 0.4], [0.02, 0.34, 0.43], [0.22, 0.27, 0.4]],
    [[-0.3, 0.36, 0.22], [-0.1, 0.44, 0.32], [0.12, 0.42, 0.34], [0.28, 0.34, 0.34]],
  ];
  for (const b of bangs) head.add(tubeAlong(b, [0.07, 0.1, 0.09, 0.03], hairTop, 32, 14));
  sph(0.2, hairTop, head, -0.1, 0.36, 0.3, 1.6, 0.55, 0.8);

  // 两侧双马尾
  for (const s of [-1, 1]) {
    // 顶部圆球 + 金环 + 星星
    sph(0.16, hairTop, head, s * 0.36, 0.5, 0.0, 1, 0.95, 1);
    const ring = mesh(new THREE.TorusGeometry(0.15, 0.02, 10, 36), gold, head, s * 0.36, 0.47, 0.0);
    ring.rotation.x = Math.PI / 2 - 0.25; ring.rotation.z = s * 0.15;
    mesh(starSolid(0.1, 0.03), gold, head, s * 0.36, 0.52, 0.15);
    // 马尾：圆管 + 顶点渐变色
    const pts = [[s * 0.41, 0.42, -0.02], [s * 0.5, 0.15, 0.0], [s * 0.56, -0.12, 0.03], [s * 0.57, -0.36, 0.05]];
    head.add(gradTube(pts, [0.14, 0.155, 0.15, 0.13], [[0, '#2fb0ee'], [0.45, '#5cc4ee'], [0.75, '#a8e0b0'], [1, '#e8f08c']]));
    // 末端黄绿卷球
    sph(0.15, hairEnd, head, s * 0.55, -0.4, 0.05, 1.05, 0.9, 1);
    sph(0.11, hairTip, head, s * 0.66, -0.46, 0.06);
    sph(0.1, hairTip, head, s * 0.46, -0.5, 0.08);
    sph(0.09, hairEnd, head, s * 0.58, -0.52, -0.02);
  }

  settleFeet(g); g.userData.name = '呼啦'; return g;
}
