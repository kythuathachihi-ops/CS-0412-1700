import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CLASSIC_CS_SKIN,
  SkinStore,
  sanitizeSkin,
  skinFromImageDataUrl,
} from '../src/gfx/skinStore.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const skinsDir = path.join(root, 'assets', 'skins');

// 1. Kiểm tra thư mục assets/skins và từng file JSON
const index = JSON.parse(fs.readFileSync(path.join(skinsDir, 'index.json'), 'utf8'));
assert.ok(Array.isArray(index.skins) && index.skins.length >= 6, 'index.json phải có ít nhất 6 gói skin');

for (const file of index.skins) {
  const full = path.join(skinsDir, file);
  assert.ok(fs.existsSync(full), `Thiếu file skin ${file}`);
  const parsed = JSON.parse(fs.readFileSync(full, 'utf8'));
  const clean = sanitizeSkin(parsed, { source: 'folder' });
  assert.ok(clean && clean.teams.A && clean.teams.B, `Skin ${file} không hợp lệ`);
}

// 2. Mặc định CS cổ điển (fallback khi thiếu thư mục)
assert.equal(CLASSIC_CS_SKIN.teams.B.uniform, '#214c8c');
assert.equal(CLASSIC_CS_SKIN.teams.B.face, 'balaclava');
assert.equal(CLASSIC_CS_SKIN.teams.B.headgear, 'helmet_goggles');
assert.equal(CLASSIC_CS_SKIN.teams.B.fingerless, true);
assert.equal(CLASSIC_CS_SKIN.teams.B.patch, 'cs_crest');

function makeMemStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
  };
}

// 3. Tải thư mục skin qua fetch giả lập và kiểm tra fallback khi lỗi
const store = new SkinStore(makeMemStorage());
const fsFetch = async (url) => {
  const name = url.split('/').pop();
  const fp = path.join(skinsDir, name);
  if (!fs.existsSync(fp)) return { ok: false, status: 404 };
  return { ok: true, json: async () => JSON.parse(fs.readFileSync(fp, 'utf8')) };
};
await store.loadFolderSkins('./assets/skins/', fsFetch);
assert.equal(store.folderError, '');
assert.equal(store.folderSkins.length, index.skins.length);

const fallbackStore = new SkinStore(makeMemStorage());
await fallbackStore.loadFolderSkins('./assets/skins/', async () => ({ ok: false, status: 404 }));
assert.ok(fallbackStore.folderSkins.length === 1);
assert.equal(fallbackStore.getTeamSkin('B').uniform, '#214c8c');
assert.equal(fallbackStore.getTeamSkin('A').uniform, '#7e7454');

// 4. Chọn riêng từng phe & lưu bền vững
store.selectTeamSkin('B', 'ct-woodland-cz');
store.selectTeamSkin('A', 'arctic-ops');
assert.equal(store.getTeamSkin('B').helmetCamo, 'woodland');
assert.equal(store.getTeamSkin('A').camo, 'arctic');

// 5. Nạp skin từ JSON tải về + xuất JSON + nạp ảnh texture
const imported = store.importFromJsonText(JSON.stringify({
  name: 'Gói tải về thử nghiệm',
  teams: {
    B: { uniform: '#113377', fingerless: false, headgear: 'beret_headset' },
    A: { uniform: '#885533' },
  },
}), 'B');
assert.equal(store.getTeamSkin('B').uniform, '#113377');
assert.equal(store.getTeamSkin('B').headgear, 'beret_headset');
assert.equal(store.getTeamSkin('B').fingerless, false);

assert.throws(() => store.importFromJsonText('{bad json'), /JSON/);

const samplePng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
const imgSkin = skinFromImageDataUrl('CamoTest', samplePng, 'B');
assert.equal(imgSkin.teams.B.uniformTexture, samplePng);
const savedImg = store.importFromImageDataUrl('CamoTest', samplePng, 'B');
assert.equal(store.getTeamSkin('B').uniformTexture, samplePng);

// Kiểm tra export & khôi phục
const exported = JSON.parse(store.exportSkinJson(imported.id));
assert.equal(exported.teams.B.uniform, '#113377');

store.setModelMode('glb_mannequin');
assert.equal(store.getModelMode(), 'glb_mannequin');

assert.equal(store.removeCustomSkin(savedImg.id), true);
store.resetDefaults();
assert.equal(store.getSelectedId('B'), 'classic-cs');
assert.equal(store.getSelectedId('A'), 'classic-cs');
assert.equal(store.getModelMode(), 'cs_classic');

console.log(`SKINS OK: ${index.skins.length} folder packs, classic fallback, JSON/image import, per-team persistence`);
