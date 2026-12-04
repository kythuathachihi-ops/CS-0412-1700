// Cấu hình HUD, tâm ngắm, âm lượng theo kênh và tuỳ biến ngoại trang — lưu cục bộ, an toàn cả khi chạy Node test.

export const CROSSHAIR_STYLES = ['classic', 'dot', 't', 'circle'];
export const WEAPON_FINISHES = [
  { id: 'default', label: 'Tiêu chuẩn', swatch: '#4b5563' },
  { id: 'desert', label: 'Sa mạc', swatch: '#b9935f' },
  { id: 'cobalt', label: 'Coban', swatch: '#2c68b8' },
  { id: 'carbon', label: 'Carbon Đỏ', swatch: '#b93131' },
  { id: 'gold', label: 'Vàng Kim', swatch: '#d1a23f' },
];
export const OPERATOR_VARIANTS = [
  { id: 0, label: 'Đặc nhiệm SWAT / Du kích sa mạc', desc: 'CT: Mũ bảo hộ & kính trán · T: Khăn trùm sa mạc' },
  { id: 1, label: 'GIGN / Chiến binh du kích', desc: 'CT: Kính che mặt & bộ đàm · T: Băng đô tay trần' },
  { id: 2, label: 'GSG-9 / Đặc vụ đô thị', desc: 'CT: Áo rêu & chụp tai · T: Mũ len & túi đeo chéo' },
  { id: 3, label: 'Chỉ huy Beret / Dân quân', desc: 'CT: Mũ nồi Beret · T: Mũ lưỡi trai ngược' },
];

export const DEFAULT_HUD_CFG = Object.freeze({
  crosshairStyle: 'classic',
  crosshairColor: '#6eff82',
  crosshairSize: 9,
  crosshairThickness: 2,
  crosshairGap: 4,
  crosshairDot: false,
  crosshairOutline: true,
  crosshairDynamic: true,
  hudScale: 1.0,
  hudOpacity: 0.85,
  radarSize: 172,
  colorblind: false,
  sharpness: 0.45,
  masterVol: 1.0,
  gunVol: 1.0,
  stepsVol: 1.0,
  envVol: 1.0,
  uiVol: 1.0,
  adsMul: 0.75,
  invertY: false,
  controlPreset: 'balanced',
  operatorVariant: 0,
  weaponFinish: 'default',
  showcaseWeapon: 'rifle',
});

const clamp = (v, lo, hi, fb) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return fb;
  return Math.max(lo, Math.min(hi, n));
};

const VALID_HEX = /^#[0-9a-fA-F]{6}$/;
const VALID_FINISHES = new Set(WEAPON_FINISHES.map((f) => f.id));
const VALID_PRESETS = new Set(['tactical', 'balanced', 'fast']);

export function sanitizeHudConfig(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const d = DEFAULT_HUD_CFG;
  return {
    crosshairStyle: CROSSHAIR_STYLES.includes(src.crosshairStyle) ? src.crosshairStyle : d.crosshairStyle,
    crosshairColor: typeof src.crosshairColor === 'string' && VALID_HEX.test(src.crosshairColor) ? src.crosshairColor : d.crosshairColor,
    crosshairSize: Math.round(clamp(src.crosshairSize, 4, 18, d.crosshairSize)),
    crosshairThickness: Math.round(clamp(src.crosshairThickness, 1, 4, d.crosshairThickness)),
    crosshairGap: Math.round(clamp(src.crosshairGap, 0, 14, d.crosshairGap)),
    crosshairDot: typeof src.crosshairDot === 'boolean' ? src.crosshairDot : d.crosshairDot,
    crosshairOutline: typeof src.crosshairOutline === 'boolean' ? src.crosshairOutline : d.crosshairOutline,
    crosshairDynamic: typeof src.crosshairDynamic === 'boolean' ? src.crosshairDynamic : d.crosshairDynamic,
    hudScale: Math.round(clamp(src.hudScale, 0.8, 1.25, d.hudScale) * 20) / 20,
    hudOpacity: Math.round(clamp(src.hudOpacity, 0.55, 1.0, d.hudOpacity) * 20) / 20,
    radarSize: Math.round(clamp(src.radarSize, 136, 220, d.radarSize)),
    colorblind: typeof src.colorblind === 'boolean' ? src.colorblind : d.colorblind,
    sharpness: Math.round(clamp(src.sharpness, 0, 1, d.sharpness) * 20) / 20,
    masterVol: Math.round(clamp(src.masterVol, 0, 1.5, d.masterVol) * 20) / 20,
    gunVol: Math.round(clamp(src.gunVol, 0, 1.5, d.gunVol) * 20) / 20,
    stepsVol: Math.round(clamp(src.stepsVol, 0, 1.5, d.stepsVol) * 20) / 20,
    envVol: Math.round(clamp(src.envVol, 0, 1.5, d.envVol) * 20) / 20,
    uiVol: Math.round(clamp(src.uiVol, 0, 1.5, d.uiVol) * 20) / 20,
    adsMul: Math.round(clamp(src.adsMul, 0.3, 1.2, d.adsMul) * 20) / 20,
    invertY: typeof src.invertY === 'boolean' ? src.invertY : d.invertY,
    controlPreset: VALID_PRESETS.has(src.controlPreset) ? src.controlPreset : d.controlPreset,
    operatorVariant: [0, 1, 2, 3].includes(Number(src.operatorVariant)) ? Number(src.operatorVariant) : d.operatorVariant,
    weaponFinish: VALID_FINISHES.has(src.weaponFinish) ? src.weaponFinish : d.weaponFinish,
    showcaseWeapon: typeof src.showcaseWeapon === 'string' && /^[a-z0-9_]{2,16}$/i.test(src.showcaseWeapon) ? src.showcaseWeapon : d.showcaseWeapon,
  };
}

