// Radar 2D thời gian thực trong HUD: hiển thị bố cục bản đồ, điểm đặt bom A/B, đồng đội và vị trí đối thủ phát hiện được.
import { TEAM_COLORS } from '../config.js';

const DEFAULT_RANGE = 34; // bán kính hiển thị tính theo mét thế giới quanh người chơi
const SHOT_REVEAL_MS = 3500;
const SPOT_LINGER_MS = 1600;
const PROXIMITY_RADIUS = 14;
const CARDINALS = [
  ['B', 0, -1],
  ['Đ', 1, 0],
  ['N', 0, 1],
  ['T', -1, 0],
];

function boxBlockedXZ(x, z, boxes, pad = 1.1) {
  for (const b of boxes) {
    if (b.maxY <= 0.45 || b.minY >= 2.2) continue;
    // Bỏ qua sàn/nền rất rộng hoặc tường biên quá mảnh nằm sát rìa
    if (b.maxX - b.minX > 40 && b.maxZ - b.minZ > 40) continue;
    if (x >= b.minX - pad && x <= b.maxX + pad && z >= b.minZ - pad && z <= b.maxZ + pad) return true;
  }
  return false;
}

function snapToWalkable(tx, tz, boxes, half) {
  const lim = Math.max(8, half - 4);
  const cx = Math.max(-lim, Math.min(lim, tx));
  const cz = Math.max(-lim, Math.min(lim, tz));
  if (!boxBlockedXZ(cx, cz, boxes, 1.0)) return { x: Math.round(cx * 10) / 10, z: Math.round(cz * 10) / 10 };

  for (let r = 1.5; r <= 18; r += 1.5) {
    const steps = Math.max(8, Math.round((2 * Math.PI * r) / 2));
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const x = Math.max(-lim, Math.min(lim, cx + Math.cos(a) * r));
      const z = Math.max(-lim, Math.min(lim, cz + Math.sin(a) * r));
      if (!boxBlockedXZ(x, z, boxes, 1.0)) return { x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10 };
    }
  }
  return { x: Math.round(cx * 10) / 10, z: Math.round(cz * 10) / 10 };
}

function avgSpawn(pts, fallback) {
  if (!Array.isArray(pts) || pts.length === 0) return fallback;
  let sx = 0;
  let sz = 0;
  let n = 0;
  for (const p of pts) {
    const px = Array.isArray(p) ? Number(p[0]) : Number(p && p.x);
    const pz = Array.isArray(p) ? Number(p.length >= 3 ? p[2] : p[1]) : Number(p && p.z);
    if (Number.isFinite(px) && Number.isFinite(pz)) {
      sx += px;
      sz += pz;
      n++;
    }
  }
  return n > 0 ? { x: sx / n, z: sz / n } : fallback;
}

// Trả về 2 điểm đặt bom A và B hợp lệ cho mọi bản đồ (ưu tiên dữ liệu mapData.bombSites nếu có).
export function deriveBombSites(mapData) {
  if (!mapData) return [{ id: 'A', x: 14, z: 0 }, { id: 'B', x: -14, z: 0 }];
  const explicit = mapData.bombSites || mapData.sites;
  if (Array.isArray(explicit) && explicit.length >= 2) {
    return explicit.slice(0, 2).map((s, idx) => ({
      id: s.id || (idx === 0 ? 'A' : 'B'),
      x: Number(s.x ?? (s.p ? s.p[0] : 0)) || 0,
      z: Number(s.z ?? (s.p ? s.p[2] : 0)) || 0,
    }));
  }

  const size = Number(mapData.size) || 70;
  const half = size / 2;
  const rawBoxes = Array.isArray(mapData.boxes) ? mapData.boxes : [];
  const boxes = rawBoxes.map((b) => ({
    minX: b.p[0] - b.s[0] / 2, maxX: b.p[0] + b.s[0] / 2,
    minY: b.p[1] - b.s[1] / 2, maxY: b.p[1] + b.s[1] / 2,
    minZ: b.p[2] - b.s[2] / 2, maxZ: b.p[2] + b.s[2] / 2,
  }));

  const spawns = mapData.spawns || {};
  const spA = avgSpawn(spawns.A && spawns.A.points, { x: 0, z: -half * 0.6 });
  const spB = avgSpawn(spawns.B && spawns.B.points, { x: 0, z: half * 0.6 });
  const mx = (spA.x + spB.x) / 2;
  const mz = (spA.z + spB.z) / 2;
  const dx = spB.x - spA.x;
  const dz = spB.z - spA.z;
  const len = Math.hypot(dx, dz) || 1;
  // Pháp tuyến ngang trục A↔B để chia 2 site trái/phải của bản đồ
  const nx = -dz / len;
  const nz = dx / len;
  const offset = Math.min(Math.max(half * 0.42, 11), Math.max(len * 0.34, 14), Math.max(8, half - 6));

  const siteA = snapToWalkable(mx + nx * offset, mz + nz * offset, boxes, half);
  let siteB = snapToWalkable(mx - nx * offset, mz - nz * offset, boxes, half);
  if (Math.hypot(siteA.x - siteB.x, siteA.z - siteB.z) < 8) {
    siteB = snapToWalkable(mx - nx * Math.max(12, offset * 0.9), mz - nz * Math.max(12, offset * 0.9), boxes, half);
  }
  return [
    { id: 'A', x: siteA.x, z: siteA.z },
    { id: 'B', x: siteB.x, z: siteB.z },
  ];
}

