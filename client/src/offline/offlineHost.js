// Máy chủ nội bộ chạy trực tiếp trên trình duyệt cho chế độ Chơi một mình (Offline), không cần mạng hay WebSocket.
import { getLadderById, findAttachCandidate, findStepOutStop, isLandingOccupied } from '../game/ladder.js';

export const OFFLINE_CFG = {
  TICK_MS: 33,
  MAX_PER_TEAM: 5,
  ROUNDS_TO_WIN: 8,
  FREEZE_MS: 5000,
  ROUND_MS: 180000,
  ROUND_END_MS: 3500,
  MATCH_END_MS: 5000,
  START_MONEY: 800,
  MAX_MONEY: 16000,
  WIN_BONUS: 3250,
  LOSS_BASE: 1400,
  LOSS_STEP: 500,
  LOSS_MAX_STREAK: 4,
  WIN_STREAK_STEP: 150,
  WIN_STREAK_MAX: 4,
  BUY_LIVE_MS: 12000,
  FRAG_FUSE_MS: 1800,
  FRAG_RADIUS: 8,
  FRAG_DAMAGE: 140,
  SMOKE_FUSE_MS: 1400,
  SMOKE_MS: 18000,
  GRENADE_SPEED: 15,
  THROW_MOM_H: 0.8,
  THROW_MOM_V: 0.6,
  EYE_HEIGHT: 1.6,
  PLAYER_HEIGHT: 1.8,
  CROUCH_EYE_HEIGHT: 1.15,
  CROUCH_PLAYER_HEIGHT: 1.25,
  PLAYER_RADIUS: 0.4,
  BODY_RADIUS: 0.36,
  BODY_HEIGHT: 1.48,
  HEAD_CENTER: 1.62,
  HEAD_RADIUS: 0.2,
  CROUCH_BODY_HEIGHT: 0.98,
  CROUCH_HEAD_CENTER: 1.17,
  MAX_HP: 100,
  INTERP_DELAY_MS: 50,
};

export const LOCAL_WEAPONS = {
  rifle: { id: 'rifle', name: 'SÚNG TRƯỜNG', cat: 'primary', price: 2900, slot: 1, reward: 300, pen: 0.55, damage: 27, headMul: 2.5, interval: 100, auto: true, mag: 30, reserve: 90, reloadMs: 2400, pellets: 1, range: 120, spread: 0.005, moveMul: 1.8, airMul: 3, sprayInc: 0.0018, sprayMax: 14, ads: 58, adsSpread: 0.65 },
  pistol: { id: 'pistol', name: 'SÚNG LỤC', cat: 'secondary', price: 0, slot: 2, reward: 300, pen: 0.25, damage: 24, headMul: 2.5, interval: 180, auto: false, mag: 12, reserve: 48, reloadMs: 1700, pellets: 1, range: 100, spread: 0.004, moveMul: 2.2, airMul: 3.5, sprayInc: 0.004, sprayMax: 4, ads: 68, adsSpread: 0.75 },
  shotgun: { id: 'shotgun', name: 'SHOTGUN', cat: 'primary', price: 1100, slot: 3, reward: 900, pen: 0.1, damage: 11, headMul: 1.5, interval: 850, auto: false, mag: 6, reserve: 24, reloadMs: 2600, pellets: 8, range: 40, spread: 0.05, moveMul: 0.3, airMul: 0.5, sprayInc: 0, sprayMax: 0 },
  ak: { id: 'ak', name: 'AK-47', cat: 'primary', price: 2700, slot: 4, reward: 300, pen: 0.7, damage: 33, headMul: 2.6, interval: 105, auto: true, mag: 30, reserve: 90, reloadMs: 2500, pellets: 1, range: 130, spread: 0.0065, moveMul: 2, airMul: 3, sprayInc: 0.0022, sprayMax: 16, ads: 60, adsSpread: 0.7 },
  smg: { id: 'smg', name: 'TIỂU LIÊN', cat: 'primary', price: 1200, slot: 5, reward: 600, pen: 0.2, damage: 20, headMul: 2.2, interval: 62, auto: true, mag: 30, reserve: 120, reloadMs: 2000, pellets: 1, range: 70, spread: 0.007, moveMul: 0.8, airMul: 2.5, sprayInc: 0.0025, sprayMax: 12, ads: 64, adsSpread: 0.7 },
  sniper: { id: 'sniper', name: 'BẮN TỈA', cat: 'primary', price: 4750, slot: 6, reward: 100, pen: 1.0, damage: 115, headMul: 2.2, interval: 1400, auto: false, scope: true, mag: 5, reserve: 20, reloadMs: 3200, pellets: 1, range: 300, spread: 0.0008, moveMul: 40, airMul: 60, sprayInc: 0, sprayMax: 0 },
  lmg: { id: 'lmg', name: 'ĐẠI LIÊN', cat: 'primary', price: 5200, slot: 7, reward: 300, pen: 0.8, damage: 29, headMul: 2.4, interval: 85, auto: true, mag: 100, reserve: 200, reloadMs: 5000, pellets: 1, range: 130, spread: 0.007, moveMul: 3, airMul: 3, sprayInc: 0.0016, sprayMax: 20, ads: 62, adsSpread: 0.65 },
  deagle: { id: 'deagle', name: 'DESERT EAGLE', cat: 'secondary', price: 650, slot: 8, reward: 300, pen: 0.5, damage: 55, headMul: 2.4, interval: 320, auto: false, mag: 7, reserve: 35, reloadMs: 2000, pellets: 1, range: 110, spread: 0.003, moveMul: 4, airMul: 5, sprayInc: 0.01, sprayMax: 3, ads: 66, adsSpread: 0.7 },
  autoshotgun: { id: 'autoshotgun', name: 'SHOTGUN TỰ ĐỘNG', cat: 'primary', price: 1800, slot: 9, reward: 900, pen: 0.1, damage: 10, headMul: 1.5, interval: 260, auto: true, mag: 8, reserve: 32, reloadMs: 3000, pellets: 8, range: 35, spread: 0.06, moveMul: 0.4, airMul: 0.6, sprayInc: 0.002, sprayMax: 4 },
  knife: { id: 'knife', name: 'DAO', cat: 'melee', price: 0, slot: 10, reward: 1500, pen: 0, damage: 55, headMul: 2.0, interval: 450, auto: true, mag: 0, reserve: 0, reloadMs: 0, pellets: 1, range: 2.4, spread: 0, moveMul: 0, airMul: 0, sprayInc: 0, sprayMax: 0 },
};

export const LOCAL_GEAR = {
  armor: { id: 'armor', name: 'ÁO GIÁP', price: 650, type: 'armor' },
  frag: { id: 'frag', name: 'LỰU ĐẠN', price: 300, type: 'nade', max: 1 },
  smoke: { id: 'smoke', name: 'BOM KHÓI', price: 300, type: 'nade', max: 1 },
};

const FRAG_WEAPON = { id: 'frag', name: 'LỰU ĐẠN', reward: 300 };
const CLASSIC_LOADOUT = ['rifle', 'pistol', 'shotgun', 'knife'];
const GUNGAME_LADDER = ['pistol', 'deagle', 'smg', 'shotgun', 'autoshotgun', 'rifle', 'ak', 'lmg', 'sniper', 'knife'];
const LEVELS = {
  1: { name: 'Dở', reaction: 950, aimErr: 0.13, turn: 2.2, speed: 0.62, burst: 14, pause: 0.22, fov: 0.72, memory: 1500, headP: 0, mode: 'rush', frag: false, prefire: false },
  2: { name: 'Thường', reaction: 620, aimErr: 0.07, turn: 3.2, speed: 0.78, burst: 8, pause: 0.24, fov: 0.88, memory: 3000, headP: 0.12, mode: 'strafe', frag: false, prefire: false },
  3: { name: 'Khá', reaction: 400, aimErr: 0.042, turn: 4.8, speed: 0.88, burst: 6, pause: 0.28, fov: 1.0, memory: 4500, headP: 0.24, mode: 'peek', frag: true, prefire: false },
  4: { name: 'Giỏi', reaction: 220, aimErr: 0.018, turn: 7.5, speed: 1.0, burst: 6, pause: 0.22, fov: 1.15, memory: 6500, headP: 0.48, mode: 'peek', frag: true, prefire: true },
  5: { name: 'Xuất sắc', reaction: 135, aimErr: 0.0085, turn: 11.5, speed: 1.0, burst: 7, pause: 0.16, fov: 1.28, memory: 8500, headP: 0.68, mode: 'peek', frag: true, prefire: true },
};
const LEVEL_NAMES = Object.fromEntries(Object.entries(LEVELS).map(([k, v]) => [k, v.name]));
const r2 = (v) => Math.round(v * 100) / 100;
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 0.75;

function freshAmmo() {
  const a = {};
  for (const id of Object.keys(LOCAL_WEAPONS)) {
    const w = LOCAL_WEAPONS[id];
    a[id] = { mag: w.mag, reserve: w.reserve };
  }
  return a;
}

function computeSpread(w, moveFactor, airborne, spray, scoped = false) {
  let s = w.spread * (1 + w.moveMul * moveFactor + (airborne ? w.airMul : 0)) + w.sprayInc * spray;
  if (w.scope && !scoped) s += 0.045;
  else if (w.ads && scoped) s *= w.adsSpread;
  return s;
}

function slab(b, o, d, maxT) {
  let tmin = 0;
  let tmax = maxT;
  const mins = [b.minX, b.minY, b.minZ];
  const maxs = [b.maxX, b.maxY, b.maxZ];
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-9) {
      if (o[i] < mins[i] || o[i] > maxs[i]) return null;
    } else {
      let t1 = (mins[i] - o[i]) / d[i];
      let t2 = (maxs[i] - o[i]) / d[i];
      if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
      if (t1 > tmin) tmin = t1;
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return null;
    }
  }
  return { t0: tmin, t1: tmax };
}

export class LocalGameMap {
  constructor(data) {
    this.data = data;
    this.id = data.id;
    this.name = data.name;
    this.size = data.size;
    this.bounds = data.size / 2 - 0.4;
    this.boxes = data.boxes.map((b) => ({
      minX: b.p[0] - b.s[0] / 2, maxX: b.p[0] + b.s[0] / 2,
      minY: b.p[1] - b.s[1] / 2, maxY: b.p[1] + b.s[1] / 2,
      minZ: b.p[2] - b.s[2] / 2, maxZ: b.p[2] + b.s[2] / 2,
    }));
    this.doorBoxes = (data.doors || []).map((d) => {
      const yaw = d.yaw || 0;
      const w = d.w || 1.2;
      const hw = Math.abs(Math.cos(yaw)) * (w / 2) + Math.abs(Math.sin(yaw)) * 0.09;
      const hd = Math.abs(Math.sin(yaw)) * (w / 2) + Math.abs(Math.cos(yaw)) * 0.09;
      return {
        id: d.id,
        minX: d.p[0] - hw, maxX: d.p[0] + hw,
        minY: d.p[1], maxY: d.p[1] + (d.h || 2.8),
        minZ: d.p[2] - hd, maxZ: d.p[2] + hd,
      };
    });
    this.doorStates = {};
    this.doorBroken = {};
  }

  allBoxes() {
    return this.boxes.concat((this.doorBoxes || []).filter((b) =>
      !(this.doorStates && this.doorStates[b.id] === true) &&
      !(this.doorBroken && this.doorBroken[b.id] === true)
    ));
  }

  insideWall(x, y, z, crouch = false) {
    const r = OFFLINE_CFG.PLAYER_RADIUS - 0.08;
    const h = crouch ? OFFLINE_CFG.CROUCH_PLAYER_HEIGHT : OFFLINE_CFG.PLAYER_HEIGHT;
    for (const b of this.allBoxes()) {
      if (x + r > b.minX && x - r < b.maxX && z + r > b.minZ && z - r < b.maxZ && y + 0.1 < b.maxY && y + h > b.minY) return true;
    }
    return false;
  }

