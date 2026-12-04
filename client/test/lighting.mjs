// Kiểm thử hệ thống đèn phòng trong các map có nhà & đèn pin phím P: node test/lighting.mjs
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { Keybinds } from '../src/ui/keybinds.js';
import { SnapshotBuffer } from '../src/multiplayer/interp.js';
import { Net } from '../src/multiplayer/net.js';
import { OfflineHost } from '../src/offline/offlineHost.js';

let fails = 0;
const check = (name, cond, extra = '') => {
  console.log((cond ? '  ✓ ' : '  ✗ ') + name + (extra ? '  ' + extra : ''));
  if (!cond) fails++;
};

// 1. Keybind phím P cho đèn pin
{
  const mem = {};
  const kb = new Keybinds({ get: (k, d) => (k in mem ? mem[k] : d), set: (k, v) => { mem[k] = v; } });
  check('Phím P mặc định bật/tắt đèn pin', kb.actionFor('KeyP') === 'flashlight');
}

// 2. SnapshotBuffer lưu và nội suy trạng thái flashlight
{
  const buf = new SnapshotBuffer();
  buf.push(100, 1, 2, 3, 0.5, 0.1, false, true);
  buf.push(200, 3, 2, 5, 0.7, 0.2, false, false);
  const out = {};
  const ok1 = buf.sample(140, out);
  check('SnapshotBuffer giữ trạng thái đèn pin khi đồng bộ đối thủ', ok1 && out.flashlight === true);
  buf.sample(220, out);
  check('SnapshotBuffer cập nhật tắt đèn pin ở snapshot mới', out.flashlight === false);
}

// 3. Kiểm tra dữ liệu roomLights của các map có nhà (và khớp client <-> server)
const mapsDir = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../assets/maps');
const serverMapsDir = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../server/src/maps');
const maps = {};
for (const f of fs.readdirSync(mapsDir)) {
  if (!f.endsWith('.json') || f === 'catalog.json') continue;
  const data = JSON.parse(fs.readFileSync(path.join(mapsDir, f), 'utf8'));
  if (data.id) maps[data.id] = data;
}
const pointInBox = (p, b, eps = 0) =>
  p[0] >= b.p[0] - b.s[0] / 2 - eps && p[0] <= b.p[0] + b.s[0] / 2 + eps &&
  p[1] >= b.p[1] - b.s[1] / 2 - eps && p[1] <= b.p[1] + b.s[1] / 2 + eps &&
  p[2] >= b.p[2] - b.s[2] / 2 - eps && p[2] <= b.p[2] + b.s[2] / 2 + eps;

{
  const expectedHouseMaps = ['mansion', 'warehouse', 'dalat', 'fuji', 'hoguom', 'hoian', 'iceland', 'london', 'nhatrang', 'phuquoc', 'rio', 'saigon', 'santorini', 'seoul', 'subway'];
  let validAll = true;
  let roomCount = 0;
  for (const id of expectedHouseMaps) {
    const m = maps[id];
    if (!m || !Array.isArray(m.roomLights) || m.roomLights.length === 0) { validAll = false; break; }
    const boxes = m.boxes || [];
    for (const r of m.roomLights) {
      roomCount++;
      if (!r.id || !r.label || !Array.isArray(r.bounds) || r.bounds.length !== 4 || !Array.isArray(r.light) || !Array.isArray(r.switch)) {
        validAll = false;
        break;
      }
      if (boxes.some((b) => pointInBox(r.light, b, -0.02))) { validAll = false; break; }
      const yaw = Number(r.yaw) || 0;
      const nx = Math.sin(yaw), nz = Math.cos(yaw);
      const back = [r.switch[0] - nx * 0.08, r.switch[1], r.switch[2] - nz * 0.08];
      if (!boxes.some((b) => pointInBox(back, b, 0.01))) { validAll = false; break; }
    }
    if (!validAll) break;
    const srvPath = path.join(serverMapsDir, `${id}.json`);
    if (fs.existsSync(srvPath)) {
      const a = fs.readFileSync(path.join(mapsDir, `${id}.json`), 'utf8');
      const b = fs.readFileSync(srvPath, 'utf8');
      if (a !== b) { validAll = false; break; }
    }
  }
  check(`15 map có nhà đều có công tắc gắn tường & đèn trần hợp lệ (${roomCount} phòng)`, validAll);
}

// 4. OfflineHost hỗ trợ tắt/bật đèn phòng ở map thường (không riêng mansion) + đồng bộ fl
{
  const events = [];
  const net = new Net();
  const host = new OfflineHost({ maps, getMapData: (id) => maps[id] || maps.warehouse, defaultMapId: 'warehouse' });
  for (const type of ['joined', 'room', 'snap', 'maplight']) net.on(type, (m) => events.push({ type, m }));
  net.connectLocal(host);
  net.send({ t: 'create', name: 'LightTester', offline: true });
  net.send({ t: 'settings', map: 'warehouse' });
  net.send({ t: 'start' });

  const human = host.players.get(host.humanId);
  const sw = maps.warehouse.roomLights[0].switch;
  human.x = sw[0] + 0.8; human.y = 0; human.z = sw[2];
  host.phase = 'live';
  net.send({ t: 'maplight', id: maps.warehouse.roomLights[0].id });
  const mlEv = events.find((e) => e.type === 'maplight');
  check('Offline: tắt đèn phòng ở map warehouse hoạt động', !!mlEv && mlEv.m.on === 0 && host.mapLightStates[maps.warehouse.roomLights[0].id] === false);

  net.send({ t: 'move', x: human.x, y: human.y, z: human.z, yaw: 0, pitch: 0, fl: 1 });
  host.broadcastSnapshot(Date.now());
  const snapEv = events.filter((e) => e.type === 'snap').pop();
  const selfEntry = snapEv?.m?.p?.find((e) => e[0] === host.humanId);
  check('Offline: pose fl=1 truyền sang snapshot e[10]=1', !!selfEntry && selfEntry[10] === 1);

  net.close();
}

console.log(fails ? `\n${fails} LỖI` : '\nLIGHTING OK');
process.exit(fails ? 1 : 0);