// Chuyển toạ độ thế giới (wx, wz) sang toạ độ radar xoay theo hướng nhìn (phía trước = -Y trên canvas, bên phải = +X).
export function worldToRadar(wx, wz, px, pz, yaw, range, maxRadius) {
  const dx = wx - px;
  const dz = wz - pz;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const rxMeters = dx * c - dz * s;
  const ryMeters = dx * s + dz * c;
  const scale = maxRadius / Math.max(1, range);
  const rx = rxMeters * scale;
  const ry = ryMeters * scale;
  const dist = Math.hypot(rx, ry);
  const clamped = dist > maxRadius;
  const k = clamped ? maxRadius / dist : 1;
  return {
    x: rx * k,
    y: ry * k,
    dx: rxMeters,
    dy: ryMeters,
    dist: Math.hypot(dx, dz),
    normDist: Math.min(1, dist / Math.max(1, maxRadius)),
    clamped,
  };
}

// Kiểm tra đường ngắm 2D ở tầm mắt/ngực (checkY) xem có bị tường/hộp cao chắn không.
export function hasLineOfSight(ax, az, bx, bz, boxes, checkY = 1.25) {
  if (!boxes || !boxes.length) return true;
  const dx = bx - ax;
  const dz = bz - az;
  for (const b of boxes) {
    if (b.maxY < checkY || b.minY > checkY) continue;
    let t0 = 0.01;
    let t1 = 0.99;
    if (Math.abs(dx) < 1e-8) {
      if (ax < b.minX || ax > b.maxX) continue;
    } else {
      const inv = 1 / dx;
      let s0 = (b.minX - ax) * inv;
      let s1 = (b.maxX - ax) * inv;
      if (s0 > s1) { const tmp = s0; s0 = s1; s1 = tmp; }
      t0 = Math.max(t0, s0);
      t1 = Math.min(t1, s1);
      if (t0 > t1) continue;
    }
    if (Math.abs(dz) < 1e-8) {
      if (az < b.minZ || az > b.maxZ) continue;
    } else {
      const inv = 1 / dz;
      let s0 = (b.minZ - az) * inv;
      let s1 = (b.maxZ - az) * inv;
      if (s0 > s1) { const tmp = s0; s0 = s1; s1 = tmp; }
      t0 = Math.max(t0, s0);
      t1 = Math.min(t1, s1);
      if (t0 >= t1 - 1e-5) continue;
    }
    if (t0 < t1 - 1e-5) return false;
  }
  return true;
}

