// Kiểm thử kiến trúc nền tảng 0.11: FEATURES, EventBus, GameState, PerformanceMonitor.
import assert from 'node:assert';
import { FEATURES, isFeatureEnabled } from '../src/config/features.js';
import { EventBus } from '../src/app/EventBus.js';
import { createGameState, blankSelf, blankRound, resetMatchState } from '../src/app/GameState.js';
import { PerformanceMonitor, formatLiveStats, APP_VERSION } from '../src/core/PerformanceMonitor.js';

// 1. Feature flags
assert.strictEqual(FEATURES.newNavigation, true);
assert.strictEqual(FEATURES.useModularBootstrap, true);
assert.strictEqual(isFeatureEnabled('newNavigation'), true);
assert.strictEqual(isFeatureEnabled('unknownFlag'), false);

// 2. EventBus
{
  const bus = new EventBus();
  const log = [];
  const off = bus.on('ping', (v) => log.push('on:' + v));
  bus.once('ping', (v) => log.push('once:' + v));
  assert.strictEqual(bus.emit('ping', 1), 2);
  assert.strictEqual(bus.emit('ping', 2), 1);
  off();
  assert.strictEqual(bus.emit('ping', 3), 0);
  assert.deepStrictEqual(log, ['on:1', 'once:1', 'on:2']);
  bus.on('other', () => log.push('x'));
  bus.clear();
  assert.strictEqual(bus.emit('other', 0), 0);
}

// 3. GameState
{
  const s = createGameState({ mode: 'lan', sens: 1.5 });
  assert.strictEqual(s.screen, 'menu');
  assert.strictEqual(s.mode, 'lan');
  assert.strictEqual(s.sens, 1.5);
  assert.strictEqual(s.self.weapon, blankSelf().weapon);
  assert.strictEqual(s.round.phase, blankRound().phase);
  s.self.hp = 12;
  s.scoped = true;
  s.nadeAim = 'frag';
  s.round.round = 4;
  resetMatchState(s);
  assert.strictEqual(s.self.hp, 100);
  assert.strictEqual(s.scoped, false);
  assert.strictEqual(s.nadeAim, null);
  assert.strictEqual(s.round.round, 0);
}

// 4. PerformanceMonitor (F3 + F4)
{
  const bus = new EventBus();
  let completed = null;
  bus.on('benchmark:complete', (p) => { completed = p; });
  const perf = new PerformanceMonitor({ gpuName: 'NVIDIA GeForce RTX 3060', events: bus });
  const s = createGameState();
  const txt = formatLiveStats({
    stats: { avgFps: 144, low1: 112, p50: 6.9, p95: 8.1, p99: 9.2 },
    targetFps: 144,
    gpuName: perf.gpuName,
    calls: 120,
    triangles: 48000,
    rtt: 12,
    jitter: 1.4,
    snapGap: 33,
    preset: 'auto',
    autoRung: 1,
    width: 1920,
    height: 1080,
    scale: 1,
    benchActive: false,
    benchProgress: 0,
    benchText: '',
    envEnabled: true,
    envLevel: 0,
  });
  assert(txt.includes('RTX 3060') && txt.includes('Draw 120') && txt.includes('EnvFX bậc 0'));

  let uiVisible = false;
  const fakeUi = { setStatsVisible: (v) => { uiVisible = v; }, statsVisible: () => uiVisible, setStats: () => {} };
  perf.toggleBench(1000, fakeUi, s, 1000);
  assert.strictEqual(uiVisible, true);
  let done = false;
  for (let i = 1; i <= 70; i++) done = perf.pushFrame(16, 1000 + i * 16) || done;
  assert.strictEqual(done, true);
  const res = await perf.finishBench({
    world: { renderer: { info: { render: { calls: 95, triangles: 32000 } }, domElement: { width: 1920, height: 1080 } }, mapId: 'warehouse' },
    gset: { preset: 'high' },
    S: s,
    host: null,
    mapId: 'warehouse',
  });
  assert.strictEqual(res.version, APP_VERSION);
  assert.strictEqual(res.mapId, 'warehouse');
  assert.strictEqual(res.calls, 95);
  assert(completed && completed.version === APP_VERSION);
}

console.log('FOUNDATION OK');
