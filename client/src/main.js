// Điểm vào của client: nối giao diện, mạng, điều khiển, âm thanh và vòng lặp game.
import { fatal } from './ui/fatal.js'; // PHẢI đứng đầu: bắt lỗi của mọi module nạp sau
import * as THREE from 'three';
import { DEFAULT_SERVER, SEND_HZ, CONNECT_TIMEOUT_MS, TEAM_NAMES, PHYSICS_STEP } from './config.js';
import { World, MAP_DATA } from './game/world.js';
import { MAPS, getMapData, DEFAULT_MAP_ID } from './game/maps.js';
import { Controller, EYE, makeBoxes } from './game/controller.js';
import { getLadderById, findAttachCandidate, findTouchLadderCandidate, findStepOutStop, findDropStopBelow, isLandingOccupied, floorInfoAt } from './game/ladder.js';
import { FixedStepper } from './game/loop.js';
import { Net } from './multiplayer/net.js';
import { OfflineHost } from './offline/offlineHost.js';
import { AudioEngine } from './audio/audio.js';
import { WEAPONS, WEAPON_ORDER, applyServerWeapons, spreadOf, weaponForKey } from './weapons/weapons.js';
import { Shop } from './ui/shop.js';
import { Keybinds, MOVE_FLAGS } from './ui/keybinds.js';
import { KeysPanel } from './ui/keysui.js';
import { initGuide } from './ui/guide.js';
import { initAssetsUi } from './ui/assetsui.js';
import { visuals } from './gfx/visuals.js';
import { clearGunCache, setTeamColorblind, refreshCharacterMaterials } from './gfx/characters.js';
import { skinStore, getTeamSkin, getSkinRev } from './gfx/skinStore.js';
import { SkinUi } from './ui/skinUi.js';
import { ScopeOverlay, SCOPE_FOV, BASE_FOV } from './ui/scope.js';
import { throwParams, simulateNade, NADE } from './game/nade-physics.js';
import { NadeThrowController } from './game/nadeThrow.js';
import { ViewModel } from './weapons/viewmodel.js';
import { Punch } from './weapons/recoil.js';
import { ui } from './ui/ui.js';
import { AutoQuality } from './gfx/autoq.js';
import { EnvQuality, loadEnvSettings, saveEnvSettings, weatherSeed } from './gfx/envlogic.js';
import { EnvFxPanel } from './ui/envui.js';
import { renderTopKillers, Compass } from './ui/hudextras.js';
import { Radar, deriveBombSites } from './ui/radar.js';
import { TEAM_COLORS as TEAM_COL } from './config.js';
import * as GS from './gfx/settings.js';
import { SettingsPanel } from './ui/settingsui.js';
import { FEATURES } from './config/features.js';
import { EventBus } from './app/EventBus.js';
import { createGameState, resetMatchState } from './app/GameState.js';
import { PerformanceMonitor, PRESET_LABEL } from './core/PerformanceMonitor.js';
import { MenuShowcase } from './game/menuShowcase.js';
import {
  loadHudConfig,
  saveHudConfig,
  applyHudConfig,
  DEFAULT_HUD_CFG,
  OPERATOR_VARIANTS,
  WEAPON_FINISHES,
} from './ui/hudConfig.js';
import { drawTacticalBlueprint } from './ui/mapPreview.js';
import { getTacticalInfo } from './ui/tacticalMaps.js';
import { ProfileService, xpProgress, ACHIEVEMENTS } from './ui/profileStore.js';
import { ReplayRecorder, loadReplays, drawReplayFrame } from './core/ReplayRecorder.js';
import { OnboardingChecklist } from './ui/onboarding.js';
const compass = new Compass();
const radar = new Radar();
const events = new EventBus();

// ---------------------------------------------------------------
// Lưu cài đặt cục bộ
// ---------------------------------------------------------------
const store = {
  get(k, d) {
    try {
      const v = localStorage.getItem('hachihi.' + k);
      return v == null ? d : v;
    } catch {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem('hachihi.' + k, v);
    } catch { /* bỏ qua */ }
  },
};

// ---------------------------------------------------------------
// Đối tượng chính
// ---------------------------------------------------------------
const world = new World(document.getElementById('game'));
const controller = new Controller(makeBoxes(MAP_DATA));
let ladderAttachPendingUntil = 0;
function requestLadderAttach(ladderId, now = performance.now()) {
  if (!world || !world.mapData || !S.self || !S.self.alive || controller.ladder) return;
  if (S.round.phase === 'freeze' || now < ladderAttachPendingUntil) return;
  ladderAttachPendingUntil = now + 260;
  S.lastSend = now;
  net.send({ t: 'move', ...pose() });
  net.send({ t: 'ladder_attach', id: ladderId });
}
function requestLadderExitStop(stop, opts = null, now = performance.now()) {
  if (!stop || !controller.ladder || !S.self || !S.self.alive) return;
  S.lastSend = now;
  net.send({ t: 'move', ...pose() });
  net.send({
    t: 'ladder_exit',
    stopY: stop.stopY,
    drop: opts && opts.drop ? 1 : 0,
    crouch: (opts && opts.crouch) || stop.crouchOnExit ? 1 : 0,
  });
}
function requestLadderGroundExit(now = performance.now()) {
  if (!controller.ladder || !S.self || !S.self.alive) return;
  S.lastSend = now;
  net.send({ t: 'move', ...pose() });
  net.send({ t: 'ladder_exit', ground: 1 });
}
controller.onAutoDetach = () => { net.send({ t: 'ladder_detach' }); };
controller.onLadderStopRequest = (stop, _ladder, opts) => requestLadderExitStop(stop, opts);
controller.onLadderGroundExit = () => requestLadderGroundExit();
const vm = new ViewModel();
const net = new Net();
const audio = new AudioEngine();
const punch = new Punch(); // giật tâm ngắm
const stepper = new FixedStepper(PHYSICS_STEP);
world.onResize = (aspect) => vm.resize(aspect);
vm.resize(window.innerWidth / window.innerHeight);
if (world.envTex) vm.setEnv(world.envTex);
initGuide();
initAssetsUi(visuals.assets);
// Nạp thư viện tài nguyên đồ họa (GLB) trong nền; thiếu hoặc lỗi thì giữ model dựng bằng code, game vẫn chơi bình thường.
visuals.init(world.renderer)
  .then((ok) => {
    if (!ok) { console.info('[assets] dùng model dựng bằng code:', visuals.assets.error); return null; }
    return visuals.preload((p) => { if (S.screen === 'menu') ui.setMenuStatus(`Đang nạp đồ họa… ${Math.round(p * 100)}%`); })
      .then(() => { vm.rebuildGuns(); clearGunCache(); }) // ViewModel được tạo trước khi nạp xong: dựng lại súng để dùng model GLB
      .then(() => visuals.loadTextures((p) => { if (S.screen === 'menu') ui.setMenuStatus(`Đang nạp texture chất lượng cao… ${Math.round(p * 100)}%`); }))
      .then((changed) => { if (changed) world.reloadMap(); }) // dựng lại bản đồ với texture mới
      .then(() => { if (S.screen === 'menu') ui.setMenuStatus(''); });
  })
  .catch((e) => console.warn('[assets]', e));
const scopeUi = new ScopeOverlay();
const shop = new Shop(document.getElementById('hud'), (o) => net.send(o));
const _mz = new THREE.Vector3();
const _ej = new THREE.Vector3();

// Đổi bản đồ khi chủ phòng chọn (hoặc khi vào phòng): dựng lại môi trường và va chạm của client.
function applyMap(id) {
  if (!id || S.mapId === id) return;
  const data = world.loadMap(id);
  controller.boxes = makeBoxes(data);
  controller.detachLadder();
  radar.setMap(data);
  S.mapId = data.id;
  events.emit('map:changed', { id: data.id, data });
}
radar.setMap(MAP_DATA);
function fillMapSelect(maps) {
  const sel = ui.el.optMap;
  sel.textContent = '';
  const ordered = [...(maps || [])].sort((a, b) => (a.id === 'pho_cong_nghe' ? -1 : b.id === 'pho_cong_nghe' ? 1 : 0));
  for (const m of ordered) {
    const o = document.createElement('option');
    o.value = m.id;
    o.textContent = `${m.name} (${m.size}m · ${m.tag})`;
    o.dataset.desc = m.desc || '';
    sel.appendChild(o);
  }
}
const economyOn = () => !S.settings || S.settings.economy !== false;

const S = createGameState();
window.__hachihi = { S, net, controller, world, ui, radar, events, FEATURES }; // tiện gỡ lỗi trong DevTools (F12)

const r3 = (v) => Math.round(v * 1000) / 1000;
// Góc gửi lên server = góc nhìn + giật tâm ngắm, nên đạn bay đúng chỗ tâm ngắm đang chỉ.
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const pose = () => ({
  x: r3(controller.x), y: r3(controller.y), z: r3(controller.z), c: controller.crouching ? 1 : 0,
  yaw: r3(controller.yaw + punch.yaw), pitch: r3(clamp(controller.pitch + punch.pitch, -1.55, 1.55)),
  fl: world && world.flashlightOn ? 1 : 0,
});

// ---------------------------------------------------------------
// Khởi tạo menu
// ---------------------------------------------------------------
ui.el.nick.value = store.get('nick', '');
// Hai kiểu máy chủ, mỗi kiểu nhớ địa chỉ riêng: Render (online) hoặc 1 IP mạng nội bộ.
const defaultLanAddress = () => (!window.hachihiHost && window.location && window.location.host ? window.location.host : 'localhost:3000');
const MODES = {
  render: { label: 'Địa chỉ server Render', ph: 'wss://ten-server.onrender.com', def: DEFAULT_SERVER, hint: 'Chủ phòng và người chơi dùng chung địa chỉ này (chơi qua Internet).' },
  lan: { label: 'IP máy làm server', ph: '192.168.1.10:3000', def: defaultLanAddress(), hint: 'Nhập IP máy đang chạy server LAN (mặc định cổng 3000). Nếu muốn chơi 1 mình không cần mạng, bấm nút Chơi một mình (Offline) bên dưới.' },
};
S.mode = store.get('mode', 'render') === 'lan' ? 'lan' : 'render';
function applyMode(save) {
  const m = MODES[S.mode];
  ui.el.serverMode.value = S.mode;
  ui.el.serverLabel.textContent = m.label;
  ui.el.serverUrl.placeholder = m.ph;
  ui.el.serverHint.textContent = m.hint;
  let saved = store.get('server_' + S.mode, m.def);
  if (S.mode === 'lan' && saved === 'ws://localhost:8080') saved = m.def;
  ui.el.serverUrl.value = saved;
  if (save) store.set('mode', S.mode);
}
applyMode(false);
ui.el.serverMode.addEventListener('change', () => {
  store.set('server_' + S.mode, ui.el.serverUrl.value.trim());
  S.mode = ui.el.serverMode.value === 'lan' ? 'lan' : 'render';
  applyMode(true);
});
ui.el.sens.value = store.get('sens', '1');
S.sens = parseFloat(ui.el.sens.value) || 1;
document.getElementById('sensVal').textContent = S.sens.toFixed(1);
// ---------------------------------------------------------------
// Cài đặt đồ họa (0.4): preset, Auto theo FPS mục tiêu, Render Scale, hiển thị
// ---------------------------------------------------------------
const host = window.hachihiHost || null; // có khi chạy trong Electron (bản cài Windows)
S.display = { width: window.screen.width, height: window.screen.height, scaleFactor: window.devicePixelRatio || 1, refreshRate: 0, hasHost: !!host };
const gpuName = world.gpuName();
const GPU_NAME = gpuName || 'không rõ';
const gpuTierNow = GS.gpuTier(gpuName);
console.info('[gfx] card đồ họa:', gpuName || '(không rõ)', '· hạng', gpuTierNow);
const auto = new AutoQuality({ startRung: GS.START_RUNG_BY_TIER[gpuTierNow] });
const perf = new PerformanceMonitor({ gpuName: GPU_NAME, events });
const bench = perf.bench;
const refreshDeltas = [];

// Environment FX: cài đặt riêng (localStorage 'hachihi.envfx'), tự giảm theo FPS có hysteresis (envlogic.EnvQuality).
let envSet = loadEnvSettings();
// Chế độ an toàn: mở game với ?safe=1 (hoặc localStorage hachihi.safe=1) để tắt Environment FX khi nghi ngờ hiệu ứng gây lỗi hình.
try {
  if (/[?&]safe=1\b/.test(location.search) || localStorage.getItem('hachihi.safe') === '1') envSet = { ...envSet, enabled: false };
} catch { /* bỏ qua */ }
const envq = new EnvQuality();
try { host && host.log && host.log('GPU dùng để vẽ: ' + GPU_NAME); } catch { /* bỏ qua */ }
if (/swiftshader|llvmpipe|basic render|microsoft basic|warp|software/i.test(GPU_NAME)) {
  setTimeout(() => fatal.show('Game đang vẽ bằng PHẦN MỀM (' + GPU_NAME + '), không phải card đồ họa thật nên rất lag. Nếu bạn đã tắt card tích hợp trong Device Manager hãy bật lại; rồi vào Cài đặt Windows → Hệ thống → Màn hình → Đồ họa, thêm electron.exe và chọn Hiệu suất cao.', null), 1500);
}
world.weather.onThunder = (vol) => audio.thunder(vol);
world.weather.onError = (e) => fatal.once('weather', 'Environment FX gặp lỗi và đã tự tắt (game vẫn chạy bình thường)', e);
world.onContextEvent = (type) => {
  if (type === 'lost') {
    // Tự tắt hiệu ứng môi trường để giảm tải khi WebGL được khôi phục
    envSet = { ...envSet, enabled: false };
    world.weather.setSettings(envSet);
    let extra = '';
    if (host) {
      // Laptop 2 card (AMD tích hợp + card rời) hay lỗi khi ép card rời: bật chế độ an toàn đồ họa cho lần mở sau và ghi nhật ký.
      try { host.log && host.log('webglcontextlost · bản đồ ' + world.mapId + ' · GPU: ' + world.gpuName()); } catch { /* bỏ qua */ }
      host.enableSafeGfx && host.enableSafeGfx().then((ok) => { if (ok) fatal.show('Đã bật CHẾ ĐỘ AN TOÀN ĐỒ HỌA (tắt ép card rời, D3D11, zero-copy). Hãy đóng hẳn game và mở lại.', null); }).catch(() => {});
      extra = ' GPU: ' + world.gpuName() + '.';
    }
    fatal.show('WebGL bị mất (context lost): card đồ họa hoặc driver đã dừng vẽ.' + extra + ' Màn hình trắng/đen do nguyên nhân này. Game sẽ thử khôi phục; nếu không được hãy cập nhật driver AMD, hạ Đồ họa xuống Thấp hoặc mở lại game.', null);
  } else {
    fatal.show('WebGL đã được khôi phục. Hiệu ứng môi trường được tắt tạm thời (bật lại trong Cài đặt → Đồ họa).', null);
  }
};
world.weather.onRainLevel = (l) => audio.setRain(l);
world.weather.setSettings(envSet);
const envPanel = new EnvFxPanel({
  get: () => envSet,
  onChange: (next) => {
    envSet = next;
    saveEnvSettings(envSet);
    world.weather.setSettings(envSet);
    if (!envSet.adaptive) { envq.level = 0; world.weather.setAdaptiveLevel(0); }
    world.applyAmbient();
  },
  status: () => ({ type: world.weather.cur.type, rain: world.weather.cur.rain, level: envq.level, mapId: world.mapId }),
});
void envPanel;

