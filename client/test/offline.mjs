import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert';
import { Net } from '../src/multiplayer/net.js';
import { OfflineHost, listOfflineMaps } from '../src/offline/offlineHost.js';

const mapsDir = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../assets/maps');
const maps = {};
for (const f of fs.readdirSync(mapsDir)) {
  if (!f.endsWith('.json')) continue;
  const data = JSON.parse(fs.readFileSync(path.join(mapsDir, f), 'utf8'));
  maps[data.id] = data;
}
const getMapData = (id) => maps[id] || maps.warehouse;

const events = [];
const net = new Net();
const host = new OfflineHost({ maps, getMapData, defaultMapId: 'warehouse' });

for (const type of ['joined', 'room', 'round', 'spawn', 'self', 'snap', 'shot', 'hit', 'kill', 'bought', 'buyerr', 'mapdoor', 'boom', 'smoke']) {
  net.on(type, (m) => events.push({ type, m }));
}

net.connectLocal(host);
assert.strictEqual(net.open, true, 'Net opens immediately in offline mode without WebSocket');

// 1. Create offline room
net.send({ t: 'create', name: 'SoloTester', offline: true });
const joined = events.find((e) => e.type === 'joined')?.m;
assert(joined && joined.pin === 'SOLO', 'Offline room emits joined with SOLO pin');
assert(joined.maps.length >= 28, 'All 28 maps available offline');

// 2. Test 1-click preset switching (solo 0 bots -> 1v1 -> 5v5)
net.send({ t: 'offline_preset', preset: 'solo' });
let lastRoom = events.filter((e) => e.type === 'room').pop().m;
assert.strictEqual(lastRoom.players.length, 1, 'solo preset keeps only human player');

net.send({ t: 'offline_preset', preset: '1v1' });
lastRoom = events.filter((e) => e.type === 'room').pop().m;
assert.strictEqual(lastRoom.players.length, 2, '1v1 preset adds 1 enemy bot');

// 3. Test switching map to 2D-spawn map (angkor) & starting offline match
net.send({ t: 'settings', map: 'angkor', economy: true, rounds: 5 });
net.send({ t: 'start' });
const spawnEv = events.filter((e) => e.type === 'spawn').pop()?.m;
assert(spawnEv && Number.isFinite(spawnEv.x) && Number.isFinite(spawnEv.z), 'Valid finite spawn in offline mode');

// 4. Test buying & shooting in freeze/live
const selfBefore = events.filter((e) => e.type === 'self').pop().m;
assert.strictEqual(selfBefore.alive, 1, 'Human player spawns alive');
net.send({ t: 'buy', item: 'deagle' });
assert(events.some((e) => e.type === 'bought' && e.m.item === 'deagle'), 'Offline shop purchase succeeds');

// Move host phase to live and test shooting + snapshot tick
let simNow = Date.now();
host.phase = 'live';
host.liveStartedAt = simNow;
host.lastTick = simNow;
host.phaseEnd = simNow + 180000;
const human = host.players.get(host.humanId);
human.nextShot = 0;
net.send({ t: 'shoot', x: spawnEv.x, y: 0, z: spawnEv.z, c: 0, yaw: 0, pitch: 0 });
assert(events.some((e) => e.type === 'shot'), 'Offline shoot emits shot tracer event');

simNow += 40;
host.tick(simNow);
assert(events.some((e) => e.type === 'snap'), 'Offline tick broadcasts snapshots for radar & bots');

// 4b. Test grenade detonation after thrower dies and round transitions to roundEnd
human.nades.frag = 1;
human.nades.smoke = 1;
human.nextThrow = 0;
host.handleThrow(human, 'frag', simNow);
human.nextThrow = 0;
host.handleThrow(human, 'smoke', simNow);
assert.strictEqual(host.grenades.length, 2, 'Both frag and smoke queued in offline host');
const bot = [...host.players.values()].find((p) => p.isBot);
host.applyDamage(bot, human, 200, true, { id: 'ak', reward: 300 }, simNow);
assert.strictEqual(host.phase, 'roundEnd', 'Thrower death ends round in 1v1');
for (let i = 0; i < 65; i++) {
  simNow += 40;
  host.tick(simNow);
}
assert(events.some((e) => e.type === 'boom'), 'Offline frag detonates even after thrower dies/roundEnd');
assert(events.some((e) => e.type === 'smoke'), 'Offline smoke detonates even after thrower dies/roundEnd');

// 5. Clean teardown stops offline loop
net.close();
assert.strictEqual(net.open, false);
assert.strictEqual(host.timer, 0, 'Offline host timer cleared on net.close()');

console.log('OFFLINE OK:', listOfflineMaps(maps).length, 'maps supported');
