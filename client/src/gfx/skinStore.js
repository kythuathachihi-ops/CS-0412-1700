// Quản lý skin & trang phục nhân vật từ thư mục assets/skins/, file tải về (.json / ảnh texture) và bộ mặc định CS gốc.
// An toàn để chạy trong cả trình duyệt, Electron và Node test.

export const SKIN_STORAGE_KEY = 'hachihi.skins.v1';

export const CAMO_PATTERNS = [
  { id: 'solid_tactical', label: 'Vải trơn chiến thuật (CS Classic)' },
  { id: 'solid', label: 'Vải trơn đồng màu' },
  { id: 'classic_t', label: 'Vải dã chiến (T Classic)' },
  { id: 'woodland', label: 'Rằn ri Woodland (CS:CZ)' },
  { id: 'urban_digital', label: 'Rằn ri đô thị (SWAT)' },
  { id: 'desert', label: 'Rằn ri sa mạc' },
  { id: 'arctic', label: 'Ngụy trang tuyết' },
  { id: 'tiger_stripe', label: 'Rằn ri rừng rậm' },
];

export const HEADGEAR_MODES = [
  { id: 'helmet_goggles', label: 'Mũ bảo hộ + Kính chiến thuật' },
  { id: 'beret_headset', label: 'Mũ nồi (Beret) + Tai nghe chỉ huy' },
  { id: 'balaclava_cap', label: 'Mũ lưỡi trai + Trùm đầu kín' },
];

export const FACE_MODES = [
  { id: 'balaclava', label: 'Trùm đầu hở mắt (Balaclava CS)' },
  { id: 'goggles', label: 'Mặt hở (đeo kính)' },
  { id: 'open', label: 'Mặt hở hoàn toàn' },
];

export const PATCH_STYLES = [
  { id: 'cs_crest', label: 'Phù hiệu đặc nhiệm CS' },
  { id: 'swat_shield', label: 'Phù hiệu khiên SWAT' },
  { id: 'none', label: 'Không phù hiệu' },
];

export const MODEL_MODES = [
  { id: 'cs_classic', label: 'CS Cổ điển (Khuyên dùng)' },
  { id: 'glb_mannequin', label: 'Model Mannequin GLB' },
];

const VALID_CAMOS = new Set(CAMO_PATTERNS.map((x) => x.id));
const VALID_HEADGEARS = new Set(HEADGEAR_MODES.map((x) => x.id));
const VALID_FACES = new Set(FACE_MODES.map((x) => x.id));
const VALID_PATCHES = new Set(PATCH_STYLES.map((x) => x.id));
const VALID_HEX = /^#[0-9a-fA-F]{6}$/;
const VALID_DATA_URL = /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i;

export const CLASSIC_CS_SKIN = Object.freeze({
  schema: 1,
  id: 'classic-cs',
  name: 'CS Cổ Điển (Mặc định)',
  author: 'AHIHI Classic',
  version: '1.0.0',
  description: 'Phong cách CS gốc: Cảnh sát áo xanh cobalt, giáp đen, mũ bảo hộ + kính chiến thuật, mặt nạ trùm đầu và găng hở ngón.',
  source: 'builtin',
  teams: {
    B: {
      label: 'Cảnh sát (CT Classic)',
      uniform: '#214c8c',
      pants: '#1e4278',
      vest: '#1a1e24',
      pouch: '#242933',
      helmet: '#224c80',
      boot: '#15181e',
      mask: '#181b20',
      glove: '#25282e',
      glass: '#28363c',
      accent: '#2589ff',
      sleeve: '#214c8c',
      camo: 'solid_tactical',
      helmetCamo: 'solid',
      face: 'balaclava',
      headgear: 'helmet_goggles',
      fingerless: true,
      patch: 'cs_crest',
      uniformTexture: '',
      helmetTexture: '',
    },
    A: {
      label: 'Phe Cướp (T Classic)',
      uniform: '#7e7454',
      pants: '#6a6045',
      vest: '#2b2520',
      pouch: '#4a4032',
      helmet: '#26221f',
      boot: '#261d17',
      mask: '#1a1816',
      glove: '#4a3a28',
      glass: '#1e1610',
      accent: '#ff4b36',
      sleeve: '#72684b',
      camo: 'classic_t',
      helmetCamo: 'solid',
      face: 'balaclava',
      headgear: 'helmet_goggles',
      fingerless: true,
      patch: 'none',
      uniformTexture: '',
      helmetTexture: '',
    },
  },
});