  rayBoxes(o, d, maxT) {
    let nearest = Infinity;
    for (const b of this.allBoxes()) {
      const seg = slab(b, o, d, maxT);
      if (seg && seg.t0 < nearest) nearest = seg.t0;
    }
    return nearest;
  }

  rayDoor(origin, direction, maxT) {
    let nearest = null;
    for (const b of this.doorBoxes || []) {
      if (this.doorStates[b.id] === true || this.doorBroken[b.id] === true) continue;
      const hit = slab(b, origin, direction, maxT);
      if (hit && hit.t0 >= 0 && (!nearest || hit.t0 < nearest.t)) nearest = { id: b.id, t: hit.t0 };
    }
    return nearest;
  }

  rayBoxesAll(o, d, maxT) {
    const out = [];
    for (const b of this.allBoxes()) {
      const seg = slab(b, o, d, maxT);
      if (seg && seg.t1 > seg.t0) out.push(seg);
    }
    out.sort((a, b) => a.t0 - b.t0);
    return out;
  }

  pointHitsBox(x, y, z, r) {
    for (const b of this.allBoxes()) {
      if (x + r > b.minX && x - r < b.maxX && y + r > b.minY && y - r < b.maxY && z + r > b.minZ && z - r < b.maxZ) return true;
    }
    return false;
  }

  rayFloor(o, d) {
    if (d[1] >= -1e-9) return Infinity;
    return -o[1] / d[1];
  }

  spawn(team, index) {
    const s = this.data.spawns[team];
    const p = s.points[index % s.points.length];
    return p.length >= 3 ? { x: p[0], y: p[1], z: p[2], yaw: s.yaw } : { x: p[0], y: 0, z: p[1], yaw: s.yaw };
  }
}

function dirFromAngles(yaw, pitch) {
  const cp = Math.cos(pitch);
  return [-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp];
}
function normalize(v) {
  const l = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
}
function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function applySpread(dir, spread) {
  if (spread <= 0) return dir;
  let right = cross(dir, [0, 1, 0]);
  if (Math.hypot(right[0], right[1], right[2]) < 1e-6) right = [1, 0, 0];
  right = normalize(right);
  const up = cross(right, dir);
  const ang = spread * Math.sqrt(Math.random());
  const phi = Math.random() * Math.PI * 2;
  const a = Math.cos(phi) * ang;
  const b = Math.sin(phi) * ang;
  return normalize([
    dir[0] + right[0] * a + up[0] * b,
    dir[1] + right[1] * a + up[1] * b,
    dir[2] + right[2] * a + up[2] * b,
  ]);
}
function rayCylinder(o, d, cx, cy, cz, r, h) {
  const fx = o[0] - cx;
  const fz = o[2] - cz;
  const a = d[0] * d[0] + d[2] * d[2];
  if (a < 1e-9) return null;
  const b = 2 * (fx * d[0] + fz * d[2]);
  const c = fx * fx + fz * fz - r * r;
  const disc = b * b - 4 * a * c;
  if (disc < 0) return null;
  const sq = Math.sqrt(disc);
  let t = (-b - sq) / (2 * a);
  if (t < 0) {
    t = (-b + sq) / (2 * a);
    if (t < 0) return null;
  }
  const y = o[1] + d[1] * t;
  if (y < cy || y > cy + h) return null;
  return t;
}
function raySphere(o, d, cx, cy, cz, r) {
  const ox = o[0] - cx;
  const oy = o[1] - cy;
  const oz = o[2] - cz;
  const b = ox * d[0] + oy * d[1] + oz * d[2];
  const c = ox * ox + oy * oy + oz * oz - r * r;
  const disc = b * b - c;
  if (disc < 0) return null;
  const sq = Math.sqrt(disc);
  let t = -b - sq;
  if (t < 0) {
    t = -b + sq;
    if (t < 0) return null;
  }
  return t;
}
function hitTarget(o, d, tg) {
  const bodyH = tg.crouch ? OFFLINE_CFG.CROUCH_BODY_HEIGHT : OFFLINE_CFG.BODY_HEIGHT;
  const headY = tg.crouch ? OFFLINE_CFG.CROUCH_HEAD_CENTER : OFFLINE_CFG.HEAD_CENTER;
  const body = rayCylinder(o, d, tg.x, tg.y, tg.z, OFFLINE_CFG.BODY_RADIUS, bodyH);
  const head = raySphere(o, d, tg.x, tg.y + headY, tg.z, OFFLINE_CFG.HEAD_RADIUS);
  if (head !== null && (body === null || head <= body + 0.02)) return { t: head, head: true };
  if (body !== null) return { t: body, head: false };
  return null;
}
function traceRayPen(origin, dir, range, targets, pen, map) {
  if (!(pen > 0)) {
    const tWorld = Math.min(range, map.rayBoxes(origin, dir, range), map.rayFloor(origin, dir));
    let best = null;
    for (const tg of targets) {
      const h = hitTarget(origin, dir, tg);
      if (h && h.t < tWorld && (!best || h.t < best.t)) best = { ref: tg.ref, t: h.t, head: h.head };
    }
    return { t: best ? best.t : tWorld, hit: best, mul: 1, walls: 0 };
  }
  const maxThick = pen * 0.85;
  let tStop = Math.min(range, map.rayFloor(origin, dir));
  let budget = maxThick;
  const crossed = [];
  for (const seg of map.rayBoxesAll(origin, dir, range)) {
    if (seg.t0 >= tStop) break;
    const th = Math.min(seg.t1, tStop) - seg.t0;
    if (th > budget) { tStop = seg.t0; break; }
    budget -= th;
    crossed.push({ t0: seg.t0, t1: seg.t1, f: 1 - 0.4 * Math.min(1, th / maxThick) });
  }
  let best = null;
  for (const tg of targets) {
    const h = hitTarget(origin, dir, tg);
    if (h && h.t < tStop && (!best || h.t < best.t)) best = { ref: tg.ref, t: h.t, head: h.head };
  }
  let mul = 1;
  let walls = 0;
  if (best) {
    for (const c of crossed) if (c.t1 <= best.t + 1e-6) { mul *= c.f; walls++; }
  }
  return { t: best ? best.t : tStop, hit: best, mul, walls };
}

const CELL = 0.5;
const MAX_STEP = 0.48;
const NAV_R = OFFLINE_CFG.PLAYER_RADIUS + 0.08;
const navCache = new Map();

function supportHeightAt(map, x, z, curY) {
  let bestY = 0;
  const r = OFFLINE_CFG.PLAYER_RADIUS - 0.08;
  for (let i = 0; i < map.boxes.length; i++) {
    const b = map.boxes[i];
    if (b.maxY <= bestY || b.maxY > curY + 0.48) continue;
    if (x + r > b.minX && x - r < b.maxX && z + r > b.minZ && z - r < b.maxZ) {
      bestY = b.maxY;
    }
  }
  return bestY;
}

