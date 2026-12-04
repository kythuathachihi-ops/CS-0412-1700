// Kiểm thử toàn diện cho bản đồ "1. Phố Công Nghệ", thang leo trước/sau, sàn nghỉ, cầu thang bộ 5 cao độ, phím tương tác, radar đa tầng và host online/offline.
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { Controller, makeBoxes } from '../src/game/controller.js';
import { FixedStepper } from '../src/game/loop.js';
import { PHYSICS_STEP } from '../src/config.js';
import { Keybinds } from '../src/ui/keybinds.js';
import { findAttachCandidate, findTouchLadderCandidate, findStepOutStop, isLandingOccupied, floorInfoAt } from '../src/game/ladder.js';
import { pickRadarFloor, Radar } from '../src/ui/radar.js';
import { listOfflineMaps, OfflineHost } from '../src/offline/offlineHost.js';
import {
  HCH_STAFF_PROFILES,
  HchStaffManager,
  computeStaffEffectiveHeight,
} from '../src/gfx/hchStaffAI.js';

const require = createRequire(import.meta.url);
const { listMaps, getMap } = require('../../server/src/game/map');
const { Room } = require('../../server/src/rooms/room');
const { Player } = require('../../server/src/rooms/player');
const { applyPose } = require('../../server/src/game/movement');

// Đọc danh sách key trong client/src/game/maps.js (vì Node 22 không import trực tiếp .json thiếu assert)
const mapsJsSrc = fs.readFileSync(path.resolve('client/src/game/maps.js'), 'utf8');
const mapsBlock = mapsJsSrc.match(/export const MAPS = \{([\s\S]*?)\};/);
assert.ok(mapsBlock, 'Tìm thấy export const MAPS trong client/src/game/maps.js');
const clientKeyOrder = mapsBlock[1].split(/[,\s]+/).map((s) => s.trim()).filter(Boolean);
const MAPS = {};
for (const id of clientKeyOrder) {
  MAPS[id] = JSON.parse(fs.readFileSync(path.resolve(`client/assets/maps/${id}.json`), 'utf8'));
}
const getMapData = (id) => MAPS[id] || MAPS.warehouse;

let passes = 0;
const ok = (msg) => { passes++; console.log('  ✓', msg); };

// 1. Đánh số 1..32 và Phố Công Nghệ đứng đầu ở mọi danh sách
{
  const srvList = listMaps();
  const offList = listOfflineMaps(MAPS);
  const cliKeys = Object.keys(MAPS);
  assert.strictEqual(srvList.length, 32);
  assert.strictEqual(offList.length, 32);
  assert.strictEqual(cliKeys.length, 32);
  assert.strictEqual(srvList[0].id, 'pho_cong_nghe');
  assert.strictEqual(offList[0].id, 'pho_cong_nghe');
  assert.strictEqual(cliKeys[0], 'pho_cong_nghe');
  assert.strictEqual(srvList[0].name, '1. Phố công nghệ HCH');
  assert.strictEqual(offList[0].name, '1. Phố công nghệ HCH');
  for (let i = 0; i < 32; i++) {
    const prefix = `${i + 1}. `;
    assert.ok(srvList[i].name.startsWith(prefix), `server map #${i + 1}: ${srvList[i].name}`);
    assert.ok(offList[i].name.startsWith(prefix), `offline map #${i + 1}: ${offList[i].name}`);
    assert.strictEqual(MAPS[cliKeys[i]].name, srvList[i].name);
  }
  ok('Đánh số thứ tự 1..32 đầy đủ và 1. Phố công nghệ HCH đứng đầu ở client/server/offline');
}

// 2. Phím tương tác (interact) đổi được phím
{
  const kb = new Keybinds(null);
  assert.strictEqual(kb.actionFor('KeyE'), 'interact');
  assert.strictEqual(kb.label('interact'), 'E');
  const res = kb.set('interact', 0, 'KeyQ');
  assert.strictEqual(res.ok, true);
  assert.strictEqual(kb.actionFor('KeyQ'), 'interact');
  assert.strictEqual(kb.actionFor('KeyE'), null);
  ok('Phím tương tác mặc định [E] và đổi phím được trong Keybinds');
}