export function loadHudConfig(storage) {
  try {
    if (storage && typeof storage.get === 'function') {
      const raw = storage.get('hudcfg', '');
      if (raw) return sanitizeHudConfig(JSON.parse(raw));
    } else if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem('hachihi.hudcfg');
      if (raw) return sanitizeHudConfig(JSON.parse(raw));
    }
  } catch { /* fallback to default */ }
  return sanitizeHudConfig(null);
}

export function saveHudConfig(cfg, storage) {
  const clean = sanitizeHudConfig(cfg);
  try {
    const str = JSON.stringify(clean);
    if (storage && typeof storage.set === 'function') storage.set('hudcfg', str);
    else if (typeof localStorage !== 'undefined') localStorage.setItem('hachihi.hudcfg', str);
  } catch { /* ignore storage quota errors */ }
  return clean;
}

export function applyHudConfig(cfg, { audio, vm, radar, world } = {}) {
  const c = sanitizeHudConfig(cfg);
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.style.setProperty('--xh-color', c.crosshairColor);
    root.style.setProperty('--xh-len', `${c.crosshairSize}px`);
    root.style.setProperty('--xh-thick', `${c.crosshairThickness}px`);
    root.style.setProperty('--xh-base-gap', `${c.crosshairGap}px`);
    root.style.setProperty('--xh-outline', c.crosshairOutline ? '0 0 2px #000, 0 0 1px #000' : 'none');
    root.style.setProperty('--hud-scale', String(c.hudScale));
    root.style.setProperty('--hud-opacity', String(c.hudOpacity));
    root.style.setProperty('--radar-size', `${c.radarSize}px`);
    document.body.classList.toggle('colorblind', !!c.colorblind);

    const xh = document.getElementById('crosshair');
    if (xh) {
      xh.classList.remove('xh-style-classic', 'xh-style-dot', 'xh-style-t', 'xh-style-circle', 'xh-dot', 'xh-no-outline');
      xh.classList.add(`xh-style-${c.crosshairStyle}`);
      if (c.crosshairDot || c.crosshairStyle === 'dot') xh.classList.add('xh-dot');
      if (!c.crosshairOutline) xh.classList.add('xh-no-outline');
    }
    const rWrap = document.getElementById('radar-wrap');
    const rCanvas = document.getElementById('radar');
    if (rWrap) rWrap.style.width = `${c.radarSize}px`;
    if (rCanvas) {
      rCanvas.style.width = `${c.radarSize}px`;
      rCanvas.style.height = `${c.radarSize}px`;
    }
  }
  if (audio && typeof audio.setChannels === 'function') {
    audio.setChannels({
      master: c.masterVol,
      gun: c.gunVol,
      steps: c.stepsVol,
      env: c.envVol,
      ui: c.uiVol,
    });
  }
  if (vm && typeof vm.setFinish === 'function') {
    vm.setFinish(c.weaponFinish);
  }
  if (radar && typeof radar.setPalette === 'function') {
    radar.setPalette(c.colorblind ? { A: '#f97316', B: '#38bdf8' } : null);
  }
  if (world && typeof world.setSharpness === 'function') {
    world.setSharpness(c.sharpness);
  }
  return c;
}