const hex = (v, fb) => (typeof v === 'string' && VALID_HEX.test(v.trim()) ? v.trim().toLowerCase() : fb);
const cleanText = (v, fb, max = 64) => {
  if (typeof v !== 'string') return fb;
  const t = v.trim().slice(0, max);
  return t || fb;
};
const cleanId = (v, fb = 'custom-skin') => {
  if (typeof v !== 'string') return fb;
  const s = v.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
  return s || fb;
};
const cleanTexUrl = (v) => {
  if (typeof v !== 'string') return '';
  const t = v.trim();
  if (VALID_DATA_URL.test(t) && t.length <= 1_800_000) return t;
  return '';
};

export function sanitizeTeamConfig(raw, team = 'B', fallback = null) {
  const fb = fallback || CLASSIC_CS_SKIN.teams[team === 'A' ? 'A' : 'B'];
  const src = raw && typeof raw === 'object' ? raw : {};
  const uniform = hex(src.uniform, fb.uniform);
  return {
    label: cleanText(src.label, fb.label, 48),
    uniform,
    pants: hex(src.pants, src.uniform ? uniform : fb.pants),
    vest: hex(src.vest, fb.vest),
    pouch: hex(src.pouch, fb.pouch),
    helmet: hex(src.helmet, fb.helmet),
    boot: hex(src.boot, fb.boot),
    mask: hex(src.mask, fb.mask),
    glove: hex(src.glove, fb.glove),
    glass: hex(src.glass, fb.glass),
    accent: hex(src.accent, fb.accent),
    sleeve: hex(src.sleeve, src.uniform ? uniform : fb.sleeve),
    camo: VALID_CAMOS.has(src.camo) ? src.camo : fb.camo,
    helmetCamo: VALID_CAMOS.has(src.helmetCamo) ? src.helmetCamo : fb.helmetCamo,
    face: VALID_FACES.has(src.face) ? src.face : fb.face,
    headgear: VALID_HEADGEARS.has(src.headgear) ? src.headgear : fb.headgear,
    fingerless: typeof src.fingerless === 'boolean' ? src.fingerless : fb.fingerless,
    patch: VALID_PATCHES.has(src.patch) ? src.patch : fb.patch,
    uniformTexture: cleanTexUrl(src.uniformTexture),
    helmetTexture: cleanTexUrl(src.helmetTexture),
  };
}

export function sanitizeSkin(raw, { source = 'custom', fallbackId = '' } = {}) {
  if (!raw || typeof raw !== 'object') return null;
  const teamsRaw = raw.teams && typeof raw.teams === 'object' ? raw.teams : raw;
  const teamA = teamsRaw.A || teamsRaw.a || raw.teamA || null;
  const teamB = teamsRaw.B || teamsRaw.b || raw.teamB || null;
  // Hỗ trợ gói chỉ định 1 đội (teams.B hoặc trực tiếp các trường màu ở cấp root)
  const singleTeam = !teamA && !teamB && (raw.uniform || raw.helmet || raw.vest) ? raw : null;

  const id = cleanId(raw.id || fallbackId || raw.name || 'custom-skin');
  return {
    schema: 1,
    id,
    name: cleanText(raw.name, id, 56),
    author: cleanText(raw.author, source === 'folder' ? 'AHIHI' : 'Người dùng', 40),
    version: cleanText(raw.version, '1.0.0', 20),
    description: cleanText(raw.description, '', 160),
    source,
    teams: {
      B: sanitizeTeamConfig(teamB || singleTeam, 'B', CLASSIC_CS_SKIN.teams.B),
      A: sanitizeTeamConfig(teamA || singleTeam, 'A', CLASSIC_CS_SKIN.teams.A),
    },
  };
}