// 3. Thử nghiệm leo thang trước & thang sau ở cả Server Room và OfflineHost (từng lầu + kiểm tra chiếm chỗ + thả từ sân thượng + đổi map/chết reset)
const mapData = getMapData('pho_cong_nghe');
const boxes = makeBoxes(mapData);

function stepClimbToY(ctrl, targetY, keyFlag, onPose, maxSteps = 400) {
  const st = new FixedStepper(PHYSICS_STEP);
  ctrl.clearKeys();
  ctrl.keys[keyFlag] = true;
  for (let i = 0; i < maxSteps; i++) {
    st.advance(1 / 60, (h) => ctrl.update(h));
    if (onPose && i % 3 === 0) onPose(50);
    if (keyFlag === 'f' && ctrl.y >= targetY) break;
    if (keyFlag === 'b' && (ctrl.y <= targetY || !ctrl.ladder)) break;
  }
  ctrl.clearKeys();
  if (onPose) onPose(50);
}

function walkToward(ctrl, tx, tz, seconds = 3) {
  const st = new FixedStepper(PHYSICS_STEP);
  ctrl.clearKeys();
  for (let f = 0; f < Math.round(seconds * 60); f++) {
    const dx = tx - ctrl.x;
    const dz = tz - ctrl.z;
    if (Math.hypot(dx, dz) < 0.25) break;
    ctrl.yaw = Math.atan2(-dx, -dz);
    ctrl.keys.f = true;
    st.advance(1 / 60, (h) => ctrl.update(h));
  }
  ctrl.clearKeys();
}