// Lọc danh sách đối thủ hiển thị trên radar: nhìn thấy trực tiếp (mình hoặc đồng đội), vừa nổ súng, hoặc ở rất gần.
export function collectRadarEnemies({
  enemies,
  observer,
  mates,
  boxes,
  shotTimes,
  spotMemory,
  now,
  proximityRadius = PROXIMITY_RADIUS,
  shotRevealMs = SHOT_REVEAL_MS,
  spotLingerMs = SPOT_LINGER_MS,
}) {
  const out = [];
  for (const en of enemies) {
    const shotAt = shotTimes ? (shotTimes.get(en.id) || 0) : 0;
    const shotAge = shotAt > 0 ? now - shotAt : Infinity;
    const firing = shotAge >= 0 && shotAge < shotRevealMs;

    const near = Math.hypot(en.x - observer.x, en.z - observer.z) <= proximityRadius;
    let spotted = hasLineOfSight(observer.x, observer.z, en.x, en.z, boxes);
    if (!spotted && Array.isArray(mates)) {
      for (const m of mates) {
        if (hasLineOfSight(m.x, m.z, en.x, en.z, boxes)) {
          spotted = true;
          break;
        }
      }
    }

    if (spotted && spotMemory) spotMemory.set(en.id, { x: en.x, z: en.z, yaw: en.yaw, at: now });
    const mem = spotMemory ? spotMemory.get(en.id) : null;
    const lingerAge = mem ? now - mem.at : Infinity;
    const lingering = !spotted && lingerAge >= 0 && lingerAge < spotLingerMs;

    if (!spotted && !firing && !near && !lingering) continue;

    const useMem = lingering && !firing && !near;
    const alpha = spotted || near
      ? 1
      : firing
        ? Math.max(0.35, 1 - (shotAge / shotRevealMs) * 0.65)
        : Math.max(0.2, 1 - lingerAge / spotLingerMs);

    out.push({
      id: en.id,
      x: useMem ? mem.x : en.x,
      z: useMem ? mem.z : en.z,
      yaw: useMem ? mem.yaw : en.yaw,
      firing,
      spotted: spotted || near,
      alpha,
      ringProgress: firing && shotAge < 1100 ? shotAge / 1100 : -1,
    });
  }
  return out;
}

// Chọn tầng radar theo cao độ Y với độ trễ (hysteresis) để không nhảy tầng khi đứng ở ngưỡng cửa / cầu thang.
export function pickRadarFloor(floors, currentFloorId, y, grounded = true, ladder = null) {
  if (!Array.isArray(floors) || floors.length === 0) return null;
  const py = typeof y === 'number' && Number.isFinite(y) ? y : 0;
  if (ladder && ladder.ladder) {
    const stop = (ladder.ladder.stops || []).find((s) => Math.abs(py - s.stopY) <= 0.65);
    if (stop) {
      const byId = floors.find((f) => f.id === stop.floorId);
      if (byId) return byId;
    }
    return floors.find((f) => py + 0.45 >= f.minY && py + 0.45 < f.maxY)
      || (py < floors[0].minY ? floors[0] : floors[floors.length - 1]);
  }
  const cur = currentFloorId ? floors.find((f) => f.id === currentFloorId) : null;
  if (cur) {
    const hyst = grounded ? 0.35 : 0.65;
    if (py >= cur.minY - hyst && py <= cur.maxY + hyst) return cur;
  }
  return floors.find((f) => py + 0.2 >= f.minY && py + 0.2 < f.maxY)
    || (py < floors[0].minY ? floors[0] : floors[floors.length - 1]);
}

export class Radar {
  constructor() {
    this.wrap = typeof document !== 'undefined' ? document.getElementById('radar-wrap') : null;
    this.cv = typeof document !== 'undefined' ? document.getElementById('radar') : null;
    this.mapLabel = typeof document !== 'undefined' ? document.getElementById('radar-map') : null;
    this.ctx = this.cv ? this.cv.getContext('2d') : null;
    this.size = 172;
    this.range = DEFAULT_RANGE;
    this.mapId = '';
    this.mapName = '';
    this.walls = [];
    this.defaultWalls = [];
    this.floors = [];
    this.wallsByFloor = {};
    this.currentFloorId = null;
    this.bombSites = [];
    this.shotTimes = new Map();
    this.spotMemory = new Map();
    this.bomb = { planted: false, site: '', explodeAt: 0 };
    this.palette = null;

    if (this.cv) {
      this.cv.width = this.size * 2;
      this.cv.height = this.size * 2;
    }
  }

