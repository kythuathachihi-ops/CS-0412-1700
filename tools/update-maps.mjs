// Generator tạo map "1. Phố công nghệ HCH" (pho_cong_nghe.json) và đánh số thứ tự 1..32 cho toàn bộ bản đồ ở client & server.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const CLIENT_MAPS = path.join(ROOT, 'client', 'assets', 'maps');
const SERVER_MAPS = path.join(ROOT, 'server', 'src', 'maps');

function box(minX, maxX, minY, maxY, minZ, maxZ, c, m) {
  return {
    p: [
      Math.round(((minX + maxX) / 2) * 1000) / 1000,
      Math.round(((minY + maxY) / 2) * 1000) / 1000,
      Math.round(((minZ + maxZ) / 2) * 1000) / 1000,
    ],
    s: [
      Math.round((maxX - minX) * 1000) / 1000,
      Math.round((maxY - minY) * 1000) / 1000,
      Math.round((maxZ - minZ) * 1000) / 1000,
    ],
    c,
    m,
  };
}

function decorBox(minX, maxX, minY, maxY, minZ, maxZ, c, m, r = null) {
  const b = {
    k: 'box',
    p: [
      Math.round(((minX + maxX) / 2) * 1000) / 1000,
      Math.round(((minY + maxY) / 2) * 1000) / 1000,
      Math.round(((minZ + maxZ) / 2) * 1000) / 1000,
    ],
    s: [
      Math.round((maxX - minX) * 1000) / 1000,
      Math.round((maxY - minY) * 1000) / 1000,
      Math.round((maxZ - minZ) * 1000) / 1000,
    ],
    c,
    m,
  };
  if (r) b.r = r;
  return b;
}

