// Hệ thống sinh vật & đồ vật tương tác cho vui mắt (client-side, không ảnh hưởng hitbox thi đấu):
// - Chó chạy dưới phố / sân, giật mình sủa & chạy nhanh khi có đạn, bị bắn trúng thì lăn ra chết.
// - Mèo leo trèo trên tường / bò dọc bờ tường, bị bắn trúng thì rớt xuống đất lăn ra chết.
// - Cá bơi lượn & nhảy nhẹ trên mặt nước ở các map biển, sông, hồ; bị bắn trúng thì chết nổi ngửa bụng + văng nước.
// - Người dân ngẫu nhiên dạo phố, sợ hãi giơ tay bỏ chạy khi đạn bắn gần, bị bắn trúng cũng ngã chết.
// - Gà CS đi lại mổ thóc, giật mình đập cánh bỏ chạy khi có súng nổ gần, trúng đạn bung lông lăn ra chết.
// - Đồ vật trang trí (chậu cây, chai thủy tinh, thùng gỗ nhỏ, đèn lồng, dưa hấu/dừa) bắn trúng thì bể vỡ rơi rớt mảnh vụn.
import * as THREE from 'three';
import { rbox, limb, sculptedLimb, ellipsoid, sculptedEllipsoid, lathe, latheZ, tubePath } from './shapes.js';
import { createOfficeOccupants } from './hchOffice.js';
import { createHchStreet } from './hchStreet.js';
import { HchStaffManager } from './hchStaffAI.js';

const STREET_MAPS = new Set([
  'saigon', 'paris', 'london', 'newyork', 'seoul', 'rome', 'hoian', 'hue',
  'hoguom', 'santorini', 'danang', 'sapa', 'dalat', 'nhatrang', 'phuquoc', 'rio', 'mansion',
]);
const PEDESTRIAN_MAPS = new Set([
  'saigon', 'paris', 'london', 'newyork', 'seoul', 'rome', 'hoian', 'hue',
  'hoguom', 'santorini', 'danang', 'sapa', 'dalat', 'nhatrang', 'phuquoc', 'rio',
]);
const VN_MAPS = new Set(['saigon', 'hoian', 'hue', 'hoguom', 'danang', 'sapa', 'dalat', 'nhatrang', 'phuquoc', 'mocchau', 'halong']);
const DOG_EXTRA_MAPS = new Set(['warehouse', 'factory', 'mocchau', 'angkor', 'greatwall', 'machupicchu']);
const CAT_EXTRA_MAPS = new Set(['warehouse', 'factory', 'angkor', 'greatwall']);

function hashId(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h || 1;
}

function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildBoxList(MAP) {
  const out = [];
  for (const b of MAP?.boxes || []) {
    if (!b || !Array.isArray(b.p) || !Array.isArray(b.s)) continue;
    out.push({
      cx: b.p[0], cy: b.p[1], cz: b.p[2],
      sx: b.s[0], sy: b.s[1], sz: b.s[2],
      minX: b.p[0] - b.s[0] * 0.5, maxX: b.p[0] + b.s[0] * 0.5,
      minY: b.p[1] - b.s[1] * 0.5, maxY: b.p[1] + b.s[1] * 0.5,
      minZ: b.p[2] - b.s[2] * 0.5, maxZ: b.p[2] + b.s[2] * 0.5,
      m: String(b.m || 'concrete').toLowerCase(),
    });
  }
  return out;
}

export function extractWaterZones(MAP) {
  const size = Number(MAP?.size) || 64;
  const half = size * 0.5;
  const zones = [];
  for (const d of MAP?.decor || []) {
    if (!d || d.k !== 'plane' || d.m !== 'water' || !Array.isArray(d.p) || !Array.isArray(d.s)) continue;
    const w = Math.max(1, Number(d.s[0]) || 1);
    const len = Math.max(1, Number(d.s[1]) || 1);
    zones.push({
      minX: Math.max(-half + 1.2, d.p[0] - w * 0.5),
      maxX: Math.min(half - 1.2, d.p[0] + w * 0.5),
      minZ: Math.max(-half + 1.2, d.p[2] - len * 0.5),
      maxZ: Math.min(half - 1.2, d.p[2] + len * 0.5),
      waterY: Number(d.p[1]) || 0.03,
    });
  }
  if (MAP?.theme?.ground?.kind === 'water') {
    if (MAP.id === 'bridge') {
      let bridgeWaterTop = 0.03;
      for (const b of MAP?.boxes || []) {
        if (b?.m === 'water' && Array.isArray(b.p) && Array.isArray(b.s)) {
          bridgeWaterTop = Math.max(bridgeWaterTop, (Number(b.p[1]) || 0) + (Number(b.s[1]) || 0) * 0.5);
        }
      }
      const bridgeWaterY = Number((bridgeWaterTop > 0.1 ? bridgeWaterTop + 0.02 : 0.03).toFixed(2));
      zones.push({ minX: -half + 2.0, maxX: -10.5, minZ: -half + 4, maxZ: half - 4, waterY: bridgeWaterY });
      zones.push({ minX: 10.5, maxX: half - 2.0, minZ: -half + 4, maxZ: half - 4, waterY: bridgeWaterY });
    } else {
      zones.push({ minX: -half + 2.5, maxX: half - 2.5, minZ: -half + 2.5, maxZ: half - 2.5, waterY: 0.03 });
    }
  }
  return zones.filter((z) => (z.maxX - z.minX) >= 2.2 && (z.maxZ - z.minZ) >= 2.2);
}

export function classifyAmbientBiomes(MAP) {
  const id = String(MAP?.id || '');
  const themeKind = String(MAP?.theme?.kind || '');
  const isStreet = STREET_MAPS.has(id) || themeKind === 'city' || themeKind === 'hoian';
  const waterZones = extractWaterZones(MAP);
  const hasWater = waterZones.length > 0;
  const hasDogs = isStreet || DOG_EXTRA_MAPS.has(id);
  const hasCats = isStreet || CAT_EXTRA_MAPS.has(id);
  const hasChickens = (isStreet || DOG_EXTRA_MAPS.has(id) || ['desert', 'ancient', 'village', 'coastal', 'island', 'forest'].includes(themeKind))
    && MAP?.theme?.ground?.kind !== 'water';
  const hasPedestrians = PEDESTRIAN_MAPS.has(id);
  const isVietnam = VN_MAPS.has(id);
  return { id, themeKind, isStreet, hasWater, hasDogs, hasCats, hasChickens, hasPedestrians, isVietnam, waterZones };
}

function pointInSpawnsOrSites(x, z, MAP, padSpawn = 3.2, padSite = 3.2) {
  for (const team of ['A', 'B']) {
    for (const pt of MAP?.spawns?.[team]?.points || []) {
      if (Math.hypot(x - pt[0], z - pt[pt.length - 1]) < padSpawn) return true;
    }
  }
  for (const s of MAP?.bombSites || []) {
    if (Math.hypot(x - s.x, z - s.z) < padSite) return true;
  }
  return false;
}

function pointNearDoors(x, z, MAP, pad = 1.6) {
  for (const d of MAP?.doors || []) {
    if (!Array.isArray(d?.p)) continue;
    if ((Number(d.p[1]) || 0) >= 2.2) continue;
    const dx = Number(d.p[0]) || 0;
    const dz = Number(d.p[2]) || 0;
    if (Math.hypot(x - dx, z - dz) < pad) return true;
  }
  return false;
}

function pointClearOnGround(x, z, radius, boxes, waterZones, MAP) {
  const half = (Number(MAP?.size) || 64) * 0.5;
  if (Math.abs(x) > half - 2.0 || Math.abs(z) > half - 2.0) return false;
  if (MAP?.theme?.ground?.kind === 'water') return false;
  if (pointInSpawnsOrSites(x, z, MAP, 3.0, 2.8)) return false;
  if (pointNearDoors(x, z, MAP, 1.5)) return false;
  for (const w of waterZones) {
    if (x >= w.minX - radius && x <= w.maxX + radius && z >= w.minZ - radius && z <= w.maxZ + radius) return false;
  }
  for (const b of boxes) {
    if (b.minY > 2.0 || b.maxY < 0.08) continue;
    if (x >= b.minX - radius && x <= b.maxX + radius && z >= b.minZ - radius && z <= b.maxZ + radius) return false;
  }
  return true;
}

function pointClearInWater(x, z, waterY, radius, boxes) {
  for (const b of boxes) {
    if (b.m === 'water') continue;
    if (b.minY > waterY + 0.4 || b.maxY < waterY - 0.5) continue;
    if (x >= b.minX - radius && x <= b.maxX + radius && z >= b.minZ - radius && z <= b.maxZ + radius) return false;
  }
  return true;
}

function sampleClearGroundPoints(count, radius, boxes, waterZones, MAP, rng, avoid = []) {
  const size = Number(MAP?.size) || 64;
  const half = size * 0.5 - 2.8;
  const pts = [];
  for (let tries = 0; tries < count * 50 && pts.length < count; tries++) {
    const x = (rng() * 2 - 1) * half;
    const z = (rng() * 2 - 1) * half;
    if (!pointClearOnGround(x, z, radius, boxes, waterZones, MAP)) continue;
    if (avoid.some((p) => Math.hypot(p.x - x, p.z - z) < 4.5)) continue;
    if (pts.some((p) => Math.hypot(p.x - x, p.z - z) < 5.0)) continue;
    pts.push({ x: Number(x.toFixed(2)), z: Number(z.toFixed(2)) });
  }
  return pts;
}

function findClimbableWalls(MAP, boxes) {
  const half = (Number(MAP?.size) || 64) * 0.5;
  const walls = [];
  for (let i = 4; i < boxes.length; i++) {
    const b = boxes[i];
    if (b.m === 'water') continue;
    if (Math.abs(b.cx) >= half - 1.2 || Math.abs(b.cz) >= half - 1.2) continue;
    if (b.minY > 0.25 || b.sy < 1.35 || b.sy > 5.4) continue;
    if (Math.max(b.sx, b.sz) < 2.2) continue;
    // Kiểm tra xem trên mặt tường có vật thể chồng kín không
    const coveredTop = boxes.some((o, j) => j !== i && o.minY < b.maxY + 0.6 && o.maxY > b.maxY + 0.08
      && Math.abs(o.cx - b.cx) < (o.sx + b.sx) * 0.45 && Math.abs(o.cz - b.cz) < (o.sz + b.sz) * 0.45);
    if (coveredTop) continue;

    const alongX = b.sx >= b.sz;
    const faces = alongX
      ? [{ axis: 'z', sign: 1, facePos: b.maxZ, minS: b.minX + 0.45, maxS: b.maxX - 0.45 },
         { axis: 'z', sign: -1, facePos: b.minZ, minS: b.minX + 0.45, maxS: b.maxX - 0.45 }]
      : [{ axis: 'x', sign: 1, facePos: b.maxX, minS: b.minZ + 0.45, maxS: b.maxZ - 0.45 },
         { axis: 'x', sign: -1, facePos: b.minX, minS: b.minZ + 0.45, maxS: b.maxZ - 0.45 }];

    for (const f of faces) {
      if (f.maxS - f.minS < 1.3) continue;
      const midS = (f.minS + f.maxS) * 0.5;
      const probeX = f.axis === 'x' ? f.facePos + f.sign * 0.55 : midS;
      const probeZ = f.axis === 'z' ? f.facePos + f.sign * 0.55 : midS;
      const blockedOut = boxes.some((o, j) => j !== i && o.maxY > 0.3 && o.minY < b.maxY
        && probeX >= o.minX - 0.25 && probeX <= o.maxX + 0.25 && probeZ >= o.minZ - 0.25 && probeZ <= o.maxZ + 0.25);
      if (!blockedOut) {
        walls.push({
          axis: f.axis,
          sign: f.sign,
          facePos: Number(f.facePos.toFixed(2)),
          fixedCoord: f.axis === 'z' ? Number(b.cz.toFixed(2)) : Number(b.cx.toFixed(2)),
          minS: Number(f.minS.toFixed(2)),
          maxS: Number(f.maxS.toFixed(2)),
          topY: Number(b.maxY.toFixed(2)),
          minX: b.minX, maxX: b.maxX, minZ: b.minZ, maxZ: b.maxZ,
        });
        break;
      }
    }
  }
  return walls;
}

