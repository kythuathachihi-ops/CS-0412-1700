// Kiểm thử bản đồ bằng bộ điều khiển thật của client (không cần trình duyệt): mỗi bản đồ nạp được, đi thẳng không xuyên tường bao,
// cầu thang lên được sàn/tường thành, kim tự tháp trèo được, và dữ liệu client trùng server.
import fs from 'node:fs';
import assert from 'node:assert';
import { Controller, makeBoxes } from '../src/game/controller.js';
import { FixedStepper } from '../src/game/loop.js';
import { createRequire } from 'node:module';
import { PHYSICS_STEP } from '../src/config.js';
const require = createRequire(import.meta.url);
const { applyPose } = require('../../server/src/game/movement');
const { getMap } = require('../../server/src/game/map');
const { Player } = require('../../server/src/rooms/player');

const dir = new URL('../assets/maps/', import.meta.url);
const sdir = new URL('../../server/src/maps/', import.meta.url);
const ids = fs.readdirSync(dir).filter((f) => f.endsWith('.json') && f !== 'catalog.json').map((f) => f.slice(0, -5));
let fails = 0;
const check = (name, cond, extra = '') => {
  console.log((cond ? '  ✓ ' : '  ✗ ') + name + (extra ? '  ' + extra : ''));
  if (!cond) fails++;
};
const load = (id) => JSON.parse(fs.readFileSync(new URL(id + '.json', dir), 'utf8'));

let peakY = 0; // độ cao lớn nhất đạt được trong lần chạy gần nhất
function run(map, x, z, yaw, seconds, setup) {
  peakY = 0;
  const c = new Controller(makeBoxes(map));
  c.setPosition(x, 0, z, yaw);
  c.canMove = true;
  setup && setup(c);
  const st = new FixedStepper(PHYSICS_STEP);
  for (let f = 0; f < seconds * 60; f++) {
    c.keys.f = true;
    st.advance(1 / 60, (h) => { c.update(h); peakY = Math.max(peakY, c.y); });
  }
  return c;
}

check(`Có ${ids.length} bản đồ`, ids.length >= 7, ids.join(', '));
for (const id of ids) {
  const a = fs.readFileSync(new URL(id + '.json', dir), 'utf8');
  const b = fs.readFileSync(new URL(id + '.json', sdir), 'utf8');
  check(`${id}: client = server`, a === b);
  const map = load(id);
  const half = map.size / 2;
  // Đi thẳng từ spawn A (yaw 0 = hướng -z) 30 giây: không bao giờ ra ngoài tường bao
  const sp = map.spawns.A.points[2];
  const c = run(map, sp[0], sp[1], 0, 30);
  check(`${id}: đi thẳng 30s không ra khỏi bản đồ`, Math.abs(c.x) < half && Math.abs(c.z) < half, `(${c.x.toFixed(1)}, ${c.z.toFixed(1)})`);
}

