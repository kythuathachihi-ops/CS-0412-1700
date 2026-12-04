// Giao diện chọn, nạp file và tuỳ biến trang phục/skin nhân vật trong Cài đặt → Trang phục & Skin.
import {
  CAMO_PATTERNS,
  HEADGEAR_MODES,
  FACE_MODES,
  PATCH_STYLES,
  MODEL_MODES,
} from '../gfx/skinStore.js';
import { getArchetype } from '../gfx/characters.js';
import { OPERATOR_VARIANTS } from './hudConfig.js';

const $ = (id) => (typeof document !== 'undefined' ? document.getElementById(id) : null);

function fillOptions(sel, list, valueKey = 'id', labelKey = 'label') {
  if (!sel) return;
  sel.textContent = '';
  for (const item of list) {
    const op = document.createElement('option');
    op.value = String(item[valueKey]);
    op.textContent = item[labelKey];
    sel.appendChild(op);
  }
}

function compressImageToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không đọc được file ảnh.'));
    reader.onload = () => {
      const src = String(reader.result || '');
      const img = new Image();
      img.onerror = () => reject(new Error('File ảnh không hợp lệ.'));
      img.onload = () => {
        const maxSide = 512;
        const scale = Math.min(1, maxSide / Math.max(img.width || 1, img.height || 1));
        const w = Math.max(64, Math.round(img.width * scale));
        const h = Math.max(64, Math.round(img.height * scale));
        const cv = document.createElement('canvas');
        cv.width = w;
        cv.height = h;
        const ctx = cv.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        const out = cv.toDataURL('image/webp', 0.86);
        resolve(out.startsWith('data:image/') ? out : cv.toDataURL('image/png'));
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

export class SkinUi {
  constructor({ skinStore, getHudCfg, onHudChange }) {
    this.store = skinStore;
    this.getHudCfg = getHudCfg || (() => ({ operatorVariant: 0 }));
    this.onHudChange = onHudChange || (() => {});
    this.previewTeam = 'B';
    this.draft = null;
    this._previewImgCache = new Map();

    this.e = {
      canvas: $('skinPreviewCanvas'),
      previewTitle: $('skinPreviewTitle'),
      previewSub: $('skinPreviewSub'),
      teamB: $('skinTeamB'),
      teamA: $('skinTeamA'),
      selectB: $('skinSelectB'),
      selectA: $('skinSelectA'),
      presetList: $('skinPresetList'),
      modelMode: $('skinModelMode'),
      variant: $('skinOperatorVariant'),
      colUniform: $('skinColUniform'),
      colPants: $('skinColPants'),
      colHelmet: $('skinColHelmet'),
      colVest: $('skinColVest'),
      colMask: $('skinColMask'),
      colGlove: $('skinColGlove'),
      colGlass: $('skinColGlass'),
      colAccent: $('skinColAccent'),
      camo: $('skinCamo'),
      helmetCamo: $('skinHelmetCamo'),
      headgear: $('skinHeadgear'),
      face: $('skinFace'),
      patch: $('skinPatch'),
      fingerless: $('skinFingerless'),
      customName: $('skinCustomName'),
      saveCustom: $('skinSaveCustom'),
      deleteCustom: $('skinDeleteCustom'),
      fileInput: $('skinFileInput'),
      importBtn: $('skinImportBtn'),
      exportBtn: $('skinExportBtn'),
      resetBtn: $('skinResetBtn'),
      status: $('skinStatus'),
    };

    this._populateStaticOptions();
    this._wire();
    this.syncFromStore();
  }

  _populateStaticOptions() {
    fillOptions(this.e.modelMode, MODEL_MODES);
    fillOptions(this.e.variant, OPERATOR_VARIANTS);
    fillOptions(this.e.camo, CAMO_PATTERNS);
    fillOptions(this.e.helmetCamo, CAMO_PATTERNS);
    fillOptions(this.e.headgear, HEADGEAR_MODES);
    fillOptions(this.e.face, FACE_MODES);
    fillOptions(this.e.patch, PATCH_STYLES);
  }

  setStatus(msg, kind = '') {
    const el = this.e.status;
    if (!el) return;
    el.textContent = msg || '';
    el.className = 'skin-status small ' + (kind === 'err' ? 'err' : kind === 'ok' ? 'ok' : 'muted');
  }

  _wire() {
    const e = this.e;
    if (e.teamB) e.teamB.addEventListener('click', () => { this.previewTeam = 'B'; this.syncFromStore(); });
    if (e.teamA) e.teamA.addEventListener('click', () => { this.previewTeam = 'A'; this.syncFromStore(); });

    if (e.selectB) {
      e.selectB.addEventListener('change', () => {
        this.store.selectTeamSkin('B', e.selectB.value);
        this.previewTeam = 'B';
        this.syncFromStore();
      });
    }
    if (e.selectA) {
      e.selectA.addEventListener('change', () => {
        this.store.selectTeamSkin('A', e.selectA.value);
        this.previewTeam = 'A';
        this.syncFromStore();
      });
    }
    if (e.modelMode) {
      e.modelMode.addEventListener('change', () => {
        this.store.setModelMode(e.modelMode.value);
        this.setStatus('Đã đổi kiểu dựng hình nhân vật.', 'ok');
      });
    }
    if (e.variant) {
      e.variant.addEventListener('change', () => {
        this.onHudChange({ operatorVariant: Number(e.variant.value) || 0 });
        this.drawPreview();
      });
    }

    const bindDraftField = (el, key, prop = 'value') => {
      if (!el) return;
      const evt = prop === 'checked' ? 'change' : 'input';
      el.addEventListener(evt, () => {
        if (!this.draft) this.draft = { ...this.store.getTeamSkin(this.previewTeam) };
        this.draft[key] = el[prop];
        if (key === 'uniform') this.draft.sleeve = el.value;
        this.drawPreview();
      });
      if (evt !== 'change') {
        el.addEventListener('change', () => this.drawPreview());
      }
    };

    bindDraftField(e.colUniform, 'uniform');
    bindDraftField(e.colPants, 'pants');
    bindDraftField(e.colHelmet, 'helmet');
    bindDraftField(e.colVest, 'vest');
    bindDraftField(e.colMask, 'mask');
    bindDraftField(e.colGlove, 'glove');
    bindDraftField(e.colGlass, 'glass');
    bindDraftField(e.colAccent, 'accent');
    bindDraftField(e.camo, 'camo');
    bindDraftField(e.helmetCamo, 'helmetCamo');
    bindDraftField(e.headgear, 'headgear');
    bindDraftField(e.face, 'face');
    bindDraftField(e.patch, 'patch');
    bindDraftField(e.fingerless, 'fingerless', 'checked');

    if (e.saveCustom) {
      e.saveCustom.addEventListener('click', () => {
        try {
          const team = this.previewTeam;
          const activeA = this.store.getTeamSkin('A');
          const activeB = this.store.getTeamSkin('B');
          const nameInput = e.customName ? e.customName.value.trim() : '';
          const skinName = nameInput || `Tuỳ chỉnh (${team === 'B' ? 'Cảnh sát' : 'Phe Cướp'})`;
          const saved = this.store.saveCustomSkin({
            name: skinName,
            author: 'Người chơi',
            description: 'Trang phục tuỳ biến trực tiếp trong Cài đặt.',
            teams: {
              B: team === 'B' ? { ...this.draft, label: skinName } : activeB,
              A: team === 'A' ? { ...this.draft, label: skinName } : activeA,
            },
          }, team);
          this.syncFromStore();
          this.setStatus(`Đã lưu & áp dụng "${saved.name}".`, 'ok');
        } catch (err) {
          this.setStatus(err.message || 'Không lưu được skin.', 'err');
        }
      });
    }

    if (e.deleteCustom) {
      e.deleteCustom.addEventListener('click', () => {
        const curId = this.store.getSelectedId(this.previewTeam);
        if (this.store.removeCustomSkin(curId)) {
          this.syncFromStore();
          this.setStatus('Đã xoá skin tự nạp, quay về mặc định.', 'ok');
        }
      });
    }

    if (e.importBtn && e.fileInput) {
      e.importBtn.addEventListener('click', () => {
        e.fileInput.value = '';
        e.fileInput.click();
      });
      e.fileInput.addEventListener('change', async () => {
        const file = e.fileInput.files && e.fileInput.files[0];
        if (!file) return;
        try {
          const lower = file.name.toLowerCase();
          if (lower.endsWith('.json') || file.type === 'application/json') {
            const txt = await file.text();
            const skin = this.store.importFromJsonText(txt, this.previewTeam);
            this.syncFromStore();
            this.setStatus(`Đã nạp gói skin "${skin.name}" cho ${this.previewTeam === 'B' ? 'Cảnh sát' : 'Phe Cướp'}.`, 'ok');
          } else if (/\.(png|jpe?g|webp)$/i.test(lower) || file.type.startsWith('image/')) {
            const dataUrl = await compressImageToDataUrl(file);
            const cleanName = file.name.replace(/\.[^.]+$/, '');
            const skin = this.store.importFromImageDataUrl(cleanName, dataUrl, this.previewTeam);
            this.syncFromStore();
            this.setStatus(`Đã nạp họa tiết ảnh "${cleanName}" cho ${this.previewTeam === 'B' ? 'Cảnh sát' : 'Phe Cướp'}.`, 'ok');
          } else {
            this.setStatus('Chỉ hỗ trợ file .json (gói skin) hoặc ảnh .png / .jpg / .webp.', 'err');
          }
        } catch (err) {
          this.setStatus(err.message || 'Không nạp được file skin.', 'err');
        }
      });
    }

    if (e.exportBtn) {
      e.exportBtn.addEventListener('click', () => {
        const id = this.store.getSelectedId(this.previewTeam);
        const json = this.store.exportSkinJson(id);
        const blob = new Blob([json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${id || 'custom-skin'}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        this.setStatus('Đã tải file mẫu skin (.json) — bạn có thể đặt vào client/assets/skins/ hoặc nạp lại.', 'ok');
      });
    }

    if (e.resetBtn) {
      e.resetBtn.addEventListener('click', () => {
        this.store.resetDefaults();
        this.syncFromStore();
        this.setStatus('Đã khôi phục trang phục CS Cổ Điển mặc định.', 'ok');
      });
    }
  }

  syncFromStore() {
    const e = this.e;
    const skins = this.store.allSkins();
    const selB = this.store.getSelectedId('B');
    const selA = this.store.getSelectedId('A');

    if (e.teamB) e.teamB.classList.toggle('active', this.previewTeam === 'B');
    if (e.teamA) e.teamA.classList.toggle('active', this.previewTeam === 'A');

    const fillSkinSelect = (sel, activeId) => {
      if (!sel) return;
      sel.textContent = '';
      for (const s of skins) {
        const op = document.createElement('option');
        op.value = s.id;
        const tag = s.source === 'custom' ? 'Tự nạp' : s.source === 'builtin' ? 'Gốc' : 'Thư mục';
        op.textContent = `${s.name} [${tag}]`;
        sel.appendChild(op);
      }
      sel.value = activeId;
    };
    fillSkinSelect(e.selectB, selB);
    fillSkinSelect(e.selectA, selA);

    if (e.presetList) {
      e.presetList.textContent = '';
      const activeId = this.previewTeam === 'B' ? selB : selA;
      for (const s of skins) {
        const t = s.teams[this.previewTeam];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'swatch-btn skin-chip' + (s.id === activeId ? ' active' : '');
        const dot1 = document.createElement('span');
        dot1.className = 'swatch-dot';
        dot1.style.background = t.uniform;
        const dot2 = document.createElement('span');
        dot2.className = 'swatch-dot';
        dot2.style.background = t.helmet;
        const lbl = document.createElement('span');
        lbl.textContent = s.name;
        btn.append(dot1, dot2, lbl);
        btn.title = s.description || s.name;
        btn.onclick = () => {
          this.store.selectTeamSkin(this.previewTeam, s.id);
          this.syncFromStore();
          this.setStatus(`Đã chọn "${s.name}" cho ${this.previewTeam === 'B' ? 'Cảnh sát' : 'Phe Cướp'}.`, 'ok');
        };
        e.presetList.appendChild(btn);
      }
    }

    if (e.modelMode) e.modelMode.value = this.store.getModelMode();
    if (e.variant) e.variant.value = String((this.getHudCfg() || {}).operatorVariant || 0);

    const cfg = { ...this.store.getTeamSkin(this.previewTeam) };
    this.draft = cfg;

    if (e.colUniform) e.colUniform.value = cfg.uniform;
    if (e.colPants) e.colPants.value = cfg.pants;
    if (e.colHelmet) e.colHelmet.value = cfg.helmet;
    if (e.colVest) e.colVest.value = cfg.vest;
    if (e.colMask) e.colMask.value = cfg.mask;
    if (e.colGlove) e.colGlove.value = cfg.glove;
    if (e.colGlass) e.colGlass.value = cfg.glass;
    if (e.colAccent) e.colAccent.value = cfg.accent;
    if (e.camo) e.camo.value = cfg.camo;
    if (e.helmetCamo) e.helmetCamo.value = cfg.helmetCamo;
    if (e.headgear) e.headgear.value = cfg.headgear;
    if (e.face) e.face.value = cfg.face;
    if (e.patch) e.patch.value = cfg.patch;
    if (e.fingerless) e.fingerless.checked = !!cfg.fingerless;

    const activeSkin = this.store.getSkinById(this.previewTeam === 'B' ? selB : selA);
    if (e.deleteCustom) e.deleteCustom.classList.toggle('hidden', activeSkin.source !== 'custom');
    if (e.previewTitle) e.previewTitle.textContent = `${this.previewTeam === 'B' ? 'CẢNH SÁT (CT)' : 'PHE CƯỚP (T)'} · ${activeSkin.name}`;
    if (e.previewSub) e.previewSub.textContent = activeSkin.description || 'Xem trước trang phục và thay đổi trực tiếp.';

    if (!e.status?.textContent && this.store.loadedFolder) {
      if (this.store.folderError) this.setStatus(this.store.folderError, '');
      else this.setStatus(`Đã đọc ${this.store.folderSkins.length} gói skin từ thư mục skins/.`, '');
    }

    this.drawPreview();
  }

  drawPreview() {
    const cv = this.e.canvas;
    if (!cv) return;
    const g = cv.getContext('2d');
    if (!g) return;
    const w = cv.width;
    const h = cv.height;
    const rawCfg = this.draft || this.store.getTeamSkin(this.previewTeam);
    const variant = Number((this.getHudCfg() || {}).operatorVariant || 0);
    const arch = getArchetype(this.previewTeam, variant, rawCfg);

    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0f1621');
    bg.addColorStop(0.75, '#172130');
    bg.addColorStop(1, '#0c1118');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);

    const roundRect = (x, y, rw, rh, r, fill) => {
      g.fillStyle = fill;
      g.beginPath();
      g.roundRect(x, y, rw, rh, r);
      g.fill();
    };

    const cx = w / 2;

    // Chân & Quần
    roundRect(cx - 28, 178, 22, 82, 7, arch.pants);
    roundRect(cx + 6, 178, 22, 82, 7, arch.pants);
    if (arch.legHolster) {
      roundRect(cx + 4, 194, 26, 7, 2, arch.vest);
      roundRect(cx + 22, 186, 10, 26, 3, arch.pouch);
    }
    if (arch.kneePads) {
      roundRect(cx - 27, 214, 20, 18, 5, arch.vest);
      roundRect(cx + 7, 214, 20, 18, 5, arch.vest);
    }
    roundRect(cx - 30, 256, 24, 32, 6, arch.boot);
    roundRect(cx + 6, 256, 24, 32, 6, arch.boot);

    // Tay áo & găng tay (hỗ trợ áo xắn tay Guerilla)
    if (arch.shortSleeves) {
      roundRect(cx - 56, 94, 22, 26, 7, arch.uniform);
      roundRect(cx + 34, 94, 22, 26, 7, arch.uniform);
      roundRect(cx - 54, 118, 18, 42, 6, '#c79370');
      roundRect(cx + 36, 118, 18, 42, 6, '#c79370');
    } else {
      roundRect(cx - 56, 94, 22, 66, 8, arch.uniform);
      roundRect(cx + 34, 94, 22, 66, 8, arch.uniform);
    }
    if (arch.patch && arch.patch !== 'none') {
      g.beginPath();
      g.arc(cx - 46, 104, 7, 0, Math.PI * 2);
      g.fillStyle = '#141923';
      g.fill();
      g.lineWidth = 1.5;
      g.strokeStyle = '#94a3b8';
      g.stroke();
    }
    roundRect(cx - 55, 154, 20, 16, 4, arch.glove);
    roundRect(cx + 35, 154, 20, 16, 4, arch.glove);
    roundRect(cx - 54, 167, 18, 9, 3, arch.fingerless ? '#c79370' : arch.glove);
    roundRect(cx + 36, 167, 18, 9, 3, arch.fingerless ? '#c79370' : arch.glove);

    // Thân áo & Trang bị theo vestStyle
    roundRect(cx - 34, 88, 68, 94, 12, arch.uniform);
    if (arch.vestStyle === 'tactical_kevlar' || arch.vestStyle === 'chest_rig' || arch.vestStyle === 'light_rig') {
      roundRect(cx - 30, 92, 60, 74, 8, arch.vest);
      for (const dx of [-20, -6, 8]) roundRect(cx + dx, 134, 12, 22, 3, arch.pouch);
      roundRect(cx - 34, 74, 10, 18, 3, arch.pouch);
      roundRect(cx - 32, 54, 2.5, 22, 1, '#64748b');
    } else if (arch.vestStyle === 'light_webbing' || arch.vestStyle === 'ammo_belt_rig') {
      roundRect(cx - 24, 92, 8, 76, 3, arch.vest);
      roundRect(cx + 16, 92, 8, 76, 3, arch.vest);
      roundRect(cx - 22, 134, 18, 22, 3, arch.pouch);
      roundRect(cx + 4, 134, 18, 22, 3, arch.pouch);
    } else if (arch.vestStyle === 'bandolier') {
      g.strokeStyle = arch.vest;
      g.lineWidth = 9;
      g.beginPath();
      g.moveTo(cx - 28, 92);
      g.lineTo(cx + 26, 168);
      g.stroke();
    } else if (arch.bag === 'messenger_bag') {
      g.strokeStyle = arch.vest;
      g.lineWidth = 7;
      g.beginPath();
      g.moveTo(cx + 26, 92);
      g.lineTo(cx - 28, 168);
      g.stroke();
      roundRect(cx - 42, 146, 18, 26, 4, arch.boot);
    }
    roundRect(cx - 33, 170, 66, 9, 3, arch.vest);
    roundRect(cx - 6, 170, 12, 9, 2, '#64748b');

    // Đầu & Cổ
    const isBalaclava = arch.face === 'balaclava';
    const isWrapped = arch.face === 'wrapped_lower' || arch.headgear === 'desert_wrap';
    roundRect(cx - 11, 74, 22, 18, 4, (isBalaclava || isWrapped) ? arch.mask : '#c79370');
    g.fillStyle = isBalaclava ? arch.mask : '#c79370';
    g.beginPath();
    g.ellipse(cx, 56, 19, 24, 0, 0, Math.PI * 2);
    g.fill();

    if (isBalaclava) {
      roundRect(cx - 13, 47, 26, 9, 4, '#d39e7a');
      roundRect(cx - 3, 52, 6, 5, 2, arch.mask);
    } else if (isWrapped) {
      roundRect(cx - 19, 53, 38, 27, 8, arch.mask);
    }
    for (const ex of [-7, 7]) {
      g.fillStyle = '#f8fafc';
      g.fillRect(cx + ex - 3, 50, 6, 3);
      g.fillStyle = '#0f172a';
      g.fillRect(cx + ex - 1, 50, 3, 3);
    }

    // Mũ / Khăn
    if (arch.headgear === 'beret_headset') {
      g.save();
      g.translate(cx - 2, 33);
      g.rotate(0.18);
      g.fillStyle = arch.headgearCol;
      g.beginPath();
      g.ellipse(0, 0, 24, 10, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#c29938';
      g.beginPath();
      g.arc(9, 1, 3.5, 0, Math.PI * 2);
      g.fill();
      g.restore();
      roundRect(cx - 23, 48, 6, 13, 2, '#1e293b');
    } else if (arch.headgear === 'desert_wrap') {
      g.fillStyle = arch.headgearCol;
      g.beginPath();
      g.arc(cx, 44, 23, Math.PI * 0.92, Math.PI * 0.08);
      g.fill();
      roundRect(cx - 19, 34, 38, 6, 3, arch.vest);
    } else if (arch.headgear === 'bandana_headband') {
      roundRect(cx - 20, 36, 40, 8, 3, arch.headgearCol);
    } else if (arch.headgear === 'beanie_glasses') {
      g.fillStyle = arch.headgearCol;
      g.beginPath();
      g.arc(cx, 45, 21, Math.PI, 0);
      g.fill();
      roundRect(cx - 17, 48, 15, 8, 2, arch.glass);
      roundRect(cx + 2, 48, 15, 8, 2, arch.glass);
    } else if (arch.headgear === 'backwards_cap') {
      g.fillStyle = arch.headgearCol;
      g.beginPath();
      g.arc(cx, 45, 21, Math.PI, 0);
      g.fill();
    } else {
      g.fillStyle = arch.helmet;
      g.beginPath();
      g.arc(cx, 45, 24, Math.PI * 0.95, Math.PI * 0.05);
      g.fill();
      if (arch.headgear === 'pasgt_goggles_brow' || arch.headgear === 'pasgt_visor_down') {
        const gy = arch.headgear === 'pasgt_visor_down' ? 47 : 34;
        roundRect(cx - 22, gy + 2, 44, 6, 2, '#11161e');
        roundRect(cx - 18, gy, 16, 10, 3, arch.glass);
        roundRect(cx + 2, gy, 16, 10, 3, arch.glass);
      } else if (arch.headgear === 'pasgt_earpro') {
        roundRect(cx - 25, 44, 6, 16, 2, arch.vest);
        roundRect(cx + 19, 44, 6, 16, 2, arch.vest);
      }
    }
  }
}
