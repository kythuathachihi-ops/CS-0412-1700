// Dựng xe ô tô đường phố thật (Sedan, Taxi, SUV, Xe tải thùng, Xe máy) bằng Three.js + CanvasTexture.
// Tạo hình vát kính lái, nắp capo, cản xe, đèn pha/hậu, biển số Việt Nam, mâm hợp kim đa chấu thay thế hoàn toàn các khối hộp thô.
import * as THREE from 'three';
import { makeCanvas } from './textures.js';

function makeCarSideTex(bodyHex, kind = 'sedan', taxi = false) {
  const c = makeCanvas(512, 256);
  const g = c.getContext('2d');
  g.fillStyle = bodyHex;
  g.fillRect(0, 0, 512, 256);

  // Bóng chuyển sắc thân xe tự nhiên
  const shade = g.createLinearGradient(0, 0, 0, 256);
  shade.addColorStop(0, 'rgba(255,255,255,0.16)');
  shade.addColorStop(0.55, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(0,0,0,0.22)');
  g.fillStyle = shade;
  g.fillRect(0, 0, 512, 256);

  // Đường gân cửa & tay nắm
  g.strokeStyle = 'rgba(20,24,30,0.45)';
  g.lineWidth = 2.5;
  g.beginPath();
  g.moveTo(256, 36);
  g.lineTo(256, 206);
  g.stroke();

  // Kính hông tối màu bóng (trước + sau + trụ B)
  g.fillStyle = '#0f161e';
  g.strokeStyle = '#1b2026';
  g.lineWidth = 5;
  if (kind === 'suv') {
    g.beginPath();
    g.moveTo(76, 34);
    g.lineTo(340, 34);
    g.lineTo(394, 114);
    g.lineTo(76, 114);
    g.closePath();
    g.fill();
    g.stroke();
    // Trụ B & trụ C
    g.fillStyle = '#171b20';
    g.fillRect(240, 32, 16, 84);
    g.fillRect(142, 32, 14, 84);
  } else {
    g.beginPath();
    g.moveTo(118, 42);
    g.lineTo(318, 42);
    g.lineTo(368, 116);
    g.lineTo(96, 116);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = '#171b20';
    g.fillRect(228, 40, 14, 78);
  }

  // Tay nắm cửa
  g.fillStyle = '#1b2026';
  g.fillRect(262, 132, 22, 8);
  g.fillRect(164, 132, 22, 8);

  // Tem taxi trên cửa nếu là xe taxi
  if (taxi) {
    g.fillStyle = '#14171c';
    g.font = 'bold 20px Arial, sans-serif';
    g.textAlign = 'center';
    g.fillText('TAXI · 38 27 27 27', 238, 178);
  }

  // Hốc bánh tối màu
  const wheels = kind === 'suv' ? [112, 398] : [118, 396];
  for (const wx of wheels) {
    g.fillStyle = '#111418';
    g.beginPath();
    g.arc(wx, 248, 56, Math.PI, 0);
    g.closePath();
    g.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeWindshieldTex(hasSticker = true) {
  const c = makeCanvas(256, 160);
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 160);
  grad.addColorStop(0, '#090e15');
  grad.addColorStop(0.55, '#162433');
  grad.addColorStop(1, '#0b1118');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 160);

  g.fillStyle = 'rgba(185, 220, 250, 0.16)';
  g.beginPath();
  g.moveTo(22, 10);
  g.lineTo(105, 10);
  g.lineTo(66, 150);
  g.lineTo(14, 150);
  g.closePath();
  g.fill();

  g.strokeStyle = '#07090c';
  g.lineWidth = 10;
  g.strokeRect(4, 4, 248, 152);

  if (hasSticker) {
    g.fillStyle = '#d4b445';
    g.beginPath();
    g.arc(224, 24, 7, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePlateTex(plate) {
  const c = makeCanvas(256, 80);
  const g = c.getContext('2d');
  g.fillStyle = '#f3f5f8';
  g.fillRect(0, 0, 256, 80);
  g.strokeStyle = '#15191f';
  g.lineWidth = 6;
  g.strokeRect(4, 4, 248, 72);
  g.fillStyle = '#14171c';
  g.font = 'bold 34px Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(plate, 128, 42);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeRimTex() {
  const c = makeCanvas(128, 128);
  const g = c.getContext('2d');
  g.fillStyle = '#1b1f25';
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#c4ccd6';
  g.beginPath();
  g.arc(64, 64, 52, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#20252c';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    g.beginPath();
    g.moveTo(64, 64);
    g.arc(64, 64, 42, a - 0.24, a + 0.24);
    g.closePath();
    g.fill();
  }
  g.fillStyle = '#9aa3ae';
  g.beginPath();
  g.arc(64, 64, 14, 0, Math.PI * 2);
  g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addAlloyWheel(root, track, x, y, z, r, w, tireMat, rimMat) {
  const tire = track(new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 24), tireMat));
  tire.rotation.x = Math.PI * 0.5;
  tire.position.set(x, y, z);
  root.add(tire);

  const rim = track(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.64, r * 0.64, w + 0.014, 18), rimMat));
  rim.rotation.x = Math.PI * 0.5;
  rim.position.set(x, y, z);
  root.add(rim);
}

function makeProfileUvGeo(pts, xMin, xMax, yMin, yMax, flipX = false) {
  const s = new THREE.Shape();
  const arr = flipX ? pts.map(([x, y]) => [-x, y]).reverse() : pts;
  s.moveTo(arr[0][0], arr[0][1]);
  for (let i = 1; i < arr.length; i++) s.lineTo(arr[i][0], arr[i][1]);
  s.closePath();
  const geo = new THREE.ShapeGeometry(s);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const spanX = xMax - xMin;
  const spanY = yMax - yMin;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const u = flipX ? (px + xMax) / spanX : (px - xMin) / spanX;
    const v = (py - yMin) / spanY;
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
  return geo;
}

export function buildStreetCar(parent, d) {
  const variant = d.variant || 'sedan';
  const colorHex = d.c || '#d2d8e0';
  const plate = d.plate || '51H-482.19';

  const root = new THREE.Group();
  root.position.set(d.p[0], d.p[1], d.p[2]);
  if (d.r) root.rotation.set(d.r[0] || 0, d.r[1] || 0, d.r[2] || 0);

  const ownedGeos = [];
  const ownedMats = [];
  const ownedTexs = [];
  const track = (mesh) => {
    mesh.userData.noMerge = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    if (mesh.geometry) ownedGeos.push(mesh.geometry);
    if (Array.isArray(mesh.material)) ownedMats.push(...mesh.material);
    else if (mesh.material) ownedMats.push(mesh.material);
    return mesh;
  };

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(colorHex),
    roughness: 0.28,
    metalness: 0.22,
    clearcoat: 0.72,
    clearcoatRoughness: 0.14,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.72, metalness: 0.18 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x171a1f, roughness: 0.9, metalness: 0.06 });
  const headMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 1.38, 1.2), toneMapped: false });
  const tailMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.3, 0.18, 0.14), toneMapped: false });

  const wsTex = makeWindshieldTex(true);
  const rearGlassTex = makeWindshieldTex(false);
  const plateTex = makePlateTex(plate);
  const rimTex = makeRimTex();
  ownedTexs.push(wsTex, rearGlassTex, plateTex, rimTex);

  const wsMat = new THREE.MeshPhysicalMaterial({ map: wsTex, roughness: 0.08, metalness: 0.1, clearcoat: 0.9 });
  const rearGlassMat = new THREE.MeshPhysicalMaterial({ map: rearGlassTex, roughness: 0.1, metalness: 0.1, clearcoat: 0.85 });
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.4, metalness: 0.08 });
  const rimMat = new THREE.MeshStandardMaterial({ map: rimTex, roughness: 0.3, metalness: 0.65 });
  ownedMats.push(paintMat, trimMat, tireMat, headMat, tailMat, wsMat, rearGlassMat, plateMat, rimMat);

  if (variant === 'sedan' || variant === 'suv') {
    const isSuv = variant === 'suv';
    const W = isSuv ? 1.78 : 1.70;
    const pts = isSuv
      ? [[-2.24, 0.30], [2.20, 0.30], [2.26, 0.78], [2.16, 1.04], [1.34, 1.12], [0.84, 1.78], [-1.72, 1.78], [-2.12, 1.12], [-2.26, 0.96]]
      : [[-2.14, 0.24], [2.10, 0.24], [2.16, 0.64], [2.05, 0.86], [1.14, 0.94], [0.58, 1.46], [-0.94, 1.46], [-1.62, 0.94], [-2.12, 0.86]];

    const sh = new THREE.Shape();
    sh.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) sh.lineTo(pts[i][0], pts[i][1]);
    sh.closePath();

    const bodyGeo = new THREE.ExtrudeGeometry(sh, {
      depth: W,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.04,
      bevelThickness: 0.04,
    });
    bodyGeo.translate(0, 0, -W * 0.5);
    root.add(track(new THREE.Mesh(bodyGeo, paintMat)));

    // Mặt hông kính tối màu + tay nắm + hốc bánh
    const sideTex = makeCarSideTex(colorHex, variant, !!d.taxi);
    ownedTexs.push(sideTex);
    const sideMat = new THREE.MeshStandardMaterial({ map: sideTex, roughness: 0.3, metalness: 0.2 });
    ownedMats.push(sideMat);

    const xMin = isSuv ? -2.26 : -2.14;
    const xMax = isSuv ? 2.24 : 2.14;
    const yMin = isSuv ? 0.30 : 0.24;
    const yMax = isSuv ? 1.76 : 1.44;
    for (const [sz, ry, flip] of [[W * 0.5 + 0.046, 0, false], [-W * 0.5 - 0.046, Math.PI, true]]) {
      const sideMesh = track(new THREE.Mesh(makeProfileUvGeo(pts, xMin, xMax, yMin, yMax, flip), sideMat));
      sideMesh.position.set(0, 0, sz);
      sideMesh.rotation.y = ry;
      root.add(sideMesh);
    }

    // Kính lái vát góc (đặt ngoài bevel +0.05m)
    const [fx0, fy0] = isSuv ? [1.34, 1.12] : [1.14, 0.94];
    const [fx1, fy1] = isSuv ? [0.84, 1.78] : [0.58, 1.46];
    const fdx = fx0 - fx1;
    const fdy = fy1 - fy0;
    const fLen = Math.hypot(fdx, fdy);
    const fTilt = Math.atan2(fdx, fdy);
    const ws = track(new THREE.Mesh(new THREE.PlaneGeometry(W - 0.14, fLen * 0.9), wsMat));
    ws.position.set((fx0 + fx1) * 0.5 + (fdy / fLen) * 0.052, (fy0 + fy1) * 0.5 + (fdx / fLen) * 0.052, 0);
    ws.rotation.order = 'YXZ';
    ws.rotation.y = Math.PI * 0.5;
    ws.rotation.x = -fTilt;
    root.add(ws);

    // Kính hậu vát góc
    const [rx0, ry0] = isSuv ? [-1.72, 1.78] : [-0.94, 1.46];
    const [rx1, ry1] = isSuv ? [-2.12, 1.12] : [-1.62, 0.94];
    const rdx = rx0 - rx1;
    const rdy = ry0 - ry1;
    const rLen = Math.hypot(rdx, rdy);
    const rTilt = Math.atan2(rdx, rdy);
    const rGlass = track(new THREE.Mesh(new THREE.PlaneGeometry(W - 0.18, rLen * 0.88), rearGlassMat));
    rGlass.position.set((rx0 + rx1) * 0.5 - (rdy / rLen) * 0.052, (ry0 + ry1) * 0.5 + (rdx / rLen) * 0.052, 0);
    rGlass.rotation.order = 'YXZ';
    rGlass.rotation.y = -Math.PI * 0.5;
    rGlass.rotation.x = -rTilt;
    root.add(rGlass);

    // Lưới tản nhiệt, cản trước/sau, đèn pha/hậu, biển số
    const noseX = isSuv ? 2.28 : 2.18;
    const tailX = isSuv ? -2.28 : -2.16;
    const grille = track(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.78), trimMat));
    grille.position.set(noseX, isSuv ? 0.74 : 0.58, 0);
    root.add(grille);

    const fBumper = track(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, W + 0.08), trimMat));
    fBumper.position.set(noseX - 0.02, 0.34, 0);
    root.add(fBumper);
    const rBumper = track(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.22, W + 0.08), trimMat));
    rBumper.position.set(tailX + 0.02, 0.34, 0);
    root.add(rBumper);

    for (const lz of [-0.62, 0.62]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.13, 0.28), headMat);
      hl.position.set(noseX, isSuv ? 0.82 : 0.66, lz);
      hl.userData.noMerge = true;
      root.add(hl);
      ownedGeos.push(hl.geometry);

      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.13, 0.30), tailMat);
      tl.position.set(tailX, isSuv ? 0.92 : 0.72, lz);
      tl.userData.noMerge = true;
      root.add(tl);
      ownedGeos.push(tl.geometry);
    }

    const pf = track(new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.13), plateMat));
    pf.position.set(noseX + 0.055, 0.36, 0);
    pf.rotation.y = Math.PI * 0.5;
    root.add(pf);
    const pr = track(new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.13), plateMat));
    pr.position.set(tailX - 0.055, 0.56, 0);
    pr.rotation.y = -Math.PI * 0.5;
    root.add(pr);

    // Gương chiếu hậu
    for (const sz of [-1, 1]) {
      const mir = track(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.15), trimMat));
      mir.position.set(isSuv ? 1.18 : 1.00, isSuv ? 1.18 : 1.00, sz * (W * 0.5 + 0.10));
      root.add(mir);
    }

    // Đèn nóc taxi nếu có
    if (d.taxi) {
      const dome = track(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.44), new THREE.MeshStandardMaterial({ color: 0xf4c430, roughness: 0.35 })));
      dome.position.set(-0.08, 1.56, 0);
      ownedMats.push(dome.material);
      root.add(dome);
    }

    const wr = isSuv ? 0.38 : 0.33;
    const wx0 = isSuv ? -1.45 : -1.32;
    const wx1 = isSuv ? 1.45 : 1.32;
    for (const wx of [wx0, wx1]) {
      for (const sz of [-1, 1]) {
        addAlloyWheel(root, track, wx, wr, sz * (W * 0.5 - 0.02), wr, 0.22, tireMat, rimMat);
      }
    }
  } else if (variant === 'truck') {
    // Xe tải thùng đô thị hiện đại (cabin đầu vát + thùng kín sạch)
    const cabW = 1.84;
    const cabPts = [[0.92, 0.34], [2.72, 0.34], [2.78, 1.08], [2.40, 1.96], [1.02, 1.96]];
    const cs = new THREE.Shape();
    cs.moveTo(cabPts[0][0], cabPts[0][1]);
    for (let i = 1; i < cabPts.length; i++) cs.lineTo(cabPts[i][0], cabPts[i][1]);
    cs.closePath();
    const cabGeo = new THREE.ExtrudeGeometry(cs, {
      depth: cabW, bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: 0.035, bevelThickness: 0.035,
    });
    cabGeo.translate(0, 0, -cabW * 0.5);
    root.add(track(new THREE.Mesh(cabGeo, paintMat)));

    // Kính lái xe tải đặt ngoài bevel
    const ws = track(new THREE.Mesh(new THREE.PlaneGeometry(1.66, 0.80), wsMat));
    ws.position.set(2.63, 1.52, 0);
    ws.rotation.order = 'YXZ';
    ws.rotation.y = Math.PI * 0.5;
    ws.rotation.x = -Math.atan2(0.38, 0.88);
    root.add(ws);

    // Cửa kính hông cabin
    for (const sz of [-1, 1]) {
      const cg = track(new THREE.Mesh(new THREE.PlaneGeometry(1.12, 0.62), rearGlassMat));
      cg.position.set(1.86, 1.46, sz * (cabW * 0.5 + 0.042));
      cg.rotation.y = sz > 0 ? 0 : Math.PI;
      root.add(cg);
    }

    // Thùng hàng trắng sạch có viền nhôm
    const boxCol = d.boxColor || '#e8ecf2';
    const cargoMat = new THREE.MeshStandardMaterial({ color: boxCol, roughness: 0.52, metalness: 0.14 });
    ownedMats.push(cargoMat);
    const cargo = track(new THREE.Mesh(new THREE.BoxGeometry(3.86, 1.78, 2.02), cargoMat));
    cargo.position.set(-1.02, 1.50, 0);
    root.add(cargo);
    const cargoTrim = track(new THREE.Mesh(new THREE.BoxGeometry(3.90, 0.09, 2.06), trimMat));
    cargoTrim.position.set(-1.02, 0.65, 0);
    root.add(cargoTrim);

    // Cản trước, lưới tản nhiệt, đèn pha & biển số
    const grille = track(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.26, 1.15), trimMat));
    grille.position.set(2.81, 0.84, 0);
    root.add(grille);
    const bumper = track(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, 1.92), trimMat));
    bumper.position.set(2.80, 0.44, 0);
    root.add(bumper);
    for (const lz of [-0.72, 0.72]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.26), headMat);
      hl.position.set(2.81, 0.78, lz);
      hl.userData.noMerge = true;
      root.add(hl);
      ownedGeos.push(hl.geometry);
    }
    const pf = track(new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.16), plateMat));
    pf.position.set(2.89, 0.44, 0);
    pf.rotation.y = Math.PI * 0.5;
    root.add(pf);

    for (const wx of [-1.85, 1.85]) {
      for (const sz of [-1, 1]) {
        addAlloyWheel(root, track, wx, 0.42, sz * 0.90, 0.42, 0.24, tireMat, rimMat);
      }
    }
  } else if (variant === 'motorbike') {
    // Xe máy tay ga/xe số Việt Nam đậu trên vỉa hè
    for (const wz of [-0.56, 0.56]) {
      const wheel = track(new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.11, 18), tireMat));
      wheel.rotation.z = Math.PI * 0.5;
      wheel.position.set(0, 0.27, wz);
      root.add(wheel);
      const wRim = track(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 12), rimMat));
      wRim.rotation.z = Math.PI * 0.5;
      wRim.position.set(0, 0.27, wz);
      root.add(wRim);
    }
    const body = track(new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.34, 1.15), paintMat));
    body.position.set(0, 0.56, -0.04);
    root.add(body);
    const shield = track(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 0.22), paintMat));
    shield.position.set(0, 0.66, 0.44);
    shield.rotation.x = -0.25;
    root.add(shield);
    const seat = track(new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.68), trimMat));
    seat.position.set(0, 0.78, -0.20);
    root.add(seat);
    const handle = track(new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.10), trimMat));
    handle.position.set(0, 1.00, 0.38);
    root.add(handle);
    const hLamp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.06), headMat);
    hLamp.position.set(0, 0.98, 0.46);
    hLamp.userData.noMerge = true;
    root.add(hLamp);
    ownedGeos.push(hLamp.geometry);
  }

  root.userData.noMerge = true;
  root.userData.ownedTextures = ownedTexs;
  root.userData.ownedMaterials = ownedMats;
  root.userData.ownedGeometries = ownedGeos;
  parent.add(root);
  return root;
}
