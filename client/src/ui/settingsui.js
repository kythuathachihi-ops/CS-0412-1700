// Màn hình Cài đặt 5 tab: Đồ họa · Hiển thị · Phím điều khiển · Âm thanh · Tâm ngắm & Điều khiển.
import * as GS from '../gfx/settings.js';
import { DEFAULT_HUD_CFG, sanitizeHudConfig } from './hudConfig.js';

const $ = (id) => document.getElementById(id);

export class SettingsPanel {
  constructor({
    getSettings,
    onApply,
    getDisplay,
    getAutoEff,
    getHudCfg = null,
    onHudChange = null,
    onResetHud = null,
    onReplayOnboarding = null,
    onDownloadDiagnostics = null,
  }) {
    this.getSettings = getSettings;
    this.onApply = onApply;
    this.getDisplay = getDisplay;
    this.getAutoEff = getAutoEff;
    this.getHudCfg = getHudCfg || (() => sanitizeHudConfig(DEFAULT_HUD_CFG));
    this.onHudChange = onHudChange || (() => {});
    this.onResetHud = onResetHud || (() => {});
    this.onReplayOnboarding = onReplayOnboarding || (() => {});
    this.onDownloadDiagnostics = onDownloadDiagnostics || (() => {});

    this.e = {
      modal: $('gfxModal'),
      mode: $('gDisplayMode'), res: $('gResolution'), fps: $('gFps'), vsync: $('gVsync'),
      vsyncNote: $('gVsyncNote'), preset: $('gPreset'), scale: $('gScale'), scaleVal: $('gScaleVal'), scaleNote: $('gScaleNote'),
      shadow: $('gShadow'), texture: $('gTexture'), ao: $('gAo'), post: $('gPost'), fx: $('gFx'), showFps: $('gShowFps'),
      info: $('gInfo'), warn: $('gWarn'), apply: $('gApply'), revert: $('gRevert'), close: $('gClose'),
      tabGfx: $('tabGfx'), tabDisplay: $('tabDisplay'), tabSkins: $('tabSkins'), tabKeys: $('tabKeys'), tabAudio: $('tabAudio'), tabCrosshair: $('tabCrosshair'),
      tabBtnGfx: $('tabBtnGfx'), tabBtnDisplay: $('tabBtnDisplay'), tabBtnSkins: $('tabBtnSkins'), tabBtnKeys: $('tabBtnKeys'),
      tabBtnAudio: $('tabBtnAudio'), tabBtnCrosshair: $('tabBtnCrosshair'),
      kClose: $('kClose'), sClose: $('sClose'),
      // Display tab
      hSharp: $('hSharp'), hSharpVal: $('hSharpVal'),
      hScale: $('hScale'), hScaleVal: $('hScaleVal'),
      hOpacity: $('hOpacity'), hOpacityVal: $('hOpacityVal'),
      hRadar: $('hRadar'), hRadarVal: $('hRadarVal'),
      hColorblind: $('hColorblind'),
      dClose: $('dClose'),
      // Audio tab
      hMasterVol: $('hMasterVol'), hMasterVolVal: $('hMasterVolVal'),
      hGunVol: $('hGunVol'), hGunVolVal: $('hGunVolVal'),
      hStepsVol: $('hStepsVol'), hStepsVolVal: $('hStepsVolVal'),
      hEnvVol: $('hEnvVol'), hEnvVolVal: $('hEnvVolVal'),
      hUiVol: $('hUiVol'), hUiVolVal: $('hUiVolVal'),
      aClose: $('aClose'),
      // Crosshair & Controls tab
      xhPreview: $('xhPreview'),
      hXhStyle: $('hXhStyle'), hXhColor: $('hXhColor'),
      hXhSize: $('hXhSize'), hXhSizeVal: $('hXhSizeVal'),
      hXhThick: $('hXhThick'), hXhThickVal: $('hXhThickVal'),
      hXhGap: $('hXhGap'), hXhGapVal: $('hXhGapVal'),
      hXhDot: $('hXhDot'), hXhOutline: $('hXhOutline'), hXhDyn: $('hXhDyn'),
      hAdsMul: $('hAdsMul'), hAdsMulVal: $('hAdsMulVal'),
      hInvertY: $('hInvertY'), hControlPreset: $('hControlPreset'),
      hReset: $('hReset'), hReplayOnboarding: $('hReplayOnboarding'), hDownloadDiag: $('hDownloadDiag'),
      cClose: $('cClose'),
    };
    this.onTab = null;
    this.activeTab = 'gfx';
    this.draft = GS.sanitize(null);
    this._wire();
  }