  setPalette(pal) {
    this.palette = pal && typeof pal === 'object' ? pal : null;
  }

  setMap(mapData) {
    if (!mapData) return;
    this.mapId = mapData.id || '';
    this.mapName = mapData.name || this.mapId.toUpperCase();
    if (this.mapLabel) this.mapLabel.textContent = this.mapName;

    const half = (Number(mapData.size) || 70) / 2;
    this.range = Math.min(44, Math.max(28, half * 0.85));

    this.floors = Array.isArray(mapData.floors) ? mapData.floors : [];
    this.wallsByFloor = {};
    this.currentFloorId = null;

    if (this.floors.length) {
      for (const f of this.floors) {
        const base = typeof f.baseY === 'number' ? f.baseY : (f.minY + 0.5);
        const list = [];
        for (const b of mapData.boxes || []) {
          const sy = b.s[1];
          const maxY = b.p[1] + sy / 2;
          const minY = b.p[1] - sy / 2;
          if (maxY <= base + 0.25 || minY >= base + 3.3) continue;
          if (sy <= 0.38 && b.s[0] >= 8 && b.s[2] >= 8) continue;
          if (b.s[0] > 40 && b.s[2] > 40 && maxY <= 0.5) continue;
          list.push({
            x: b.p[0] - b.s[0] / 2,
            z: b.p[2] - b.s[2] / 2,
            w: b.s[0],
            h: b.s[2],
            tall: maxY >= base + 2.1,
          });
        }
        this.wallsByFloor[f.id] = list;
      }
      this.currentFloorId = this.floors[0].id;
      this.defaultWalls = this.wallsByFloor[this.currentFloorId] || [];
      this.walls = this.defaultWalls;
    } else {
      const walls = [];
      for (const b of mapData.boxes || []) {
        const sy = b.s[1];
        const maxY = b.p[1] + sy / 2;
        const minY = b.p[1] - sy / 2;
        if (maxY <= 0.35 || minY >= 3.4) continue;
        if (b.s[0] > 40 && b.s[2] > 40 && maxY <= 0.5) continue;
        walls.push({
          x: b.p[0] - b.s[0] / 2,
          z: b.p[2] - b.s[2] / 2,
          w: b.s[0],
          h: b.s[2],
          tall: maxY >= 2.2,
        });
      }
      this.defaultWalls = walls;
      this.walls = walls;
    }
    this.bombSites = deriveBombSites(mapData);
    this.clearRoundState();
  }

  setFloorY(y, grounded = true, ladder = null) {
    if (!this.floors.length) return null;
    const f = pickRadarFloor(this.floors, this.currentFloorId, y, grounded, ladder);
    if (f && f.id !== this.currentFloorId) {
      this.currentFloorId = f.id;
      this.walls = this.wallsByFloor[f.id] || this.defaultWalls;
    }
    return f;
  }

  noteShot(id, now = performance.now()) {
    if (!id) return;
    this.shotTimes.set(id, now);
  }

  setBombState(state) {
    if (!state || !state.planted) {
      this.bomb = { planted: false, site: '', explodeAt: 0 };
      return;
    }
    this.bomb = {
      planted: true,
      site: String(state.site || '').toUpperCase(),
      explodeAt: state.explodeAt || 0,
    };
  }

  clearRoundState() {
    this.shotTimes.clear();
    this.spotMemory.clear();
    this.bomb = { planted: false, site: '', explodeAt: 0 };
  }