// Thời tiết đồng bộ không cần giao thức mới: mọi người trong phòng cùng (pin phòng, bản đồ, số vòng) => cùng seed => cùng thời tiết.
function syncWeather(round) {
  if (!round) return;
  const key = `${S.room ? S.room.pin : ''}|${world.mapId}|${round}`;
  if (key === S.wxKey) return;
  S.wxKey = key;
  world.weather.setSeed(weatherSeed(S.room ? S.room.pin : '', world.mapId, round));
}
function clearWeather() {
  S.wxKey = '';
  world.weather.setClear(true);
}

function loadGfx() {
  try {
    const raw = localStorage.getItem('hachihi.gfx');
    if (raw) return GS.sanitize(JSON.parse(raw));
  } catch { /* dữ liệu hỏng: dùng mặc định */ }
  const old = store.get('quality', 'auto'); // chuyển từ bản cũ
  return GS.withPreset(GS.sanitize({}), ['low', 'medium', 'high'].includes(old) ? old : 'auto');
}
let gset = loadGfx();
function saveGfx() {
  try { localStorage.setItem('hachihi.gfx', JSON.stringify(gset)); } catch { /* bỏ qua */ }
}
const gfxEff = () => GS.effective(gset, auto.rung);

function updateGfxSummary() {
  ui.el.gfxSummary.textContent = `${PRESET_LABEL[gset.preset]} · Render ${gset.renderScale}%` + (gset.fpsLimit ? ` · ${gset.fpsLimit} FPS` : '');
}

function applyGfx() {
  world.applyGfx(gfxEff());
  auto.setTarget(GS.targetFps(gset, S.refreshHz));
  S.capMs = gset.fpsLimit > 0 ? 1000 / gset.fpsLimit : 0;
  ui.setStatsVisible(gset.showFps || ui.statsVisible());
  perf.resetStats();
  auto.reset(performance.now());
  envq.reset(performance.now());
  envq.setTarget(GS.targetFps(gset, S.refreshHz));
  updateGfxSummary();
}

async function applyDisplay(next) {
  if (host) return host.applyDisplay({ displayMode: next.displayMode, resolution: next.resolution, vsync: next.vsync });
  // Trình duyệt: chỉ chuyển toàn màn hình; độ phân giải/V-Sync do trình duyệt quyết định.
  try {
    if (next.displayMode === 'windowed') {
      if (document.fullscreenElement) await document.exitFullscreen();
    } else if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
  } catch { /* người dùng từ chối */ }
  return { changed: false };
}

async function onApplyGfx(draft) {
  const displayChanged = draft.displayMode !== gset.displayMode || draft.resolution !== gset.resolution || draft.vsync !== gset.vsync;
  const prevShow = gset.showFps;
  gset = draft;
  if (prevShow && !gset.showFps) ui.setStatsVisible(false);
  saveGfx();
  applyGfx();
  if (gset.showFps) ui.setStatsVisible(true);
  if (displayChanged) await applyDisplay(draft); // Electron: cửa sổ được dựng lại, hộp xác nhận hiện sau khi nạp lại
}

let hudCfg = loadHudConfig(store);
const profileSvc = new ProfileService();
const replayRec = new ReplayRecorder();
const onboarding = new OnboardingChecklist(document.getElementById('onboardingBox'));
const trainingHudEl = document.getElementById('trainingHud');
const bombHintEl = document.getElementById('bombHint');
const menuProfileBarEl = document.getElementById('menuProfileBar');

let showcaseTeam = 'B';
const showcaseMount = document.getElementById('menuStage');
const showcase = showcaseMount ? new MenuShowcase(showcaseMount) : null;

function syncShowcase() {
  if (!showcase) return;
  showcase.setState({
    team: showcaseTeam,
    weapon: hudCfg.showcaseWeapon,
    variant: hudCfg.operatorVariant,
    finish: hudCfg.weaponFinish,
    skinRev: getSkinRev(),
  });
  const nameEl = document.getElementById('showcaseName');
  if (nameEl) {
    const vInfo = OPERATOR_VARIANTS.find((v) => v.id === hudCfg.operatorVariant) || OPERATOR_VARIANTS[0];
    const teamLabel = showcaseTeam === 'A' ? 'PHE CƯỚP' : 'CẢNH SÁT';
    nameEl.textContent = `${teamLabel} · ${vInfo.label.toUpperCase()}`;
  }
  const btnA = document.getElementById('showcaseTeamA');
  const btnB = document.getElementById('showcaseTeamB');
  if (btnA) btnA.classList.toggle('active', showcaseTeam === 'A');
  if (btnB) btnB.classList.toggle('active', showcaseTeam === 'B');
}

function anyOverlayModalOpen() {
  for (const id of ['roomsModal', 'loadoutModal', 'mapsModal', 'careerModal', 'replayModal', 'guide', 'assetsPanel']) {
    const el = document.getElementById(id);
    if (el && !el.classList.contains('hidden')) return true;
  }
  return false;
}

function updateShowcaseActivity() {
  if (!showcase) return;
  showcase.setActive(S.screen === 'menu' && !anyOverlayModalOpen() && !settingsPanel.isOpen);
}

function renderLobbyBlueprint(mapId) {
  const data = getMapData(mapId || (S.settings && S.settings.map) || DEFAULT_MAP_ID);
  if (ui.el.lobbyMapCanvas) {
    drawTacticalBlueprint(ui.el.lobbyMapCanvas, data, { colorblind: hudCfg.colorblind });
  }
  if (ui.el.lobbyMapMeta) {
    const info = getTacticalInfo(data);
    ui.el.lobbyMapMeta.textContent = info
      ? `${info.style} · ${info.layout} · ${info.size}m · ${info.coverDensity}`
      : '';
  }
}

function applyAllHudCfg() {
  hudCfg = applyHudConfig(hudCfg, { audio, vm, radar, world });
  setTeamColorblind(hudCfg.colorblind);
  syncShowcase();
  if (S.screen === 'lobby' && S.settings) renderLobbyBlueprint(S.settings.map);
}

