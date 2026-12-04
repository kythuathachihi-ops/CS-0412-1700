// Bàn ghế & thiết bị nội thất thực tế cao cho map Phố công nghệ HCH.
// Bàn có gầm rỗng thật (chỉ có 4 chân mảnh & mặt bàn ở y ≈ 0.73..0.80m) để nhân viên có thể chạy tới cúi người trốn gầm bàn.
import * as THREE from 'three';
import { makeCanvas } from './textures.js';
import { rbox, tubePath } from './shapes.js';

function makeWoodTexture(base = '#d7b283', dark = '#be9361') {
  const c = makeCanvas(256, 256);
  const g = c.getContext('2d');
  g.fillStyle = base;
  g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 3) {
    g.fillStyle = y % 9 === 0 ? dark : 'rgba(255,255,255,0.06)';
    g.globalAlpha = y % 9 === 0 ? 0.16 : 0.12;
    g.fillRect(0, y, 256, 1.5);
  }
  g.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeScreenTexture(kind = 'laptop') {
  const c = makeCanvas(512, 320);
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 512, 320);
  if (kind === 'slide') {
    grad.addColorStop(0, '#0f2842');
    grad.addColorStop(1, '#124a38');
  } else if (kind === 'work') {
    grad.addColorStop(0, '#182433');
    grad.addColorStop(1, '#20364f');
  } else {
    grad.addColorStop(0, '#12539e');
    grad.addColorStop(1, '#0b9360');
  }
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 320);

  if (kind === 'slide') {
    g.fillStyle = 'rgba(255,255,255,0.08)';
    g.fillRect(24, 24, 464, 52);
    g.fillStyle = '#6fe8b4';
    g.font = 'bold 26px Arial, sans-serif';
    g.fillText('HCH · PHÒNG HỌP LẦU 1', 40, 58);
    g.fillStyle = '#ffffff';
    g.font = 'bold 20px Arial, sans-serif';
    g.fillText('KẾ HOẠCH KINH DOANH & GIẢI PHÁP CNTT', 40, 114);
    const bars = [120, 165, 145, 200, 180];
    bars.forEach((bh, i) => {
      g.fillStyle = i % 2 === 0 ? '#4fc3ff' : '#4ce39e';
      g.fillRect(54 + i * 54, 286 - bh * 0.65, 34, bh * 0.65);
    });
    g.fillStyle = 'rgba(255,255,255,0.12)';
    g.fillRect(334, 140, 140, 140);
    g.fillStyle = '#9cd9ff';
    g.font = 'bold 34px Arial, sans-serif';
    g.fillText('HCH', 368, 220);
  } else if (kind === 'work') {
    g.fillStyle = '#0f1620';
    g.fillRect(0, 0, 512, 26);
    g.fillStyle = '#253548';
    g.fillRect(14, 40, 140, 262);
    g.fillStyle = '#1b2838';
    g.fillRect(168, 40, 328, 175);
    g.fillStyle = '#53b7ff';
    for (let r = 0; r < 6; r++) {
      g.fillRect(184, 58 + r * 24, 120 + ((r * 57) % 160), 10);
    }
    g.fillStyle = '#33d18d';
    g.fillRect(168, 226, 328, 76);
  } else {
    g.fillStyle = 'rgba(255,255,255,0.14)';
    g.beginPath();
    g.arc(380, 120, 95, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffffff';
    g.font = 'bold 54px Arial, sans-serif';
    g.fillText('HCH', 42, 112);
    g.font = 'bold 24px Arial, sans-serif';
    g.fillStyle = '#c8f5df';
    g.fillText('MÁY TÍNH & LINH KIỆN', 42, 152);
    g.fillStyle = 'rgba(12,18,26,0.75)';
    g.fillRect(0, 288, 512, 32);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeKeyboardTexture() {
  const c = makeCanvas(256, 128);
  const g = c.getContext('2d');
  g.fillStyle = '#242931';
  g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#39414e';
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 14; col++) {
      g.fillRect(10 + col * 17, 12 + row * 19, 13, 14);
    }
  }
  // Bàn di chuột phía dưới (laptop)
  g.fillStyle = '#2d333d';
  g.fillRect(78, 108, 100, 16);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeReceptionSignTexture() {
  const c = makeCanvas(512, 128);
  const g = c.getContext('2d');
  g.fillStyle = '#0d4e2d';
  g.fillRect(0, 0, 512, 128);
  g.fillStyle = '#6fe8b4';
  g.fillRect(0, 0, 512, 8);
  g.fillRect(0, 120, 512, 8);
  g.fillStyle = '#ffffff';
  g.font = 'bold 42px Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('HCH · SHOWROOM', 256, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addMesh(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, cast = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (rx || ry || rz) m.rotation.set(rx, ry, rz);
  m.castShadow = cast;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

// Ghế xoay văn phòng chân sao 5 cánh có bánh xe, cần nâng hạ, đệm ngồi & tựa lưng lưới cong ôm dáng người.
function makeOfficeChair(mats, ownedGeos, { highBack = false } = {}) {
  const g = new THREE.Group();

  // Trụ ống hơi trung tâm
  const gasGeo = new THREE.CylinderGeometry(0.026, 0.030, 0.34, 12);
  ownedGeos.push(gasGeo);
  addMesh(g, gasGeo, mats.chrome, 0, 0.25, 0);

  // Cụm 5 chân sao & 5 bánh xe đôi
  const starArmGeo = rbox(0.038, 0.032, 0.29, 0.008);
  const wheelGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.034, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  ownedGeos.push(starArmGeo, wheelGeo);

  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2;
    const arm = new THREE.Group();
    arm.rotation.y = ang;
    addMesh(arm, starArmGeo, mats.darkMetal, 0, 0.082, 0.145, 0.14, 0, 0);
    addMesh(arm, wheelGeo, mats.blackPlastic, 0, 0.028, 0.275);
    g.add(arm);
  }

  // Cụm đế cơ khí dưới ghế + cần chỉnh độ cao
  const plateGeo = rbox(0.22, 0.04, 0.22, 0.01);
  const leverGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.16, 8);
  leverGeo.rotateZ(Math.PI / 2);
  ownedGeos.push(plateGeo, leverGeo);
  addMesh(g, plateGeo, mats.darkMetal, 0, 0.42, -0.01);
  addMesh(g, leverGeo, mats.darkMetal, 0.16, 0.41, 0.04);

  // Đệm ngồi bo tròn bọc vải nỉ/mesh
  const seatGeo = rbox(0.47, 0.072, 0.45, 0.024);
  ownedGeos.push(seatGeo);
  addMesh(g, seatGeo, mats.chairFabric, 0, 0.472, 0.01);

  // Thanh lưng chữ L nối từ đáy ghế lên tựa lưng (-Z là phía sau ghế, +Z là mặt trước hướng về bàn)
  const spinePts = [
    [0, 0.43, -0.06],
    [0, 0.44, -0.23],
    [0, 0.56, -0.255],
    [0, highBack ? 0.88 : 0.78, -0.24],
  ];
  const spineGeo = tubePath(spinePts, 0.019, 12, 8, false);
  ownedGeos.push(spineGeo);
  addMesh(g, spineGeo, mats.darkMetal, 0, 0, 0);

  // Tựa lưng cong ôm cột sống + viền nhựa cứng
  const backH = highBack ? 0.56 : 0.46;
  const backY = highBack ? 0.80 : 0.75;
  const backFrameGeo = rbox(0.44, backH, 0.038, 0.014);
  const backPadGeo = rbox(0.39, backH - 0.05, 0.026, 0.010);
  ownedGeos.push(backFrameGeo, backPadGeo);
  addMesh(g, backFrameGeo, mats.darkMetal, 0, backY, -0.235, -0.10, 0, 0);
  addMesh(g, backPadGeo, mats.chairBack, 0, backY, -0.222, -0.10, 0, 0);

  if (highBack) {
    const headGeo = rbox(0.24, 0.12, 0.055, 0.022);
    ownedGeos.push(headGeo);
    addMesh(g, headGeo, mats.chairFabric, 0, 1.15, -0.255, -0.06, 0, 0);
  }

  // Hai tay vịn chữ T
  const armPostGeo = rbox(0.032, 0.19, 0.038, 0.008);
  const armPadGeo = rbox(0.065, 0.028, 0.24, 0.012);
  ownedGeos.push(armPostGeo, armPadGeo);
  for (const sx of [-0.245, 0.245]) {
    addMesh(g, armPostGeo, mats.darkMetal, sx, 0.54, 0.0);
    addMesh(g, armPadGeo, mats.blackPlastic, sx, 0.645, 0.02);
  }

  return g;
}