function catWallProwlOffset(w) {
  const thick = w.axis === 'x' ? (w.maxX - w.minX) : (w.maxZ - w.minZ);
  return Math.min(0.22, Math.max(0.08, (Number(thick) || 0.5) * 0.4));
}

// Lập kế hoạch phân bổ sinh vật & vật thể vỡ thuần dữ liệu (test được trong Node).
export function planAmbientLife(MAP) {
  const rng = makeRng(hashId(String(MAP?.id || 'ahihi')));
  const biomes = classifyAmbientBiomes(MAP);
  const boxes = buildBoxList(MAP);
  const waterZones = biomes.waterZones;

  // 1. Chó chạy dưới đất
  const dogs = [];
  if (biomes.hasDogs) {
    const dogCount = biomes.isStreet ? 4 : 2;
    const seeds = sampleClearGroundPoints(dogCount, 0.7, boxes, waterZones, MAP, rng);
    const dogBreeds = [
      { body: '#d49a4c', ear: '#6b4423', belly: '#f2dec0' },
      { body: '#2c2b29', ear: '#181817', belly: '#695848' },
      { body: '#c4b8a6', ear: '#5c4a3a', belly: '#efe8dd' },
      { body: '#9a5430', ear: '#422011', belly: '#e3c7a8' },
    ];
    for (let i = 0; i < seeds.length; i++) {
      const origin = seeds[i];
      const waypoints = [origin];
      for (let w = 0; w < 5; w++) {
        const cand = sampleClearGroundPoints(1, 0.65, boxes, waterZones, MAP, rng);
        if (cand.length) waypoints.push(cand[0]);
      }
      dogs.push({
        id: `dog_${i}`,
        x: origin.x,
        z: origin.z,
        yaw: rng() * Math.PI * 2,
        waypoints,
        breed: dogBreeds[i % dogBreeds.length],
        speed: 2.3 + rng() * 0.9,
      });
    }
  }

  // 2. Mèo trèo tường
  const cats = [];
  if (biomes.hasCats) {
    const walls = findClimbableWalls(MAP, boxes);
    const catCount = Math.min(walls.length, biomes.isStreet ? 4 : 2);
    const catCoats = [
      { body: '#e08b3c', stripe: '#9e4c14', belly: '#f7ead7' },
      { body: '#f0ece6', stripe: '#383431', belly: '#ffffff' },
      { body: '#27292e', stripe: '#141518', belly: '#e8e8ec' },
      { body: '#8f9399', stripe: '#54585e', belly: '#d6dade' },
    ];
    // Trải đều chọn các bức tường khác nhau
    const step = walls.length > catCount ? Math.floor(walls.length / Math.max(1, catCount)) : 1;
    for (let i = 0; i < catCount; i++) {
      const w = walls[(i * step) % walls.length];
      cats.push({
        id: `cat_${i}`,
        wall: w,
        s: Number(((w.minS + w.maxS) * 0.5).toFixed(2)),
        coat: catCoats[i % catCoats.length],
        phase: rng() * 6.28,
      });
    }
  }

  // 3. Cá bơi trên mặt nước
  const fish = [];
  if (biomes.hasWater) {
    const isOcean = ['coastal', 'cargoship', 'bridge', 'island'].includes(biomes.themeKind) || MAP?.theme?.ground?.kind === 'sand';
    const fishPalette = isOcean
      ? ['#ff7e39', '#32b8e8', '#ffd242', '#ff5b7c', '#6ee09c']
      : ['#ff6a2b', '#f7b93e', '#f5f2eb', '#e84838'];
    const targetCount = Math.min(10, Math.max(4, waterZones.length * 3));
    for (let tries = 0; tries < targetCount * 35 && fish.length < targetCount; tries++) {
      const wz = waterZones[tries % waterZones.length];
      const pad = 0.7;
      if (wz.maxX - wz.minX < pad * 2.2 || wz.maxZ - wz.minZ < pad * 2.2) continue;
      const fx = wz.minX + pad + rng() * (wz.maxX - wz.minX - pad * 2);
      const fz = wz.minZ + pad + rng() * (wz.maxZ - wz.minZ - pad * 2);
      if (!pointClearInWater(fx, fz, wz.waterY, 0.75, boxes)) continue;
      if (fish.some((f) => Math.hypot(f.x - fx, f.z - fz) < 2.2)) continue;
      fish.push({
        id: `fish_${fish.length}`,
        x: Number(fx.toFixed(2)),
        y: Number(wz.waterY.toFixed(3)),
        z: Number(fz.toFixed(2)),
        waterY: Number(wz.waterY.toFixed(3)),
        zone: wz,
        yaw: rng() * Math.PI * 2,
        color: fishPalette[fish.length % fishPalette.length],
        scale: isOcean ? 0.95 + rng() * 0.35 : 0.85 + rng() * 0.3,
        speed: 1.5 + rng() * 1.1,
      });
    }
  }

  // 4. Người dân ngẫu nhiên dạo phố (sợ chạy khi đạn bắn gần, trúng đạn thì chết)
  const pedestrians = [];
  if (biomes.hasPedestrians && MAP.id !== 'pho_cong_nghe') {
    const pedCount = 4;
    const seeds = sampleClearGroundPoints(pedCount, 0.85, boxes, waterZones, MAP, rng);
    const shirts = ['#e5b949', '#d66863', '#529fa3', '#7ea36b', '#d98a4c', '#b478b0'];
    const pants = ['#384354', '#4f463d', '#2b323d', '#5c5548'];
    for (let i = 0; i < seeds.length; i++) {
      const origin = seeds[i];
      const waypoints = [origin];
      for (let w = 0; w < 6; w++) {
        const cand = sampleClearGroundPoints(1, 0.85, boxes, waterZones, MAP, rng);
        if (cand.length) waypoints.push(cand[0]);
      }
      pedestrians.push({
        id: `ped_${i}`,
        x: origin.x,
        z: origin.z,
        yaw: rng() * Math.PI * 2,
        waypoints,
        shirt: shirts[(i + Math.floor(rng() * 3)) % shirts.length],
        pants: pants[i % pants.length],
        skin: i % 2 === 0 ? '#e6ba95' : '#d6a47c',
        hat: biomes.isVietnam ? (i % 2 === 0 ? 'nonla' : 'hair') : (i % 3 === 0 ? 'cap' : 'hair'),
        speed: 1.55 + rng() * 0.45,
      });
    }
  }

  // 5. Đồ vật bắn bể vỡ rơi rớt (chậu cây, chai lọ, thùng gỗ nhỏ, đèn lồng, dưa hấu/dừa)
  const props = [];
  const propKinds = biomes.isVietnam
    ? (biomes.hasWater ? ['pot', 'bottle', 'melon', 'lantern', 'crate'] : ['pot', 'bottle', 'crate', 'melon', 'lantern'])
    : (biomes.themeKind === 'snow' ? ['crate', 'bottle', 'pot'] : ['pot', 'bottle', 'crate', 'melon']);
  const propTarget = biomes.isStreet ? 16 : 12;

  // Ưu tiên đặt vài món lên nóc thùng thấp / bục (0.4m .. 2.3m) cho đẹp và dễ bắn
  for (let i = 4; i < boxes.length && props.length < Math.floor(propTarget * 0.55); i++) {
    const b = boxes[i];
    if (b.m === 'water') continue;
    if (b.maxY < 0.35 || b.maxY > 2.35) continue;
    if (b.sx < 0.7 || b.sz < 0.7 || b.sx > 12 || b.sz > 12) continue;
    const px = Number((b.cx + (rng() - 0.5) * Math.max(0.2, b.sx - 0.8)).toFixed(2));
    const pz = Number((b.cz + (rng() - 0.5) * Math.max(0.2, b.sz - 0.8)).toFixed(2));
    if (pointInSpawnsOrSites(px, pz, MAP, 2.8, 2.5) || pointNearDoors(px, pz, MAP, 1.5)) continue;
    const blockedAbove = boxes.some((o, j) => j !== i && o.minY < b.maxY + 0.9 && o.maxY > b.maxY + 0.04
      && px >= o.minX - 0.3 && px <= o.maxX + 0.3 && pz >= o.minZ - 0.3 && pz <= o.maxZ + 0.3);
    if (blockedAbove) continue;
    if (props.some((pr) => Math.hypot(pr.x - px, pr.z - pz) < 2.5)) continue;
    const kind = propKinds[props.length % propKinds.length];
    props.push({ id: `prop_${props.length}`, kind, x: px, y: Number(b.maxY.toFixed(2)), z: pz, yaw: rng() * 6.28 });
  }
  // Bổ sung các chậu cây / thùng gỗ nhỏ / bình gốm đặt gọn ở mặt đất
  const groundSpots = sampleClearGroundPoints(propTarget - props.length, 0.55, boxes, waterZones, MAP, rng);
  for (const pt of groundSpots) {
    if (props.some((pr) => Math.hypot(pr.x - pt.x, pr.z - pt.z) < 3.0)) continue;
    const kind = propKinds[props.length % propKinds.length];
    props.push({ id: `prop_${props.length}`, kind, x: pt.x, y: 0, z: pt.z, yaw: rng() * 6.28 });
  }

  // 6. Gà CS kinh điển (đi dạo, mổ đất, hoảng loạn vỗ cánh chạy khi có tiếng súng)
  const chickens = [];
  if (biomes.hasChickens) {
    const chkCount = biomes.isStreet ? 4 : 3;
    const chkSeeds = sampleClearGroundPoints(chkCount, 0.5, boxes, waterZones, MAP, rng);
    const chickenPlumage = [
      { body: '#f0eadb', wing: '#dfd6c2', belly: '#faf7f0', comb: '#cf251c', beak: '#ea991c', feather: '#f5f1e6' },
      { body: '#9a542d', wing: '#6d3518', belly: '#c48356', comb: '#c92118', beak: '#e28f1a', feather: '#a86138' },
      { body: '#aba190', wing: '#72695c', belly: '#d6cebf', comb: '#d1261e', beak: '#e59a22', feather: '#cfc8ba' },
      { body: '#e5c685', wing: '#c09c54', belly: '#f4e4bc', comb: '#d4271d', beak: '#e8961c', feather: '#eed89c' },
    ];
    for (let i = 0; i < chkSeeds.length; i++) {
      const origin = chkSeeds[i];
      const waypoints = [origin];
      for (let w = 0; w < 5; w++) {
        const cand = sampleClearGroundPoints(1, 0.48, boxes, waterZones, MAP, rng);
        if (cand.length) waypoints.push(cand[0]);
      }
      chickens.push({
        id: `chicken_${i}`,
        x: origin.x,
        z: origin.z,
        yaw: rng() * Math.PI * 2,
        waypoints,
        plumage: chickenPlumage[i % chickenPlumage.length],
        speed: 1.1 + rng() * 0.42,
        scale: 0.96 + rng() * 0.16,
      });
    }
  }

  return { biomes, waterZones, dogs, cats, fish, pedestrians, props, chickens };
}