// Kiểm tra Server Room đầy đủ hai thang leo
{
  const sentA = [];
  const room = new Room('9999', {});
  const pA = new Player(1, 'TesterA', { readyState: 1, send(s) { sentA.push(JSON.parse(s)); }, bufferedAmount: 0 });
  const pB = new Player(2, 'TesterB', { readyState: 1, send() {}, bufferedAmount: 0 });
  room.addPlayer(pA);
  room.addPlayer(pB);
  room.setSettings(pA, { map: 'pho_cong_nghe' });
  room.match.start(1000);
  room.match.phase = 'live';
  pA.alive = true; pB.alive = true;

  for (const ladder of mapData.ladders) {
    const ctrl = new Controller(boxes);
    ctrl.canMove = true;
    const fp = ladder.footPos;
    // Đặt người chơi ở mặt đất chân thang
    ctrl.setPosition(fp[0], fp[1], fp[2], 0);
    pA.x = fp[0]; pA.y = fp[1]; pA.z = fp[2];
    pA.ladderId = null; pA.lastMoveAt = 2000;

    sentA.length = 0;
    assert.strictEqual(room.handleLadderAttach(pA, ladder.id), true, `bám chân thang ${ladder.id}`);
    const att = sentA.find((m) => m.t === 'ladder_res' && m.action === 'attach');
    assert.ok(att && att.ok);
    ctrl.attachLadder(ladder, att.y);

    let now = 2100;
    let climbOk = true;
    const syncClimb = (dtMs) => {
      now += dtMs;
      if (!applyPose(room, pA, { x: ctrl.x, y: ctrl.y, z: ctrl.z, yaw: 0, pitch: 0 }, now)) {
        climbOk = false;
      }
    };
    // Leo lần lượt lên L1 -> L2 -> L3 -> Sân thượng, bước vào từng phòng qua cửa mở sẵn rồi quay lại leo tiếp
    for (const stop of ladder.stops) {
      stepClimbToY(ctrl, stop.stopY, 'f', syncClimb);
      assert.ok(Math.abs(ctrl.y - stop.stopY) <= 0.15, `${ladder.id} leo tới ${stop.floorId} y=${ctrl.y}`);
      assert.strictEqual(climbOk, true, `${ladder.id} server chấp nhận leo lên ${stop.floorId}`);

      // Kiểm tra chặn khi sàn nghỉ đang có người đứng
      if (stop.stopY < 14) {
        pB.x = stop.exitPos[0]; pB.y = stop.exitPos[1]; pB.z = stop.exitPos[2]; pB.ladderId = null;
        sentA.length = 0;
        assert.strictEqual(room.handleLadderExit(pA, { stopY: stop.stopY }), false);
        const blockedRes = sentA.find((m) => m.t === 'ladder_res' && m.action === 'exit');
        assert.ok(blockedRes && blockedRes.ok === false && blockedRes.reason === 'occupied');
        assert.strictEqual(blockedRes.msg, 'Sàn nghỉ đang có người');
        assert.strictEqual(pA.ladderId, ladder.id, 'khi bị chặn phải giữ người chơi bám nguyên trên thang');
        // Dọn pB ra khỏi sàn nghỉ
        pB.x = 30; pB.y = 0; pB.z = 30;
      }

      // Bước ra ban công / cúi chui vào cửa sổ thành công
      sentA.length = 0;
      assert.strictEqual(room.handleLadderExit(pA, { stopY: stop.stopY }), true, `${ladder.id} bước ra ${stop.floorId}`);
      const ex = sentA.find((m) => m.t === 'ladder_res' && m.action === 'exit' && m.ok);
      assert.ok(ex && Math.abs(ex.y - stop.stopY) < 0.01);
      ctrl.detachLadder([ex.x, ex.y, ex.z], ex.yaw, !!ex.crouch);
      if (stop.crouchOnExit) {
        assert.strictEqual(ctrl.crouching, true, `${ladder.id} (${stop.floorId}): vào cửa sổ sau phải tự cúi người`);
      }

      // Đi qua cửa / cửa sổ vào bên trong phòng chức năng rồi quay lại (cúi khi qua cửa sổ sau)
      const roomTargetX = ladder.id === 'front' ? -9.8 : -4.2;
      const roomTargetZ = ladder.id === 'front' ? 8.4 : -9.6;
      ctrl.keys.crouch = !!stop.crouchOnExit;
      walkToward(ctrl, roomTargetX, roomTargetZ, 2.0);
      assert.ok(
        ladder.id === 'front' ? ctrl.z < 9.5 : ctrl.z > -11.0,
        `${ladder.id} (${stop.floorId}): phải đi lọt qua cửa/cửa sổ vào bên trong (${ctrl.z.toFixed(2)})`
      );
      walkToward(ctrl, stop.exitPos[0], stop.exitPos[2], 2.0);
      ctrl.keys.crouch = false;
      now += 200;
      pA.x = ctrl.x; pA.y = ctrl.y; pA.z = ctrl.z; pA.lastMoveAt = now - 50;

      // Bám lại thang từ ban công hoặc bên trong cửa sổ sau (hoặc sân thượng)
      const cand = findAttachCandidate(mapData, ctrl.x, ctrl.y, ctrl.z);
      assert.ok(cand && cand.ladder.id === ladder.id, `tìm được thang ${ladder.id} từ sàn ${stop.floorId}`);
      assert.strictEqual(room.handleLadderAttach(pA, ladder.id), true);
      ctrl.attachLadder(ladder, pA.y);
    }

    // Từ Sân thượng leo xuống suốt về mặt đất bằng phím lùi (auto-detach)
    let autoDetached = false;
    ctrl.onAutoDetach = () => { autoDetached = true; room.handleLadderDetach(pA); };
    stepClimbToY(ctrl, ladder.minY - 0.1, 'b', (dtMs) => {
      if (ctrl.ladder) syncClimb(dtMs);
    }, 800);
    assert.strictEqual(autoDetached, true, `${ladder.id}: giữ phím lùi tới chân thang phải tự rời thang`);
    assert.strictEqual(ctrl.ladder, null);
    assert.strictEqual(pA.ladderId, null);
    assert.ok(Math.abs(ctrl.y - ladder.minY) < 0.1);
  }

  // Kiểm tra reset ladderId khi đổi bản đồ & khi spawn
  pA.alive = false;
  assert.strictEqual(room.handleLadderAttach(pA, 'front'), false);
  pA.alive = true;
  pA.x = -9.2; pA.y = 0.08; pA.z = 13.0;
  room.handleLadderAttach(pA, 'front');
  assert.strictEqual(pA.ladderId, 'front');
  pA.spawn(room.map.spawn('A', 0), Date.now());
  assert.strictEqual(pA.ladderId, null);
  room._applyMap('warehouse');
  assert.strictEqual(pA.ladderId, null);
  ok('Hai thang leo trước & sau leo đủ 4 điểm dừng (L1, L2, L3, Sân thượng), qua cửa vào phòng, kiểm tra chiếm chỗ & reset trạng thái chuẩn xác');
}

