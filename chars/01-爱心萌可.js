/** 01 爱心萌可 — pale pink, forehead swirl, two hearts on top, long curled side hair, gold mirror */
export default function create(THREE) {
  const M = (color, opt = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: .55, metalness: 0 }, opt));
  function mesh(geo, mat, parent, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    if (parent) parent.add(m);
    return m;
  }
  const sph = (r, mat, p, x, y, z, sx = 1, sy = 1, sz = 1) => {
    const m = mesh(new THREE.SphereGeometry(r, 28, 20), mat, p, x, y, z);
    m.scale.set(sx, sy, sz); return m;
  };
  function heartShape(s = 1) {
    const sh = new THREE.Shape();
    sh.moveTo(0, -0.5);
    sh.bezierCurveTo(-0.1, -0.3, -0.55, -0.25, -0.55, 0.12);
    sh.bezierCurveTo(-0.55, 0.45, -0.2, 0.5, 0, 0.25);
    sh.bezierCurveTo(0.2, 0.5, 0.55, 0.45, 0.55, 0.12);
    sh.bezierCurveTo(0.55, -0.25, 0.1, -0.3, 0, -0.5);
    const g = new THREE.ShapeGeometry(sh, 18);
    g.scale(s, s, s);
    return g;
  }
  function heartSolid(sz = 1, depth = .1) {
    const sh = new THREE.Shape();
    sh.moveTo(0, -0.5);
    sh.bezierCurveTo(-0.1, -0.3, -0.55, -0.25, -0.55, 0.12);
    sh.bezierCurveTo(-0.55, 0.45, -0.2, 0.5, 0, 0.25);
    sh.bezierCurveTo(0.2, 0.5, 0.55, 0.45, 0.55, 0.12);
    sh.bezierCurveTo(0.55, -0.25, 0.1, -0.3, 0, -0.5);
    const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: depth * .35, bevelSize: depth * .3, bevelSegments: 2, curveSegments: 16 });
    g.scale(sz, sz, sz);
    g.center();
    return g;
  }
  function tubeAlong(pts, radii, mat, seg = 48, radial = 14, flat = 1) {
    const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2])));
    const rr = Array.isArray(radii) ? radii : pts.map(() => radii);
    const radiusAt = (u) => {
      const f = u * (rr.length - 1);
      const i = Math.min(rr.length - 2, Math.floor(f));
      const t = f - i;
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
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    return m;
  }
  function faceTexture() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    const cx = 256, eyeY = 268, dx = 88;
    for (const s of [-1, 1]) {
      const x = cx + s * dx;
      g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(x, eyeY, 58, 74, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#7a3d9a'; g.beginPath(); g.ellipse(x, eyeY + 6, 40, 54, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#3a1858'; g.beginPath(); g.ellipse(x, eyeY + 10, 22, 32, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x - 14, eyeY - 16, 14, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(x + 12, eyeY + 18, 7, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#3a2230'; g.lineWidth = 8; g.lineCap = 'round';
      g.beginPath(); g.arc(x, eyeY - 8, 62, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
    }
    g.fillStyle = 'rgba(240,120,160,.45)';
    g.beginPath(); g.ellipse(cx - 150, eyeY + 62, 28, 16, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(cx + 150, eyeY + 62, 28, 16, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#c43d68'; g.beginPath(); g.ellipse(cx, eyeY + 78, 28, 20, 0, 0, Math.PI); g.fill();
    g.fillStyle = '#f28aaa'; g.beginPath(); g.ellipse(cx, eyeY + 88, 16, 8, 0, 0, Math.PI); g.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body); g.userData.body = body;
  const fur = M('#f8c6de'), furD = M('#f4a8cc');
  const hair = M('#f4a3cc'), hairD = M('#e878b4'), hairL = M('#fbd4e6');
  const gold = M('#f0c23a', { metalness: .35, roughness: .32 });

  // smaller body under a big round head, so it is not one ball
  sph(.40, fur, body, 0, .36, .02, 1.05, .95, .9);
  sph(.30, M('#fff8fb'), body, 0, .36, .34, 1.05, 1.15, .4);
  const emblem = new THREE.Mesh(heartShape(.16), gold); emblem.position.set(0, .40, .47); emblem.rotation.z = 0; body.add(emblem);
  for (const s of [-1, 1]) sph(.14, fur, body, s * .2, .08, .12, 1.15, .62, 1.3);
  const arms = [];
  for (const s of [-1, 1]) arms.push(sph(.13, fur, body, s * .42, .40, .12, 1, 1.15, 1));
  g.userData.arms = arms;

  // big head
  sph(.62, fur, body, 0, 1.02, 0, 1.02, 1.0, .96);
  const fm = new THREE.Mesh(new THREE.PlaneGeometry(1.02, 1.02), new THREE.MeshBasicMaterial({ map: faceTexture(), transparent: true, depthWrite: false }));
  fm.position.set(0, 1.00, .58); body.add(fm); g.userData.faceMesh = fm;

  // hair cap: a smooth shell over the crown and back, open at the face so the edge is not a jagged cut
  {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(.655, 48, 32, 0, Math.PI * 2, 0, Math.PI * .58), hair);
    cap.scale.set(1.02, .98, .98);
    cap.position.set(0, 1.08, -.04);
    cap.rotation.x = -.55;
    cap.castShadow = true;
    body.add(cap);
  }

  // forehead swirl: comma curl sweeping to her right
  body.add(tubeAlong(
    [[-.02, 1.52, .28], [.10, 1.42, .50], [.26, 1.28, .58], [.34, 1.12, .56], [.26, 1.02, .55], [.16, 1.06, .56]],
    [.08, .13, .14, .11, .07, .025], hairD, 56, 14, .7));

  // two hearts on top
  for (const s of [-1, 1]) {
    const hc = new THREE.Mesh(heartSolid(.34, .12), hairD);
    hc.position.set(s * .30, 1.62, .02); hc.rotation.z = s * -.45; hc.rotation.y = s * -.2; hc.castShadow = true; body.add(hc);
  }

  // long side hair, flattened so it reads as hair rather than a round tube, curling out and up
  g.userData.sideLocks = [];
  for (const s of [-1, 1]) {
    const lock = new THREE.Group(); body.add(lock); g.userData.sideLocks.push(lock);
    lock.add(tubeAlong(
      [[s * .42, 1.28, -.02], [s * .70, 1.05, -.02], [s * .86, .72, 0], [s * .90, .40, .02], [s * .78, .16, .06], [s * .58, .10, .10], [s * .48, .26, .12], [s * .58, .38, .12]],
      [.13, .16, .15, .14, .12, .09, .06, .02], hair, 64, 14, .55));
    lock.add(tubeAlong(
      [[s * .74, .18, .08], [s * .58, .12, .11], [s * .48, .26, .13], [s * .58, .38, .12]],
      [.09, .07, .045, .015], hairD, 28, 12, .55));
  }

  // golden heart mirror
  const mir = new THREE.Group(); mir.position.set(.78, .42, .28); mir.rotation.z = -.35; body.add(mir);
  const frame = new THREE.Mesh(heartSolid(.42, .05), gold); frame.position.set(0, .24, 0); mir.add(frame);
  const glass = new THREE.Mesh(heartShape(.24), M('#dff4ff', { metalness: .25, roughness: .15 })); glass.position.set(0, .24, .03); mir.add(glass);
  mesh(new THREE.CylinderGeometry(.028, .034, .24, 10), gold, mir, 0, -.06, 0);

  g.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(g);
  if (Math.abs(box.min.y) > 1e-4) g.position.y -= box.min.y;
  g.updateMatrixWorld(true);
  const box2 = new THREE.Box3().setFromObject(g);
  g.userData.height = box2.max.y - box2.min.y;
  return g;
}
export { create };