// ---------------- Toán học va chạm đoạn thẳng (không cần Three.js) ----------------
function distSqPointToSegment(px, py, pz, ax, ay, az, bx, by, bz) {
  const vx = bx - ax, vy = by - ay, vz = bz - az;
  const wx = px - ax, wy = py - ay, wz = pz - az;
  const lenSq = vx * vx + vy * vy + vz * vz;
  const t = lenSq > 1e-8 ? Math.max(0, Math.min(1, (wx * vx + wy * vy + wz * vz) / lenSq)) : 0;
  const cx = ax + vx * t - px;
  const cy = ay + vy * t - py;
  const cz = az + vz * t - pz;
  return { t, distSq: cx * cx + cy * cy + cz * cz };
}

function segmentWaterHit(ax, ay, az, bx, by, bz, waterZones) {
  if (!waterZones || !waterZones.length) return null;
  const dy = by - ay;
  if (Math.abs(dy) < 1e-4) return null;
  for (const wz of waterZones) {
    const t = (wz.waterY - ay) / dy;
    if (t < 0 || t > 1.02) continue;
    const hx = ax + (bx - ax) * Math.min(1, t);
    const hz = az + (bz - az) * Math.min(1, t);
    if (hx >= wz.minX && hx <= wz.maxX && hz >= wz.minZ && hz <= wz.maxZ) {
      return { x: hx, y: wz.waterY, z: hz, t };
    }
  }
  return null;
}

// ---------------- Dựng hình 3D Three.js ----------------
function makeMat(color, roughness = 0.72, metalness = 0.05) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function extrudeShape(pts, depth, bevel = 0.004) {
  const s = new THREE.Shape();
  pts.forEach((p, i) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])));
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 6,
  });
  g.translate(0, 0, -depth * 0.5);
  return g;
}

function buildDogMesh(breed) {
  const g = new THREE.Group();
  const bodyMat = makeMat(breed.body, 0.78);
  const earMat = makeMat(breed.ear, 0.82);
  const bellyMat = makeMat(breed.belly, 0.8);
  const collarMat = makeMat('#a82e24', 0.58);
  const brassMat = makeMat('#d4a738', 0.3, 0.8);
  const darkMat = makeMat('#181715', 0.25, 0.08);
  const scleraMat = makeMat('#f3efe6', 0.35);
  const tongueMat = makeMat('#d96e7a', 0.45);

  // Thân chó điêu khắc: lồng ngực nở phía trước, thắt eo nhẹ & mông tròn mượt
  const torso = new THREE.Mesh(
    sculptedEllipsoid(0.135, 0.135, 0.29, (v) => {
      const nz = v.z / 0.29;
      if (nz < -0.1) v.y -= 0.015 * (-nz);
      if (nz > 0.15 && nz < 0.65) v.x *= 0.86;
      if (v.y < -0.02 && nz > 0.05) v.y *= 0.78;
    }, 0, 0.3, 0, 18, 12),
    bodyMat
  );
  torso.castShadow = true;
  g.add(torso);

  const chest = new THREE.Mesh(ellipsoid(0.11, 0.105, 0.16, 0, 0.27, -0.12, 12, 8), bellyMat);
  g.add(chest);

  // Cổ & vòng cổ đỏ + thẻ đồng
  const neck = new THREE.Mesh(limb([0, 0.33, -0.19], [0, 0.42, -0.26], 0.095, 0.078, 12), bodyMat);
  g.add(neck);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.086, 0.014, 8, 16), collarMat);
  collar.position.set(0, 0.38, -0.23);
  collar.rotation.x = Math.PI * 0.34;
  g.add(collar);
  const tag = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.006, 10), brassMat);
  tag.position.set(0, 0.31, -0.285);
  tag.rotation.x = Math.PI * 0.45;
  g.add(tag);

  // Cụm đầu xoay quanh khớp cổ
  const head = new THREE.Group();
  head.position.set(0, 0.43, -0.26);
  const cranium = new THREE.Mesh(
    sculptedEllipsoid(0.096, 0.092, 0.112, (v) => {
      if (v.y > 0.02) v.x *= 0.9;
      if (v.z < -0.02 && v.y > 0) v.y += 0.008;
    }, 0, 0.02, -0.03, 16, 12),
    bodyMat
  );
  cranium.castShadow = true;
  head.add(cranium);

  const snout = new THREE.Mesh(
    sculptedEllipsoid(0.056, 0.044, 0.082, (v) => {
      if (v.y < -0.01) v.y *= 0.72;
      if (v.z < -0.03) v.x *= 0.82;
    }, 0, -0.01, -0.145, 12, 8),
    bellyMat
  );
  head.add(snout);

  const nose = new THREE.Mesh(ellipsoid(0.026, 0.02, 0.022, 0, 0.006, -0.215, 10, 8), darkMat);
  head.add(nose);
  const tongue = new THREE.Mesh(ellipsoid(0.018, 0.007, 0.028, 0.01, -0.04, -0.155, 8, 6), tongueMat);
  tongue.rotation.x = 0.35;
  head.add(tongue);

  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(ellipsoid(0.024, 0.068, 0.044, 0, 0, 0, 10, 8), earMat);
    ear.position.set(sx * 0.092, 0.018, -0.015);
    ear.rotation.set(0.18, sx * 0.15, sx * 0.34);
    head.add(ear);

    const sclera = new THREE.Mesh(ellipsoid(0.017, 0.017, 0.014, sx * 0.048, 0.038, -0.112, 8, 6), scleraMat);
    const pupil = new THREE.Mesh(ellipsoid(0.011, 0.011, 0.011, sx * 0.05, 0.038, -0.121, 8, 6), darkMat);
    head.add(sclera, pupil);
  }
  g.add(head);

  // Đuôi cong mượt xoay từ gốc đuôi
  const tail = new THREE.Group();
  tail.position.set(0, 0.34, 0.25);
  const tailGeo = tubePath([[0, 0, 0], [0, 0.06, 0.09], [0, 0.16, 0.15], [0, 0.22, 0.12]], 0.024, 10, 8);
  tail.add(new THREE.Mesh(tailGeo, earMat));
  g.add(tail);

  // 4 chân có khớp xoay tại hông/vai + bàn chân tròn
  const legs = [];
  for (const [lx, lz] of [[-0.088, -0.185], [0.088, -0.185], [-0.088, 0.185], [0.088, 0.185]]) {
    const piv = new THREE.Group();
    piv.position.set(lx, 0.22, lz);
    const legMesh = new THREE.Mesh(sculptedLimb([0, 0.02, 0], [0, -0.2, 0], (t) => 0.042 - t * 0.013, 10, 5), bodyMat);
    legMesh.castShadow = true;
    const paw = new THREE.Mesh(ellipsoid(0.034, 0.022, 0.044, 0, -0.2, -0.014, 10, 6), bellyMat);
    piv.add(legMesh, paw);
    g.add(piv);
    legs.push(piv);
  }
  return { group: g, tail, legs, head };
}

function buildCatMesh(coat) {
  const g = new THREE.Group();
  const bodyMat = makeMat(coat.body, 0.74);
  const stripeMat = makeMat(coat.stripe, 0.78);
  const bellyMat = makeMat(coat.belly, 0.8);
  const pinkMat = makeMat('#e397a0', 0.6);
  const eyeMat = makeMat('#d4c24c', 0.22, 0.05);
  const darkMat = makeMat('#111214', 0.25);
  const whiskerMat = makeMat('#eceae4', 0.5);

  // Thân mèo thon uyển chuyển
  const body = new THREE.Mesh(
    sculptedEllipsoid(0.082, 0.084, 0.195, (v) => {
      const nz = v.z / 0.195;
      if (nz > -0.1 && nz < 0.45) v.y += 0.012;
      if (v.y < -0.01) v.x *= 0.88;
    }, 0, 0.195, 0, 16, 12),
    bodyMat
  );
  body.castShadow = true;
  g.add(body);

  for (const sz of [-0.06, 0.01, 0.08]) {
    const band = new THREE.Mesh(ellipsoid(0.084, 0.042, 0.022, 0, 0.232, sz, 10, 6), stripeMat);
    g.add(band);
  }
  const bib = new THREE.Mesh(ellipsoid(0.056, 0.058, 0.065, 0, 0.185, -0.14, 10, 8), bellyMat);
  g.add(bib);

  // Đầu mèo tròn + tai tam giác nhọn + ria mép
  const head = new THREE.Group();
  head.position.set(0, 0.28, -0.195);
  const skull = new THREE.Mesh(ellipsoid(0.074, 0.068, 0.072, 0, 0, -0.01, 14, 10), bodyMat);
  skull.castShadow = true;
  head.add(skull);

  for (const sx of [-1, 1]) {
    const cheek = new THREE.Mesh(ellipsoid(0.024, 0.018, 0.024, sx * 0.018, -0.02, -0.066, 8, 6), bellyMat);
    head.add(cheek);
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.064, 4), stripeMat);
    ear.position.set(sx * 0.046, 0.075, 0.0);
    ear.rotation.set(0.15, Math.PI * 0.25, -sx * 0.18);
    head.add(ear);
    const innerEar = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.042, 4), pinkMat);
    innerEar.position.set(sx * 0.045, 0.07, -0.008);
    innerEar.rotation.copy(ear.rotation);
    head.add(innerEar);

    const eye = new THREE.Mesh(ellipsoid(0.015, 0.015, 0.01, sx * 0.032, 0.014, -0.072, 8, 6), eyeMat);
    const pupil = new THREE.Mesh(ellipsoid(0.0045, 0.012, 0.006, sx * 0.032, 0.014, -0.08, 6, 6), darkMat);
    head.add(eye, pupil);

    for (const wy of [-0.012, -0.022]) {
      const wh = new THREE.Mesh(limb([sx * 0.028, wy, -0.072], [sx * 0.092, wy - 0.005, -0.056], 0.0018, 0.0012, 4), whiskerMat);
      head.add(wh);
    }
  }
  const nose = new THREE.Mesh(ellipsoid(0.011, 0.008, 0.009, 0, -0.006, -0.084, 6, 6), pinkMat);
  head.add(nose);
  g.add(head);

  // Đuôi cong chữ S vươn cao
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.225, 0.17);
  const tailMesh = new THREE.Mesh(
    tubePath([[0, 0, 0], [0, 0.05, 0.09], [0, 0.15, 0.12], [0, 0.23, 0.09]], 0.017, 12, 8),
    stripeMat
  );
  tailPivot.add(tailMesh);
  g.add(tailPivot);

  const legs = [];
  for (const [lx, lz] of [[-0.055, -0.125], [0.055, -0.125], [-0.055, 0.125], [0.055, 0.125]]) {
    const piv = new THREE.Group();
    piv.position.set(lx, 0.135, lz);
    const legMesh = new THREE.Mesh(sculptedLimb([0, 0.015, 0], [0, -0.125, 0], (t) => 0.026 - t * 0.007, 8, 4), bodyMat);
    const paw = new THREE.Mesh(ellipsoid(0.022, 0.014, 0.028, 0, -0.128, -0.008, 8, 6), bellyMat);
    piv.add(legMesh, paw);
    g.add(piv);
    legs.push(piv);
  }
  return { group: g, tailPivot, legs, head };
}

