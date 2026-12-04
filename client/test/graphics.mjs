import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { worldUvBox, roundedWorldBox, ensureBevelAttrs } from '../src/gfx/geometry.js';
import { mergeStaticMeshes } from '../src/gfx/merge.js';
import { planArchDetails } from '../src/gfx/archDetail.js';
import { planFoliageClusters, isHedgeBox } from '../src/gfx/foliage.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const mapsDir = path.resolve(__dirname, '../assets/maps');

// 1. Kiểm tra thuộc tính vát cạnh cố định theo mét & gộp mesh tĩnh không làm mất attribute
const boxGeo = worldUvBox(4, 2, 1.5, [2, 2]);
assert.ok(boxGeo.attributes.aBevelUv, 'worldUvBox must attach aBevelUv');
assert.ok(boxGeo.attributes.aBevelU && boxGeo.attributes.aBevelV, 'worldUvBox must attach tangent axes');
const buv = boxGeo.attributes.aBevelUv;
assert.equal(buv.getZ(0), 0.75, '+x face halfU equals d/2');
assert.equal(buv.getW(0), 1.0, '+x face halfV equals h/2');

const roundGeo = roundedWorldBox(2, 1.5, 1, 0.032, 2, [1.2, 1.2]);
assert.ok(roundGeo.attributes.position.count > boxGeo.attributes.position.count, 'roundedWorldBox must have beveled segments');
assert.ok(roundGeo.attributes.aBevelUv.getZ(0) > 500, 'roundedWorldBox uses neutral bevel padding');

const root = new THREE.Group();
const sharedMat = new THREE.MeshStandardMaterial({ color: 0x888888 });
const mBox = new THREE.Mesh(worldUvBox(3, 2, 1, [2, 2]), sharedMat);
mBox.rotation.y = Math.PI / 2;
const mCyl = new THREE.Mesh(ensureBevelAttrs(new THREE.CylinderGeometry(0.5, 0.5, 2, 24)), sharedMat);
root.add(mBox, mCyl);
const stats = mergeStaticMeshes(root, 30);
assert.equal(stats.after, 1, 'box and padded cylinder with same material merge into 1 bucket');
const merged = root.children.find((c) => c.isMesh && c.name === 'merged');
assert.ok(merged && merged.geometry.attributes.aBevelUv, 'merged mesh preserves aBevelUv');
// Sau khi quay 90 độ quanh trục Y, trục tangent +X=(1,0,0) chuyển thành -Z=(0,0,-1)
const rotatedU = new THREE.Vector3(
  merged.geometry.attributes.aBevelU.getX(16),
  merged.geometry.attributes.aBevelU.getY(16),
  merged.geometry.attributes.aBevelU.getZ(16)
);
assert.ok(Math.abs(rotatedU.z) > 0.9, 'aBevelU rotates with mesh world matrix during merge');

// 2. Kiểm tra sinh chi tiết kiến trúc (WS2/WS7) & tán lá (WS1) trên toàn bộ bản đồ
const mapFiles = fs.readdirSync(mapsDir).filter((x) => x.endsWith('.json') && x !== 'catalog.json').sort();
assert.ok(mapFiles.length >= 30, 'expected all maps in assets/maps');

let totalArch = 0;
let totalLeaves = 0;
let mansionArch = [];
let mansionFoliage = null;

for (const f of mapFiles) {
  const map = JSON.parse(fs.readFileSync(path.join(mapsDir, f), 'utf8'));
  const arch = planArchDetails(map);
  assert.ok(arch.length <= 480, `${map.id}: arch details must stay within budget`);
  for (const p of arch) {
    if (p.kind === 'seg') {
      assert.ok(p.a.every(Number.isFinite) && p.b.every(Number.isFinite), `${map.id}: finite seg coords`);
    } else {
      assert.ok(p.p.every(Number.isFinite) && p.s.every((v) => Number.isFinite(v) && v > 0), `${map.id}: valid arch dimensions`);
    }
  }
  totalArch += arch.length;

  const foliage = planFoliageClusters(map);
  for (const card of [...foliage.leafCards, ...foliage.grassTufts]) {
    assert.ok(card.p.every(Number.isFinite) && Number.isFinite(card.s) && card.s > 0, `${map.id}: valid foliage instance`);
  }
  totalLeaves += foliage.leafCards.length;

  if (map.id === 'mansion') {
    mansionArch = arch;
    mansionFoliage = foliage;
  }
}

assert.ok(mansionArch.length >= 40, 'mansion must receive rich architectural details');
assert.ok(mansionArch.some((p) => p.m === 'brick' && p.p[1] > 14), 'mansion must include brick roof chimneys');
assert.ok(mansionArch.some((p) => p.kind === 'seg'), 'mansion must include stair handrails');
assert.ok(isHedgeBox({ p: [2, 0.75, 17], s: [22, 1.5, 2], c: '#40533b', m: 'wall' }), 'mansion hedges detected');
assert.ok(mansionFoliage && mansionFoliage.leafCards.length > 60, 'mansion hedges generate organic leaf cards');

// 3. Kiểm tra an toàn shader fallback & SMAA
const surfaceSrc = fs.readFileSync(path.resolve(__dirname, '../src/gfx/surfacefx.js'), 'utf8');
assert.ok(surfaceSrc.includes('varying vec3 vWPos;') && surfaceSrc.includes('aBevelUv'), 'surfacefx keeps vWPos fallback key and bevel attributes');
const postSrc = fs.readFileSync(path.resolve(__dirname, '../src/gfx/post.js'), 'utf8');
assert.ok(postSrc.includes('SMAAPass'), 'post pipeline integrates SMAAPass');

console.log(`GRAPHICS UPGRADE OK: ${mapFiles.length} maps (${totalArch} arch trims, ${totalLeaves} foliage clusters)`);