// 4. Kiểm tra OfflineHost thang leo + bot chiếm sàn nghỉ
{
  const host = new OfflineHost({ maps: MAPS, getMapData, defaultMapId: 'warehouse' });
  const msgs = [];
  host.onEmit = (m) => msgs.push(m);
  host.receive({ t: 'create', name: 'Solo' });
  host.receive({ t: 'settings', map: 'pho_cong_nghe' });
  host.receive({ t: 'start' });
  host.phase = 'live';
  const me = host.players.get(host.humanId);
  const bot = [...host.players.values()].find((x) => x.isBot);
  const front = mapData.ladders[0];
  me.x = front.footPos[0]; me.y = front.footPos[1]; me.z = front.footPos[2];
  msgs.length = 0;
  host.receive({ t: 'ladder_attach', id: 'front' });
  assert.ok(msgs.some((m) => m.t === 'ladder_res' && m.ok && m.id === 'front'));
  host.receive({ t: 'move', x: front.climbX, y: 7.2, z: front.climbZ, yaw: 0, pitch: 0 });
  assert.strictEqual(me.y, 7.2);
  assert.strictEqual(me.airborne, false);
  // Cho bot đứng ngay trên sàn nghỉ L2
  bot.alive = true;
  bot.x = front.stops[1].exitPos[0]; bot.y = 7.2; bot.z = front.stops[1].exitPos[2];
  msgs.length = 0;
  host.receive({ t: 'ladder_exit', stopY: 7.2 });
  assert.ok(msgs.some((m) => m.t === 'ladder_res' && m.ok === false && m.msg === 'Sàn nghỉ đang có người'));
  assert.strictEqual(me.ladderId, 'front');
  host.stop();
  ok('OfflineHost xử lý bám thang, leo, bước ra và chặn "Sàn nghỉ đang có người" khi bot đứng trên sàn');
}

// 5. Cầu thang bộ nội thất 5 cao độ (Trệt 0 -> L1 3.6 -> L2 7.2 -> L3 10.8 -> Sân thượng 14.4)
//    và lưu thông sân thượng (Thang trước <-> Thang sau <-> Cửa tum cầu thang bộ)
{
  const ctrl = new Controller(boxes);
  ctrl.canMove = true;
  ctrl.setPosition(6.4, 0, -4.0, 0);
  const room = { match: { phase: 'live' }, map: getMap('pho_cong_nghe') };
  const p = new Player(77, 'StairWalker', { readyState: 1, send(s) {
    if (JSON.parse(s).t === 'correct') corrections++;
  }, bufferedAmount: 0 });
  p.alive = true; p.x = ctrl.x; p.y = ctrl.y; p.z = ctrl.z; p.lastMoveAt = 1000; p.lastCorrect = -1e9;
  let corrections = 0;
  let now = 1000;
  const st = new FixedStepper(PHYSICS_STEP);

  const steer = (tx, tz, maxSec, stopFn) => {
    ctrl.clearKeys();
    for (let f = 0; f < maxSec * 60; f++) {
      const dx = tx - ctrl.x;
      const dz = tz - ctrl.z;
      ctrl.yaw = Math.atan2(-dx, -dz);
      ctrl.keys.f = true;
      st.advance(1 / 60, (h) => ctrl.update(h));
      if (f % 3 === 0) {
        now += 50;
        applyPose(room, p, { x: ctrl.x, y: ctrl.y, z: ctrl.z, yaw: ctrl.yaw, pitch: 0 }, now);
      }
      if (stopFn()) break;
    }
    ctrl.clearKeys();
  };

  for (let floor = 0; floor < 4; floor++) {
    const nextY = (floor + 1) * 3.6;
    steer(6.4, -4.0, 3, () => ctrl.x <= 6.6);
    steer(6.4, -9.9, 5, () => ctrl.z <= -9.7);
    steer(10.0, -9.9, 3, () => ctrl.x >= 9.7);
    steer(10.0, -4.0, 5, () => ctrl.y >= nextY - 0.05 && ctrl.z >= -4.3);
    assert.ok(Math.abs(ctrl.y - nextY) < 0.15, `Cầu thang bộ lên tầng ${floor + 1}: đạt y=${ctrl.y.toFixed(2)}`);
  }
  assert.strictEqual(corrections, 0, `Cầu thang bộ lên 5 cao độ có ${corrections} lần server kéo lại`);

  // Từ cửa tum cầu thang bộ đi liền mạch trên Sân thượng tới Thang trước & Thang sau
  steer(-10.8, 11.2, 8, () => Math.hypot(ctrl.x + 10.8, ctrl.z - 11.2) < 0.25);
  assert.ok(Math.hypot(ctrl.x + 10.8, ctrl.z - 11.2) < 0.5 && Math.abs(ctrl.y - 14.4) < 0.2, 'Sân thượng đi tới cửa Thang trước');
  const rfCandFront = findAttachCandidate(mapData, ctrl.x, ctrl.y, ctrl.z);
  assert.ok(rfCandFront && rfCandFront.ladder.id === 'front' && rfCandFront.mode === 'down');

  steer(-4.2, -10.8, 10, () => Math.hypot(ctrl.x + 4.2, ctrl.z + 10.8) < 0.25);
  assert.ok(Math.hypot(ctrl.x + 4.2, ctrl.z + 10.8) < 0.5 && Math.abs(ctrl.y - 14.4) < 0.2, 'Sân thượng đi tới cửa Thang sau');
  const rfCandBack = findAttachCandidate(mapData, ctrl.x, ctrl.y, ctrl.z);
  assert.ok(rfCandBack && rfCandBack.ladder.id === 'back' && rfCandBack.mode === 'down');
  assert.strictEqual(corrections, 0);
  ok('Cầu thang bộ leo thẳng Trệt -> L1 -> L2 -> L3 -> Sân thượng với 0 lần kéo lại và sân thượng thông cả 3 lối');
}

