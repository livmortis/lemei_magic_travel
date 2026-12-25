/** helpers — chubby Q body, bright materials */
function makeHelpers(THREE) {
  const V3 = THREE.Vector3;
  const M = (color, opt = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: .52, metalness: 0 }, opt));
  function mesh(geo, mat, parent, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true; m.receiveShadow = true;
    if (parent) parent.add(m);
    return m;
  }
  const sph = (r, mat, p, x, y, z, sx = 1, sy = 1, sz = 1) => {
    const m = mesh(new THREE.SphereGeometry(r, 24, 18), mat, p, x, y, z);
    m.scale.set(sx, sy, sz); return m;
  };
  function tubeAlong(pts, radii, mat, seg = 40, radial = 14, flat = 1) {
    const curve = new THREE.CatmullRomCurve3(pts.map(p => new V3(p[0], p[1], p[2])));
    const rr = Array.isArray(radii) ? radii : pts.map(() => radii);
    const radiusAt = (u) => {
      const f = u * (rr.length - 1); const i = Math.min(rr.length - 2, Math.floor(f)); const t = f - i;
      return rr[i] * (1 - t) + rr[i + 1] * t;
    };
    const pos = [], idx = [];
    const frames = curve.computeFrenetFrames(seg, false);
    for (let i = 0; i <= seg; i++) {
      const u = i / seg, c = curve.getPointAt(u), r = Math.max(.004, radiusAt(u));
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
      const c = curve.getPointAt(u); const base = pos.length / 3; pos.push(c.x, c.y, c.z);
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
  function heartShape(s = 1) {
    const sh = new THREE.Shape();
    sh.moveTo(0, -0.5);
    sh.bezierCurveTo(-0.1, -0.3, -0.55, -0.25, -0.55, 0.12);
    sh.bezierCurveTo(-0.55, 0.45, -0.2, 0.5, 0, 0.25);
    sh.bezierCurveTo(0.2, 0.5, 0.55, 0.45, 0.55, 0.12);
    sh.bezierCurveTo(0.55, -0.25, 0.1, -0.3, 0, -0.5);
    const g = new THREE.ShapeGeometry(sh, 16); g.scale(s, s, s); return g;
  }
  /** Chubby Q: big head + round belly + stubby limbs (no stick legs). */
  function addChibiBody(parent, skinMat, opt = {}) {
    const hy = opt.headY ?? 1.08;
    const hr = opt.headR ?? 0.42;
    const ty = opt.torsoY ?? 0.44;
    const tr = opt.torsoR ?? 0.26;
    const head = sph(hr, skinMat, parent, 0, hy, 0, opt.headSx ?? 1.05, 1.0, 0.98);
    // soft neck connect
    sph(hr * 0.42, skinMat, parent, 0, hy - hr * 0.72, 0.02, 1.15, 0.7, 1.0);
    const torso = sph(tr, skinMat, parent, 0, ty, 0.02, 1.2, 1.05, 1.1);
    // belly puff
    sph(tr * 0.72, skinMat, parent, 0, ty - 0.06, 0.10, 1.15, 0.9, 1.05);
    const arms = [];
    for (const s of [-1, 1]) {
      const upper = sph(0.09, skinMat, parent, s * 0.30, ty + 0.08, 0.10, 1.05, 0.95, 1.0);
      const hand = sph(0.075, skinMat, parent, s * 0.36, ty - 0.02, 0.16, 1.05, 0.9, 1.05);
      arms.push({ upper, hand, s });
    }
    const legMat = opt.legMat || skinMat;
    const footMat = opt.footMat || skinMat;
    const legs = [];
    for (const s of [-1, 1]) {
      // stubby thigh + foot — short and thick
      const thigh = sph(0.11, legMat, parent, s * 0.12, 0.20, 0.05, 1.05, 1.15, 1.05);
      const foot = sph(0.095, footMat, parent, s * 0.14, 0.07, 0.14, 1.5, 0.55, 1.55);
      legs.push({ thigh, foot, s });
    }
    return { head, torso, arms, legs, hy, ty };
  }
  function brow(face, x, y, z, rotZ, len, mat) {
    const b = mesh(new THREE.CapsuleGeometry(0.012, len, 4, 8), mat, face, x, y, z);
    b.rotation.z = rotZ; return b;
  }
  function addFace(parent, opt = {}) {
    const face = new THREE.Group(); face.position.set(opt.x || 0, opt.y || 1.0, opt.z || 0.40);
    parent.add(face);
    const iris = opt.iris || '#3b6fd8';
    const eyeDx = opt.eyeDx ?? 0.14;
    const eyeS = opt.eyeS ?? 1.05;
    const wink = opt.wink;
    const halfLid = !!opt.halfLid;
    const dark = M('#2a1a25');
    for (const s of [-1, 1]) {
      const closed = (wink === s);
      const ex = s * eyeDx, ey = opt.eyeY || 0.05;
      if (closed) {
        const lid = mesh(new THREE.TorusGeometry(0.055 * eyeS, 0.012, 6, 16, Math.PI), dark, face, ex, ey, 0.05);
        lid.rotation.z = Math.PI; lid.scale.set(1.25, 0.45, 1);
      } else if (halfLid) {
        sph(0.09 * eyeS, M('#ffffff'), face, ex, ey - 0.01, 0.02, 1.05, 0.7, 0.4);
        sph(0.06 * eyeS, M(iris), face, ex, ey - 0.028, 0.05, 1, 0.65, 0.45);
        sph(0.034 * eyeS, M('#1a1028'), face, ex, ey - 0.03, 0.07, 1, 0.7, 0.45);
        sph(0.02 * eyeS, M('#ffffff'), face, ex - 0.018, ey - 0.01, 0.085);
        mesh(new THREE.BoxGeometry(0.14 * eyeS, 0.034, 0.02), dark, face, ex, ey + 0.04, 0.06);
      } else {
        sph(0.1 * eyeS, M('#ffffff'), face, ex, ey, 0.02, 1, 1.12, 0.42);
        sph(0.072 * eyeS, M(iris), face, ex, ey - 0.008, 0.05, 1, 1.05, 0.48);
        sph(0.042 * eyeS, M('#1a1028'), face, ex, ey - 0.01, 0.07, 1, 1.08, 0.48);
        sph(0.028 * eyeS, M('#ffffff'), face, ex - 0.022, ey + 0.022, 0.09);
        sph(0.01 * eyeS, M('#ffffff'), face, ex + 0.018, ey - 0.025, 0.085);
        if (opt.lashes !== false) {
          for (let i = 0; i < 3; i++) {
            const lash = mesh(new THREE.CylinderGeometry(0.005, 0.003, 0.045, 5), dark, face,
              ex + s * (0.05 + i * 0.012), ey + 0.075, 0.06);
            lash.rotation.z = s * (-0.5 - i * 0.2);
          }
        }
      }
      const bl = sph(0.038, M(opt.blush || '#ff8aa8', { transparent: true, opacity: 0.55 }), face, ex + s * 0.07, ey - 0.12, 0.03, 1.3, 0.6, 0.28);
      bl.castShadow = false;
    }
    if (opt.brow === 'angry') {
      brow(face, -eyeDx, 0.16, 0.05, 0.5, 0.075, dark);
      brow(face, eyeDx, 0.16, 0.05, -0.5, 0.075, dark);
    } else if (opt.brow === 'firm') {
      brow(face, -eyeDx, 0.15, 0.05, 0.3, 0.07, dark);
      brow(face, eyeDx, 0.15, 0.05, -0.3, 0.07, dark);
    } else if (opt.brow === 'sad') {
      brow(face, -eyeDx, 0.14, 0.05, -0.35, 0.06, dark);
      brow(face, eyeDx, 0.14, 0.05, 0.35, 0.06, dark);
    } else if (opt.brow === 'bored') {
      brow(face, -eyeDx, 0.13, 0.05, -0.1, 0.065, dark);
      brow(face, eyeDx, 0.13, 0.05, 0.1, 0.065, dark);
    }
    if (opt.nose !== 'none') {
      sph(0.012, M(opt.noseColor || '#e07088'), face, 0, -0.035, 0.07, 1, 0.6, 0.6);
    }
    const mouth = opt.mouth || 'smile';
    if (mouth === 'open') {
      sph(0.052, M('#c03858'), face, 0, -0.11, 0.05, 1.15, 0.75, 0.45);
      sph(0.026, M('#f08098'), face, 0, -0.125, 0.07, 1, 0.55, 0.4);
      if (opt.tooth) sph(0.012, M('#ffffff'), face, -0.014, -0.09, 0.08, 1.2, 0.6, 0.4);
    } else if (mouth === 'sad') {
      const m = mesh(new THREE.TorusGeometry(0.028, 0.007, 6, 12, Math.PI * 0.75), M('#8a2c45'), face, 0, -0.13, 0.06);
      m.rotation.x = 0.25;
    } else if (mouth === 'cool') {
      const m = mesh(new THREE.TorusGeometry(0.025, 0.007, 6, 12, Math.PI * 0.6), M('#6a4050'), face, 0, -0.1, 0.06);
      m.rotation.x = 0.15;
    } else if (mouth === 'tiny') {
      sph(0.01, M('#8a2c45'), face, 0, -0.1, 0.06, 1.5, 0.45, 0.45);
    } else {
      const m = mesh(new THREE.TorusGeometry(0.038, 0.01, 6, 16, Math.PI), M('#c03858'), face, 0, -0.09, 0.06);
      m.rotation.z = Math.PI; m.rotation.x = 0.4;
    }
    return face;
  }
  function groundToZero(group) {
    group.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(group);
    if (Number.isFinite(box.min.y)) group.position.y -= box.min.y;
    return group;
  }
  function starSolid(sz = 1, depth = 0.08) {
    const sh = new THREE.Shape();
    const spikes = 5, ro = 0.5, ri = 0.22;
    for (let i = 0; i < spikes * 2; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / spikes;
      const r = i % 2 === 0 ? ro : ri;
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      if (i === 0) sh.moveTo(x, y); else sh.lineTo(x, y);
    }
    sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: depth * 0.25, bevelSize: depth * 0.2, bevelSegments: 2, curveSegments: 8 });
    g.scale(sz, sz, 1); g.translate(0, 0, -depth / 2);
    return g;
  }
  return { M, mesh, sph, tubeAlong, heartShape, addChibiBody, addFace, groundToZero, starSolid, V3 };
}