  _wire() {
    const e = this.e;
    const direct = (key, conv) => (ev) => {
      this.draft = GS.sanitize({ ...this.draft, [key]: conv(ev.target) });
      this.render();
    };
    e.mode.addEventListener('change', direct('displayMode', (t) => t.value));
    e.res.addEventListener('change', direct('resolution', (t) => t.value));
    e.fps.addEventListener('change', direct('fpsLimit', (t) => Number(t.value)));
    e.vsync.addEventListener('change', direct('vsync', (t) => t.checked));
    e.showFps.addEventListener('change', direct('showFps', (t) => t.checked));
    e.preset.addEventListener('change', () => {
      const name = e.preset.value;
      if (name === 'auto') this.draft = GS.sanitize({ ...this.draft, preset: 'auto' });
      else if (name === 'custom') this.draft = GS.sanitize({ ...this.draft, preset: 'custom' });
      else this.draft = GS.withPreset(this.draft, name);
      this.render();
    });
    const detail = (key, ctl) => ctl.addEventListener('input', () => {
      let base = this.draft;
      if (base.preset === 'auto' && this.getAutoEff) {
        const a = this.getAutoEff();
        base = { ...base, shadow: a.shadow, ao: a.ao, post: a.post, effects: a.fx };
      }
      this.draft = GS.withDetail(base, key, Number(ctl.value));
      this.render();
    });
    detail('renderScale', e.scale);
    detail('shadow', e.shadow);
    detail('texture', e.texture);
    detail('ao', e.ao);
    detail('post', e.post);
    detail('effects', e.fx);

    e.apply.addEventListener('click', async () => {
      e.apply.disabled = true;
      try {
        await this.onApply(this.draft);
      } finally {
        e.apply.disabled = false;
      }
      this.draft = GS.sanitize(this.getSettings());
      this.render();
    });
    e.revert.addEventListener('click', () => {
      this.draft = GS.sanitize(this.getSettings());
      this.render();
    });

    for (const cBtn of [e.close, e.kClose, e.dClose, e.aClose, e.cClose, e.sClose]) {
      if (cBtn) cBtn.addEventListener('click', () => this.close());
    }
    e.tabBtnGfx.addEventListener('click', () => this.setTab('gfx'));
    e.tabBtnKeys.addEventListener('click', () => this.setTab('keys'));
    if (e.tabBtnDisplay) e.tabBtnDisplay.addEventListener('click', () => this.setTab('display'));
    if (e.tabBtnSkins) e.tabBtnSkins.addEventListener('click', () => this.setTab('skins'));
    if (e.tabBtnAudio) e.tabBtnAudio.addEventListener('click', () => this.setTab('audio'));
    if (e.tabBtnCrosshair) e.tabBtnCrosshair.addEventListener('click', () => this.setTab('crosshair'));

    const updateHud = (key, val) => {
      this.onHudChange({ [key]: val });
      this.renderHudControls();
    };
    const bindRange = (el, key, parse = (v) => Number(v)) => {
      if (el) el.addEventListener('input', () => updateHud(key, parse(el.value)));
    };
    const bindCheck = (el, key) => {
      if (el) el.addEventListener('change', () => updateHud(key, !!el.checked));
    };
    const bindSelect = (el, key) => {
      if (el) el.addEventListener('change', () => updateHud(key, el.value));
    };

    bindRange(e.hSharp, 'sharpness');
    bindRange(e.hScale, 'hudScale');
    bindRange(e.hOpacity, 'hudOpacity');
    bindRange(e.hRadar, 'radarSize');
    bindCheck(e.hColorblind, 'colorblind');

    bindRange(e.hMasterVol, 'masterVol');
    bindRange(e.hGunVol, 'gunVol');
    bindRange(e.hStepsVol, 'stepsVol');
    bindRange(e.hEnvVol, 'envVol');
    bindRange(e.hUiVol, 'uiVol');

    bindSelect(e.hXhStyle, 'crosshairStyle');
    if (e.hXhColor) e.hXhColor.addEventListener('input', () => updateHud('crosshairColor', e.hXhColor.value));
    bindRange(e.hXhSize, 'crosshairSize');
    bindRange(e.hXhThick, 'crosshairThickness');
    bindRange(e.hXhGap, 'crosshairGap');
    bindCheck(e.hXhDot, 'crosshairDot');
    bindCheck(e.hXhOutline, 'crosshairOutline');
    bindCheck(e.hXhDyn, 'crosshairDynamic');
    bindRange(e.hAdsMul, 'adsMul');
    bindCheck(e.hInvertY, 'invertY');
    bindSelect(e.hControlPreset, 'controlPreset');

    if (e.hReset) {
      e.hReset.addEventListener('click', () => {
        this.onResetHud();
        this.renderHudControls();
      });
    }
    if (e.hReplayOnboarding) {
      e.hReplayOnboarding.addEventListener('click', () => {
        this.onReplayOnboarding();
        this.close();
      });
    }
    if (e.hDownloadDiag) {
      e.hDownloadDiag.addEventListener('click', () => this.onDownloadDiagnostics());
    }
  }