// 6. Vòng lặp Đường phố -> Lối hông -> Sân sau -> Thang sau
{
  const ctrl = new Controller(boxes);
  ctrl.canMove = true;
  ctrl.setPosition(-16.0, 0.08, 16.0, 0);
  walkToward(ctrl, -16.0, -13.0, 7);
  walkToward(ctrl, -4.2, -13.0, 4);
  const candBackGround = findAttachCandidate(mapData, ctrl.x, ctrl.y, ctrl.z);
  assert.ok(candBackGround && candBackGround.ladder.id === 'back', 'Đi bộ từ vỉa hè qua lối hông tới chân Thang sau');
  ok('Lối đi bộ quanh hông nối vỉa hè trước với sân sau và chân Thang sau thông suốt');
}

// 7. HUD tầng & Radar đa tầng có hysteresis chống nhảy tầng khi qua cửa/nhảy
{
  assert.strictEqual(floorInfoAt(mapData, 0, 0, 2.0).floorLabel, 'Trệt');
  assert.ok(floorInfoAt(mapData, 0, 0, 2.0).text.includes('Showroom'));
  assert.strictEqual(floorInfoAt(mapData, -2.0, 3.6, 0).floorLabel, 'Lầu 1');
  assert.strictEqual(floorInfoAt(mapData, -2.0, 7.2, 0).floorLabel, 'Lầu 2');
  assert.strictEqual(floorInfoAt(mapData, -2.0, 10.8, 0).floorLabel, 'Lầu 3');
  assert.strictEqual(floorInfoAt(mapData, 0, 14.4, 2.0).floorLabel, 'Sân thượng');

  // Hysteresis trên thang/cầu thang quanh biên 3.1m và khi nhảy ở L1
  assert.strictEqual(pickRadarFloor(mapData.floors, 'G', 3.35, true).id, 'G', 'giữ Trệt trong vùng hysteresis');
  assert.strictEqual(pickRadarFloor(mapData.floors, 'G', 3.60, true).id, 'L1', 'chuyển sang Lầu 1 khi lên hẳn sàn L1');
  assert.strictEqual(pickRadarFloor(mapData.floors, 'L1', 4.90, false).id, 'L1', 'nhảy trên Lầu 1 không nhảy tầng');
  assert.strictEqual(pickRadarFloor(mapData.floors, 'L1', 2.90, true).id, 'L1', 'bước sát ngưỡng 3.1m giữ Lầu 1');
  assert.strictEqual(pickRadarFloor(mapData.floors, 'L1', 2.40, true).id, 'G', 'xuống hẳn chuyển về Trệt');
  const rad = new Radar();
  rad.setMap(mapData);
  assert.ok(rad.wallsByFloor.G.length > 0 && rad.wallsByFloor.L2.length > 0 && rad.wallsByFloor.RF.length > 0);
  ok(`HUD nhận diện đúng 5 cao độ & Radar lọc tường riêng từng tầng có hysteresis (${passes + 1} mục)`);
}