class NavGrid {
  constructor(map) {
    this.map = map;
    this.half = map.size / 2;
    this.n = Math.ceil(map.size / CELL) + 1;
    const totalCells = this.n * this.n;
    const cellHeights = Array.from({ length: totalCells }, () => []);
    const margin = this.half - 0.8;

    for (let r = 0; r < this.n; r++) {
      const z = r * CELL - this.half;
      if (Math.abs(z) > margin) continue;
      for (let c = 0; c < this.n; c++) {
        const x = c * CELL - this.half;
        if (Math.abs(x) <= margin) cellHeights[r * this.n + c].push(0);
      }
    }

    for (const b of map.boxes) {
      if (b.maxY <= 0.02 || b.maxY > 26) continue;
      const c0 = Math.max(0, this.cx(b.minX - 0.03));
      const c1 = Math.min(this.n - 1, this.cx(b.maxX + 0.03));
      const r0 = Math.max(0, this.cx(b.minZ - 0.03));
      const r1 = Math.min(this.n - 1, this.cx(b.maxZ + 0.03));
      for (let r = r0; r <= r1; r++) {
        const z = this.wx(r);
        if (Math.abs(z) > margin || z < b.minZ - 0.03 || z > b.maxZ + 0.03) continue;
        for (let c = c0; c <= c1; c++) {
          const x = this.wx(c);
          if (Math.abs(x) > margin || x < b.minX - 0.03 || x > b.maxX + 0.03) continue;
          const arr = cellHeights[r * this.n + c];
          let dup = false;
          for (let i = 0; i < arr.length; i++) {
            if (Math.abs(arr[i] - b.maxY) < 0.15) {
              if (b.maxY > arr[i]) arr[i] = b.maxY;
              dup = true;
              break;
            }
          }
          if (!dup) arr.push(b.maxY);
        }
      }
    }

    const B = 4;
    const bn = Math.ceil(map.size / B) + 2;
    const buckets = Array.from({ length: bn * bn }, () => []);
    const bIdx = (v) => Math.max(0, Math.min(bn - 1, Math.floor((v + this.half) / B)));
    for (const b of map.boxes) {
      const x0 = bIdx(b.minX - NAV_R); const x1 = bIdx(b.maxX + NAV_R);
      const z0 = bIdx(b.minZ - NAV_R); const z1 = bIdx(b.maxZ + NAV_R);
      for (let bz = z0; bz <= z1; bz++) {
        for (let bx = x0; bx <= x1; bx++) buckets[bz * bn + bx].push(b);
      }
    }

    const head = new Int32Array(totalCells).fill(-1);
    const count = new Uint8Array(totalCells);
    const nodeYList = [];
    const nodeCellList = [];

    for (let cell = 0; cell < totalCells; cell++) {
      const cands = cellHeights[cell];
      if (!cands.length) continue;
      const c = cell % this.n;
      const r = (cell - c) / this.n;
      const x = this.wx(c);
      const z = this.wx(r);
      const near = buckets[bIdx(z) * bn + bIdx(x)];
      const valid = [];
      for (let i = 0; i < cands.length; i++) {
        const y = cands[i];
        let blocked = false;
        for (let k = 0; k < near.length; k++) {
          const b = near[k];
          if (x > b.minX - NAV_R && x < b.maxX + NAV_R && z > b.minZ - NAV_R && z < b.maxZ + NAV_R) {
            if (y + MAX_STEP < b.maxY && y + OFFLINE_CFG.PLAYER_HEIGHT > b.minY) {
              blocked = true;
              break;
            }
          }
        }
        if (!blocked) valid.push(y);
      }
      if (valid.length) {
        valid.sort((a, b) => a - b);
        head[cell] = nodeYList.length;
        count[cell] = valid.length;
        for (let i = 0; i < valid.length; i++) {
          nodeYList.push(valid[i]);
          nodeCellList.push(cell);
        }
      }
    }

    this.head = head;
    this.count = count;
    this.nodeY = new Float32Array(nodeYList);
    this.nodeCell = new Int32Array(nodeCellList);
    this.numNodes = nodeYList.length;
  }
  cx(v) { return Math.round((v + this.half) / CELL); }
  wx(c) { return c * CELL - this.half; }
  nodeAt(c, r, y = 0, maxDy = 1e9) {
    if (c < 0 || r < 0 || c >= this.n || r >= this.n) return -1;
    const cell = r * this.n + c;
    const h = this.head[cell];
    if (h < 0) return -1;
    const cnt = this.count[cell];
    let best = -1;
    let bestD = maxDy;
    for (let i = 0; i < cnt; i++) {
      const dy = Math.abs(this.nodeY[h + i] - y);
      if (dy <= bestD) { bestD = dy; best = h + i; }
    }
    return best;
  }
  freeAt(x, z, y = 0, maxDy = 0.8) { return this.nodeAt(this.cx(x), this.cx(z), y, maxDy) !== -1; }
  nearestNode(x, z, y = 0, matchHeight = true) {
    const c0 = this.cx(x); const r0 = this.cx(z);
    if (matchHeight) {
      const id0 = this.nodeAt(c0, r0, y, 0.8);
      if (id0 !== -1) return id0;
    } else {
      const id0 = this.nodeAt(c0, r0, y);
      if (id0 !== -1) return id0;
    }
    for (let d = 1; d < 40; d++) {
      for (let dr = -d; dr <= d; dr++) {
        for (let dc = -d; dc <= d; dc++) {
          if (Math.max(Math.abs(dr), Math.abs(dc)) !== d) continue;
          const id = this.nodeAt(c0 + dc, r0 + dr, y, matchHeight ? 1.0 : 1e9);
          if (id !== -1) return id;
        }
      }
    }
    if (matchHeight) return this.nearestNode(x, z, y, false);
    return -1;
  }
  clear3D(a, b) {
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (len < 0.01) return Math.abs(b.y - a.y) <= MAX_STEP;
    const steps = Math.ceil(len / 0.2);
    let prevY = a.y;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const x = a.x + (b.x - a.x) * t;
      const z = a.z + (b.z - a.z) * t;
      const expY = a.y + (b.y - a.y) * t;
      const gx = (x + this.half) / CELL;
      const gz = (z + this.half) / CELL;
      const c0 = Math.floor(gx + 0.05);
      const c1 = Math.ceil(gx - 0.05);
      const r0 = Math.floor(gz + 0.05);
      const r1 = Math.ceil(gz - 0.05);
      let stepY = null;
      for (let rr = r0; rr <= r1; rr++) {
        for (let cc = c0; cc <= c1; cc++) {
          const id = this.nodeAt(cc, rr, expY, 0.28);
          if (id === -1) return false;
          stepY = this.nodeY[id];
        }
      }
      if (stepY === null || Math.abs(stepY - prevY) > MAX_STEP) return false;
      prevY = stepY;
    }
    return true;
  }
  path(sx, sz, gx, gz, sy = 0, gy = null) {
    const start = this.nearestNode(sx, sz, sy, true);
    const goal = this.nearestNode(gx, gz, gy === null ? 0 : gy, gy !== null);
    if (start === -1 || goal === -1) return null;
    if (start === goal) {
      const gCell = this.nodeCell[goal];
      const gc = gCell % this.n;
      return [{ x: this.wx(gc), y: this.nodeY[goal], z: this.wx((gCell - gc) / this.n) }];
    }
    const N = this.numNodes;
    const n = this.n;
    const gS = new Float32Array(N).fill(1e9);
    const from = new Int32Array(N).fill(-1);
    const closed = new Uint8Array(N);
    const heap = [[0, start]];
    gS[start] = 0;
    const push = (item) => { heap.push(item); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0]; const last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { let l = 2 * i + 1; const r = l + 1; if (l >= heap.length) break; if (r < heap.length && heap[r][0] < heap[l][0]) l = r; if (heap[i][0] <= heap[l][0]) break; [heap[i], heap[l]] = [heap[l], heap[i]]; i = l; } } return top; };
    const gCell = this.nodeCell[goal];
    const gc = gCell % n;
    const gr = (gCell - gc) / n;
    let expanded = 0;
    while (heap.length && expanded < 60000) {
      const [, cur] = pop();
      if (closed[cur]) continue;
      closed[cur] = 1;
      expanded++;
      if (cur === goal) break;
      const cell = this.nodeCell[cur];
      const cc = cell % n;
      const cr = (cell - cc) / n;
      const cy = this.nodeY[cur];
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (!dr && !dc) continue;
          const nc = cc + dc;
          const nr = cr + dr;
          if (nc < 0 || nr < 0 || nc >= n || nr >= n) continue;
          const nCell = nr * n + nc;
          const h = this.head[nCell];
          if (h < 0) continue;
          const cnt = this.count[nCell];
          for (let k = 0; k < cnt; k++) {
            const ni = h + k;
            if (closed[ni]) continue;
            const ny = this.nodeY[ni];
            if (Math.abs(ny - cy) > MAX_STEP) continue;
            if (dr && dc) {
              const midY = (cy + ny) * 0.5;
              if (this.nodeAt(cc + dc, cr, midY, MAX_STEP) === -1 || this.nodeAt(cc, cr + dr, midY, MAX_STEP) === -1) continue;
            }
            const ng = gS[cur] + (dr && dc ? 1.414 : 1) + Math.abs(ny - cy) * 0.25;
            if (ng < gS[ni]) {
              gS[ni] = ng;
              from[ni] = cur;
              const hCost = Math.max(Math.abs(nc - gc), Math.abs(nr - gr)) + 0.414 * Math.min(Math.abs(nc - gc), Math.abs(nr - gr));
              push([ng + hCost, ni]);
            }
          }
        }
      }
    }
    if (from[goal] === -1) return null;
    const raw = [];
    for (let i = goal; i !== -1; i = from[i]) {
      const cell = this.nodeCell[i];
      const c = cell % n;
      raw.push({ x: this.wx(c), y: this.nodeY[i], z: this.wx((cell - c) / n) });
    }
    raw.reverse();
    const out = [];
    let i = 0;
    while (i < raw.length - 1) {
      let j = raw.length - 1;
      while (j > i + 1 && !this.clear3D(raw[i], raw[j])) j--;
      out.push(raw[j]);
      i = j;
    }
    return out.length ? out : [raw[raw.length - 1]];
  }
  randomFree() {
    if (this.numNodes > 0) {
      const idx = Math.floor(Math.random() * this.numNodes);
      const cell = this.nodeCell[idx];
      const c = cell % this.n;
      return { x: this.wx(c), y: this.nodeY[idx], z: this.wx((cell - c) / this.n) };
    }
    return { x: 0, y: 0, z: 0 };
  }
}
function navFor(map) {
  if (!navCache.has(map.id)) navCache.set(map.id, new NavGrid(map));
  return navCache.get(map.id);
}

class LocalPlayer {
  constructor(id, name, isBot = false, level = 0) {
    this.id = id;
    this.name = name;
    this.isBot = isBot;
    this.level = level;
    this.ai = null;
    this.team = 'A';
    this.ready = true;
    this.kills = 0;
    this.deaths = 0;
    this.assists = 0;
    this.ggTier = 0;
    this.respawnAt = 0;
    this.spawnProtectUntil = 0;
    this.alive = false;
    this.inRound = false;
    this.hp = OFFLINE_CFG.MAX_HP;
    this.x = 0; this.y = 0; this.z = 0;
    this.yaw = 0; this.pitch = 0;
    this.speed = 0;
    this.vx = 0; this.vy = 0; this.vz = 0;
    this.scoped = false;
    this.crouch = false;
    this.flashlight = false;
    this.airborne = false;
    this.airUntil = 0;
    this.ladderId = null;
    this.weapon = 'pistol';
    this.ammo = freshAmmo();
    this.money = OFFLINE_CFG.START_MONEY;
    this.owned = ['pistol', 'knife'];
    this.armor = 0;
    this.nades = { frag: 0, smoke: 0 };
    this.reloadEnd = 0;
    this.nextShot = 0;
    this.nextThrow = 0;
    this.spray = 0;
    this.lastShotAt = 0;
    this.lastMoveAt = 0;
  }

  bestWeapon() {
    const prim = this.owned.find((id) => LOCAL_WEAPONS[id] && LOCAL_WEAPONS[id].cat === 'primary');
    return prim || this.owned.find((id) => LOCAL_WEAPONS[id]) || 'pistol';
  }

  addMoney(n) {
    this.money = Math.max(0, Math.min(OFFLINE_CFG.MAX_MONEY, this.money + n));
  }

  spawn(s, now, keep = false, classic = false, opts = {}) {
    const mode = (opts && opts.mode) || 'competitive';
    this.alive = true;
    this.inRound = true;
    this.hp = OFFLINE_CFG.MAX_HP;
    this.x = s.x; this.y = s.y; this.z = s.z;
    this.yaw = s.yaw; this.pitch = 0;
    this.speed = 0;
    this.vx = 0; this.vy = 0; this.vz = 0;
    this.crouch = false;
    this.airborne = false;
    this.ladderId = null;
    this.scoped = false;
    this.flashlight = false;
    this.respawnAt = 0;
    if (mode === 'gungame') {
      const ggW = opts.gungameWeapon || 'pistol';
      this.owned = ggW === 'knife' ? ['knife'] : [ggW, 'knife'];
      this.armor = 100;
      this.nades = { frag: 0, smoke: 0 };
      this.weapon = ggW;
    } else if (classic) {
      this.owned = [...CLASSIC_LOADOUT];
      this.armor = mode === 'casual' ? 100 : 0;
      this.nades = { frag: 0, smoke: 0 };
      this.weapon = this.bestWeapon();
    } else if (!keep) {
      this.owned = ['pistol', 'knife'];
      this.armor = mode === 'casual' ? 100 : 0;
      this.nades = { frag: 0, smoke: 0 };
      this.weapon = this.bestWeapon();
    } else {
      if (!this.owned.includes('knife')) this.owned.push('knife');
      if (mode === 'casual' && this.armor < 100) this.armor = 100;
      this.weapon = this.bestWeapon();
    }
    this.ammo = freshAmmo();
    this.reloadEnd = 0;
    this.nextShot = now + 300;
    this.spray = 0;
    this.lastShotAt = 0;
    this.lastMoveAt = now;
    this.spawnProtectUntil = (mode === 'tdm' || mode === 'gungame') ? now + 1800 : 0;
  }
}

class LocalBotAI {
  constructor(player, level) {
    this.p = player;
    this.level = level;
    this.L = LEVELS[level] || LEVELS[2];
    this.reset();
  }
  reset() {
    this.target = null; this.seenAt = 0; this.lostAt = 0; this.lastKnown = null;
    this.path = null; this.pathIdx = 0; this.goal = null; this.repathAt = 0; this.waitUntil = 0;
    this.noise = [0, 0]; this.noiseAt = 0; this.aimHead = false;
    this.burstLeft = this.L.burst; this.pauseUntil = 0; this.strafeDir = 1; this.strafeAt = 0;
    this.stuckAt = 0; this.stuckX = 0; this.stuckZ = 0;
    this.boughtRound = -1; this.nextNade = 0; this.lastThink = 0;
  }
  onHit(attacker, now) {
    if (!attacker || attacker.team === this.p.team) return;
    if (!this.target) {
      this.target = attacker.id;
      this.seenAt = now - this.L.reaction * 0.5;
      this.lostAt = now;
      this.lastKnown = { x: attacker.x, y: attacker.y || 0, z: attacker.z };
    }
  }
}

class LocalGrenade {
  constructor(id, kind, owner, pos, vel, now) {
    this.id = id;
    this.kind = kind;
    this.owner = owner;
    this.x = pos[0]; this.y = pos[1]; this.z = pos[2];
    this.vx = vel[0]; this.vy = vel[1]; this.vz = vel[2];
    this.explodeAt = now + (kind === 'smoke' ? OFFLINE_CFG.SMOKE_FUSE_MS : OFFLINE_CFG.FRAG_FUSE_MS);
    this.done = false;
  }
  step(dt, map) {
    const G = 18;
    const R = 0.12;
    const sub = 3;
    const h = dt / sub;
    for (let i = 0; i < sub; i++) {
      this.vy -= G * h;
      let nx = this.x + this.vx * h;
      if (map.pointHitsBox(nx, this.y, this.z, R)) { this.vx *= -0.45; nx = this.x; this.vz *= 0.85; }
      this.x = nx;
      let nz = this.z + this.vz * h;
      if (map.pointHitsBox(this.x, this.y, nz, R)) { this.vz *= -0.45; nz = this.z; this.vx *= 0.85; }
      this.z = nz;
      let ny = this.y + this.vy * h;
      if (map.pointHitsBox(this.x, ny, this.z, R)) {
        this.vy = Math.abs(this.vy) < 1.2 ? 0 : -this.vy * 0.35;
        this.vx *= 0.8; this.vz *= 0.8;
        ny = this.y;
      }
      this.y = ny;
      if (this.y < R) {
        this.y = R;
        this.vy = Math.abs(this.vy) < 1.2 ? 0 : -this.vy * 0.35;
        this.vx *= 0.75; this.vz *= 0.75;
      }
      if (this.y <= R + 0.01) {
        const f = Math.max(0, 1 - 3.5 * h);
        this.vx *= f; this.vz *= f;
      }
      const lim = map.bounds + 0.2;
      if (Math.abs(this.x) > lim) { this.x = Math.sign(this.x) * lim; this.vx *= -0.4; }
      if (Math.abs(this.z) > lim) { this.z = Math.sign(this.z) * lim; this.vz *= -0.4; }
    }
  }
}