  setTab(name) {
    const e = this.e;
    const valid = ['gfx', 'display', 'skins', 'keys', 'audio', 'crosshair'];
    const active = valid.includes(name) ? name : 'gfx';
    this.activeTab = active;

    const map = [
      ['gfx', e.tabGfx, e.tabBtnGfx],
      ['display', e.tabDisplay, e.tabBtnDisplay],
      ['skins', e.tabSkins, e.tabBtnSkins],
      ['keys', e.tabKeys, e.tabBtnKeys],
      ['audio', e.tabAudio, e.tabBtnAudio],
      ['crosshair', e.tabCrosshair, e.tabBtnCrosshair],
    ];
    for (const [id, pane, btn] of map) {
      const on = id === active;
      if (pane) pane.classList.toggle('hidden', !on);
      if (btn) btn.classList.toggle('active', on);
    }
    if (active === 'display' || active === 'audio' || active === 'crosshair') {
      this.renderHudControls();
    }
    if (this.onTab) this.onTab(active);
  }

  open(tab = 'gfx') {
    this.draft = GS.sanitize(this.getSettings());
    this.e.modal.classList.remove('hidden');
    this.setTab(tab);
    this.render();
    this.renderHudControls();
  }

  close() {
    this.e.modal.classList.add('hidden');
    if (this.onTab) this.onTab('closed');
  }

  get isOpen() {
    return !this.e.modal.classList.contains('hidden');
  }

  renderHudControls() {
    const e = this.e;
    const c = sanitizeHudConfig(this.getHudCfg());
    if (e.hSharp) e.hSharp.value = String(c.sharpness);
    if (e.hSharpVal) e.hSharpVal.textContent = `${Math.round(c.sharpness * 100)}%`;
    if (e.hScale) e.hScale.value = String(c.hudScale);
    if (e.hScaleVal) e.hScaleVal.textContent = `${Math.round(c.hudScale * 100)}%`;
    if (e.hOpacity) e.hOpacity.value = String(c.hudOpacity);
    if (e.hOpacityVal) e.hOpacityVal.textContent = `${Math.round(c.hudOpacity * 100)}%`;
    if (e.hRadar) e.hRadar.value = String(c.radarSize);
    if (e.hRadarVal) e.hRadarVal.textContent = `${c.radarSize} px`;
    if (e.hColorblind) e.hColorblind.checked = !!c.colorblind;

    const setVol = (sl, lb, v) => {
      if (sl) sl.value = String(v);
      if (lb) lb.textContent = `${Math.round(v * 100)}%`;
    };
    setVol(e.hMasterVol, e.hMasterVolVal, c.masterVol);
    setVol(e.hGunVol, e.hGunVolVal, c.gunVol);
    setVol(e.hStepsVol, e.hStepsVolVal, c.stepsVol);
    setVol(e.hEnvVol, e.hEnvVolVal, c.envVol);
    setVol(e.hUiVol, e.hUiVolVal, c.uiVol);

    if (e.hXhStyle) e.hXhStyle.value = c.crosshairStyle;
    if (e.hXhColor) e.hXhColor.value = c.crosshairColor;
    if (e.hXhSize) e.hXhSize.value = String(c.crosshairSize);
    if (e.hXhSizeVal) e.hXhSizeVal.textContent = `${c.crosshairSize} px`;
    if (e.hXhThick) e.hXhThick.value = String(c.crosshairThickness);
    if (e.hXhThickVal) e.hXhThickVal.textContent = `${c.crosshairThickness} px`;
    if (e.hXhGap) e.hXhGap.value = String(c.crosshairGap);
    if (e.hXhGapVal) e.hXhGapVal.textContent = `${c.crosshairGap} px`;
    if (e.hXhDot) e.hXhDot.checked = !!c.crosshairDot;
    if (e.hXhOutline) e.hXhOutline.checked = !!c.crosshairOutline;
    if (e.hXhDyn) e.hXhDyn.checked = !!c.crosshairDynamic;
    if (e.hAdsMul) e.hAdsMul.value = String(c.adsMul);
    if (e.hAdsMulVal) e.hAdsMulVal.textContent = `${c.adsMul.toFixed(2)}×`;
    if (e.hInvertY) e.hInvertY.checked = !!c.invertY;
    if (e.hControlPreset) e.hControlPreset.value = c.controlPreset;

    this._drawCrosshairPreview(c);
  }