function buildFishMesh(colorHex, scale) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.2, metalness: 0.22 });
  const finMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.35, metalness: 0.1, transparent: true, opacity: 0.88 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: '#f7f2e6', roughness: 0.28 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#f2f0ea', roughness: 0.15 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: '#0d1014', roughness: 0.15 });

  // Thân cá thuôn nhọn bằng LatheGeometry
  const bodyGeo = latheZ([
    [0.0, -0.25], [0.055, -0.20], [0.115, -0.11], [0.145, -0.02],
    [0.12, 0.09], [0.065, 0.19], [0.028, 0.24], [0.0, 0.25],
  ], 0, 0, 14);
  bodyGeo.scale(0.56, 0.92, 1.0);
  g.add(new THREE.Mesh(bodyGeo, mat));

  const belly = new THREE.Mesh(ellipsoid(0.064, 0.055, 0.175, 0, -0.055, -0.02, 10, 8), bellyMat);
  g.add(belly);

  // Vây lưng cong & đôi vây ngực xòe hai bên
  const dorsalGeo = extrudeShape([
    [-0.08, 0.09], [-0.01, 0.22], [0.11, 0.18], [0.13, 0.06],
  ], 0.014, 0.003);
  dorsalGeo.rotateY(-Math.PI / 2);
  g.add(new THREE.Mesh(dorsalGeo, finMat));

  for (const sx of [-1, 1]) {
    const pec = new THREE.Mesh(extrudeShape([[0, 0], [0.09, 0.03], [0.11, -0.04], [0.02, -0.03]], 0.008, 0.002), finMat);
    pec.position.set(sx * 0.072, -0.02, -0.08);
    pec.rotation.y = sx * 0.72;
    g.add(pec);
    g.add(new THREE.Mesh(ellipsoid(0.015, 0.02, 0.02, sx * 0.045, 0.032, -0.155, 8, 6), eyeMat));
    g.add(new THREE.Mesh(ellipsoid(0.009, 0.012, 0.012, sx * 0.054, 0.032, -0.158, 6, 6), pupilMat));
  }

  // Đuôi xẻ hình chữ V xoay nhịp nhàng
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0, 0.235);
  const caudalGeo = extrudeShape([
    [0, 0], [0.15, 0.135], [0.11, 0.0], [0.15, -0.135],
  ], 0.012, 0.002);
  caudalGeo.rotateY(-Math.PI / 2);
  tailPivot.add(new THREE.Mesh(caudalGeo, finMat));
  g.add(tailPivot);

  g.scale.setScalar(scale);
  return { group: g, tailPivot };
}

function buildChickenMesh(plumage, scale = 1.0) {
  const g = new THREE.Group();
  const bodyMat = makeMat(plumage.body, 0.86);
  const wingMat = makeMat(plumage.wing, 0.88);
  const bellyMat = makeMat(plumage.belly, 0.88);
  const combMat = makeMat(plumage.comb, 0.62);
  const beakMat = makeMat(plumage.beak, 0.55);
  const eyeMat = makeMat('#111214', 0.2);

  // Thân gà bầu tròn vểnh đuôi theo dáng gà CS
  const torso = new THREE.Mesh(
    sculptedEllipsoid(0.105, 0.108, 0.15, (v) => {
      const nz = v.z / 0.15;
      if (nz > 0.1) v.y += 0.038 * nz;
      if (nz < -0.2) v.y += 0.014 * (-nz);
      if (v.y < 0) v.x *= 0.92;
    }, 0, 0.245, 0.01, 16, 12),
    bodyMat
  );
  torso.castShadow = true;
  g.add(torso);

  const breast = new THREE.Mesh(ellipsoid(0.088, 0.075, 0.095, 0, 0.225, -0.06, 10, 8), bellyMat);
  g.add(breast);

  // Quạt lông đuôi xòe vểnh phía sau
  for (let i = -2; i <= 2; i++) {
    const fGeo = extrudeShape([[0, 0], [0.09, 0.11], [0.125, 0.06], [0.04, -0.02]], 0.01, 0.002);
    fGeo.rotateY(-Math.PI / 2);
    const f = new THREE.Mesh(fGeo, i % 2 === 0 ? wingMat : bodyMat);
    f.position.set(i * 0.018, 0.295, 0.115);
    f.rotation.set(0.18, i * 0.14, i * 0.08);
    g.add(f);
  }

  // Hai cánh có khớp vai để vỗ cánh khi hoảng loạn
  const makeWing = (sx) => {
    const piv = new THREE.Group();
    piv.position.set(sx * 0.096, 0.265, -0.01);
    const wGeo = extrudeShape([[-0.07, 0.03], [0.06, 0.04], [0.12, -0.03], [0.03, -0.065], [-0.06, -0.035]], 0.024, 0.006);
    wGeo.rotateY(-Math.PI / 2);
    const wMesh = new THREE.Mesh(wGeo, wingMat);
    wMesh.position.set(sx * 0.01, -0.02, 0.02);
    wMesh.rotation.z = sx * 0.14;
    wMesh.castShadow = true;
    piv.add(wMesh);
    g.add(piv);
    return piv;
  };
  const wingL = makeWing(-1);
  const wingR = makeWing(1);

  // Cổ & đầu (gật gù theo nhịp bước và cúi mổ đất)
  const neckHead = new THREE.Group();
  neckHead.position.set(0, 0.265, -0.098);
  const neck = new THREE.Mesh(limb([0, -0.01, 0.01], [0, 0.12, -0.026], 0.056, 0.036, 10), bodyMat);
  const head = new THREE.Mesh(ellipsoid(0.043, 0.046, 0.048, 0, 0.14, -0.034, 12, 8), bodyMat);
  head.castShadow = true;
  neckHead.add(neck, head);

  // Mào đỏ 3 khía trên đỉnh đầu & tích đỏ dưới cằm
  const combGeo = extrudeShape([
    [-0.028, 0], [-0.018, 0.036], [-0.004, 0.014], [0.01, 0.042], [0.024, 0.016], [0.036, 0.03], [0.038, -0.004],
  ], 0.012, 0.002);
  combGeo.rotateY(-Math.PI / 2);
  const comb = new THREE.Mesh(combGeo, combMat);
  comb.position.set(0, 0.184, -0.032);
  neckHead.add(comb);

  for (const sx of [-1, 1]) {
    const wattle = new THREE.Mesh(ellipsoid(0.009, 0.018, 0.011, sx * 0.012, 0.105, -0.068, 6, 6), combMat);
    neckHead.add(wattle);
    const eye = new THREE.Mesh(ellipsoid(0.008, 0.009, 0.009, sx * 0.038, 0.15, -0.052, 6, 6), eyeMat);
    neckHead.add(eye);
  }

  // Mỏ cam nhọn 2 mảnh
  const beakGeo = new THREE.ConeGeometry(0.017, 0.048, 5);
  beakGeo.rotateX(-Math.PI * 0.5);
  const beak = new THREE.Mesh(beakGeo, beakMat);
  beak.position.set(0, 0.135, -0.095);
  neckHead.add(beak);
  g.add(neckHead);

  // Đôi chân cam gầy có ngón chân chĩa
  const legs = [];
  for (const sx of [-1, 1]) {
    const piv = new THREE.Group();
    piv.position.set(sx * 0.048, 0.175, 0.008);
    const drum = new THREE.Mesh(limb([0, 0.01, 0], [0, -0.06, 0.006], 0.03, 0.016, 8), bodyMat);
    const shank = new THREE.Mesh(limb([0, -0.055, 0.006], [0, -0.165, 0.0], 0.01, 0.009, 6), beakMat);
    piv.add(drum, shank);
    for (const ang of [-0.42, 0, 0.42]) {
      const toe = new THREE.Mesh(limb([0, -0.165, 0], [Math.sin(ang) * 0.042, -0.172, -Math.cos(ang) * 0.045], 0.006, 0.004, 5), beakMat);
      piv.add(toe);
    }
    const spur = new THREE.Mesh(limb([0, -0.165, 0], [0, -0.17, 0.026], 0.005, 0.003, 4), beakMat);
    piv.add(spur);
    g.add(piv);
    legs.push(piv);
  }

  g.scale.setScalar(scale);
  return { group: g, neckHead, wingL, wingR, legs };
}

function buildPedestrianMesh(spec) {
  const g = new THREE.Group();
  const shirtMat = makeMat(spec.shirt, 0.84);
  const pantsMat = makeMat(spec.pants, 0.86);
  const skinMat = makeMat(spec.skin, 0.7);
  const shoeMat = makeMat('#242220', 0.65);
  const hairMat = makeMat('#211b17', 0.85);
  const eyeMat = makeMat('#161618', 0.25);

  const bodyRoot = new THREE.Group();
  g.add(bodyRoot);

  // Thân áo + cổ áo + hông tự nhiên
  const torso = new THREE.Mesh(
    sculptedEllipsoid(0.195, 0.285, 0.122, (v) => {
      const ny = v.y / 0.285;
      v.x *= 1 - 0.14 * smooth01(0.1, -0.75, ny);
      if (ny > 0.68) v.y -= 0.03 * smooth01(0.08, 0.19, Math.abs(v.x));
    }, 0, 1.07, 0, 14, 10),
    shirtMat
  );
  torso.castShadow = true;
  bodyRoot.add(torso);
  bodyRoot.add(new THREE.Mesh(ellipsoid(0.17, 0.09, 0.11, 0, 0.81, 0, 12, 8), pantsMat));

  // Ba lô bo tròn & dây đeo vai
  const bagMat = makeMat('#6c533c', 0.8);
  const bag = new THREE.Mesh(rbox(0.26, 0.34, 0.11, 0.025, 0, 1.08, 0.165), bagMat);
  bag.castShadow = true;
  bodyRoot.add(bag);
  for (const sx of [-1, 1]) {
    bodyRoot.add(new THREE.Mesh(rbox(0.034, 0.34, 0.02, 0.005, sx * 0.1, 1.12, -0.115), bagMat));
  }

  // Đầu điêu khắc + mắt/lông mày + nón lá / mũ lưỡi trai / tóc
  const neck = new THREE.Mesh(limb([0, 1.33, 0], [0, 1.43, 0], 0.048, 0.045, 10), skinMat);
  bodyRoot.add(neck);

  const head = new THREE.Mesh(
    sculptedEllipsoid(0.088, 0.11, 0.098, (v) => {
      if (v.y < -0.02) v.x *= 0.84;
      if (v.z < -0.05 && Math.abs(v.x) < 0.02 && v.y > -0.03 && v.y < 0.02) v.z -= 0.015;
    }, 0, 1.52, 0, 14, 10),
    skinMat
  );
  head.castShadow = true;
  bodyRoot.add(head);

  for (const sx of [-1, 1]) {
    bodyRoot.add(new THREE.Mesh(ellipsoid(0.012, 0.022, 0.012, sx * 0.088, 1.515, 0.005, 6, 6), skinMat));
    bodyRoot.add(new THREE.Mesh(ellipsoid(0.01, 0.01, 0.008, sx * 0.03, 1.535, -0.094, 6, 6), eyeMat));
  }

  if (spec.hat === 'nonla') {
    const hatGeo = lathe([[0, 0.16], [0.09, 0.11], [0.2, 0.05], [0.3, 0.0]], 18);
    const hat = new THREE.Mesh(hatGeo, makeMat('#e3cf8e', 0.88));
    hat.position.set(0, 1.56, 0);
    hat.castShadow = true;
    bodyRoot.add(hat);
  } else if (spec.hat === 'cap') {
    const capMat = makeMat('#3a5f85', 0.78);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.098, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52), capMat);
    dome.position.set(0, 1.55, 0.004);
    const brim = new THREE.Mesh(rbox(0.15, 0.014, 0.085, 0.005, 0, 1.555, -0.1), capMat);
    bodyRoot.add(dome, brim);
  } else {
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.096, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat);
    hair.position.set(0, 1.545, 0.008);
    hair.rotation.x = 0.18;
    bodyRoot.add(hair);
  }

  // Tay trái / phải mượt hơn có khớp vai để giơ tay hoảng loạn khi chạy
  const makeArm = (sx) => {
    const piv = new THREE.Group();
    piv.position.set(sx * 0.245, 1.29, 0);
    piv.add(new THREE.Mesh(ellipsoid(0.052, 0.056, 0.052, 0, 0, 0, 10, 8), shirtMat));
    const arm = new THREE.Mesh(sculptedLimb([0, 0, 0], [0, -0.44, 0], (t) => 0.05 - t * 0.014, 10, 5), shirtMat);
    arm.castShadow = true;
    const hand = new THREE.Mesh(ellipsoid(0.038, 0.048, 0.036, 0, -0.48, -0.006, 8, 6), skinMat);
    piv.add(arm, hand);
    bodyRoot.add(piv);
    return piv;
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);

  const makeLeg = (sx) => {
    const piv = new THREE.Group();
    piv.position.set(sx * 0.1, 0.77, 0);
    const leg = new THREE.Mesh(sculptedLimb([0, 0.01, 0], [0, -0.68, 0], (t) => 0.078 - t * 0.022, 10, 5), pantsMat);
    leg.castShadow = true;
    const shoe = new THREE.Mesh(ellipsoid(0.054, 0.042, 0.115, 0, -0.72, -0.035, 10, 8), shoeMat);
    piv.add(leg, shoe);
    bodyRoot.add(piv);
    return piv;
  };
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  return { group: g, bodyRoot, armL, armR, legL, legR };
}