async function downloadDiagnosticsReport() {
  let serverDiag = null;
  try {
    const res = await fetch('/api/diagnostics');
    if (res.ok) serverDiag = await res.json();
  } catch { /* offline ok */ }
  const payload = {
    generatedAt: new Date().toISOString(),
    gpu: GPU_NAME,
    display: S.display,
    gfx: gset,
    hud: hudCfg,
    server: serverDiag,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `hachihi-diagnostics-${Date.now()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const settingsPanel = new SettingsPanel({
  getSettings: () => gset,
  onApply: onApplyGfx,
  getDisplay: () => S.display,
  getAutoEff: () => GS.effective({ ...gset, preset: 'auto' }, auto.rung),
  getHudCfg: () => hudCfg,
  onHudChange: (patch) => {
    hudCfg = saveHudConfig({ ...hudCfg, ...patch }, store);
    applyAllHudCfg();
  },
  onResetHud: () => {
    hudCfg = saveHudConfig(DEFAULT_HUD_CFG, store);
    applyAllHudCfg();
  },
  onReplayOnboarding: () => {
    onboarding.resetProgress();
    if (S.screen === 'game') onboarding.start(true);
    else ui.setMenuStatus('Đã đặt lại hướng dẫn tân binh cho lần vào phòng tập tiếp theo.', 'ok');
  },
  onDownloadDiagnostics: downloadDiagnosticsReport,
});
ui.el.btnGfx.addEventListener('click', () => {
  settingsPanel.open('gfx');
  updateShowcaseActivity();
});

// Phím điều khiển (tab trong Cài đặt): đổi phím được, lưu trong localStorage.
const keybinds = new Keybinds(store);
const keysPanel = new KeysPanel(document.getElementById('keysBody'), keybinds);
const skinUi = new SkinUi({
  skinStore,
  getHudCfg: () => hudCfg,
  onHudChange: (patch) => {
    hudCfg = saveHudConfig({ ...hudCfg, ...patch }, store);
    applyAllHudCfg();
  },
});
function applyActiveSkinChanges() {
  refreshCharacterMaterials();
  const activeTeam = S.me.team || showcaseTeam || 'B';
  vm.setTeamSkin(getTeamSkin(activeTeam));
  world.refreshCharacterSkins();
  syncShowcase();
  skinUi.syncFromStore();
}
skinStore.subscribe(applyActiveSkinChanges);
skinStore.loadFolderSkins().then(() => applyActiveSkinChanges());
vm.setTeamSkin(getTeamSkin('B'));

const syncKeyLabels = () => { shop.keyLabel = keybinds.label('shop'); };
keybinds.onChange(syncKeyLabels);
syncKeyLabels();
settingsPanel.onTab = (tab) => {
  if (tab === 'keys') keysPanel.render();
  else keysPanel.stop();
  if (tab === 'skins') skinUi.syncFromStore();
  controller.clearKeys(); // mở/đóng cài đặt: nhả hết phím đang giữ để nhân vật không tự chạy
  updateShowcaseActivity();
};
document.getElementById('btnKeys').addEventListener('click', () => {
  settingsPanel.open('keys');
  updateShowcaseActivity();
});
document.getElementById('btnKeysGame').addEventListener('click', (e) => {
  e.stopPropagation(); // không kích hoạt "nhấp để vào trận"
  settingsPanel.open('keys');
});
applyAllHudCfg();
Object.assign(window.__hachihi, { auto, bench, perf, settingsPanel, skinStore, getSettings: () => gset, getHudCfg: () => hudCfg });

// Hộp xác nhận đổi chế độ hiển thị: tự khôi phục sau 15 giây nếu không bấm "Giữ".
let confirmTimer = 0;
function showDisplayConfirm(pending) {
  const box = document.getElementById('dispConfirm');
  const cnt = document.getElementById('dispCount');
  box.classList.remove('hidden');
  const tick = () => {
    const left = Math.max(0, Math.ceil((pending.deadline - Date.now()) / 1000 - 1));
    cnt.textContent = String(Math.min(left, 15));
    if (left <= 0) undo();
  };
  const done = () => { clearInterval(confirmTimer); box.classList.add('hidden'); };
  const undo = async () => {
    done();
    if (!host) return;
    // Ghi lại cài đặt hiển thị cũ trước, vì cửa sổ sẽ được dựng lại ngay.
    if (pending.prev) {
      gset = GS.sanitize({ ...gset, ...pending.prev });
      saveGfx();
    }
    await host.revertDisplay();
  };
  document.getElementById('dispKeep').onclick = async () => { done(); if (host) await host.confirmDisplay(); };
  document.getElementById('dispUndo').onclick = undo;
  clearInterval(confirmTimer);
  confirmTimer = setInterval(tick, 500);
  tick();
}

(async () => {
  if (host) {
    try {
      const info = await host.getDisplay();
      S.display = { width: info.width, height: info.height, scaleFactor: info.scaleFactor, refreshRate: info.refreshRate, hasHost: true };
      if (info.refreshRate) S.refreshHz = info.refreshRate;
      // Electron giữ cài đặt hiển thị thật; lấy làm chuẩn để không lệch với localStorage.
      gset = GS.sanitize({ ...gset, displayMode: info.displayMode, resolution: info.resolution, vsync: info.vsync });
      saveGfx();
      applyGfx();
      if (info.pending) showDisplayConfirm(info.pending);
    } catch { /* bỏ qua */ }
  }
})();
applyGfx();
ui.showScreen('menu');
updateShowcaseActivity();

function renderMenuProfile() {
  if (!menuProfileBarEl) return;
  const p = profileSvc.profile;
  const prog = xpProgress(p.xp || 0);
  const wr = p.matches ? Math.round((p.wins / p.matches) * 100) : 0;
  const kd = p.deaths ? (p.kills / p.deaths).toFixed(2) : String(p.kills || 0);
  menuProfileBarEl.textContent = '';
  const items = [
    `Cấp ${prog.level} (${prog.title})`,
    `${p.matches} trận · Thắng ${wr}%`,
    `K/D ${kd}`,
    `HS ${p.headshots || 0}`,
  ];
  items.forEach((txt, idx) => {
    if (idx > 0) {
      const sep = document.createElement('span');
      sep.className = 'muted';
      sep.textContent = '·';
      menuProfileBarEl.appendChild(sep);
    }
    const node = document.createElement(idx === 0 ? 'strong' : 'span');
    node.className = 'num';
    node.textContent = txt;
    menuProfileBarEl.appendChild(node);
  });
}

profileSvc.sync(ui.el.nick.value.trim()).then(renderMenuProfile);
ui.el.nick.addEventListener('change', () => {
  profileSvc.sync(ui.el.nick.value.trim()).then(renderMenuProfile);
});

// ---------------------------------------------------------------
// Modals menu chính: Tìm phòng, Kho đồ, Bản đồ Blueprint, Sự nghiệp, Replay
// ---------------------------------------------------------------
function closeModal(id) {
  const m = document.getElementById(id);
  if (m) m.classList.add('hidden');
  updateShowcaseActivity();
}

function openModal(id) {
  for (const other of ['roomsModal', 'loadoutModal', 'mapsModal', 'careerModal', 'replayModal']) {
    const el = document.getElementById(other);
    if (el && other !== id) el.classList.add('hidden');
  }
  const m = document.getElementById(id);
  if (m) m.classList.remove('hidden');
  updateShowcaseActivity();
}

async function openRoomsBrowser() {
  openModal('roomsModal');
  const body = document.getElementById('roomsBody');
  if (!body) return;
  body.textContent = 'Đang tải danh sách phòng...';
  try {
    const res = await fetch('/api/rooms');
    const data = await res.json();
    const rooms = Array.isArray(data.rooms) ? data.rooms : [];
    body.textContent = '';
    if (!rooms.length) {
      const p = document.createElement('p');
      p.className = 'muted';
      p.textContent = 'Hiện chưa có phòng công khai nào đang hoạt động. Hãy bấm "Tạo phòng" hoặc "Tìm trận nhanh".';
      body.appendChild(p);
      return;
    }
    const table = document.createElement('table');
    const head = document.createElement('tr');
    for (const h of ['PIN', 'Bản đồ', 'Chế độ', 'Người chơi', 'Trạng thái', '']) {
      const th = document.createElement('th');
      th.textContent = h;
      head.appendChild(th);
    }
    table.appendChild(head);
    for (const r of rooms) {
      const tr = document.createElement('tr');
      const cells = [
        r.pin + (r.hasPassword ? ' (Khóa)' : ''),
        r.map,
        r.mode || 'competitive',
        `${r.players}/${r.maxPlayers || 10}`,
        r.phase === 'lobby' ? 'Phòng chờ' : 'Đang đấu',
      ];
      for (const c of cells) {
        const td = document.createElement('td');
        td.textContent = c;
        tr.appendChild(td);
      }
      const actTd = document.createElement('td');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mini primary';
      btn.textContent = 'Vào phòng';
      btn.onclick = () => {
        ui.el.pin.value = r.pin;
        closeModal('roomsModal');
        if (!r.hasPassword) connectThen({ t: 'join', pin: r.pin });
        else {
          ui.el.joinPass?.focus();
          ui.setMenuStatus(`Phòng ${r.pin} yêu cầu mật khẩu.`, '');
        }
      };
      actTd.appendChild(btn);
      tr.appendChild(actTd);
      table.appendChild(tr);
    }
    body.appendChild(table);
  } catch {
    body.textContent = 'Không lấy được danh sách phòng từ server.';
  }
}

function renderLoadoutModal() {
  const loTeamA = document.getElementById('loTeamA');
  const loTeamB = document.getElementById('loTeamB');
  if (loTeamA) loTeamA.classList.toggle('active', showcaseTeam === 'A');
  if (loTeamB) loTeamB.classList.toggle('active', showcaseTeam === 'B');

  const varWrap = document.getElementById('loVariants');
  if (varWrap) {
    varWrap.textContent = '';
    for (const v of OPERATOR_VARIANTS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'choice-btn' + (hudCfg.operatorVariant === v.id ? ' active' : '');
      btn.textContent = `${v.label} (${v.desc})`;
      btn.onclick = () => {
        hudCfg = saveHudConfig({ ...hudCfg, operatorVariant: v.id }, store);
        applyAllHudCfg();
        renderLoadoutModal();
      };
      varWrap.appendChild(btn);
    }
  }

  const finWrap = document.getElementById('loFinishes');
  if (finWrap) {
    finWrap.textContent = '';
    for (const f of WEAPON_FINISHES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'swatch-btn' + (hudCfg.weaponFinish === f.id ? ' active' : '');
      const dot = document.createElement('span');
      dot.className = 'swatch-dot';
      dot.style.background = f.swatch;
      btn.append(dot, document.createTextNode(f.label));
      btn.onclick = () => {
        hudCfg = saveHudConfig({ ...hudCfg, weaponFinish: f.id }, store);
        applyAllHudCfg();
        renderLoadoutModal();
      };
      finWrap.appendChild(btn);
    }
  }

  const wWrap = document.getElementById('loWeapons');
  if (wWrap) {
    wWrap.textContent = '';
    for (const id of WEAPON_ORDER) {
      const w = WEAPONS[id];
      if (!w) continue;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'choice-btn' + (hudCfg.showcaseWeapon === id ? ' active' : '');
      btn.textContent = w.name;
      btn.onclick = () => {
        hudCfg = saveHudConfig({ ...hudCfg, showcaseWeapon: id }, store);
        applyAllHudCfg();
        renderLoadoutModal();
      };
      wWrap.appendChild(btn);
    }
  }
}

let selectedMapBrowseId = 'pho_cong_nghe';
function renderMapsBrowser() {
  const listEl = document.getElementById('mapsList');
  const cv = document.getElementById('mapDetailCanvas');
  const metaEl = document.getElementById('mapDetailMeta');
  if (!listEl) return;
  listEl.textContent = '';
  const orderedMaps = Object.values(MAPS).sort((a, b) => (a.id === 'pho_cong_nghe' ? -1 : b.id === 'pho_cong_nghe' ? 1 : 0));
  for (const m of orderedMaps) {
    const info = getTacticalInfo(m);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'list-item-btn' + (selectedMapBrowseId === m.id ? ' active' : '');
    const title = document.createElement('strong');
    title.textContent = m.name;
    const sub = document.createElement('small');
    sub.textContent = info ? `${info.style} · ${m.size}m` : `${m.size}m`;
    btn.append(title, sub);
    btn.onclick = () => {
      selectedMapBrowseId = m.id;
      renderMapsBrowser();
    };
    listEl.appendChild(btn);
  }
  const data = getMapData(selectedMapBrowseId);
  if (cv) drawTacticalBlueprint(cv, data, { colorblind: hudCfg.colorblind });
  if (metaEl) {
    const info = getTacticalInfo(data);
    metaEl.textContent = '';
    if (info) {
      const p1 = document.createElement('p');
      const s1 = document.createElement('strong');
      s1.textContent = `${info.name} — ${info.style}`;
      p1.appendChild(s1);
      const p2 = document.createElement('p');
      p2.className = 'muted small';
      p2.textContent = `${info.layout} · Vật cản: ${info.obstacleCount} (${info.coverDensity}) · Khu vực: ${info.callouts.join(', ')}`;
      const p3 = document.createElement('p');
      p3.className = 'small';
      p3.textContent = info.desc || '';
      metaEl.append(p1, p2, p3);
    }
  }
}

async function openCareerModal() {
  openModal('careerModal');
  await profileSvc.sync(ui.el.nick.value.trim());
  renderMenuProfile();
  const p = profileSvc.profile;
  const prog = xpProgress(p.xp || 0);
  const wr = p.matches ? Math.round((p.wins / p.matches) * 100) : 0;
  const kd = p.deaths ? (p.kills / p.deaths).toFixed(2) : String(p.kills || 0);
  const acc = p.shots ? Math.round((p.hits / p.shots) * 100) : 0;
  const hsRate = p.kills ? Math.round(((p.headshots || 0) / p.kills) * 100) : 0;

  const sumEl = document.getElementById('careerSummary');
  if (sumEl) {
    sumEl.textContent = '';
    const stats = [
      ['Cấp độ / Danh hiệu', `Lv.${prog.level} (${prog.title})`],
      ['Kinh nghiệm', `${prog.intoLevel} / ${prog.needed} XP`],
      ['Trận đấu (Thắng)', `${p.matches} (${wr}%)`],
      ['Hạ / Chết (K/D)', `${p.kills}/${p.deaths} (${kd})`],
      ['Tỷ lệ Headshot', `${hsRate}%`],
      ['Độ chính xác', `${acc}%`],
    ];
    for (const [label, val] of stats) {
      const box = document.createElement('div');
      box.className = 'career-stat';
      const sm = document.createElement('small');
      sm.textContent = label;
      const st = document.createElement('strong');
      st.textContent = val;
      box.append(sm, st);
      sumEl.appendChild(box);
    }
  }

  const achEl = document.getElementById('careerAchievements');
  if (achEl) {
    achEl.textContent = '';
    const unlocked = new Set(Array.isArray(p.achievements) ? p.achievements : []);
    for (const a of ACHIEVEMENTS) {
      const card = document.createElement('div');
      card.className = 'ach-card' + (unlocked.has(a.id) ? ' unlocked' : '');
      const t = document.createElement('strong');
      t.textContent = (unlocked.has(a.id) ? '✓ ' : '') + a.name;
      const d = document.createElement('div');
      d.className = 'muted small';
      d.textContent = a.desc;
      card.append(t, d);
      achEl.appendChild(card);
    }
  }

  const histEl = document.getElementById('careerHistory');
  if (histEl) {
    histEl.textContent = '';
    const list = Array.isArray(p.history) ? p.history : [];
    if (!list.length) {
      const em = document.createElement('p');
      em.className = 'muted';
      em.textContent = 'Chưa có trận nào được ghi nhận.';
      histEl.appendChild(em);
    } else {
      const table = document.createElement('table');
      const head = document.createElement('tr');
      for (const h of ['Bản đồ', 'Chế độ', 'Kết quả', 'K / D / A', 'XP']) {
        const th = document.createElement('th');
        th.textContent = h;
        head.appendChild(th);
      }
      table.appendChild(head);
      for (const m of list.slice(0, 10)) {
        const tr = document.createElement('tr');
        for (const v of [m.map || '—', m.mode || '—', m.won ? 'Thắng' : 'Thua', `${m.kills || 0} / ${m.deaths || 0} / ${m.assists || 0}`, `+${m.xp || 0}`]) {
          const td = document.createElement('td');
          td.textContent = v;
          tr.appendChild(td);
        }
        table.appendChild(tr);
      }
      histEl.appendChild(table);
    }
  }
}

let replayTimer = 0;
let activeReplay = null;
let replayFrameIdx = 0;
let replayPlaying = false;

function stopReplayPlayer() {
  replayPlaying = false;
  clearInterval(replayTimer);
  replayTimer = 0;
  const playBtn = document.getElementById('replayPlay');
  if (playBtn) playBtn.textContent = 'Phát';
}

function renderActiveReplayFrame() {
  const cv = document.getElementById('replayCanvas');
  const seek = document.getElementById('replaySeek');
  const focusSel = document.getElementById('replayFocus');
  if (!activeReplay || !cv) return;
  const focusId = focusSel ? Number(focusSel.value || 0) : 0;
  drawReplayFrame(cv, getMapData(activeReplay.map), activeReplay, replayFrameIdx, focusId);
  if (seek) {
    seek.max = String(Math.max(0, activeReplay.frames.length - 1));
    seek.value = String(replayFrameIdx);
  }
}

function openReplayBrowser() {
  stopReplayPlayer();
  openModal('replayModal');
  const replays = loadReplays();
  const listEl = document.getElementById('replayList');
  const evEl = document.getElementById('replayEvents');
  const focusSel = document.getElementById('replayFocus');
  if (!listEl) return;
  listEl.textContent = '';

  const selectReplay = (r) => {
    stopReplayPlayer();
    activeReplay = r;
    replayFrameIdx = 0;
    if (focusSel) {
      focusSel.textContent = '';
      const allOpt = document.createElement('option');
      allOpt.value = '0';
      allOpt.textContent = 'Toàn bộ';
      focusSel.appendChild(allOpt);
      for (const pl of Object.values(r.players || {})) {
        const op = document.createElement('option');
        op.value = String(pl.id);
        op.textContent = pl.name;
        focusSel.appendChild(op);
      }
    }
    if (evEl) {
      evEl.textContent = (r.events || []).map((ev) => `[${Math.round(ev.t / 1000)}s] ${ev.text}`).join(' · ') || 'Không có sự kiện nổi bật.';
    }
    renderActiveReplayFrame();
  };

  if (!replays.length) {
    const p = document.createElement('p');
    p.className = 'muted small';
    p.textContent = 'Chưa có bản ghi Replay nào. Hãy hoàn thành 1 trận đấu để tự động lưu.';
    listEl.appendChild(p);
    activeReplay = null;
    return;
  }

  replays.forEach((r, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'list-item-btn' + (idx === 0 ? ' active' : '');
    const t = document.createElement('strong');
    t.textContent = `${r.map.toUpperCase()} · ${r.scoreA}–${r.scoreB}`;
    const s = document.createElement('small');
    s.textContent = `${r.mode || 'competitive'} · ${Math.round((r.durationMs || 0) / 1000)}s`;
    btn.append(t, s);
    btn.onclick = () => {
      for (const b of listEl.children) b.classList.remove('active');
      btn.classList.add('active');
      selectReplay(r);
    };
    listEl.appendChild(btn);
  });
  selectReplay(replays[0]);
}

document.querySelectorAll('.nav-link[data-nav]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const nav = btn.dataset.nav;
    document.querySelectorAll('.nav-link[data-nav]').forEach((b) => b.classList.toggle('active', b === btn));
    if (nav === 'play') {
      for (const m of ['roomsModal', 'loadoutModal', 'mapsModal', 'careerModal', 'replayModal']) closeModal(m);
    } else if (nav === 'rooms') openRoomsBrowser();
    else if (nav === 'loadout') { openModal('loadoutModal'); renderLoadoutModal(); }
    else if (nav === 'maps') { openModal('mapsModal'); renderMapsBrowser(); }
    else if (nav === 'career') openCareerModal();
    else if (nav === 'replays') openReplayBrowser();
  });
});

document.getElementById('showcaseTeamA')?.addEventListener('click', () => { showcaseTeam = 'A'; syncShowcase(); });
document.getElementById('showcaseTeamB')?.addEventListener('click', () => { showcaseTeam = 'B'; syncShowcase(); });
document.getElementById('btnOpenLoadout')?.addEventListener('click', () => { openModal('loadoutModal'); renderLoadoutModal(); });
document.getElementById('loOpenSkins')?.addEventListener('click', () => {
  closeModal('loadoutModal');
  settingsPanel.open('skins');
  updateShowcaseActivity();
});
document.getElementById('loTeamA')?.addEventListener('click', () => { showcaseTeam = 'A'; syncShowcase(); renderLoadoutModal(); });
document.getElementById('loTeamB')?.addEventListener('click', () => { showcaseTeam = 'B'; syncShowcase(); renderLoadoutModal(); });

document.getElementById('roomsRefresh')?.addEventListener('click', openRoomsBrowser);
document.getElementById('roomsClose')?.addEventListener('click', () => closeModal('roomsModal'));
document.getElementById('loClose')?.addEventListener('click', () => closeModal('loadoutModal'));
document.getElementById('mapsClose')?.addEventListener('click', () => closeModal('mapsModal'));
document.getElementById('careerClose')?.addEventListener('click', () => closeModal('careerModal'));
document.getElementById('replayClose')?.addEventListener('click', () => { stopReplayPlayer(); closeModal('replayModal'); });

document.getElementById('replayPlay')?.addEventListener('click', () => {
  if (!activeReplay || !activeReplay.frames.length) return;
  if (replayPlaying) {
    stopReplayPlayer();
    return;
  }
  replayPlaying = true;
  document.getElementById('replayPlay').textContent = 'Tạm dừng';
  const speed = Number(document.getElementById('replaySpeed')?.value || 1) || 1;
  replayTimer = setInterval(() => {
    if (!activeReplay) { stopReplayPlayer(); return; }
    replayFrameIdx++;
    if (replayFrameIdx >= activeReplay.frames.length) replayFrameIdx = 0;
    renderActiveReplayFrame();
  }, Math.max(30, Math.round(160 / speed)));
});
document.getElementById('replaySeek')?.addEventListener('input', (e) => {
  if (!activeReplay) return;
  replayFrameIdx = Math.max(0, Math.min(activeReplay.frames.length - 1, Number(e.target.value) || 0));
  renderActiveReplayFrame();
});
document.getElementById('replayFocus')?.addEventListener('change', renderActiveReplayFrame);
document.getElementById('replaySpeed')?.addEventListener('change', () => {
  if (replayPlaying) {
    stopReplayPlayer();
    document.getElementById('replayPlay')?.click();
  }
});

ui.el.sens.addEventListener('input', () => {
  S.sens = parseFloat(ui.el.sens.value) || 1;
  document.getElementById('sensVal').textContent = S.sens.toFixed(1);
  store.set('sens', String(S.sens));
});

function normalizeUrl(raw) {
  let u = (raw || '').trim();
  if (S.mode === 'lan') {
    if (!u) u = defaultLanAddress();
    const hasWss = /^wss:\/\//i.test(u);
    u = u.replace(/^(wss?|https?):\/\//i, '').replace(/\/+$/, '');
    const pageHost = !window.hachihiHost && window.location && window.location.host ? window.location.host : '';
    if (pageHost && u === pageHost) {
      return `${window.location.protocol === 'https:' ? 'wss://' : 'ws://'}${u}`;
    }
    if (!/:\d+$/.test(u)) u += ':3000';
    return (hasWss ? 'wss://' : 'ws://') + u;
  }
  if (!u) return DEFAULT_SERVER;
  u = u.replace(/^https:\/\//i, 'wss://').replace(/^http:\/\//i, 'ws://');
  if (!/^wss?:\/\//i.test(u)) {
    const local = /^(localhost|127\.|192\.168\.|10\.)/i.test(u);
    u = (local ? 'ws://' : 'wss://') + u;
  }
  return u.replace(/\/+$/, '');
}

async function connectThen(message) {
  const nick = ui.el.nick.value.trim();
  if (nick.length < 2) {
    ui.setMenuStatus('Nickname cần ít nhất 2 ký tự.', 'err');
    return;
  }
  if (message.t === 'join' && !/^\d{4}$/.test(ui.el.pin.value.trim())) {
    ui.setMenuStatus('Mã PIN gồm đúng 4 chữ số.', 'err');
    return;
  }
  const url = normalizeUrl(ui.el.serverUrl.value);
  ui.el.serverUrl.value = url;
  store.set('mode', S.mode);
  store.set('server_' + S.mode, url);
  store.set('nick', nick);
  store.set('server', url);
  S.serverUrl = url;
  audio.init();

  if (S.mode === 'lan' && window.location && window.location.protocol === 'https:' && /^ws:\/\//i.test(url) && !/^ws:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(url)) {
    ui.setMenuStatus('Trang đang mở ở HTTPS nên trình duyệt chặn kết nối ws:// tới IP LAN. Hãy mở qua http://IP:3000 hoặc dùng "Chơi một mình (Offline)".', 'err');
    return;
  }

  ui.setBusy(true);
  ui.setMenuStatus(S.mode === 'lan' ? `Đang kết nối LAN tới ${url}...` : 'Đang kết nối tới server...');
  if (!net.open) {
    try {
      const isLan = S.mode === 'lan';
      await net.connect(url, {
        totalMs: isLan ? 6000 : CONNECT_TIMEOUT_MS,
        onTick: ({ elapsed }) => {
          if (isLan) {
            ui.setMenuStatus(`Đang kết nối LAN tới ${url}... (${Math.round(elapsed / 1000)}s)`);
            return;
          }
          if (elapsed < 4000) return;
          ui.setMenuStatus(
            `Server miễn phí có thể đang ngủ, đang đánh thức... (${Math.round(elapsed / 1000)}s, thường mất 30–60s lần đầu)`
          );
        },
      });
    } catch (e) {
      ui.setBusy(false);
      if (e && e.message === 'cancelled') ui.setMenuStatus('Đã huỷ kết nối.');
      else if (e && e.name === 'SyntaxError') ui.setMenuStatus('Địa chỉ server không hợp lệ.', 'err');
      else if (e && e.name === 'SecurityError') ui.setMenuStatus('Trình duyệt chặn kết nối ws:// không mã hoá trên trang HTTPS. Hãy mở http://IP:3000 hoặc chơi Offline.', 'err');
      else if (S.mode === 'lan') ui.setMenuStatus(`Không kết nối được server LAN (${url}). Kiểm tra máy chủ đã bật (cổng 3000) hoặc bấm "Chơi một mình (Offline)".`, 'err');
      else ui.setMenuStatus('Không kết nối được server. Kiểm tra địa chỉ và thử lại.', 'err');
      return;
    }
  }
  ui.setMenuStatus('Đã kết nối, đang vào phòng...');
  net.send({ ...message, name: nick });
}

function startSoloOffline(autoTraining = false) {
  let nick = ui.el.nick.value.trim();
  if (nick.length < 2) {
    nick = 'Người chơi';
    ui.el.nick.value = nick;
  }
  store.set('nick', nick);
  audio.init();
  ui.setBusy(false);
  ui.setMenuStatus('');
  const localHost = new OfflineHost({ maps: MAPS, getMapData, defaultMapId: DEFAULT_MAP_ID });
  net.connectLocal(localHost);
  S.serverUrl = 'offline';
  net.send({ t: 'create', name: nick, offline: true });
  if (autoTraining) {
    net.send({ t: 'settings', mode: 'training' });
    net.send({ t: 'start' });
  }
}

ui.el.btnCreate.addEventListener('click', () => connectThen({ t: 'create' }));
ui.el.btnJoin.addEventListener('click', () => connectThen({
  t: 'join',
  pin: ui.el.pin.value.trim(),
  password: ui.el.joinPass ? ui.el.joinPass.value : '',
}));
if (ui.el.btnQuickMatch) {
  ui.el.btnQuickMatch.addEventListener('click', () => connectThen({ t: 'quick_match', mode: 'competitive' }));
}
if (ui.el.btnSolo) ui.el.btnSolo.addEventListener('click', () => startSoloOffline(false));
document.getElementById('btnTraining')?.addEventListener('click', () => startSoloOffline(true));
if (ui.el.offlinePresets) {
  ui.el.offlinePresets.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-preset]');
    if (!btn) return;
    net.send({ t: 'offline_preset', preset: btn.dataset.preset });
  });
}
ui.el.pin.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') ui.el.btnJoin.click();
});
ui.el.pin.addEventListener('input', () => {
  ui.el.pin.value = ui.el.pin.value.replace(/\D/g, '').slice(0, 4);
});
ui.el.btnCancel.addEventListener('click', () => {
  net.cancel();
  ui.setBusy(false);
  ui.setMenuStatus('Đã huỷ kết nối.');
});

// Phòng chờ
ui.el.joinA.addEventListener('click', () => net.send({ t: 'team', team: 'A' }));
ui.el.joinB.addEventListener('click', () => net.send({ t: 'team', team: 'B' }));
ui.el.btnStart.addEventListener('click', () => net.send({ t: 'start' }));
ui.el.btnReady?.addEventListener('click', () => net.send({ t: 'ready' }));
ui.el.btnBalance?.addEventListener('click', () => net.send({ t: 'balance' }));
document.getElementById('btnVoteMap')?.addEventListener('click', () => {
  net.send({ t: 'vote_map', map: ui.el.optMap.value });
});
ui.el.btnSpecMode?.addEventListener('click', (e) => {
  e.stopPropagation();
  S.specThird = !S.specThird;
});

const leaveConfirm = document.getElementById('leaveConfirm');
const leaveConfirmYes = document.getElementById('leaveConfirmYes');
const leaveConfirmNo = document.getElementById('leaveConfirmNo');
let leaveConfirmPending = false;

function askLeaveRoom() {
  if (!S.room || leaveConfirmPending) return;
  leaveConfirmPending = true;
  leaveConfirm.classList.remove('hidden');
}
function resolveLeaveRoom(yes) {
  if (!leaveConfirmPending) return;
  leaveConfirmPending = false;
  leaveConfirm.classList.add('hidden');
  if (!yes) return;
  net.send({ t: 'leave' });
  backToMenu('');
}
leaveConfirmYes.addEventListener('click', () => resolveLeaveRoom(true));
leaveConfirmNo.addEventListener('click', () => resolveLeaveRoom(false));
leaveConfirm.addEventListener('click', (e) => {
  if (e.target === leaveConfirm) resolveLeaveRoom(false);
});
ui.el.btnLeave.addEventListener('click', askLeaveRoom);
// Rời phòng trong lúc chờ hoặc đang chơi bằng Esc; không đặt nút rời phòng cạnh vùng click-to-play.
net.on('notice', (m) => ui.banner(m.msg || '', '', '', 4500));
net.on('kicked', (m) => backToMenu(m.msg || 'Bạn đã bị mời ra khỏi phòng.', 'err'));
net.on('vote', (m) => {
  if (m.kind === 'map') {
    const cnt = (m.tally && m.tally[m.mapId]) || 1;
    shop.toast(`Phiếu đổi map ${m.mapId}: ${cnt}/${m.needed}`);
  } else if (m.kind === 'kick') {
    shop.toast(`Phiếu kick ${m.targetName}: ${m.votes}/${m.needed}`, 'err');
  }
});
net.on('maplight', (m) => {
  if (S.screen !== 'game' || !world) return;
  const result = world.setRoomLight(m.id, !!m.on);
  if (result) {
    audio.lightSwitch(result.on);
    shop.toast(`${result.label}: ${result.on ? 'đã bật đèn' : 'đã tắt đèn'}`, result.on ? '' : 'err');
  }
});

net.on('mapdoor', (m) => {
  if (!world) return;
  if (m.broken) {
    const result = world.breakMapDoor(m.id);
    if (result && S.screen === 'game') shop.toast(`${result.label}: đã bị phá vỡ`, 'err');
    return;
  }
  const result = world.setDoorOpen(m.id, !!m.open);
  if (result && S.screen === 'game') shop.toast(`${result.label}: ${result.open ? 'đã mở' : 'đã đóng'}`);
});
net.on('mapdoorhit', (m) => {
  if (world) world.setDoorDamage(m.id, m.hp, m.maxHp);
});
net.on('ladder_res', (m) => {
  if (!m || !world || !world.mapData) return;
  if (m.action === 'attach') {
    ladderAttachPendingUntil = 0;
    if (m.ok) {
      const ladder = getLadderById(world.mapData, m.id);
      if (ladder) {
        controller.attachLadder(ladder, m.y);
        controller.keys.jump = false;
        controller.keys.crouch = false;
        stepper.reset();
      }
    } else if (m.msg) {
      shop.toast(m.msg, 'err');
    }
  } else if (m.action === 'exit') {
    if (m.ok) {
      controller.detachLadder([m.x, m.y, m.z], typeof m.yaw === 'number' ? m.yaw : undefined, !!m.crouch);
      stepper.reset();
    } else if (m.msg) {
      ui.banner(m.msg, '', '', 1600);
      shop.toast(m.msg, 'err');
    }
  }
});

// Mua đồ, thưởng tiền, lựu đạn, bom khói
net.on('bought', (m) => {
  if (m && m.item) shop.notePurchased(m.item);
  audio.buy();
});
net.on('buyerr', (m) => shop.toast(m.msg || 'Không mua được.', 'err'));
net.on('reward', (m) => {
  shop.toast(m.kind === 'win' ? `THẮNG VÒNG +$${m.amount}` + (m.streak > 1 ? ` (chuỗi ${m.streak})` : '') : `Tiền bù +$${m.amount}`, m.kind);
  audio.reward();
});
net.on('throw', (m) => {
  if (S.screen === 'game') audio.throwNade(m.id === S.me.id);
});
net.on('boom', (m) => {
  if (S.screen !== 'game') return;
  const cam = world.camera;
  const dx = m.p[0] - cam.position.x;
  const dz = m.p[2] - cam.position.z;
  world.gren.boom(m.p);
  world.decals.scorch(m.p);
  world.handleExplosionFx(m.p, audio);
  audio.boom(dx, dz, cam.rotation.y);
  const d = Math.hypot(dx, dz);
  S.shake = Math.max(S.shake || 0, Math.max(0, 1 - d / 22)); // rung màn hình theo khoảng cách
});
net.on('smoke', (m) => {
  if (S.screen !== 'game') return;
  const cam = world.camera;
  world.gren.smoke(m.id, m.p, m.ms);
  audio.smokePop(m.p[0] - cam.position.x, m.p[2] - cam.position.z, cam.rotation.y);
});

// Máy chơi chung: chủ phòng thêm/xoá máy, chuyển đội, kick hoặc bỏ phiếu kick
document.getElementById('lobby').addEventListener('click', (e) => {
  const add = e.target.closest('.addBotBtn');
  if (add) {
    const lvl = Number(add.parentElement.querySelector('.botLevel').value);
    net.send({ t: 'addbot', team: add.dataset.team, level: lvl });
    return;
  }
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const id = Number(b.dataset.id);
  if (b.dataset.act === 'remove') net.send({ t: 'removebot', id });
  else if (b.dataset.act === 'move') net.send({ t: 'moveto', id, team: b.dataset.team });
  else if (b.dataset.act === 'kick') net.send({ t: 'kick', id });
  else if (b.dataset.act === 'votekick') net.send({ t: 'vote_kick', id });
});

// Tuỳ chọn phòng (chủ phòng)
const sendSettings = () => net.send({
  t: 'settings',
  economy: ui.el.optEconomy.checked,
  mode: ui.el.optMode ? ui.el.optMode.value : 'competitive',
  rounds: Number(ui.el.optRounds.value),
  roundSec: ui.el.optRoundTime ? Number(ui.el.optRoundTime.value) : 180,
  map: ui.el.optMap.value,
});
ui.el.optEconomy.addEventListener('change', sendSettings);
if (ui.el.optMode) ui.el.optMode.addEventListener('change', sendSettings);
ui.el.optRounds.addEventListener('change', sendSettings);
if (ui.el.optRoundTime) ui.el.optRoundTime.addEventListener('change', sendSettings);
ui.el.optMap.addEventListener('change', () => {
  renderLobbyBlueprint(ui.el.optMap.value);
  sendSettings();
});
if (ui.el.optPass) {
  ui.el.optPass.addEventListener('change', () => {
    net.send({ t: 'settings', password: ui.el.optPass.value });
  });
}

// ---------------------------------------------------------------
// Theo dõi chỉ số trận đấu, wallbang & âm thanh C4
// ---------------------------------------------------------------
const matchStats = { kills: 0, deaths: 0, assists: 0, headshots: 0, shots: 0, hits: 0, recorded: false };
const lastWallbangByShooter = new Map();
let lastBombBeepAt = 0;

function resetMatchCounters() {
  matchStats.kills = 0;
  matchStats.deaths = 0;
  matchStats.assists = 0;
  matchStats.headshots = 0;
  matchStats.shots = 0;
  matchStats.hits = 0;
  matchStats.recorded = false;
  lastWallbangByShooter.clear();
  lastBombBeepAt = 0;
}

// ---------------------------------------------------------------
// Chuyển màn hình
// ---------------------------------------------------------------
let lastAmbientResetRound = -1;
function enterGame() {
  if (S.screen === 'game') return;
  S.screen = 'game';
  S.specThird = false;
  S.bombHolding = false;
  S.bombState = null;
  lastAmbientResetRound = -1;
  resetMatchCounters();
  const mode = (S.settings && S.settings.mode) || 'competitive';
  replayRec.start({ map: S.mapId || DEFAULT_MAP_ID, mode });
  ui.showScreen('game');
  updateShowcaseActivity();
  ui.showClickPlay(!S.locked);
  controller.clearKeys();
  S.mouseDown = false;
  world.clearRemotes();
  world.clearEffects();
  world.setFlashlight(false);
  S.enterAt = performance.now();
  world.warmup(vm.scene, vm.camera); // biên dịch shader trước để không khựng lần vẽ đầu
  auto.reset(performance.now());
  envq.reset(performance.now());
  ui.setAmmo(S.self);
  ui.setHp(S.self.hp);
  ui.setFlashlight(world.flashlightOn, keybinds.label('flashlight'));
  ui.setInteractHint('');
  ui.setFloor('');
  if (trainingHudEl) trainingHudEl.classList.toggle('hidden', mode !== 'training');
  if (bombHintEl) bombHintEl.classList.add('hidden');
  if (mode === 'training') onboarding.start(false);
  else onboarding.stop();
  events.emit('screen:changed', { screen: 'game' });
}

function leaveGame() {
  if (S.screen !== 'game') return;
  if (replayRec.active) {
    replayRec.finish({ scoreA: S.round.scoreA, scoreB: S.round.scoreB, winner: S.round.matchWinner || '' });
  }
  S.screen = 'lobby';
  S.specThird = false;
  S.bombHolding = false;
  S.bombState = null;
  lastAmbientResetRound = -1;
  if (document.pointerLockElement) document.exitPointerLock();
  S.locked = false;
  resetMatchState(S);
  controller.clearKeys();
  controller.detachLadder();
  world.clearRemotes();
  world.clearEffects();
  world.setFlashlight(false);
  vm.setRoomDarkness(0, false);
  clearWeather();
  radar.clearRoundState();
  ui.clearRoundEffects();
  ui.hideBanner();
  ui.setSpectate('');
  ui.setInteractHint('');
  ui.setFloor('');
  ui.setFlashlight(false, keybinds.label('flashlight'));
  onboarding.stop();
  if (trainingHudEl) trainingHudEl.classList.add('hidden');
  if (bombHintEl) bombHintEl.classList.add('hidden');
  ui.showScreen('lobby');
  ui.renderLobby(S.room, S.me.id, net.rtt, net.jitter);
  if (S.settings) renderLobbyBlueprint(S.settings.map);
  ui.setLobbyMsg('');
  updateShowcaseActivity();
  events.emit('screen:changed', { screen: 'lobby' });
}

function backToMenu(msg, kind) {
  if (replayRec.active) {
    replayRec.finish({ scoreA: S.round.scoreA, scoreB: S.round.scoreB, winner: S.round.matchWinner || '' });
  }
  resetMatchState(S);
  world.setFov(BASE_FOV);
  scopeUi.setZoom(0);
  scopeUi.setNadeHint('');
  world.gren.hidePath();
  net.close();
  S.me = { id: 0, team: null, token: '', pin: '', host: false };
  S.room = null;
  S.roster = new Map();
  S.reconnecting = false;
  S.camSet = false;
  S.specThird = false;
  S.bombHolding = false;
  S.bombState = null;
  lastAmbientResetRound = -1;
  if (document.pointerLockElement) document.exitPointerLock();
  S.locked = false;
  controller.clearKeys();
  controller.detachLadder();
  world.clearRemotes();
  world.clearEffects();
  world.setFlashlight(false);
  vm.setRoomDarkness(0, false);
  clearWeather();
  radar.clearRoundState();
  ui.clearRoundEffects();
  ui.hideBanner();
  ui.setSpectate('');
  ui.setInteractHint('');
  ui.setFloor('');
  ui.setFlashlight(false, keybinds.label('flashlight'));
  onboarding.stop();
  if (trainingHudEl) trainingHudEl.classList.add('hidden');
  if (bombHintEl) bombHintEl.classList.add('hidden');
  S.screen = 'menu';
  ui.showScreen('menu');
  ui.setBusy(false);
  ui.setMenuStatus(msg || '', kind || '');
  updateShowcaseActivity();
  renderMenuProfile();
  events.emit('screen:changed', { screen: 'menu' });
}

// ---------------------------------------------------------------
// Tin nhắn từ server
// ---------------------------------------------------------------
net.on('joined', (m) => {
  applyServerWeapons(m.weapons, m.gear);
  if (m.interpMs) world.interpDelay = m.interpMs;
  S.settings = m.settings || S.settings;
  if (m.maps) fillMapSelect(m.maps);
  if (S.settings) applyMap(S.settings.map);
  if (m.mapLights && world) for (const [id, on] of Object.entries(m.mapLights)) world.setRoomLight(id, !!on);
  const wasReconnect = S.reconnecting;
  S.reconnecting = false;
  S.me.id = m.id;
  S.me.token = m.token;
  S.me.pin = m.pin;
  ui.setBusy(false);
  ui.setMenuStatus('');
  if (S.screen === 'menu') {
    S.screen = 'lobby';
    ui.showScreen('lobby');
    updateShowcaseActivity();
    if (S.settings) renderLobbyBlueprint(S.settings.map);
  }
  if (wasReconnect) {
    ui.hideBanner();
    ui.setLobbyMsg('Đã kết nối lại.', 'ok');
  } else {
    ui.setLobbyMsg('');
  }
});

net.on('room', (m) => {
  S.room = m;
  if (m.settings) {
    S.settings = m.settings;
    applyMap(m.settings.map);
  }
  if (world && m.mapLights) {
    for (const [id, on] of Object.entries(m.mapLights)) world.setRoomLight(id, !!on);
  }
  if (world && m.mapDoors) {
    for (const [id, open] of Object.entries(m.mapDoors)) world.setDoorOpen(id, !!open);
  }
  if (world && m.mapBrokenDoors) {
    for (const [id, broken] of Object.entries(m.mapBrokenDoors)) if (broken) world.breakMapDoor(id);
  }
  if (world && m.mapDoorHealth) {
    for (const [id, hp] of Object.entries(m.mapDoorHealth)) {
      const cfg = world.mapData && (world.mapData.doors || []).find((d) => d.id === id);
      if (cfg) world.setDoorDamage(id, hp, cfg.hp || 150);
    }
  }
  const roster = new Map();
  for (const p of m.players) roster.set(p.id, p);
  S.roster = roster;
  world.setRoster(roster);
  replayRec.noteRoster(roster);
  const prevTeam = S.me.team;
  const me = roster.get(S.me.id);
  if (me) S.me.team = me.team;
  if (me && me.team && me.team !== prevTeam) vm.setTeamSkin(getTeamSkin(me.team));
  S.me.host = m.host === S.me.id;

  const isOffline = !!(m.offline || m.pin === 'SOLO');
  const voteBtn = document.getElementById('btnVoteMap');
  if (voteBtn) voteBtn.classList.toggle('hidden', isOffline);

  if (m.phase === 'lobby') {
    if (S.screen === 'game') leaveGame();
    if (S.screen === 'lobby') {
      ui.renderLobby(m, S.me.id, net.rtt, net.jitter);
      if (m.settings) renderLobbyBlueprint(m.settings.map);
    }
    return;
  }
  if (S.screen === 'lobby') enterGame();
  if (world && m.mapDoors) for (const [id, open] of Object.entries(m.mapDoors)) world.setDoorOpen(id, !!open);
  if (world && m.mapBrokenDoors) for (const [id, broken] of Object.entries(m.mapBrokenDoors)) if (broken) world.breakMapDoor(id);
  if (world && m.mapDoorHealth) for (const [id, hp] of Object.entries(m.mapDoorHealth)) {
    const cfg = world.mapData && (world.mapData.doors || []).find((d) => d.id === id);
    if (cfg) world.setDoorDamage(id, hp, cfg.hp || 150);
  }
  let a = 0;
  let b = 0;
  for (const p of m.players) if (p.alive) (p.team === 'A' ? a++ : b++);
  ui.setAlive(a, b);
  renderTopKillers(m.players, S.me.id);
  ui.setScore(m.scoreA, m.scoreB);
  if (!ui.el.scoreboard.classList.contains('hidden')) ui.renderScoreboard(m, S.me.id);
});

net.on('spawn', (m) => {
  enterGame();
  controller.setPosition(m.x, m.y, m.z, m.yaw);
  controller.pitch = 0;
  punch.reset();
  S.spray = 0;
  stepper.reset();
  S.camSet = true;
  S.specIdx = 0;
});

net.on('self', (m) => {
  const prev = S.self;
  S.self = {
    hp: m.hp, alive: !!m.alive, weapon: m.weapon, reloading: !!m.reloading, ammo: m.ammo,
    money: m.money || 0, armor: m.armor || 0, owned: m.owned || ['pistol'], nades: m.nades || [0, 0],
    hasBomb: !!m.hasBomb, hasKit: !!m.hasKit, bombAction: m.bombAction || '', bombProgress: m.bombProgress || 0,
  };
  shop.update(S.self, economyOn());
  if (!S.self.alive) shop.setOpen(false);
  // Ra khỏi ống ngắm khi chết, thay đạn hoặc đổi sang súng không có ống ngắm; huỷ canh ném khi chết
  if (S.scoped && (!S.self.alive || S.self.reloading || !(WEAPONS[S.self.weapon].scope || WEAPONS[S.self.weapon].ads))) setScoped(false);
  if ((S.nadeAim || nadeCtrl.isActive()) && !S.self.alive) cancelNadeAim();
  if (S.self.weapon !== vm.current) vm.setWeapon(S.self.weapon);
  if (S.self.reloading && !prev.reloading && WEAPONS[m.weapon]) audio.reload(WEAPONS[m.weapon].reloadMs, m.weapon);
  vm.setReloading(S.self.reloading);
  ui.setHp(S.self.hp);
  ui.setAmmo(S.self);
  if (prev.alive && !S.self.alive) {
    S.mouseDown = false;
    S.bombHolding = false;
    controller.detachLadder();
    punch.reset();
    if (world) world.setFlashlight(false);
    ui.setFlashlight(false, keybinds.label('flashlight'));
    ui.setInteractHint('');
    ui.setFloor('');
    ui.banner('BẠN ĐÃ BỊ HẠ', '', '', 1800);
  }
});

net.on('round', (m) => {
  const bombPlanted = !!(m.bombPlanted || (m.bomb && m.bomb.planted));
  const bombSite = m.bombSite || (m.bomb && m.bomb.site) || '';
  S.round = {
    phase: m.phase, round: m.round, scoreA: m.scoreA, scoreB: m.scoreB,
    endAt: performance.now() + m.msLeft, winner: m.winner, matchWinner: m.matchWinner, toWin: m.toWin,
    bombPlanted, bombSite,
  };
  if (m.phase === 'lobby') return;
  enterGame();
  syncWeather(m.round);
  ui.setScore(m.scoreA, m.scoreB);
  ui.setRoundLabel(`VÒNG ${m.round} · THẮNG ${m.toWin}`);
  const cls = (t) => (t === 'A' ? 'red' : t === 'B' ? 'blue' : '');
  switch (m.phase) {
    case 'freeze':
      radar.clearRoundState();
      ui.clearRoundEffects();
      world.gren.clear();
      world.resetAmbientLife();
      lastAmbientResetRound = m.round;
      S.bombState = null;
      ui.banner(`VÒNG ${m.round}`, 'Chuẩn bị...', '', Math.max(1500, m.msLeft));
      audio.beep(660, 0.1);
      break;
    case 'live':
      if (lastAmbientResetRound !== m.round) {
        radar.clearRoundState();
        ui.clearRoundEffects();
        world.gren.clear();
        world.resetAmbientLife();
        lastAmbientResetRound = m.round;
      }
      ui.banner('BẮT ĐẦU!', '', '', 1200);
      audio.beep(990, 0.18);
      if (bombPlanted) {
        ui.setBombState(true, bombSite);
        radar.setBombState({ planted: true, site: bombSite, explodeAt: S.round.endAt });
      } else {
        ui.setBombState(false);
        radar.setBombState(null);
      }
      break;
    case 'roundEnd': {
      const winKind = m.winner === 'A' ? 'win-a' : m.winner === 'B' ? 'win-b' : 'draw';
      const winMsg = m.winner ? `${TEAM_NAMES[m.winner]} THẮNG VÒNG` : 'HOÀ VÒNG';
      ui.setBombState(false);
      radar.setBombState(null);
      S.bombState = null;
      ui.flashRoundBox(winKind, winMsg, Math.max(2200, m.msLeft || 2600));
      ui.banner(m.winner ? `${TEAM_NAMES[m.winner]} THẮNG VÒNG` : 'HOÀ VÒNG NÀY', '', cls(m.winner), Math.max(2000, m.msLeft));
      if (m.winner) audio.roundCue(m.winner === S.me.team);
      replayRec.noteEvent('round', winMsg);
      break;
    }
    case 'matchEnd': {
      const winKind = m.matchWinner === 'A' ? 'win-a' : m.matchWinner === 'B' ? 'win-b' : 'draw';
      const winMsg = `${TEAM_NAMES[m.matchWinner] || 'KẾT THÚC'} THẮNG TRẬN`;
      ui.setBombState(false);
      radar.setBombState(null);
      S.bombState = null;
      ui.flashRoundBox(winKind, winMsg, 0);
      ui.banner(`${TEAM_NAMES[m.matchWinner] || ''} THẮNG TRẬN`, 'Quay về phòng chờ sau giây lát...', cls(m.matchWinner), 0);
      if (m.matchWinner) audio.roundCue(m.matchWinner === S.me.team);
      replayRec.finish({ scoreA: m.scoreA, scoreB: m.scoreB, winner: m.matchWinner || '' });
      if (!matchStats.recorded) {
        matchStats.recorded = true;
        profileSvc.recordMatch({
          name: ui.el.nick.value.trim() || 'Đặc nhiệm',
          map: S.mapId || DEFAULT_MAP_ID,
          mode: (S.settings && S.settings.mode) || 'competitive',
          won: m.matchWinner === S.me.team,
          kills: matchStats.kills,
          deaths: matchStats.deaths,
          assists: matchStats.assists,
          headshots: matchStats.headshots,
          shots: matchStats.shots,
          hits: matchStats.hits,
        }).then((res) => {
          renderMenuProfile();
          if (res && res.newlyUnlocked && res.newlyUnlocked.length) {
            shop.toast('Mở khoá thành tích: ' + res.newlyUnlocked.map((a) => a.name).join(', '), 'win');
          }
        }).catch(() => {});
      }
      break;
    }
    default:
      break;
  }
  events.emit('round:changed', S.round);
});

function handleBombNotify({ planted, site, state, msLeft, x, y, z }) {
  const cleanSite = String(site || '').toUpperCase();
  if (planted) {
    if (typeof msLeft === 'number' && msLeft > 0) S.round.endAt = performance.now() + msLeft;
    S.round.bombPlanted = true;
    S.round.bombSite = cleanSite;
    if (typeof x === 'number' && typeof z === 'number') {
      S.bombState = { ...(S.bombState || {}), st: 'planted', site: cleanSite, x, y: y || 0, z };
    }
    ui.setBombState(true, cleanSite);
    radar.setBombState({ planted: true, site: cleanSite, explodeAt: S.round.endAt });
    ui.banner(cleanSite ? `BOM ĐÃ ĐẶT TẠI SITE ${cleanSite}` : 'BOM ĐÃ ĐẶT!', '', 'red', 1800);
    audio.beep(1180, 0.16);
    replayRec.noteEvent('bomb', cleanSite ? `Đặt bom tại Site ${cleanSite}` : 'Đặt bom');
  } else {
    S.round.bombPlanted = false;
    S.round.bombSite = '';
    S.bombState = null;
    ui.setBombState(false);
    radar.setBombState(null);
    if (state === 'defused') {
      ui.flashRoundBox('win-b', 'ĐÃ GỠ BOM', 2400);
      replayRec.noteEvent('bomb', 'Đã gỡ bom');
    } else if (state === 'exploded') {
      ui.flashRoundBox('win-a', 'BOM ĐÃ NỔ', 2400);
      replayRec.noteEvent('bomb', 'Bom phát nổ');
    }
  }
  events.emit('bomb:changed', { planted: S.round.bombPlanted, site: S.round.bombSite, state: state || '' });
}

net.on('bomb', (m) => {
  if (S.screen !== 'game') return;
  const planted = m.planted !== undefined ? !!m.planted : m.state === 'planted';
  handleBombNotify({ planted, site: m.site, state: m.state, msLeft: m.msLeft, x: m.x, y: m.y, z: m.z });
});

net.on('bomb_event', (m) => {
  if (S.screen !== 'game') return;
  if (m.kind === 'planted') {
    handleBombNotify({ planted: true, site: m.site, state: 'planted', msLeft: m.explodeMs, x: m.x, y: m.y, z: m.z });
  } else if (m.kind === 'defused' || m.kind === 'exploded') {
    handleBombNotify({ planted: false, site: m.site, state: m.kind });
  }
});

net.on('snap', (m) => {
  if (S.screen === 'game') {
    world.applySnapshot(m.p, m.ts, performance.now(), S.me.id, S.me.team);
    world.gren.setNades(m.g);
    replayRec.captureSnapshot(m.p, performance.now());
    if (m.bomb) {
      S.bombState = m.bomb;
      const isPlanted = !!(m.bomb.planted || m.bomb.st === 'planted');
      const site = m.bomb.site || '';
      const explodeAt = isPlanted && m.bomb.rem ? performance.now() + m.bomb.rem : S.round.endAt;
      if (isPlanted && m.bomb.rem) S.round.endAt = explodeAt;
      S.round.bombPlanted = isPlanted;
      if (site) S.round.bombSite = site;
      ui.setBombState(isPlanted, site);
      radar.setBombState({ planted: isPlanted, site, explodeAt });
    }
  }
});

net.on('shot', (m) => {
  if (S.screen !== 'game') return;
  const now = performance.now();
  if (m.wb && m.id) lastWallbangByShooter.set(m.id, now);
  if (m.id && m.id !== S.me.id) radar.noteShot(m.id, now);
  world.handleShotFx(m.from, m.to, m.w, audio);
  const cam = world.camera;
  if (m.w === 'knife') { // chém dao: hoạt ảnh vung chém góc nhìn thứ 3, vệt chém 3D, tia lửa/máu, vết chém trên bề mặt & âm thanh va chạm
    const isOwn = m.id === S.me.id;
    const shooter = isOwn ? null : world.remotes.get(m.id);
    if (shooter) shooter.ch.kick(1, true);
    const combo = isOwn ? (S.lastSlashCombo || 0) : (shooter ? shooter.ch.slashCombo : 0);
    const res = world.knifeSlash(m.from, m.to, m.h, isOwn, combo);
    if (!isOwn) audio.shotAt(m.w, m.from[0] - cam.position.x, m.from[2] - cam.position.z, cam.rotation.y);
    if (res.hitPlayer || res.hitWall) {
      const imp = m.to || m.from;
      audio.knifeImpact(res.hitPlayer, res.matType, imp[0] - cam.position.x, imp[2] - cam.position.z, cam.rotation.y);
    }
    return;
  }
  if (m.id === S.me.id) {
    // Vệt đạn của mình: bắt đầu từ nòng súng cầm trên tay.
    const y = controller.yaw;
    const p = controller.pitch;
    const cp = Math.cos(p);
    const fx = -Math.sin(y) * cp;
    const fy = Math.sin(p);
    const fz = -Math.cos(y) * cp;
    const rx = Math.cos(y);
    const rz = -Math.sin(y);
    const from = [
      controller.x + fx * 0.7 + rx * 0.16,
      controller.y + controller.eye + fy * 0.7 - 0.14,
      controller.z + fz * 0.7 + rz * 0.16,
    ];
    world.addTracer(from, m.to, 0xffd98a, m.h);
  } else {
    world.addTracer([m.from[0], m.from[1] - 0.25, m.from[2]], m.to, 0xffd98a, m.h);
    world.muzzleFlash([m.from[0], m.from[1] - 0.2, m.from[2]], 0.5);
    const shooter = world.remotes.get(m.id);
    if (shooter) shooter.ch.kick();
    audio.shotAt(m.w, m.from[0] - cam.position.x, m.from[2] - cam.position.z, cam.rotation.y);
    // Âm thanh đạn sượt gần đầu khi đường đạn đi ngang sát camera
    if (m.from && m.to) {
      const vx = m.to[0] - m.from[0];
      const vy = m.to[1] - m.from[1];
      const vz = m.to[2] - m.from[2];
      const lenSq = vx * vx + vy * vy + vz * vz;
      if (lenSq > 1) {
        const t = clamp(((cam.position.x - m.from[0]) * vx + (cam.position.y - m.from[1]) * vy + (cam.position.z - m.from[2]) * vz) / lenSq, 0, 1);
        const cx = m.from[0] + vx * t;
        const cy = m.from[1] + vy * t;
        const cz = m.from[2] + vz * t;
        if (Math.hypot(cx - cam.position.x, cy - cam.position.y, cz - cam.position.z) < 4.5) {
          audio.bulletWhiz(cx - cam.position.x, cz - cam.position.z, cam.rotation.y);
        }
      }
    }
  }
});

net.on('hit', (m) => {
  matchStats.hits++;
  ui.hitmarker(m.kill, m.head);
  ui.damagePop(m.dmg, m.head);
  audio.hit(m.kill, m.head);
});

net.on('hurt', (m) => {
  S.self.hp = m.hp;
  ui.setHp(m.hp);
  ui.vignette();
  audio.hurt();
  // Chỉ hướng kẻ bắn: góc của kẻ bắn so với hướng đang nhìn (forward ở yaw=0 là -Z).
  if (typeof m.fx === 'number' && typeof m.fz === 'number') {
    const bearing = Math.atan2(-(m.fx - controller.x), -(m.fz - controller.z));
    ui.damageIndicator(bearing - controller.yaw);
  }
});

net.on('flinch', (m) => {
  if (S.screen === 'game') world.noteHit(m.v, m.k, !!m.head, S.me.id, controller);
});

net.on('kill', (m) => {
  if (S.screen === 'game') world.noteKill(m.v, m.k, !!m.head, S.me.id, controller);
  const k = S.roster.get(m.k);
  const v = S.roster.get(m.v);
  const wbAt = lastWallbangByShooter.get(m.k) || 0;
  const isWb = !!(m.wb || (wbAt && performance.now() - wbAt < 250));
  if (k && v) {
    ui.killfeed(k, v, m.w || (WEAPONS[m.w] ? WEAPONS[m.w].name : ''), m.head, S.me.id, isWb);
    replayRec.noteEvent('kill', `${k.name} hạ ${v.name}${m.head ? ' (HS)' : ''}`);
  }
  if (m.k === S.me.id) {
    matchStats.kills++;
    if (m.head) matchStats.headshots++;
    onboarding.mark('kill');
  }
  if (m.a === S.me.id) matchStats.assists++;
  if (m.v === S.me.id) matchStats.deaths++;
});

net.on('training_stat', (m) => {
  if (!trainingHudEl || S.screen !== 'game') return;
  const shots = m.shots || 0;
  const hits = m.hits || 0;
  const acc = shots ? Math.round((hits / shots) * 100) : 0;
  trainingHudEl.classList.remove('hidden');
  trainingHudEl.textContent = '';
  const summary = document.createElement('span');
  summary.className = 'num';
  summary.textContent = `TẬP BẮN · Trúng ${hits}/${shots} (${acc}%) · HS ${m.headshots || 0} · Hạ ${m.kills || 0}`;
  const btnStrafe = document.createElement('button');
  btnStrafe.type = 'button';
  btnStrafe.className = 'mini';
  btnStrafe.textContent = m.strafe ? 'Di chuyển mục tiêu: Bật' : 'Di chuyển mục tiêu: Tắt';
  btnStrafe.onclick = () => net.send({ t: 'training_cfg', strafe: !m.strafe });
  const btnReset = document.createElement('button');
  btnReset.type = 'button';
  btnReset.className = 'mini';
  btnReset.textContent = 'Đặt lại';
  btnReset.onclick = () => net.send({ t: 'training_cfg', reset: true });
  trainingHudEl.append(summary, btnStrafe, btnReset);
});

net.on('correct', (m) => {
  controller.correct(m.x, m.y, m.z); // làm mượt thay vì giật camera về chỗ cũ
});

net.on('rtt', (rtt) => {
  if (S.screen === 'game') ui.setPing(rtt, net.jitter);
  else if (S.screen === 'lobby') ui.renderLobby(S.room, S.me.id, rtt, net.jitter);
});

net.on('err', (m) => {
  if (m.code === 'norejoin') {
    backToMenu(m.msg, 'err');
    return;
  }
  if (S.screen === 'menu') {
    ui.setBusy(false);
    ui.setMenuStatus(m.msg, 'err');
  } else if (S.screen === 'lobby') {
    ui.setLobbyMsg(m.msg, 'err');
  } else {
    ui.banner(m.msg, '', '', 2000);
  }
});

// Mất kết nối: tự kết nối lại và vào lại phòng bằng token (server giữ chỗ 30 giây).
async function reconnect() {
  if (S.reconnecting) return;
  S.reconnecting = true;
  ui.banner('MẤT KẾT NỐI', 'Đang kết nối lại...', '', 0);
  ui.setLobbyMsg('Mất kết nối — đang kết nối lại...', 'err');
  try {
    await net.connect(S.serverUrl, { totalMs: 30000 });
    net.send({ t: 'rejoin', pin: S.me.pin, token: S.me.token });
  } catch {
    backToMenu('Mất kết nối với server, không thể vào lại phòng.', 'err');
  }
}

net.on('disconnect', () => {
  if (S.me.token) {
    reconnect();
  } else {
    ui.setBusy(false);
    ui.setMenuStatus('Mất kết nối với server.', 'err');
  }
});

// ---------------------------------------------------------------
// Điều khiển: bàn phím, chuột
// ---------------------------------------------------------------
// Phím di chuyển/hành động lấy từ `keybinds` (ui/keybinds.js), người chơi đổi được trong Cài đặt → Phím điều khiển.

function lockPointer() {
  audio.init();
  try {
    const p = world.canvas.requestPointerLock();
    if (p && p.catch) p.catch(() => {});
  } catch { /* bỏ qua */ }
}

ui.el.clickplay.addEventListener('click', lockPointer);

document.addEventListener('pointerlockchange', () => {
  S.locked = document.pointerLockElement === world.canvas;
  if (S.screen === 'game') ui.showClickPlay(!S.locked);
  if (!S.locked) {
    S.mouseDown = false;
    controller.clearKeys();
    cancelNadeAim();
  }
});

document.addEventListener('mousemove', (e) => {
  if (S.locked && S.screen === 'game' && S.self.alive) {
    const inv = hudCfg.invertY ? -1 : 1;
    const adsScale = S.scoped ? hudCfg.adsMul : 1;
    controller.look(e.movementX, e.movementY * inv, 0.0022 * S.sens * zoomScale() * adsScale);
    vm.look(e.movementX, e.movementY * inv);
    onboarding.mark('look');
  }
});

window.addEventListener('mousedown', (e) => {
  if (e.button !== 0 || S.screen !== 'game' || !S.locked) return;
  if (!S.self.alive) {
    S.specIdx++;
    return;
  }
  S.mouseDown = true;
});

// Chuột phải: vào/ra ống ngắm (súng bắn tỉa) hoặc huỷ canh ném lựu đạn
window.addEventListener('mousedown', (e) => {
  if (e.button !== 2 || S.screen !== 'game' || !S.locked || !S.self.alive) return;
  if (S.nadeAim || nadeCtrl.isActive()) { cancelNadeAim(); return; }
  setScoped(!S.scoped);
});

window.addEventListener('mouseup', (e) => {
  if (e.button !== 0) return;
  S.mouseDown = false;
  S.fireLatched = false;
  S.emptyClicked = false;
});

window.addEventListener('wheel', (e) => {
  if (!S.locked || S.screen !== 'game' || !S.self.alive) return;
  const list = WEAPON_ORDER.filter((id) => (S.self.owned || []).includes(id));
  if (list.length < 2) return;
  const i = list.indexOf(S.self.weapon);
  const n = (i + (e.deltaY > 0 ? 1 : -1) + list.length) % list.length;
  selectWeapon(list[n]);
});

function nearbyBombPrompt() {
  if (!S.self.alive || S.round.phase !== 'live' || !world || !world.mapData) return null;
  const k = keybinds.label('interact');
  if (S.me.team === 'A' && S.self.hasBomb && !S.round.bombPlanted) {
    const sites = deriveBombSites(world.mapData);
    for (const s of sites) {
      if (Math.hypot(controller.x - s.x, controller.z - s.z) <= 4.2) {
        return { action: 'plant', label: `Giữ [${k}] để đặt bom C4 tại Site ${s.id}` };
      }
    }
  }
  if (S.me.team === 'B' && S.round.bombPlanted && S.bombState) {
    if (Math.hypot(controller.x - (S.bombState.x || 0), controller.z - (S.bombState.z || 0)) <= 3.0) {
      return { action: 'defuse', label: `Giữ [${k}] để gỡ bom C4` };
    }
  }
  return null;
}

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape') {
    if (settingsPanel.isOpen) return; // ESC đóng bảng cài đặt theo hành vi riêng
    if (S.screen !== 'game' && S.screen !== 'lobby') return;
    e.preventDefault();
    e.stopPropagation();
    askLeaveRoom();
    return;
  }
  if (S.screen !== 'game') return;
  if (settingsPanel.isOpen) return; // đang mở Cài đặt/Phím điều khiển: không điều khiển nhân vật
  const act = keybinds.actionFor(e.code);
  const flag = act && MOVE_FLAGS[act];
  if (flag) {
    controller.keys[flag] = true;
    onboarding.mark('move');
    e.preventDefault();
    return;
  }
  if (act === 'scoreboard') {
    e.preventDefault();
    ui.showScoreboard(true, S.room, S.me.id);
    return;
  }
  if (e.repeat) return;
  if (e.code === 'KeyV' && !S.self.alive) {
    e.preventDefault();
    S.specThird = !S.specThird;
    return;
  }
  if (e.code === 'KeyT' && world && S.self && S.self.alive) {
    const id = world.nearbyRoomLightId(controller.x, controller.z, controller.y);
    if (id) { e.preventDefault(); net.send({ t: 'maplight', id }); }
    return;
  }
  if (act === 'interact' && world && S.self && S.self.alive) {
    if (controller.ladder) {
      e.preventDefault();
      const l = controller.ladder;
      if (controller.y <= (l.minY || 0) + 0.55) {
        requestLadderGroundExit();
      } else {
        const stop = findStepOutStop(l, controller.y);
        if (stop) {
          requestLadderExitStop(stop);
        } else if (l.allowDrop && controller.y > (l.minY || 0) + 1.0) {
          const dropStop = findDropStopBelow(l, controller.y);
          if (dropStop) requestLadderExitStop(dropStop, { drop: true });
          else shop.toast('Hãy leo tới ngang ban công hoặc sân thượng để bước ra.', 'err');
        } else {
          shop.toast('Hãy leo tới ngang ban công, cửa sổ hoặc sân thượng để bước ra.', 'err');
        }
      }
      return;
    }
    const ladderCand = findAttachCandidate(world.mapData, controller.x, controller.y, controller.z);
    if (ladderCand && S.round.phase !== 'freeze') {
      e.preventDefault();
      requestLadderAttach(ladderCand.ladder.id);
      return;
    }
    const id = world.nearbyDoorId(controller.x, controller.z);
    if (id) { e.preventDefault(); net.send({ t: 'mapdoor', id }); return; }
    const bAct = nearbyBombPrompt();
    if (bAct) {
      e.preventDefault();
      S.bombHolding = true;
      net.send({ t: 'bomb_action', action: bAct.action });
    }
    return;
  }
  if (e.code === 'F3') {
    e.preventDefault();
    ui.toggleStats();
    return;
  }
  if (e.code === 'F4') {
    e.preventDefault();
    perf.toggleBench(performance.now(), ui, S, 20000);
    return;
  }
  if (e.code === 'F2') {
    e.preventDefault();
    if (!economyOn()) shop.toast('Phòng này đang tắt chế độ tiền.', 'err');
    else if (!S.self.alive) shop.toast('Bạn đã chết, chưa mua lại được.', 'err');
    else shop.handleKey('F2');
    return;
  }
  if (shop.handleKey(e.code)) {
    e.preventDefault();
    return;
  }
  if (act === 'reload') {
    doReload();
  } else if (act === 'inspect') {
    if (S.self.alive && vm.inspect()) {
      audio.equip(S.self.weapon);
      onboarding.mark('inspect');
    }
  } else if (act === 'flashlight') {
    if (S.self.alive && world) {
      e.preventDefault();
      const on = world.toggleFlashlight();
      audio.flashlight(on);
      ui.setFlashlight(on, keybinds.label('flashlight'));
    }
  } else if (act === 'shop') {
    e.preventDefault();
    // Luôn có phản hồi: mở menu, hoặc báo lý do không mở được (trước đây im lặng nên tưởng phím hỏng).
    if (!economyOn()) {
      shop.setOpen(false);
      shop.toast('Phòng này đang tắt chế độ tiền nên không có menu mua đồ.', 'err');
    } else if (!S.self.alive) {
      shop.setOpen(false);
      shop.toast('Bạn đã chết, chưa mua đồ được.', 'err');
    } else {
      shop.toggle();
    }
  } else if (act === 'frag' || act === 'smoke') {
    // Nhấn 1 cái là ném ngay; giữ phím thì chưa ném vội (canh quỹ đạo), thả phím ra mới ném
    startNadeAim(act);
  } else if (act === 'weapon1' || act === 'weapon2' || act === 'weapon3') {
    const id = weaponForKey(S.self.owned, act === 'weapon1' ? '1' : act === 'weapon2' ? '2' : '3');
    if (id) selectWeapon(id);
  }
});

window.addEventListener('keyup', (e) => {
  const act = keybinds.actionFor(e.code);
  const flag = act && MOVE_FLAGS[act];
  if (flag) controller.keys[flag] = false;
  if (act === 'scoreboard') {
    e.preventDefault();
    ui.showScoreboard(false);
  }
  if (act === 'interact' && S.bombHolding) {
    S.bombHolding = false;
    net.send({ t: 'bomb_action', action: 'stop' });
  }
  if (act === 'frag' || act === 'smoke') releaseNade(act);
});
window.addEventListener('blur', () => cancelNadeAim());

window.addEventListener('blur', () => {
  controller.clearKeys();
  S.mouseDown = false;
  if (S.bombHolding) {
    S.bombHolding = false;
    net.send({ t: 'bomb_action', action: 'stop' });
  }
  ui.showScoreboard(false);
});

document.addEventListener('contextmenu', (e) => e.preventDefault());

function selectWeapon(id) {
  if (!S.self.alive || id === S.self.weapon || !(S.self.owned || []).includes(id)) return;
  setScoped(false);
  cancelNadeAim();
  S.self.weapon = id;
  S.self.reloading = false;
  vm.setWeapon(id);
  vm.setReloading(false);
  S.nextFireAt = performance.now() + 250;
  net.send({ t: 'weapon', w: id });
  audio.equip(id);
  ui.setAmmo(S.self);
}

// ---- ống ngắm và canh ném ----
const zoomScale = () => Math.tan(((BASE_FOV + (S.zoomFov - BASE_FOV) * S.zoomT) * Math.PI) / 360) / Math.tan((BASE_FOV * Math.PI) / 360);

function setScoped(on) {
  const def = WEAPONS[S.self.weapon];
  if (on && !(def && (def.scope || def.ads))) return;
  if (S.scoped === on) return;
  if (on) { // nhớ loại nhắm và góc nhìn đích để chuyển mượt cả lúc thoát
    S.zoomScope = !!def.scope;
    S.zoomFov = def.scope ? SCOPE_FOV : def.ads;
  }
  S.scoped = on;
  net.send({ t: 'scope', on });
  audio.scope(on);
}

const nadeIdx = (k) => (k === 'frag' ? 0 : 1);
const nadeCtrl = new NadeThrowController();
function canUseNade(kind) {
  return S.screen === 'game'
    && S.locked
    && S.self.alive
    && S.round.phase === 'live'
    && ((S.self.nades || [])[nadeIdx(kind)] > 0);
}
function startNadeAim(kind) {
  if (S.screen !== 'game' || !S.locked || !S.self.alive || S.round.phase !== 'live' || nadeCtrl.isActive()) return;
  if (!((S.self.nades || [])[nadeIdx(kind)] > 0)) {
    shop.toast(kind === 'frag' ? 'Bạn không có lựu đạn.' : 'Bạn không có bom khói.', 'err');
    return;
  }
  nadeCtrl.press(kind, performance.now(), true);
}
function cancelNadeAim() {
  const res = nadeCtrl.cancel();
  if (!S.nadeAim && !res.cancelled) return;
  S.nadeAim = null;
  world.gren.hidePath();
  scopeUi.setNadeHint('');
}
function releaseNade(kind) {
  const target = kind || nadeCtrl.activeKind() || S.nadeAim;
  if (!target) return;
  const res = nadeCtrl.release(target, performance.now(), canUseNade(target));
  S.nadeAim = null;
  world.gren.hidePath();
  scopeUi.setNadeHint('');
  if (res.thrown) {
    setScoped(false);
    net.send({ t: 'throw', kind: res.kind, ...pose() });
  }
}
// Mỗi khung hình: nếu giữ phím quá ngưỡng thì chuyển sang chế độ canh quỹ đạo (chưa ném); thả phím mới ném.
function updateNadeAim() {
  const activeKind = nadeCtrl.activeKind();
  if (!activeKind) {
    if (S.nadeAim) cancelNadeAim();
    return;
  }
  const st = nadeCtrl.update(performance.now(), canUseNade(activeKind));
  if (st.event === 'cancelled') {
    S.nadeAim = null;
    world.gren.hidePath();
    scopeUi.setNadeHint('');
    return;
  }
  if (st.event === 'hold_start') {
    setScoped(false);
    S.nadeAim = st.kind;
    audio.pinPull();
  }
  if (!nadeCtrl.isAiming()) return;
  const kind = st.kind;
  const p = pose();
  const cp = Math.cos(p.pitch);
  const dir = [-Math.sin(p.yaw) * cp, Math.sin(p.pitch), -Math.cos(p.yaw) * cp];
  const tp = throwParams({ x: p.x, y: p.y, z: p.z }, controller.eye, dir, { vx: controller.vx, vy: controller.vy, vz: controller.vz });
  const sim = simulateNade(tp.origin, tp.vel, world.boxes, 200, kind === 'smoke' ? 1.4 : NADE.fuseMs / 1000);
  world.gren.showPath(sim.pts, kind);
  const keyName = keybinds.label(kind);
  scopeUi.setNadeHint(kind === 'frag'
    ? `LỰU ĐẠN (ĐANG GIỮ ${keyName}): thả phím ${keyName} để ném · chạy/nhảy để ném xa · chuột phải: huỷ`
    : `BOM KHÓI (ĐANG GIỮ ${keyName}): thả phím ${keyName} để ném · chạy/nhảy để ném xa · chuột phải: huỷ`);
}

function doReload() {
  if (!S.self.alive || S.self.reloading) return;
  const def = WEAPONS[S.self.weapon];
  if (!def || def.cat === 'melee') return;
  const a = S.self.ammo[S.self.weapon];
  if (a[0] >= def.mag || a[1] <= 0) return;
  onboarding.mark('reload');
  net.send({ t: 'reload' });
}

function tryFire(now) {
  if (S.nadeAim || nadeCtrl.isActive()) return; // đang ném/canh lựu đạn: không bắn
  if (!S.mouseDown || !S.locked || !S.self.alive || S.round.phase !== 'live') return;
  if (S.self.reloading || now < S.nextFireAt) return;
  const def = WEAPONS[S.self.weapon];
  if (!def.auto && S.fireLatched) return;
  const a = S.self.ammo[S.self.weapon] || [0, 0];
  const isMelee = def.cat === 'melee';
  S.fireLatched = true;
  if (!isMelee) {
    if (a[0] <= 0) {
      if (a[1] > 0) {
        if (!S.emptyClicked) {
          S.emptyClicked = true;
          audio.empty();
          net.send({ t: 'reload' });
        }
      } else if (S.self.weapon !== 'knife' && (S.self.owned || []).includes('knife')) {
        selectWeapon('knife');
      }
      return;
    }
    // Phản hồi tức thì ở client (đạn, âm thanh, giật); server vẫn là bên quyết định trúng/trượt.
    a[0]--;
  }
  S.nextFireAt = now + def.interval;
  matchStats.shots++;
  onboarding.mark('shoot');
  net.send({ t: 'shoot', ...pose() }); // gửi TRƯỚC khi áp giật của chính phát này (giật ảnh hưởng phát sau)
  const rc = isMelee ? { gunKick: 2.2 } : punch.kick(def.id, now / 1000); // dao: không giật camera như súng, chỉ vung tay
  const slashCombo = vm.kick(rc.gunKick);
  if (isMelee && typeof slashCombo === 'number') S.lastSlashCombo = slashCombo;
  if (!isMelee) {
    world.camera.updateMatrixWorld(true);
    vm.update(0, controller.speed, controller.grounded);
    vm.muzzleWorld(world.camera, _mz);
    world.muzzleFlash([_mz.x, _mz.y, _mz.z], def.id === 'shotgun' ? 1.3 : 1);
    vm.ejectWorld(world.camera, _ej);
    const yw = controller.yaw;
    world.fx.casing([_ej.x, _ej.y, _ej.z], [Math.cos(yw), 0, -Math.sin(yw)], [0, 1, 0]);
  }
  audio.shot(def.id, 0.9, 0);
  ui.setAmmo(S.self);
  if (!isMelee && a[0] <= 0 && a[1] <= 0 && S.self.weapon !== 'knife' && (S.self.owned || []).includes('knife')) {
    selectWeapon('knife');
  }

  // Ước lượng tản đạn để tâm ngắm nở ra giống server: giảm dần khi nghỉ, tăng mỗi phát.
  const idle = S.lastShotMs ? now - S.lastShotMs : 1e9;
  S.spray = Math.max(0, S.spray - idle / (def.interval * 3));
  S.spray = Math.min(S.spray + 1, def.sprayMax);
  S.lastShotMs = now;
}

// ---------------------------------------------------------------
// Tâm ngắm nở ra theo tốc độ, nhảy và xả đạn (tôn trọng cấu hình Crosshair)
// ---------------------------------------------------------------
function updateCrosshair(now) {
  const baseGap = hudCfg.crosshairGap;
  if (!hudCfg.crosshairDynamic) {
    ui.setCrosshair(baseGap);
    return;
  }
  const def = WEAPONS[S.self.weapon];
  const idle = S.lastShotMs ? now - S.lastShotMs : 1e9;
  const spray = Math.min(Math.max(0, S.spray - idle / (def.interval * 3)), def.sprayMax);
  const move = Math.min(controller.speed / 5.6, 1.2);
  const spread = spreadOf(def.id, move, !controller.grounded, spray);
  const pxPerRad = window.innerHeight * 0.651; // với FOV dọc 75°
  ui.setCrosshair(baseGap + spread * pxPerRad * 0.9);
}

// ---------------------------------------------------------------
// Thống kê FPS/ping (F3) và benchmark 20s (F4)
// ---------------------------------------------------------------
function updateStats(now) {
  perf.updateStats(now, { ui, world, auto, net, gset, S, envSet, envq });
}

async function finishBench() {
  await perf.finishBench({ world, gset, S, host, mapId: S.mapId });
}

// ---------------------------------------------------------------
// Vòng lặp game & Spectator 1st/3rd-person orbit chống xuyên tường
// ---------------------------------------------------------------
function raycastBoxDistance(ox, oy, oz, dx, dy, dz, maxDist, boxes) {
  let hitDist = maxDist;
  for (const b of boxes || []) {
    let tmin = 0;
    let tmax = hitDist;
    const mins = [b.minX, b.minY, b.minZ];
    const maxs = [b.maxX, b.maxY, b.maxZ];
    const o = [ox, oy, oz];
    const d = [dx, dy, dz];
    let hit = true;
    for (let i = 0; i < 3; i++) {
      if (Math.abs(d[i]) < 1e-6) {
        if (o[i] < mins[i] || o[i] > maxs[i]) { hit = false; break; }
      } else {
        let t1 = (mins[i] - o[i]) / d[i];
        let t2 = (maxs[i] - o[i]) / d[i];
        if (t1 > t2) { const tmp = t1; t1 = t2; t2 = tmp; }
        if (t1 > tmin) tmin = t1;
        if (t2 < tmax) tmax = t2;
        if (tmin > tmax) { hit = false; break; }
      }
    }
    if (hit && tmin >= 0 && tmin < hitDist) hitDist = tmin;
  }
  return hitDist;
}

function spectate() {
  const list = world.aliveRemotes();
  const mine = list.filter((r) => r.team === S.me.team);
  const pool = mine.length ? mine : list;
  if (pool.length) {
    const rp = pool[S.specIdx % pool.length];
    const yaw = rp.group.rotation.y;
    const pitch = rp.pitch;
    const eyeY = rp.group.position.y + (rp.eyeH || EYE);
    if (S.specThird) {
      world.hiddenId = 0;
      const cp = Math.cos(pitch);
      const bx = Math.sin(yaw) * cp;
      const by = -Math.sin(pitch) * 0.45 + 0.22;
      const bz = Math.cos(yaw) * cp;
      const d = Math.max(0.55, raycastBoxDistance(rp.group.position.x, eyeY, rp.group.position.z, bx, by, bz, 2.6, world.boxes) - 0.25);
      world.setCamera(rp.group.position.x + bx * d, eyeY + by * d, rp.group.position.z + bz * d, yaw, pitch * 0.7 - 0.14);
    } else {
      world.hiddenId = rp.id;
      world.setCamera(rp.group.position.x, eyeY, rp.group.position.z, yaw, pitch);
    }
    ui.setSpectate(`Đang theo dõi: ${rp.name} · nhấp chuột đổi người`, S.specThird, true);
  } else {
    world.hiddenId = 0;
    ui.setSpectate('Chờ vòng sau...', false, false);
    if (!S.camSet) {
      world.setCamera(0, 14, 30, 0, -0.55); // góc nhìn tổng quan khi chưa có ai để theo dõi
      S.camSet = true;
    }
  }
}

function gameFrame(dt, now) {
  const phase = S.round.phase;
  if (S.self.alive) {
    // Vật lý chạy theo bước cố định (không phụ thuộc FPS), hình ảnh nội suy giữa 2 bước.
    controller.canMove = S.locked && phase !== 'freeze';
    S.alpha = stepper.advance(dt, (h) => controller.update(h));
    if (!controller.ladder && controller.canMove && controller.autoLadderCooldown <= 0 && now >= ladderAttachPendingUntil && world.mapData) {
      const dir = controller.desiredMoveDir();
      if (dir) {
        const touchCand = findTouchLadderCandidate(world.mapData, controller.x, controller.y, controller.z, dir.wx, dir.wz);
        if (touchCand) requestLadderAttach(touchCand.ladder.id, now);
      }
    }
    punch.update(dt, now / 1000);
    world.hiddenId = 0;
    const rp = controller.renderPos(S.alpha);
    S.shake = (S.shake || 0) * Math.exp(-4 * dt);
    const sh = S.shake > 0.01 ? S.shake * 0.02 : 0;
    world.setCamera(rp.x, rp.y + controller.eye, rp.z, controller.yaw + punch.yaw + (Math.random() - 0.5) * sh, clamp(controller.pitch + punch.pitch + (Math.random() - 0.5) * sh, -1.55, 1.55));
    audio.setListener(rp.x, rp.y, rp.z);

    try {
      // Thu phóng khi nhìn qua ống ngắm
      const zt = S.scoped ? 1 : 0;
      S.zoomT += (zt - S.zoomT) * Math.min(1, dt * 14);
      if (Math.abs(zt - S.zoomT) < 0.002) S.zoomT = zt;
      world.setFov(BASE_FOV + (S.zoomFov - BASE_FOV) * S.zoomT);
      scopeUi.setZoom(S.zoomScope ? S.zoomT : 0);
      vm.ads = S.zoomScope ? 0 : S.zoomT;
      ui.el.crosshair.style.display = S.zoomT > 0.3 ? 'none' : '';
      updateNadeAim();
    } catch (e) {
      fatal.once('frame-zoom', 'Lỗi ngắm/ném (đã bỏ qua để game tiếp tục chạy)', e);
    }

    if (now - S.lastSend >= 1000 / SEND_HZ) {
      S.lastSend = now;
      net.send({ t: 'move', ...pose() });
    }
    tryFire(now);
    vm.setRoomDarkness(world.roomDarkFactor, world.flashlightOn);
    vm.update(dt, controller.speed, controller.grounded);
    updateCrosshair(now);

    if (controller.grounded && controller.speed > 3) {
      S.stepT += dt;
      if (S.stepT > 0.4) {
        S.stepT = 0;
        audio.step();
      }
    }
    ui.setSpectate('');

    const keyInteract = keybinds.label('interact');
    const ladderState = controller.ladder ? { ladder: controller.ladder } : null;
    const fInfo = floorInfoAt(world.mapData, controller.x, controller.y, controller.z, ladderState);
    ui.setFloor(fInfo ? fInfo.text : '');

    if (controller.ladder) {
      const l = controller.ladder;
      if (controller.y <= (l.minY || 0) + 0.55) {
        ui.setInteractHint(`[${keyInteract}] / [${keybinds.label('back')}] Rời thang xuống mặt đất`);
      } else {
        const stop = findStepOutStop(l, controller.y);
        if (stop) {
          const remotePlayers = [];
          for (const rp of world.remotes.values()) {
            if (rp.alive && rp.hasLast) remotePlayers.push({ id: rp.id, alive: true, x: rp.lastX, y: rp.lastY || 0, z: rp.lastZ });
          }
          const occ = isLandingOccupied(stop, S.me.id, remotePlayers);
          const extraKey = stop.stopY >= (l.maxY || 14.4) - 0.15
            ? keybinds.label('forward')
            : stop.crouchOnExit
              ? `${keybinds.label('crouch')}/${keybinds.label('jump')}`
              : `${keybinds.label('jump')}/${keybinds.label('left')}/${keybinds.label('right')}`;
          const verb = stop.crouchOnExit ? 'Cúi vào cửa sổ' : (stop.balconyExit ? 'Nhảy ra ban công' : 'Bước ra');
          ui.setInteractHint(
            occ
              ? `[${keyInteract}] ${verb} ${stop.floorLabel} (Đang có người)`
              : `[${keyInteract}] / [${extraKey}] ${verb} ${stop.floorLabel}${stop.areaLabel ? ' · ' + stop.areaLabel : ''}`
          );
        } else if (l.allowDrop && controller.y > (l.minY || 0) + 1.0) {
          const dropStop = findDropStopBelow(l, controller.y);
          ui.setInteractHint(
            dropStop
              ? `[${keybinds.label('forward')}/${keybinds.label('back')}] Leo ${l.name} · [${keybinds.label('jump')}] Nhảy xuống ban công ${dropStop.floorLabel}`
              : `[${keybinds.label('forward')}/${keybinds.label('back')}] Leo ${l.name}`
          );
        } else {
          ui.setInteractHint(`[${keybinds.label('forward')}/${keybinds.label('back')}] Leo ${l.name} · Dừng ngang tầng để vào`);
        }
      }
    } else {
      const nearLight = world.nearbyRoomLight(controller.x, controller.z, controller.y);
      const nearDoorId = nearLight ? null : world.nearbyDoorId(controller.x, controller.z);
      const ladderCand = (!nearLight && !nearDoorId && phase !== 'freeze')
        ? findAttachCandidate(world.mapData, controller.x, controller.y, controller.z)
        : null;
      if (nearLight) {
        ui.setInteractHint(`[T] ${nearLight.on ? 'Tắt đèn' : 'Bật đèn'}: ${nearLight.label}`);
      } else if (nearDoorId) {
        ui.setInteractHint(`[${keyInteract}] Mở / đóng cửa`);
      } else if (ladderCand) {
        if (ladderCand.mode === 'down') {
          ui.setInteractHint(`Đi vào thang hoặc [${keyInteract}] để leo xuống ${ladderCand.ladder.name}`);
        } else if (ladderCand.fromStop) {
          ui.setInteractHint(`Đi vào thang hoặc [${keyInteract}] leo ${ladderCand.ladder.name} (lên / xuống)`);
        } else {
          ui.setInteractHint(`Đi thẳng vào thang (${keybinds.label('forward')}) hoặc [${keyInteract}] leo ${ladderCand.ladder.name}`);
        }
      } else {
        ui.setInteractHint('');
      }
    }

    if (bombHintEl) {
      if (S.self.bombAction === 'plant' || S.self.bombAction === 'defuse') {
        const pct = Math.round((S.self.bombProgress || 0) * 100);
        bombHintEl.textContent = `${S.self.bombAction === 'plant' ? 'ĐANG ĐẶT BOM C4' : 'ĐANG GỠ BOM C4'} · ${pct}%`;
        bombHintEl.classList.remove('hidden');
      } else {
        const prompt = nearbyBombPrompt();
        if (prompt) {
          bombHintEl.textContent = prompt.label;
          bombHintEl.classList.remove('hidden');
        } else {
          bombHintEl.classList.add('hidden');
        }
      }
    }
  } else {
    ui.setInteractHint('');
    ui.setFloor('');
    if (bombHintEl) bombHintEl.classList.add('hidden');
    spectate();
  }

  // Tiếng bíp C4 định hướng không gian khi bom đã đặt
  if (S.round.bombPlanted && phase === 'live') {
    const msLeft = Math.max(0, S.round.endAt - now);
    const interval = msLeft < 8000 ? 320 : msLeft < 18000 ? 580 : 920;
    if (now - lastBombBeepAt >= interval) {
      lastBombBeepAt = now;
      const cam = world.camera;
      if (S.bombState && typeof S.bombState.x === 'number') {
        audio.bombBeep(S.bombState.x - cam.position.x, S.bombState.z - cam.position.z, cam.rotation.y, msLeft < 10000);
      } else {
        audio.bombBeep(undefined, undefined, undefined, msLeft < 10000);
      }
    }
  }

  // La bàn & Radar 2D: hiển thị đồng đội, điểm đặt bom và đối thủ phát hiện được
  {
    const team = S.me.team;
    const mates = [];
    if (team) for (const rp of world.remotes.values()) if (rp.alive && rp.hasLast && rp.team === team) mates.push({ x: rp.lastX, z: rp.lastZ });
    const cam = world.camera;
    const specRemote = !S.self.alive && world.hiddenId ? world.remotes.get(world.hiddenId) : null;
    const radarY = S.self.alive ? controller.y : (specRemote && specRemote.group ? specRemote.group.position.y : Math.max(0, cam.position.y - EYE));
    radar.setFloorY(radarY, S.self.alive ? controller.grounded : true, S.self.alive && controller.ladder ? { ladder: controller.ladder } : null);
    compass.draw(cam.position.x, cam.position.z, cam.rotation.y, mates, TEAM_COL[team] || '#4a90e8');
    radar.draw({
      x: cam.position.x,
      z: cam.position.z,
      yaw: cam.rotation.y,
      team,
      hiddenId: world.hiddenId,
      remotes: world.remotes,
      boxes: world.boxes,
      now,
      alive: S.self.alive || world.hiddenId > 0,
    });
  }
  if (phase === 'freeze' || phase === 'live' || phase === 'roundEnd') ui.setTimer(S.round.endAt - now);
  else ui.setTimer(0);
}

// Tiếng bước chân đối thủ, nghe theo hướng nhìn hiện tại của camera.
world.onStep = (x, z) => {
  if (S.screen !== 'game') return;
  const cam = world.camera;
  audio.stepAt(x - cam.position.x, z - cam.position.z, cam.rotation.y);
};

let last = performance.now();
let lastBgFrame = 0;
let zeroDraw = 0;
function frame(now) {
  requestAnimationFrame(frame);
  // Mất focus (đang dùng ứng dụng khác): chỉ vẽ ~15 hình/giây để không chiếm GPU/CPU của máy.
  if (S.screen === 'game' && !document.hasFocus() && now - lastBgFrame < 66) return;
  lastBgFrame = now;
  const el = now - last;
  if (S.screen !== 'game') {
    last = now;
    stepper.reset();
    // Ước lượng tần số quét màn hình từ nhịp rAF khi chưa biết (trình duyệt hoặc Electron không báo).
    if (!S.refreshHz && refreshDeltas.length < 150) {
      refreshDeltas.push(el);
      if (refreshDeltas.length >= 150) {
        S.refreshHz = GS.estimateRefresh(refreshDeltas) || 60;
        S.display.refreshRate = S.refreshHz;
        auto.setTarget(GS.targetFps(gset, S.refreshHz));
        envq.setTarget(GS.targetFps(gset, S.refreshHz));
      }
    }
    // Menu / phòng chờ: cảnh 3D xoay chậm làm nền (vẽ ~30 FPS cho nhẹ máy).
    if (now - S.menuT >= 33) {
      const md = Math.min((now - S.menuT) / 1000, 0.1);
      S.menuT = now;
      const a = now * 0.00006;
      world.hiddenId = 0;
      world.setCamera(Math.sin(a) * 30, 5.5 + Math.sin(a * 1.7) * 1.2, Math.cos(a) * 36, a, -0.12);
      world.update(md, now);
      world.render(null);
    }
    return;
  }
  // Giới hạn FPS: bỏ qua nhịp rAF còn sớm; dt dồn lại nên vật lý (bước cố định) và gameplay không đổi.
  if (S.capMs && el < S.capMs - Math.min(2, S.capMs * 0.2)) return;
  const dt = Math.min(el / 1000, 0.1);
  last = now;
  const benchFinished = perf.pushFrame(el, now);
  if (gset.preset === 'auto') {
    auto.frame(el, now);
    if (auto.update(now)) {
      world.applyGfx(gfxEff()); // Auto đổi bậc: chỉ phần thật sự đổi mới tốn công
      envq.reset(now); // không đánh giá hiệu ứng môi trường ngay sau khi Auto vừa đổi mức
      perf.resetStats();
    }
  }
  if (envSet.enabled && envSet.adaptive) {
    envq.frame(el, now);
    const ch = envq.update(now);
    if (ch) world.weather.setAdaptiveLevel(envq.level);
  }
  if (benchFinished) finishBench();
  gameFrame(dt, now);
  world.update(dt, now);
  world.render(S.self.alive && !(S.zoomScope && S.zoomT > 0.5) ? vm : null);
  // Cảnh báo tự động nếu 3 giây liền không có lệnh vẽ nào (màn hình trắng/đen): in nguyên nhân khả dĩ để chụp gửi lại.
  if (world.renderer.info.render.calls === 0) {
    if (++zeroDraw === 180) {
      const gl = world.renderer.getContext();
      fatal.show(`Không có lệnh vẽ nào trong 3 giây (Draw 0). WebGL mất kết nối: ${gl && gl.isContextLost ? gl.isContextLost() : '?'} · bản đồ: ${world.mapId} · Environment FX: ${envSet.enabled ? 'bật' : 'tắt'}${world.weather.failed ? ' (đã tự tắt do lỗi)' : ''} · camera: ${world.camera.position.x.toFixed(1)}, ${world.camera.position.y.toFixed(1)}, ${world.camera.position.z.toFixed(1)}`, null);
    }
  } else zeroDraw = 0;
  if (S.enterAt) {
    S.loadMs = performance.now() - S.enterAt;
    S.enterAt = 0;
  }
  updateStats(now);
}
requestAnimationFrame(frame);
