import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { planWaterFeatures, classifyWaterStyle } from '../src/gfx/water.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const mapsDir = path.resolve(__dirname, '../assets/maps');
const waterMaps = [];

for (const f of fs.readdirSync(mapsDir).filter((x) => x.endsWith('.json') && x !== 'catalog.json').sort()) {
  const map = JSON.parse(fs.readFileSync(path.join(mapsDir, f), 'utf8'));
  const plan = planWaterFeatures(map);
  if (plan.waterPlaneCount > 0) {
    waterMaps.push({ id: map.id, ...plan });
    assert.ok(plan.shores.length > 0, `${map.id}: water map should generate shoreline wave strips`);
    for (const s of plan.shores) {
      assert.ok(Number.isFinite(s.x) && Number.isFinite(s.y) && Number.isFinite(s.z), `${map.id}: finite shore coords`);
      assert.ok(s.length > 0 && s.width > 0, `${map.id}: positive shore dimensions`);
    }
  }
}

const phuquoc = waterMaps.find((m) => m.id === 'phuquoc');
assert.ok(phuquoc, 'phuquoc must be detected as a water map');
assert.equal(phuquoc.style, 'beach', 'phuquoc must use beach surf style');
assert.ok(phuquoc.shores.some((s) => s.washFraction > 0.15), 'phuquoc must include wet beach swash zone');

const nhatrang = waterMaps.find((m) => m.id === 'nhatrang');
assert.ok(nhatrang && nhatrang.style === 'coastal', 'nhatrang must use coastal wave style');

const danang = waterMaps.find((m) => m.id === 'danang');
assert.ok(danang && danang.style === 'coastal', 'danang river must generate shoreline waves');

const halong = waterMaps.find((m) => m.id === 'halong');
assert.ok(halong && halong.shores.length >= 4, 'halong karst islands must generate water contact waves');

assert.equal(classifyWaterStyle({ theme: { ground: { kind: 'sand' } } }), 'beach');
assert.equal(classifyWaterStyle({ theme: { kind: 'coastal' } }), 'coastal');
assert.equal(classifyWaterStyle({ theme: { kind: 'city', ground: { kind: 'tile' } } }), 'river');

console.log(`WATER FX OK: ${waterMaps.length} water maps verified with shoreline waves & flow`);