// Cầu thang Trường Thành: từ (18, 15) đi về -z lên tường cao 5m
{
  const map = load('greatwall');
  const c = run(map, 18, 15, 0, 9);
  check('Trường Thành: đi lên cầu thang tới đường đi trên tường (y ≥ 4.5)', c.y >= 4.5, `y=${c.y.toFixed(2)} z=${c.z.toFixed(1)}`);
}
// Kim tự tháp Giza: trèo bậc lên đỉnh
{
  const map = load('giza');
  run(map, -22, 0, 0, 6); // đi về -z, qua pyramid tâm (-22,-14), đáy 20 (z -4..-24)
  check('Giza: trèo được lên đỉnh kim tự tháp (độ cao tối đa ≥ 4)', peakY >= 4, `đỉnh y=${peakY.toFixed(2)}`);
}
// Sàn thao tác kho hàng vẫn lên được
{
  const map = load('warehouse');
  const c = run(map, -22, 20, 0, 5);
  check('Kho hàng: lên cầu thang sàn thao tác (y ≥ 3)', c.y >= 3, `y=${c.y.toFixed(2)}`);
}
// Cầu Cổng Vàng: đi dọc mặt cầu từ A sang B không bị kẹt
{
  const map = load('bridge');
  const c = run(map, 1.5, 36, 0, 12, (cc) => { cc.keys.f = true; });
  check('Cầu Cổng Vàng: đi dọc mặt cầu qua phía bên kia (z < -20)', c.z < -20, `z=${c.z.toFixed(1)}`);
}
// Mansion: phòng phải có cửa/sổ khai báo và các lối cửa, cầu thang trong & ngoài, hành lang tầng hai đi qua được bằng bộ va chạm.
{
  const map = load('mansion');
  check('Mansion: có dữ liệu phòng với cửa và cửa sổ', Array.isArray(map.rooms) && map.rooms.length >= 6 && map.rooms.every((r) => Array.isArray(r.doorways) && r.doorways.length > 0 && Array.isArray(r.windows) && r.windows.length > 0));
  const left = run(map, -29, 0, Math.PI, 6);
  const right = run(map, -29, 0, 0, 6);
  check('Mansion: cửa nối sảnh với cánh trái thông', left.z > 10, `z=${left.z.toFixed(1)}`);
  check('Mansion: cửa nối sảnh với cánh phải thông', right.z < -10, `z=${right.z.toFixed(1)}`);
  const rearLeft = run(map, -29, 9.5, Math.PI / 2, 5);
  const rearRight = run(map, -29, -9.5, Math.PI / 2, 5);
  check('Mansion: cửa cánh trái ra hành lang sau nhà thông', rearLeft.x < -40, `x=${rearLeft.x.toFixed(1)}`);
  check('Mansion: cửa cánh phải ra hành lang sau nhà thông', rearRight.x < -40, `x=${rearRight.x.toFixed(1)}`);
  const mansionStairs = map.boxes.filter((b) => b.m === 'stone' && Math.abs(Math.abs(b.p[2]) - 13.5) < 0.01 && b.s[2] >= 5.0);
  check('Mansion: hai cầu thang bên rộng 5m', mansionStairs.length === 40, `n=${mansionStairs.length}`);
  const stairLeft = run(map, -16, 13.5, Math.PI / 2, 8);
  const stairRight = run(map, -16, -13.5, Math.PI / 2, 8);
  check('Mansion: leo cầu thang trong bên trái lên tầng hai (y ≥ 8.4)', stairLeft.y >= 8.4 && stairLeft.x < -36, `y=${stairLeft.y.toFixed(2)} x=${stairLeft.x.toFixed(1)}`);
  check('Mansion: leo cầu thang trong bên phải lên tầng hai (y ≥ 8.4)', stairRight.y >= 8.4 && stairRight.x < -36, `y=${stairRight.y.toFixed(2)} x=${stairRight.x.toFixed(1)}`);
  const rearSteps = map.boxes.filter((b) => b.m === 'stone' && Math.abs(b.p[2]) < 0.01 && b.p[0] < -43 && b.p[0] > -65 && b.s[2] >= 3.5 && b.s[1] > 0.3);
  check('Mansion: có cầu thang ngoài phía sau đủ 20 bậc', rearSteps.length === 20, `n=${rearSteps.length}`);
  check('Mansion: cửa sổ không còn kính chắn', !map.decor.some((d) => d.c === '#6c807e' && d.m === 'plaster'));
  const rearAccess = run(map, -64, 0, -Math.PI / 2, 12);
  check('Mansion: leo cầu thang ngoài phía sau lên tầng hai', rearAccess.y >= 7.5 && rearAccess.x > -43, `y=${rearAccess.y.toFixed(2)} x=${rearAccess.x.toFixed(1)}`);
}