export function skinFromImageDataUrl(name, dataUrl, teamTarget = 'both', baseSkin = CLASSIC_CS_SKIN) {
  const cleanUrl = cleanTexUrl(dataUrl);
  if (!cleanUrl) throw new Error('Ảnh texture không hợp lệ hoặc quá lớn (tối đa ~1.3MB).');
  const labelName = cleanText(name, 'Texture tùy chỉnh', 48);
  const id = cleanId(`img-${labelName}-${Date.now().toString(36).slice(-4)}`);
  const baseB = (baseSkin && baseSkin.teams && baseSkin.teams.B) || CLASSIC_CS_SKIN.teams.B;
  const baseA = (baseSkin && baseSkin.teams && baseSkin.teams.A) || CLASSIC_CS_SKIN.teams.A;
  const applyB = teamTarget === 'B' || teamTarget === 'both';
  const applyA = teamTarget === 'A' || teamTarget === 'both';
  return sanitizeSkin({
    schema: 1,
    id,
    name: `Ảnh: ${labelName}`,
    author: 'Nạp từ ảnh',
    version: '1.0.0',
    description: 'Trang phục sử dụng file ảnh họa tiết do người dùng nạp.',
    teams: {
      B: { ...baseB, uniform: applyB ? '#ffffff' : baseB.uniform, sleeve: applyB ? '#ffffff' : baseB.sleeve, pants: applyB ? '#ffffff' : baseB.pants, uniformTexture: applyB ? cleanUrl : baseB.uniformTexture || '' },
      A: { ...baseA, uniform: applyA ? '#ffffff' : baseA.uniform, sleeve: applyA ? '#ffffff' : baseA.sleeve, pants: applyA ? '#ffffff' : baseA.pants, uniformTexture: applyA ? cleanUrl : baseA.uniformTexture || '' },
    },
  }, { source: 'custom' });
}

function defaultSkinsBaseUrl() {
  if (typeof window !== 'undefined' && window.hachihiHost && window.hachihiHost.assets) {
    return 'hasset://pack/skins/';
  }
  return './assets/skins/';
}

export class SkinStore {
  constructor(storage = null) {
    this.storage = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
    this.folderSkins = [sanitizeSkin(CLASSIC_CS_SKIN, { source: 'builtin' })];
    this.customSkins = [];
    this.selection = {
      skinA: CLASSIC_CS_SKIN.id,
      skinB: CLASSIC_CS_SKIN.id,
      modelMode: 'cs_classic',
    };
    this.loadedFolder = false;
    this.folderError = '';
    this.rev = 1;
    this._listeners = new Set();
    this._loadPersisted();
  }

  _readStorage() {
    if (!this.storage) return null;
    try {
      if (typeof this.storage.getItem === 'function') return this.storage.getItem(SKIN_STORAGE_KEY);
      if (typeof this.storage.get === 'function') return this.storage.get('skins.v1', '');
    } catch { /* ignore */ }
    return null;
  }

  _writeStorage(val) {
    if (!this.storage) return;
    try {
      if (typeof this.storage.setItem === 'function') this.storage.setItem(SKIN_STORAGE_KEY, val);
      else if (typeof this.storage.set === 'function') this.storage.set('skins.v1', val);
    } catch { /* ignore quota */ }
  }