  draw({ x, z, yaw, team, hiddenId, remotes, boxes, now = performance.now(), alive = true }) {
    const c = this.ctx;
    if (!c) return;

    const S = this.size;
    const cx = S / 2;
    const cy = S / 2;
    const radius = S / 2 - 4;
    const edgeRadius = radius - 10;
    const pxPerMeter = radius / this.range;
    const pal = this.palette || TEAM_COLORS;
    const allyColor = pal[team] || '#60a5fa';
    const enemyColor = team === 'A' ? pal.B : pal.A;

    c.setTransform(2, 0, 0, 2, 0, 0);
    c.clearRect(0, 0, S, S);

    // Clip vào hình tròn radar
    c.save();
    c.beginPath();
    c.arc(cx, cy, radius, 0, Math.PI * 2);
    c.clip();

    // Nền radar đồng bộ ngôn ngữ HUD tối mờ
    c.fillStyle = 'rgba(10, 14, 20, 0.82)';
    c.fillRect(0, 0, S, S);

    // Vòng cự ly và lưới định hướng
    c.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    c.lineWidth = 1;
    for (const frac of [0.35, 0.7]) {
      c.beginPath();
      c.arc(cx, cy, radius * frac, 0, Math.PI * 2);
      c.stroke();
    }
    c.beginPath();
    c.moveTo(cx, cy - radius);
    c.lineTo(cx, cy + radius);
    c.moveTo(cx - radius, cy);
    c.lineTo(cx + radius, cy);
    c.stroke();

    // Vẽ kiến trúc bản đồ xoay theo hướng nhìn
    c.save();
    c.translate(cx, cy);
    c.rotate(yaw);
    c.scale(pxPerMeter, pxPerMeter);
    c.translate(-x, -z);
    for (const w of this.walls) {
      c.fillStyle = w.tall ? 'rgba(148, 163, 184, 0.42)' : 'rgba(100, 116, 139, 0.28)';
      c.fillRect(w.x, w.z, w.w, w.h);
      c.strokeStyle = 'rgba(226, 232, 240, 0.22)';
      c.lineWidth = 0.28;
      c.strokeRect(w.x, w.z, w.w, w.h);
    }
    c.restore();

    // Góc nhìn (FOV) của người chơi ở trung tâm
    if (alive) {
      const fovGrad = c.createRadialGradient(cx, cy, 2, cx, cy, radius * 0.72);
      fovGrad.addColorStop(0, 'rgba(253, 224, 71, 0.24)');
      fovGrad.addColorStop(1, 'rgba(253, 224, 71, 0.0)');
      c.fillStyle = fovGrad;
      c.beginPath();
      c.moveTo(cx, cy);
      c.arc(cx, cy, radius * 0.72, -Math.PI / 2 - 0.62, -Math.PI / 2 + 0.62);
      c.closePath();
      c.fill();
    }

    // Chữ hướng la bàn trên viền radar (B/Đ/N/T)
    c.font = 'bold 9px sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    for (const [label, wx, wz] of CARDINALS) {
      const rx = wx * cosY - wz * sinY;
      const ry = wx * sinY + wz * cosY;
      const distR = radius - 8;
      c.fillStyle = label === 'B' ? 'rgba(251, 146, 60, 0.92)' : 'rgba(203, 213, 225, 0.55)';
      c.fillText(label, cx + rx * distR, cy + ry * distR);
    }

    // Các điểm đặt bom A / B
    for (const site of this.bombSites) {
      const pt = worldToRadar(site.x, site.z, x, z, yaw, this.range, edgeRadius - 2);
      const sx = cx + pt.x;
      const sy = cy + pt.y;
      const plantedHere = this.bomb.planted && (!this.bomb.site || this.bomb.site === site.id);

      c.save();
      c.globalAlpha = pt.clamped ? 0.78 : 0.96;
      if (plantedHere) {
        const pulse = (now % 900) / 900;
        c.strokeStyle = `rgba(239, 68, 68, ${(1 - pulse) * 0.9})`;
        c.lineWidth = 2;
        c.beginPath();
        c.arc(sx, sy, 7 + pulse * 10, 0, Math.PI * 2);
        c.stroke();
      }
      c.fillStyle = plantedHere ? 'rgba(185, 28, 28, 0.92)' : 'rgba(15, 23, 42, 0.9)';
      c.strokeStyle = plantedHere ? '#fca5a5' : (site.id === 'A' ? '#fbbf24' : '#38bdf8');
      c.lineWidth = 1.6;
      c.beginPath();
      c.roundRect(sx - 7, sy - 7, 14, 14, 3);
      c.fill();
      c.stroke();

      c.fillStyle = plantedHere ? '#ffffff' : (site.id === 'A' ? '#fde68a' : '#bae6fd');
      c.font = 'bold 9.5px sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(site.id, sx, sy + 0.4);
      c.restore();
    }

