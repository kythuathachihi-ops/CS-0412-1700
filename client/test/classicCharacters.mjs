// Kiểm thử toàn diện đồ họa nhân vật Classic CS: 8 archetype, 3 mức LOD, không phát sáng, tư thế cầm súng chuẩn & hoạt ảnh.
import assert from 'node:assert/strict';
import * as THREE from 'three';

function mockCtx() {
  const grad = { addColorStop() {} };
  return {
    fillStyle: '#000',
    strokeStyle: '#000',
    lineWidth: 1,
    lineJoin: 'miter',
    font: '',
    textAlign: 'left',
    globalAlpha: 1,
    fillRect() {},
    clearRect() {},
    strokeRect() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    ellipse() {},
    arc() {},
    fill() {},
    stroke() {},
    fillText() {},
    strokeText() {},
    save() {},
    restore() {},
    translate() {},
    scale() {},
    drawImage() {},
    createImageData(w, h) { return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }; },
    putImageData() {},
    createRadialGradient() { return grad; },
    createLinearGradient() { return grad; },
  };
}

if (typeof globalThis.document === 'undefined') {
  globalThis.document = {
    createElement(tag) {
      if (tag === 'canvas') {
        return { width: 256, height: 256, getContext: () => mockCtx() };
      }
      return {};
    },
  };
}

const {
  Character,
  CHARACTER_ARCHETYPES,
  WEAPON_SOCKETS,
  socketWorldPoint,
  getArchetype,
  makeCorpse,
  updateCorpse,
} = await import('../src/gfx/characters.js');
const { GUN_MAT } = await import('../src/gfx/guns.js');
const { OPERATOR_VARIANTS } = await import('../src/ui/hudConfig.js');
const { findClipName } = await import('../src/gfx/animLogic.js');
const { LAND_TIME, landDip, reloadPose } = await import('../src/gfx/gait.js');
const { AnimationController } = await import('../src/gfx/animationManager.js');

// 1. 4 CT + 4 T archetype riêng biệt
assert.equal(OPERATOR_VARIANTS.length, 4, 'Phải có đúng 4 variant cho mỗi phe');
assert.equal(CHARACTER_ARCHETYPES.B.length, 4);
assert.equal(CHARACTER_ARCHETYPES.A.length, 4);

const ids = new Set();
const sigs = [];
const chars = [];

for (const team of ['B', 'A']) {
  for (let v = 0; v < 4; v++) {
    const arch = getArchetype(team, v);
    assert.ok(!ids.has(arch.id), `Trùng id archetype: ${arch.id}`);
    ids.add(arch.id);

    const ch = new Character(`${team}-${v}`, team, false, v);
    chars.push({ team, v, arch, ch });

    let lodCount = 0;
    let bodyVertsLod0 = 0;
    let bodyVertsLod1 = 0;
    let bodyVertsLod2 = 0;

    ch.group.traverse((obj) => {
      if (obj.isLOD) {
        lodCount++;
        assert.equal(obj.levels.length, 3, `LOD ${team}:${v} phải có đúng 3 mức`);
        assert.deepEqual(
          obj.levels.map((l) => l.distance),
          [0, 15, 40],
          'Khoảng cách LOD phải là [0, 15, 40]'
        );
        const countVerts = (root) => {
          let sum = 0;
          root.traverse((m) => {
            if (m.isMesh && m.geometry?.attributes?.position) sum += m.geometry.attributes.position.count;
          });
          return sum;
        };
        const v0 = countVerts(obj.levels[0].object);
        const v1 = countVerts(obj.levels[1].object);
        const v2 = countVerts(obj.levels[2].object);
        bodyVertsLod0 += v0;
        bodyVertsLod1 += v1;
        bodyVertsLod2 += v2;
        assert.ok(v0 >= v1 && v1 >= v2, `LOD phải giảm chi tiết theo khoảng cách (${v0}, ${v1}, ${v2})`);

        obj.levels[1].object.traverse((m) => {
          if (m.isMesh) assert.equal(m.castShadow, false, 'LOD 1 không được bật castShadow');
        });
        obj.levels[2].object.traverse((m) => {
          if (m.isMesh) assert.equal(m.castShadow, false, 'LOD 2 không được bật castShadow');
        });
      }
    });

    assert.ok(lodCount >= 6, `Nhân vật phải có các bộ phận LOD (${lodCount})`);
    sigs.push(`${team}:${v}:${bodyVertsLod0}:${bodyVertsLod1}:${bodyVertsLod2}`);

    // Kiểm tra vật liệu nhân vật (trừ vũ khí) không phát sáng, không nhựa bóng, không kính ánh cầu vồng
    const checkMat = (mat) => {
      if (!mat) return;
      if (mat.emissive && mat.emissiveIntensity !== 0) {
        assert.equal(mat.emissive.getHex(), 0x000000, `Phát hiện emissive trên trang phục ${arch.id}`);
      }
      assert.ok(!(mat.iridescence > 0), `Không dùng iridescence trên kính/trang phục ${arch.id}`);
    };
    for (const root of [ch.lower, ch.torso, ch.head]) {
      root.traverse((o) => {
        if (!o.isMesh) return;
        if (Array.isArray(o.material)) o.material.forEach(checkMat);
        else checkMat(o.material);
      });
    }
  }
}