export default function create(THREE) {
  const { M, mesh, sph, tubeAlong, addChibiBody, addFace, groundToZero } = makeHelpers(THREE);
  const g = new THREE.Group(); const body = new THREE.Group(); g.add(body);
  const skin = M('#fbf2f8'), skinL = M('#fffafd');
  const cyan = M('#3ad6da'), cyanL = M('#6ce6e8'), cyanD = M('#20b8c0');
  const purple = M('#a850c0'), purpleD = M('#8438a0'), purpleL = M('#c878dc');
  const yellow = M('#ffe850'), yellowD = M('#f0d030'), gold = M('#ffd040', { metalness: 0.4, roughness: 0.35 });
  const gem = M('#9a3cc8'), white = M('#ffffff'), cape = M('#28c8cc');

  addChibiBody(body, skin, { headY: 1.05, torsoY: 0.44, torsoR: 0.26, headR: 0.41 });
  sph(0.35, skinL, body, 0, 1.05, 0.24, 1.0, 1.0, 0.55);

  // crown cap of hair
  sph(0.40, cyan, body, 0.0, 1.24, -0.06, 1.15, 0.85, 1.1);
  sph(0.30, cyanL, body, -0.04, 1.36, 0.0, 1.1, 0.7, 1.0);
  // swept bangs across forehead (cyan), curling at viewer's left
  body.add(tubeAlong(
    [[0.30,1.26,0.10],[0.18,1.38,0.34],[0.0,1.38,0.42],[-0.18,1.32,0.40],[-0.32,1.20,0.32],[-0.40,1.08,0.22],[-0.36,1.00,0.26]],
    [0.08,0.12,0.13,0.12,0.10,0.07,0.03], cyanL, 48, 14, 0.55
  ));
  // side locks: big side curls, thick, tips curling up and inward
  // viewer's right (+x)
  body.add(tubeAlong(
    [[0.3,1.32,0.18],[0.47,1.14,0.22],[0.54,0.94,0.26],[0.53,0.74,0.3],[0.46,0.58,0.36],[0.34,0.5,0.42],[0.24,0.56,0.46],[0.26,0.68,0.48],[0.35,0.66,0.48]],
    [0.13,0.17,0.18,0.17,0.15,0.12,0.085,0.055,0.02], cyan, 64, 18, 1.0
  ));
  body.add(tubeAlong(
    [[0.52,0.7,0.31],[0.45,0.56,0.37],[0.34,0.5,0.42],[0.24,0.56,0.46],[0.26,0.68,0.48],[0.35,0.66,0.48]],
    [0.165,0.15,0.12,0.085,0.055,0.02], purple, 40, 18, 1.0
  ));
  // viewer's left (-x)
  body.add(tubeAlong(
    [[-0.3,1.28,0.18],[-0.46,1.1,0.22],[-0.51,0.92,0.26],[-0.48,0.76,0.32],[-0.4,0.64,0.38],[-0.3,0.62,0.44],[-0.25,0.72,0.46],[-0.32,0.76,0.46]],
    [0.12,0.15,0.16,0.15,0.12,0.09,0.055,0.02], cyan, 56, 18, 1.0
  ));
  body.add(tubeAlong(
    [[-0.46,0.72,0.34],[-0.4,0.64,0.38],[-0.3,0.62,0.44],[-0.25,0.72,0.46],[-0.32,0.76,0.46]],
    [0.14,0.12,0.09,0.055,0.02], purpleD, 32, 16, 1.0
  ));
  // back hair
  sph(0.30, cyanD, body, 0, 1.10, -0.26, 1.2, 1.0, 0.8);
  sph(0.20, purpleL, body, 0.04, 0.78, -0.30, 1.2, 1.0, 0.8);

  // big yellow STAR BOW on top of head: pointed loops (reference silhouette)
  {
    const bowG = new THREE.Group(); bowG.position.set(0.0, 1.46, -0.22); body.add(bowG);
    const opt = { depth: 0.12, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.03, bevelSegments: 3, curveSegments: 16 };
    {
      const sh = new THREE.Shape();
      sh.moveTo(-0.02, -0.04);
      sh.quadraticCurveTo(-0.16, -0.02, -0.34, 0.08);
      sh.quadraticCurveTo(-0.48, 0.14, -0.46, 0.26);
      sh.quadraticCurveTo(-0.34, 0.24, -0.22, 0.32);
      sh.quadraticCurveTo(-0.08, 0.40, -0.02, 0.24);
      sh.quadraticCurveTo(0.0, 0.10, -0.02, -0.04);
      const geo = new THREE.ExtrudeGeometry(sh, opt); geo.translate(0, 0, -0.06);
      const m = new THREE.Mesh(geo, yellow); m.castShadow = true; bowG.add(m);
    }
    {
      const sh = new THREE.Shape();
      sh.moveTo(0.02, -0.04);
      sh.quadraticCurveTo(0.10, 0.14, 0.17, 0.44);
      sh.lineTo(0.22, 0.52);
      sh.quadraticCurveTo(0.34, 0.44, 0.46, 0.28);
      sh.lineTo(0.52, 0.16);
      sh.quadraticCurveTo(0.32, 0.06, 0.16, -0.02);
      sh.quadraticCurveTo(0.08, -0.06, 0.02, -0.04);
      const geo = new THREE.ExtrudeGeometry(sh, opt); geo.translate(0, 0, -0.06);
      const m = new THREE.Mesh(geo, yellow); m.castShadow = true; bowG.add(m);
    }
  }

  // gold bead chain + PURPLE diamond on forehead
  for (let i = -4; i <= 4; i++) {
    if (i === 0) continue;
    sph(0.012, gold, body, i * 0.062, 1.24 - Math.abs(i)*0.004, 0.34 + Math.abs(i)*0.008);
  }
  {
    const sh = new THREE.Shape();
    sh.moveTo(0, 0.09); sh.lineTo(0.06, 0); sh.lineTo(0, -0.09); sh.lineTo(-0.06, 0); sh.closePath();
    const frame = new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.018, bevelSegments: 1 });
    frame.translate(0, 0, -0.02);
    const fm = new THREE.Mesh(frame, gold); fm.position.set(0.02, 1.14, 0.44); body.add(fm);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.008, bevelSegments: 2 });
    geo.translate(0, 0, -0.025);
    const gm = new THREE.Mesh(geo, gem); gm.position.set(0.02, 1.14, 0.46); body.add(gm);
  }

  // teal cape tunic + purple accents + gold emblem
  sph(0.22, cape, body, 0, 0.52, 0.02, 1.3, 1.05, 1.2);
  sph(0.12, white, body, 0, 0.52, 0.22, 1.0, 1.15, 0.5);
  const col = mesh(new THREE.TorusGeometry(0.20, 0.04, 8, 20), purple, body, 0, 0.68, 0.08);
  col.rotation.x = Math.PI/2; col.scale.set(1.2, 0.75, 1);
  for (const s of [-1,1]) {
    sph(0.15, cape, body, s*0.28, 0.58, -0.06, 1.05, 0.85, 1.3);
    body.add(tubeAlong(
      [[s*0.30,0.50,-0.10],[s*0.36,0.30,-0.14],[s*0.28,0.12,-0.04]],
      [0.11,0.12,0.05], cape, 14, 10, 0.7
    ));
  }
  for (const s of [-1,1]) sph(0.12, purpleL, body, s*0.30, 0.34, 0.08, 1.1, 1.2, 1.0);
  mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.14, 6), gold, body, 0, 0.54, 0.28);
  for (const dx of [-0.04,0,0.04]) mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.065, 5), gold, body, dx, 0.60, 0.28);
  sph(0.025, gold, body, 0, 0.46, 0.28);
  for (const s of [-1,1]) sph(0.09, purpleD, body, s*0.14, 0.08, 0.14, 1.45, 0.55, 1.5);
  // raised waving arm on +x
  sph(0.075, purpleL, body, 0.34, 0.62, 0.16);

  addFace(body, { y: 1.0, z: 0.42, iris: '#28a0b8', mouth: 'open', tooth: true, eyeS: 1.2, blush: '#ff90b8' });
  return groundToZero(g);
}