// Laptop mở màn hình sáng + bàn phím + chuột rời đặt trên mặt bàn.
function makeLaptopGroup(mats, ownedGeos, scale = 1.0) {
  const g = new THREE.Group();
  const baseGeo = rbox(0.36 * scale, 0.016, 0.25 * scale, 0.004);
  const kbPlaneGeo = new THREE.PlaneGeometry(0.33 * scale, 0.21 * scale);
  kbPlaneGeo.rotateX(-Math.PI / 2);
  const lidGeo = rbox(0.36 * scale, 0.24 * scale, 0.010, 0.004);
  const scrGeo = new THREE.PlaneGeometry(0.335 * scale, 0.212 * scale);
  const padGeo = rbox(0.22 * scale, 0.004, 0.20 * scale, 0.003);
  const mouseGeo = rbox(0.058 * scale, 0.026, 0.095 * scale, 0.012);
  ownedGeos.push(baseGeo, kbPlaneGeo, lidGeo, scrGeo, padGeo, mouseGeo);

  addMesh(g, baseGeo, mats.aluminum, 0, 0.008, 0);
  addMesh(g, kbPlaneGeo, mats.keyboard, 0, 0.017, 0.01, 0, 0, 0, false);

  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.014, -0.12 * scale);
  lidPivot.rotation.x = -0.32;
  addMesh(lidPivot, lidGeo, mats.aluminum, 0, 0.12 * scale, 0);
  addMesh(lidPivot, scrGeo, mats.screenLaptop, 0, 0.12 * scale, 0.006, 0, 0, 0, false);
  g.add(lidPivot);

  addMesh(g, padGeo, mats.deskMat, 0.28 * scale, 0.002, 0.02, 0, 0, 0, false);
  addMesh(g, mouseGeo, mats.blackPlastic, 0.28 * scale, 0.016, 0.02);
  return g;
}