  _drawCrosshairPreview(c) {
    const cv = this.e.xhPreview;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;
    const w = cv.width;
    const h = cv.height;
    ctx.clearRect(0, 0, w, h);

    // Nền thử độ tương phản (sáng + tối)
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#1e293b');
    g.addColorStop(0.5, '#334155');
    g.addColorStop(1, '#0f172a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h / 2;
    const col = c.crosshairColor || '#6eff82';
    const len = c.crosshairSize;
    const thick = c.crosshairThickness;
    const gap = c.crosshairGap;

    const drawRect = (x, y, rw, rh) => {
      if (c.crosshairOutline) {
        ctx.fillStyle = 'rgba(0,0,0,0.9)';
        ctx.fillRect(x - 1, y - 1, rw + 2, rh + 2);
      }
      ctx.fillStyle = col;
      ctx.fillRect(x, y, rw, rh);
    };

    if (c.crosshairStyle === 'classic' || c.crosshairStyle === 't') {
      if (c.crosshairStyle !== 't') drawRect(cx - thick / 2, cy - gap - len, thick, len);
      drawRect(cx - thick / 2, cy + gap, thick, len);
      drawRect(cx - gap - len, cy - thick / 2, len, thick);
      drawRect(cx + gap, cy - thick / 2, len, thick);
    } else if (c.crosshairStyle === 'circle') {
      const r = gap + len * 0.7;
      if (c.crosshairOutline) {
        ctx.strokeStyle = 'rgba(0,0,0,0.9)';
        ctx.lineWidth = thick + 2;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.strokeStyle = col;
      ctx.lineWidth = thick;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (c.crosshairDot || c.crosshairStyle === 'dot') {
      const d = Math.max(2, thick + 1);
      drawRect(cx - d / 2, cy - d / 2, d, d);
    }
  }

  render() {
    const e = this.e;
    const d = this.draft;
    const disp = this.getDisplay();
    const isAuto = d.preset === 'auto';
    const shown = isAuto && this.getAutoEff ? { ...d, ...this._autoDetail() } : d;

    e.mode.value = d.displayMode;
    const opts = GS.resolutionOptions(disp.width * 1, disp.height * 1);
    const want = d.resolution;
    e.res.innerHTML = '';
    for (const o of opts) {
      const op = document.createElement('option');
      op.value = o;
      op.textContent = o === 'native' ? `Theo màn hình (${disp.width}×${disp.height})` : o.replace('x', '×');
      e.res.appendChild(op);
    }
    e.res.value = opts.includes(want) ? want : 'native';
    const canRes = d.displayMode === 'windowed' && disp.hasHost;
    e.res.disabled = !canRes;
    e.res.title = canRes ? '' : 'Ở chế độ toàn màn hình game dùng độ phân giải gốc của màn hình; hãy giảm Render Scale để nhẹ hơn.';

    e.fps.value = String(d.fpsLimit);
    e.vsync.checked = d.vsync;
    e.vsync.disabled = !disp.hasHost;
    e.vsyncNote.textContent = disp.hasHost ? '(đổi V-Sync cần khởi động lại game)' : '(chỉ có trong bản cài đặt Windows)';
    e.preset.value = d.preset;
    e.scale.value = String(d.renderScale);
    e.scaleVal.textContent = `${d.renderScale}%`;
    const eff = GS.effective(d, 1);
    const cssW = d.displayMode === 'windowed' && GS.parseRes(d.resolution) ? GS.parseRes(d.resolution)[0] : disp.width;
    const cssH = d.displayMode === 'windowed' && GS.parseRes(d.resolution) ? GS.parseRes(d.resolution)[1] : disp.height;
    const [rw, rh] = GS.renderSize(cssW, cssH, disp.scaleFactor || 1, d.renderScale / 100);
    e.scaleNote.textContent = `→ dựng 3D ${rw}×${rh}, HUD luôn nét theo màn hình`;
    e.shadow.value = String(shown.shadow);
    e.texture.value = String(shown.texture);
    e.ao.value = String(shown.ao);
    e.post.value = String(shown.post);
    e.fx.value = String(shown.effects);
    e.showFps.checked = d.showFps;

    const refresh = disp.refreshRate ? `${disp.refreshRate} Hz` : 'không rõ';
    const tgt = GS.targetFps(d, disp.refreshRate);
    e.info.textContent =
      `Tần số quét: ${refresh} · FPS mục tiêu của Auto: ${tgt}` +
      (isAuto ? ' · Auto tự điều chỉnh bóng đổ, AO, hậu kỳ, hiệu ứng và Render Scale; chỉnh tay một mục sẽ chuyển sang Custom.' : '');
    const w = GS.warnings(d, disp);
    e.warn.textContent = w.join(' ');
    void eff;
  }

  _autoDetail() {
    const a = this.getAutoEff();
    return { shadow: a.shadow, ao: a.ao, post: a.post, effects: a.fx };
  }
}