export function listOfflineMaps(maps = {}) {
  return Object.keys(maps)
    .sort((a, b) => (a === 'pho_cong_nghe' ? -1 : b === 'pho_cong_nghe' ? 1 : a.localeCompare(b)))
    .map((id) => {
      const m = maps[id];
      return { id, name: m.name, size: m.size, desc: m.desc || '', tag: m.tag || '' };
    });
}

export class OfflineHost {
  constructor({ maps = {}, getMapData, defaultMapId = 'pho_cong_nghe' } = {}) {
    this.maps = maps;
    this.getMapData = getMapData || ((id) => maps[id] || maps[defaultMapId] || Object.values(maps)[0]);
    this.onEmit = null;
    this.timer = 0;
    this.lastTick = 0;
    this.players = new Map();
    this.humanId = 1;
    this.nextBotSeq = 1;
    this.nextGrenadeId = 1;
    this.settings = { economy: true, rounds: OFFLINE_CFG.ROUNDS_TO_WIN, roundSec: Math.round(OFFLINE_CFG.ROUND_MS / 1000), map: defaultMapId, mode: 'competitive', tdmTarget: 25 };
    this.map = new LocalGameMap(this.getMapData(this.settings.map));
    this.mapLightStates = {};
    this.mapDoorStates = {};
    this.mapBrokenDoors = {};
    this.mapDoorHealth = {};
    this.grenades = [];
    this.smokes = [];
    this.phase = 'lobby';
    this.round = 0;
    this.score = { A: 0, B: 0 };
    this.phaseEnd = 0;
    this.liveStartedAt = 0;
    this.lastWinner = null;
    this.matchWinner = null;
    this.winStreak = { A: 0, B: 0 };
    this.lossStreak = { A: 0, B: 0 };
    this.training = { strafe: false, shots: 0, hits: 0, headshots: 0, kills: 0, damage: 0 };
  }

  emit(obj) {
    if (this.onEmit) this.onEmit(obj);
  }

  emitTo(player, obj) {
    if (player && player.id === this.humanId) this.emit(obj);
  }