// Màn hình máy tính để bàn + chân đế + bàn phím + chuột.
function makeWorkstationSetup(mats, ownedGeos, screenMat) {
  const g = new THREE.Group();
  const standFootGeo = rbox(0.22, 0.014, 0.18, 0.005);
  const standStemGeo = rbox(0.042, 0.24, 0.036, 0.008);
  const panelGeo = rbox(0.56, 0.33, 0.022, 0.008);
  const displayGeo = new THREE.PlaneGeometry(0.525, 0.295);
  const deskMatGeo = rbox(0.72, 0.004, 0.30, 0.004);
  const kbGeo = rbox(0.38, 0.016, 0.135, 0.005);
  const kbTopGeo = new THREE.PlaneGeometry(0.36, 0.115);
  kbTopGeo.rotateX(-Math.PI / 2);
  const mouseGeo = rbox(0.058, 0.028, 0.098, 0.013);
  ownedGeos.push(standFootGeo, standStemGeo, panelGeo, displayGeo, deskMatGeo, kbGeo, kbTopGeo, mouseGeo);

  addMesh(g, standFootGeo, mats.darkMetal, 0, 0.007, -0.02);
  addMesh(g, standStemGeo, mats.darkMetal, 0, 0.12, -0.07, -0.08, 0, 0);
  addMesh(g, panelGeo, mats.blackPlastic, 0, 0.29, -0.04);
  addMesh(g, displayGeo, screenMat, 0, 0.29, -0.027, 0, 0, 0, false);
  addMesh(g, deskMatGeo, mats.deskMat, 0.03, 0.002, 0.20, 0, 0, 0, false);
  addMesh(g, kbGeo, mats.blackPlastic, -0.04, 0.012, 0.20);
  addMesh(g, kbTopGeo, mats.keyboard, -0.04, 0.021, 0.20, 0, 0, 0, false);
  addMesh(g, mouseGeo, mats.blackPlastic, 0.25, 0.016, 0.21);
  return g;
}