function buildPhoCongNghe() {
  const boxes = [];
  const decor = [];
  const signs = [];

  const FLOOR_H = 3.6;

  // ---------------- 1. TƯỜNG BAO & NHÀ PHỐ LÂN CẬN ----------------
  // Bao quanh 80x80m (x: -40..40, z: -40..40)
  // Tường bao ngoài sát mép +-39.7
  boxes.push(box(-40.0, -39.4, 0, 8.0, -40.0, 40.0, '#7c818a', 'wall'));
  boxes.push(box(39.4, 40.0, 0, 8.0, -40.0, 40.0, '#7c818a', 'wall'));
  boxes.push(box(-39.4, 39.4, 0, 7.5, -40.0, -39.4, '#6d737d', 'wall'));
  boxes.push(box(-39.4, 39.4, 0, 7.5, 39.4, 40.0, '#7c818a', 'wall'));

  // Nhà phố lân cận Tây (chừa lối đi bộ hông rộng 7.5m từ X=-20.0 đến X=-12.5)
  boxes.push(box(-39.4, -20.0, 0, 12.2, -32.0, 18.0, '#d8cfb8', 'plaster'));
  decor.push(decorBox(-20.05, -19.92, 0.8, 3.2, -8.0, 12.0, '#5a646e', 'metal'));
  decor.push(decorBox(-20.05, -19.9, 4.4, 7.0, -4.0, 10.0, '#8ba8bf', 'frosted'));
  decor.push(decorBox(-20.05, -19.9, 8.2, 10.6, -4.0, 10.0, '#8ba8bf', 'frosted'));
  decor.push(decorBox(-39.4, -20.0, 12.2, 12.7, -32.0, 18.0, '#3e444c', 'metal'));

  // Dãy nhà phố lân cận Đông (X=+16.0..+39.4, chừa lối kỹ thuật nhỏ phía Đông X=+12.0..+16.0 làm lối hông phụ / sân hậu)
  boxes.push(box(16.5, 39.4, 0, 13.8, -30.0, 18.0, '#cfd6dc', 'plaster'));
  decor.push(decorBox(16.4, 16.55, 0.6, 3.4, -6.0, 12.0, '#4d5762', 'metal'));
  decor.push(decorBox(16.42, 16.55, 4.4, 11.4, -2.0, 12.0, '#87a3ba', 'frosted'));
  decor.push(decorBox(16.5, 39.4, 13.8, 14.3, -30.0, 18.0, '#353c45', 'metal'));
  // Cổng chắn lối hông phụ phía Đông (khóa thành sân kỹ thuật hẹp hoặc để đi vòng? Chừa lối hông Tây rộng 8m thông suốt mặt trước <-> sân sau!)
  boxes.push(box(12.2, 16.5, 0, 3.2, 8.5, 9.2, '#474f59', 'metal'));

  // Phông nền cửa hàng bên kia đường (Z=+35.8..+39.4, Spawn A nằm trước mặt tại Z=+31.5..+33.8)
  boxes.push(box(-39.0, -14.0, 0, 11.0, 35.8, 39.4, '#c7b8a3', 'plaster'));
  boxes.push(box(-14.0, 14.0, 0, 9.5, 35.8, 39.4, '#d9dee3', 'plaster'));
  boxes.push(box(14.0, 39.0, 0, 12.0, 35.8, 39.4, '#b8c3ce', 'plaster'));
  decor.push(decorBox(-11.0, 11.0, 2.9, 3.6, 35.0, 35.8, '#234a6e', 'metal'));
  decor.push(decorBox(-12.0, 12.0, 4.4, 7.6, 35.65, 35.85, '#89a8c0', 'frosted'));

  // ---------------- 2. ĐƯỜNG PHỐ, VỈA HÈ, VẠCH SANG ĐƯỜNG, CÂY XANH, XE MÁY ----------------
  // Vỉa hè trước HCH (Z=+10.2..+19.4, cao 0.08m)
  boxes.push(box(-39.0, 39.0, 0, 0.08, 10.2, 19.4, '#b9b4a8', 'tile'));
  // Vỉa hè bên kia đường (Z=+30.6..+35.8, cao 0.08m)
  boxes.push(box(-39.0, 39.0, 0, 0.08, 30.6, 35.8, '#b9b4a8', 'tile'));
  // Lối đi bộ quanh hông Tây nối vỉa hè trước với sân sau (X=-20.0..-12.0, Z=-13.0..+10.2)
  decor.push({ k: 'plane', p: [-16.0, 0.025, -1.4], s: [7.6, 23.2], c: '#9e9b93', m: 'tile', tile: 2 });
  // Lòng đường nhựa (Z=+19.4..+30.6)
  decor.push({ k: 'plane', p: [0, 0.015, 25.0], s: [78.0, 11.2], c: '#3b3e44', m: 'asphalt', tile: 4 });
  // Vạch kẻ đường đứt khúc ở giữa
  for (let x = -34; x <= 34; x += 6) {
    if (Math.abs(x) < 4.5) continue;
    decor.push({ k: 'plane', p: [x, 0.022, 25.0], s: [3.2, 0.22], c: '#e5ba2e', m: 'plaster' });
  }
  // Vạch sang đường ngựa vằn (crosswalk)
  for (let x = -3.6; x <= 3.6; x += 1.2) {
    decor.push({ k: 'plane', p: [x, 0.024, 25.0], s: [0.65, 9.6], c: '#eef1f5', m: 'plaster' });
  }
  // Nền bê tông sân sau giao nhận
  decor.push({ k: 'plane', p: [0, 0.02, -25.8], s: [76.0, 26.8], c: '#6e7278', m: 'stone', tile: 3 });

  // Cây xanh vỉa hè (4 cây bố trí ở hai bên để không che mất mặt tiền HCH nhìn từ bên kia đường)
  for (const [tx, tz] of [[-24.0, 17.8], [-15.2, 17.8], [15.2, 17.8], [24.5, 17.8]]) {
    boxes.push(box(tx - 0.55, tx + 0.55, 0.08, 0.42, tz - 0.55, tz + 0.55, '#595d63', 'stone'));
    decor.push({ k: 'cyl', p: [tx, 2.0, tz], s: [0.22, 0.28, 3.5, 10], c: '#63462d', m: 'wood' });
    decor.push({ k: 'sphere', p: [tx, 4.1, tz], s: [1.55, 1.4, 1.55], c: '#38763c', m: 'grass' });
    decor.push({ k: 'sphere', p: [tx + 0.65, 3.7, tz - 0.3], s: [1.0, 0.95, 1.0], c: '#438947', m: 'grass' });
  }

  // Xe máy đỗ trên vỉa hè hai bên đường & đầu hông (6 chiếc thật không dùng hộp vuông)
  const addMotorbike = (mx, mz, yaw, bodyCol) => {
    boxes.push({ ...box(mx - 0.36, mx + 0.36, 0.08, 0.92, mz - 0.82, mz + 0.82, bodyCol, 'metal'), hidden: true });
    decor.push({ k: 'street_car', variant: 'motorbike', p: [mx, 0.08, mz], r: [0, yaw, 0], c: bodyCol });
  };
  addMotorbike(7.6, 15.8, 0.2, '#b92c28');
  addMotorbike(9.8, 15.8, 0.12, '#1f5ea8');
  addMotorbike(-14.8, 14.2, -0.35, '#2b3036');
  addMotorbike(-17.4, 14.2, -0.25, '#c9a227');
  addMotorbike(-10.8, 31.6, 0.15, '#1d568f');
  addMotorbike(11.4, 31.6, -0.18, '#b92c28');

  // Xe ô tô, taxi, SUV, xe tải nhỏ đô thị thật & dải phân cách dưới lòng đường phía trước tòa nhà (tạo chỗ ẩn nấp chiến thuật)
  const addSedan = (cx, cz, dirX, bodyCol, taxi = false, plate = '51H-482.19') => {
    const len = 4.30;
    const wid = 1.78;
    boxes.push({ ...box(cx - len * 0.5, cx + len * 0.5, 0.18, 0.90, cz - wid * 0.5, cz + wid * 0.5, bodyCol, 'metal'), hidden: true });
    const cabOff = -dirX * 0.18;
    boxes.push({ ...box(cx + cabOff - 1.10, cx + cabOff + 1.10, 0.90, 1.48, cz - wid * 0.44, cz + wid * 0.44, bodyCol, 'metal'), hidden: true });
    decor.push({ k: 'street_car', variant: 'sedan', p: [cx, 0.02, cz], r: [0, dirX > 0 ? 0 : Math.PI, 0], c: bodyCol, taxi, plate });
  };

  const addSuv = (cx, cz, dirX, bodyCol, plate = '51K-735.42') => {
    const len = 4.55;
    const wid = 1.86;
    boxes.push({ ...box(cx - len * 0.5, cx + len * 0.5, 0.20, 0.98, cz - wid * 0.5, cz + wid * 0.5, bodyCol, 'metal'), hidden: true });
    const cabMin = dirX > 0 ? cx - 2.15 : cx - 1.25;
    const cabMax = dirX > 0 ? cx + 1.25 : cx + 2.15;
    boxes.push({ ...box(cabMin, cabMax, 0.98, 1.80, cz - wid * 0.46, cz + wid * 0.46, bodyCol, 'metal'), hidden: true });
    decor.push({ k: 'street_car', variant: 'suv', p: [cx, 0.02, cz], r: [0, dirX > 0 ? 0 : Math.PI, 0], c: bodyCol, plate });
  };

  const addStreetTruck = (cx, cz, dirX, cabCol, boxCol, plate = '51C-892.04') => {
    const cabX0 = dirX > 0 ? cx + 0.92 : cx - 2.75;
    const cabX1 = dirX > 0 ? cx + 2.75 : cx - 0.92;
    const cargoX0 = dirX > 0 ? cx - 2.95 : cx - 0.92;
    const cargoX1 = dirX > 0 ? cx + 0.92 : cx + 2.95;
    boxes.push({ ...box(cabX0, cabX1, 0.24, 1.96, cz - 0.94, cz + 0.94, cabCol, 'metal'), hidden: true });
    boxes.push({ ...box(cargoX0, cargoX1, 0.58, 2.38, cz - 1.02, cz + 1.02, boxCol, 'shed'), hidden: true });
    decor.push({ k: 'street_car', variant: 'truck', p: [cx, 0.02, cz], r: [0, dirX > 0 ? 0 : Math.PI, 0], c: cabCol, boxColor: boxCol, plate });
  };

  // Làn gần tòa nhà HCH (Z ≈ 21.3 - 21.9)
  addSuv(-20.4, 21.8, 1, '#eef2f6', '51F-218.66');   // SUV trắng gần lối hông Tây
  addSedan(-7.8, 21.8, 1, '#cfd6df', false, '51G-642.10'); // sedan bạc bên trái
  // Chiếc Suzuki Blind Van HACHİHİ biển số 51D-613.15 đỗ ngay trước mặt tiền tòa nhà HCH
  decor.push({ k: 'hachihi_van', p: [2.2, 0.02, 21.2], r: [0, Math.PI, 0] });
  boxes.push({ ...box(0.12, 4.26, 0.20, 1.00, 20.32, 22.08, '#e6eaef', 'metal'), hidden: true });
  boxes.push({ ...box(0.72, 4.22, 1.00, 1.90, 20.36, 22.04, '#e6eaef', 'metal'), hidden: true });
  addSuv(9.6, 21.9, 1, '#22456e', '51K-901.38');     // SUV xanh đậm bên phải cửa showroom
  // Làn giữa & gần vỉa hè đối diện (Z ≈ 27.6, giữ thông thoáng hoàn toàn quanh Spawn A)
  addSedan(-6.8, 27.6, -1, '#e6ae25', true, '51F-559.12'); // taxi vàng đô thị thật
  addStreetTruck(8.8, 27.5, -1, '#b83428', '#e6ebf0', '51C-412.88'); // xe tải thùng đô thị
  addSedan(21.2, 24.4, -1, '#445362', false, '51H-334.77'); // sedan xám cánh phải
  // Dải phân cách bê tông + bồn hoa thấp giữa đường ở hai bên vạch sang đường (Z = 24.8)
  boxes.push(box(-15.5, -12.3, 0, 0.85, 24.45, 25.15, '#9ea4ad', 'barrier'));
  boxes.push(box(12.6, 15.8, 0, 0.85, 24.45, 25.15, '#9ea4ad', 'barrier'));
  decor.push(decorBox(-15.2, -12.6, 0.85, 1.15, 24.55, 25.05, '#3b7c42', 'grass'));
  decor.push(decorBox(12.9, 15.5, 0.85, 1.15, 24.55, 25.05, '#3b7c42', 'grass'));

  // Vật cản & xe tải giao nhận thật ở sân sau (Sân giao nhận)
  boxes.push({ ...box(9.1, 13.1, 0.24, 2.38, -24.3, -18.5, '#d5dade', 'shed'), hidden: true });
  boxes.push({ ...box(9.2, 13.0, 0.24, 1.96, -18.5, -16.6, '#27649c', 'metal'), hidden: true });
  decor.push({ k: 'street_car', variant: 'truck', p: [11.1, 0.02, -20.5], r: [0, -Math.PI / 2, 0], c: '#27649c', boxColor: '#e4e9ef', plate: '51C-678.20' });
  boxes.push(box(-12.5, -10.5, 0, 1.3, -23.5, -21.5, '#9d7448', 'cardboard'));
  boxes.push(box(-12.2, -10.7, 1.3, 2.2, -23.3, -21.7, '#b58754', 'cardboard'));
  boxes.push(box(1.5, 4.0, 0, 1.25, -25.0, -23.5, '#8f6942', 'crate'));
  boxes.push(box(-9.0, -6.5, 0, 1.15, -33.5, -32.2, '#5a626b', 'barrier'));
  boxes.push(box(3.5, 6.5, 0, 1.15, -33.5, -32.2, '#5a626b', 'barrier'));

  // ---------------- 3. TÒA NHÀ HCH: NỀN, CÁC SÀN TẦNG & LỖ CẦU THANG BỘ ----------------
  // Footprint tòa nhà: X ∈ [-12.0, +12.0], Z ∈ [-12.0, +10.0]
  // Lỗ cầu thang bộ: X ∈ [+5.0, +11.6], Z ∈ [-11.6, -5.0]
  // Nền Trệt (tile sáng showroom)
  decor.push({ k: 'plane', p: [0, 0.018, -1.0], s: [23.8, 21.8], c: '#e4e8ee', m: 'tile', tile: 1.5 });

  // Sàn tầng L1 (3.6), L2 (7.2), L3 (10.8), Sân thượng (14.4)
  for (let fl = 1; fl <= 4; fl++) {
    const topY = fl * FLOOR_H;
    const minY = topY - 0.26;
    const col = fl === 4 ? '#a3a8b0' : '#d6dce3';
    const mat = fl === 4 ? 'stone' : 'tile';
    // 4 mảnh rời quanh lỗ thang bộ [5.0..11.6] x [-11.6..-5.0]
    boxes.push(box(-12.0, 12.0, minY, topY, -5.0, 10.0, col, mat));
    boxes.push(box(-12.0, 5.0, minY, topY, -12.0, -5.0, col, mat));
    boxes.push(box(5.0, 12.0, minY, topY, -12.0, -11.6, col, mat));
    boxes.push(box(11.6, 12.0, minY, topY, -11.6, -5.0, col, mat));
  }

  // ---------------- 4. CẦU THANG BỘ NỘI THẤT (TRỆT -> L1 -> L2 -> L3 -> SÂN THƯỢNG) ----------------
  // Mỗi tầng cao 3.6m gồm 2 vế 6 bậc (mỗi bậc cao 0.30m, rộng 0.60m -> 1.8m) + chiếu nghỉ giữa (Z = -11.55..-8.60)
  for (let f = 0; f < 4; f++) {
    const baseY = f * FLOOR_H;
    // Vế lên A: X ∈ [5.2, 7.6], Z đi từ -5.0 -> -8.6
    for (let i = 1; i <= 6; i++) {
      const top = Math.round((baseY + i * 0.30) * 1000) / 1000;
      const zMax = Math.round((-5.0 - (i - 1) * 0.60) * 1000) / 1000;
      const zMin = Math.round((-5.0 - i * 0.60) * 1000) / 1000;
      const stepH = f === 0 && i === 1 ? 0.30 : 0.32;
      boxes.push(box(5.2, 7.6, top - stepH, top, zMin, zMax, '#b8bec7', 'stone'));
    }
    // Chiếu nghỉ giữa (y = baseY + 1.80)
    const midTop = Math.round((baseY + 1.80) * 1000) / 1000;
    boxes.push(box(5.05, 11.55, midTop - 0.24, midTop, -11.55, -8.60, '#aeb5bf', 'stone'));
    // Vế lên B: X ∈ [8.8, 11.2], Z đi từ -8.6 -> -5.0
    for (let i = 1; i <= 6; i++) {
      const top = Math.round((baseY + 1.80 + i * 0.30) * 1000) / 1000;
      const zMin = Math.round((-8.6 + (i - 1) * 0.60) * 1000) / 1000;
      const zMax = Math.round((-8.6 + i * 0.60) * 1000) / 1000;
      boxes.push(box(8.8, 11.2, top - 0.32, top, zMin, zMax, '#b8bec7', 'stone'));
    }
    // Lõi tường ngăn giữa hai vế thang (X ∈ [8.05, 8.35], Z ∈ [-8.6, -5.0])
    boxes.push(box(8.05, 8.35, baseY, baseY + FLOOR_H - 0.26, -8.6, -5.0, '#d0d5dd', 'plaster'));
    // Tường chắn hông giếng thang X = 5.0 (Z ∈ [-11.6, -5.0]): toàn bộ cao ở Trệt để che góc chết, cao 1.1m ở các tầng trên làm lan can giếng thang
    const sideTop = f === 0 ? baseY + FLOOR_H - 0.26 : baseY + 1.15;
    boxes.push(box(4.85, 5.10, baseY, sideTop, -11.6, -5.0, '#c6ccd4', 'plaster'));
  }

  // Phòng kỹ thuật / Tum cầu thang trên Sân thượng (X ∈ [4.85, 11.85], Z ∈ [-11.85, -4.85], cao 3m từ 14.4..17.4)
  boxes.push(box(4.75, 5.10, 14.4, 17.4, -11.85, -4.85, '#c4cad2', 'plaster'));
  boxes.push(box(11.60, 11.95, 14.4, 17.4, -11.85, -4.85, '#c4cad2', 'plaster'));
  boxes.push(box(5.10, 11.60, 14.4, 17.4, -11.95, -11.60, '#c4cad2', 'plaster'));
  // Mặt nam tum thang bộ tại Z = -5.0: chừa cửa mở sẵn rộng 2.6m (X ∈ [8.7, 11.3])
  boxes.push(box(5.10, 8.70, 14.4, 17.4, -5.10, -4.80, '#c4cad2', 'plaster'));
  boxes.push(box(8.70, 11.60, 16.8, 17.4, -5.10, -4.80, '#c4cad2', 'plaster'));
  boxes.push(box(11.30, 11.60, 14.4, 16.8, -5.10, -4.80, '#c4cad2', 'plaster'));
  // Mái tum + 2 cục nóng kỹ thuật
  boxes.push(box(4.65, 12.05, 17.4, 17.75, -12.05, -4.65, '#464d56', 'metal'));
  boxes.push(box(5.8, 7.6, 17.75, 18.65, -10.5, -8.5, '#59616c', 'metal'));
  boxes.push(box(8.8, 10.6, 17.75, 18.55, -10.4, -8.6, '#59616c', 'metal'));

  // Biển Sân thượng tại cửa thang bộ
  signs.push({
    p: [10.0, 17.12, -4.76],
    r: 0,
    size: [2.5, 0.52],
    lines: ['Sân thượng', 'Lối cầu thang bộ'],
    font: 'bold 64px Arial',
    bg: '#14472c',
    fg: '#ffffff',
  });

  // ---------------- 5. TƯỜNG BAO TÒA NHÀ HCH (MẶT TIỀN + HẬU + HÔNG) ----------------
  // A. Mặt tiền trước (Z ∈ [9.8, 10.2], X ∈ [-12.0, +12.0])
  // Trệt (0..3.34): Cửa chính mở rộng 4.4m (-2.2..+2.2) + vách kính hai bên + góc tường sáng trái cho Thang trước
  boxes.push(box(-12.0, -7.4, 0, 3.34, 9.8, 10.2, '#edf0f4', 'plaster')); // mảng sáng sau chân Thang trước
  boxes.push(box(-7.4, -2.2, 0, 0.42, 9.8, 10.2, '#2d343d', 'metal'));
  boxes.push(box(-7.4, -2.2, 0.42, 2.86, 9.9, 10.1, '#a9d5ec', 'glass'));
  boxes.push(box(-7.4, -2.2, 2.86, 3.34, 9.8, 10.2, '#edf0f4', 'plaster'));
  boxes.push(box(-2.2, 2.2, 2.95, 3.34, 9.8, 10.2, '#232930', 'metal')); // lanh tô cửa chính showroom (mở sẵn)
  boxes.push(box(2.2, 11.2, 0, 0.42, 9.8, 10.2, '#2d343d', 'metal'));
  boxes.push(box(2.2, 11.2, 0.42, 2.86, 9.9, 10.1, '#a9d5ec', 'glass'));
  boxes.push(box(2.2, 11.2, 2.86, 3.34, 9.8, 10.2, '#edf0f4', 'plaster'));
  boxes.push(box(11.2, 12.0, 0, 3.34, 9.8, 10.2, '#edf0f4', 'plaster'));

  // Mái hiên xanh (X ∈ [-6.6, +6.6], Z ∈ [10.2, 13.15], bên dưới ban công Lầu 1 để không vướng Thang trước X=-9.2)
  boxes.push(box(-6.6, 6.6, 2.95, 3.28, 10.2, 13.15, '#0f8c49', 'shed'));
  decor.push(decorBox(-6.6, 6.6, 2.86, 2.96, 12.92, 13.18, '#0b6e39', 'metal'));
  // Biển hiệu HCH gắn mặt trước mái hiên (để ban công L1 và cửa L1 thông thoáng hoàn toàn)
  boxes.push(box(-6.1, 6.1, 2.88, 3.62, 13.02, 13.22, '#0d3b26', 'metal'));
  signs.push({
    p: [0, 3.25, 13.24],
    r: 0,
    size: [11.6, 0.72],
    lines: ['HCH · MÁY TÍNH & LINH KIỆN'],
    font: 'bold 64px Arial',
    bg: '#0c5c33',
    fg: '#ffffff',
  });

  // Ban công trước toàn bộ mặt tiền cho Lầu 1 (3.6), Lầu 2 (7.2), Lầu 3 (10.8):
  // Sàn ban công X ∈ [-12.0, +12.0], Z ∈ [10.0, 12.5]; Lan can trước Z ∈ [12.38, 12.50] chừa đúng khoảng Thang trước X ∈ [-9.9, -8.5]
  const addFrontBalcony = (baseY, isDark = false) => {
    const railCol = isDark ? '#272e38' : '#737d89';
    const curbCol = isDark ? '#1e242c' : '#ced4dc';
    // Sàn ban công
    boxes.push(box(-12.0, 12.0, baseY - 0.24, baseY, 10.0, 12.5, '#c5cbd4', 'tile'));
    // Gờ chân lan can thấp (0..0.18m) + kính lan can trong (0.18..0.94m) + tay vịn thép (0.94..1.06m)
    for (const [rx0, rx1] of [[-12.0, -9.9], [-8.5, 12.0]]) {
      boxes.push(box(rx0, rx1, baseY, baseY + 0.18, 12.38, 12.50, curbCol, 'plaster'));
      boxes.push(box(rx0, rx1, baseY + 0.18, baseY + 0.94, 12.41, 12.47, '#99cfe8', 'glass'));
      boxes.push(box(rx0, rx1, baseY + 0.94, baseY + 1.06, 12.37, 12.51, railCol, 'metal'));
    }
    // Trụ đứng lan can trang trí dọc mặt tiền
    for (const px of [-11.9, -10.0, -8.4, -5.0, -1.6, 1.8, 5.2, 8.6, 11.9]) {
      decor.push(decorBox(px - 0.04, px + 0.04, baseY + 0.18, baseY + 0.94, 12.39, 12.49, railCol, 'metal'));
    }
    // Lan can hai đầu hông Tây & Đông
    for (const [sx0, sx1] of [[-12.0, -11.88], [11.88, 12.0]]) {
      boxes.push(box(sx0, sx1, baseY, baseY + 0.18, 10.0, 12.38, curbCol, 'plaster'));
      boxes.push(box(sx0 + 0.02, sx1 - 0.02, baseY + 0.18, baseY + 0.94, 10.0, 12.38, '#99cfe8', 'glass'));
      boxes.push(box(sx0, sx1, baseY + 0.94, baseY + 1.06, 10.0, 12.38, railCol, 'metal'));
    }
  };

  // Lầu 1 (3.6..6.94) & Lầu 2 (7.2..10.54) mặt tiền + ban công trước có cửa vào phòng (trái gần thang, giữa phòng, phải hành lang)
  for (const [flNum, baseY, floorSign] of [
    [1, 3.6, 'L1 · Phòng họp'],
    [2, 7.2, 'L2 · Kho thiết bị'],
  ]) {
    addFrontBalcony(baseY, false);
    // Cửa trái X ∈ [-11.0, -9.2], Cửa giữa X ∈ [-1.5, +1.5], Cửa phải X ∈ [+5.0, +6.6]
    boxes.push(box(-12.0, -11.0, baseY, baseY + 3.34, 9.8, 10.2, '#ebeff3', 'plaster'));
    boxes.push(box(-11.0, -9.2, baseY + 2.55, baseY + 3.34, 9.8, 10.2, '#ebeff3', 'plaster'));
    boxes.push(box(-9.2, -1.5, baseY, baseY + 0.92, 9.8, 10.2, '#e2e6ec', 'plaster'));
    boxes.push(box(-9.2, -1.5, baseY + 0.92, baseY + 2.65, 9.9, 10.1, flNum === 1 ? '#9dc2d9' : '#b7c7d4', 'frosted'));
    boxes.push(box(-9.2, -1.5, baseY + 2.65, baseY + 3.34, 9.8, 10.2, '#e2e6ec', 'plaster'));
    boxes.push(box(-1.5, 1.5, baseY + 2.55, baseY + 3.34, 9.8, 10.2, '#232930', 'metal')); // cửa đôi ban công giữa
    boxes.push(box(1.5, 5.0, baseY, baseY + 0.92, 9.8, 10.2, '#e2e6ec', 'plaster'));
    boxes.push(box(1.5, 5.0, baseY + 0.92, baseY + 2.65, 9.9, 10.1, flNum === 1 ? '#9dc2d9' : '#b7c7d4', 'frosted'));
    boxes.push(box(1.5, 5.0, baseY + 2.65, baseY + 3.34, 9.8, 10.2, '#e2e6ec', 'plaster'));
    boxes.push(box(5.0, 6.6, baseY + 2.55, baseY + 3.34, 9.8, 10.2, '#232930', 'metal')); // cửa ban công hành lang
    boxes.push(box(6.6, 12.0, baseY, baseY + 0.92, 9.8, 10.2, '#e2e6ec', 'plaster'));
    boxes.push(box(6.6, 12.0, baseY + 0.92, baseY + 2.65, 9.9, 10.1, flNum === 1 ? '#9dc2d9' : '#b7c7d4', 'frosted'));
    boxes.push(box(6.6, 12.0, baseY + 2.65, baseY + 3.34, 9.8, 10.2, '#e2e6ec', 'plaster'));
    signs.push({
      p: [-10.1, baseY + 2.88, 10.24],
      r: 0,
      size: [1.65, 0.42],
      lines: [floorSign],
      font: 'bold 54px Arial',
      bg: '#1b2838',
      fg: '#ffffff',
    });
  }

  // Lầu 3 (10.8..14.14): Văn phòng kính mặt tiền khổ lớn khung tối + ban công trước có cửa trái & cửa giữa
  {
    const baseY = 10.8;
    addFrontBalcony(baseY, true);
    boxes.push(box(-12.0, -11.0, baseY, baseY + 3.34, 9.8, 10.2, '#22272f', 'metal'));
    boxes.push(box(-11.0, -9.2, baseY + 2.55, baseY + 3.34, 9.8, 10.2, '#22272f', 'metal'));
    boxes.push(box(-9.2, -1.5, baseY, baseY + 0.32, 9.8, 10.2, '#1f242c', 'metal'));
    boxes.push(box(-9.2, -1.5, baseY + 3.05, baseY + 3.34, 9.8, 10.2, '#1f242c', 'metal'));
    boxes.push(box(-1.5, 1.5, baseY + 2.65, baseY + 3.34, 9.8, 10.2, '#1f242c', 'metal')); // cửa kính trượt ra ban công
    boxes.push(box(1.5, 11.6, baseY, baseY + 0.32, 9.8, 10.2, '#1f242c', 'metal'));
    boxes.push(box(1.5, 11.6, baseY + 3.05, baseY + 3.34, 9.8, 10.2, '#1f242c', 'metal'));
    for (const mx of [-5.2, 5.0, 8.4]) {
      boxes.push(box(mx - 0.14, mx + 0.14, baseY + 0.32, baseY + 3.05, 9.8, 10.2, '#1f242c', 'metal'));
    }
    for (const [gx0, gx1] of [[-9.2, -5.34], [-5.06, -1.5], [1.5, 4.86], [5.14, 8.26], [8.54, 11.6]]) {
      boxes.push(box(gx0, gx1, baseY + 0.32, baseY + 3.05, 9.93, 10.07, '#99cfe8', 'glass'));
    }
    boxes.push(box(11.6, 12.0, baseY, baseY + 3.34, 9.8, 10.2, '#22272f', 'metal'));
    signs.push({
      p: [-10.1, baseY + 2.88, 10.24],
      r: 0,
      size: [1.75, 0.42],
      lines: ['L3 · Văn phòng kính'],
      font: 'bold 50px Arial',
      bg: '#16202a',
      fg: '#ffffff',
    });
  }

  // B. Mặt hậu (Z ∈ [-12.2, -11.8], X ∈ [-12.0, +12.0])
  // Trệt hậu: cửa đi ra sân sau ở X ∈ [-10.6, -8.8] và X ∈ [+2.8, +4.4], tường giữa [-8.8..+2.8] chặn LOS spawn A<->B
  boxes.push(box(-12.0, -10.6, 0, 3.34, -12.2, -11.8, '#bfc6cf', 'wall'));
  boxes.push(box(-10.6, -8.8, 2.75, 3.34, -12.2, -11.8, '#bfc6cf', 'wall'));
  boxes.push(box(-8.8, 2.8, 0, 3.34, -12.2, -11.8, '#b5bcc5', 'wall'));
  boxes.push(box(2.8, 4.4, 2.75, 3.34, -12.2, -11.8, '#bfc6cf', 'wall'));
  boxes.push(box(4.4, 12.0, 0, 3.34, -12.2, -11.8, '#bfc6cf', 'wall'));

  // Lầu 1, Lầu 2, Lầu 3 mặt hậu: Cửa sổ các tầng xếp thẳng hàng tại X ∈ [-5.1, -3.3] khớp trực tiếp với Thang sau (X = -4.2)
  // Bậu cửa cao 0.42m (<= STEP_GROUND 0.45m), lanh tô từ 1.95m (khẩu độ 1.53m: đứng 1.8m vướng, cúi 1.25m chui lọt dễ dàng!)
  for (const [flNum, baseY, floorSign, tag] of [
    [1, 3.6, 'L1 · Phòng họp', '1'],
    [2, 7.2, 'L2 · Kho thiết bị', '2'],
    [3, 10.8, 'L3 · Văn phòng kính', '3'],
  ]) {
    const wallCol = flNum === 3 ? '#2c333d' : '#a6aeb8';
    boxes.push(box(-12.0, -5.1, baseY, baseY + 3.34, -12.2, -11.8, wallCol, 'wall'));
    boxes.push(box(-5.1, -3.3, baseY, baseY + 0.42, -12.2, -11.8, '#6e7680', 'wall')); // bậu cửa sổ
    boxes.push(box(-5.1, -3.3, baseY + 1.95, baseY + 3.34, -12.2, -11.8, wallCol, 'wall')); // lanh tô trên (buộc cúi khi qua)
    boxes.push(box(-3.3, 12.0, baseY, baseY + 3.34, -12.2, -11.8, wallCol, 'wall'));
    // Khung viền cửa sổ & bậu trang trí (decor, không cản thân thang)
    decor.push(decorBox(-5.16, -3.24, baseY + 0.34, baseY + 0.44, -12.30, -11.74, '#242a32', 'metal'));
    decor.push(decorBox(-5.16, -3.24, baseY + 1.93, baseY + 2.02, -12.26, -11.76, '#242a32', 'metal'));
    decor.push(decorBox(-5.16, -5.06, baseY + 0.42, baseY + 1.95, -12.24, -11.76, '#242a32', 'metal'));
    decor.push(decorBox(-3.34, -3.24, baseY + 0.42, baseY + 1.95, -12.24, -11.76, '#242a32', 'metal'));
    signs.push({
      p: [-5.8, baseY + 2.68, -12.24],
      r: Math.PI,
      size: [1.75, 0.42],
      lines: [floorSign],
      font: 'bold 50px Arial',
      bg: '#1c242e',
      fg: '#ffffff',
    });
    signs.push({
      p: [-5.55, baseY + 1.18, -12.24],
      r: Math.PI,
      size: [0.56, 0.38],
      lines: [tag],
      font: 'bold 115px Arial',
      bg: '#181e26',
      fg: '#ffcf54',
    });
  }

  // C. Tường hông Tây (X ∈ [-12.2, -11.8]) & Đông (X ∈ [+11.8, +12.2])
  // Tường hông Tây có cửa sổ kính ở Trệt showroom và kính mờ / decal ở các vách kín tầng trên
  boxes.push(box(-12.2, -11.8, 0, 0.45, -12.0, 10.0, '#dfe4ea', 'plaster'));
  boxes.push(box(-12.2, -11.8, 0.45, 2.85, -12.0, -4.0, '#dfe4ea', 'plaster'));
  boxes.push(box(-12.1, -11.9, 0.45, 2.85, -4.0, 6.0, '#a6cfe6', 'glass'));
  boxes.push(box(-12.2, -11.8, 0.45, 2.85, 6.0, 10.0, '#dfe4ea', 'plaster'));
  boxes.push(box(-12.2, -11.8, 2.85, 3.34, -12.0, 10.0, '#dfe4ea', 'plaster'));

  for (const [flNum, baseY] of [[1, 3.6], [2, 7.2], [3, 10.8]]) {
    boxes.push(box(-12.2, -11.8, baseY, baseY + 0.95, -12.0, 10.0, flNum === 3 ? '#262c35' : '#cfd6de', 'wall'));
    boxes.push(box(-12.2, -11.8, baseY + 0.95, baseY + 2.65, -12.0, -5.0, flNum === 3 ? '#262c35' : '#cfd6de', 'wall'));
    // Dải kính mờ nhận diện vách kín giới hạn di chuyển
    boxes.push(box(-12.1, -11.9, baseY + 0.95, baseY + 2.65, -5.0, 5.0, '#a8c2d6', 'frosted'));
    boxes.push(box(-12.2, -11.8, baseY + 0.95, baseY + 2.65, 5.0, 10.0, flNum === 3 ? '#262c35' : '#cfd6de', 'wall'));
    boxes.push(box(-12.2, -11.8, baseY + 2.65, baseY + 3.34, -12.0, 10.0, flNum === 3 ? '#262c35' : '#cfd6de', 'wall'));
  }

  // Tường hông Đông (kín, có kính mờ cao ở Lầu 3)
  boxes.push(box(11.8, 12.2, 0, 10.54, -12.0, 10.0, '#cfd6de', 'wall'));
  boxes.push(box(11.8, 12.2, 10.8, 11.75, -12.0, 10.0, '#262c35', 'wall'));
  boxes.push(box(11.9, 12.1, 11.75, 13.45, -4.0, 6.0, '#9fc0d6', 'frosted'));
  boxes.push(box(11.8, 12.2, 11.75, 13.45, -12.0, -4.0, '#262c35', 'wall'));
  boxes.push(box(11.8, 12.2, 11.75, 13.45, 6.0, 10.0, '#262c35', 'wall'));
  boxes.push(box(11.8, 12.2, 13.45, 14.14, -12.0, 10.0, '#262c35', 'wall'));

  // ---------------- 6. NỘI THẤT & BIỂN HIỆU 5 CAO ĐỘ (BÀN GHẾ THẬT GẦM RỖNG ĐỂ TRỐN GẦM BÀN) ----------------
  // TRỆT · SHOWROOM (y = 0)
  // Quầy tiếp khách lam gỗ + đèn LED HCH + màn hình + ghế xoay bên trái
  boxes.push({ ...box(-6.8, -3.2, 0, 1.05, 4.2, 5.1, '#f3f6fa', 'plaster'), hidden: true });
  decor.push({ k: 'hch_furniture', variant: 'reception_desk', p: [-5.0, 0.018, 4.65], r: [0, 0, 0] });
  signs.push({
    p: [-11.74, 2.25, 1.5],
    r: Math.PI / 2,
    size: [4.2, 0.85],
    lines: ['HCH · Máy tính & Linh kiện', 'TRỆT · SHOWROOM'],
    font: 'bold 52px Arial',
    bg: '#0c5c33',
    fg: '#ffffff',
  });
  // Hai cụm bàn trưng bày laptop chân thép mảnh có gầm rỗng thật (0..0.72m rỗng hoàn toàn, va chạm chỉ ở mặt bàn 0.72..0.80m)
  for (const [tx, tz] of [[1.2, 3.6], [-2.8, -1.2]]) {
    boxes.push({ ...box(tx - 1.4, tx + 1.4, 0.72, 0.80, tz - 0.75, tz + 0.75, '#f0f3f7', 'wood'), hidden: true });
    decor.push({ k: 'hch_furniture', variant: 'laptop_table', p: [tx, 0.018, tz], r: [0, 0, 0] });
  }
  // Tủ trưng bày linh kiện (PC case / hộp VGA) sát vách Đông & Tây
  boxes.push(box(9.8, 11.6, 0, 2.15, 0.5, 6.5, '#3b434d', 'metal'));
  decor.push(decorBox(9.9, 10.6, 0.4, 1.0, 1.0, 2.0, '#c43e33', 'crate'));
  decor.push(decorBox(9.9, 10.6, 1.15, 1.75, 3.2, 4.2, '#2d72b8', 'crate'));
  // Quầy dịch vụ & bảo hành phía sau (hỗ trợ chặn tầm nhìn thẳng giữa cửa trước và sân sau)
  boxes.push({ ...box(-4.2, 2.2, 0, 1.12, -7.2, -6.1, '#dfe5ec', 'wood'), hidden: true });
  decor.push({ k: 'hch_furniture', variant: 'service_desk', p: [-1.0, 0.018, -6.65], r: [0, 0, 0] });
  boxes.push(box(-4.2, 3.8, 0, 3.2, -8.8, -8.4, '#e6ebf0', 'plaster'));
  signs.push({
    p: [-0.2, 2.45, -8.35],
    r: 0,
    size: [4.2, 0.72],
    lines: ['QUẦY DỊCH VỤ & BẢO HÀNH'],
    font: 'bold 58px Arial',
    bg: '#1c2836',
    fg: '#ffffff',
  });

  // LẦU 1 · PHÒNG HỌP (y = 3.6)
  // Bàn họp gỗ sồi dài 6m có gầm bàn rỗng (va chạm mặt bàn 4.32..4.42m) + 6 ghế xoay chân sao + laptop + loa hội nghị
  boxes.push({ ...box(-5.2, 0.8, 4.32, 4.42, -1.5, 0.7, '#d8b484', 'wood'), hidden: true });
  decor.push({ k: 'hch_furniture', variant: 'meeting_table', p: [-2.2, 3.6, -0.4], r: [0, 0, 0] });
  // Màn hình trình chiếu 85" gắn vách Tây (-11.72) + biển L1 phía trên
  decor.push({ k: 'hch_furniture', variant: 'wall_screen', p: [-11.72, 5.4, -0.4], r: [0, Math.PI / 2, 0] });
  signs.push({
    p: [-11.70, 6.42, -0.4],
    r: Math.PI / 2,
    size: [3.2, 0.56],
    lines: ['L1 · PHÒNG HỌP HCH'],
    font: 'bold 58px Arial',
    bg: '#0f2d47',
    fg: '#a9dcff',
  });
  // Vách kính mờ hành lang chung tại X = +3.0 (mở hai cửa rộng ở Z = -3.8..-1.0 và +2.8..+6.2)
  boxes.push(box(2.85, 3.15, 3.6, 6.6, -11.8, -4.5, '#b6cedf', 'frosted'));
  boxes.push(box(2.85, 3.15, 3.6, 6.6, -1.2, 2.8, '#b6cedf', 'frosted'));
  boxes.push(box(2.85, 3.15, 3.6, 6.6, 6.2, 9.8, '#b6cedf', 'frosted'));

  // LẦU 2 · KHO THIẾT BỊ (y = 7.2)
  // Hai dãy kệ sắt chứa thùng carton nâu, chừa khoảng trống hai đầu kệ và trước các cửa
  const addRack = (rx0, rx1, rz0, rz1) => {
    boxes.push(box(rx0, rx1, 7.2, 9.55, rz0, rz1, '#46505c', 'metal'));
    for (let cx = rx0 + 0.35; cx <= rx1 - 0.35; cx += 1.2) {
      decor.push(decorBox(cx - 0.42, cx + 0.42, 7.35, 8.05, rz0 + 0.08, rz1 - 0.08, '#ad8050', 'cardboard'));
      decor.push(decorBox(cx - 0.4, cx + 0.4, 8.35, 9.05, rz0 + 0.08, rz1 - 0.08, '#9b7044', 'cardboard'));
    }
  };
  addRack(-3.8, 1.6, 2.0, 3.1);
  addRack(-3.8, 1.6, -3.5, -2.4);
  // Bàn kiểm hàng chân thép mở gầm + máy test + thùng carton mẫu
  boxes.push({ ...box(-9.2, -6.2, 7.92, 8.05, 0.5, 2.1, '#78614a', 'wood'), hidden: true });
  decor.push({ k: 'hch_furniture', variant: 'inspect_table', p: [-7.7, 7.2, 1.3], r: [0, 0, 0] });
  boxes.push(box(-7.2, -6.5, 8.05, 8.55, 1.4, 1.95, '#b58452', 'cardboard'));
  // Xe đẩy hàng (cart)
  boxes.push(box(2.6, 3.9, 7.2, 8.0, -0.4, 0.6, '#394654', 'metal'));
  decor.push(decorBox(3.7, 3.9, 8.0, 8.5, -0.35, 0.55, '#262d36', 'metal'));
  signs.push({
    p: [-7.7, 9.5, 9.74],
    r: Math.PI,
    size: [2.8, 0.62],
    lines: ['L2 · KIỂM HÀNG'],
    font: 'bold 62px Arial',
    bg: '#8a5219',
    fg: '#ffffff',
  });
  signs.push({
    p: [-1.0, 9.5, -11.74],
    r: 0,
    size: [2.8, 0.62],
    lines: ['L2 · NHẬN HÀNG'],
    font: 'bold 62px Arial',
    bg: '#8a5219',
    fg: '#ffffff',
  });

  // LẦU 3 · VĂN PHÒNG KÍNH (y = 10.8)
  // Cụm bàn máy tính chân thoáng gầm (11.52..11.60m) + 6 màn hình + 6 ghế xoay chân sao + vách kính mờ thấp
  for (const bz of [4.2, -0.2]) {
    boxes.push({ ...box(-3.6, 1.8, 11.52, 11.60, bz - 0.65, bz + 0.65, '#eceff3', 'wood'), hidden: true });
    boxes.push({ ...box(-3.6, 1.8, 11.60, 12.10, bz - 0.04, bz + 0.04, '#5a829e', 'frosted'), hidden: true });
    decor.push({ k: 'hch_furniture', variant: 'office_desk', p: [-0.9, 10.8, bz], r: [0, 0, 0] });
  }
  // Phòng làm việc nhỏ phía Tây-Bắc (X ∈ [-11.8, -7.2], Z ∈ [-7.2, -1.5], mở cửa rộng ở Z ∈ [-3.2, -1.7])
  boxes.push(box(-7.35, -7.05, 10.8, 13.8, -7.2, -3.4, '#94b5ca', 'frosted'));
  boxes.push(box(-7.35, -7.05, 10.8, 13.8, -1.7, -1.4, '#94b5ca', 'frosted'));
  boxes.push(box(-11.8, -7.05, 10.8, 13.8, -7.35, -7.05, '#94b5ca', 'frosted'));
  boxes.push(box(-11.8, -7.05, 10.8, 13.8, -1.7, -1.4, '#94b5ca', 'frosted'));
  boxes.push({ ...box(-10.6, -8.6, 11.52, 11.60, -5.2, -4.0, '#72553a', 'wood'), hidden: true });
  decor.push({ k: 'hch_furniture', variant: 'exec_desk', p: [-9.6, 10.8, -4.6], r: [0, 0, 0] });
  signs.push({
    p: [-7.0, 13.25, -2.55],
    r: Math.PI / 2,
    size: [1.5, 0.38],
    lines: ['L3 · Văn phòng kính'],
    font: 'bold 42px Arial',
    bg: '#1b2634',
    fg: '#ffffff',
  });
  // (4 nữ nhân viên HCH chuyển sang hệ thống AI tương tác HchStaffManager trong ambientLife.js: đi dạo thật, chào "Ahihi xin chào!", sợ chạy trốn gầm bàn khi nổ súng)

  // ---------------- 7. SÂN THƯỢNG (y = 14.4): GIÀN PIN MẶT TRỜI, BỒN CÂY, LAN CAN ----------------
  // Lan can sân thượng (cao 1.15m: 14.4..15.55), chừa đúng khoảng mở cho Thang trước (X ∈ [-11.8,-8.5] @ Z=+10) & Thang sau (X ∈ [-5.1,-3.3] @ Z=-12)
  // Lan can Nam (mặt trước Z = +10)
  boxes.push(box(-12.0, -11.7, 14.4, 15.55, 9.78, 10.05, '#3b424c', 'metal'));
  boxes.push(box(-8.5, 12.0, 14.4, 15.55, 9.78, 10.05, '#3b424c', 'metal'));
  // Sàn chiếu nghỉ sân thượng mặt trước nối liền thang trước (X ∈ [-11.8, -8.4], Z ∈ [10.0, 12.5])
  boxes.push(box(-11.8, -8.4, 14.16, 14.4, 10.0, 12.5, '#a3a8b0', 'tile'));
  boxes.push(box(-11.8, -11.7, 14.4, 15.55, 10.0, 12.5, '#3b424c', 'metal'));
  boxes.push(box(-11.8, -9.9, 14.4, 15.55, 12.38, 12.50, '#3b424c', 'metal'));
  boxes.push(box(-8.5, -8.4, 14.4, 15.55, 10.0, 12.5, '#3b424c', 'metal'));
  // Lan can Bắc (mặt sau Z = -12) — chừa thẳng hàng cửa lên từ Thang sau (X ∈ [-5.1, -3.3])
  boxes.push(box(-12.0, -5.1, 14.4, 15.55, -12.05, -11.78, '#3b424c', 'metal'));
  boxes.push(box(-3.3, 4.8, 14.4, 15.55, -12.05, -11.78, '#3b424c', 'metal'));
  // Lan can Tây & Đông
  boxes.push(box(-12.0, -11.72, 14.4, 15.55, -11.8, 9.8, '#3b424c', 'metal'));
  boxes.push(box(11.72, 12.0, 14.4, 15.55, -4.85, 9.8, '#3b424c', 'metal'));

  // Giàn pin mặt trời trên khung thép cao (người chơi đi bộ bên dưới và xung quanh thoải mái, thấy rõ từ bên kia đường & đổ bóng lên sân thượng)
  // Cột thép nâng giàn pin lên cao 14.4..17.1m (đủ khoảng thông thủy đi xuyên qua!)
  for (const sx of [-7.5, -2.0, 3.5]) {
    for (const sz of [-2.2, 4.2]) {
      boxes.push(box(sx - 0.14, sx + 0.14, 14.4, 17.15, sz - 0.14, sz + 0.14, '#545c67', 'metal'));
    }
  }
  // Xà đỡ & dãy tấm pin mặt trời nghiêng nhẹ về phía trước (+Z) để thấy rõ mặt xanh lam từ đường phố & đổ bóng lên sân
  decor.push(decorBox(-7.8, 3.8, 17.05, 17.22, 1.0, 1.24, '#545c67', 'metal'));
  for (const pz of [3.5, -0.5]) {
    for (let px = -7.6; px <= 3.6; px += 2.8) {
      // Hộp mỏng trên cao tạo bóng râm thực xuống sàn sân thượng
      boxes.push(box(px, px + 2.55, 17.22, 17.34, pz - 1.45, pz + 1.45, '#193561', 'solar'));
    }
  }
  // Bồn cây xanh trên sân thượng (2 bồn tạo cover chiến thuật)
  for (const [bx, bz] of [[2.2, 7.6], [-8.8, 1.2]]) {
    boxes.push(box(bx - 1.3, bx + 1.3, 14.4, 15.05, bz - 0.75, bz + 0.75, '#7c828a', 'stone'));
    decor.push(decorBox(bx - 1.15, bx + 1.15, 15.05, 15.65, bz - 0.6, bz + 0.6, '#397b3f', 'grass'));
  }

  // ---------------- 8. HAI THANG LEO (TRƯỚC VÀO BAN CÔNG L1-L3, SAU THẲNG HÀNG CỬA SỔ CÚI CHUI VÀO) ----------------
  // Thang trước: climbX = -9.2, climbZ = +12.96 (áp sát mép ngoài ban công Z=12.50), leo lên có thể nhảy xuống ban công trước ở L1, L2, L3 hoặc lên thẳng Sân thượng
  const frontStops = [
    { floorId: 'L1', floorLabel: 'Lầu 1', areaLabel: 'Phòng họp', stopY: 3.6, balconyExit: true },
    { floorId: 'L2', floorLabel: 'Lầu 2', areaLabel: 'Kho thiết bị', stopY: 7.2, balconyExit: true },
    { floorId: 'L3', floorLabel: 'Lầu 3', areaLabel: 'Văn phòng kính', stopY: 10.8, balconyExit: true },
    { floorId: 'RF', floorLabel: 'Sân thượng', areaLabel: 'Giàn pin mặt trời', stopY: 14.4, balconyExit: false },
  ].map((st) => ({
    floorId: st.floorId,
    floorLabel: st.floorLabel,
    areaLabel: st.areaLabel,
    stopY: st.stopY,
    balconyExit: st.balconyExit,
    allowAnySide: st.balconyExit,
    exitPos: [st.stopY >= 14.0 ? -10.8 : -9.8, st.stopY, 11.4],
    exitYaw: 0,
    landingBox: { minX: -11.4, maxX: -8.2, minY: st.stopY - 0.1, maxY: st.stopY + 2.0, minZ: 10.0, maxZ: 12.5 },
    attachBox: { minX: -11.2, maxX: -7.8, minY: st.stopY - 0.35, maxY: st.stopY + 1.25, minZ: 10.6, maxZ: 13.4 },
  }));

  // Thang sau: dịch chuyển thẳng hàng tại X = -4.2, Z = -12.65 áp sát cửa sổ sau (X ∈ [-5.1, -3.3]), leo lên cúi (Ctrl/C/E/Space) vào cửa sổ!
  signs.push({
    p: [-5.55, 14.98, -12.24],
    r: Math.PI,
    size: [0.64, 0.40],
    lines: ['ST'],
    font: 'bold 115px Arial',
    bg: '#181e26',
    fg: '#ffcf54',
  });
  const backStops = [
    { floorId: 'L1', floorLabel: 'Lầu 1', areaLabel: 'Phòng họp', stopY: 3.6, crouchOnExit: true },
    { floorId: 'L2', floorLabel: 'Lầu 2', areaLabel: 'Kho thiết bị', stopY: 7.2, crouchOnExit: true },
    { floorId: 'L3', floorLabel: 'Lầu 3', areaLabel: 'Văn phòng kính', stopY: 10.8, crouchOnExit: true },
    { floorId: 'RF', floorLabel: 'Sân thượng', areaLabel: 'Giàn pin mặt trời', stopY: 14.4, crouchOnExit: false },
  ].map((st) => ({
    floorId: st.floorId,
    floorLabel: st.floorLabel,
    areaLabel: st.areaLabel,
    stopY: st.stopY,
    crouchOnExit: st.crouchOnExit,
    exitPos: [-4.2, st.stopY, st.crouchOnExit ? -11.1 : -11.0],
    exitYaw: Math.PI,
    landingBox: { minX: -5.2, maxX: -3.2, minY: st.stopY - 0.1, maxY: st.stopY + 1.9, minZ: -12.2, maxZ: -10.4 },
    attachBox: { minX: -5.4, maxX: -3.0, minY: st.stopY - 0.35, maxY: st.stopY + 1.45, minZ: -13.3, maxZ: -10.4 },
  }));

  const ladders = [
    {
      id: 'front',
      name: 'Thang trước',
      climbX: -9.2,
      climbZ: 12.96,
      faceYaw: 0,
      minY: 0.08, // mặt vỉa hè trước
      maxY: 14.4,
      climbSpeed: 3.4,
      allowDrop: true,
      footPos: [-9.2, 0.08, 13.45],
      footBox: { minX: -10.8, maxX: -7.6, minY: -0.2, maxY: 2.0, minZ: 10.6, maxZ: 14.9 },
      visual: {
        x: -9.2,
        z: 12.58,
        width: 0.72,
        normal: [0, 1],
        minY: 0.08,
        maxY: 14.4,
        topRailExtra: 1.25,
        color: '#8f98a3',
      },
      stops: frontStops,
    },
    {
      id: 'back',
      name: 'Thang sau',
      climbX: -4.2,
      climbZ: -12.65,
      faceYaw: Math.PI,
      minY: 0.0,
      maxY: 14.4,
      climbSpeed: 3.4,
      footPos: [-4.2, 0.0, -13.0],
      footBox: { minX: -5.6, maxX: -2.8, minY: -0.2, maxY: 2.0, minZ: -14.8, maxZ: -12.25 },
      visual: {
        x: -4.2,
        z: -12.28,
        width: 0.72,
        normal: [0, -1],
        minY: 0.0,
        maxY: 14.4,
        topRailExtra: 1.25,
        color: '#252a32',
      },
      stops: backStops,
    },
  ];

  // ---------------- 9. CAO ĐỘ TẦNG & KHU VỰC CHO HUD + MINIMAP ----------------
  const floors = [
    { id: 'G', label: 'Trệt', area: 'Showroom', minY: -0.5, maxY: 3.1, baseY: 0.0 },
    { id: 'L1', label: 'Lầu 1', area: 'Phòng họp', minY: 3.1, maxY: 6.7, baseY: 3.6 },
    { id: 'L2', label: 'Lầu 2', area: 'Kho thiết bị', minY: 6.7, maxY: 10.3, baseY: 7.2 },
    { id: 'L3', label: 'Lầu 3', area: 'Văn phòng kính', minY: 10.3, maxY: 13.9, baseY: 10.8 },
    { id: 'RF', label: 'Sân thượng', area: 'Giàn pin mặt trời', minY: 13.9, maxY: 28.0, baseY: 14.4 },
  ];

  const zones = [
    { floorId: 'G', floorLabel: 'Trệt', areaLabel: 'Showroom', box: { minX: -12.0, maxX: 12.0, minY: -0.5, maxY: 3.1, minZ: -12.0, maxZ: 10.0 } },
    { floorId: 'G', floorLabel: 'Trệt', areaLabel: 'Đường phố & Vỉa hè', box: { minX: -39.5, maxX: 39.5, minY: -0.5, maxY: 3.1, minZ: 10.0, maxZ: 39.5 } },
    { floorId: 'G', floorLabel: 'Trệt', areaLabel: 'Lối hông', box: { minX: -20.5, maxX: -12.0, minY: -0.5, maxY: 3.1, minZ: -12.0, maxZ: 10.0 } },
    { floorId: 'G', floorLabel: 'Trệt', areaLabel: 'Sân sau · Giao nhận', box: { minX: -39.5, maxX: 39.5, minY: -0.5, maxY: 3.1, minZ: -39.5, maxZ: -12.0 } },
  ];

  return {
    id: 'pho_cong_nghe',
    name: '1. Phố công nghệ HCH',
    size: 80,
    sky: '#88b4dc',
    floorColor: '#5c6066',
    desc: 'Phố công nghệ HCH: showroom HCH 5 cao độ (Trệt, Lầu 1 Phòng họp, Lầu 2 Kho thiết bị, Lầu 3 Văn phòng kính, Sân thượng pin mặt trời), cầu thang bộ liên tầng, 2 thang leo trước/sau có sàn nghỉ và đường phố Việt Nam.',
    tag: 'Đa tầng · 5 cao độ',
    theme: {
      kind: 'city',
      ground: { kind: 'tile', c: '#6e7278' },
      ambient: 0.72,
      fog: '#adc4db',
      fogNear: 95,
      fogFar: 320,
      sunColor: '#fff2db',
      sunDir: [0.46, 0.76, 0.45],
      sunI: 3.4,
    },
    spawns: {
      A: {
        yaw: 0,
        points: [[-5.0, 33.2], [-2.5, 32.8], [0.0, 33.2], [2.5, 32.8], [5.0, 33.2]],
      },
      B: {
        yaw: Math.PI,
        points: [[-5.0, -30.5], [-2.5, -29.8], [0.0, -30.5], [2.5, -29.8], [5.0, -30.5]],
      },
    },
    bombSites: [
      { id: 'A', name: 'Trệt · Showroom HCH', x: 0.0, y: 0.0, z: 0.5, radius: 4.0 },
      { id: 'B', name: 'Sân sau · Giao nhận', x: -1.5, y: 0.0, z: -20.5, radius: 4.2 },
    ],
    floors,
    zones,
    ladders,
    signs,
    boxes,
    decor,
  };
}