function smooth01(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function buildPropMesh(kind) {
  const g = new THREE.Group();
  let radius = 0.34;
  let centerY = 0.3;
  let shardColor = '#b35b3c';

  if (kind === 'bottle') {
    const glassMat = new THREE.MeshStandardMaterial({ color: '#3b8c54', roughness: 0.12, metalness: 0.15 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.08, 0.28, 10), glassMat);
    body.position.y = 0.14;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.055, 0.14, 8), glassMat);
    neck.position.y = 0.34;
    g.add(body, neck);
    radius = 0.24;
    centerY = 0.2;
    shardColor = '#5ab877';
  } else if (kind === 'crate') {
    const woodMat = makeMat('#9c703e', 0.85);
    const trimMat = makeMat('#6e4b25', 0.88);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.44, 0.52), woodMat);
    box.position.y = 0.22;
    box.castShadow = true;
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 0.54), trimMat);
    strap.position.y = 0.22;
    g.add(box, strap);
    radius = 0.38;
    centerY = 0.22;
    shardColor = '#9c703e';
  } else if (kind === 'lantern') {
    const silkMat = new THREE.MeshStandardMaterial({ color: '#d93d2b', emissive: '#591108', emissiveIntensity: 0.45, roughness: 0.65 });
    const capMat = makeMat('#292420', 0.6);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), silkMat);
    body.scale.set(1, 1.25, 1);
    body.position.y = 0.3;
    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 8), capMat);
    topCap.position.y = 0.58;
    const botCap = topCap.clone();
    botCap.position.y = 0.04;
    g.add(body, topCap, botCap);
    radius = 0.32;
    centerY = 0.3;
    shardColor = '#e04e38';
  } else if (kind === 'melon') {
    const rindMat = makeMat('#3f7d38', 0.55);
    const capMat = makeMat('#22471d', 0.65);
    const melon = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 8), rindMat);
    melon.scale.set(1.12, 0.96, 1.0);
    melon.position.y = 0.2;
    melon.castShadow = true;
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.05), capMat);
    stem.position.y = 0.41;
    g.add(melon, stem);
    radius = 0.28;
    centerY = 0.2;
    shardColor = '#d64545';
  } else {
    // 'pot' (chậu cây / bình gốm)
    const clayMat = makeMat('#b85d3b', 0.78);
    const leafMat = makeMat('#4c853c', 0.8);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.14, 0.34, 10), clayMat);
    pot.position.y = 0.17;
    pot.castShadow = true;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.23, 0.06, 10), clayMat);
    rim.position.y = 0.35;
    g.add(pot, rim);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 5), leafMat);
      leaf.scale.set(1.2, 0.7, 0.9);
      leaf.position.set(Math.cos(a) * 0.09, 0.44 + (i % 2) * 0.04, Math.sin(a) * 0.09);
      g.add(leaf);
    }
    radius = 0.32;
    centerY = 0.28;
    shardColor = '#b85d3b';
  }
  return { mesh: g, radius, centerY, shardColor };
}

function disposeGroup(group) {
  group.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      if (Array.isArray(o.material)) o.material.forEach((m) => m.dispose());
      else o.material.dispose();
    }
  });
}

export class AmbientLifeSystem {
  constructor(scene, MAP, boxes = null) {
    this.scene = scene;
    this.MAP = MAP;
    this.boxes = boxes || buildBoxList(MAP);
    this.root = new THREE.Group();
    scene.add(this.root);

    this.plan = planAmbientLife(MAP);
    this.waterZones = this.plan.waterZones;
    this.fxLevel = 2;
    this.lastAlertAudioAt = 0;

    this.dogs = [];
    this.cats = [];
    this.fish = [];
    this.chickens = [];
    this.pedestrians = [];
    this.props = [];
    this.debris = [];

    this.shardGeo = new THREE.BoxGeometry(0.09, 0.05, 0.09);
    this.featherGeo = new THREE.BoxGeometry(0.075, 0.008, 0.032);
    this.hchStaff = new HchStaffManager(this.root, MAP);
    this.office = MAP.id === 'pho_cong_nghe' ? createOfficeOccupants(this.root, MAP) : null;
    this.street = MAP.id === 'pho_cong_nghe' ? createHchStreet(this.root, buildPedestrianMesh) : null;
    this._buildAll();
  }

  setQuality(fxLevel) {
    this.fxLevel = Math.max(0, Math.min(3, fxLevel | 0));
  }

  _buildAll() {
    for (const d of this.plan.dogs) {
      const m = buildDogMesh(d.breed);
      m.group.position.set(d.x, 0, d.z);
      m.group.rotation.y = d.yaw;
      this.root.add(m.group);
      this.dogs.push({
        spec: d,
        ...m,
        x: d.x, y: 0, z: d.z,
        yaw: d.yaw,
        wpIdx: 1 % d.waypoints.length,
        pauseT: 0,
        fleeT: 0,
        phase: Math.random() * 6.28,
        alive: true,
        deadT: 0,
      });
    }

    for (const c of this.plan.cats) {
      const m = buildCatMesh(c.coat);
      const w = c.wall;
      const inOff = catWallProwlOffset(w);
      const startY = w.topY;
      const sx = w.axis === 'x' ? w.facePos - w.sign * inOff : c.s;
      const sz = w.axis === 'z' ? w.facePos - w.sign * inOff : c.s;
      m.group.position.set(sx, startY, sz);
      this.root.add(m.group);
      this.cats.push({
        spec: c,
        ...m,
        x: sx, y: startY, z: sz,
        s: c.s,
        dirS: 1,
        state: 'prowl', // 'prowl' | 'perch' | 'climb_down' | 'climb_up' | 'falling' | 'dead'
        stateT: 2.0 + Math.random() * 2.5,
        vy: 0,
        phase: c.phase,
        alive: true,
        deadT: 0,
      });
    }

    for (const f of this.plan.fish) {
      const m = buildFishMesh(f.color, f.scale);
      m.group.position.set(f.x, f.waterY + 0.04, f.z);
      m.group.rotation.y = f.yaw;
      this.root.add(m.group);
      this.fish.push({
        spec: f,
        ...m,
        x: f.x, y: f.waterY + 0.04, z: f.z,
        yaw: f.yaw,
        targetYaw: f.yaw,
        jumpT: 0,
        nextJumpIn: 2.5 + Math.random() * 7,
        phase: Math.random() * 6.28,
        alive: true,
        deadT: 0,
      });
    }

    for (const p of this.plan.pedestrians) {
      const m = buildPedestrianMesh(p);
      m.group.position.set(p.x, 0, p.z);
      m.group.rotation.y = p.yaw;
      this.root.add(m.group);
      this.pedestrians.push({
        spec: p,
        ...m,
        x: p.x, y: 0, z: p.z,
        yaw: p.yaw,
        wpIdx: 1 % p.waypoints.length,
        pauseT: 0,
        fleeT: 0,
        fleeX: 0,
        fleeZ: -1,
        phase: Math.random() * 6.28,
        alive: true,
        deadT: 0,
        fallSide: Math.random() < 0.5 ? 1 : -1,
      });
    }

    for (const pr of this.plan.props) {
      const built = buildPropMesh(pr.kind);
      built.mesh.position.set(pr.x, pr.y, pr.z);
      built.mesh.rotation.y = pr.yaw;
      this.root.add(built.mesh);
      this.props.push({
        spec: pr,
        ...built,
        broken: false,
      });
    }

    for (const ch of this.plan.chickens || []) {
      const m = buildChickenMesh(ch.plumage, ch.scale);
      m.group.position.set(ch.x, 0, ch.z);
      m.group.rotation.y = ch.yaw;
      this.root.add(m.group);
      this.chickens.push({
        spec: ch,
        ...m,
        x: ch.x, y: 0, z: ch.z,
        yaw: ch.yaw,
        wpIdx: 1 % ch.waypoints.length,
        peckT: 0,
        fleeT: 0,
        fleeX: 0,
        fleeZ: -1,
        phase: Math.random() * 6.28,
        alive: true,
        deadT: 0,
        fallSide: Math.random() < 0.5 ? 1 : -1,
      });
    }
  }

  reset() {
    for (const d of this.dogs) {
      d.alive = true;
      d.deadT = 0;
      d.fleeT = 0;
      d.pauseT = 0;
      d.wpIdx = 1 % d.spec.waypoints.length;
      d.x = d.spec.x;
      d.y = 0;
      d.z = d.spec.z;
      d.yaw = d.spec.yaw;
      d.group.position.set(d.x, 0, d.z);
      d.group.rotation.set(0, d.yaw, 0);
      for (const l of d.legs) l.rotation.set(0, 0, 0);
      d.tail.rotation.set(0, 0, 0);
      d.head.rotation.set(0, 0, 0);
    }
    for (const c of this.cats) {
      c.alive = true;
      c.deadT = 0;
      c.deadX0 = 0;
      c.vy = 0;
      c.dirS = 1;
      c.state = 'prowl';
      c.stateT = 2 + Math.random() * 2;
      c.s = c.spec.s;
      const w = c.spec.wall;
      const inOff = catWallProwlOffset(w);
      c.x = w.axis === 'x' ? w.facePos - w.sign * inOff : c.s;
      c.z = w.axis === 'z' ? w.facePos - w.sign * inOff : c.s;
      c.y = w.topY;
      c.group.position.set(c.x, c.y, c.z);
      c.group.rotation.order = 'XYZ';
      c.group.rotation.set(0, 0, 0);
      for (const l of c.legs) l.rotation.set(0, 0, 0);
      c.tailPivot.rotation.set(0, 0, 0);
      c.head.rotation.set(0, 0, 0);
    }
    for (const f of this.fish) {
      f.alive = true;
      f.deadT = 0;
      f.jumpT = 0;
      f.nextJumpIn = 2.5 + Math.random() * 7;
      f.x = f.spec.x;
      f.z = f.spec.z;
      f.y = f.spec.waterY + 0.04;
      f.yaw = f.spec.yaw;
      f.targetYaw = f.spec.yaw;
      f.group.position.set(f.x, f.y, f.z);
      f.group.rotation.set(0, f.yaw, 0);
      f.tailPivot.rotation.set(0, 0, 0);
    }
    for (const p of this.pedestrians) {
      p.alive = true;
      p.deadT = 0;
      p.fleeT = 0;
      p.pauseT = 0;
      p.wpIdx = 1 % p.spec.waypoints.length;
      p.x = p.spec.x;
      p.y = 0;
      p.z = p.spec.z;
      p.yaw = p.spec.yaw;
      p.group.position.set(p.x, 0, p.z);
      p.group.rotation.set(0, p.yaw, 0);
      p.bodyRoot.rotation.set(0, 0, 0);
      p.bodyRoot.position.set(0, 0, 0);
      p.armL.rotation.set(0, 0, 0);
      p.armR.rotation.set(0, 0, 0);
      p.legL.rotation.set(0, 0, 0);
      p.legR.rotation.set(0, 0, 0);
    }
    for (const pr of this.props) {
      pr.broken = false;
      pr.mesh.visible = true;
    }
    for (const ch of this.chickens) {
      ch.alive = true;
      ch.deadT = 0;
      ch.fleeT = 0;
      ch.peckT = 0;
      ch.wpIdx = 1 % ch.spec.waypoints.length;
      ch.x = ch.spec.x;
      ch.y = 0;
      ch.z = ch.spec.z;
      ch.yaw = ch.spec.yaw;
      ch.group.position.set(ch.x, 0, ch.z);
      ch.group.rotation.set(0, ch.yaw, 0);
      ch.neckHead.rotation.set(0, 0, 0);
      ch.wingL.rotation.set(0, 0, 0);
      ch.wingR.rotation.set(0, 0, 0);
      for (const l of ch.legs) l.rotation.set(0, 0, 0);
    }
    if (this.hchStaff) this.hchStaff.reset();
    this._clearDebris();
  }

