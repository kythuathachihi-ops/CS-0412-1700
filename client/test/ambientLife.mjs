import fs from 'fs';
import assert from 'assert';
import * as THREE from 'three';
import { planAmbientLife, AmbientLifeSystem } from '../src/gfx/ambientLife.js';

const mapDir = new URL('../assets/maps/', import.meta.url);
const files = fs.readdirSync(mapDir).filter((f) => f.endsWith('.json') && f !== 'catalog.json').sort();

assert.ok(files.length >= 31, 'Phải có ít nhất 31 bản đồ');

let streetDogs = 0;
let streetCats = 0;
let streetChickens = 0;
let streetPeds = 0;
let waterFishMaps = 0;
let totalProps = 0;

for (const f of files) {
  const m = JSON.parse(fs.readFileSync(new URL(f, mapDir), 'utf8'));
  const plan = planAmbientLife(m);
  if (plan.biomes.isStreet) {
    assert.ok(plan.dogs.length >= 2, `${m.id}: map phố phải có chó`);
    assert.ok(plan.cats.length >= 1, `${m.id}: map phố phải có mèo trèo tường`);
    assert.ok(plan.chickens.length >= 2, `${m.id}: map phố phải có gà CS`);
    streetDogs += plan.dogs.length;
    streetCats += plan.cats.length;
    streetChickens += plan.chickens.length;
  }
  if (plan.biomes.hasPedestrians) {
    assert.ok(plan.pedestrians.length >= 2, `${m.id}: map phố phải có người dân đi lại`);
    streetPeds += plan.pedestrians.length;
  }
  if (plan.waterZones.length > 0) {
    assert.ok(plan.fish.length >= 3, `${m.id}: map nước/biển/hồ phải có cá bơi`);
    waterFishMaps++;
  }
  assert.ok(plan.props.length >= 6, `${m.id}: phải có đồ vật có thể bắn vỡ`);
  totalProps += plan.props.length;
}

