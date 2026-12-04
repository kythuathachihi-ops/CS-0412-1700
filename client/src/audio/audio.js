// Âm thanh 0.6: tổng hợp bằng WebAudio (không cần file âm thanh), giữ nguyên API cũ của AudioEngine.
// Có: tiếng súng nhiều lớp riêng cho từng loại, vang theo môi trường (trong nhà / ngoài trời), che chắn khi khác phòng,
// tắt dần theo khoảng cách, bước chân theo bề mặt (bê tông / kim loại / sỏi bụi), thao tác thay đạn theo từng súng,
// tiếng vỏ đạn rơi, tiếng bơm shotgun, âm nền gió / ù phòng. Stereo theo hướng nhìn.
// Muốn thay bằng file thật sau này: chỉ cần thay thân các hàm shot/step/reload, giữ nguyên chữ ký.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Hai phòng bảo vệ trong bản đồ 0.5: x thuộc [12,18] (hoặc đối xứng), |z| < 3. Trả về id phòng hoặc null.
function roomOf(x, z) {
  if (Math.abs(z) < 3) {
    if (x > 12 && x < 18) return 1;
    if (x < -12 && x > -18) return 2;
  }
  return null;
}

// Bề mặt dưới chân người chơi: sàn thao tác/cầu thang kim loại, sỏi bụi gần tường, còn lại bê tông.
function surfaceAt(x, y, z) {
  const ax = Math.abs(x);
  if (y > 2.5) return 'metal';
  if (ax > 20.8 && ax < 23.2 && y > 0.3) return 'metal';
  if (ax > 25 || Math.abs(z) > 24.5) return 'grit';
  return 'concrete';
}

// Súng mới dùng lại công thức của súng cơ bản, đổi cao độ (f) và độ lớn (g) để nghe khác nhau.
const VARIANT = {
  ak: { base: 'rifle', f: 0.82, g: 1.1 },
  smg: { base: 'pistol', f: 0.9, g: 0.8 },
  sniper: { base: 'rifle', f: 0.55, g: 1.5 },
  lmg: { base: 'rifle', f: 0.72, g: 1.2 },
  deagle: { base: 'pistol', f: 0.68, g: 1.3 },
  autoshotgun: { base: 'shotgun', f: 1.15, g: 0.85, noPump: true },
};

