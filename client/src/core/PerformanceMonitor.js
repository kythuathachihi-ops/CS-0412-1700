// Theo dõi FPS, F3 live stats và F4 benchmark 20 giây tách khỏi main.js.
import { FrameStats, Bench, formatReport, summarize } from '../ui/stats.js';

export const APP_VERSION = '0.11.0-alpha';
export const PRESET_LABEL = { auto: 'Auto', low: 'Low', medium: 'Medium', high: 'High', ultra: 'Ultra', custom: 'Custom' };

export function formatLiveStats({ stats, targetFps, gpuName, calls, triangles, rtt, jitter, snapGap, preset, autoRung, width, height, scale, benchActive, benchProgress, benchText, envEnabled, envLevel }) {
  const f = (x, d = 1) => (x == null ? 'n/a' : x.toFixed(d));
  let txt = '';
  if (stats) {
    txt +=
      `FPS ${f(stats.avgFps, 0)}  (1% thấp ${f(stats.low1, 0)})  mục tiêu ${f(targetFps, 0)}\n` +
      `Frame time: TB ${f(1000 / stats.avgFps)} · P50 ${f(stats.p50)} · P95 ${f(stats.p95)} · P99 ${f(stats.p99)} ms\n`;
  }
  const envInfo = envEnabled ? ` · EnvFX bậc ${envLevel}` : ' · EnvFX tắt';
  txt +=
    `GPU: ${gpuName || 'không rõ'}\n` +
    `Draw ${calls}  Tam giác ${triangles}\n` +
    `Ping ${rtt} ms  Jitter ${jitter.toFixed(1)} ms · Snapshot mỗi ${snapGap.toFixed(0)} ms\n` +
    `Đồ họa ${PRESET_LABEL[preset] || preset}${preset === 'auto' ? ` (bậc ${autoRung})` : ''} · Dựng ${width}×${height} (${(scale * 100).toFixed(0)}%)${envInfo}`;
  if (benchActive) txt += `\nBENCHMARK đang chạy ${(benchProgress * 100).toFixed(0)}%...`;
  else if (benchText) txt += '\n' + benchText;
  return txt;
}

export class PerformanceMonitor {
  constructor({ gpuName = 'không rõ', events = null, frameBufferSize = 300 } = {}) {
    this.gpuName = gpuName || 'không rõ';
    this.events = events;
    this.frameStats = new FrameStats(frameBufferSize);
    this.bench = new Bench();
    this.statsAt = 0;
  }

  resetStats() {
    this.frameStats.reset();
  }

  pushFrame(ms, now) {
    this.frameStats.push(ms);
    return this.bench.active && this.bench.push(ms, now);
  }

  toggleBench(now, ui, S, durationMs = 20000) {
    if (this.bench.active) {
      this.bench.active = false;
      return false;
    }
    if (ui) ui.setStatsVisible(true);
    if (S) S.benchText = '';
    this.bench.start(now, durationMs);
    return true;
  }

  updateStats(now, { ui, world, auto, net, gset, S, envSet, envq }) {
    if (!ui.statsVisible() || now - this.statsAt < 400) return false;
    this.statsAt = now;
    const info = world.renderer.info;
    const stats = summarize(Array.from(this.frameStats.buf.subarray(0, this.frameStats.n)));
    const cv = world.renderer.domElement;
    const txt = formatLiveStats({
      stats,
      targetFps: auto.targetFps,
      gpuName: this.gpuName,
      calls: info.render.calls,
      triangles: info.render.triangles,
      rtt: net.rtt,
      jitter: net.jitter,
      snapGap: net.snapGap,
      preset: gset.preset,
      autoRung: auto.rung,
      width: cv.width,
      height: cv.height,
      scale: world.scale,
      benchActive: this.bench.active,
      benchProgress: this.bench.progress(now),
      benchText: S.benchText,
      envEnabled: !!(envSet && envSet.enabled),
      envLevel: envq ? envq.level : 0,
    });
    ui.setStats(txt);
    return true;
  }

  async finishBench({ world, gset, S, host, mapId }) {
    const r = this.bench.result;
    if (!r) return null;
    const info = world.renderer.info;
    const cv = world.renderer.domElement;
    const lines = [
      `GPU: ${this.gpuName} · Bản đồ: ${mapId || world.mapId || 'warehouse'}`,
      `Đồ họa ${PRESET_LABEL[gset.preset] || gset.preset} · Dựng ${cv.width}×${cv.height} · Draw ${info.render.calls} · Tam giác ${info.render.triangles}`,
      `Thời gian vào trận (tải + biên dịch shader): ${S.loadMs ? S.loadMs.toFixed(0) + ' ms' : 'n/a'}`,
    ];
    let metrics = null;
    if (host) {
      try {
        metrics = await host.getMetrics();
        lines.push(`CPU ${metrics.cpuPercent.toFixed(0)}% (tiến trình GPU ${metrics.gpuProcessCpuPercent.toFixed(0)}%) · RAM ${metrics.memoryMB.toFixed(0)} MB · VRAM: không đo được`);
      } catch { /* bỏ qua */ }
    } else {
      lines.push('CPU/GPU/RAM/VRAM: chỉ đo được trong bản cài Windows (VRAM không có API tin cậy)');
    }
    S.benchText = formatReport(r, { label: `(${(r.frames / 20).toFixed(0)} khung/s)`, lines });
    const payload = {
      version: APP_VERSION,
      gpuName: this.gpuName,
      mapId: mapId || world.mapId || 'warehouse',
      preset: gset.preset,
      settings: gset,
      render: [cv.width, cv.height],
      ...r,
      calls: info.render.calls,
      tris: info.render.triangles,
      loadMs: S.loadMs,
      metrics,
    };
    const json = JSON.stringify(payload);
    console.log('[benchmark]', json);
    try { await navigator.clipboard.writeText(json); } catch { /* không có quyền clipboard */ }
    if (this.events) this.events.emit('benchmark:complete', payload);
    return payload;
  }
}
