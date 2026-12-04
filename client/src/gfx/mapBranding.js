// Biểu tượng chữ H và bảng chữ AHIHI gắn lên tường công trình và sơn mặt đất cho toàn bộ 31 bản đồ.
// Thuần hình học trang trí (không tạo va chạm hay thay đổi map.json) và tối ưu gộp mesh tĩnh (mergeStaticMeshes).
import * as THREE from 'three';

const NORMAL_DIRS = [
  { key: 'pz', nx: 0, nz: 1, tx: 1, tz: 0, rotY: 0 },
  { key: 'nz', nx: 0, nz: -1, tx: -1, tz: 0, rotY: Math.PI },
  { key: 'px', nx: 1, nz: 0, tx: 0, tz: -1, rotY: Math.PI / 2 },
  { key: 'nx', nx: -1, nz: 0, tx: 0, tz: 1, rotY: -Math.PI / 2 },
];

function boxAabb(b) {
  return {
    minX: b.p[0] - b.s[0] / 2,
    maxX: b.p[0] + b.s[0] / 2,
    minY: b.p[1] - b.s[1] / 2,
    maxY: b.p[1] + b.s[1] / 2,
    minZ: b.p[2] - b.s[2] / 2,
    maxZ: b.p[2] + b.s[2] / 2,
  };
}

function pointHitsBoxes(x, y, z, aabbs, skipIdx = -1, pad = 0.15) {
  for (let i = 0; i < aabbs.length; i++) {
    if (i === skipIdx) continue;
    const b = aabbs[i];
    if (
      x > b.minX - pad && x < b.maxX + pad &&
      y > b.minY - pad && y < b.maxY + pad &&
      z > b.minZ - pad && z < b.maxZ + pad
    ) return true;
  }
  return false;
}

function aabbOverlapsBoxes(minX, maxX, minY, maxY, minZ, maxZ, aabbs) {
  for (let i = 0; i < aabbs.length; i++) {
    const b = aabbs[i];
    if (maxX > b.minX && minX < b.maxX && maxY > b.minY && minY < b.maxY && maxZ > b.minZ && minZ < b.maxZ) {
      return true;
    }
  }
  return false;
}

function nearestDistSq(x, z, points) {
  if (!points.length) return 9999;
  let best = Infinity;
  for (const pt of points) {
    const dx = x - pt[0];
    const dz = z - pt[1];
    const d2 = dx * dx + dz * dz;
    if (d2 < best) best = d2;
  }
  return best;
}