  startLoop() {
    if (this.timer) return;
    this.lastTick = Date.now();
    this.timer = setInterval(() => this.tick(Date.now()), OFFLINE_CFG.TICK_MS);
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = 0;
    }
    this.players.clear();
  }

  teamCount(team) {
    let n = 0;
    for (const p of this.players.values()) if (p.team === team) n++;
    return n;
  }

  aliveCount(team) {
    let n = 0;
    for (const p of this.players.values()) if (p.team === team && p.alive) n++;
    return n;
  }

  oneSided() {
    return this.teamCount('A') === 0 || this.teamCount('B') === 0;
  }

  info() {
    return {
      t: 'room',
      pin: 'SOLO',
      offline: true,
      host: this.humanId,
      phase: this.phase,
      round: this.round,
      scoreA: this.score.A,
      scoreB: this.score.B,
      settings: { ...this.settings },
      mapLights: { ...this.mapLightStates },
      mapDoors: { ...this.mapDoorStates },
      mapBrokenDoors: { ...this.mapBrokenDoors },
      mapDoorHealth: { ...this.mapDoorHealth },
      players: [...this.players.values()].map((p) => ({
        id: p.id, name: p.name, team: p.team, k: p.kills, d: p.deaths, a: p.assists || 0,
        on: 1, alive: p.alive ? 1 : 0, bot: p.isBot ? 1 : 0, lvl: p.level, ready: 1, rtt: 0, jitter: 0, tier: p.ggTier || 0,
      })),
    };
  }

  sendInfo() {
    this.emit(this.info());
  }

  sendSelf(p) {
    if (!p || p.id !== this.humanId) return;
    const ammo = {};
    for (const id of Object.keys(LOCAL_WEAPONS)) ammo[id] = [p.ammo[id].mag, p.ammo[id].reserve];
    this.emit({
      t: 'self', hp: p.hp, alive: p.alive ? 1 : 0, weapon: p.weapon, reloading: p.reloadEnd ? 1 : 0, ammo,
      money: p.money, armor: p.armor, owned: [...p.owned], nades: [p.nades.frag, p.nades.smoke],
      tier: p.ggTier || 0,
    });
  }

  broadcastRound(now = Date.now()) {
    this.emit({
      t: 'round',
      phase: this.phase,
      round: this.round,
      scoreA: this.score.A,
      scoreB: this.score.B,
      msLeft: Math.max(0, this.phaseEnd - now),
      winner: this.lastWinner,
      matchWinner: this.matchWinner,
      toWin: this.settings.rounds,
      mode: this.settings.mode || 'competitive',
      tdmTarget: this.settings.tdmTarget || 25,
    });
  }

  broadcastSnapshot(now) {
    const list = [];
    for (const p of this.players.values()) {
      if (!p.alive) continue;
      list.push([p.id, r2(p.x), r2(p.y), r2(p.z), r2(p.yaw), r2(p.pitch), p.hp, LOCAL_WEAPONS[p.weapon].slot, p.crouch ? 1 : 0, p.airborne ? 1 : 0, p.flashlight ? 1 : 0]);
    }
    const msg = { t: 'snap', ts: now, p: list };
    if (this.grenades.length) msg.g = this.grenades.map((g) => [g.id, g.kind === 'smoke' ? 1 : 0, r2(g.x), r2(g.y), r2(g.z)]);
    this.emit(msg);
  }

  createBot(team, level = 3) {
    if (this.teamCount(team) >= OFFLINE_CFG.MAX_PER_TEAM) return null;
    const lv = Number.isInteger(level) && level >= 1 && level <= 5 ? level : 3;
    const id = 1000000 + this.nextBotSeq++;
    const name = `Máy ${LEVEL_NAMES[lv]} ${id - 1000000}`;
    const bot = new LocalPlayer(id, name, true, lv);
    bot.team = team;
    bot.ai = new LocalBotAI(bot, lv);
    this.players.set(id, bot);
    return bot;
  }

  applyPreset(preset) {
    if (this.phase !== 'lobby') return;
    for (const [id, p] of [...this.players.entries()]) if (p.isBot) this.players.delete(id);
    const me = this.players.get(this.humanId);
    const myTeam = me ? me.team : 'A';
    const enemyTeam = myTeam === 'A' ? 'B' : 'A';
    if (preset === '1v1') {
      this.createBot(enemyTeam, 3);
    } else if (preset === '3v3') {
      this.createBot(myTeam, 3);
      this.createBot(myTeam, 3);
      this.createBot(enemyTeam, 3);
      this.createBot(enemyTeam, 3);
      this.createBot(enemyTeam, 3);
    } else if (preset === '5v5') {
      for (let i = 0; i < 4; i++) this.createBot(myTeam, 3);
      for (let i = 0; i < 5; i++) this.createBot(enemyTeam, 3);
    }
    this.sendInfo();
  }

  receive(m) {
    if (!m || typeof m.t !== 'string') return;
    const now = Date.now();
    const me = this.players.get(this.humanId);

    switch (m.t) {
      case 'create': {
        this.players.clear();
        const nick = String(m.name || 'Người chơi').trim().slice(0, 14) || 'Người chơi';
        const human = new LocalPlayer(this.humanId, nick, false, 0);
        human.team = 'A';
        this.players.set(this.humanId, human);
        // Mặc định thêm 2 đồng đội + 3 đối thủ máy để sẵn sàng đấu, người chơi có thể đổi sang 0 máy bất kỳ lúc nào.
        this.createBot('A', 3);
        this.createBot('B', 3);
        this.createBot('B', 3);
        this.createBot('B', 3);
        this.startLoop();
        this.emit({
          t: 'joined',
          id: this.humanId,
          token: 'offline-local',
          pin: 'SOLO',
          host: 1,
          weapons: LOCAL_WEAPONS,
          gear: LOCAL_GEAR,
          settings: { ...this.settings },
          maps: listOfflineMaps(this.maps),
          interpMs: OFFLINE_CFG.INTERP_DELAY_MS,
          mapLights: { ...this.mapLightStates },
        });
        this.sendInfo();
        break;
      }
      case 'offline_preset':
        this.applyPreset(m.preset);
        break;
      case 'balance':
        if (this.phase === 'lobby') {
          let cA = 0; let cB = 0;
          for (const pl of this.players.values()) {
            if (cA <= cB) { pl.team = 'A'; cA++; } else { pl.team = 'B'; cB++; }
          }
          this.sendInfo();
        }
        break;
      case 'training_cfg':
        if (typeof m.strafe === 'boolean') this.training.strafe = m.strafe;
        if (m.reset) {
          this.training.shots = 0; this.training.hits = 0; this.training.headshots = 0; this.training.kills = 0; this.training.damage = 0;
        }
        this.emit({ t: 'training_stat', ...this.training });
        break;
      case 'team':
        if (me && this.phase === 'lobby' && (m.team === 'A' || m.team === 'B') && me.team !== m.team && this.teamCount(m.team) < OFFLINE_CFG.MAX_PER_TEAM) {
          me.team = m.team;
          this.sendInfo();
        }
        break;
      case 'addbot':
        if (this.phase === 'lobby' && (m.team === 'A' || m.team === 'B')) {
          if (!this.createBot(m.team, m.level)) this.emit({ t: 'err', msg: 'Đội đã đủ người.' });
          else this.sendInfo();
        }
        break;
      case 'removebot':
        if (this.phase === 'lobby' && this.players.has(m.id) && this.players.get(m.id).isBot) {
          this.players.delete(m.id);
          this.sendInfo();
        }
        break;
      case 'moveto':
        if (this.phase === 'lobby') {
          const target = this.players.get(m.id);
          if (target && (m.team === 'A' || m.team === 'B') && target.team !== m.team && this.teamCount(m.team) < OFFLINE_CFG.MAX_PER_TEAM) {
            target.team = m.team;
            this.sendInfo();
          }
        }
        break;
      case 'settings':
        if (this.phase === 'lobby') {
          if (typeof m.economy === 'boolean') this.settings.economy = m.economy;
          if (Number.isInteger(m.rounds) && m.rounds >= 3 && m.rounds <= 16) this.settings.rounds = m.rounds;
          if (Number.isInteger(m.roundSec) && m.roundSec >= 60 && m.roundSec <= 600) this.settings.roundSec = m.roundSec;
          if (typeof m.mode === 'string' && ['competitive', 'casual', 'tdm', 'gungame', 'training', 'custom'].includes(m.mode)) {
            this.settings.mode = m.mode;
            if (m.mode === 'gungame') this.settings.economy = false;
            if (m.mode === 'training') {
              this.settings.economy = true;
              for (const [id, pl] of [...this.players.entries()]) if (pl.isBot) this.players.delete(id);
              const myTeam = me ? me.team : 'A';
              const enemyTeam = myTeam === 'A' ? 'B' : 'A';
              for (let i = 0; i < 4; i++) {
                const b = this.createBot(enemyTeam, 1);
                if (b) b.name = `Mục tiêu ${i + 1}`;
              }
            }
          }
          if (Number.isInteger(m.tdmTarget) && m.tdmTarget >= 10 && m.tdmTarget <= 100) this.settings.tdmTarget = m.tdmTarget;
          if (typeof m.map === 'string' && m.map !== this.settings.map) {
            this.map = new LocalGameMap(this.getMapData(m.map));
            this.settings.map = this.map.id;
            this.mapLightStates = {};
            this.mapDoorStates = {};
            this.mapBrokenDoors = {};
            this.mapDoorHealth = {};
            for (const pl of this.players.values()) pl.ladderId = null;
          }
          this.sendInfo();
        }
        break;
      case 'start':
        if (this.phase === 'lobby') this.startMatch(now);
        break;
      case 'move':
        this.applyPose(me, m, now);
        break;
      case 'shoot':
        this.applyPose(me, m, now);
        this.handleShoot(me, now);
        break;
      case 'reload':
        this.startReload(me, now);
        break;
      case 'weapon':
        if (typeof m.w === 'string') this.switchWeapon(me, m.w, now);
        break;
      case 'scope':
        if (me) me.scoped = !!(m.on && me.alive && LOCAL_WEAPONS[me.weapon] && (LOCAL_WEAPONS[me.weapon].scope || LOCAL_WEAPONS[me.weapon].ads) && !me.reloadEnd);
        break;
      case 'buy': {
        const err = typeof m.item === 'string' ? this.buy(me, m.item, now) : 'Vật phẩm không hợp lệ.';
        if (err) this.emit({ t: 'buyerr', msg: err });
        break;
      }
      case 'throw':
        this.applyPose(me, m, now);
        this.handleThrow(me, m.kind, now);
        break;
      case 'maplight':
        this.toggleMapLight(me, m.id);
        break;
      case 'mapdoor':
        this.toggleMapDoor(me, m.id);
        break;
      case 'ladder_attach':
        this.handleLadderAttach(me, m.id);
        break;
      case 'ladder_exit':
        this.handleLadderExit(me, m);
        break;
      case 'ladder_detach':
        this.handleLadderDetach(me);
        break;
      case 'leave':
        this.stop();
        break;
      default:
        break;
    }
  }

  handleLadderAttach(p, ladderId) {
    if (!p || !p.alive || this.phase === 'lobby' || this.phase === 'freeze') {
      if (p) this.emitTo(p, { t: 'ladder_res', action: 'attach', ok: false, msg: 'Chưa thể bám thang lúc này.' });
      return false;
    }
    const cand = findAttachCandidate(this.map.data, p.x, p.y, p.z);
    if (!cand || (typeof ladderId === 'string' && ladderId && cand.ladder.id !== ladderId)) {
      this.emitTo(p, { t: 'ladder_res', action: 'attach', ok: false, msg: 'Hãy đứng gần chân thang hoặc cửa ra.' });
      return false;
    }
    if (this.map.insideWall(cand.ladder.climbX, cand.attachY, cand.ladder.climbZ, false)) {
      this.emitTo(p, { t: 'ladder_res', action: 'attach', ok: false, msg: 'Không thể bám thang tại vị trí này.' });
      return false;
    }
    p.ladderId = cand.ladder.id;
    p.x = cand.ladder.climbX;
    p.y = cand.attachY;
    p.z = cand.ladder.climbZ;
    p.vx = 0; p.vy = 0; p.vz = 0;
    p.crouch = false;
    p.airborne = false;
    this.emitTo(p, { t: 'ladder_res', action: 'attach', ok: true, id: cand.ladder.id, x: p.x, y: p.y, z: p.z });
    return true;
  }

  handleLadderExit(p, m) {
    if (!p || !p.alive || !p.ladderId) return false;
    const ladder = getLadderById(this.map.data, p.ladderId);
    if (!ladder) {
      p.ladderId = null;
      return false;
    }
    const wantGround = !!(m && m.ground) || (Math.abs(p.y - ladder.minY) <= 0.65 && !(m && typeof m.stopY === 'number' && m.stopY > ladder.minY + 0.5));
    if (wantGround) {
      if (Math.abs(p.y - ladder.minY) > 0.85) {
        this.emitTo(p, { t: 'ladder_res', action: 'exit', ok: false, reason: 'height', msg: 'Hãy leo xuống chân thang để rời thang.' });
        return false;
      }
      const fp = ladder.footPos || [ladder.climbX, ladder.minY, ladder.climbZ];
      if (this.map.insideWall(fp[0], fp[1], fp[2], false)) {
        this.emitTo(p, { t: 'ladder_res', action: 'exit', ok: false, reason: 'blocked', msg: 'Chân thang đang bị chắn.' });
        return false;
      }
      p.ladderId = null;
      p.x = fp[0]; p.y = fp[1]; p.z = fp[2];
      p.vx = 0; p.vy = 0; p.vz = 0;
      p.airborne = false;
      this.emitTo(p, { t: 'ladder_res', action: 'exit', ok: true, id: ladder.id, ground: 1, x: p.x, y: p.y, z: p.z });
      return true;
    }

    const queryY = m && typeof m.stopY === 'number' ? m.stopY : p.y;
    const isDrop = !!(m && m.drop && ladder.allowDrop);
    const maxDy = isDrop ? 3.65 : 0.92;
    if (p.y < queryY - 0.92 || p.y > queryY + maxDy) {
      this.emitTo(p, { t: 'ladder_res', action: 'exit', ok: false, reason: 'no_stop', msg: 'Hãy leo tới ngang ban công hoặc cửa sổ để bước ra.' });
      return false;
    }
    const stop = findStepOutStop(ladder, queryY);
    if (!stop) {
      this.emitTo(p, { t: 'ladder_res', action: 'exit', ok: false, reason: 'no_stop', msg: 'Chưa tới ban công, cửa sổ hoặc sân thượng.' });
      return false;
    }
    if (isLandingOccupied(stop, p.id, this.players.values())) {
      this.emitTo(p, { t: 'ladder_res', action: 'exit', ok: false, reason: 'occupied', msg: 'Sàn nghỉ đang có người' });
      return false;
    }
    const wantCrouch = !!(stop.crouchOnExit || (m && m.crouch));
    if (this.map.insideWall(stop.exitPos[0], stop.exitPos[1], stop.exitPos[2], wantCrouch)) {
      this.emitTo(p, { t: 'ladder_res', action: 'exit', ok: false, reason: 'blocked', msg: 'Lối ra bị chắn' });
      return false;
    }
    p.ladderId = null;
    p.x = stop.exitPos[0]; p.y = stop.exitPos[1]; p.z = stop.exitPos[2];
    if (typeof stop.exitYaw === 'number') p.yaw = stop.exitYaw;
    p.vx = 0; p.vy = 0; p.vz = 0;
    p.crouch = wantCrouch;
    p.airborne = false;
    this.emitTo(p, {
      t: 'ladder_res',
      action: 'exit',
      ok: true,
      id: ladder.id,
      floorId: stop.floorId,
      x: p.x,
      y: p.y,
      z: p.z,
      yaw: p.yaw,
      crouch: wantCrouch ? 1 : 0,
    });
    return true;
  }

  handleLadderDetach(p) {
    if (!p || !p.ladderId) return false;
    const ladder = getLadderById(this.map.data, p.ladderId);
    if (!ladder || Math.abs(p.y - ladder.minY) > 0.9) {
      if (p) p.ladderId = null;
      return false;
    }
    const fp = ladder.footPos || [ladder.climbX, ladder.minY, ladder.climbZ];
    p.ladderId = null;
    p.x = fp[0]; p.y = fp[1]; p.z = fp[2];
    p.vx = 0; p.vy = 0; p.vz = 0;
    p.airborne = false;
    return true;
  }

  applyPose(p, m, now) {
    if (!p || !p.alive || typeof m.x !== 'number') return;
    const dt = p.lastMoveAt ? Math.max(0.005, (now - p.lastMoveAt) / 1000) : 0.033;
    if (p.ladderId) {
      const ladder = getLadderById(this.map.data, p.ladderId);
      if (ladder) {
        const ny = Math.max(ladder.minY, Math.min(ladder.maxY, m.y || 0));
        p.vy = (ny - p.y) / dt;
        p.vx = 0; p.vz = 0;
        p.speed = Math.abs(p.vy);
        p.x = ladder.climbX; p.y = ny; p.z = ladder.climbZ;
        if (typeof m.yaw === 'number') p.yaw = m.yaw;
        if (typeof m.pitch === 'number') p.pitch = Math.max(-1.55, Math.min(1.55, m.pitch));
        p.crouch = false;
        if (m.fl !== undefined) p.flashlight = m.fl === 1 || m.fl === true;
        p.airborne = false;
        p.lastMoveAt = now;
        return;
      }
      p.ladderId = null;
    }
    const lim = this.map.bounds + 0.5;
    const nx = Math.max(-lim, Math.min(lim, m.x));
    const ny = Math.max(0, Math.min(45, m.y || 0));
    const nz = Math.max(-lim, Math.min(lim, m.z));
    p.vx = (nx - p.x) / dt;
    p.vy = (ny - p.y) / dt;
    p.vz = (nz - p.z) / dt;
    p.speed = Math.min(9, Math.hypot(nx - p.x, nz - p.z) / dt);
    p.x = nx; p.y = ny; p.z = nz;
    if (typeof m.yaw === 'number') p.yaw = m.yaw;
    if (typeof m.pitch === 'number') p.pitch = Math.max(-1.55, Math.min(1.55, m.pitch));
    p.crouch = !!m.c;
    if (m.fl !== undefined) p.flashlight = m.fl === 1 || m.fl === true;
    p.airborne = ny > 0.08;
    if (p.airborne) p.airUntil = now + 120;
    p.lastMoveAt = now;
  }

  startMatch(now) {
    const mode = this.settings.mode || 'competitive';
    this.phase = 'lobby';
    this.round = 0;
    this.score = { A: 0, B: 0 };
    this.lastWinner = null;
    this.matchWinner = null;
    this.winStreak = { A: 0, B: 0 };
    this.lossStreak = { A: 0, B: 0 };
    this.training.shots = 0; this.training.hits = 0; this.training.headshots = 0; this.training.kills = 0; this.training.damage = 0;
    const startCash = mode === 'training' ? OFFLINE_CFG.MAX_MONEY : (mode === 'tdm' ? 4000 : (mode === 'casual' ? 1200 : OFFLINE_CFG.START_MONEY));
    for (const p of this.players.values()) {
      p.kills = 0; p.deaths = 0; p.assists = 0; p.ggTier = 0; p.respawnAt = 0;
      p.money = startCash;
      p.alive = false;
    }
    navFor(this.map);
    this.startRound(now);
  }

  pickTrainingSpawn(idx) {
    const nav = navFor(this.map);
    const sA = this.map.spawn('A', 0);
    const dirX = -Math.sin(sA.yaw || 0);
    const dirZ = -Math.cos(sA.yaw || 0);
    const sideX = Math.cos(sA.yaw || 0);
    const sideZ = -Math.sin(sA.yaw || 0);
    const dist = 11 + (idx % 4) * 3.5;
    const lat = ((idx % 4) - 1.5) * 3.6;
    const candX = sA.x + dirX * dist + sideX * lat;
    const candZ = sA.z + dirZ * dist + sideZ * lat;
    if (nav.freeAt(candX, candZ, 0, 1.5)) {
      return { x: candX, y: supportHeightAt(this.map, candX, candZ, 0), z: candZ, yaw: (sA.yaw || 0) + Math.PI };
    }
    const rf = nav.randomFree();
    return { x: rf.x, y: rf.y || 0, z: rf.z, yaw: 0 };
  }

  startRound(now) {
    const mode = this.settings.mode || 'competitive';
    this.round++;
    const freezeMs = (mode === 'training' || mode === 'tdm' || mode === 'gungame') ? (mode === 'training' ? 0 : 2500) : OFFLINE_CFG.FREEZE_MS;
    this.phase = (this.oneSided() || freezeMs === 0) ? 'live' : 'freeze';
    const roundMs = Number.isInteger(this.settings.roundSec) ? this.settings.roundSec * 1000 : OFFLINE_CFG.ROUND_MS;
    this.phaseEnd = now + (this.phase === 'live' ? (mode === 'training' ? 3600000 : roundMs) : freezeMs);
    if (this.phase === 'live') this.liveStartedAt = now;
    this.lastWinner = null;
    this.grenades = [];
    this.smokes = [];
    const idx = { A: 0, B: 0 };
    for (const p of this.players.values()) {
      const s = (mode === 'training' && p.isBot)
        ? this.pickTrainingSpawn(idx[p.team]++)
        : this.map.spawn(p.team, idx[p.team]++);
      const keep = this.round > 1 && p.alive && mode !== 'gungame';
      const ggW = mode === 'gungame' ? GUNGAME_LADDER[Math.min(p.ggTier || 0, GUNGAME_LADDER.length - 1)] : null;
      p.spawn(s, now, keep, !this.settings.economy, { mode, gungameWeapon: ggW });
      if (mode === 'training' && !p.isBot) {
        p.money = OFFLINE_CFG.MAX_MONEY;
      }
      if (p.ai) p.ai.reset();
      this.emitTo(p, { t: 'spawn', x: s.x, y: s.y, z: s.z, yaw: s.yaw });
      this.sendSelf(p);
    }
    this.broadcastRound(now);
    this.sendInfo();
    if (mode === 'training') this.emit({ t: 'training_stat', ...this.training });
  }

  endRound(winner, now, reason = 'elim') {
    const mode = this.settings.mode || 'competitive';
    this.lastWinner = winner;
    if (winner && mode !== 'tdm' && mode !== 'gungame') this.score[winner]++;
    this.payRound(winner);
    const reachedTarget = winner && ((mode === 'tdm' || mode === 'gungame')
      ? (reason === 'gungame' || reason === 'tdm_target' || reason === 'time')
      : this.score[winner] >= this.settings.rounds);
    if (reachedTarget) {
      this.phase = 'matchEnd';
      this.matchWinner = winner;
      this.phaseEnd = now + OFFLINE_CFG.MATCH_END_MS;
    } else {
      this.phase = 'roundEnd';
      this.phaseEnd = now + OFFLINE_CFG.ROUND_END_MS;
    }
    this.broadcastRound(now);
    this.sendInfo();
  }

  payRound(winner) {
    const mode = this.settings.mode || 'competitive';
    if (!this.settings.economy || this.oneSided() || mode === 'tdm' || mode === 'gungame' || mode === 'training') return;
    const other = (t) => (t === 'A' ? 'B' : 'A');
    const casualScale = mode === 'casual' ? 1.15 : 1;
    if (winner) {
      this.winStreak[winner]++;
      this.lossStreak[winner] = 0;
      this.winStreak[other(winner)] = 0;
      this.lossStreak[other(winner)] = Math.min(this.lossStreak[other(winner)] + 1, OFFLINE_CFG.LOSS_MAX_STREAK);
    }
    for (const p of this.players.values()) {
      let amount;
      let kind;
      if (winner === p.team) {
        const bonusRounds = Math.min(this.winStreak[p.team] - 1, OFFLINE_CFG.WIN_STREAK_MAX);
        amount = Math.round((OFFLINE_CFG.WIN_BONUS + OFFLINE_CFG.WIN_STREAK_STEP * bonusRounds) * casualScale);
        kind = 'win';
      } else {
        const ls = winner ? this.lossStreak[p.team] : 1;
        amount = Math.round((OFFLINE_CFG.LOSS_BASE + OFFLINE_CFG.LOSS_STEP * Math.max(0, ls - 1)) * casualScale);
        kind = 'loss';
      }
      p.addMoney(amount);
      this.emitTo(p, { t: 'reward', amount, kind, streak: kind === 'win' ? this.winStreak[p.team] : this.lossStreak[p.team] });
      this.sendSelf(p);
    }
  }

  checkElimination(now) {
    const mode = this.settings.mode || 'competitive';
    if (mode === 'tdm' || mode === 'gungame' || mode === 'training') return;
    if (this.phase !== 'live' || this.oneSided()) return;
    const a = this.aliveCount('A');
    const b = this.aliveCount('B');
    if (a === 0 || b === 0) this.endRound(a > 0 ? 'A' : b > 0 ? 'B' : null, now);
  }

  startReload(p, now) {
    if (!p) return false;
    const w = LOCAL_WEAPONS[p.weapon];
    if (!w || w.cat === 'melee') return false;
    const a = p.ammo[w.id];
    if (!p.alive || p.reloadEnd || a.mag >= w.mag || a.reserve <= 0) return false;
    p.reloadEnd = now + w.reloadMs;
    p.scoped = false;
    this.sendSelf(p);
    return true;
  }

  finishReload(p) {
    const w = LOCAL_WEAPONS[p.weapon];
    const a = p.ammo[w.id];
    const take = Math.min(w.mag - a.mag, a.reserve);
    a.mag += take;
    a.reserve -= take;
    p.reloadEnd = 0;
    this.sendSelf(p);
  }

  switchWeapon(p, id, now) {
    if (!p || !p.alive || !LOCAL_WEAPONS[id] || id === p.weapon || !p.owned.includes(id)) return;
    p.weapon = id;
    p.scoped = false;
    p.reloadEnd = 0;
    p.nextShot = now + 250;
    p.spray = 0;
    this.sendSelf(p);
  }

  buy(p, item, now) {
    if (!p) return 'Lỗi người chơi.';
    const mode = this.settings.mode || 'competitive';
    if (!this.settings.economy) return 'Chế độ này không dùng tiền.';
    if (mode === 'gungame') return 'Chế độ Gun Game tự nâng cấp vũ khí.';
    const liveStart = this.liveStartedAt || 0;
    const canBuy = mode === 'training' || mode === 'tdm' || this.oneSided() || this.phase === 'freeze' || (this.phase === 'live' && now - liveStart < OFFLINE_CFG.BUY_LIVE_MS);
    if (!canBuy) return 'Đã hết thời gian mua đồ.';
    if (!p.alive) return 'Bạn đã bị hạ, không mua được.';
    if (LOCAL_WEAPONS[item]) {
      const w = LOCAL_WEAPONS[item];
      if (p.owned.includes(item)) return 'Bạn đã có súng này.';
      if (w.price <= 0) return 'Súng này có sẵn.';
      if (mode !== 'training' && p.money < w.price) return 'Không đủ tiền.';
      if (mode !== 'training') p.money -= w.price;
      p.owned = p.owned.filter((id) => LOCAL_WEAPONS[id].cat !== w.cat);
      p.owned.push(item);
      p.ammo[item] = { mag: w.mag, reserve: w.reserve };
      p.weapon = item;
      p.reloadEnd = 0;
      p.nextShot = now + 400;
      p.spray = 0;
    } else if (LOCAL_GEAR[item]) {
      const g = LOCAL_GEAR[item];
      if (g.type === 'armor' && p.armor >= 100) return 'Bạn đã có đủ giáp.';
      if (g.type === 'nade' && p.nades[item] >= g.max) return 'Bạn đã mang tối đa loại này.';
      if (mode !== 'training' && p.money < g.price) return 'Không đủ tiền.';
      if (mode !== 'training') p.money -= g.price;
      if (g.type === 'armor') p.armor = 100;
      else p.nades[item]++;
    } else return 'Vật phẩm không tồn tại.';
    this.emitTo(p, { t: 'bought', item });
    this.sendSelf(p);
    return null;
  }

  applyDamage(shooter, victim, dmg, head, w, now) {
    if (!victim.alive) return;
    if (victim.spawnProtectUntil && now < victim.spawnProtectUntil) return;
    if (victim.armor > 0) {
      const absorbed = Math.min(victim.armor, Math.round(dmg * 0.5));
      victim.armor -= absorbed;
      dmg -= absorbed;
    }
    victim.hp = Math.max(0, victim.hp - dmg);
    if (victim.ai && victim.hp > 0 && this.settings.mode !== 'training') victim.ai.onHit(shooter, now);
    const killed = victim.hp <= 0;
    if (this.settings.mode === 'training' && shooter && shooter.id === this.humanId) {
      this.training.hits++;
      if (head) this.training.headshots++;
      this.training.damage += dmg;
      if (killed) this.training.kills++;
      this.emit({ t: 'training_stat', ...this.training });
    }
    this.emitTo(shooter, { t: 'hit', v: victim.id, dmg, head: head ? 1 : 0, kill: killed ? 1 : 0 });
    if (!killed) this.emit({ t: 'flinch', v: victim.id, k: shooter.id, head: head ? 1 : 0 });
    this.emitTo(victim, { t: 'hurt', from: shooter.id, hp: victim.hp, fx: r2(shooter.x), fz: r2(shooter.z) });
    if (killed) {
      victim.alive = false;
      victim.hp = 0;
      victim.reloadEnd = 0;
      victim.deaths++;
      if (shooter !== victim) {
        shooter.kills++;
        if (this.settings.economy && this.settings.mode !== 'training') shooter.addMoney(w.reward || 300);
      }
      this.emit({ t: 'kill', k: shooter.id, v: victim.id, w: w.id, head: head ? 1 : 0 });
      this.sendSelf(victim);
      this.sendInfo();

      if (this.phase === 'live') {
        const mode = this.settings.mode || 'competitive';
        if (mode === 'training') {
          victim.respawnAt = now + 1100;
        } else if (mode === 'tdm') {
          if (shooter !== victim && shooter.team && shooter.team !== victim.team) this.score[shooter.team]++;
          victim.respawnAt = now + 2200;
          const tgt = this.settings.tdmTarget || 25;
          if (!this.oneSided() && this.score[shooter.team] >= tgt) this.endRound(shooter.team, now, 'tdm_target');
          else this.broadcastRound(now);
        } else if (mode === 'gungame') {
          victim.respawnAt = now + 1800;
          if (shooter !== victim && shooter.team && shooter.team !== victim.team) {
            const curW = GUNGAME_LADDER[Math.min(shooter.ggTier, GUNGAME_LADDER.length - 1)];
            if (w && (w.id === curW || w.id === 'frag')) {
              shooter.ggTier++;
              this.score[shooter.team] = Math.max(this.score[shooter.team], shooter.ggTier);
              if (shooter.ggTier >= GUNGAME_LADDER.length) {
                this.endRound(shooter.team, now, 'gungame');
                return;
              }
              const nextW = GUNGAME_LADDER[shooter.ggTier];
              shooter.owned = nextW === 'knife' ? ['knife'] : [nextW, 'knife'];
              shooter.ammo = freshAmmo();
              this.switchWeapon(shooter, nextW, now);
            }
          }
          this.broadcastRound(now);
        } else {
          this.checkElimination(now);
        }
      }
    } else {
      this.sendSelf(victim);
    }
  }

  handleShoot(shooter, now) {
    if (!shooter || !shooter.alive || this.phase !== 'live') return;
    const w = LOCAL_WEAPONS[shooter.weapon];
    const a = shooter.ammo[w.id];
    const isMelee = w.cat === 'melee';
    if (!shooter.owned.includes(shooter.weapon) || shooter.reloadEnd || now < shooter.nextShot - 30) return;
    if (!isMelee) {
      if (a.mag <= 0) {
        if (a.reserve > 0) this.startReload(shooter, now);
        else if (shooter.weapon !== 'knife' && shooter.owned.includes('knife')) this.switchWeapon(shooter, 'knife', now);
        return;
      }
      a.mag--;
    }
    shooter.nextShot = Math.max(shooter.nextShot, now - 30) + w.interval;

    const idle = shooter.lastShotAt ? now - shooter.lastShotAt : 1e9;
    shooter.spray = Math.max(0, shooter.spray - idle / (w.interval * 3));
    const sprayNow = Math.min(shooter.spray, w.sprayMax);
    shooter.spray = Math.min(sprayNow + 1, w.sprayMax);
    shooter.lastShotAt = now;

    const moveFactor = Math.min(shooter.speed / 5.6, 1.2);
    const airborne = now < shooter.airUntil;
    const spread = computeSpread(w, moveFactor, airborne, sprayNow, shooter.scoped);

    const origin = [shooter.x, shooter.y + (shooter.crouch ? OFFLINE_CFG.CROUCH_EYE_HEIGHT : OFFLINE_CFG.EYE_HEIGHT), shooter.z];
    const baseDir = dirFromAngles(shooter.yaw, shooter.pitch);
    const targets = [];
    for (const p of this.players.values()) {
      if (!p.alive || p.team === shooter.team) continue;
      targets.push({ ref: p, x: p.x, y: p.y, z: p.z, crouch: !!p.crouch });
    }

    const damage = new Map();
    let firstEnd = null;
    let firstHit = false;
    let firstWalls = 0;
    for (let i = 0; i < w.pellets; i++) {
      const dir = applySpread(baseDir, spread);
      let r = traceRayPen(origin, dir, w.range, targets, w.pen, this.map);
      const doorHit = this.map.rayDoor(origin, dir, w.range);
      if (doorHit && doorHit.t <= r.t + 1e-5 && (!r.hit || doorHit.t < r.hit.t)) {
        this.damageMapDoor(doorHit.id, w.doorDamage || w.damage || 20, shooter);
        r = { t: doorHit.t, hit: null, mul: 1, walls: 0 };
      }
      if (i === 0) {
        firstEnd = [origin[0] + dir[0] * r.t, origin[1] + dir[1] * r.t, origin[2] + dir[2] * r.t];
        firstHit = !!r.hit;
        firstWalls = r.walls || 0;
      }
      if (r.hit) {
        const rec = damage.get(r.hit.ref) || { dmg: 0, head: false };
        rec.dmg += w.damage * (r.hit.head ? w.headMul : 1) * r.mul;
        rec.head = rec.head || r.hit.head;
        damage.set(r.hit.ref, rec);
      }
    }

    if (this.settings.mode === 'training' && shooter.id === this.humanId) {
      this.training.shots++;
      this.emit({ t: 'training_stat', ...this.training });
    }
    this.emit({ t: 'shot', id: shooter.id, w: w.id, from: origin.map(r2), to: firstEnd.map(r2), h: firstHit ? 1 : 0, wb: firstWalls > 0 ? 1 : 0 });
    for (const [victim, rec] of damage) if (victim.alive) this.applyDamage(shooter, victim, Math.round(rec.dmg), rec.head, w, now);
    if (this.settings.mode === 'training' && shooter.id === this.humanId && !isMelee && a.reserve < w.reserve) {
      a.reserve = w.reserve;
    }
    this.sendSelf(shooter);
    if (!isMelee && a.mag === 0 && shooter.alive) {
      if (a.reserve > 0) this.startReload(shooter, now);
      else if (shooter.weapon !== 'knife' && shooter.owned.includes('knife')) this.switchWeapon(shooter, 'knife', now);
    }
  }

  handleThrow(p, kind, now) {
    if (!p || !p.alive || this.phase !== 'live') return;
    if ((kind !== 'frag' && kind !== 'smoke') || !(p.nades[kind] > 0) || now < (p.nextThrow || 0)) return;
    p.nades[kind]--;
    p.nextThrow = now + 500;
    const dir = dirFromAngles(p.yaw, p.pitch);
    const origin = [p.x + dir[0] * 0.5, p.y + (p.crouch ? OFFLINE_CFG.CROUCH_EYE_HEIGHT : OFFLINE_CFG.EYE_HEIGHT) - 0.1 + dir[1] * 0.5, p.z + dir[2] * 0.5];
    const mv = Math.max(-4, Math.min(4, (p.vy || 0) * OFFLINE_CFG.THROW_MOM_V));
    const vel = [dir[0] * OFFLINE_CFG.GRENADE_SPEED + (p.vx || 0) * OFFLINE_CFG.THROW_MOM_H, dir[1] * OFFLINE_CFG.GRENADE_SPEED + 3 + mv, dir[2] * OFFLINE_CFG.GRENADE_SPEED + (p.vz || 0) * OFFLINE_CFG.THROW_MOM_H];
    this.grenades.push(new LocalGrenade(this.nextGrenadeId++, kind, p, origin, vel, now));
    this.emit({ t: 'throw', id: p.id, kind });
    this.sendSelf(p);
  }

  toggleMapLight(p, id) {
    if (!p || !p.alive || typeof id !== 'string') return;
    const room = (this.map.data.roomLights || []).find((r) => r.id === id);
    if (!room) return;
    const sw = room.switch;
    const dy = Math.abs((p.y + 1.2) - sw[1]);
    if (dy > 2.4 || Math.hypot(p.x - sw[0], p.z - sw[2]) > (room.radius || 2.2) + 0.25) return;
    const on = !(this.mapLightStates[id] !== undefined ? this.mapLightStates[id] : room.on !== false);
    this.mapLightStates[id] = on;
    this.emit({ t: 'maplight', id, on: on ? 1 : 0 });
  }

  toggleMapDoor(p, id) {
    if (!p || !p.alive || this.map.id !== 'mansion' || typeof id !== 'string') return;
    const door = (this.map.data.doors || []).find((d) => d.id === id);
    if (!door || this.mapBrokenDoors[id]) return;
    if (Math.hypot(p.x - door.p[0], p.z - door.p[2]) > (door.radius || 2.2) + 0.25) return;
    const open = !(this.mapDoorStates[id] === true);
    this.mapDoorStates[id] = open;
    this.map.doorStates[id] = open;
    this.emit({ t: 'mapdoor', id, open: open ? 1 : 0 });
  }

  damageMapDoor(id, damage, shooter) {
    if (this.map.id !== 'mansion' || typeof id !== 'string' || !(damage > 0)) return;
    const door = (this.map.data.doors || []).find((d) => d.id === id && d.breakable !== false);
    if (!door || this.mapBrokenDoors[id]) return;
    const maxHp = Number.isFinite(door.hp) ? Math.max(1, door.hp) : 150;
    const hp = this.mapDoorHealth[id] === undefined ? maxHp : this.mapDoorHealth[id];
    const nextHp = Math.max(0, hp - Math.max(1, damage));
    this.mapDoorHealth[id] = nextHp;
    if (nextHp <= 0) {
      this.mapBrokenDoors[id] = true;
      this.mapDoorStates[id] = true;
      this.map.doorBroken[id] = true;
      this.map.doorStates[id] = true;
      this.emit({ t: 'mapdoor', id, open: 1, broken: 1, by: shooter ? shooter.id : 0 });
    } else {
      this.emit({ t: 'mapdoorhit', id, hp: nextHp, maxHp, by: shooter ? shooter.id : 0 });
    }
  }

  botBuy(p, now) {
    if (!this.settings.economy) return;
    const lv = p.ai.level;
    const tryBuy = (id) => this.buy(p, id, now) === null;
    const pick = (ids) => ids.find((id) => LOCAL_WEAPONS[id] && p.money >= LOCAL_WEAPONS[id].price && !p.owned.includes(id));
    const hasPrimary = p.owned.some((id) => LOCAL_WEAPONS[id] && LOCAL_WEAPONS[id].cat === 'primary');
    if (lv === 1) {
      const w = pick(Math.random() < 0.5 ? ['deagle', 'smg'] : ['shotgun', 'deagle']);
      if (w && Math.random() < 0.7) tryBuy(w);
    } else if (lv === 2) {
      if (!hasPrimary) { const w = pick(['ak', 'shotgun', 'smg']); if (w) tryBuy(w); }
      else if (p.money >= 650 && Math.random() < 0.5) tryBuy('deagle');
    } else {
      const prefs = lv === 3 ? ['ak', 'rifle', 'smg'] : lv === 4 ? (Math.random() < 0.25 ? ['sniper', 'ak', 'rifle', 'smg'] : ['ak', 'rifle', 'smg']) : (Math.random() < 0.3 ? ['sniper', 'ak', 'rifle', 'lmg', 'smg'] : ['ak', 'rifle', 'smg']);
      if (!hasPrimary) { const w = pick(prefs); if (w) tryBuy(w); }
      if (p.money >= 650 && p.armor < 100) tryBuy('armor');
      if (lv >= 3 && p.money >= 300 && p.nades.frag < 1) tryBuy('frag');
      if (p.money >= 650 && !p.owned.includes('deagle') && lv >= 4) tryBuy('deagle');
    }
    p.ai.boughtRound = this.round;
  }

  smoked(a, b) {
    for (const z of this.smokes) {
      const dx = b[0] - a[0]; const dy = b[1] - a[1]; const dz = b[2] - a[2];
      const L2 = dx * dx + dy * dy + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((z.x - a[0]) * dx + (z.y + 1.2 - a[1]) * dy + (z.z - a[2]) * dz) / L2));
      const px = a[0] + dx * t - z.x; const py = a[1] + dy * t - (z.y + 1.2); const pz = a[2] + dz * t - z.z;
      if (px * px + py * py + pz * pz < 3.2 * 3.2) return true;
    }
    return false;
  }

  canSee(a, b) {
    const dx = b[0] - a[0]; const dy = b[1] - a[1]; const dz = b[2] - a[2];
    const len = Math.hypot(dx, dy, dz);
    if (len < 0.01) return true;
    if (this.map.rayBoxes(a, [dx / len, dy / len, dz / len], len) < len - 0.3) return false;
    return !this.smoked(a, b);
  }

  moveBotTo(p, tx, tz, speed, dt) {
    const dx = tx - p.x; const dz = tz - p.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.01) { p.speed = 0; return; }
    const step = Math.min(d, speed * dt);
    const ux = dx / d; const uz = dz / d;
    const nx = p.x + ux * step;
    const nz = p.z + uz * step;
    if (this.map.doorBoxes && this.map.doorBoxes.length) {
      const doorHit = this.map.rayDoor([p.x, p.y + 1.0, p.z], [ux, 0, uz], 1.35);
      if (doorHit && !this.map.doorStates[doorHit.id] && !this.map.doorBroken[doorHit.id]) {
        this.toggleMapDoor(p, doorHit.id);
      }
    }
    let moved = false;
    let curY = p.y;
    const yx = supportHeightAt(this.map, nx, p.z, curY);
    if (!this.map.insideWall(nx, yx, p.z)) {
      p.x = nx;
      if (yx >= curY - 0.50) curY = yx;
      moved = true;
    }
    const yz = supportHeightAt(this.map, p.x, nz, curY);
    if (!this.map.insideWall(p.x, yz, nz)) {
      p.z = nz;
      if (yz >= curY - 0.50) curY = yz;
      moved = true;
    }
    const ground = supportHeightAt(this.map, p.x, p.z, curY);
    if (curY - ground <= 0.50) {
      p.y = ground;
      p.vy = 0;
      p.airborne = false;
    } else {
      p.vy = (p.vy || 0) - 22 * dt;
      p.y = Math.max(ground, curY + p.vy * dt);
      p.airborne = p.y > ground + 0.08;
      if (!p.airborne) p.vy = 0;
    }
    p.speed = moved ? speed : 0;
  }

  thinkBot(p, now, dt) {
    const ai = p.ai; const L = ai.L;
    const w = LOCAL_WEAPONS[p.weapon];
    const eyeY = p.y + (p.crouch ? OFFLINE_CFG.CROUCH_EYE_HEIGHT : OFFLINE_CFG.EYE_HEIGHT);
    const eye = [p.x, eyeY, p.z];
    const nav = navFor(this.map);
    const RUN = 5.6;
    p.speed = 0;

    let best = null;
    let bd = 1e9;
    for (const e of this.players.values()) {
      if (!e.alive || e.team === p.team) continue;
      const dx = e.x - p.x; const dz = e.z - p.z;
      const d = Math.hypot(dx, dz);
      if (d > 90) continue;
      const bearing = Math.atan2(-dx, -dz);
      if (d >= 4 && Math.abs(angDiff(bearing, p.yaw)) >= L.fov) continue;
      if (!this.canSee(eye, [e.x, e.y + 1.1, e.z])) continue;
      if (d < bd) { bd = d; best = e; }
    }
    let enemy = null;
    if (best) {
      if (ai.target !== best.id) { ai.target = best.id; ai.seenAt = now; ai.aimHead = Math.random() < L.headP; }
      ai.lastKnown = { x: best.x, y: best.y || 0, z: best.z }; ai.lostAt = 0;
      enemy = best;
    } else if (ai.target) {
      if (!ai.lostAt) ai.lostAt = now;
      if (now - ai.lostAt > L.memory) { ai.target = null; ai.lastKnown = null; }
    }

    p.scoped = !!w.scope;
    const a = p.ammo[w.id];
    if (!p.reloadEnd) {
      if (a.mag === 0) {
        const sec = p.owned.find((id) => LOCAL_WEAPONS[id].cat === 'secondary' && p.ammo[id].mag > 0);
        if (enemy && sec && L.mode === 'peek' && sec !== p.weapon) this.switchWeapon(p, sec, now);
        else this.startReload(p, now);
      } else if (!enemy && a.mag < w.mag * 0.5) this.startReload(p, now);
    }

    let wantYaw = p.yaw; let wantPitch = 0; let aiming = false;
    if (enemy || (ai.lastKnown && L.prefire && w.pen >= 0.5 && ai.lostAt && now - ai.lostAt < 1500)) {
      const tx = enemy ? enemy.x : ai.lastKnown.x;
      const tz = enemy ? enemy.z : ai.lastKnown.z;
      const ty = enemy ? enemy.y : (ai.lastKnown.y || 0);
      const dx = tx - p.x; const dz = tz - p.z;
      const hd = Math.hypot(dx, dz);
      const aimY = ty + (ai.aimHead ? 1.55 : 1.05);
      wantYaw = Math.atan2(-dx, -dz);
      wantPitch = Math.atan2(aimY - eyeY, Math.max(hd, 0.1));
      aiming = true;
    }
    if (now > ai.noiseAt) { ai.noise = [gauss() * L.aimErr, gauss() * L.aimErr * 0.6]; ai.noiseAt = now + 280; }

    if (aiming) {
      const ty = Math.max(-L.turn * dt, Math.min(L.turn * dt, angDiff(wantYaw + ai.noise[0], p.yaw)));
      const tp = Math.max(-L.turn * dt, Math.min(L.turn * dt, wantPitch + ai.noise[1] - p.pitch));
      p.yaw += ty; p.pitch += tp;
      const err = Math.abs(angDiff(wantYaw, p.yaw)) + Math.abs(wantPitch - p.pitch);
      let shooting = false;
      if (now - ai.seenAt >= L.reaction && err < 0.05 + L.aimErr * 1.6 && (enemy || (L.prefire && w.pen >= 0.5))) {
        if (now >= ai.pauseUntil) {
          shooting = true;
          this.handleShoot(p, now);
          ai.burstLeft--;
          if (ai.burstLeft <= 0) { ai.pauseUntil = now + L.pause * 1000 * (0.6 + Math.random() * 0.8); ai.burstLeft = Math.max(2, Math.round(L.burst * (0.7 + Math.random() * 0.6))); }
        }
      }
      const sp = RUN * L.speed;
      if (L.mode === 'rush') {
        if (enemy) this.moveBotTo(p, enemy.x, enemy.z, sp, dt);
      } else if (L.mode === 'strafe' || !shooting) {
        if (now > ai.strafeAt) { ai.strafeDir = Math.random() < 0.5 ? -1 : 1; ai.strafeAt = now + 500 + Math.random() * 900; }
        const rx = Math.cos(p.yaw); const rz = -Math.sin(p.yaw);
        const sv = (L.mode === 'strafe' ? 0.6 : 0.45) * sp * ai.strafeDir;
        this.moveBotTo(p, p.x + rx * sv, p.z + rz * sv, Math.abs(sv), dt);
      }
      return;
    }

    if (now < ai.waitUntil) { p.pitch *= 0.9; return; }
    const hunting = ai.lastKnown && ai.lostAt && now - ai.lostAt < L.memory;
    if (hunting) {
      if (!ai.goal || Math.hypot(ai.goal.x - ai.lastKnown.x, ai.goal.z - ai.lastKnown.z) > 2) { ai.goal = { ...ai.lastKnown }; ai.path = null; }
    } else if (!ai.goal || Math.hypot(ai.goal.x - p.x, ai.goal.z - p.z) < 1.2) {
      if (ai.goal && Math.random() < 0.4 && L.mode !== 'rush') ai.waitUntil = now + 600 + Math.random() * 1800;
      const enemyTeam = p.team === 'A' ? 'B' : 'A';
      if (L.mode !== 'rush' && Math.random() < 0.6) {
        const sp = this.map.data.spawns[enemyTeam].points;
        const q = sp[Math.floor(Math.random() * sp.length)];
        const qy = q.length >= 3 ? q[1] : 0;
        const qz = q.length >= 3 ? q[2] : q[1];
        ai.goal = { x: q[0] + (Math.random() - 0.5) * 8, y: qy, z: qz + (Math.random() - 0.5) * 8 };
      } else ai.goal = nav.randomFree();
      ai.path = null;
    }
    if (ai.goal && (!ai.path || now > ai.repathAt)) {
      ai.path = nav.path(p.x, p.z, ai.goal.x, ai.goal.z, p.y, ai.goal.y !== undefined ? ai.goal.y : null);
      ai.pathIdx = 0; ai.repathAt = now + 2800;
      if (!ai.path) { ai.goal = null; return; }
    }
    if (ai.path && ai.pathIdx < ai.path.length) {
      const wp = ai.path[ai.pathIdx];
      const tol = ai.pathIdx < ai.path.length - 1 ? 0.42 : 0.7;
      if (Math.hypot(wp.x - p.x, wp.z - p.z) < tol && Math.abs((wp.y || 0) - p.y) < 0.65) { ai.pathIdx++; return; }
      const want = Math.atan2(-(wp.x - p.x), -(wp.z - p.z));
      const dy = Math.max(-L.turn * dt, Math.min(L.turn * dt, angDiff(want, p.yaw)));
      p.yaw += dy; p.pitch *= 0.9;
      this.moveBotTo(p, wp.x, wp.z, RUN * L.speed, dt);
      if (now > ai.stuckAt) {
        if (Math.hypot(p.x - ai.stuckX, p.z - ai.stuckZ) < 0.3) { ai.goal = null; ai.path = null; }
        ai.stuckAt = now + 1000; ai.stuckX = p.x; ai.stuckZ = p.z;
      }
    } else if (ai.path) { ai.goal = null; ai.path = null; }
  }

  updateGrenades(now, dt) {
    if (this.smokes.length) this.smokes = this.smokes.filter((z) => z.endAt > now);
    if (!this.grenades.length) return;
    for (const g of this.grenades) {
      g.step(dt, this.map);
      if (now >= g.explodeAt) {
        g.done = true;
        if (g.kind === 'smoke') {
          this.smokes.push({ id: g.id, x: g.x, y: g.y, z: g.z, endAt: now + OFFLINE_CFG.SMOKE_MS });
          this.emit({ t: 'smoke', id: g.id, p: [r2(g.x), r2(g.y), r2(g.z)], ms: OFFLINE_CFG.SMOKE_MS });
        } else {
          const pos = [g.x, g.y + 0.25, g.z];
          this.emit({ t: 'boom', kind: 'frag', p: [r2(g.x), r2(g.y), r2(g.z)] });
          for (const v of [...this.players.values()]) {
            if (!v.alive) continue;
            if (g.owner && v !== g.owner && v.team === g.owner.team) continue;
            const tgt = [v.x, v.y + 1.0, v.z];
            const d = Math.hypot(tgt[0] - pos[0], tgt[1] - pos[1], tgt[2] - pos[2]);
            if (d >= OFFLINE_CFG.FRAG_RADIUS) continue;
            const dir = [(tgt[0] - pos[0]) / (d || 1), (tgt[1] - pos[1]) / (d || 1), (tgt[2] - pos[2]) / (d || 1)];
            if (this.map.rayBoxes(pos, dir, d) < d - 0.25) continue;
            let dmg = OFFLINE_CFG.FRAG_DAMAGE * Math.pow(1 - d / OFFLINE_CFG.FRAG_RADIUS, 1.2);
            if (v === g.owner) dmg *= 0.6;
            dmg = Math.round(dmg);
            if (dmg >= 1) this.applyDamage(g.owner || v, v, dmg, false, FRAG_WEAPON, now);
          }
        }
      }
    }
    this.grenades = this.grenades.filter((g) => !g.done);
  }

  tick(now) {
    const dt = Math.min(0.1, Math.max(0.005, (now - this.lastTick) / 1000));
    this.lastTick = now;

    for (const p of this.players.values()) {
      if (p.reloadEnd && now >= p.reloadEnd) this.finishReload(p);
    }

    switch (this.phase) {
      case 'freeze':
        if (now >= this.phaseEnd) {
          this.phase = 'live';
          this.liveStartedAt = now;
          const roundMs = Number.isInteger(this.settings.roundSec) ? this.settings.roundSec * 1000 : OFFLINE_CFG.ROUND_MS;
          this.phaseEnd = now + roundMs;
          this.broadcastRound(now);
        }
        break;
      case 'live':
        if (now >= this.phaseEnd) {
          const a = this.aliveCount('A');
          const b = this.aliveCount('B');
          this.endRound(this.oneSided() ? null : a > b ? 'A' : b > a ? 'B' : null, now);
        }
        break;
      case 'roundEnd':
        if (now >= this.phaseEnd) this.startRound(now);
        break;
      case 'matchEnd':
        if (now >= this.phaseEnd) {
          for (const p of this.players.values()) { p.alive = false; p.inRound = false; }
          this.phase = 'lobby';
          this.round = 0;
          this.sendInfo();
        }
        break;
      default:
        break;
    }

    if (this.phase !== 'lobby') {
      const mode = this.settings.mode || 'competitive';
      if (this.phase === 'live' && (mode === 'tdm' || mode === 'gungame' || mode === 'training')) {
        let respawned = false;
        for (const p of this.players.values()) {
          if (!p.alive && p.respawnAt && now >= p.respawnAt) {
            const s = (mode === 'training' && p.isBot)
              ? this.pickTrainingSpawn(p.id)
              : this.map.spawn(p.team, p.id);
            const ggW = mode === 'gungame' ? GUNGAME_LADDER[Math.min(p.ggTier || 0, GUNGAME_LADDER.length - 1)] : null;
            p.spawn(s, now, mode === 'tdm' && p.owned.length > 2, !this.settings.economy, { mode, gungameWeapon: ggW });
            if (p.ai) p.ai.reset();
            this.emitTo(p, { t: 'spawn', x: s.x, y: s.y, z: s.z, yaw: s.yaw });
            this.sendSelf(p);
            respawned = true;
          }
        }
        if (respawned) this.sendInfo();
      }
      for (const p of this.players.values()) {
        if (!p.ai || !p.alive) continue;
        if (mode === 'training') {
          if (this.training.strafe) {
            if (now > p.ai.strafeAt) { p.ai.strafeDir = (p.ai.strafeDir || 1) * -1; p.ai.strafeAt = now + 900; }
            const rx = Math.cos(p.yaw || 0); const rz = -Math.sin(p.yaw || 0);
            this.moveBotTo(p, p.x + rx * p.ai.strafeDir * 2.2, p.z + rz * p.ai.strafeDir * 2.2, 2.6, dt);
          } else {
            p.speed = 0;
          }
          continue;
        }
        if ((this.phase === 'freeze' || mode === 'tdm') && p.ai.boughtRound !== this.round && mode !== 'gungame') this.botBuy(p, now);
        if (this.phase !== 'live') continue;
        const bdt = Math.min(0.1, p.ai.lastThink ? (now - p.ai.lastThink) / 1000 : OFFLINE_CFG.TICK_MS / 1000);
        p.ai.lastThink = now;
        this.thinkBot(p, now, bdt);
      }
      if (this.phase !== 'freeze') this.updateGrenades(now, dt);
      this.broadcastSnapshot(now);
    }
  }
}
