import fs from 'fs';
import path from 'path';
import assert from 'assert';
import { rankKillers, relBearing } from '../src/ui/hudextras.js';
import { deriveBombSites, worldToRadar, hasLineOfSight, collectRadarEnemies } from '../src/ui/radar.js';

// Test hudextras
const r = rankKillers([{ id: 1, k: 2, d: 1 }, { id: 2, k: 5, d: 3 }, { id: 3, k: 5, d: 1 }, { id: 4, k: 0, d: 0 }, { id: 5, k: 1, d: 0 }, { id: 6, k: 3, d: 0 }]);
assert.deepStrictEqual(r.map((p) => p.id), [3, 2, 6, 1, 5]);
assert(Math.abs(relBearing(0, -10, 0)) < 1e-9);            // trước mặt (-Z), yaw 0
assert(Math.abs(relBearing(0, 10, 0)) > 3.1);            // phía sau
const right = relBearing(10, 0, 0);
assert(right < 0, 'bên phải (+X) phải âm'); // yaw dương = quay trái
assert(Math.abs(relBearing(-10, 0, Math.PI / 2)) < 1e-9);    // quay trái 90° thì -X ở trước mặt

// Test worldToRadar projection & clamping
const fwd = worldToRadar(0, -17, 0, 0, 0, 34, 68);
assert(Math.abs(fwd.x) < 1e-6 && Math.abs(fwd.y + 34) < 1e-6 && !fwd.clamped, 'forward maps to -Y (up) on radar');

const rgt = worldToRadar(17, 0, 0, 0, 0, 34, 68);
assert(Math.abs(rgt.x - 34) < 1e-6 && Math.abs(rgt.y) < 1e-6 && !rgt.clamped, 'right maps to +X on radar');

const rot = worldToRadar(-17, 0, 0, 0, Math.PI / 2, 34, 68);
assert(Math.abs(rot.x) < 1e-6 && Math.abs(rot.y + 34) < 1e-6, 'rotating yaw +90deg makes -X forward (up)');

const far = worldToRadar(0, -100, 0, 0, 0, 34, 68);
assert(far.clamped && Math.abs(Math.hypot(far.x, far.y) - 68) < 1e-6, 'distant marker clamps onto radar rim');

// Test LOS & enemy visibility filtering
const wall = [{ minX: -2, maxX: 2, minY: 0, maxY: 3, minZ: -6, maxZ: -4 }];
assert.strictEqual(hasLineOfSight(0, 0, 0, -12, wall), false, 'tall wall blocks radar LOS');
assert.strictEqual(hasLineOfSight(0, 0, 8, -12, wall), true, 'open flank has clear LOS');

const shotTimes = new Map([[202, 5000]]);
const spotMemory = new Map();
const enemies = [
  { id: 201, x: 0, z: -20, yaw: 0 }, // behind wall & silent & far
  { id: 202, x: 0, z: -22, yaw: 0 }, // behind wall but just shot
  { id: 203, x: 8, z: -15, yaw: 0 }, // visible in open LOS
];
const spotted = collectRadarEnemies({
  enemies,
  observer: { x: 0, z: 0 },
  mates: [],
  boxes: wall,
  shotTimes,
  spotMemory,
  now: 5500,
});
assert.deepStrictEqual(spotted.map((e) => e.id), [202, 203]);
assert.strictEqual(spotted.find((e) => e.id === 202).firing, true);
assert.strictEqual(spotted.find((e) => e.id === 203).spotted, true);

// Teammate sharing LOS reveals enemy 201
const shared = collectRadarEnemies({
  enemies: [{ id: 201, x: 0, z: -20, yaw: 0 }],
  observer: { x: 0, z: 0 },
  mates: [{ x: 10, z: -20 }],
  boxes: wall,
  shotTimes: new Map(),
  spotMemory: new Map(),
  now: 6000,
});
assert.strictEqual(shared.length, 1, 'teammate LOS reveals enemy on team radar');

// Test deriveBombSites across all 28 maps
const mapsDir = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../assets/maps');
const mapFiles = fs.readdirSync(mapsDir).filter((f) => f.endsWith('.json'));
assert(mapFiles.length >= 28, `expected >= 28 map JSONs, got ${mapFiles.length}`);
for (const file of mapFiles) {
  const data = JSON.parse(fs.readFileSync(path.join(mapsDir, file), 'utf8'));
  const sites = deriveBombSites(data);
  assert.strictEqual(sites.length, 2, `${file}: expected 2 bomb sites`);
  assert.deepStrictEqual(sites.map((s) => s.id), ['A', 'B'], `${file}: site ids should be A and B`);
  const half = (Number(data.size) || 70) / 2;
  for (const s of sites) {
    assert(Number.isFinite(s.x) && Number.isFinite(s.z), `${file}: site ${s.id} finite coords`);
    assert(Math.abs(s.x) <= half && Math.abs(s.z) <= half, `${file}: site ${s.id} inside arena bounds`);
  }
  assert(Math.hypot(sites[0].x - sites[1].x, sites[0].z - sites[1].z) >= 8, `${file}: A and B separated`);
}

console.log('ok');