export function buildHchFurniture(parent, d = {}) {
  const root = new THREE.Group();
  const pos = Array.isArray(d.p) ? d.p : [0, 0, 0];
  root.position.set(pos[0], pos[1], pos[2]);
  if (Array.isArray(d.r)) root.rotation.set(d.r[0] || 0, d.r[1] || 0, d.r[2] || 0);
  else if (typeof d.ry === 'number') root.rotation.y = d.ry;

  const ownedTexs = [];
  const ownedMats = [];
  const ownedGeos = [];

  const oakTex = makeWoodTexture('#dcba89', '#b88e5b');
  const walnutTex = makeWoodTexture('#7c563a', '#573924');
  const kbTex = makeKeyboardTexture();
  const scrLapTex = makeScreenTexture('laptop');
  const scrWorkTex = makeScreenTexture('work');
  const scrSlideTex = makeScreenTexture('slide');
  const recSignTex = makeReceptionSignTexture();
  ownedTexs.push(oakTex, walnutTex, kbTex, scrLapTex, scrWorkTex, scrSlideTex, recSignTex);

  const mats = {
    oak: new THREE.MeshStandardMaterial({ map: oakTex, roughness: 0.45, metalness: 0.04 }),
    walnut: new THREE.MeshStandardMaterial({ map: walnutTex, roughness: 0.42, metalness: 0.06 }),
    whiteTop: new THREE.MeshStandardMaterial({ color: 0xf2f4f8, roughness: 0.35, metalness: 0.04 }),
    whiteSteel: new THREE.MeshStandardMaterial({ color: 0xe6ebf2, roughness: 0.42, metalness: 0.35 }),
    darkMetal: new THREE.MeshStandardMaterial({ color: 0x262d36, roughness: 0.42, metalness: 0.72 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xcbd2da, roughness: 0.20, metalness: 0.90 }),
    aluminum: new THREE.MeshStandardMaterial({ color: 0xb9c2cc, roughness: 0.30, metalness: 0.75 }),
    blackPlastic: new THREE.MeshStandardMaterial({ color: 0x1b2027, roughness: 0.55, metalness: 0.15 }),
    chairFabric: new THREE.MeshStandardMaterial({ color: 0x243040, roughness: 0.85, metalness: 0.02 }),
    chairBack: new THREE.MeshStandardMaterial({ color: 0x1c2531, roughness: 0.78, metalness: 0.05 }),
    chairExec: new THREE.MeshStandardMaterial({ color: 0x2a1f1b, roughness: 0.48, metalness: 0.08 }),
    deskMat: new THREE.MeshStandardMaterial({ color: 0x202935, roughness: 0.88, metalness: 0.02 }),
    greenAccent: new THREE.MeshStandardMaterial({ color: 0x148248, roughness: 0.38, metalness: 0.12 }),
    ledGreen: new THREE.MeshBasicMaterial({ color: 0x3ef095 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x8cc6db, roughness: 0.14, metalness: 0.1, transparent: true, opacity: 0.42 }),
    frosted: new THREE.MeshStandardMaterial({ color: 0x6ea0ba, roughness: 0.45, metalness: 0.05, transparent: true, opacity: 0.72 }),
    keyboard: new THREE.MeshStandardMaterial({ map: kbTex, roughness: 0.65, metalness: 0.06 }),
    screenLaptop: new THREE.MeshBasicMaterial({ map: scrLapTex }),
    screenWork: new THREE.MeshBasicMaterial({ map: scrWorkTex }),
    screenSlide: new THREE.MeshBasicMaterial({ map: scrSlideTex }),
    recSign: new THREE.MeshBasicMaterial({ map: recSignTex }),
  };
  ownedMats.push(...Object.values(mats));

  const variant = d.variant || 'laptop_table';

  if (variant === 'laptop_table') {
    // Bàn trưng bày laptop khung thép mảnh có gầm rỗng hoàn toàn để có thể nấp/cúi ở dưới (2.8 x 1.5m, cao 0.78m)
    const topGeo = rbox(2.8, 0.055, 1.5, 0.016);
    const legGeo = rbox(0.055, 0.73, 0.055, 0.01);
    const apronXGeo = rbox(2.56, 0.042, 0.042, 0.008);
    const apronZGeo = rbox(0.042, 0.042, 1.28, 0.008);
    const cardGeo = rbox(0.14, 0.11, 0.012, 0.004);
    ownedGeos.push(topGeo, legGeo, apronXGeo, apronZGeo, cardGeo);

    addMesh(root, topGeo, mats.whiteTop, 0, 0.752, 0);
    for (const lx of [-1.28, 1.28]) {
      for (const lz of [-0.64, 0.64]) {
        addMesh(root, legGeo, mats.darkMetal, lx, 0.365, lz);
      }
      addMesh(root, apronZGeo, mats.darkMetal, lx, 0.705, 0);
    }
    for (const az of [-0.64, 0.64]) addMesh(root, apronXGeo, mats.darkMetal, 0, 0.705, az);

    // 4 Laptop trưng bày (2 quay mặt trước +Z, 2 quay mặt sau -Z) + bảng giá mica
    for (const [lx, lz, yaw] of [
      [-0.78, 0.34, 0.06],
      [0.72, 0.34, -0.08],
      [-0.74, -0.34, Math.PI - 0.07],
      [0.76, -0.34, Math.PI + 0.06],
    ]) {
      const lp = makeLaptopGroup(mats, ownedGeos, 1.04);
      lp.position.set(lx, 0.78, lz);
      lp.rotation.y = yaw;
      root.add(lp);
      addMesh(root, cardGeo, mats.greenAccent, lx + (yaw > 1 ? -0.34 : 0.34), 0.835, lz, -0.22, yaw, 0);
    }
  } else if (variant === 'reception_desk') {
    // Quầy tiếp tân Showroom sang trọng: mặt trước lam gỗ sồi + bảng đèn HCH, mặt sau gầm bàn rỗng + ghế xoay + màn hình
    const frontWallGeo = rbox(3.56, 1.02, 0.16, 0.015);
    const slatGeo = rbox(0.075, 0.94, 0.028, 0.006);
    const sideGeo = rbox(0.08, 1.02, 0.86, 0.012);
    const topCapGeo = rbox(3.64, 0.06, 0.38, 0.014);
    const ledStripGeo = rbox(3.40, 0.025, 0.03, 0.005);
    const innerDeskGeo = rbox(3.38, 0.045, 0.66, 0.010);
    const signGeo = new THREE.PlaneGeometry(1.45, 0.36);
    ownedGeos.push(frontWallGeo, slatGeo, sideGeo, topCapGeo, ledStripGeo, innerDeskGeo, signGeo);

    addMesh(root, frontWallGeo, mats.whiteTop, 0, 0.51, 0.35);
    for (let sx = -1.62; sx <= 1.62; sx += 0.14) {
      addMesh(root, slatGeo, mats.oak, sx, 0.51, 0.435);
    }
    addMesh(root, sideGeo, mats.whiteTop, -1.74, 0.51, 0.0);
    addMesh(root, sideGeo, mats.whiteTop, 1.74, 0.51, 0.0);
    addMesh(root, topCapGeo, mats.greenAccent, 0, 1.05, 0.28);
    addMesh(root, ledStripGeo, mats.ledGreen, 0, 0.97, 0.455, 0, 0, 0, false);
    addMesh(root, signGeo, mats.recSign, 0, 0.56, 0.455, 0, 0, 0, false);
    addMesh(root, innerDeskGeo, mats.oak, 0, 0.74, -0.08);

    const ws = makeWorkstationSetup(mats, ownedGeos, mats.screenWork);
    ws.position.set(-0.55, 0.765, -0.05);
    ws.rotation.y = Math.PI;
    root.add(ws);

    const lp = makeLaptopGroup(mats, ownedGeos, 0.96);
    lp.position.set(0.85, 0.765, -0.10);
    lp.rotation.y = Math.PI - 0.18;
    root.add(lp);

    const chair = makeOfficeChair(mats, ownedGeos, { highBack: false });
    chair.position.set(-0.45, 0, -0.78);
    chair.rotation.y = Math.PI + 0.15;
    root.add(chair);
  } else if (variant === 'service_desk') {
    // Quầy dịch vụ & bảo hành dài 6.4m ở cuối showroom Trệt
    const frontGeo = rbox(6.36, 1.06, 0.18, 0.015);
    const panelGeo = rbox(1.42, 0.88, 0.03, 0.008);
    const topGeo = rbox(6.44, 0.06, 0.48, 0.012);
    const innerTopGeo = rbox(6.20, 0.045, 0.72, 0.01);
    const sideGeo = rbox(0.09, 1.06, 1.05, 0.012);
    const glassGeo = rbox(1.85, 0.42, 0.02, 0.004);
    ownedGeos.push(frontGeo, panelGeo, topGeo, innerTopGeo, sideGeo, glassGeo);

    addMesh(root, frontGeo, mats.whiteTop, 0, 0.53, 0.44);
    for (const px of [-2.25, -0.75, 0.75, 2.25]) {
      addMesh(root, panelGeo, mats.oak, px, 0.50, 0.53);
    }
    addMesh(root, sideGeo, mats.whiteTop, -3.15, 0.53, 0);
    addMesh(root, sideGeo, mats.whiteTop, 3.15, 0.53, 0);
    addMesh(root, topGeo, mats.greenAccent, 0, 1.09, 0.34);
    addMesh(root, innerTopGeo, mats.oak, 0, 0.75, -0.12);
    addMesh(root, glassGeo, mats.glass, -1.65, 1.33, 0.42, 0, 0, 0, false);
    addMesh(root, glassGeo, mats.glass, 1.65, 1.33, 0.42, 0, 0, 0, false);

    for (const wx of [-1.75, 1.55]) {
      const ws = makeWorkstationSetup(mats, ownedGeos, mats.screenWork);
      ws.position.set(wx, 0.775, -0.12);
      ws.rotation.y = Math.PI;
      root.add(ws);

      const ch = makeOfficeChair(mats, ownedGeos);
      ch.position.set(wx + 0.12, 0, -0.86);
      ch.rotation.y = Math.PI - 0.12;
      root.add(ch);
    }
  } else if (variant === 'meeting_table') {
    // Bàn họp gỗ sồi dài 6.0 x 2.2m (Lầu 1) với 2 chân trụ ở 2 đầu -> gầm bàn giữa thông thoáng rộng rãi + 6 ghế xoay chân sao
    const topGeo = rbox(6.0, 0.06, 2.2, 0.022);
    const grommetGeo = rbox(4.2, 0.01, 0.16, 0.004);
    const pedBaseGeo = rbox(0.55, 0.04, 1.35, 0.015);
    const pedColGeo = rbox(0.32, 0.69, 0.85, 0.018);
    const spiderGeo = new THREE.CylinderGeometry(0.18, 0.22, 0.045, 6);
    const bottleGeo = new THREE.CylinderGeometry(0.05, 0.055, 0.22, 12);
    ownedGeos.push(topGeo, grommetGeo, pedBaseGeo, pedColGeo, spiderGeo, bottleGeo);

    addMesh(root, topGeo, mats.oak, 0, 0.77, 0);
    addMesh(root, grommetGeo, mats.darkMetal, 0, 0.802, 0);
    for (const px of [-2.25, 2.25]) {
      addMesh(root, pedBaseGeo, mats.aluminum, px, 0.02, 0);
      addMesh(root, pedColGeo, mats.darkMetal, px, 0.39, 0);
    }
    // Điện thoại hội nghị + bình nước + laptop trên bàn họp
    addMesh(root, spiderGeo, mats.blackPlastic, 0, 0.822, 0);
    addMesh(root, bottleGeo, mats.glass, 0.45, 0.91, 0.22, 0, 0, 0, false);

    const lapA = makeLaptopGroup(mats, ownedGeos, 0.98);
    lapA.position.set(-1.65, 0.80, 0.64);
    root.add(lapA);
    const lapB = makeLaptopGroup(mats, ownedGeos, 0.98);
    lapB.position.set(1.35, 0.80, -0.62);
    lapB.rotation.y = Math.PI;
    root.add(lapB);

    // 6 ghế xoay chân sao quanh bàn họp (xoay hơi tự nhiên)
    for (const [cx, cz, yaw] of [
      [-1.85, 1.34, Math.PI + 0.14],
      [0.0, 1.36, Math.PI - 0.08],
      [1.85, 1.34, Math.PI - 0.22],
      [-1.85, -1.34, -0.15],
      [0.0, -1.36, 0.10],
      [1.85, -1.34, 0.20],
    ]) {
      const ch = makeOfficeChair(mats, ownedGeos, { highBack: false });
      ch.position.set(cx, 0, cz);
      ch.rotation.y = yaw;
      root.add(ch);
    }
  } else if (variant === 'wall_screen') {
    // Màn hình TV trình chiếu 85" Lầu 1
    const frameGeo = rbox(3.85, 1.72, 0.08, 0.015);
    const dispGeo = new THREE.PlaneGeometry(3.68, 1.56);
    const camBarGeo = rbox(0.65, 0.06, 0.06, 0.012);
    ownedGeos.push(frameGeo, dispGeo, camBarGeo);
    addMesh(root, frameGeo, mats.blackPlastic, 0, 0, 0);
    addMesh(root, dispGeo, mats.screenSlide, 0, 0, 0.044, 0, 0, 0, false);
    addMesh(root, camBarGeo, mats.darkMetal, 0, 0.90, 0.04);
  } else if (variant === 'inspect_table') {
    // Bàn kiểm hàng Lầu 2 (3.0 x 1.6m, gầm mở) + máy test + thùng PC + ghế
    const topGeo = rbox(3.0, 0.06, 1.6, 0.014);
    const legGeo = rbox(0.06, 0.75, 0.06, 0.008);
    const esdMatGeo = rbox(1.15, 0.006, 0.72, 0.004);
    const pcCaseGeo = rbox(0.24, 0.48, 0.46, 0.012);
    ownedGeos.push(topGeo, legGeo, esdMatGeo, pcCaseGeo);

    addMesh(root, topGeo, mats.oak, 0, 0.78, 0);
    for (const lx of [-1.42, 1.42]) {
      for (const lz of [-0.72, 0.72]) addMesh(root, legGeo, mats.darkMetal, lx, 0.375, lz);
    }
    addMesh(root, esdMatGeo, mats.greenAccent, 0.35, 0.813, 0.05, 0, 0, 0, false);
    addMesh(root, pcCaseGeo, mats.darkMetal, -0.82, 1.05, -0.05);
    const ws = makeWorkstationSetup(mats, ownedGeos, mats.screenWork);
    ws.position.set(0.35, 0.812, -0.02);
    root.add(ws);

    const ch = makeOfficeChair(mats, ownedGeos);
    ch.position.set(0.35, 0, 1.06);
    ch.rotation.y = Math.PI + 0.25;
    root.add(ch);
  } else if (variant === 'office_desk') {
    // Cụm bàn làm việc văn phòng kính Lầu 3 (5.4 x 1.3m, 2 dãy đối lưng, gầm bàn mở rộng rãi + 6 ghế xoay)
    const topGeo = rbox(5.4, 0.05, 1.3, 0.014);
    const legColGeo = rbox(0.048, 0.73, 0.048, 0.008);
    const legBaseGeo = rbox(0.05, 0.032, 1.18, 0.008);
    const dividerGeo = rbox(5.32, 0.48, 0.036, 0.008);
    const clampGeo = rbox(0.05, 0.08, 0.07, 0.005);
    const pcTowerGeo = rbox(0.20, 0.42, 0.40, 0.01);
    ownedGeos.push(topGeo, legColGeo, legBaseGeo, dividerGeo, clampGeo, pcTowerGeo);

    addMesh(root, topGeo, mats.whiteTop, 0, 0.755, 0);
    for (const fx of [-2.60, 0.0, 2.60]) {
      addMesh(root, legBaseGeo, mats.whiteSteel, fx, 0.016, 0);
      addMesh(root, legColGeo, mats.whiteSteel, fx, 0.38, -0.52);
      addMesh(root, legColGeo, mats.whiteSteel, fx, 0.38, 0.52);
    }
    addMesh(root, dividerGeo, mats.frosted, 0, 1.02, 0, 0, 0, 0, false);
    for (const cx of [-2.1, -0.7, 0.7, 2.1]) addMesh(root, clampGeo, mats.chrome, cx, 0.80, 0);

    // 2 PC case đặt gọn sát mép chân ngoài cùng để giữ khoảng giữa rộng cho người trốn
    addMesh(root, pcTowerGeo, mats.darkMetal, -2.42, 0.23, 0.30);
    addMesh(root, pcTowerGeo, mats.darkMetal, 2.42, 0.23, -0.30);

    // 6 cụm máy tính & ghế xoay
    for (const wx of [-1.72, -0.02, 1.72]) {
      const wsF = makeWorkstationSetup(mats, ownedGeos, mats.screenWork);
      wsF.position.set(wx, 0.782, 0.22);
      root.add(wsF);
      const chF = makeOfficeChair(mats, ownedGeos);
      chF.position.set(wx + 0.08, 0, 0.94);
      chF.rotation.y = Math.PI + ((wx * 0.21) % 0.35);
      root.add(chF);

      const wsB = makeWorkstationSetup(mats, ownedGeos, mats.screenLaptop);
      wsB.position.set(wx, 0.782, -0.22);
      wsB.rotation.y = Math.PI;
      root.add(wsB);
      const chB = makeOfficeChair(mats, ownedGeos);
      chB.position.set(wx - 0.08, 0, -0.94);
      chB.rotation.y = (wx * 0.17) % 0.35;
      root.add(chB);
    }
  } else if (variant === 'exec_desk') {
    // Bàn quản lý phòng riêng Lầu 3 (2.0 x 1.2m, gỗ óc chó + ghế giám đốc lưng cao + 2 ghế khách)
    const topGeo = rbox(2.0, 0.055, 1.2, 0.016);
    const legGeo = rbox(0.05, 0.73, 0.05, 0.008);
    const lampBaseGeo = new THREE.CylinderGeometry(0.08, 0.09, 0.02, 14);
    const lampArmGeo = tubePath([[0, 0.02, 0], [-0.04, 0.28, -0.02], [0.10, 0.36, 0.08]], 0.012, 10, 6, false);
    const lampHeadGeo = rbox(0.18, 0.022, 0.055, 0.008);
    ownedGeos.push(topGeo, legGeo, lampBaseGeo, lampArmGeo, lampHeadGeo);

    addMesh(root, topGeo, mats.walnut, 0, 0.76, 0);
    for (const lx of [-0.90, 0.90]) {
      for (const lz of [-0.50, 0.50]) addMesh(root, legGeo, mats.darkMetal, lx, 0.365, lz);
    }
    const ws = makeWorkstationSetup(mats, ownedGeos, mats.screenWork);
    ws.position.set(0, 0.79, 0.08);
    ws.rotation.y = Math.PI;
    root.add(ws);

    const lamp = new THREE.Group();
    lamp.position.set(-0.68, 0.79, 0.22);
    addMesh(lamp, lampBaseGeo, mats.darkMetal, 0, 0.01, 0);
    addMesh(lamp, lampArmGeo, mats.darkMetal, 0, 0, 0);
    addMesh(lamp, lampHeadGeo, mats.aluminum, 0.12, 0.36, 0.10);
    root.add(lamp);

    const execMats = { ...mats, chairFabric: mats.chairExec, chairBack: mats.chairExec };
    const execCh = makeOfficeChair(execMats, ownedGeos, { highBack: true });
    execCh.position.set(0.0, 0, -0.92);
    execCh.rotation.y = Math.PI - 0.18;
    root.add(execCh);

    for (const [gx, gyaw] of [[-0.52, 0.15], [0.52, -0.15]]) {
      const gCh = makeOfficeChair(mats, ownedGeos);
      gCh.position.set(gx, 0, 0.98);
      gCh.rotation.y = Math.PI + gyaw;
      root.add(gCh);
    }
  }

  root.userData.ownedTextures = ownedTexs;
  root.userData.ownedMaterials = ownedMats;
  root.userData.ownedGeometries = ownedGeos;
  parent.add(root);
  return root;
}
