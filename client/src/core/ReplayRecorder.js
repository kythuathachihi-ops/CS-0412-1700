// Ghi lại & phát lại diễn biến trận đấu (Replay System): lưu cục bộ 5 trận gần nhất, tua tiến/lùi, đổi tốc độ, chọn người chơi.

const REPLAY_KEY = 'hachihi.replays';
const MAX_REPLAYS = 5;
const MAX_FRAMES = 1800;

export class ReplayRecorder {
  constructor() {
    this.active = false;
    this.startedAt = 0;
    this.lastFrameAt = 0;
    this.meta = { map: 'warehouse', mode: 'competitive', players: {} };
    this.frames = [];
    this.events = [];
  }

  start({ map, mode } = {}) {
    this.active = true;
    this.startedAt = performance.now();
    this.lastFrameAt = 0;
    this.meta = { map: map || 'warehouse', mode: mode || 'competitive', players: {}, savedAt: Date.now() };
    this.frames = [];
    this.events = [];
  }

  noteRoster(roster) {
    if (!this.active || !roster) return;
    for (const p of roster.values()) {
      this.meta.players[p.id] = { id: p.id, name: p.name, team: p.team };
    }
  }

  captureSnapshot(snapPlayers, now = performance.now()) {
    if (!this.active || !Array.isArray(snapPlayers)) return;
    if (now - this.lastFrameAt < 160) return; // ~6 Hz nhẹ bộ nhớ
    if (this.frames.length >= MAX_FRAMES) return;
    this.lastFrameAt = now;
    const t = Math.round(now - this.startedAt);
    const list = snapPlayers.map((p) => [
      p[0],
      Math.round(p[1] * 10) / 10,
      Math.round(p[3] * 10) / 10,
      Math.round(p[4] * 100) / 100,
      p[6],
    ]);
    this.frames.push({ t, p: list });
  }

  noteEvent(kind, text) {
    if (!this.active) return;
    this.events.push({
      t: Math.round(performance.now() - this.startedAt),
      kind,
      text: String(text || '').slice(0, 64),
    });
  }

  finish({ scoreA = 0, scoreB = 0, winner = '' } = {}) {
    if (!this.active) return null;
    this.active = false;
    if (this.frames.length < 4) return null;
    const replay = {
      id: `r_${Date.now()}`,
      savedAt: Date.now(),
      map: this.meta.map,
      mode: this.meta.mode,
      scoreA,
      scoreB,
      winner,
      durationMs: this.frames[this.frames.length - 1].t,
      players: this.meta.players,
      frames: this.frames,
      events: this.events.slice(0, 120),
    };
    saveReplay(replay);
    return replay;
  }
}

export function loadReplays() {
  try {
    const raw = localStorage.getItem(REPLAY_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function saveReplay(replay) {
  try {
    const list = loadReplays().filter((r) => r && r.id !== replay.id);
    list.unshift(replay);
    localStorage.setItem(REPLAY_KEY, JSON.stringify(list.slice(0, MAX_REPLAYS)));
  } catch { /* quota exceeded */ }
}

export function drawReplayFrame(canvas, mapData, replay, frameIdx, focusId = 0) {
  if (!canvas || !replay || !replay.frames.length) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = canvas.clientWidth || 520;
  const h = canvas.clientHeight || 380;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#080c12';
  ctx.fillRect(0, 0, w, h);

  const size = Math.max(40, Number(mapData?.size) || 70);
  const half = size / 2;
  const side = Math.min(w, h) - 24;
  const ox = (w - side) / 2;
  const oy = (h - side) / 2;
  const toX = (wx) => ox + ((wx + half) / size) * side;
  const toY = (wz) => oy + ((wz + half) / size) * side;
  const scale = side / size;

  ctx.strokeStyle = 'rgba(148,163,184,0.22)';
  ctx.strokeRect(ox, oy, side, side);

  for (const b of mapData?.boxes || []) {
    const maxY = b.p[1] + b.s[1] / 2;
    if (b.s[0] > size * 0.7 && b.s[2] > size * 0.7 && maxY <= 0.6) continue;
    ctx.fillStyle = maxY >= 2.4 ? 'rgba(100,116,139,0.5)' : 'rgba(71,85,105,0.32)';
    ctx.fillRect(toX(b.p[0] - b.s[0] / 2), toY(b.p[2] - b.s[2] / 2), Math.max(1.5, b.s[0] * scale), Math.max(1.5, b.s[2] * scale));
  }

  const fr = replay.frames[Math.max(0, Math.min(replay.frames.length - 1, frameIdx))];
  for (const [id, x, z, yaw, hp] of fr.p) {
    const meta = replay.players[id] || { name: `#${id}`, team: 'A' };
    const px = toX(x);
    const py = toY(z);
    const col = meta.team === 'A' ? '#ff4b36' : '#2589ff';
    ctx.save();
    ctx.translate(px, py);
    if (Number(id) === Number(focusId)) {
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.rotate(-yaw);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(5, 5);
    ctx.lineTo(-5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${meta.name} (${hp})`, px, py + 15);
  }
}