assert.equal(new Set(sigs).size, 8, `Cả 8 archetype phải khác nhau rõ về hình học/chi tiết: ${sigs.join(', ')}`);

// Kiểm tra da tay/mặt không bóng nhựa
assert.ok(GUN_MAT.skin.clearcoat <= 0.08, 'Da không được quá bóng');

// 2. Kiểm tra WeaponSocket: báng súng không xuyên ngực/vai phải & 2 tay với tới điểm cầm
const rightShoulder = new THREE.Vector3(0.184, 0.02, 0.015);
const leftShoulder = new THREE.Vector3(-0.184, 0.02, 0.015);
const maxArmReach = 0.605;

for (const slotStr of Object.keys(WEAPON_SOCKETS)) {
  const slot = Number(slotStr);
  const sk = WEAPON_SOCKETS[slot];
  const rGrip = new THREE.Vector3(...socketWorldPoint(slot, sk.grip));
  const lFore = new THREE.Vector3(...(sk.melee ? sk.fore : socketWorldPoint(slot, sk.fore)));

  const dR = rightShoulder.distanceTo(rGrip);
  const dL = leftShoulder.distanceTo(lFore);
  assert.ok(dR <= maxArmReach, `Slot ${slot}: tay phải (${dR.toFixed(3)}m) vượt tầm với`);
  assert.ok(dL <= maxArmReach, `Slot ${slot}: tay trái (${dL.toFixed(3)}m) vượt tầm với`);

  // Với súng trường / shotgun / sniper / SMG / LMG: kiểm tra đuôi báng (0, -0.058, 0.44) không nằm lọt trong khối ngực
  if (!sk.pistol && !sk.melee) {
    const butt = new THREE.Vector3(...socketWorldPoint(slot, [0, -0.058, 0.44]));
    const insideChest = Math.abs(butt.x) < 0.175 && butt.z > -0.10 && butt.z < 0.11;
    assert.equal(insideChest, false, `Slot ${slot}: báng súng xuyên ngực (${butt.toArray().map((n) => n.toFixed(3))})`);
  }
}

// 3. Kiểm tra hoạt ảnh procedural + reload + land + corpse + death lock của AnimationController
const sample = chars[0].ch;
sample.group.visible = true;
for (let slot = 1; slot <= 10; slot++) {
  sample.setSlot(slot);
  sample.animate(0.05, 3.2, 0.15, false, { crouch: 0, vx: 0, vz: -3.2, yaw: 0 });
}
sample.reload(1.2);
sample.animate(0.25, 0, 0, false, { crouch: 0 });
sample.setSlot(10);
sample._showSlot(10);
sample.kick(1, true);
assert.ok(sample.slashT > 0, 'Phải kích hoạt slashT khi chém dao');
sample.animate(0.12, 0, 0, false, { crouch: 0 });
assert.ok(Math.abs(sample.torso.rotation.y) > 0.05 || Math.abs(sample.arms.rotation.y) > 0.1, 'Chém dao phải xoay vai và tay');
sample.animate(0.05, 0, 0, true, { crouch: 0 });
sample.animate(0.05, 0, 0, false, { crouch: 0 }); // hạ cánh -> kích hoạt landDip
assert.ok(sample.landT > 0, 'Phải kích hoạt landT khi chạm đất');

const corpse = makeCorpse(sample, 1, 0, 2, 0.5, { head: true, back: 1, side: 0.6 });
assert.ok(corpse.rig, 'Xác procedural phải có đủ khớp rig');
assert.equal(updateCorpse(corpse, 0.4), true);

assert.ok(landDip(LAND_TIME * 0.5) > 0, 'landDip phải nhún xuống ở giữa pha hạ cánh');
assert.ok(reloadPose(0.5, 1.0).drop > 0, 'reloadPose phải hạ tay thay đạn');
assert.equal(findClipName(['Idle_Loop', 'Jump_Land', 'Pistol_Shoot'], 'land'), 'Jump_Land');

// Khóa trạng thái chết ở AnimationController GLB
const fakeRoot = new THREE.Group();
const fakeClips = [
  { name: 'Idle_Loop', duration: 1, tracks: [] },
  { name: 'Walk_Loop', duration: 1, tracks: [] },
  { name: 'Death01', duration: 1, tracks: [] },
  { name: 'Jump_Land', duration: 0.4, tracks: [] },
];
const ac = new AnimationController(fakeRoot, fakeClips);
ac.playDeath();
ac.setLocomotion(5.5, false, false);
assert.equal(ac.oneShot, 'death', 'Locomotion không được ghi đè trạng thái chết');
ac.revive();
assert.equal(ac.oneShot, null, 'revive phải xóa khóa death');

console.log('CLASSIC CHARACTERS OK: 8 archetypes, 3-level LOD, zero emissive, socket clearance, reload/land/death lock');