const MAX_ACTIVE_VOICES = 28;

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.buses = {};
    this.channels = { master: 1, gun: 1, steps: 1, env: 1, ui: 1 };
    this.noise = null;
    this.reverbIn = null;
    this.lx = 0;
    this.ly = 0;
    this.lz = 0;
    this.room = null;
    this.volume = 0.55;
    this.lastCasing = 0;
    this.lastShotAt = 0;
    this.lastStepAt = 0;
    this.lastWhizAt = 0;
    this.activeVoices = 0;
    this.amb = null;
  }

  // Phải gọi sau một thao tác của người dùng (nhấp chuột) để trình duyệt cho phép phát âm thanh.
  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = (this.ctx = new AC());
    // Bộ nén ở cuối chuỗi để nhiều súng nổ cùng lúc không bị vỡ tiếng
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 18;
    comp.ratio.value = 5;
    comp.attack.value = 0.003;
    comp.release.value = 0.2;
    comp.connect(c.destination);
    this.master = c.createGain();
    this.master.gain.value = this.volume * this.channels.master;
    this.master.connect(comp);

    // Kênh trộn âm lượng tách biệt (Mix Buses)
    for (const key of ['gun', 'steps', 'env', 'ui']) {
      const bus = c.createGain();
      bus.gain.value = this.channels[key] ?? 1;
      bus.connect(this.master);
      this.buses[key] = bus;
    }

    const len = c.sampleRate;
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;

    // Vang: đáp ứng xung tổng hợp (nhiễu tắt dần, càng về sau càng tối) dùng chung cho mọi nguồn
    const dur = 1.5;
    const n = Math.floor(c.sampleRate * dur);
    const ir = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < n; i++) {
        const t = i / n;
        const k = 0.9 - 0.8 * t; // hệ số lọc: đuôi tối dần
        lp += (Math.random() * 2 - 1 - lp) * Math.max(0.08, k);
        data[i] = lp * Math.pow(1 - t, 2.6);
      }
    }
    const conv = c.createConvolver();
    conv.buffer = ir;
    this.reverbIn = c.createGain();
    this.reverbIn.gain.value = 1;
    const wet = c.createGain();
    wet.gain.value = 0.55;
    this.reverbIn.connect(conv);
    conv.connect(wet);
    wet.connect(this.master);

    this.startAmbient();
  }

  setVolume(v) {
    this.volume = clamp(v, 0, 1);
    if (this.master) this.master.gain.value = this.volume * this.channels.master;
  }

  setChannels({ master, gun, steps, env, ui } = {}) {
    if (master !== undefined) this.channels.master = clamp(Number(master), 0, 1.5);
    if (gun !== undefined) this.channels.gun = clamp(Number(gun), 0, 1.5);
    if (steps !== undefined) this.channels.steps = clamp(Number(steps), 0, 1.5);
    if (env !== undefined) this.channels.env = clamp(Number(env), 0, 1.5);
    if (ui !== undefined) this.channels.ui = clamp(Number(ui), 0, 1.5);
    if (this.master) this.master.gain.value = this.volume * this.channels.master;
    for (const key of ['gun', 'steps', 'env', 'ui']) {
      if (this.buses[key]) this.buses[key].gain.value = this.channels[key];
    }
  }

  // Gọi mỗi khung hình với vị trí người nghe: xác định trong nhà/ngoài trời, bề mặt, và chỉnh âm nền.
  setListener(x, y, z) {
    this.lx = x;
    this.ly = y;
    this.lz = z;
    const r = roomOf(x, z);
    if (r !== this.room) {
      this.room = r;
      this.updateAmbient();
    }
  }

  // Âm nền rất nhỏ: gió ngoài trời, tiếng ù thiết bị trong nhà.
  startAmbient() {
    const c = this.ctx;
    const envTarget = this.buses.env || this.master;
    const wind = c.createBufferSource();
    wind.buffer = this.noise;
    wind.loop = true;
    const wf = c.createBiquadFilter();
    wf.type = 'lowpass';
    wf.frequency.value = 420;
    const wg = c.createGain();
    wg.gain.value = 0.03;
    const lfo = c.createOscillator();
    lfo.frequency.value = 0.12;
    const lg = c.createGain();
    lg.gain.value = 0.012;
    lfo.connect(lg);
    lg.connect(wg.gain);
    wind.connect(wf);
    wf.connect(wg);
    wg.connect(envTarget);
    const hum = c.createOscillator();
    hum.type = 'sine';
    hum.frequency.value = 98;
    const hg = c.createGain();
    hg.gain.value = 0;
    hum.connect(hg);
    hg.connect(envTarget);
    wind.start();
    lfo.start();
    hum.start();
    // Nền tiếng mưa: nhiễu lọc dải, âm lượng theo cường độ mưa (setRain)
    const rain = c.createBufferSource();
    rain.buffer = this.noise;
    rain.loop = true;
    const rf = c.createBiquadFilter();
    rf.type = 'bandpass';
    rf.frequency.value = 2400;
    rf.Q.value = 0.5;
    const rg = c.createGain();
    rg.gain.value = 0;
    rain.connect(rf);
    rf.connect(rg);
    rg.connect(envTarget);
    rain.start();
    this.rainLevel = 0;
    this.amb = { wg, hg, rg };
    this.updateAmbient();
  }

  updateAmbient() {
    if (!this.amb) return;
    const t = this.ctx.currentTime;
    const inside = this.room !== null;
    this.amb.wg.gain.setTargetAtTime(inside ? 0.008 : 0.03, t, 0.3);
    this.amb.hg.gain.setTargetAtTime(inside ? 0.012 : 0, t, 0.3);
    this.applyRain();
  }

  // Cường độ mưa 0..1 (do hệ thống Environment FX báo). Trong nhà nhỏ hơn.
  setRain(level) {
    const l = Math.round(clamp(level, 0, 1) * 50) / 50;
    if (l === this.rainLevel) return;
    this.rainLevel = l;
    this.applyRain();
  }

  applyRain() {
    if (!this.amb || !this.amb.rg) return;
    const inside = this.room !== null;
    this.amb.rg.gain.setTargetAtTime((this.rainLevel || 0) * (inside ? 0.025 : 0.07), this.ctx.currentTime, 0.6);
  }

  // Tiếng sấm: trầm, kéo dài, vang; vol 0..1 theo độ xa của tia chớp. Chỉ là âm thanh nền, không mang thông tin định vị.
  thunder(vol = 1) {
    if (!this.ctx) return;
    const v = clamp(vol, 0.15, 1) * 0.9;
    const fx = { lp: 900, send: 0.9, bus: 'env' };
    this.burst({ dur: 0.5, freq: 700, gain: 0.5, vol: v, fx });
    this.burst({ dur: 3.2, freq: 140, gain: 1.1, vol: v, delay: 0.05, fx });
    this.tone({ f0: 70, f1: 28, dur: 2.4, gain: 0.9, vol: v, delay: 0.1, fx });
    this.burst({ dur: 1.6, freq: 260, gain: 0.5, vol: v, delay: 0.7, fx });
  }

  _trackVoice(node) {
    this.activeVoices++;
    node.onended = () => {
      if (this.activeVoices > 0) this.activeVoices--;
    };
  }

  // Đường ra của một âm: âm lượng, pan, lọc thấp (xa/bị che), kênh bus, và mức gửi vào vang.
  out(vol, pan, fx) {
    const c = this.ctx;
    const o = fx || {};
    const g = c.createGain();
    g.gain.value = vol;
    let node = g;
    if (o.lp && o.lp < 19000) {
      const f = c.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = o.lp;
      g.connect(f);
      node = f;
    }
    let dry = node;
    if (c.createStereoPanner) {
      const p = c.createStereoPanner();
      p.pan.value = clamp(pan || 0, -1, 1);
      node.connect(p);
      dry = p;
    }
    const targetBus = (o.bus && this.buses[o.bus]) || this.master;
    dry.connect(targetBus);
    const send = o.send === undefined ? 0.25 : o.send;
    if (send > 0 && this.reverbIn) {
      const s = c.createGain();
      s.gain.value = send;
      node.connect(s);
      s.connect(this.reverbIn);
    }
    return g;
  }

  burst({ dur, freq, gain, vol = 1, pan = 0, type = 'lowpass', q = 0.7, delay = 0, fx = null }) {
    if (!this.ctx || this.activeVoices >= MAX_ACTIVE_VOICES) return;
    const c = this.ctx;
    const t = c.currentTime + delay;
    const src = c.createBufferSource();
    src.buffer = this.noise;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.out(vol, pan, fx));
    this._trackVoice(src);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
  }

  tone({ f0, f1, dur, gain, vol = 1, pan = 0, type = 'sine', delay = 0, fx = null }) {
    if (!this.ctx || this.activeVoices >= MAX_ACTIVE_VOICES) return;
    const c = this.ctx;
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(this.out(vol, pan, fx));
    this._trackVoice(o);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  // Môi trường của người nghe (cho âm do chính mình tạo ra).
  selfFx(bus = 'gun') {
    return { lp: 0, send: this.room !== null ? 0.9 : 0.3, bus };
  }

  // Tiếng súng nhiều lớp: tiếng nổ gắt (crack) + thân + trầm (thump) + đuôi vang.
  // own = true với súng của chính người chơi (thêm tiếng vỏ đạn, bơm shotgun).
  shot(id, vol = 1, pan = 0, fx = null, own = true) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (!own && now - this.lastShotAt < 0.022 && this.activeVoices > 16) return;
    if (!own) this.lastShotAt = now;
    let pitch = 1;
    let noPump = false;
    const v = VARIANT[id];
    if (v) {
      id = v.base;
      pitch = v.f;
      vol *= v.g;
      noPump = !!v.noPump;
    }
    const f = { ...this.selfFx('gun'), ...(fx || {}), bus: (fx && fx.bus) || 'gun' };
    const tail = { ...f, send: Math.min(1.2, (f.send === undefined ? 0.3 : f.send) * 1.6) };
    const r = (0.94 + Math.random() * 0.12) * pitch; // biến thiên nhẹ để không bị lặp máy móc
    if (id === 'knife') {
      // Tiếng chém gió sắc bén + ánh thép lướt không khí
      this.burst({ dur: 0.11, freq: 1350 * r, gain: 0.5, vol, pan, type: 'bandpass', q: 1.8, fx: f });
      this.burst({ dur: 0.07, freq: 3400 * r, gain: 0.24, vol, pan, type: 'highpass', delay: 0.015, fx: f });
      this.tone({ f0: 680 * r, f1: 210 * r, dur: 0.11, gain: 0.16, vol, pan, type: 'triangle', fx: f });
      return;
    }
    if (id === 'shotgun') {
      this.burst({ dur: 0.05, freq: 1500, gain: 1.0, vol, pan, type: 'highpass', fx: f });
      this.burst({ dur: 0.24, freq: 1600 * r, gain: 1.1, vol, pan, fx: f });
      this.tone({ f0: 112 * r, f1: 28, dur: 0.32, gain: 1.1, vol, pan, fx: f });
      this.burst({ dur: 0.55, freq: 500, gain: 0.3, vol, pan, delay: 0.02, fx: tail });
      if (own && !noPump) {
        // Kéo bơm: hai nhịp kim loại
        this.clack(0.46, vol * 0.8, 1700);
        this.clack(0.6, vol * 0.8, 1300);
        this.shellDrop(0.8, 0.8);
      }
    } else if (id === 'pistol') {
      this.burst({ dur: 0.025, freq: 3000, gain: 0.9, vol, pan, type: 'highpass', fx: f });
      this.burst({ dur: 0.07, freq: 1800 * r, gain: 0.7, vol, pan, type: 'bandpass', q: 0.9, fx: f });
      this.tone({ f0: 230 * r, f1: 80, dur: 0.08, gain: 0.55, vol, pan, fx: f });
      this.burst({ dur: 0.2, freq: 900, gain: 0.15, vol, pan, delay: 0.01, fx: tail });
      if (own) this.shellDrop(0.3, 0.9);
    } else {
      this.burst({ dur: 0.03, freq: 2200, gain: 1.0, vol, pan, type: 'highpass', fx: f });
      this.burst({ dur: 0.09, freq: 1100 * r, gain: 0.8, vol, pan, type: 'bandpass', q: 0.8, fx: f });
      this.tone({ f0: 150 * r, f1: 45, dur: 0.12, gain: 0.8, vol, pan, fx: f });
      this.burst({ dur: 0.3, freq: 600, gain: 0.22, vol, pan, delay: 0.01, fx: tail });
      if (own) this.shellDrop(0.28, 0.7);
    }
  }

  // Tính âm lượng, pan, lọc theo khoảng cách, hướng trước/sau và che chắn khi khác phòng.
  spatial(dx, dz, yaw, range, power, bus = 'gun') {
    const dist = Math.hypot(dx, dz);
    let vol = Math.pow(Math.max(0, 1 - dist / range), power);
    const inv = 1 / Math.max(dist, 1);
    const rx = Math.cos(yaw);
    const rz = -Math.sin(yaw);
    const pan = (dx * rx + dz * rz) * inv;
    // Phía sau người nghe (-sin(yaw), -cos(yaw) là hướng trước) -> ấm/tối nhẹ để phân biệt trước/sau
    const fwdDot = (dx * -Math.sin(yaw) + dz * -Math.cos(yaw)) * inv;
    let lp = clamp(16000 / (1 + dist / 10), 1400, 16000);
    if (fwdDot < 0) {
      lp *= 0.7 + 0.3 * (1 + fwdDot);
      vol *= 0.88 + 0.12 * (1 + fwdDot);
    }
    const src = roomOf(this.lx + dx, this.lz + dz);
    if (src !== this.room) {
      lp = Math.min(lp, 900); // khác phòng: bị tường chắn, nghe ục
      vol *= 0.6;
    }
    const send = src !== null ? 0.9 : 0.3 + Math.min(0.4, dist / 80);
    return { vol, pan, fx: { lp, send, bus } };
  }

  // Tiếng súng của người khác: nhỏ dần theo khoảng cách, lệch trái/phải theo hướng, vang theo môi trường.
  shotAt(id, dx, dz, listenerYaw) {
    if (!this.ctx) return;
    const s = this.spatial(dx, dz, listenerYaw, 70, 1.5, 'gun');
    const vol = s.vol * 0.9;
    if (vol < 0.02) return;
    this.shot(id, vol, s.pan, s.fx, false);
  }

  // Tiếng đạn xé gió bay sượt gần đầu người chơi.
  bulletWhiz(dx, dz, yaw) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastWhizAt < 0.09) return;
    this.lastWhizAt = now;
    const s = this.spatial(dx, dz, yaw, 9, 1.2, 'gun');
    if (s.vol < 0.05) return;
    this.tone({ f0: 2100 + Math.random() * 500, f1: 720, dur: 0.09, gain: 0.24, vol: s.vol, pan: s.pan, type: 'sine', fx: s.fx });
    this.burst({ dur: 0.075, freq: 3400, gain: 0.28, vol: s.vol, pan: s.pan, type: 'bandpass', q: 2.2, fx: s.fx });
  }

  // Âm thanh dao chém trúng người hoặc bề mặt (kim loại/gỗ/bê tông).
  knifeImpact(hitPlayer, matType = 'concrete', dx = 0, dz = 0, yaw = 0) {
    if (!this.ctx) return;
    const dist = Math.hypot(dx, dz);
    const s = dist > 0.35 ? this.spatial(dx, dz, yaw, 18, 1.4, 'gun') : { vol: 0.9, pan: 0, fx: this.selfFx('gun') };
    if (s.vol < 0.03) return;
    if (hitPlayer) {
      this.burst({ dur: 0.08, freq: 620, gain: 0.65, vol: s.vol, pan: s.pan, type: 'bandpass', q: 1.1, fx: s.fx });
      this.tone({ f0: 220, f1: 75, dur: 0.09, gain: 0.52, vol: s.vol, pan: s.pan, type: 'triangle', fx: s.fx });
      return;
    }
    if (matType === 'metal') {
      this.burst({ dur: 0.06, freq: 3800, gain: 0.45, vol: s.vol, pan: s.pan, type: 'highpass', fx: s.fx });
      this.tone({ f0: 2350, f1: 1850, dur: 0.16, gain: 0.22, vol: s.vol, pan: s.pan, type: 'triangle', fx: s.fx });
    } else if (matType === 'wood') {
      this.burst({ dur: 0.055, freq: 1100, gain: 0.5, vol: s.vol, pan: s.pan, type: 'bandpass', q: 1.4, fx: s.fx });
      this.tone({ f0: 320, f1: 120, dur: 0.065, gain: 0.3, vol: s.vol, pan: s.pan, type: 'triangle', fx: s.fx });
    } else {
      this.burst({ dur: 0.05, freq: 2400, gain: 0.42, vol: s.vol, pan: s.pan, type: 'bandpass', q: 1.6, fx: s.fx });
      this.tone({ f0: 950, f1: 420, dur: 0.055, gain: 0.18, vol: s.vol, pan: s.pan, type: 'sine', fx: s.fx });
    }
  }

  clack(delay, vol, freq) {
    const f = this.selfFx('gun');
    this.burst({ dur: 0.035, freq, gain: 0.5, vol, type: 'bandpass', q: 3, delay, fx: f });
    this.tone({ f0: freq * 0.5, f1: freq * 0.4, dur: 0.05, gain: 0.12, vol, type: 'triangle', delay, fx: f });
  }

  // Tiếng rút súng / chuyển vũ khí.
  equip(id = 'rifle') {
    if (!this.ctx) return;
    const f = this.selfFx('gun');
    if (id === 'knife') {
      this.burst({ dur: 0.055, freq: 3600, gain: 0.22, type: 'highpass', fx: f });
      this.tone({ f0: 1900, f1: 2400, dur: 0.045, gain: 0.09, type: 'triangle', fx: f });
      return;
    }
    const base = id === 'sniper' ? 1200 : id === 'pistol' || id === 'deagle' ? 2100 : 1650;
    this.burst({ dur: 0.04, freq: base, gain: 0.24, type: 'bandpass', q: 2.2, fx: f });
    this.clack(0.055, 0.45, base + 250);
  }

  // Tiếng rút chốt lựu đạn khi bắt đầu giữ phím ném.
  pinPull() {
    if (!this.ctx) return;
    const f = this.selfFx('gun');
    this.tone({ f0: 2500, f1: 3100, dur: 0.035, gain: 0.2, type: 'triangle', fx: f });
    this.burst({ dur: 0.03, freq: 2900, gain: 0.25, type: 'bandpass', q: 4, delay: 0.03, fx: f });
  }

  // Vỏ đạn rơi: hai lần nảy trên sàn, giới hạn tần suất để bắn liên thanh không ồn.
  shellDrop(delay, vol) {
    const now = this.ctx.currentTime;
    if (now - this.lastCasing < 0.08) return;
    this.lastCasing = now;
    const f = this.selfFx('gun');
    const metal = this.ly > 2.5 || (Math.abs(this.lx) > 20.8 && Math.abs(this.lx) < 23.2 && this.ly > 0.3);
    const base = metal ? 4200 : 5200;
    const d = delay + Math.random() * 0.1;
    this.tone({ f0: base, f1: base * 0.85, dur: 0.045, gain: 0.1, vol, type: 'triangle', delay: d, fx: f });
    this.tone({ f0: base * 1.1, f1: base * 0.9, dur: 0.035, gain: 0.06, vol, type: 'triangle', delay: d + 0.11, fx: f });
  }

  // Thao tác thay đạn theo từng loại súng; ms = thời gian thay đạn (ms) để dàn nhịp.
  reload(ms, id = 'rifle') {
    if (!this.ctx) return;
    if (VARIANT[id]) id = VARIANT[id].base;
    const T = ms * 0.001;
    const f = this.selfFx('gun');
    const click = (t, fr = 2200) => this.burst({ dur: 0.02, freq: fr, gain: 0.5, type: 'bandpass', q: 4, delay: t, fx: f });
    const swish = (t, d = 0.12) => this.burst({ dur: d, freq: 1800, gain: 0.12, type: 'bandpass', q: 0.8, delay: t, fx: f });
    const thunk = (t, v = 1) => {
      this.tone({ f0: 180, f1: 70, dur: 0.07, gain: 0.5 * v, delay: t, fx: f });
      this.burst({ dur: 0.04, freq: 1400, gain: 0.35 * v, type: 'bandpass', q: 1.5, delay: t, fx: f });
    };
    if (id === 'shotgun') {
      // Nạp từng viên đạn, kết thúc bằng một nhịp bơm
      const n = 6;
      for (let i = 0; i < n; i++) {
        const t = T * (0.1 + (0.72 * i) / n);
        click(t, 1500 + (i % 2) * 300);
        this.tone({ f0: 900, f1: 600, dur: 0.04, gain: 0.12, type: 'triangle', delay: t + 0.02, fx: f });
      }
      this.clack(T * 0.88, 0.8, 1700);
      this.clack(T * 0.95, 0.8, 1300);
    } else if (id === 'pistol') {
      click(T * 0.12);
      swish(T * 0.2, 0.1);
      thunk(T * 0.52, 0.8);
      click(T * 0.6, 1900);
      this.clack(T * 0.82, 0.7, 2000);
      this.clack(T * 0.9, 0.7, 1500);
    } else {
      click(T * 0.1);
      swish(T * 0.16);
      thunk(T * 0.5);
      click(T * 0.58, 1800);
      swish(T * 0.74, 0.1); // kéo cò khoá nòng
      this.clack(T * 0.8, 0.9, 1900);
      this.clack(T * 0.9, 0.9, 1400);
    }
  }

  empty() {
    if (!this.ctx) return;
    const f = this.selfFx('gun');
    this.burst({ dur: 0.02, freq: 2600, gain: 0.35, type: 'bandpass', q: 4, fx: f });
    this.tone({ f0: 1200, f1: 800, dur: 0.03, gain: 0.15, type: 'square', fx: f });
  }

  // Trúng đạn: thân = tiếng "tạch" thấp, đầu = tiếng "keng" cao hai nhịp, hạ gục = thêm nhịp kết thúc.
  hit(kill, head) {
    const fx = { lp: 0, send: 0, bus: 'ui' };
    if (head) {
      this.tone({ f0: 2600, f1: 1800, dur: 0.06, gain: 0.55, type: 'triangle', fx });
      this.tone({ f0: 3400, f1: 2400, dur: 0.09, gain: 0.45, type: 'triangle', delay: 0.04, fx });
    } else {
      this.tone({ f0: kill ? 1900 : 1400, f1: 1000, dur: 0.07, gain: 0.5, fx });
    }
    if (kill) this.tone({ f0: 1300, f1: 900, dur: 0.1, gain: 0.45, delay: 0.09, fx });
  }

  // Một bước chân theo bề mặt (sf: concrete | metal | grit).
  footstep(sf, vol, pan, fx) {
    const f = { ...(fx || {}), bus: 'steps' };
    const r = 0.85 + Math.random() * 0.3;
    if (sf === 'metal') {
      this.burst({ dur: 0.07, freq: 1600 * r, gain: 0.3, vol, pan, type: 'bandpass', q: 1.5, fx: f });
      this.tone({ f0: 420 * r, f1: 380 * r, dur: 0.14, gain: 0.08, vol, pan, type: 'triangle', fx: f });
      this.tone({ f0: 760 * r, f1: 700 * r, dur: 0.1, gain: 0.05, vol, pan, type: 'triangle', fx: f });
    } else if (sf === 'grit') {
      for (let i = 0; i < 3; i++) this.burst({ dur: 0.03, freq: 2200 * r, gain: 0.12, vol, pan, delay: i * 0.02, fx: f });
      this.tone({ f0: 100 * r, f1: 60, dur: 0.06, gain: 0.1, vol, pan, fx: f });
    } else {
      this.burst({ dur: 0.06, freq: 700 * r, gain: 0.34, vol, pan, fx: f });
      this.tone({ f0: 95 * r, f1: 60, dur: 0.06, gain: 0.14, vol, pan, fx: f });
    }
  }

  // Bước chân của người khác: nhỏ dần theo khoảng cách, lệch trái/phải theo hướng.
  stepAt(dx, dz, listenerYaw) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastStepAt < 0.035 && this.activeVoices > 14) return;
    this.lastStepAt = now;
    const s = this.spatial(dx, dz, listenerYaw, 28, 1.6, 'steps');
    const vol = s.vol * 0.8;
    if (vol < 0.03) return;
    const ax = this.lx + dx;
    const az = this.lz + dz;
    const sf = Math.abs(ax) > 25 || Math.abs(az) > 24.5 ? 'grit' : 'concrete';
    this.footstep(sf, vol, s.pan, s.fx);
  }

  hurt() {
    const fx = { lp: 0, send: 0, bus: 'ui' };
    this.tone({ f0: 120, f1: 55, dur: 0.18, gain: 0.8, fx });
    this.burst({ dur: 0.15, freq: 500, gain: 0.5, fx });
  }

  // Bước chân của chính mình, theo bề mặt đang đứng.
  step() {
    if (!this.ctx) return;
    this.footstep(surfaceAt(this.lx, this.ly, this.lz), 0.38, 0, this.selfFx('steps'));
  }

  // Vào/ra ống ngắm: tiếng lẫy nhẹ.
  scope(on) {
    const fx = this.selfFx('ui');
    this.burst({ dur: 0.03, freq: on ? 2400 : 1800, gain: 0.25, type: 'bandpass', q: 4, fx });
    this.tone({ f0: on ? 600 : 420, f1: on ? 420 : 300, dur: 0.05, gain: 0.08, type: 'triangle', fx });
  }

  // Công tắc đèn pin (nút P): tiếng tách cơ học gọn sắc.
  flashlight(on) {
    if (!this.ctx) return;
    const fx = this.selfFx('ui');
    this.burst({ dur: 0.022, freq: on ? 3200 : 2400, gain: 0.32, type: 'bandpass', q: 4.5, fx });
    this.tone({ f0: on ? 1450 : 980, f1: on ? 2100 : 620, dur: 0.032, gain: 0.14, type: 'triangle', fx });
  }

  // Công tắc đèn tường phòng: tiếng bật/tắt cạch chắc.
  lightSwitch(on) {
    if (!this.ctx) return;
    const fx = this.selfFx('env');
    this.burst({ dur: 0.026, freq: on ? 2100 : 1650, gain: 0.38, type: 'bandpass', q: 3.5, fx });
    this.tone({ f0: on ? 540 : 420, f1: on ? 760 : 280, dur: 0.04, gain: 0.16, type: 'triangle', fx });
  }

  // Mua đồ: tiếng "ting" hai nhịp.
  buy() {
    const fx = { lp: 0, send: 0, bus: 'ui' };
    this.tone({ f0: 1200, f1: 1200, dur: 0.08, gain: 0.3, type: 'triangle', fx });
    this.tone({ f0: 1800, f1: 1800, dur: 0.12, gain: 0.3, type: 'triangle', delay: 0.07, fx });
  }

  // Nhận thưởng cuối vòng.
  reward() {
    const fx = { lp: 0, send: 0, bus: 'ui' };
    for (let i = 0; i < 3; i++) this.tone({ f0: 900 + i * 300, f1: 900 + i * 300, dur: 0.1, gain: 0.25, type: 'triangle', delay: i * 0.08, fx });
  }

  // Âm báo thắng / thua vòng đấu.
  roundCue(win) {
    if (!this.ctx) return;
    const fx = { lp: 0, send: 0.15, bus: 'ui' };
    const notes = win ? [523, 659, 784] : [392, 349, 294];
    notes.forEach((f, i) => {
      this.tone({ f0: f, f1: f, dur: 0.18, gain: 0.22, type: 'triangle', delay: i * 0.09, fx });
    });
  }

  // Ném lựu đạn: tiếng vút nhẹ (bản thân ném thêm tiếng tháo chốt).
  throwNade(own) {
    const fx = this.selfFx('gun');
    if (own) this.burst({ dur: 0.02, freq: 2600, gain: 0.4, type: 'bandpass', q: 5, fx });
    this.burst({ dur: 0.2, freq: 1200, gain: 0.12, type: 'bandpass', q: 0.6, delay: own ? 0.05 : 0, fx });
  }

  // Lựu đạn nổ: tiếng nổ sâu, vang mạnh, nhỏ dần theo khoảng cách, bị chặn khi khác phòng.
  boom(dx, dz, yaw) {
    if (!this.ctx) return;
    const s = this.spatial(dx, dz, yaw, 90, 1.2, 'gun');
    const vol = Math.max(0.08, s.vol) * 1.2;
    const fx = { ...s.fx, send: 1.0, bus: 'gun' };
    this.burst({ dur: 0.06, freq: 2000, gain: 1.0, vol, pan: s.pan, type: 'highpass', fx });
    this.burst({ dur: 0.45, freq: 900, gain: 1.2, vol, pan: s.pan, fx });
    this.tone({ f0: 90, f1: 22, dur: 0.6, gain: 1.4, vol, pan: s.pan, fx });
    this.burst({ dur: 1.1, freq: 380, gain: 0.35, vol, pan: s.pan, delay: 0.05, fx });
  }

  // Bom khói bung: tiếng xì kéo dài.
  smokePop(dx, dz, yaw) {
    if (!this.ctx) return;
    const s = this.spatial(dx, dz, yaw, 50, 1.3, 'gun');
    if (s.vol < 0.03) return;
    this.tone({ f0: 160, f1: 90, dur: 0.12, gain: 0.5, vol: s.vol, pan: s.pan, fx: s.fx });
    this.burst({ dur: 1.6, freq: 3000, gain: 0.22, vol: s.vol, pan: s.pan, type: 'highpass', fx: s.fx });
  }

  // Tiếng bíp C4 (hỗ trợ phát định hướng không gian hoặc UI).
  bombBeep(dx, dz, yaw, urgent = false) {
    if (!this.ctx) return;
    if (dx === undefined || dz === undefined || yaw === undefined) {
      this.tone({ f0: urgent ? 1960 : 1480, f1: urgent ? 1960 : 1480, dur: urgent ? 0.055 : 0.08, gain: 0.24, type: 'sine', fx: { lp: 0, send: 0.1, bus: 'ui' } });
      return;
    }
    const s = this.spatial(dx, dz, yaw, 55, 1.25, 'env');
    if (s.vol < 0.025) return;
    this.tone({ f0: urgent ? 1960 : 1480, f1: urgent ? 1960 : 1480, dur: urgent ? 0.055 : 0.08, gain: 0.32, vol: s.vol, pan: s.pan, type: 'sine', fx: s.fx });
  }

  beep(freq = 880, dur = 0.12) {
    this.tone({ f0: freq, f1: freq, dur, gain: 0.35, type: 'triangle', fx: { lp: 0, send: 0, bus: 'ui' } });
  }

  dogBark(dx, dz, yaw) {
    if (!this.ctx) return;
    const s = this.spatial(dx, dz, yaw, 36, 1.5, 'env');
    if (s.vol < 0.03) return;
    this.tone({ f0: 210, f1: 340, dur: 0.06, gain: 0.24, vol: s.vol, pan: s.pan, type: 'sawtooth', fx: s.fx });
    this.tone({ f0: 320, f1: 165, dur: 0.08, gain: 0.22, vol: s.vol, pan: s.pan, delay: 0.055, type: 'triangle', fx: s.fx });
  }

  dogYelp(dx, dz, yaw) {
    if (!this.ctx) return;
    const s = this.spatial(dx, dz, yaw, 40, 1.4, 'env');
    if (s.vol < 0.03) return;
    this.tone({ f0: 680, f1: 240, dur: 0.18, gain: 0.28, vol: s.vol, pan: s.pan, type: 'triangle', fx: s.fx });
  }

  catMeow(dx, dz, yaw) {
    if (!this.ctx) return;
    const s = this.spatial(dx, dz, yaw, 38, 1.4, 'env');
    if (s.vol < 0.03) return;
    this.tone({ f0: 980, f1: 540, dur: 0.16, gain: 0.26, vol: s.vol, pan: s.pan, type: 'sawtooth', fx: s.fx });
  }

  chickenCluck(dx, dz, yaw, panic = false) {
    if (!this.ctx) return;
    const s = this.spatial(dx, dz, yaw, 36, 1.4, 'env');
    if (s.vol < 0.03) return;
    if (panic) {
      this.tone({ f0: 560, f1: 880, dur: 0.06, gain: 0.2, vol: s.vol, pan: s.pan, type: 'triangle', fx: s.fx });
      this.tone({ f0: 820, f1: 480, dur: 0.08, gain: 0.18, vol: s.vol, pan: s.pan, delay: 0.07, type: 'sawtooth', fx: s.fx });
    } else {
      this.tone({ f0: 960, f1: 420, dur: 0.16, gain: 0.26, vol: s.vol, pan: s.pan, type: 'sawtooth', fx: s.fx });
      this.burst({ dur: 0.09, freq: 2400, gain: 0.14, vol: s.vol, pan: s.pan, type: 'bandpass', q: 1.4, fx: s.fx });
    }
  }

  waterSplash(dx, dz, yaw) {
    if (!this.ctx) return;
    const s = this.spatial(dx, dz, yaw, 42, 1.4, 'env');
    if (s.vol < 0.03) return;
    this.burst({ dur: 0.22, freq: 1400, gain: 0.28, vol: s.vol, pan: s.pan, type: 'bandpass', q: 1.1, fx: s.fx });
    this.tone({ f0: 220, f1: 95, dur: 0.11, gain: 0.22, vol: s.vol, pan: s.pan, type: 'sine', fx: s.fx });
  }

  civilianGasp(dx, dz, yaw, panic = false) {
    if (!this.ctx) return;
    const s = this.spatial(dx, dz, yaw, 40, 1.4, 'env');
    if (s.vol < 0.03) return;
    if (panic) {
      this.tone({ f0: 420, f1: 590, dur: 0.14, gain: 0.2, vol: s.vol, pan: s.pan, type: 'triangle', fx: s.fx });
    } else {
      this.tone({ f0: 320, f1: 140, dur: 0.18, gain: 0.24, vol: s.vol, pan: s.pan, type: 'triangle', fx: s.fx });
    }
  }

  propBreak(kind, dx, dz, yaw) {
    if (!this.ctx) return;
    const s = this.spatial(dx, dz, yaw, 42, 1.4, 'env');
    if (s.vol < 0.03) return;
    if (kind === 'bottle' || kind === 'lantern') {
      this.burst({ dur: 0.12, freq: 3800, gain: 0.32, vol: s.vol, pan: s.pan, type: 'highpass', fx: s.fx });
      this.tone({ f0: 2650, f1: 1950, dur: 0.09, gain: 0.22, vol: s.vol, pan: s.pan, type: 'triangle', fx: s.fx });
      this.tone({ f0: 3600, f1: 2800, dur: 0.07, gain: 0.18, vol: s.vol, pan: s.pan, delay: 0.03, type: 'triangle', fx: s.fx });
    } else if (kind === 'pot' || kind === 'vase') {
      this.burst({ dur: 0.14, freq: 1500, gain: 0.34, vol: s.vol, pan: s.pan, type: 'bandpass', q: 1.5, fx: s.fx });
      this.tone({ f0: 780, f1: 310, dur: 0.1, gain: 0.24, vol: s.vol, pan: s.pan, type: 'triangle', fx: s.fx });
    } else if (kind === 'melon' || kind === 'coconut') {
      this.burst({ dur: 0.1, freq: 950, gain: 0.26, vol: s.vol, pan: s.pan, type: 'bandpass', q: 1.2, fx: s.fx });
      this.tone({ f0: 260, f1: 95, dur: 0.11, gain: 0.26, vol: s.vol, pan: s.pan, type: 'sine', fx: s.fx });
    } else {
      this.burst({ dur: 0.15, freq: 720, gain: 0.34, vol: s.vol, pan: s.pan, type: 'bandpass', q: 1.0, fx: s.fx });
      this.tone({ f0: 190, f1: 85, dur: 0.1, gain: 0.25, vol: s.vol, pan: s.pan, type: 'triangle', fx: s.fx });
    }
  }
}