    // Phân loại đồng đội và đối thủ còn sống từ remotes
    const mates = [];
    const enemies = [];
    if (remotes) {
      for (const rp of remotes.values()) {
        if (!rp.alive || !rp.hasLast || rp.id === hiddenId) continue;
        const entry = {
          id: rp.id,
          x: rp.lastX,
          z: rp.lastZ,
          yaw: rp.group ? rp.group.rotation.y : 0,
        };
        if (team && rp.team === team) mates.push(entry);
        else enemies.push(entry);
      }
    }

    // Vẽ đối thủ đã phát hiện (LOS / nổ súng / ở gần)
    const visibleEnemies = collectRadarEnemies({
      enemies,
      observer: { x, z },
      mates,
      boxes,
      shotTimes: this.shotTimes,
      spotMemory: this.spotMemory,
      now,
    });
    for (const en of visibleEnemies) {
      const pt = worldToRadar(en.x, en.z, x, z, yaw, this.range, edgeRadius);
      const ex = cx + pt.x;
      const ey = cy + pt.y;
      c.save();
      c.globalAlpha = pt.clamped ? en.alpha * 0.72 : en.alpha;
      if (en.ringProgress >= 0) {
        c.strokeStyle = enemyColor;
        c.lineWidth = 1.5;
        c.globalAlpha = (1 - en.ringProgress) * 0.85;
        c.beginPath();
        c.arc(ex, ey, 4 + en.ringProgress * 10, 0, Math.PI * 2);
        c.stroke();
        c.globalAlpha = pt.clamped ? en.alpha * 0.72 : en.alpha;
      }
      // Hình thoi đỏ/xanh cho đối thủ để phân biệt rõ với đồng đội hình tam giác/tròn
      c.translate(ex, ey);
      c.rotate(Math.PI / 4);
      c.fillStyle = enemyColor;
      c.strokeStyle = '#090d14';
      c.lineWidth = 1.4;
      const sz = pt.clamped ? 4.4 : 5.4;
      c.fillRect(-sz / 2, -sz / 2, sz, sz);
      c.strokeRect(-sz / 2, -sz / 2, sz, sz);
      c.restore();
    }

    // Vẽ đồng đội
    for (const m of mates) {
      const pt = worldToRadar(m.x, m.z, x, z, yaw, this.range, edgeRadius);
      const mx = cx + pt.x;
      const my = cy + pt.y;
      c.save();
      c.globalAlpha = pt.clamped ? 0.65 : 1;
      c.translate(mx, my);
      if (!pt.clamped) {
        c.rotate(yaw - m.yaw);
        c.fillStyle = allyColor;
        c.strokeStyle = '#090d14';
        c.lineWidth = 1.3;
        c.beginPath();
        c.moveTo(0, -5.5);
        c.lineTo(4.2, 4.2);
        c.lineTo(0, 2.2);
        c.lineTo(-4.2, 4.2);
        c.closePath();
        c.fill();
        c.stroke();
      } else {
        c.fillStyle = allyColor;
        c.strokeStyle = '#090d14';
        c.lineWidth = 1.2;
        c.beginPath();
        c.arc(0, 0, 3.6, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
      c.restore();
    }

    // Mũi tên người chơi ở trung tâm radar
    c.save();
    c.translate(cx, cy);
    c.fillStyle = '#fde047';
    c.strokeStyle = '#0b0f14';
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(0, -6.5);
    c.lineTo(4.8, 5);
    c.lineTo(0, 2.4);
    c.lineTo(-4.8, 5);
    c.closePath();
    c.fill();
    c.stroke();
    c.restore();

    c.restore(); // hết vùng clip hình tròn

    // Viền ngoài radar
    c.strokeStyle = this.bomb.planted ? 'rgba(248, 113, 113, 0.72)' : 'rgba(255, 255, 255, 0.22)';
    c.lineWidth = this.bomb.planted ? 2 : 1.5;
    c.beginPath();
    c.arc(cx, cy, radius, 0, Math.PI * 2);
    c.stroke();
  }
}