  _loadPersisted() {
    const raw = this._readStorage();
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.customSkins)) {
        this.customSkins = parsed.customSkins
          .map((s) => sanitizeSkin(s, { source: 'custom' }))
          .filter(Boolean);
      }
      if (parsed.selection && typeof parsed.selection === 'object') {
        if (typeof parsed.selection.skinA === 'string') this.selection.skinA = parsed.selection.skinA;
        if (typeof parsed.selection.skinB === 'string') this.selection.skinB = parsed.selection.skinB;
        if (parsed.selection.modelMode === 'glb_mannequin' || parsed.selection.modelMode === 'cs_classic') {
          this.selection.modelMode = parsed.selection.modelMode;
        }
      }
    } catch { /* ignore corrupted storage */ }
  }

  _savePersisted() {
    const payload = {
      selection: this.selection,
      customSkins: this.customSkins.map((s) => ({ ...s, source: 'custom' })),
    };
    this._writeStorage(JSON.stringify(payload));
  }

  _emit() {
    this.rev++;
    for (const fn of this._listeners) {
      try { fn(this); } catch (e) { console.warn('[skinStore] listener error:', e); }
    }
  }

  subscribe(fn) {
    if (typeof fn !== 'function') return () => {};
    this._listeners.add(fn);
    return () => this._listeners.delete(fn);
  }

  allSkins() {
    const byId = new Map();
    for (const s of this.folderSkins) byId.set(s.id, s);
    for (const s of this.customSkins) byId.set(s.id, s);
    if (!byId.has(CLASSIC_CS_SKIN.id)) byId.set(CLASSIC_CS_SKIN.id, sanitizeSkin(CLASSIC_CS_SKIN, { source: 'builtin' }));
    return [...byId.values()];
  }

  getSkinById(id) {
    if (id) {
      const custom = this.customSkins.find((s) => s.id === id);
      if (custom) return custom;
      const folder = this.folderSkins.find((s) => s.id === id);
      if (folder) return folder;
    }
    return this.folderSkins.find((s) => s.id === CLASSIC_CS_SKIN.id) || CLASSIC_CS_SKIN;
  }

  getSelectedId(team) {
    const rawId = team === 'A' ? this.selection.skinA : this.selection.skinB;
    return this.getSkinById(rawId).id;
  }

  getTeamSkin(team) {
    const t = team === 'A' ? 'A' : 'B';
    const skin = this.getSkinById(t === 'A' ? this.selection.skinA : this.selection.skinB);
    return (skin && skin.teams && skin.teams[t]) || CLASSIC_CS_SKIN.teams[t];
  }

  getModelMode() {
    return this.selection.modelMode === 'glb_mannequin' ? 'glb_mannequin' : 'cs_classic';
  }

  selectTeamSkin(team, skinId) {
    const skin = this.getSkinById(skinId);
    if (team === 'A') this.selection.skinA = skin.id;
    else this.selection.skinB = skin.id;
    this._savePersisted();
    this._emit();
    return skin;
  }

  setModelMode(mode) {
    const next = mode === 'glb_mannequin' ? 'glb_mannequin' : 'cs_classic';
    if (next === this.selection.modelMode) return next;
    this.selection.modelMode = next;
    this._savePersisted();
    this._emit();
    return next;
  }

  saveCustomSkin(rawSkin, autoSelectTeam = null) {
    const clean = sanitizeSkin(rawSkin, { source: 'custom' });
    if (!clean) throw new Error('Dữ liệu skin không hợp lệ.');
    if (this.folderSkins.some((s) => s.id === clean.id)) {
      clean.id = cleanId(`${clean.id}-custom`);
    }
    const idx = this.customSkins.findIndex((s) => s.id === clean.id);
    if (idx >= 0) this.customSkins[idx] = clean;
    else this.customSkins.push(clean);
    if (autoSelectTeam === 'A' || autoSelectTeam === 'both') this.selection.skinA = clean.id;
    if (autoSelectTeam === 'B' || autoSelectTeam === 'both') this.selection.skinB = clean.id;
    this._savePersisted();
    this._emit();
    return clean;
  }

  removeCustomSkin(id) {
    const before = this.customSkins.length;
    this.customSkins = this.customSkins.filter((s) => s.id !== id);
    if (this.customSkins.length === before) return false;
    if (this.selection.skinA === id) this.selection.skinA = CLASSIC_CS_SKIN.id;
    if (this.selection.skinB === id) this.selection.skinB = CLASSIC_CS_SKIN.id;
    this._savePersisted();
    this._emit();
    return true;
  }

  importFromJsonText(jsonText, autoSelectTeam = 'both') {
    let parsed;
    try {
      parsed = JSON.parse(jsonText);
    } catch {
      throw new Error('File JSON không đúng định dạng.');
    }
    if (!parsed || typeof parsed !== 'object') throw new Error('File skin trống hoặc sai cấu trúc.');
    if (!parsed.teams && !parsed.teamA && !parsed.teamB && !parsed.uniform) {
      throw new Error('File skin thiếu trường "teams" hoặc thông số màu trang phục.');
    }
    return this.saveCustomSkin(parsed, autoSelectTeam);
  }

  importFromImageDataUrl(name, dataUrl, teamTarget = 'both') {
    const base = this.getSkinById(teamTarget === 'A' ? this.selection.skinA : this.selection.skinB);
    const created = skinFromImageDataUrl(name, dataUrl, teamTarget, base);
    return this.saveCustomSkin(created, teamTarget);
  }

  exportSkinJson(id) {
    const skin = this.getSkinById(id || this.selection.skinB);
    const out = {
      schema: 1,
      id: skin.id,
      name: skin.name,
      author: skin.author,
      version: skin.version,
      description: skin.description,
      teams: skin.teams,
    };
    return JSON.stringify(out, null, 2);
  }

  resetDefaults() {
    this.selection = {
      skinA: CLASSIC_CS_SKIN.id,
      skinB: CLASSIC_CS_SKIN.id,
      modelMode: 'cs_classic',
    };
    this._savePersisted();
    this._emit();
  }

  async loadFolderSkins(baseUrl = defaultSkinsBaseUrl(), fetchImpl = (typeof fetch === 'function' ? fetch.bind(globalThis) : null)) {
    if (!fetchImpl) {
      this.loadedFolder = true;
      this.folderError = 'Không có fetch; dùng trang phục CS mặc định.';
      return this.folderSkins;
    }
    const base = baseUrl.endsWith('/') ? baseUrl : baseUrl + '/';
    try {
      const idxRes = await fetchImpl(base + 'index.json', { cache: 'no-store' });
      if (!idxRes.ok) throw new Error(`HTTP ${idxRes.status}`);
      const idx = await idxRes.json();
      const files = Array.isArray(idx && idx.skins) ? idx.skins : [];
      const loaded = [];
      for (const rel of files) {
        if (typeof rel !== 'string' || !/^[a-z0-9_.-]+\.json$/i.test(rel)) continue;
        try {
          const res = await fetchImpl(base + rel, { cache: 'no-store' });
          if (!res.ok) continue;
          const raw = await res.json();
          const clean = sanitizeSkin(raw, { source: 'folder', fallbackId: rel.replace(/\.json$/i, '') });
          if (clean) loaded.push(clean);
        } catch { /* skip broken entry */ }
      }
      if (!loaded.some((s) => s.id === CLASSIC_CS_SKIN.id)) {
        loaded.unshift(sanitizeSkin(CLASSIC_CS_SKIN, { source: 'builtin' }));
      }
      this.folderSkins = loaded;
      this.loadedFolder = true;
      this.folderError = '';
      this._emit();
    } catch (e) {
      // Fallback: không thấy thư mục skins vẫn giữ CS mặc định
      this.folderSkins = [sanitizeSkin(CLASSIC_CS_SKIN, { source: 'builtin' })];
      this.loadedFolder = true;
      this.folderError = `Chưa tải được thư mục skins (${e && e.message ? e.message : 'offline'}), dùng trang phục CS mặc định.`;
    }
    return this.folderSkins;
  }
}

export const skinStore = new SkinStore();
export const getTeamSkin = (team) => skinStore.getTeamSkin(team);
export const getModelMode = () => skinStore.getModelMode();
export const subscribeSkinChange = (fn) => skinStore.subscribe(fn);
export const getSkinRev = () => skinStore.rev;
