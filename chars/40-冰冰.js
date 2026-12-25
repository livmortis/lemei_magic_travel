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
  // pale ice-blue body/face (ref ~ #a8dae1 / #cad9d4)
  const skin = M('#cfeef3'), skinL = M('#e4f7fa');
  // ice-blue hair with facets
  const hair = M('#62c8d4', { flatShading: true, roughness: 0.38 });
  const hairL = M('#8fdde6', { flatShading: true, roughness: 0.38 });
  const hairD = M('#3aa8ba', { flatShading: true, roughness: 0.4 });
  const cubeC = M('#5cc4d0', { flatShading: true, roughness: 0.35 });
  const cubeFace = M('#b8eef4', { flatShading: true, roughness: 0.35 });
  const cone = M('#e8a858'), scoop = M('#fff0a0');
  const smoothHair = M('#6cccd8'), smoothHairL = M('#98e2ea');

  addChibiBody(body, skin, { headY: 1.00, torsoY: 0.40, torsoR: 0.34, headR: 0.44 });
  sph(0.40, skinL, body, 0, 1.00, 0.22, 1.0, 1.0, 0.55);

  // ice-cream hair: smooth rounded scoops and a swirl hanging down the left side (no facets, no slabs)
  const matSm = (c) => { const m = M(c, { roughness: 0.35 }); m.flatShading = false; return m; };
  const hMain = matSm('#4cc3d1');
  const hLight = matSm('#7ad8e3');
  const hSide = matSm('#3aaebd');
  const hDeep = matSm('#2f9aab');
  const S = (mat, x, y, z, sx, sy, sz, rz = 0, ry = 0, rx = 0) => {
    const m = mesh(new THREE.SphereGeometry(1, 40, 28), mat, body, x, y, z);
    m.scale.set(sx, sy, sz); m.rotation.set(rx, ry, rz); return m;
  };
  // rounded hair cap over the top, back and sides
  S(hMain, 0, 1.14, -0.14, 0.50, 0.42, 0.44);
  S(hMain, 0, 1.30, -0.06, 0.46, 0.28, 0.42);
  S(hSide, 0.40, 1.04, 0.00, 0.11, 0.26, 0.28);
  S(hSide, -0.40, 1.06, -0.02, 0.11, 0.24, 0.28);
  // top scoop, rounded like soft-serve, leaning toward the ice cube
  S(hLight, 0.10, 1.50, -0.04, 0.26, 0.16, 0.24, -0.25);
  S(hMain, -0.12, 1.47, 0.02, 0.22, 0.13, 0.22, 0.25);
  // folded upper scoop on the left, like the turned-over ice-cream fold in the ref
  S(hMain, -0.34, 1.44, 0.10, 0.24, 0.13, 0.16, 0.55);
  S(hLight, -0.40, 1.50, 0.16, 0.16, 0.07, 0.10, 0.7);
  // diagonal bang sweeping across the forehead from the right down to the left
  body.add(tubeAlong(
    [[0.30, 1.38, 0.26], [0.12, 1.42, 0.36], [-0.10, 1.38, 0.40], [-0.30, 1.28, 0.36], [-0.42, 1.16, 0.28]],
    [0.09, 0.11, 0.11, 0.09, 0.03], hMain, 40, 16, 0.7
  ));
  body.add(tubeAlong(
    [[0.26, 1.30, 0.32], [0.08, 1.33, 0.40], [-0.12, 1.28, 0.42], [-0.28, 1.18, 0.38]],
    [0.06, 0.075, 0.07, 0.02], hLight, 32, 14, 0.6
  ));
  // lower bang layer, a shorter sweep ending above the left eye
  body.add(tubeAlong(
    [[0.12, 1.30, 0.36], [-0.06, 1.26, 0.42], [-0.24, 1.16, 0.40], [-0.34, 1.06, 0.34]],
    [0.06, 0.075, 0.065, 0.015], hSide, 32, 14, 0.55
  ));
  // the ice-cream swirl hanging down on the left: one smooth broad lock, folded over at the crown, draping past the cheek and curling up at the tip
  const lock = (outline, mat, depth, x, y, z, ry = 0, rz = 0) => {
    const sh = new THREE.Shape();
    sh.moveTo(outline[0][0], outline[0][1]);
    for (let i = 1; i < outline.length; i++) {
      const p1 = outline[i];
      if (p1.length === 4) sh.quadraticCurveTo(p1[0], p1[1], p1[2], p1[3]);
      else sh.lineTo(p1[0], p1[1]);
    }
    sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: depth * 0.5, bevelSize: depth * 0.45, bevelSegments: 8, curveSegments: 28 });
    geo.translate(0, 0, -depth / 2);
    const m = mesh(geo, mat, body, x, y, z); m.rotation.y = ry; m.rotation.z = rz; return m;
  };
  lock([
    [-0.10, 1.50],
    [-0.34, 1.64, -0.50, 1.58],   // top fold sweeping left
    [-0.70, 1.50, -0.80, 1.30],   // outer upper edge, down to the left point
    [-0.86, 1.18, -0.76, 1.10],   // left pointed tip
    [-0.66, 1.06, -0.58, 1.14],   // underside of the point, back toward the face
    [-0.52, 1.22, -0.50, 1.34],   // inner fold
    [-0.40, 1.46, -0.10, 1.50],
  ], hMain, 0.10, 0, 0, 0.18, 0.1, 0);
  // long swirl hanging down the left side, starting under the fold and ending in a soft point below the chin
  lock([
    [-0.40, 1.46],
    [-0.62, 1.50, -0.70, 1.32],
    [-0.78, 1.10, -0.72, 0.92],
    [-0.66, 0.74, -0.54, 0.66],   // lower outer edge, tapering
    [-0.46, 0.60, -0.44, 0.70],   // soft pointed tip
    [-0.44, 0.86, -0.42, 1.02],   // inner edge beside the cheek
    [-0.40, 1.24, -0.40, 1.46],
  ], hMain, 0.12, 0, 0, 0.14, 0.1, 0);
  // fold line where the upper flap overlaps the hanging swirl
  body.add(tubeAlong(
    [[-0.46, 1.40, 0.30], [-0.60, 1.34, 0.30], [-0.72, 1.22, 0.26]],
    [0.012, 0.016, 0.006], hDeep, 24, 8, 0.5
  ));

  // lighter ridge on the front of the hanging lock
  S(hLight, -0.60, 1.30, 0.28, 0.05, 0.16, 0.03, 0.12);
  // folded top scoop of the swirl
  S(hLight, -0.40, 1.52, 0.20, 0.18, 0.06, 0.08, 0.35);

  // square ice-cube decoration on +x upper side (rounded edges)
  {
    const bev = 0.03, w = 0.125 - bev, h = 0.125;
    const sh = new THREE.Shape();
    sh.moveTo(-w, -h); sh.lineTo(w, -h); sh.lineTo(w, h); sh.lineTo(-w, h); sh.closePath();
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.25 - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 3, curveSegments: 4 });
    geo.translate(0, 0, -(0.25 - 2 * bev) / 2);
    const cube = mesh(geo, matSm('#55c8d5'), body, 0.36, 1.56, -0.02);
    cube.scale.set(1.25, 1.25, 1.25);
    cube.rotation.set(0.2, -0.45, 0.32);
    // lighter square highlight on the front face
    const hi = mesh(new THREE.BoxGeometry(0.11, 0.11, 0.012), matSm('#bdf0f5'), cube, -0.025, 0.025, 0.125);
  }

  // GREEN checkered neckerchief
  {
    const canvas = document.createElement('canvas');
    canvas.width = 128; canvas.height = 128;
    const ctx = canvas.getContext('2d');
    const a = '#2d9a58', b = '#e8ffe8';
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      ctx.fillStyle = (x + y) % 2 ? a : b;
      ctx.fillRect(x * 16, y * 16, 16, 16);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 2);
    const check = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 });
    const sh = new THREE.Shape();
    sh.moveTo(-0.13, 0.05); sh.lineTo(0.13, 0.05); sh.lineTo(0.0, -0.13); sh.closePath();
    const tri = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.03, bevelEnabled: false }), check);
    tri.position.set(0, 0.66, 0.30); body.add(tri);
    sph(0.10, check, body, -0.12, 0.69, 0.27, 1.2, 0.5, 0.6);
    sph(0.10, check, body, 0.12, 0.69, 0.27, 1.2, 0.5, 0.6);
  }

  // waffle cone topped with a light-blue soft-serve swirl (as in the ref)
  {
    const p = new THREE.Group(); p.position.set(0.52, 0.56, 0.20); p.rotation.z = -0.10; body.add(p);
    const cm = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.27, 12), cone);
    cm.rotation.x = Math.PI; cm.position.y = -0.07; cm.castShadow = true; p.add(cm);
    // waffle grid lines
    const line = M('#c98a3e', { roughness: 0.6 });
    for (let k = 0; k < 4; k++) {
      const t = new THREE.Mesh(new THREE.TorusGeometry(0.075 - k * 0.016, 0.004, 6, 18), line);
      t.rotation.x = Math.PI / 2; t.position.y = 0.045 - k * 0.05; p.add(t);
    }
    const sw = matSm('#6fd0dc'), swL = matSm('#9ee4ec');
    // stacked swirl rings, shrinking upward, plus a curled tip
    const r1 = mesh(new THREE.TorusGeometry(0.085, 0.045, 16, 32), sw, p, 0, 0.09, 0);
    r1.rotation.x = Math.PI / 2; r1.rotation.z = 0.2; r1.scale.set(1, 1, 0.8);
    const r2 = mesh(new THREE.TorusGeometry(0.062, 0.040, 16, 32), swL, p, 0.005, 0.155, 0);
    r2.rotation.x = Math.PI / 2; r2.rotation.z = -0.4; r2.scale.set(1, 1, 0.8);
    sph(0.045, sw, p, 0.0, 0.20, 0.0, 1.0, 0.8, 1.0);
    p.add(tubeAlong(
      [[0.0, 0.21, 0.0], [0.02, 0.27, 0.0], [-0.01, 0.32, 0.0], [-0.03, 0.34, 0.0]],
      [0.04, 0.03, 0.018, 0.004], swL, 24, 12, 1
    ));
    sph(0.07, skin, body, 0.42, 0.47, 0.22);
  }

  addFace(body, {
    y: 0.96, z: 0.40, iris: '#2a6ab0', mouth: 'cool', noseColor: '#7a9aa8',
    eyeS: 1.2, blush: '#b8d8e8', brow: 'bored'
  });
  return groundToZero(g);
}