// 1. Tạo và ghi pho_cong_nghe.json đồng bộ cả client & server
const pho = buildPhoCongNghe();
const phoStr = JSON.stringify(pho);
fs.writeFileSync(path.join(CLIENT_MAPS, 'pho_cong_nghe.json'), phoStr, 'utf8');
fs.writeFileSync(path.join(SERVER_MAPS, 'pho_cong_nghe.json'), phoStr, 'utf8');

// 2. Đánh số thứ tự 1..N cho tất cả bản đồ theo thứ tự cố định: pho_cong_nghe đầu tiên, các map còn lại theo bảng chữ cái id
const allIds = fs.readdirSync(CLIENT_MAPS)
  .filter((f) => f.endsWith('.json') && f !== 'catalog.json')
  .map((f) => f.slice(0, -5))
  .sort((a, b) => (a === 'pho_cong_nghe' ? -1 : b === 'pho_cong_nghe' ? 1 : a.localeCompare(b)));

allIds.forEach((id, idx) => {
  const num = idx + 1;
  const cPath = path.join(CLIENT_MAPS, id + '.json');
  const sPath = path.join(SERVER_MAPS, id + '.json');
  const data = JSON.parse(fs.readFileSync(cPath, 'utf8'));
  const cleanName = String(data.name || id).replace(/^\d+\.\s*/, '');
  data.name = `${num}. ${cleanName}`;
  const out = JSON.stringify(data);
  fs.writeFileSync(cPath, out, 'utf8');
  fs.writeFileSync(sPath, out, 'utf8');
});

console.log(`Generated pho_cong_nghe (${pho.boxes.length} boxes, ${pho.decor.length} decor, ${pho.signs.length} signs) & numbered ${allIds.length} maps.`);