// Kiểm tra mô phỏng thực tế trên phố Hội An (có chó, mèo trèo tường, cá bơi, dân đi lại, đồ vật vỡ)
{
  const hoian = JSON.parse(fs.readFileSync(new URL('hoian.json', mapDir), 'utf8'));
  const scene = new THREE.Scene();
  const sys = new AmbientLifeSystem(scene, hoian);
  const cam = new THREE.PerspectiveCamera(75, 1, 0.1, 100);
  cam.position.set(0, 1.6, 0);

  // Giả lập vài giây để chó/mèo/cá/dân chuyển động và mèo leo tường
  let climbed = false;
  for (let i = 0; i < 160; i++) {
    sys.update(0.05, i * 0.05);
    if (sys.cats.some((c) => c.state === 'climb_down' || c.state === 'climb_up')) climbed = true;
  }
  assert.ok(climbed, 'Mèo trên phố phải có chu kỳ leo trèo trên mặt tường');

  // 1. Đạn bắn sượt gần người dân (không trúng) -> hoảng sợ giơ tay bỏ chạy
  const ped0 = sys.pedestrians[0];
  ped0.fleeT = 0;
  const nearFrom = [ped0.x - 10, 1.5, ped0.z + 2.5];
  const nearTo = [ped0.x + 10, 1.5, ped0.z + 2.5];
  sys.handleShot(nearFrom, nearTo, 'rifle', cam, null, null);
  assert.ok(ped0.fleeT > 4.0, 'Người dân phải hoảng sợ chạy trốn khi đạn bắn gần');
  sys.update(0.05, 9);
  assert.ok(ped0.armL.rotation.x < -1.5, 'Người dân chạy trốn phải giơ tay hoảng loạn');

  // 2. Bắn trúng trực tiếp người dân -> ngã lăn ra chết
  sys.handleShot([ped0.x - 3, 1.0, ped0.z], [ped0.x + 3, 1.0, ped0.z], 'rifle', cam, null, null);
  assert.strictEqual(ped0.alive, false, 'Người dân trúng đạn phải chết');
  for (let i = 0; i < 20; i++) sys.update(0.05, 10 + i * 0.05);
  assert.ok(Math.abs(ped0.bodyRoot.rotation.x) > 1.2, 'Người dân chết phải ngã nằm xuống đất');

  // 3. Bắn trúng chó -> lăn ra chết
  const dog0 = sys.dogs[0];
  sys.handleShot([dog0.x - 2, 0.3, dog0.z], [dog0.x + 2, 0.3, dog0.z], 'pistol', cam, null, null);
  assert.strictEqual(dog0.alive, false, 'Chó bị bắn trúng phải lăn ra chết');
  for (let i = 0; i < 20; i++) sys.update(0.05, 11 + i * 0.05);
  assert.ok(dog0.group.rotation.z > 1.2, 'Chó chết phải lăn nghiêng ra đất');

  // 4. Bắn trúng mèo đang leo tường -> rơi xuống đất chết
  const cat0 = sys.cats[0];
  sys.handleShot([cat0.x - 2, cat0.y + 0.2, cat0.z], [cat0.x + 2, cat0.y + 0.2, cat0.z], 'pistol', cam, null, null);
  assert.strictEqual(cat0.alive, false, 'Mèo bị bắn trúng phải chết');
  for (let i = 0; i < 40; i++) sys.update(0.05, 12 + i * 0.05);
  assert.ok(cat0.y <= 0.15 && cat0.group.rotation.z > 1.2, 'Mèo trúng đạn trên tường phải rơi xuống đất lăn ra chết');

  // 5. Bắn trúng cá -> chết ngửa bụng trên mặt nước
  const fish0 = sys.fish[0];
  sys.handleShot([fish0.x - 2, fish0.y + 0.05, fish0.z], [fish0.x + 2, fish0.y + 0.05, fish0.z], 'rifle', cam, null, null);
  assert.strictEqual(fish0.alive, false, 'Cá bị bắn trúng phải chết');
  for (let i = 0; i < 20; i++) sys.update(0.05, 14 + i * 0.05);
  assert.ok(fish0.group.rotation.z > 2.5, 'Cá chết phải nổi ngửa bụng');

  // 6. Bắn trúng đồ vật -> bể vỡ & rơi mảnh vụn
  const prop0 = sys.props[0];
  sys.handleShot([prop0.spec.x - 2, prop0.spec.y + prop0.centerY, prop0.spec.z], [prop0.spec.x + 2, prop0.spec.y + prop0.centerY, prop0.spec.z], 'rifle', cam, null, null);
  assert.strictEqual(prop0.broken, true, 'Đồ vật bị bắn trúng phải bể');
  assert.strictEqual(prop0.mesh.visible, false);
  assert.ok(sys.debris.length >= 1, 'Phải sinh mảnh vỡ rơi rớt');

  // 6b. Đạn bắn sượt gần gà -> đập cánh hoảng loạn; bắn trúng -> bung lông lăn chết
  assert.ok(sys.chickens.length >= 2, 'Hội An phải có gà CS');
  const chk0 = sys.chickens[0];
  chk0.fleeT = 0;
  sys.handleShot([chk0.x - 10, 0.3, chk0.z + 2.2], [chk0.x + 10, 0.3, chk0.z + 2.2], 'rifle', cam, null, null);
  assert.ok(chk0.fleeT > 3.0, 'Gà phải hoảng sợ khi đạn bắn gần');
  sys.update(0.05, 14.5);
  assert.ok(chk0.wingL.rotation.z > 0.05 || chk0.wingR.rotation.z < -0.05, 'Gà chạy hoảng phải vỗ cánh');
  const prevDebris = sys.debris.length;
  sys.handleShot([chk0.x - 2, 0.25, chk0.z], [chk0.x + 2, 0.25, chk0.z], 'pistol', cam, null, null);
  assert.strictEqual(chk0.alive, false, 'Gà bị bắn trúng phải chết');
  assert.ok(sys.debris.length > prevDebris, 'Gà chết phải bung lông');
  for (let i = 0; i < 20; i++) sys.update(0.05, 15 + i * 0.05);
  assert.ok(Math.abs(chk0.group.rotation.z) > 1.2, 'Gà chết phải lăn ra đất');

  // 7. Qua vòng mới -> reset toàn bộ sinh vật và đồ vật nguyên vẹn trở lại (kể cả góc khớp)
  sys.reset();
  assert.strictEqual(ped0.alive, true);
  assert.strictEqual(ped0.armL.rotation.x, 0);
  assert.strictEqual(ped0.legL.rotation.x, 0);
  assert.strictEqual(dog0.alive, true);
  assert.strictEqual(dog0.legs[0].rotation.x, 0);
  assert.strictEqual(cat0.alive, true);
  assert.strictEqual(cat0.deadX0, 0);
  assert.strictEqual(cat0.legs[0].rotation.x, 0);
  assert.strictEqual(fish0.alive, true);
  assert.strictEqual(fish0.tailPivot.rotation.y, 0);
  assert.strictEqual(chk0.alive, true);
  assert.strictEqual(chk0.wingL.rotation.z, 0);
  assert.strictEqual(chk0.legs[0].rotation.x, 0);
  assert.strictEqual(prop0.broken, false);
  assert.strictEqual(prop0.mesh.visible, true);
  assert.strictEqual(sys.debris.length, 0);

  sys.dispose();
}

