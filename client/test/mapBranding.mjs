import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { planMapBranding } from '../src/gfx/mapBranding.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const mapsDir = path.resolve(__dirname, '../assets/maps');
const mapFiles = fs.readdirSync(mapsDir)
  .filter((f) => f.endsWith('.json') && f !== 'catalog.json')
  .sort();

assert.equal(mapFiles.length, 31, 'Expected 31 maps');

for (const file of mapFiles) {
  const data = JSON.parse(fs.readFileSync(path.join(mapsDir, file), 'utf8'));
  const plan = planMapBranding(data);
  const hCount = plan.walls.filter((w) => w.kind === 'emblem_h' || w.kind === 'mural_ahihi_h').length;
  const ahihiCount = plan.walls.filter((w) => w.kind === 'sign_ahihi' || w.kind === 'mural_ahihi_h').length;

  assert.ok(plan.walls.length >= 6, `${data.id}: expected >= 6 wall logos/signs, got ${plan.walls.length}`);
  assert.ok(hCount >= 2, `${data.id}: expected >= 2 H-emblem logos, got ${hCount}`);
  assert.ok(ahihiCount >= 2, `${data.id}: expected >= 2 AHIHI signs, got ${ahihiCount}`);
  assert.ok(plan.floors.length >= 2, `${data.id}: expected >= 2 floor stencils, got ${plan.floors.length}`);

  for (const w of plan.walls) {
    assert.ok(Number.isFinite(w.x) && Number.isFinite(w.y) && Number.isFinite(w.z), `${data.id}: finite wall coords`);
    assert.ok(w.w > 0 && w.h > 0, `${data.id}: positive wall dimensions`);
  }
  for (const fl of plan.floors) {
    assert.ok(Number.isFinite(fl.x) && Number.isFinite(fl.y) && Number.isFinite(fl.z), `${data.id}: finite floor coords`);
  }
}

console.log(`MAP BRANDING OK: ${mapFiles.length} maps verified with H emblems & AHIHI signs`);