// Server chấp nhận chuyển động của client trên cầu thang/kim tự tháp (không kéo lại oan)
for (const [id, x, z, secs] of [['greatwall', 18, 15, 9], ['giza', -22, 0, 6], ['warehouse', -22, 20, 6], ['bridge', 1.5, 36, 10]]) {
  const map = load(id);
  const c = new Controller(makeBoxes(map));
  c.setPosition(x, 0, z, 0);
  c.canMove = true;
  c.keys.f = true;
  const room = { match: { phase: 'live' }, map: getMap(id) };
  let corrections = 0;
  const p = new Player(1, 'T', { readyState: 1, send(m) { if (JSON.parse(m).t === 'correct') corrections++; }, bufferedAmount: 0 });
  p.alive = true; p.x = x; p.y = 0; p.z = z; p.lastMoveAt = 0; p.lastCorrect = -1e9;
  const st = new FixedStepper(PHYSICS_STEP);
  let now = 1000;
  for (let f = 0; f < secs * 60; f++) {
    st.advance(1 / 60, (h) => c.update(h));
    if (f % 3 === 0) { now += 50; applyPose(room, p, { x: c.x, y: c.y, z: c.z, yaw: 0, pitch: 0 }, now); }
  }
  check(`${id}: server không kéo lại người chơi khi leo/đi (${corrections} lần)`, corrections === 0);
}
// Mansion: kiểm tra đường đi thực tế qua cầu thang sau, cầu thang trong và hành lang tầng 2 bằng cả client controller và server collision.
{
  const map = load('mansion');
  for (const [label, sx, sy, sz, yaw, secs, doneFn] of [
    ['cầu thang ngoài phía sau qua cửa sổ lên tầng hai', -64, 0, 0, -Math.PI / 2, 12, (p) => p.y >= 8.4 && p.x > -43],
    ['cầu thang trong bên trái lên tầng hai', -16, 0, 13.5, Math.PI / 2, 8, (p) => p.y >= 8.4 && p.x < -36],
    ['hành lang tầng hai quanh sảnh thông suốt', -18, 8.45, 2.4, Math.PI / 2, 4, (p) => p.y >= 8.4 && p.x < -39],
  ]) {
    const c = new Controller(makeBoxes(map));
    c.setPosition(sx, sy, sz, yaw);
    c.canMove = true;
    const room = { match: { phase: 'live' }, map: getMap('mansion') };
    let corrections = 0;
    let supportedStepsStayGrounded = true;
    const p = new Player(91, 'MansionRoute', { readyState: 1, send(m) { if (JSON.parse(m).t === 'correct') corrections++; }, bufferedAmount: 0 });
    p.alive = true; p.x = sx; p.y = sy; p.z = sz; p.lastMoveAt = 1000; p.lastCorrect = -1e9;
    const st = new FixedStepper(PHYSICS_STEP);
    let now = 1000;
    for (let f = 0; f < secs * 60; f++) {
      c.keys.f = true;
      st.advance(1 / 60, (h) => c.update(h));
      if (f % 3 === 0) {
        now += 50;
        applyPose(room, p, { x: c.x, y: c.y, z: c.z, yaw, pitch: 0, c: 0 }, now);
        if (room.map.supported(p.x, p.y, p.z) && p.airborne) supportedStepsStayGrounded = false;
      }
    }
    check(`Mansion: server chấp nhận ${label}`, corrections === 0 && doneFn(p), `x=${p.x.toFixed(2)} y=${p.y.toFixed(2)} z=${p.z.toFixed(1)} corr=${corrections}`);
    check(`Mansion: ${label} không bị đánh dấu đang bay`, supportedStepsStayGrounded);
  }
}

// Không bản đồ nào có khối trùng lặp và mọi bản đồ phải có sơ đồ khác biệt nhau (độ trùng khối nội khu < 20%)
{
  const innerKeys = {};
  const keyOf = (b) => `${Math.round(b.p[0])},${Math.round(b.p[1] * 2) / 2},${Math.round(b.p[2])},${Math.round(b.s[0])},${Math.round(b.s[1])},${Math.round(b.s[2])}`;
  let dupCount = 0;
  for (const id of ids) {
    const map = load(id);
    const half = map.size / 2;
    const seen = new Set();
    for (const b of map.boxes) {
      const k = JSON.stringify([b.p.map((n) => Math.round(n * 1000) / 1000), b.s.map((n) => Math.round(n * 1000) / 1000)]);
      if (seen.has(k)) dupCount++;
      seen.add(k);
    }
    innerKeys[id] = new Set(
      map.boxes.filter((b) => Math.abs(b.p[0]) < half - 0.2 && Math.abs(b.p[2]) < half - 0.2).map(keyOf)
    );
  }
  check('Không có bản đồ nào chứa khối hộp trùng lặp', dupCount === 0, `dups=${dupCount}`);
  let maxSim = 0;
  let maxPair = '';
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      const a = innerKeys[ids[i]];
      const b = innerKeys[ids[j]];
      let inter = 0;
      for (const k of a) if (b.has(k)) inter++;
      const sim = inter / Math.max(1, Math.min(a.size, b.size));
      if (sim > maxSim) { maxSim = sim; maxPair = `${ids[i]}<->${ids[j]}`; }
    }
  }
  check('Mọi bản đồ đều có sơ đồ riêng biệt (trùng khối < 20%)', maxSim < 0.2, `max=${(maxSim * 100).toFixed(1)}% (${maxPair})`);
}

if (fails) { console.log(`\n${fails} LỖI`); process.exit(1); }
console.log('\nMAPS OK');