// Tính toán danh sách vị trí đặt logo H và bảng AHIHI cho một bản đồ bất kỳ (chạy được trong cả Node test).
export function planMapBranding(MAP) {
  const boxes = Array.isArray(MAP?.boxes) ? MAP.boxes : [];
  const size = Number(MAP?.size) || 64;
  const half = size * 0.5;
  const aabbs = boxes.map(boxAabb);

  const keySpots = [];
  if (MAP?.spawns?.A?.points) for (const pt of MAP.spawns.A.points.slice(0, 2)) keySpots.push([pt[0], pt[1]]);
  if (MAP?.spawns?.B?.points) for (const pt of MAP.spawns.B.points.slice(0, 2)) keySpots.push([pt[0], pt[1]]);
  if (Array.isArray(MAP?.bombSites)) for (const s of MAP.bombSites) keySpots.push([s.x, s.z]);

  const candidates = [];
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    const m = b.m || 'concrete';
    if (m === 'barrel' || m === 'water' || m === 'roof' || m === 'grass') continue;
    const minY = b.p[1] - b.s[1] / 2;
    const maxY = b.p[1] + b.s[1] / 2;
    if (minY > 1.2 || b.s[1] < 2.0) continue;

    for (const dir of NORMAL_DIRS) {
      const wFace = dir.nx !== 0 ? b.s[2] : b.s[0];
      const depthAlongNormal = dir.nx !== 0 ? b.s[0] : b.s[2];
      if (wFace < 2.4) continue;

      const faceX = b.p[0] + dir.nx * (depthAlongNormal * 0.5);
      const faceZ = b.p[2] + dir.nz * (depthAlongNormal * 0.5);
      const fy = Math.max(minY + 1.15, Math.min(maxY - 0.95, Math.min(2.85, minY + b.s[1] * 0.54)));
      if (fy + 0.55 > maxY || fy - 0.55 < minY) continue;

      // Phải quay vào trong khu vực chơi và có khoảng trống phía trước (không bị hộp khác che/dính vào).
      const front1x = faceX + dir.nx * 0.55;
      const front1z = faceZ + dir.nz * 0.55;
      const front2x = faceX + dir.nx * 1.4;
      const front2z = faceZ + dir.nz * 1.4;
      if (Math.abs(front1x) >= half - 0.4 || Math.abs(front1z) >= half - 0.4) continue;
      if (pointHitsBoxes(front1x, fy, front1z, aabbs, i, 0.2)) continue;
      if (pointHitsBoxes(front2x, fy, front2z, aabbs, i, 0.15)) continue;

      // Chọn kích thước phù hợp mặt tường
      const canWideBanner = wFace >= 4.2 && b.s[1] >= 2.2;
      const canWideMural = wFace >= 3.6 && b.s[1] >= 2.3;
      const maxH = Math.min(b.s[1] * 0.64, (maxY - fy) * 1.7, (fy - minY) * 1.7);

      // Kiểm tra hai mép trái/phải của bảng để tránh xuyên vào tường vuông góc sát cạnh
      const testHalfW = Math.min(wFace * 0.34, canWideBanner ? 2.1 : 1.15);
      const edgeL = pointHitsBoxes(front1x - dir.tx * testHalfW, fy, front1z - dir.tz * testHalfW, aabbs, i, 0.08);
      const edgeR = pointHitsBoxes(front1x + dir.tx * testHalfW, fy, front1z + dir.tz * testHalfW, aabbs, i, 0.08);
      if (edgeL || edgeR) continue;

      const dKey = Math.sqrt(nearestDistSq(faceX, faceZ, keySpots));
      const dCenter = Math.hypot(faceX, faceZ);
      const visibilityScore =
        Math.min(wFace, 8) * 2.2 +
        Math.min(b.s[1], 5) * 1.1 +
        Math.max(0, 18 - dKey) * 1.4 +
        Math.max(0, 26 - dCenter) * 0.5;

      candidates.push({
        faceX,
        fy,
        faceZ,
        nx: dir.nx,
        nz: dir.nz,
        rotY: dir.rotY,
        wFace,
        hFace: b.s[1],
        maxH,
        canWideBanner,
        canWideMural,
        score: visibilityScore,
      });
    }
  }

  candidates.sort((a, b) => b.score - a.score);

  const walls = [];
  const minDistFirst = Math.max(7.5, size * 0.11);
  const pickPass = (minDist, limit) => {
    for (const c of candidates) {
      if (walls.length >= limit) break;
      let tooClose = false;
      for (const w of walls) {
        const dx = c.faceX - w.x;
        const dz = c.faceZ - w.z;
        if (dx * dx + dz * dz < minDist * minDist) { tooClose = true; break; }
      }
      if (tooClose) continue;

      // Luân phiên 3 loại: Logo khiên chữ H -> Bảng chữ AHIHI -> Mural kết hợp H + AHIHI
      const slot = walls.length % 3;
      let kind = 'emblem_h';
      if (slot === 1 && c.canWideBanner) kind = 'sign_ahihi';
      else if (slot === 2 && c.canWideMural) kind = 'mural_ahihi_h';
      else if (slot === 1) kind = 'sign_ahihi';

      let dw;
      let dh;
      if (kind === 'sign_ahihi') {
        dw = Math.min(4.8, c.wFace * 0.72);
        dh = Math.min(1.25, c.maxH, dw * 0.28);
        dw = dh / 0.25;
        if (dw > c.wFace * 0.76) { dw = c.wFace * 0.76; dh = dw * 0.25; }
      } else if (kind === 'mural_ahihi_h') {
        dw = Math.min(4.0, c.wFace * 0.7);
        dh = Math.min(1.5, c.maxH, dw * 0.375);
        dw = dh / 0.375;
        if (dw > c.wFace * 0.75) { dw = c.wFace * 0.75; dh = dw * 0.375; }
      } else {
        const s = Math.min(2.35, c.wFace * 0.62, c.maxH);
        dw = s;
        dh = s;
      }
      if (dw < 1.1 || dh < 0.65) continue;

      walls.push({
        kind,
        x: c.faceX + c.nx * 0.045,
        y: c.fy,
        z: c.faceZ + c.nz * 0.045,
        rotY: c.rotY,
        w: Number(dw.toFixed(2)),
        h: Number(dh.toFixed(2)),
      });
    }
  };

  pickPass(minDistFirst, 14);
  if (walls.length < 10) pickPass(4.5, 12);

  // Sơn logo chữ H + AHIHI lên mặt đất / mặt cầu / boong tàu ở khu xuất phát và khu đặt bom.
  const floors = [];
  const groundKind = MAP?.theme?.ground?.kind;
  const padHalf = 1.45;
  const decorPlanes = Array.isArray(MAP?.decor)
    ? MAP.decor.filter((d) => d.k === 'plane' && d.m !== 'water' && Array.isArray(d.s) && Array.isArray(d.p))
    : [];
  const supportFloorYAt = (fx, fz) => {
    let bestY = groundKind === 'water' ? -1 : 0;
    for (const d of decorPlanes) {
      const hw = d.s[0] * 0.5;
      const hd = d.s[1] * 0.5;
      if (fx - padHalf >= d.p[0] - hw && fx + padHalf <= d.p[0] + hw && fz - padHalf >= d.p[2] - hd && fz + padHalf <= d.p[2] + hd) {
        bestY = Math.max(bestY, d.p[1] || 0);
      }
    }
    for (let i = 0; i < aabbs.length; i++) {
      const b = aabbs[i];
      if (b.maxY < -0.05 || b.maxY > 8) continue;
      if (b.maxX - b.minX < 3.2 || b.maxZ - b.minZ < 3.2) continue;
      if (fx - padHalf >= b.minX && fx + padHalf <= b.maxX && fz - padHalf >= b.minZ && fz + padHalf <= b.maxZ) {
        if ((boxes[i].m || '') === 'water') return null;
        if (b.maxY > bestY) bestY = b.maxY;
      }
    }
    if (bestY < 0) return null;
    if (aabbOverlapsBoxes(fx - padHalf, fx + padHalf, bestY + 0.06, bestY + 2.1, fz - padHalf, fz + padHalf, aabbs)) {
      return null;
    }
    return bestY;
  };

  const floorSeeds = [];
  const addTeamSeeds = (pts) => {
    if (!Array.isArray(pts) || !pts.length) return;
    const avg = pts.reduce((acc, p) => [acc[0] + p[0], acc[1] + p[1]], [0, 0]);
    floorSeeds.push([avg[0] / pts.length, avg[1] / pts.length]);
    for (const pt of pts.slice(0, 3)) floorSeeds.push([pt[0], pt[1]]);
  };
  addTeamSeeds(MAP?.spawns?.A?.points);
  addTeamSeeds(MAP?.spawns?.B?.points);
  floorSeeds.push([0, 0], [3.5, 0], [-3.5, 0]);
  if (Array.isArray(MAP?.bombSites)) {
    for (const s of MAP.bombSites) {
      floorSeeds.push([s.x, s.z], [s.x + 2.8, s.z], [s.x - 2.8, s.z]);
    }
  }

  for (const [fx, fz] of floorSeeds) {
    if (floors.length >= 4) break;
    if (Math.abs(fx) >= half - 2 || Math.abs(fz) >= half - 2) continue;
    const fy = supportFloorYAt(fx, fz);
    if (fy === null) continue;
    let dup = false;
    for (const f of floors) {
      if ((f.x - fx) ** 2 + (f.z - fz) ** 2 < 36) { dup = true; break; }
    }
    if (dup) continue;
    floors.push({ x: Number(fx.toFixed(2)), y: Number((fy + 0.028).toFixed(3)), z: Number(fz.toFixed(2)), size: 2.8 });
  }

  return { walls, floors };
}