// Kiểm tra hướng mèo leo tường (bụng/chân áp sát tường, đầu hướng lên/xuống) trên cả 4 hướng tường
{
  const scene = new THREE.Scene();
  const hoian = JSON.parse(fs.readFileSync(new URL('hoian.json', mapDir), 'utf8'));
  for (const [axis, sign] of [['z', 1], ['z', -1], ['x', 1], ['x', -1]]) {
    const w = axis === 'z'
      ? { axis: 'z', sign, facePos: sign * 0.25, fixedCoord: 0, minS: -2, maxS: 2, topY: 3.0, minX: -3, maxX: 3, minZ: -0.25, maxZ: 0.25 }
      : { axis: 'x', sign, facePos: sign * 0.25, fixedCoord: 0, minS: -2, maxS: 2, topY: 3.0, minX: -0.25, maxX: 0.25, minZ: -3, maxZ: 3 };
    const sys = new AmbientLifeSystem(scene, hoian);
    const cat = sys.cats[0];
    cat.spec.wall = w;
    for (const st of ['climb_down', 'climb_up']) {
      cat.state = st;
      cat.y = 1.5;
      sys.update(0.016, 1.0);
      cat.group.updateMatrixWorld(true);
      const q = cat.group.quaternion;
      const headDir = new THREE.Vector3(0, 0, -1).applyQuaternion(q);
      const bellyDir = new THREE.Vector3(0, -1, 0).applyQuaternion(q);
      const intoWall = new THREE.Vector3(axis === 'x' ? -sign : 0, 0, axis === 'z' ? -sign : 0);
      if (st === 'climb_up') assert.ok(headDir.y > 0.9, `${axis}:${sign} climb_up phải ngẩng đầu lên trời`);
      else assert.ok(headDir.y < -0.9, `${axis}:${sign} climb_down phải chúc đầu xuống đất`);
      assert.ok(bellyDir.dot(intoWall) > 0.9, `${axis}:${sign} ${st} bụng mèo phải áp sát vào mặt tường`);
    }
    sys.dispose();
  }
}

// Kiểm tra cá map bridge nổi đúng mặt nước y >= 3.0 và mèo map mansion không lệch khỏi tường mỏng
{
  const scene = new THREE.Scene();
  const bridge = JSON.parse(fs.readFileSync(new URL('bridge.json', mapDir), 'utf8'));
  const sysBridge = new AmbientLifeSystem(scene, bridge);
  assert.ok(sysBridge.fish.length >= 3 && sysBridge.fish.every((f) => f.spec.waterY >= 3.0), 'Cá trên bridge phải bơi trên mặt nước thật y >= 3.0');
  sysBridge.dispose();

  const mansion = JSON.parse(fs.readFileSync(new URL('mansion.json', mapDir), 'utf8'));
  const sysMansion = new AmbientLifeSystem(scene, mansion);
  for (const c of sysMansion.cats) {
    const w = c.spec.wall;
    assert.ok(c.x >= w.minX - 0.01 && c.x <= w.maxX + 0.01 && c.z >= w.minZ - 0.01 && c.z <= w.maxZ + 0.01,
      'Mèo đứng trên đỉnh tường mỏng ở mansion không được trượt khỏi mép tường');
  }
  sysMansion.dispose();
}

console.log(`AMBIENT LIFE OK: ${files.length} maps (${streetDogs} dogs, ${streetCats} wall cats, ${streetChickens} chickens, ${streetPeds} pedestrians, ${waterFishMaps} water maps w/ fish, ${totalProps} breakables)`);

