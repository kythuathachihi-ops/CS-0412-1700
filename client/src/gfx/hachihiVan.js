// Dựng xe tải van Suzuki Blind Van HACHİHİ (biển 51D-613.15) chi tiết cao bằng Three.js + CanvasTexture.
// Tạo hình đúng dáng đầu vát cabin, kính lái tối màu có decal ★ SÀI GÒN NGÔI SAO, chữ SUZUKI, đèn sương mù LED, hông HACHİHİ & 51D-613.15.
import * as THREE from 'three';
import { makeCanvas } from './textures.js';

function makeSideTexture(mirrored = false) {
  const w = 1024;
  const h = 512;
  const c = makeCanvas(w, h);
  const g = c.getContext('2d');

  // Nền sơn trắng ngà Suzuki
  const bodyGrad = g.createLinearGradient(0, 0, 0, h);
  bodyGrad.addColorStop(0, '#f2f4f7');
  bodyGrad.addColorStop(0.55, '#e7ebef');
  bodyGrad.addColorStop(1, '#d5dbe2');
  g.fillStyle = bodyGrad;
  g.fillRect(0, 0, w, h);

  const mapX = (u) => (mirrored ? w - u : u);
  const mapRect = (u, y, rw, rh) => [mirrored ? w - u - rw : u, y, rw, rh];

  // Hai đường gân dập ngang thân dưới
  g.fillStyle = 'rgba(110, 120, 134, 0.42)';
  g.fillRect(0, 355, w, 4);
  g.fillRect(0, 372, w, 4);
  g.fillStyle = 'rgba(255, 255, 255, 0.55)';
  g.fillRect(0, 359, w, 2);
  g.fillRect(0, 376, w, 2);

  // Khe cửa trước & cửa lùa
  g.strokeStyle = 'rgba(55, 62, 72, 0.65)';
  g.lineWidth = 3.5;
  for (const sx of [610, 365, 92]) {
    const x = mapX(sx);
    g.beginPath();
    g.moveTo(x, 66);
    g.lineTo(x, 388);
    g.stroke();
  }

  // Kính cửa trước tối màu hình thang theo độ vát cột A
  g.save();
  g.beginPath();
  g.moveTo(mapX(628), 62);
  g.lineTo(mapX(844), 62);
  g.lineTo(mapX(956), 210);
  g.lineTo(mapX(628), 210);
  g.closePath();
  const glassGrad = g.createLinearGradient(0, 62, 0, 210);
  glassGrad.addColorStop(0, '#0a0f15');
  glassGrad.addColorStop(0.55, '#16202b');
  glassGrad.addColorStop(1, '#0b1016');
  g.fillStyle = glassGrad;
  g.fill();
  // Ánh phản xạ nhẹ góc kính cửa
  g.fillStyle = 'rgba(170, 205, 235, 0.14)';
  g.beginPath();
  g.moveTo(mapX(650), 72);
  g.lineTo(mapX(720), 72);
  g.lineTo(mapX(680), 202);
  g.lineTo(mapX(640), 202);
  g.closePath();
  g.fill();
  g.lineWidth = 7;
  g.strokeStyle = '#181c22';
  g.stroke();
  // Vè che mưa tối màu trên mép kính cửa
  g.strokeStyle = '#0d1014';
  g.lineWidth = 10;
  g.beginPath();
  g.moveTo(mapX(624), 56);
  g.lineTo(mapX(850), 56);
  g.lineTo(mapX(936), 160);
  g.stroke();
  g.restore();

  // Trụ đen giữa kính cửa trước và cửa lùa + xi-nhan hông màu cam
  {
    const [rx, ry, rw, rh] = mapRect(574, 68, 26, 100);
    g.fillStyle = '#161a20';
    g.fillRect(rx, ry, rw, rh);
    const [ix, iy, iw, ih] = mapRect(579, 108, 16, 28);
    g.fillStyle = '#d46814';
    g.fillRect(ix, iy, iw, ih);
  }

  // Tay nắm cửa trước + tay nắm cửa lùa
  {
    const [dx, dy, dw, dh] = mapRect(646, 232, 36, 15);
    g.fillStyle = '#191d22';
    g.fillRect(dx, dy, dw, dh);
    const [sx, sy, sw, sh] = mapRect(546, 214, 16, 36);
    g.fillStyle = '#191d22';
    g.fillRect(sx, sy, sw, sh);
  }

  // Hai ô dập lõm đặc trưng của Suzuki Blind Van ở cửa lùa (giữa) và khoang sau
  const drawRecess = (u, y, rw, rh) => {
    const [rx, ry, ww, hh] = mapRect(u, y, rw, rh);
    g.save();
    g.fillStyle = '#e1e6ec';
    g.strokeStyle = 'rgba(105, 115, 128, 0.82)';
    g.lineWidth = 4;
    g.beginPath();
    g.roundRect(rx, ry, ww, hh, 14);
    g.fill();
    g.stroke();
    g.strokeStyle = 'rgba(255, 255, 255, 0.72)';
    g.lineWidth = 2;
    g.beginPath();
    g.roundRect(rx + 4, ry + 4, ww - 8, hh - 8, 11);
    g.stroke();
    g.restore();
    return [rx, ry, ww, hh];
  };

  // Ô giữa: Logo HACHİHİ + khẩu hiệu
  const [mx, my, mw, mh] = drawRecess(300, 74, 240, 128);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#184fa8';
  g.font = 'bold 44px Arial, sans-serif';
  g.fillText('HACHİHİ', mx + mw * 0.5, my + mh * 0.43);
  g.fillStyle = '#2d4768';
  g.font = 'bold 11px Arial, sans-serif';
  g.fillText('ĐỐI TÁC TOÀN DIỆN - TỐC ĐỘ ĐỊA PHƯƠNG', mx + mw * 0.5, my + mh * 0.73);

  // Ô sau: GIẢI PHÁP CNTT / AN NINH - NHÀ THÔNG MINH
  const [bx, by, bw, bh] = drawRecess(96, 78, 182, 122);
  g.fillStyle = '#3f4957';
  g.font = 'bold 12px Arial, sans-serif';
  g.fillText('GIẢI PHÁP CNTT', bx + bw * 0.5, by + bh * 0.36);
  g.fillText('AN NINH - NHÀ THÔNG MINH', bx + bw * 0.5, by + bh * 0.54);
  g.font = 'bold 10px Arial, sans-serif';
  g.fillText('093 384 2188 · HACHİHİ', bx + bw * 0.5, by + bh * 0.72);

  // Thanh ray đen cửa lùa ở khoang sau & biển số 51D-613.15 in đậm phía trên ray
  {
    const [tx, ty, tw, th] = mapRect(42, 300, 260, 18);
    g.fillStyle = '#14181e';
    g.fillRect(tx, ty, tw, th);
    g.fillStyle = '#11151b';
    g.font = 'bold 33px Arial, sans-serif';
    g.textAlign = 'center';
    g.fillText('51D-613.15', tx + tw * 0.52, ty - 16);
  }

  // Tem tròn xanh trên cánh cửa cabin (495kg · 0898 139 622)
  {
    const cx = mapX(746);
    const cy = 286;
    g.save();
    g.strokeStyle = '#1f4580';
    g.lineWidth = 2.5;
    g.beginPath();
    g.ellipse(cx, cy, 42, 26, 0, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#1c3d72';
    g.textAlign = 'center';
    g.font = 'bold 10px Arial, sans-serif';
    g.fillText('CTY TNHH CN HACHİHİ', cx, cy - 11);
    g.font = 'bold 13px Arial, sans-serif';
    g.fillText('495 kg', cx, cy + 2);
    g.font = 'bold 11px Arial, sans-serif';
    g.fillText('0898 139 622', cx, cy + 15);
    g.restore();
  }

  // Nắp bình xăng & hốc bánh xe tối màu
  const [fx, fy, fw, fh] = mapRect(618, 344, 24, 20);
  g.strokeStyle = 'rgba(80,90,102,0.5)';
  g.lineWidth = 2;
  g.strokeRect(fx, fy, fw, fh);

  for (const wu of [204, 826]) {
    const wx = mapX(wu);
    g.save();
    g.fillStyle = '#111418';
    g.beginPath();
    g.arc(wx, h - 18, 102, Math.PI, 0);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(65, 72, 84, 0.8)';
    g.lineWidth = 5;
    g.beginPath();
    g.arc(wx, h - 18, 106, Math.PI * 1.03, -Math.PI * 0.03);
    g.stroke();
    g.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeFrontWindshieldTexture() {
  const c = makeCanvas(512, 320);
  const g = c.getContext('2d');
  // Kính lái tối màu đặc trưng với độ bóng phản chiếu bầu trời thật
  const grad = g.createLinearGradient(0, 0, 0, 320);
  grad.addColorStop(0, '#090e14');
  grad.addColorStop(0.45, '#13202d');
  grad.addColorStop(0.85, '#192a3a');
  grad.addColorStop(1, '#0c131b');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 320);

  // Vệt phản chiếu ánh sáng chéo trên kính lái
  const sheen = g.createLinearGradient(60, 0, 260, 320);
  sheen.addColorStop(0, 'rgba(195, 225, 250, 0.20)');
  sheen.addColorStop(0.5, 'rgba(155, 195, 230, 0.08)');
  sheen.addColorStop(1, 'rgba(155, 195, 230, 0.0)');
  g.fillStyle = sheen;
  g.beginPath();
  g.moveTo(42, 16);
  g.lineTo(195, 16);
  g.lineTo(118, 304);
  g.lineTo(24, 304);
  g.closePath();
  g.fill();

  // Viền gioăng cao su đen dày quanh kính lái
  g.strokeStyle = '#07090c';
  g.lineWidth = 20;
  g.strokeRect(8, 8, 496, 304);

  // Chữ decal đầu kính: ★ SÀI GÒN NGÔI SAO
  g.fillStyle = '#f5f7fa';
  g.font = 'bold 26px Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('★ SÀI GÒN NGÔI SAO', 260, 38);

  // Tem đăng kiểm vàng góc trên
  g.fillStyle = '#dab842';
  g.beginPath();
  g.arc(54, 48, 13, 0, Math.PI * 2);
  g.fill();

  // Gợi ý bảng taplo + vô lăng tối mờ phía sau kính cho có chiều sâu thật
  g.fillStyle = 'rgba(8, 10, 14, 0.68)';
  g.fillRect(24, 240, 464, 62);
  g.strokeStyle = 'rgba(32, 38, 46, 0.85)';
  g.lineWidth = 8;
  g.beginPath();
  g.arc(135, 246, 36, Math.PI * 1.05, -Math.PI * 0.05);
  g.stroke();

  // Hai cần gạt nước chân kính
  g.strokeStyle = '#0c0f13';
  g.lineWidth = 7;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(92, 286);
  g.lineTo(232, 258);
  g.moveTo(282, 286);
  g.lineTo(430, 256);
  g.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeFrontNoseTexture() {
  const c = makeCanvas(512, 256);
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#eef1f5');
  grad.addColorStop(1, '#dde2e8');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 256);

  // Đường gân nắp mặt nạ trước
  g.strokeStyle = 'rgba(95, 106, 120, 0.6)';
  g.lineWidth = 4;
  g.strokeRect(114, 34, 284, 178);

  // Chữ SUZUKI đen đậm ở chính giữa mặt nạ
  g.fillStyle = '#12151a';
  g.font = '900 46px Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('SUZUKI', 256, 78);

  // Chữ nhỏ bên phải "SUPER CARRY"
  g.fillStyle = '#434c58';
  g.font = 'bold 12px Arial, sans-serif';
  g.fillText('SUPER CARRY', 418, 40);

  // Hai hốc đèn pha hình chữ nhật bo góc có choá sáng bên trong
  for (const hx of [24, 396]) {
    g.fillStyle = '#1c2026';
    g.beginPath();
    g.roundRect(hx, 82, 92, 66, 8);
    g.fill();
    const lGrad = g.createRadialGradient(hx + 46, 115, 6, hx + 46, 115, 42);
    lGrad.addColorStop(0, '#ffffff');
    lGrad.addColorStop(0.55, '#c4d1de');
    lGrad.addColorStop(1, '#58626e');
    g.fillStyle = lGrad;
    g.beginPath();
    g.roundRect(hx + 7, 89, 78, 52, 5);
    g.fill();
  }

  // Lưới tản nhiệt khe ngang phía dưới
  g.fillStyle = '#21262d';
  for (let y = 166; y <= 200; y += 11) {
    g.fillRect(142, y, 228, 5.5);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makePlateTexture(text = '51D-613.15') {
  const c = makeCanvas(256, 96);
  const g = c.getContext('2d');
  g.fillStyle = '#f4f6f9';
  g.fillRect(0, 0, 256, 96);
  g.strokeStyle = '#14181e';
  g.lineWidth = 7;
  g.strokeRect(5, 5, 246, 86);
  g.fillStyle = '#111419';
  g.font = 'bold 38px Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 128, 50);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeRearTexture() {
  const c = makeCanvas(512, 460);
  const g = c.getContext('2d');
  g.fillStyle = '#e5e9ef';
  g.fillRect(0, 0, 512, 460);

  // Cửa hậu lõm kính tối
  g.fillStyle = '#10161e';
  g.strokeStyle = '#20262e';
  g.lineWidth = 8;
  g.beginPath();
  g.roundRect(54, 34, 404, 152, 10);
  g.fill();
  g.stroke();

  // Viền cốp sau & tay nắm mở cốp
  g.strokeStyle = 'rgba(88, 98, 110, 0.6)';
  g.lineWidth = 4;
  g.strokeRect(30, 212, 452, 198);
  g.fillStyle = '#1a1e24';
  g.fillRect(222, 232, 68, 14);
  g.fillStyle = '#1b4a94';
  g.font = 'bold 28px Arial, sans-serif';
  g.textAlign = 'center';
  g.fillText('HACHİHİ', 256, 296);

  // Đèn hậu đỏ / cam hai góc dưới
  for (const lx of [16, 444]) {
    g.fillStyle = '#c42622';
    g.fillRect(lx, 316, 52, 54);
    g.fillStyle = '#e08d1a';
    g.fillRect(lx, 370, 52, 26);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSideProfileGeo(mirrored = false) {
  const s = new THREE.Shape();
  const pts = [
    [-1.92, 0.30],
    [1.86, 0.30],
    [1.90, 0.98],
    [1.40, 1.77],
    [1.18, 1.84],
    [-1.70, 1.84],
    [-1.88, 1.74],
    [-1.93, 0.36],
  ];
  if (mirrored) {
    const rev = pts.map(([x, y]) => [-x, y]).reverse();
    s.moveTo(rev[0][0], rev[0][1]);
    for (let i = 1; i < rev.length; i++) s.lineTo(rev[i][0], rev[i][1]);
  } else {
    s.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
  }
  s.closePath();

  const geo = new THREE.ShapeGeometry(s);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const u = mirrored ? (px + 1.90) / 3.83 : (px + 1.93) / 3.83;
    const v = (py - 0.30) / 1.54;
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
  return geo;
}

export function buildHachihiVan(parent, d) {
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

  const paintMat = new THREE.MeshStandardMaterial({ color: 0xebeff3, roughness: 0.36, metalness: 0.14 });
  const bumperMat = new THREE.MeshStandardMaterial({ color: 0x1c2025, roughness: 0.78, metalness: 0.14 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x16191e, roughness: 0.62, metalness: 0.45 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x181b20, roughness: 0.88, metalness: 0.08 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xc5cdd6, roughness: 0.32, metalness: 0.72 });
  const fogLedMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.4, 1.85, 2.2), toneMapped: false });

  const rightTex = makeSideTexture(false);
  const leftTex = makeSideTexture(true);
  const wsTex = makeFrontWindshieldTexture();
  const noseTex = makeFrontNoseTexture();
  const rearTex = makeRearTexture();
  const plateTex = makePlateTexture('51D-613.15');
  ownedTexs.push(rightTex, leftTex, wsTex, noseTex, rearTex, plateTex);

  const rightMat = new THREE.MeshStandardMaterial({ map: rightTex, roughness: 0.38, metalness: 0.12 });
  const leftMat = new THREE.MeshStandardMaterial({ map: leftTex, roughness: 0.38, metalness: 0.12 });
  // Kính lái có độ bóng phản xạ cao như kính ô tô thật
  const wsMat = new THREE.MeshPhysicalMaterial({ map: wsTex, roughness: 0.08, metalness: 0.12, clearcoat: 0.9, clearcoatRoughness: 0.08 });
  const noseMat = new THREE.MeshStandardMaterial({ map: noseTex, roughness: 0.36, metalness: 0.14 });
  const rearMat = new THREE.MeshStandardMaterial({ map: rearTex, roughness: 0.38, metalness: 0.12 });
  const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.42, metalness: 0.08 });

  ownedMats.push(paintMat, bumperMat, darkMetal, tireMat, rimMat, fogLedMat, rightMat, leftMat, wsMat, noseMat, rearMat, plateMat);

  // 1. Thân xe vát đúng dáng Suzuki Blind Van (bevelSize = 0.035 nên mặt vát và mặt nạ lồi thêm +0.035 theo pháp tuyến)
  const W = 1.66;
  const shape = new THREE.Shape();
  shape.moveTo(-1.92, 0.28);
  shape.lineTo(1.88, 0.28);
  shape.lineTo(1.94, 0.98);  // mặt nạ đứng nhẹ (mặt ngoài sau bevel ở x ≈ 1.975)
  shape.lineTo(1.42, 1.80);  // kính lái vát chéo 32 độ
  shape.lineTo(1.18, 1.88);  // vòm đầu mui
  shape.lineTo(-1.72, 1.88); // nóc thùng phẳng
  shape.lineTo(-1.90, 1.76);
  shape.lineTo(-1.96, 0.34); // đuôi gần thẳng đứng (mặt ngoài sau bevel ở x ≈ -1.995)
  shape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(shape, {
    depth: W,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.035,
    bevelThickness: 0.035,
  });
  bodyGeo.translate(0, 0, -W * 0.5);
  const body = track(new THREE.Mesh(bodyGeo, paintMat));
  root.add(body);

  // Mảng gờ nóc xe 3 sóng nhẹ
  for (const rz of [-0.42, 0, 0.42]) {
    const rib = track(new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.025, 0.08), paintMat));
    rib.position.set(-0.26, 1.92, rz);
    root.add(rib);
  }

  // 2. Hai mặt hông đặt cách bevel ngoài (W*0.5 + 0.044) để không bị chìm texture
  for (const [sz, mat, ry, mirrored] of [
    [W * 0.5 + 0.044, rightMat, 0, false],
    [-W * 0.5 - 0.044, leftMat, Math.PI, true],
  ]) {
    const sideMesh = track(new THREE.Mesh(makeSideProfileGeo(mirrored), mat));
    sideMesh.position.set(0, 0, sz);
    sideMesh.rotation.y = ry;
    root.add(sideMesh);
  }

  // 3. Kính lái vát góc thật đặt NGOÀI mặt bevel (+0.045m theo pháp tuyến mặt vát!)
  const dx = 1.94 - 1.42;
  const dy = 1.80 - 0.98;
  const wsLen = Math.hypot(dx, dy);
  const wsTilt = Math.atan2(dx, dy);
  const nx = dy / wsLen;
  const ny = dx / wsLen;
  const wsCenterX = 1.68 + nx * 0.045;
  const wsCenterY = 1.39 + ny * 0.045;
  const wsMesh = track(new THREE.Mesh(new THREE.PlaneGeometry(1.56, wsLen * 0.92), wsMat));
  wsMesh.position.set(wsCenterX, wsCenterY, 0);
  wsMesh.rotation.order = 'YXZ';
  wsMesh.rotation.y = Math.PI * 0.5;
  wsMesh.rotation.x = -wsTilt;
  root.add(wsMesh);

  // Mặt nạ trước (chữ SUZUKI + đèn pha) đặt ngoài mặt bevel (x = 1.985)
  const noseMesh = track(new THREE.Mesh(new THREE.PlaneGeometry(1.60, 0.64), noseMat));
  noseMesh.position.set(1.985, 0.66, 0);
  noseMesh.rotation.y = Math.PI * 0.5;
  root.add(noseMesh);

  // Mặt sau (cốp + kính tối + đèn hậu + HACHİHİ) đặt ngoài mặt bevel (x = -2.00)
  const rearMesh = track(new THREE.Mesh(new THREE.PlaneGeometry(1.58, 1.42), rearMat));
  rearMesh.position.set(-2.00, 1.08, 0);
  rearMesh.rotation.y = -Math.PI * 0.5;
  root.add(rearMesh);

  // 4. Cản trước & cản sau nhựa đen nhám + đèn sương mù LED xanh trắng + biển số 51D-613.15
  const frontBumper = track(new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, W + 0.14), bumperMat));
  frontBumper.position.set(2.00, 0.36, 0);
  root.add(frontBumper);

  const rearBumper = track(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.24, W + 0.12), bumperMat));
  rearBumper.position.set(-2.00, 0.34, 0);
  root.add(rearBumper);

  // Hai đèn gầm LED sáng xanh trắng giống hệt ảnh thực tế
  for (const fz of [-0.62, 0.62]) {
    const bezel = track(new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.10, 0.17), darkMetal));
    bezel.position.set(2.092, 0.35, fz);
    root.add(bezel);
    const fog = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.075, 0.13), fogLedMat);
    fog.position.set(2.104, 0.35, fz);
    fog.userData.noMerge = true;
    root.add(fog);
    ownedGeos.push(fog.geometry);
  }

  // Biển số trước & sau 51D-613.15
  const plateFront = track(new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.18), plateMat));
  plateFront.position.set(2.096, 0.36, 0);
  plateFront.rotation.y = Math.PI * 0.5;
  root.add(plateFront);

  const plateRear = track(new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.18), plateMat));
  plateRear.position.set(-2.088, 0.36, 0);
  plateRear.rotation.y = -Math.PI * 0.5;
  root.add(plateRear);

  // 5. Hai gương chiếu hậu gắn hai bên cửa cabin
  for (const sz of [-1, 1]) {
    const arm = track(new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.04, 0.16), darkMetal));
    arm.position.set(1.52, 1.06, sz * (W * 0.5 + 0.09));
    root.add(arm);
    const mirror = track(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.12), bumperMat));
    mirror.position.set(1.54, 1.12, sz * (W * 0.5 + 0.18));
    root.add(mirror);
  }

  // 6. Bốn bánh xe lốp đen + mâm sắt bạc + chắn bùn sau
  const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 24);
  const rimGeo = new THREE.CylinderGeometry(0.19, 0.19, 0.23, 18);
  const hubGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.24, 12);
  for (const wx of [1.16, -1.16]) {
    for (const sz of [-1, 1]) {
      const tire = track(new THREE.Mesh(wheelGeo, tireMat));
      tire.rotation.x = Math.PI * 0.5;
      tire.position.set(wx, 0.32, sz * (W * 0.5 - 0.02));
      root.add(tire);

      const rimMesh = track(new THREE.Mesh(rimGeo, rimMat));
      rimMesh.rotation.x = Math.PI * 0.5;
      rimMesh.position.set(wx, 0.32, sz * (W * 0.5 - 0.02));
      root.add(rimMesh);

      const hub = track(new THREE.Mesh(hubGeo, darkMetal));
      hub.rotation.x = Math.PI * 0.5;
      hub.position.set(wx, 0.32, sz * (W * 0.5 - 0.02));
      root.add(hub);
    }
  }
  for (const sz of [-1, 1]) {
    const flap = track(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, 0.22), darkMetal));
    flap.position.set(-1.54, 0.20, sz * (W * 0.5 - 0.02));
    flap.rotation.z = -0.18;
    root.add(flap);
  }

  root.userData.noMerge = true;
  root.userData.ownedTextures = ownedTexs;
  root.userData.ownedMaterials = ownedMats;
  root.userData.ownedGeometries = ownedGeos;
  parent.add(root);
  return root;
}