// 8. Tự động bám thang, giữ W lên Sân thượng, nhảy xuống ban công trước (Space), cúi qua cửa sổ sau (Ctrl/C), xe cộ thật & nhân viên nữ HCH
{
  const host = new OfflineHost({ maps: MAPS, getMapData, defaultMapId: 'warehouse' });
  host.receive({ t: 'create', name: 'AutoClimber' });
  host.receive({ t: 'settings', map: 'pho_cong_nghe' });
  host.receive({ t: 'start' });
  host.phase = 'live';

  const me = host.players.get(host.humanId);
  const ctrl = new Controller(boxes);
  ctrl.canMove = true;
  ctrl.onLadderStopRequest = (stop, ladderObj, opts = {}) => {
    me.x = ctrl.x; me.y = ctrl.y; me.z = ctrl.z;
    if (host.handleLadderExit(me, { stopY: stop.stopY, drop: !!opts.drop, crouch: !!opts.crouch })) {
      ctrl.detachLadder([me.x, me.y, me.z], me.yaw, !!me.crouch);
    }
  };
  host.onEmit = (m) => {
    if (m.t === 'ladder_res' && m.action === 'attach' && m.ok) {
      ctrl.attachLadder(mapData.ladders.find((l) => l.id === m.id), m.y);
    }
  };

  for (const [lid, sx, sz, targetYaw] of [
    ['front', -9.2, 14.2, 0],
    ['back', -4.2, -16.0, Math.PI],
  ]) {
    ctrl.setPosition(sx, lid === 'front' ? 0.08 : 0.0, sz, targetYaw);
    me.x = ctrl.x; me.y = ctrl.y; me.z = ctrl.z; me.ladderId = null;
    const st = new FixedStepper(PHYSICS_STEP);
    ctrl.clearKeys();
    ctrl.keys.f = true;
    for (let f = 0; f < 180 && !ctrl.ladder; f++) {
      st.advance(1 / 60, (h) => ctrl.update(h));
      const dir = ctrl.desiredMoveDir();
      if (dir && ctrl.autoLadderCooldown <= 0) {
        const tc = findTouchLadderCandidate(mapData, ctrl.x, ctrl.y, ctrl.z, dir.wx, dir.wz);
        if (tc) {
          me.x = ctrl.x; me.y = ctrl.y; me.z = ctrl.z;
          host.handleLadderAttach(me, tc.ladder.id);
        }
      }
    }
    assert.ok(ctrl.ladder && ctrl.ladder.id === lid, `Đi thẳng (W) vào ${lid} phải tự bám thang`);

    // Leo một mạch lên đỉnh bằng giữ W -> tự bước lên Sân thượng
    for (let f = 0; f < 400 && ctrl.ladder; f++) {
      st.advance(1 / 60, (h) => ctrl.update(h));
    }
    assert.strictEqual(ctrl.ladder, null, `${lid}: giữ W tới đỉnh thang phải tự bước lên Sân thượng`);
    assert.ok(Math.abs(ctrl.y - 14.4) < 0.2, `${lid}: sau khi tự bước ra phải đứng trên Sân thượng (y=${ctrl.y})`);
    ctrl.clearKeys();
  }

  // Thang trước: đang ở khoảng giữa (y = 5.1) bấm Space -> nhảy xuống ban công trước Lầu 1 (y = 3.6) rồi đi dọc ban công vào phòng giữa
  const frontObj = mapData.ladders.find((l) => l.id === 'front');
  const stBal = new FixedStepper(PHYSICS_STEP);
  host.handleLadderAttach({ ...me, id: host.humanId }, 'front');
  me.ladderId = 'front'; me.x = frontObj.climbX; me.y = 5.1; me.z = frontObj.climbZ;
  ctrl.attachLadder(frontObj, 5.1);
  ctrl.yaw = 0;
  ctrl.clearKeys();
  ctrl.keys.jump = true;
  ctrl._ladderExitCooldown = 0;
  for (let f = 0; f < 10 && ctrl.ladder; f++) stBal.advance(1 / 60, (h) => ctrl.update(h));
  assert.strictEqual(ctrl.ladder, null, 'Thang trước giữa tầng bấm Space phải nhảy xuống ban công trước bên dưới');
  assert.ok(Math.abs(ctrl.y - 3.6) < 0.1 && ctrl.z >= 10.2 && ctrl.z <= 12.2, 'Sau khi nhảy phải đứng trên ban công trước L1');
  ctrl.clearKeys();
  walkToward(ctrl, 0.0, 11.2, 5);
  walkToward(ctrl, 0.0, 7.5, 3);
  assert.ok(ctrl.z < 9.5 && Math.abs(ctrl.y - 3.6) < 0.2, `Đi dọc ban công trước L1 vào cửa đôi giữa phòng (z=${ctrl.z.toFixed(2)})`);

  // Thang sau: ngang cửa sổ L2 (y = 7.2) bấm Ctrl/C -> cúi chui vào cửa sổ; đứng trong ô cửa sổ chạm lanh tô trên, cúi qua lọt hẳn
  const backObj = mapData.ladders.find((l) => l.id === 'back');
  me.ladderId = 'back'; me.x = backObj.climbX; me.y = 7.2; me.z = backObj.climbZ;
  ctrl.attachLadder(backObj, 7.2);
  ctrl.yaw = Math.PI;
  ctrl.clearKeys();
  ctrl.keys.crouch = true;
  ctrl._ladderExitCooldown = 0;
  for (let f = 0; f < 10 && ctrl.ladder; f++) stBal.advance(1 / 60, (h) => ctrl.update(h));
  assert.strictEqual(ctrl.ladder, null, 'Thang sau bấm Ctrl/C ngang cửa sổ L2 phải cúi chui vào phòng');
  assert.ok(ctrl.crouching === true && ctrl.z > -11.8 && Math.abs(ctrl.y - 7.2) < 0.1, 'Vào phòng qua cửa sổ sau giữ trạng thái đang cúi');
  assert.notStrictEqual(ctrl.collideTop(-4.2, 7.2 + 0.42, -12.0, 1.8), -Infinity, 'Đứng thẳng tại bậu cửa sổ sau phải vướng lanh tô trên');
  assert.strictEqual(ctrl.collideTop(-4.2, 7.2 + 0.42, -12.0, 1.25), -Infinity, 'Cúi người qua cửa sổ sau phải lọt hẳn không chạm trần');
  host.stop();

  // Kiểm tra xe thật trên đường + xe HACHİHİ 51D-613.15 + các em gái nhân viên HCH trong tòa nhà
  const hachihiVan = (mapData.decor || []).find((d) => d.k === 'hachihi_van');
  assert.ok(hachihiVan, 'Phải có xe Suzuki Blind Van HACHİHİ 51D-613.15 trong map');
  assert.ok(hachihiVan.p[2] >= 19.5 && hachihiVan.p[2] <= 22.5 && Math.abs(hachihiVan.p[0]) <= 8, 'Xe HACHİHİ phải đỗ ngay trước tòa nhà');
  const hachihiCover = mapData.boxes.filter((b) => b.hidden && Math.abs(b.p[0] - hachihiVan.p[0]) < 1 && Math.abs(b.p[2] - hachihiVan.p[2]) < 1);
  assert.strictEqual(hachihiCover.length, 2, 'Xe HACHİHİ phải có khối va chạm ẩn khớp thân xe');

  const streetCars = (mapData.decor || []).filter((d) => d.k === 'street_car');
  assert.ok(streetCars.length >= 10, `Phải dùng mô hình xe thật đường phố không hộp đinh tán (${streetCars.length})`);

  // Bàn ghế nội thất thật có gầm rỗng để trốn gầm bàn + ít nhân viên hơn (4 nhân viên nữ AI tương tác thật)
  const furnitureList = (mapData.decor || []).filter((d) => d.k === 'hch_furniture');
  assert.ok(furnitureList.length >= 8, `Phải có bộ bàn ghế chi tiết hch_furniture (${furnitureList.length})`);
  assert.strictEqual(HCH_STAFF_PROFILES.length, 4, 'Số lượng nhân viên nữ HCH gọn gàng vừa đủ (4 người)');

  // Kiểm tra gầm bàn rỗng ở bàn laptop showroom (1.2, 0..0.72, 3.6) và bàn họp L1 (-2.2, 3.6..4.32, -0.4)
  const laptopDeskBox = mapData.boxes.find((b) => Math.abs(b.p[0] - 1.2) < 0.1 && Math.abs(b.p[2] - 3.6) < 0.1);
  assert.ok(laptopDeskBox && laptopDeskBox.p[1] - laptopDeskBox.s[1] * 0.5 >= 0.70, 'Bàn laptop showroom phải có gầm rỗng >= 0.70m');
  const meetingDeskBox = mapData.boxes.find((b) => Math.abs(b.p[0] + 2.2) < 0.1 && Math.abs(b.p[2] + 0.4) < 0.1);
  assert.ok(meetingDeskBox && (meetingDeskBox.p[1] - meetingDeskBox.s[1] * 0.5) - 3.6 >= 0.70, 'Bàn họp L1 phải có gầm rỗng >= 0.70m');

  // Kiểm thử AI nhân viên nữ HCH: đi dạo tự nhiên -> chào "Ahihi xin chào!" -> bắn súng -> sợ chạy -> cúi chui gầm bàn -> reset
  const staffMgr = new HchStaffManager(null, mapData);
  assert.strictEqual(staffMgr.agents.length, 4);
  const linh = staffMgr.agents[0].state;
  const startX = linh.x;
  const startZ = linh.z;
  // Đi dạo trước khi gặp người chơi
  for (let i = 0; i < 60; i++) staffMgr.update(0.05, null);
  assert.ok(Math.hypot(linh.x - startX, linh.z - startZ) > 0.2, 'Nhân viên nữ HCH phải đi dạo di chuyển tự nhiên');
  // Người chơi tiến lại gần khi chưa bắn nhau -> đứng chào & hiện chữ "Ahihi xin chào!" trên đầu
  staffMgr.update(0.05, { x: linh.x + 1.5, y: 1.65, z: linh.z + 1.5 });
  assert.strictEqual(linh.state, 'greet', 'Khi chưa bắn và có người tới gần phải đứng chào');
  assert.ok(linh.bubbleText.toLowerCase().includes('ahihi xin chào'), `Bong bóng chữ trên đầu: "${linh.bubbleText}"`);

  // Khi có tiếng súng bắn gần -> hoảng sợ chạy tới bàn và cúi trốn dưới gầm bàn (< 0.72m)
  staffMgr.handleShot([linh.x, 1.5, linh.z + 2], [linh.x, 1.5, linh.z - 2], null, null);
  assert.strictEqual(linh.state, 'flee', 'Khi nổ súng phải hoảng sợ bỏ chạy');
  assert.ok(linh.bubbleText.length > 0, 'Phải hiện câu kêu hoảng sợ trên đầu');
  for (let i = 0; i < 160; i++) staffMgr.update(0.05, null);
  assert.strictEqual(linh.state, 'hide', 'Sau khi chạy tới bàn phải chuyển sang trạng thái trốn gầm bàn');
  assert.ok(Math.hypot(linh.x - linh.profile.hidePos.x, linh.z - linh.profile.hidePos.z) < 0.2, 'Phải đứng đúng vào gầm bàn');
  const crouchedH = computeStaffEffectiveHeight(linh.crouchAmt);
  assert.ok(crouchedH < 0.72, `Chiều cao khi cúi trốn gầm bàn (${crouchedH.toFixed(2)}m) phải lọt gầm bàn 0.72m`);

  // Reset vòng đấu -> đứng dậy quay lại trạng thái bình thường
  staffMgr.reset();
  assert.strictEqual(linh.state, 'patrol');
  assert.strictEqual(linh.crouchAmt, 0);

  ok('Ban công trước có nhảy xuống Space, cửa sổ sau thẳng hàng cúi chui Ctrl/C, xe phố thật, HACHİHİ 51D-613.15, bàn ghế thật & 4 nữ nhân viên HCH chào/chạy/trốn gầm bàn đạt chuẩn');
}

console.log(`\nPHO_CONG_NGHE OK (${passes} kiểm tra đạt)`);
