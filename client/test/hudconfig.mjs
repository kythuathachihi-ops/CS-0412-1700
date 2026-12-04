// Kiểm thử cấu hình HUD, biểu tượng vũ khí, siêu dữ liệu bản đồ, hồ sơ XP và phím inspect: node test/hudconfig.mjs
import fs from 'fs';
import path from 'path';
import assert from 'node:assert/strict';
import {
  DEFAULT_HUD_CFG,
  sanitizeHudConfig,
  loadHudConfig,
  saveHudConfig,
} from '../src/ui/hudConfig.js';
import { WEAPONS } from '../src/weapons/weapons.js';
import { weaponSvg, weaponStats } from '../src/ui/weaponIcons.js';
import { getTacticalInfo } from '../src/ui/tacticalMaps.js';
import { xpProgress, rankTitleForLevel } from '../src/ui/profileStore.js';
import { Keybinds, defaults } from '../src/ui/keybinds.js';

// 1. hudConfig sanitize + storage round-trip
const clamped = sanitizeHudConfig({
  sharpness: 5,
  hudScale: 0.2,
  hudOpacity: 99,
  radarSize: 10,
  crosshairColor: 'not-hex',
  crosshairStyle: 'unknown',
  adsMul: 9,
  invertY: 'true',
  weaponFinish: 'invalid',
  operatorVariant: 99,
});
assert.equal(clamped.sharpness, 1);
assert.equal(clamped.hudScale, 0.8);
assert.equal(clamped.hudOpacity, 1);
assert.equal(clamped.radarSize, 136);
assert.equal(clamped.crosshairColor, DEFAULT_HUD_CFG.crosshairColor);
assert.equal(clamped.crosshairStyle, DEFAULT_HUD_CFG.crosshairStyle);
assert.equal(clamped.adsMul, 1.2);
assert.equal(clamped.invertY, false);
assert.equal(clamped.weaponFinish, 'default');
assert.equal(clamped.operatorVariant, 0);

const mem = {};
const mockStore = {
  get: (k, d) => (k in mem ? mem[k] : d),
  set: (k, v) => { mem[k] = v; },
};
const saved = saveHudConfig({
  crosshairStyle: 'circle',
  crosshairColor: '#ff5500',
  radarSize: 204,
  sharpness: 0.75,
  adsMul: 0.65,
  invertY: true,
  weaponFinish: 'cobalt',
  operatorVariant: 2,
  colorblind: true,
}, mockStore);
const loaded = loadHudConfig(mockStore);
assert.deepEqual(loaded, saved);
assert.equal(loaded.crosshairStyle, 'circle');
assert.equal(loaded.crosshairColor, '#ff5500');
assert.equal(loaded.radarSize, 204);
assert.equal(loaded.sharpness, 0.75);
assert.equal(loaded.adsMul, 0.65);
assert.equal(loaded.invertY, true);
assert.equal(loaded.weaponFinish, 'cobalt');
assert.equal(loaded.operatorVariant, 2);
assert.equal(loaded.colorblind, true);

// 2. weaponIcons stats & SVG
for (const w of [WEAPONS.rifle, WEAPONS.sniper, WEAPONS.knife, null]) {
  const s = weaponStats(w);
  for (const k of ['damage', 'rof', 'pen', 'mobility']) {
    assert(s[k] >= 0 && s[k] <= 100, `${w?.id || 'null'}.${k} out of range: ${s[k]}`);
  }
}
assert.deepEqual(weaponStats(null), { damage: 0, rof: 0, pen: 0, mobility: 0 });
const svg = weaponSvg('ak', 'custom-w-svg');
assert(svg.includes('<svg class="custom-w-svg"') && svg.includes('</svg>'));

// 3. tacticalMaps getTacticalInfo
const hoianPath = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../assets/maps/hoian.json');
const hoianData = JSON.parse(fs.readFileSync(hoianPath, 'utf8'));
const tact = getTacticalInfo(hoianData);
assert(tact && tact.id === 'hoian');
assert.deepEqual(tact.sites.map((s) => s.id), ['A', 'B']);
assert(Array.isArray(tact.callouts) && tact.callouts.length >= 3);
assert(['Dày đặc', 'Vừa phải', 'Thoáng tầm bắn'].includes(tact.coverDensity));

// 4. profileStore XP & rank titles
assert.deepEqual(xpProgress(0), { level: 1, xp: 0, intoLevel: 0, needed: 500, pct: 0, title: 'Tân Binh' });
assert.deepEqual(xpProgress(550), { level: 2, xp: 550, intoLevel: 50, needed: 500, pct: 10, title: 'Xạ Thủ' });
assert.equal(rankTitleForLevel(25), 'Huyền Thoại');

// 5. keybinds inspect default
assert.deepEqual(defaults().inspect, ['KeyF', '']);
assert.equal(new Keybinds().actionFor('KeyF'), 'inspect');

console.log('HUDCONFIG OK');