  _clearDebris() {
    for (const item of this.debris) {
      this.root.remove(item.group);
      item.material.dispose();
    }
    this.debris.length = 0;
  }

  _spawnDebris(x, y, z, colorHex, floorY = 0, count = 9, feather = false) {
    if (this.fxLevel <= 0) return;
    const n = this.fxLevel >= 2 ? count : Math.max(4, Math.floor(count * 0.6));
    const mat = makeMat(colorHex, feather ? 0.92 : 0.72);
    const grp = new THREE.Group();
    const geo = feather ? this.featherGeo : this.shardGeo;
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x + (Math.random() - 0.5) * 0.25, y + Math.random() * 0.25, z + (Math.random() - 0.5) * 0.25);
      m.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      const sc = feather ? (0.85 + Math.random() * 0.75) : (0.65 + Math.random() * 0.9);
      m.scale.set(sc, sc * 0.75, sc);
      m.userData.vel = feather
        ? new THREE.Vector3((Math.random() - 0.5) * 3.0, 2.0 + Math.random() * 2.6, (Math.random() - 0.5) * 3.0)
        : new THREE.Vector3((Math.random() - 0.5) * 4.4, 1.8 + Math.random() * 3.0, (Math.random() - 0.5) * 4.4);
      m.userData.spin = new THREE.Vector3((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 14);
      m.userData.gravity = feather ? 2.8 : 9.8;
      grp.add(m);
    }
    this.root.add(grp);
    this.debris.push({ group: grp, material: mat, age: 0, floorY });
    while (this.debris.length > 14) {
      const old = this.debris.shift();
      this.root.remove(old.group);
      old.material.dispose();
    }
  }

  _isWalkable(x, z, r = 0.45) {
    const half = (Number(this.MAP?.size) || 64) * 0.5;
    if (Math.abs(x) > half - 1.3 || Math.abs(z) > half - 1.3) return false;
    if (this.MAP?.theme?.ground?.kind === 'water') return false;
    for (const wz of this.waterZones) {
      if (x >= wz.minX - r && x <= wz.maxX + r && z >= wz.minZ - r && z <= wz.maxZ + r) return false;
    }
    for (const b of this.boxes) {
      if (b.minY > 1.8 || b.maxY < 0.08) continue;
      if (x >= b.minX - r && x <= b.maxX + r && z >= b.minZ - r && z <= b.maxZ + r) return false;
    }
    return true;
  }

  _pickEscapeDir(x, z, threatX, threatZ) {
    const awayAng = Math.atan2(x - threatX, z - threatZ);
    const offsets = [0, 0.5, -0.5, 1.0, -1.0, 1.5, -1.5, Math.PI];
    for (const off of offsets) {
      const a = awayAng + off;
      const nx = x + Math.sin(a) * 2.2;
      const nz = z + Math.cos(a) * 2.2;
      if (this._isWalkable(nx, nz, 0.5)) return { dx: Math.sin(a), dz: Math.cos(a) };
    }
    return { dx: Math.sin(awayAng), dz: Math.cos(awayAng) };
  }

  _triggerPanicNear(px, pz, rad, threatX, threatZ, cam, audio) {
    let played = false;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    for (const p of this.pedestrians) {
      if (!p.alive) continue;
      if (Math.hypot(p.x - px, p.z - pz) <= rad) {
        const wasCalm = p.fleeT <= 0.2;
        p.fleeT = 5.5;
        p.pauseT = 0;
        const dir = this._pickEscapeDir(p.x, p.z, threatX, threatZ);
        p.fleeX = dir.dx;
        p.fleeZ = dir.dz;
        if (wasCalm && !played && audio && cam && now - this.lastAlertAudioAt > 450) {
          played = true;
          this.lastAlertAudioAt = now;
          audio.civilianGasp(p.x - cam.position.x, p.z - cam.position.z, cam.rotation.y, true);
        }
      }
    }
    for (const d of this.dogs) {
      if (!d.alive) continue;
      if (Math.hypot(d.x - px, d.z - pz) <= rad * 0.85) {
        const wasCalm = d.fleeT <= 0.2;
        d.fleeT = 3.8;
        d.pauseT = 0;
        if (wasCalm && audio && cam && now - this.lastAlertAudioAt > 450) {
          this.lastAlertAudioAt = now;
          audio.dogBark(d.x - cam.position.x, d.z - cam.position.z, cam.rotation.y);
        }
      }
    }
    for (const ch of this.chickens) {
      if (!ch.alive) continue;
      if (Math.hypot(ch.x - px, ch.z - pz) <= rad * 0.8) {
        const wasCalm = ch.fleeT <= 0.2;
        ch.fleeT = 4.2;
        ch.peckT = 0;
        const dir = this._pickEscapeDir(ch.x, ch.z, threatX, threatZ);
        ch.fleeX = dir.dx;
        ch.fleeZ = dir.dz;
        if (wasCalm && audio && cam && now - this.lastAlertAudioAt > 450) {
          this.lastAlertAudioAt = now;
          audio.chickenCluck(ch.x - cam.position.x, ch.z - cam.position.z, cam.rotation.y, true);
        }
      }
    }
  }

  handleShot(from, to, weapon, cam, audio, fx) {
    if (!from || !to) return null;
    const [ax, ay, az] = from;
    const [bx, by, bz] = to;
    let best = null; // { kind, t, obj, dist }

    for (const pr of this.props) {
      if (pr.broken) continue;
      const res = distSqPointToSegment(pr.spec.x, pr.spec.y + pr.centerY, pr.spec.z, ax, ay, az, bx, by, bz);
      if (res.distSq <= pr.radius * pr.radius && (!best || res.t < best.t)) {
        best = { kind: 'prop', t: res.t, obj: pr };
      }
    }
    for (const d of this.dogs) {
      if (!d.alive) continue;
      const res = distSqPointToSegment(d.x, d.y + 0.3, d.z, ax, ay, az, bx, by, bz);
      if (res.distSq <= 0.42 * 0.42 && (!best || res.t < best.t)) {
        best = { kind: 'dog', t: res.t, obj: d };
      }
    }
    for (const c of this.cats) {
      if (!c.alive) continue;
      const res = distSqPointToSegment(c.x, c.y + 0.2, c.z, ax, ay, az, bx, by, bz);
      if (res.distSq <= 0.34 * 0.34 && (!best || res.t < best.t)) {
        best = { kind: 'cat', t: res.t, obj: c };
      }
    }
    for (const f of this.fish) {
      if (!f.alive) continue;
      const res = distSqPointToSegment(f.x, f.y + 0.05, f.z, ax, ay, az, bx, by, bz);
      const r = 0.42 * f.spec.scale;
      if (res.distSq <= r * r && (!best || res.t < best.t)) {
        best = { kind: 'fish', t: res.t, obj: f };
      }
    }
    for (const p of this.pedestrians) {
      if (!p.alive) continue;
      // Kiểm tra cả thân (y+0.7) và đầu/vai (y+1.35)
      const rTorso = distSqPointToSegment(p.x, p.y + 0.72, p.z, ax, ay, az, bx, by, bz);
      const rHead = distSqPointToSegment(p.x, p.y + 1.35, p.z, ax, ay, az, bx, by, bz);
      const res = rHead.distSq < rTorso.distSq ? rHead : rTorso;
      if (res.distSq <= 0.44 * 0.44 && (!best || res.t < best.t)) {
        best = { kind: 'ped', t: res.t, obj: p };
      }
    }
    for (const ch of this.chickens) {
      if (!ch.alive) continue;
      const res = distSqPointToSegment(ch.x, ch.y + 0.25, ch.z, ax, ay, az, bx, by, bz);
      if (res.distSq <= 0.34 * 0.34 && (!best || res.t < best.t)) {
        best = { kind: 'chicken', t: res.t, obj: ch };
      }
    }

    const cx = cam ? cam.position.x : ax;
    const cz = cam ? cam.position.z : az;
    const cyaw = cam ? cam.rotation.y : 0;

    if (best) {
      const o = best.obj;
      if (best.kind === 'prop') {
        o.broken = true;
        o.mesh.visible = false;
        this._spawnDebris(o.spec.x, o.spec.y + o.centerY, o.spec.z, o.shardColor, o.spec.y, 10);
        if (fx) fx.burst([o.spec.x, o.spec.y + o.centerY, o.spec.z], [0, 1, 0], 10, [1.4, 1.1, 0.75], 4.2);
        if (audio) audio.propBreak(o.spec.kind, o.spec.x - cx, o.spec.z - cz, cyaw);
      } else if (best.kind === 'dog') {
        o.alive = false;
        o.deadT = 0;
        if (fx) fx.impact([o.x, o.y + 0.3, o.z], [0, 1, 0], true);
        if (audio) audio.dogYelp(o.x - cx, o.z - cz, cyaw);
      } else if (best.kind === 'cat') {
        o.alive = false;
        o.deadT = 0;
        o.deadX0 = o.group.rotation.x;
        o.state = 'falling';
        o.vy = 1.2;
        if (fx) fx.impact([o.x, o.y + 0.2, o.z], [0, 1, 0], true);
        if (audio) audio.catMeow(o.x - cx, o.z - cz, cyaw);
      } else if (best.kind === 'fish') {
        o.alive = false;
        o.deadT = 0;
        if (fx) fx.burst([o.x, o.spec.waterY + 0.08, o.z], [0, 1, 0], 14, [0.95, 1.4, 1.65], 4.8);
        if (audio) audio.waterSplash(o.x - cx, o.z - cz, cyaw);
      } else if (best.kind === 'ped') {
        o.alive = false;
        o.deadT = 0;
        if (fx) fx.impact([o.x, o.y + 1.1, o.z], [0, 1, 0], true);
        if (audio) audio.civilianGasp(o.x - cx, o.z - cz, cyaw, false);
      } else if (best.kind === 'chicken') {
        o.alive = false;
        o.deadT = 0;
        this._spawnDebris(o.x, o.y + 0.28, o.z, o.spec.plumage.feather, 0, 14, true);
        if (fx) fx.burst([o.x, o.y + 0.28, o.z], [0, 1, 0], 12, [1.5, 1.35, 1.1], 4.2);
        if (audio) audio.chickenCluck(o.x - cx, o.z - cz, cyaw, false);
      }
    } else if (weapon !== 'knife') {
      const wh = segmentWaterHit(ax, ay, az, bx, by, bz, this.waterZones);
      if (wh) {
        if (fx) fx.burst([wh.x, wh.y + 0.06, wh.z], [0, 1, 0], 12, [0.95, 1.35, 1.6], 4.2);
        if (audio) audio.waterSplash(wh.x - cx, wh.z - cz, cyaw);
      }
    }

    // Kiểm tra đạn bắn gần để dân sợ hãi chạy trốn, chó sủa & gà đập cánh chạy (bỏ qua đâm dao)
    if (weapon !== 'knife') {
      const nowAlert = typeof performance !== 'undefined' ? performance.now() : Date.now();
      let panicked = false;
      for (const p of this.pedestrians) {
        if (!p.alive) continue;
        const r = distSqPointToSegment(p.x, p.y + 1.0, p.z, ax, ay, az, bx, by, bz);
        if (r.distSq <= 7.2 * 7.2) {
          const wasCalm = p.fleeT <= 0.2;
          p.fleeT = 5.5;
          p.pauseT = 0;
          const closestX = ax + (bx - ax) * r.t;
          const closestZ = az + (bz - az) * r.t;
          const dir = this._pickEscapeDir(p.x, p.z, closestX, closestZ);
          p.fleeX = dir.dx;
          p.fleeZ = dir.dz;
          if (wasCalm && !panicked && audio && cam && nowAlert - this.lastAlertAudioAt > 450) {
            panicked = true;
            this.lastAlertAudioAt = nowAlert;
            audio.civilianGasp(p.x - cx, p.z - cz, cyaw, true);
          }
        }
      }
      for (const d of this.dogs) {
        if (!d.alive) continue;
        const r = distSqPointToSegment(d.x, d.y + 0.3, d.z, ax, ay, az, bx, by, bz);
        if (r.distSq <= 5.5 * 5.5) {
          const wasCalm = d.fleeT <= 0.2;
          d.fleeT = 3.5;
          d.pauseT = 0;
          if (wasCalm && audio && cam && nowAlert - this.lastAlertAudioAt > 450) {
            this.lastAlertAudioAt = nowAlert;
            audio.dogBark(d.x - cx, d.z - cz, cyaw);
          }
        }
      }
      for (const ch of this.chickens) {
        if (!ch.alive) continue;
        const r = distSqPointToSegment(ch.x, ch.y + 0.25, ch.z, ax, ay, az, bx, by, bz);
        if (r.distSq <= 5.5 * 5.5) {
          const wasCalm = ch.fleeT <= 0.2;
          ch.fleeT = 4.0;
          ch.peckT = 0;
          const closestX = ax + (bx - ax) * r.t;
          const closestZ = az + (bz - az) * r.t;
          const dir = this._pickEscapeDir(ch.x, ch.z, closestX, closestZ);
          ch.fleeX = dir.dx;
          ch.fleeZ = dir.dz;
          if (wasCalm && audio && cam && nowAlert - this.lastAlertAudioAt > 450) {
            this.lastAlertAudioAt = nowAlert;
            audio.chickenCluck(ch.x - cx, ch.z - cz, cyaw, true);
          }
        }
      }
      if (this.hchStaff) this.hchStaff.handleShot(from, to, cam, audio);
    }

    return best;
  }

  handleExplosion(pos, cam, audio, fx) {
    if (!pos) return;
    const [ex, ey, ez] = pos;
    const cx = cam ? cam.position.x : ex;
    const cz = cam ? cam.position.z : ez;
    const cyaw = cam ? cam.rotation.y : 0;

    for (const pr of this.props) {
      if (pr.broken) continue;
      if (Math.hypot(pr.spec.x - ex, pr.spec.y - ey, pr.spec.z - ez) <= 6.5) {
        pr.broken = true;
        pr.mesh.visible = false;
        this._spawnDebris(pr.spec.x, pr.spec.y + pr.centerY, pr.spec.z, pr.shardColor, pr.spec.y, 9);
        if (audio) audio.propBreak(pr.spec.kind, pr.spec.x - cx, pr.spec.z - cz, cyaw);
      }
    }
    for (const d of this.dogs) {
      if (d.alive && Math.hypot(d.x - ex, d.y - ey, d.z - ez) <= 6.2) {
        d.alive = false;
        d.deadT = 0;
        if (audio) audio.dogYelp(d.x - cx, d.z - cz, cyaw);
      }
    }
    for (const c of this.cats) {
      if (c.alive && Math.hypot(c.x - ex, c.y - ey, c.z - ez) <= 6.2) {
        c.alive = false;
        c.deadT = 0;
        c.deadX0 = c.group.rotation.x;
        c.state = 'falling';
        c.vy = 2.4;
        if (audio) audio.catMeow(c.x - cx, c.z - cz, cyaw);
      }
    }
    for (const f of this.fish) {
      if (f.alive && Math.hypot(f.x - ex, f.y - ey, f.z - ez) <= 6.5) {
        f.alive = false;
        f.deadT = 0;
        if (fx) fx.burst([f.x, f.spec.waterY + 0.1, f.z], [0, 1, 0], 14, [0.95, 1.4, 1.65], 5.2);
      }
    }
    for (const p of this.pedestrians) {
      if (p.alive && Math.hypot(p.x - ex, p.y - ey, p.z - ez) <= 5.8) {
        p.alive = false;
        p.deadT = 0;
        if (audio) audio.civilianGasp(p.x - cx, p.z - cz, cyaw, false);
      }
    }
    for (const ch of this.chickens) {
      if (ch.alive && Math.hypot(ch.x - ex, ch.y - ey, ch.z - ez) <= 6.0) {
        ch.alive = false;
        ch.deadT = 0;
        this._spawnDebris(ch.x, ch.y + 0.28, ch.z, ch.spec.plumage.feather, 0, 14, true);
        if (audio) audio.chickenCluck(ch.x - cx, ch.z - cz, cyaw, false);
      }
    }
    this._triggerPanicNear(ex, ez, 16.0, ex, ez, cam, audio);
    if (this.hchStaff) this.hchStaff.handleExplosion(pos, cam, audio);
  }

  update(dt, time = 0, camPos = null) {
    const step = Math.min(dt, 0.05);
    this._updateDogs(step);
    this._updateCats(step);
    this._updateFish(step, time);
    this._updateChickens(step);
    this.office?.update(step);
    this.street?.update(step);
    this._updatePedestrians(step);
    this._updateDebris(step);
    if (this.hchStaff) this.hchStaff.update(step, camPos);
  }

  _updateDogs(dt) {
    for (const d of this.dogs) {
      if (!d.alive) {
        d.deadT = Math.min(1, d.deadT + dt * 5.2);
        d.group.rotation.z = d.deadT * (Math.PI * 0.5);
        d.group.position.set(d.x, 0.12 * d.deadT, d.z);
        continue;
      }
      if (d.fleeT > 0) d.fleeT = Math.max(0, d.fleeT - dt);
      if (d.pauseT > 0) {
        d.pauseT -= dt;
        d.phase += dt * 4;
        d.tail.rotation.y = Math.sin(d.phase * 2.2) * 0.45;
        d.head.rotation.x = Math.sin(d.phase) * 0.14;
        for (const l of d.legs) l.rotation.x = 0;
        continue;
      }
      const wps = d.spec.waypoints;
      const tgt = wps[d.wpIdx % wps.length];
      const dx = tgt.x - d.x;
      const dz = tgt.z - d.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.75) {
        d.wpIdx = (d.wpIdx + 1) % wps.length;
        if (d.fleeT <= 0 && Math.random() < 0.35) d.pauseT = 0.8 + Math.random() * 1.4;
        continue;
      }
      const spd = d.fleeT > 0 ? d.spec.speed * 2.1 : d.spec.speed;
      const nx = d.x + (dx / dist) * spd * dt;
      const nz = d.z + (dz / dist) * spd * dt;
      if (this._isWalkable(nx, nz, 0.35)) {
        d.x = nx;
        d.z = nz;
      } else {
        d.wpIdx = (d.wpIdx + 1) % wps.length;
      }
      d.yaw = Math.atan2(-dx, -dz);
      d.phase += dt * (d.fleeT > 0 ? 18 : 11);
      const sw = Math.sin(d.phase) * 0.55;
      d.legs[0].rotation.x = sw;
      d.legs[1].rotation.x = -sw;
      d.legs[2].rotation.x = -sw;
      d.legs[3].rotation.x = sw;
      d.tail.rotation.y = Math.sin(d.phase * 1.3) * 0.5;
      d.head.rotation.x = 0;
      d.group.position.set(d.x, Math.abs(Math.sin(d.phase)) * 0.035, d.z);
      d.group.rotation.set(0, d.yaw, 0);
    }
  }

  _updateCats(dt) {
    for (const c of this.cats) {
      const w = c.spec.wall;
      if (!c.alive) {
        c.deadT = Math.min(1, c.deadT + dt * 3.5);
        if (c.y > 0.09) {
          c.vy -= 14.5 * dt;
          c.y = Math.max(0.09, c.y + c.vy * dt);
        }
        c.group.position.set(c.x, c.y, c.z);
        c.group.rotation.z = c.deadT * (Math.PI * 0.5);
        c.group.rotation.x = (c.deadX0 || 0) * (1 - c.deadT);
        continue;
      }
      c.phase += dt * 10;
      c.stateT -= dt;

      if (c.state === 'prowl') {
        const spd = 1.35;
        c.s += c.dirS * spd * dt;
        if (c.s >= w.maxS) { c.s = w.maxS; c.dirS = -1; }
        else if (c.s <= w.minS) { c.s = w.minS; c.dirS = 1; }
        const inOff = catWallProwlOffset(w);
        c.x = w.axis === 'x' ? w.facePos - w.sign * inOff : c.s;
        c.z = w.axis === 'z' ? w.facePos - w.sign * inOff : c.s;
        c.y = w.topY;
        const yaw = w.axis === 'z' ? (c.dirS > 0 ? -Math.PI * 0.5 : Math.PI * 0.5) : (c.dirS > 0 ? Math.PI : 0);
        c.group.position.set(c.x, c.y, c.z);
        c.group.rotation.set(0, yaw, 0);
        const sw = Math.sin(c.phase) * 0.48;
        c.legs[0].rotation.x = sw; c.legs[1].rotation.x = -sw;
        c.legs[2].rotation.x = -sw; c.legs[3].rotation.x = sw;
        c.tailPivot.rotation.y = Math.sin(c.phase * 0.45) * 0.45;
        if (c.stateT <= 0) {
          c.state = Math.random() < 0.65 ? 'climb_down' : 'perch';
          c.stateT = c.state === 'perch' ? 1.8 + Math.random() * 1.8 : 4.0;
        }
      } else if (c.state === 'perch') {
        c.group.position.set(c.x, w.topY, c.z);
        for (const l of c.legs) l.rotation.x = 0;
        c.tailPivot.rotation.y = Math.sin(c.phase * 0.5) * 0.65;
        c.head.rotation.y = Math.sin(c.phase * 0.22) * 0.35;
        if (c.stateT <= 0) {
          c.state = 'climb_down';
          c.stateT = 4.0;
          c.head.rotation.y = 0;
        }
      } else if (c.state === 'climb_down' || c.state === 'climb_up') {
        const up = c.state === 'climb_up';
        c.y += (up ? 1.25 : -1.15) * dt;
        // Đưa mèo áp sát mặt bên của bức tường
        const wallOff = 0.14;
        c.x = w.axis === 'x' ? w.facePos + w.sign * wallOff : c.s;
        c.z = w.axis === 'z' ? w.facePos + w.sign * wallOff : c.s;
        // Quay bụng áp vào tường, đầu hướng lên (climb_up) hoặc hướng xuống (climb_down)
        const faceYaw = w.axis === 'z'
          ? (up ? (w.sign > 0 ? 0 : Math.PI) : (w.sign > 0 ? Math.PI : 0))
          : (up ? (w.sign > 0 ? Math.PI * 0.5 : -Math.PI * 0.5) : (w.sign > 0 ? -Math.PI * 0.5 : Math.PI * 0.5));
        c.group.position.set(c.x, c.y, c.z);
        c.group.rotation.order = 'YXZ';
        c.group.rotation.set(up ? Math.PI * 0.46 : -Math.PI * 0.46, faceYaw, 0);
        const scr = Math.sin(c.phase * 1.4) * 0.6;
        c.legs[0].rotation.x = scr; c.legs[1].rotation.x = -scr;
        c.legs[2].rotation.x = -scr; c.legs[3].rotation.x = scr;
        if (!up && c.y <= 0.35) {
          c.y = 0.35;
          c.state = 'climb_up';
        } else if (up && c.y >= w.topY) {
          c.y = w.topY;
          c.group.rotation.order = 'XYZ';
          c.state = 'prowl';
          c.stateT = 2.4 + Math.random() * 2.5;
        }
      }
    }
  }

  _updateFish(dt, time) {
    for (const f of this.fish) {
      const wz = f.spec.zone;
      if (!f.alive) {
        f.deadT = Math.min(1, f.deadT + dt * 4.5);
        f.y = f.spec.waterY + 0.03 + Math.sin(time * 2.2 + f.phase) * 0.015;
        f.group.position.set(f.x, f.y, f.z);
        f.group.rotation.set(0, f.yaw, f.deadT * Math.PI);
        continue;
      }
      f.phase += dt * 9;
      f.nextJumpIn -= dt;
      if (f.nextJumpIn <= 0 && f.jumpT <= 0) {
        f.jumpT = 0.65;
        f.nextJumpIn = 4.0 + Math.random() * 7.5;
      }
      let jumpOffset = 0;
      let pitch = 0;
      if (f.jumpT > 0) {
        f.jumpT = Math.max(0, f.jumpT - dt);
        const u = 1 - f.jumpT / 0.65;
        jumpOffset = Math.sin(u * Math.PI) * 0.48;
        pitch = Math.cos(u * Math.PI) * 0.55;
      }

      const spd = f.spec.speed * (f.jumpT > 0 ? 1.45 : 1.0);
      const nx = f.x - Math.sin(f.yaw) * spd * dt;
      const nz = f.z - Math.cos(f.yaw) * spd * dt;
      const pad = 0.85;
      const inBounds = nx > wz.minX + pad && nx < wz.maxX - pad && nz > wz.minZ + pad && nz < wz.maxZ - pad
        && pointClearInWater(nx, nz, f.spec.waterY, 0.7, this.boxes);
      if (inBounds) {
        f.x = nx;
        f.z = nz;
        f.yaw += Math.sin(time * 0.9 + f.phase) * 0.45 * dt;
      } else {
        f.yaw += Math.PI * 0.65 + (Math.random() - 0.5) * 0.6;
      }
      f.y = f.spec.waterY + 0.04 + jumpOffset;
      f.tailPivot.rotation.y = Math.sin(f.phase) * 0.52;
      f.group.position.set(f.x, f.y, f.z);
      f.group.rotation.set(pitch, f.yaw, 0);
    }
  }

  _updateChickens(dt) {
    for (const ch of this.chickens) {
      if (!ch.alive) {
        ch.deadT = Math.min(1, ch.deadT + dt * 5.8);
        ch.group.rotation.z = ch.deadT * ch.fallSide * (Math.PI * 0.5);
        ch.group.position.set(ch.x, 0.1 * ch.deadT, ch.z);
        continue;
      }
      if (ch.fleeT > 0) {
        ch.fleeT = Math.max(0, ch.fleeT - dt);
        const spd = ch.spec.speed * 2.55;
        let nx = ch.x + ch.fleeX * spd * dt;
        let nz = ch.z + ch.fleeZ * spd * dt;
        if (!this._isWalkable(nx, nz, 0.32)) {
          const alt = this._pickEscapeDir(ch.x, ch.z, ch.x + ch.fleeX, ch.z + ch.fleeZ);
          ch.fleeX = alt.dx;
          ch.fleeZ = alt.dz;
          nx = ch.x + ch.fleeX * spd * dt;
          nz = ch.z + ch.fleeZ * spd * dt;
        }
        if (this._isWalkable(nx, nz, 0.32)) {
          ch.x = nx;
          ch.z = nz;
        }
        ch.yaw = Math.atan2(-ch.fleeX, -ch.fleeZ);
        ch.phase += dt * 22;
        const sw = Math.sin(ch.phase) * 0.65;
        ch.legs[0].rotation.x = sw;
        ch.legs[1].rotation.x = -sw;
        const flap = Math.abs(Math.sin(ch.phase * 1.4)) * 0.95;
        ch.wingL.rotation.z = flap;
        ch.wingR.rotation.z = -flap;
        ch.neckHead.rotation.x = -0.15 + Math.sin(ch.phase * 1.5) * 0.18;
        ch.group.position.set(ch.x, Math.abs(Math.sin(ch.phase * 0.9)) * 0.045, ch.z);
        ch.group.rotation.set(0, ch.yaw, 0);
        continue;
      }

      if (ch.peckT > 0) {
        ch.peckT -= dt;
        ch.phase += dt * 14;
        ch.legs[0].rotation.x = 0;
        ch.legs[1].rotation.x = 0;
        ch.wingL.rotation.z = 0;
        ch.wingR.rotation.z = 0;
        ch.neckHead.rotation.x = 0.62 + Math.abs(Math.sin(ch.phase)) * 0.56;
        continue;
      }

      const wps = ch.spec.waypoints;
      const tgt = wps[ch.wpIdx % wps.length];
      const dx = tgt.x - ch.x;
      const dz = tgt.z - ch.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.65) {
        ch.wpIdx = (ch.wpIdx + 1) % wps.length;
        if (Math.random() < 0.55) ch.peckT = 1.0 + Math.random() * 1.5;
        continue;
      }
      const nx = ch.x + (dx / dist) * ch.spec.speed * dt;
      const nz = ch.z + (dz / dist) * ch.spec.speed * dt;
      if (this._isWalkable(nx, nz, 0.3)) {
        ch.x = nx;
        ch.z = nz;
      } else {
        ch.wpIdx = (ch.wpIdx + 1) % wps.length;
      }
      ch.yaw = Math.atan2(-dx, -dz);
      ch.phase += dt * 12;
      const sw = Math.sin(ch.phase) * 0.45;
      ch.legs[0].rotation.x = sw;
      ch.legs[1].rotation.x = -sw;
      ch.wingL.rotation.z = 0;
      ch.wingR.rotation.z = 0;
      ch.neckHead.rotation.x = Math.sin(ch.phase * 1.5) * 0.2;
      ch.group.position.set(ch.x, Math.abs(Math.sin(ch.phase)) * 0.02, ch.z);
      ch.group.rotation.set(0, ch.yaw, 0);
    }
  }

  _updatePedestrians(dt) {
    for (const p of this.pedestrians) {
      if (!p.alive) {
        p.deadT = Math.min(1, p.deadT + dt * 4.5);
        p.bodyRoot.rotation.x = p.deadT * p.fallSide * (Math.PI * 0.48);
        p.bodyRoot.position.y = p.deadT * 0.14;
        continue;
      }
      if (p.fleeT > 0) {
        p.fleeT = Math.max(0, p.fleeT - dt);
        const spd = 4.9;
        let nx = p.x + p.fleeX * spd * dt;
        let nz = p.z + p.fleeZ * spd * dt;
        if (!this._isWalkable(nx, nz, 0.45)) {
          const alt = this._pickEscapeDir(p.x, p.z, p.x + p.fleeX, p.z + p.fleeZ);
          p.fleeX = alt.dx;
          p.fleeZ = alt.dz;
          nx = p.x + p.fleeX * spd * dt;
          nz = p.z + p.fleeZ * spd * dt;
        }
        if (this._isWalkable(nx, nz, 0.45)) {
          p.x = nx;
          p.z = nz;
        }
        p.yaw = Math.atan2(-p.fleeX, -p.fleeZ);
        p.phase += dt * 15;
        const sw = Math.sin(p.phase) * 0.72;
        p.legL.rotation.x = sw;
        p.legR.rotation.x = -sw;
        // Giơ hai tay lên trời vẫy hoảng hốt
        p.armL.rotation.x = -2.65 + Math.sin(p.phase * 1.4) * 0.3;
        p.armR.rotation.x = -2.65 - Math.sin(p.phase * 1.4) * 0.3;
        p.armL.rotation.z = -0.35;
        p.armR.rotation.z = 0.35;
        p.group.position.set(p.x, 0, p.z);
        p.group.rotation.y = p.yaw;
        continue;
      }

      if (p.pauseT > 0) {
        p.pauseT -= dt;
        p.legL.rotation.x = 0; p.legR.rotation.x = 0;
        p.armL.rotation.set(0, 0, 0);
        p.armR.rotation.set(0, 0, 0);
        continue;
      }

      const wps = p.spec.waypoints;
      const tgt = wps[p.wpIdx % wps.length];
      const dx = tgt.x - p.x;
      const dz = tgt.z - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.85) {
        p.wpIdx = (p.wpIdx + 1) % wps.length;
        if (Math.random() < 0.4) p.pauseT = 1.0 + Math.random() * 1.6;
        continue;
      }
      const nx = p.x + (dx / dist) * p.spec.speed * dt;
      const nz = p.z + (dz / dist) * p.spec.speed * dt;
      if (this._isWalkable(nx, nz, 0.45)) {
        p.x = nx;
        p.z = nz;
      } else {
        p.wpIdx = (p.wpIdx + 1) % wps.length;
      }
      p.yaw = Math.atan2(-dx, -dz);
      p.phase += dt * 7.2;
      const sw = Math.sin(p.phase) * 0.45;
      p.legL.rotation.x = sw;
      p.legR.rotation.x = -sw;
      p.armL.rotation.set(-sw * 0.7, 0, 0);
      p.armR.rotation.set(sw * 0.7, 0, 0);
      p.group.position.set(p.x, 0, p.z);
      p.group.rotation.y = p.yaw;
    }
  }

  _updateDebris(dt) {
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const item = this.debris[i];
      item.age += dt;
      for (const m of item.group.children) {
        const v = m.userData.vel;
        const s = m.userData.spin;
        const g = m.userData.gravity || 9.8;
        v.y -= g * dt;
        m.position.addScaledVector(v, dt);
        if (m.position.y < item.floorY + 0.03) {
          m.position.y = item.floorY + 0.03;
          v.y *= -0.32;
          v.x *= 0.68;
          v.z *= 0.68;
          s.multiplyScalar(0.55);
        }
        m.rotation.x += s.x * dt;
        m.rotation.y += s.y * dt;
        m.rotation.z += s.z * dt;
      }
      if (item.age >= 5.5) {
        this.root.remove(item.group);
        item.material.dispose();
        this.debris.splice(i, 1);
      }
    }
  }

  dispose() {
    this._clearDebris();
    if (this.hchStaff) this.hchStaff.dispose();
    this.shardGeo.dispose();
    this.featherGeo.dispose();
    this.street?.dispose();
    disposeGroup(this.root);
    this.scene.remove(this.root);
  }
}