// ---------------------------------------------------------------- Vẽ texture Canvas sắc nét
function newCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function drawHShield(g, cx, cy, r) {
  g.save();
  g.translate(cx, cy);

  // Vòng hào quang xanh cyan nhẹ
  const glow = g.createRadialGradient(0, 0, r * 0.15, 0, 0, r * 1.12);
  glow.addColorStop(0, 'rgba(56, 189, 248, 0.45)');
  glow.addColorStop(0.65, 'rgba(245, 158, 11, 0.18)');
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = glow;
  g.beginPath();
  g.arc(0, 0, r * 1.12, 0, Math.PI * 2);
  g.fill();

  const shieldPath = (s) => {
    g.beginPath();
    g.moveTo(0, -0.95 * s);
    g.lineTo(0.82 * s, -0.66 * s);
    g.lineTo(0.72 * s, 0.25 * s);
    g.lineTo(0, 0.96 * s);
    g.lineTo(-0.72 * s, 0.25 * s);
    g.lineTo(-0.82 * s, -0.66 * s);
    g.closePath();
  };

  // Viền khiên vàng kim loại
  const goldGrad = g.createLinearGradient(-r, -r, r, r);
  goldGrad.addColorStop(0, '#fde68a');
  goldGrad.addColorStop(0.45, '#f59e0b');
  goldGrad.addColorStop(1, '#92400e');
  shieldPath(r);
  g.fillStyle = goldGrad;
  g.fill();

  // Nền khiên xanh đậm chiến thuật
  shieldPath(r * 0.87);
  const bgGrad = g.createLinearGradient(0, -r, 0, r);
  bgGrad.addColorStop(0, '#102138');
  bgGrad.addColorStop(0.55, '#0b1422');
  bgGrad.addColorStop(1, '#070b12');
  g.fillStyle = bgGrad;
  g.fill();

  // Đường viền cyan bên trong khiên
  shieldPath(r * 0.78);
  g.strokeStyle = 'rgba(56, 189, 248, 0.75)';
  g.lineWidth = Math.max(2, r * 0.04);
  g.stroke();

  // Chữ H khối 3D ở giữa khiên
  const hw = r * 0.44;
  const hh = r * 0.54;
  const barW = r * 0.17;
  const crossH = r * 0.16;

  g.fillStyle = 'rgba(0, 0, 0, 0.55)';
  g.fillRect(-hw + 3, -hh + 4, barW, hh * 2);
  g.fillRect(hw - barW + 3, -hh + 4, barW, hh * 2);
  g.fillRect(-hw + 3, -crossH * 0.5 + 4, hw * 2, crossH);

  const hGrad = g.createLinearGradient(0, -hh, 0, hh);
  hGrad.addColorStop(0, '#fef08a');
  hGrad.addColorStop(0.42, '#f59e0b');
  hGrad.addColorStop(0.55, '#38bdf8');
  hGrad.addColorStop(1, '#e0f2fe');
  g.fillStyle = hGrad;
  g.fillRect(-hw, -hh, barW, hh * 2);
  g.fillRect(hw - barW, -hh, barW, hh * 2);
  g.fillRect(-hw, -crossH * 0.5, hw * 2, crossH);

  g.strokeStyle = '#09101a';
  g.lineWidth = Math.max(2, r * 0.03);
  g.strokeRect(-hw, -hh, barW, hh * 2);
  g.strokeRect(hw - barW, -hh, barW, hh * 2);

  g.restore();
}

function drawRivets(g, w, h) {
  g.fillStyle = '#4b5563';
  for (const [x, y] of [[18, 18], [w - 18, 18], [18, h - 18], [w - 18, h - 18]]) {
    g.beginPath();
    g.arc(x, y, 7, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = '#111827';
    g.lineWidth = 2;
    g.stroke();
  }
}

function makeTex(canvas) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const MAT_CACHE = {};
function getBrandingMaterials() {
  if (MAT_CACHE.ready) return MAT_CACHE;

  // 1. Khung thép tối
  MAT_CACHE.frame = new THREE.MeshStandardMaterial({ color: 0x1b2028, roughness: 0.55, metalness: 0.65 });

  // 2. Logo khiên chữ H + chữ nhỏ AHIHI
  const cEmblem = newCanvas(512, 512);
  const ge = cEmblem.getContext('2d');
  const bgE = ge.createLinearGradient(0, 0, 512, 512);
  bgE.addColorStop(0, '#131b26');
  bgE.addColorStop(1, '#0b1017');
  ge.fillStyle = bgE;
  ge.fillRect(0, 0, 512, 512);
  ge.strokeStyle = '#d97706';
  ge.lineWidth = 10;
  ge.strokeRect(10, 10, 492, 492);
  drawRivets(ge, 512, 512);
  drawHShield(ge, 256, 220, 168);
  ge.fillStyle = '#0b1320';
  ge.fillRect(104, 412, 304, 62);
  ge.strokeStyle = '#f59e0b';
  ge.lineWidth = 4;
  ge.strokeRect(104, 412, 304, 62);
  ge.fillStyle = '#fef3c7';
  ge.font = '900 44px Arial, sans-serif';
  ge.textAlign = 'center';
  ge.textBaseline = 'middle';
  ge.fillText('AHIHI', 256, 444);
  const tEmblem = makeTex(cEmblem);
  MAT_CACHE.emblem = new THREE.MeshStandardMaterial({
    map: tEmblem,
    emissiveMap: tEmblem,
    emissive: new THREE.Color(0.22, 0.22, 0.22),
    roughness: 0.48,
    metalness: 0.35,
  });

  // 3. Bảng chữ AHIHI chiến thuật ngang
  const cSign = newCanvas(1024, 256);
  const gs = cSign.getContext('2d');
  gs.fillStyle = '#111722';
  gs.fillRect(0, 0, 1024, 256);
  gs.fillStyle = '#d97706';
  gs.fillRect(0, 0, 1024, 14);
  gs.fillRect(0, 242, 1024, 14);
  gs.strokeStyle = 'rgba(56, 189, 248, 0.55)';
  gs.lineWidth = 4;
  gs.strokeRect(18, 22, 988, 212);
  drawRivets(gs, 1024, 256);
  drawHShield(gs, 118, 128, 72);
  drawHShield(gs, 906, 128, 72);
  const txtGrad = gs.createLinearGradient(0, 50, 0, 170);
  txtGrad.addColorStop(0, '#fef3c7');
  txtGrad.addColorStop(0.55, '#f59e0b');
  txtGrad.addColorStop(1, '#b45309');
  gs.fillStyle = txtGrad;
  gs.font = '900 128px Arial, sans-serif';
  gs.textAlign = 'center';
  gs.textBaseline = 'middle';
  gs.fillText('AHIHI', 512, 112);
  gs.fillStyle = '#7dd3fc';
  gs.font = 'bold 30px Arial, sans-serif';
  gs.fillText('CS · TACTICAL SECTOR', 512, 198);
  const tSign = makeTex(cSign);
  MAT_CACHE.sign = new THREE.MeshStandardMaterial({
    map: tSign,
    emissiveMap: tSign,
    emissive: new THREE.Color(0.22, 0.2, 0.18),
    roughness: 0.5,
    metalness: 0.3,
  });

  // 4. Mural rộng kết hợp khiên H bên trái + chữ AHIHI lớn bên phải
  const cMural = newCanvas(1024, 384);
  const gm = cMural.getContext('2d');
  const bgM = gm.createLinearGradient(0, 0, 1024, 384);
  bgM.addColorStop(0, '#0d1522');
  bgM.addColorStop(1, '#18212f');
  gm.fillStyle = bgM;
  gm.fillRect(0, 0, 1024, 384);
  gm.strokeStyle = '#f59e0b';
  gm.lineWidth = 8;
  gm.strokeRect(10, 10, 1004, 364);
  drawRivets(gm, 1024, 384);
  drawHShield(gm, 210, 192, 140);
  gm.fillStyle = '#fef3c7';
  gm.font = '900 148px Arial, sans-serif';
  gm.textAlign = 'center';
  gm.textBaseline = 'middle';
  gm.fillText('AHIHI', 660, 152);
  gm.fillStyle = '#38bdf8';
  gm.font = 'bold 42px Arial, sans-serif';
  gm.fillText('H-TEAM · CS', 660, 275);
  const tMural = makeTex(cMural);
  MAT_CACHE.mural = new THREE.MeshStandardMaterial({
    map: tMural,
    emissiveMap: tMural,
    emissive: new THREE.Color(0.2, 0.2, 0.18),
    roughness: 0.52,
    metalness: 0.3,
  });

  // 5. Sơn mặt đất (trong suốt, bám sàn)
  const cFloor = newCanvas(512, 512);
  const gf = cFloor.getContext('2d');
  gf.clearRect(0, 0, 512, 512);
  gf.strokeStyle = 'rgba(245, 158, 11, 0.78)';
  gf.lineWidth = 14;
  gf.beginPath();
  gf.arc(256, 256, 224, 0, Math.PI * 2);
  gf.stroke();
  gf.strokeStyle = 'rgba(56, 189, 248, 0.65)';
  gf.lineWidth = 6;
  gf.beginPath();
  gf.arc(256, 256, 194, 0, Math.PI * 2);
  gf.stroke();
  gf.fillStyle = 'rgba(11, 18, 30, 0.55)';
  gf.beginPath();
  gf.arc(256, 256, 188, 0, Math.PI * 2);
  gf.fill();
  drawHShield(gf, 256, 232, 118);
  gf.fillStyle = 'rgba(254, 243, 199, 0.92)';
  gf.font = '900 56px Arial, sans-serif';
  gf.textAlign = 'center';
  gf.textBaseline = 'middle';
  gf.fillText('AHIHI', 256, 396);
  const tFloor = makeTex(cFloor);
  MAT_CACHE.floor = new THREE.MeshStandardMaterial({
    map: tFloor,
    transparent: true,
    roughness: 0.88,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });

  MAT_CACHE.ready = true;
  return MAT_CACHE;
}

export function addAhihiMapBranding(parent, MAP) {
  if (typeof document === 'undefined') return { walls: [], floors: [] };
  const plan = planMapBranding(MAP);
  const mats = getBrandingMaterials();

  for (const w of plan.walls) {
    const frontMat =
      w.kind === 'sign_ahihi' ? mats.sign :
      w.kind === 'mural_ahihi_h' ? mats.mural :
      mats.emblem;
    const plaque = new THREE.Mesh(
      new THREE.BoxGeometry(w.w, w.h, 0.048),
      [mats.frame, mats.frame, mats.frame, mats.frame, frontMat, mats.frame]
    );
    plaque.position.set(w.x, w.y, w.z);
    plaque.rotation.y = w.rotY;
    plaque.castShadow = false;
    plaque.receiveShadow = true;
    parent.add(plaque);
  }

  for (const f of plan.floors) {
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(f.size, f.size), mats.floor);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(f.x, f.y ?? 0.028, f.z);
    pad.receiveShadow = true;
    parent.add(pad);
  }

  return plan;
}
