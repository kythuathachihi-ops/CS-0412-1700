// Nhân vật phong cách CS kinh điển (CS 1.6 inspired) với chất lượng PBR 3D hiện đại & 3 mức LOD.
// 4 archetype riêng biệt cho CT (SWAT, GIGN, GSG-9, Urban Beret) và 4 archetype cho T (Desert Wrap, Guerilla, Urban Beanie, Militia).
// Tối ưu hiệu năng: hình học/vật liệu cache theo (team, variant, lod), không phát sáng trên trang phục, khớp cầm súng chính xác theo WeaponSocket.
import * as THREE from 'three';
import { TEAM_COLORS } from '../config.js';
import { buildGun, GUN_MAT } from './guns.js';
import {
  rbox,
  limb,
  sculptedLimb,
  ellipsoid,
  sculptedEllipsoid,
  sculptedPlate,
  curvedArc,
  tubePath,
  mergeAll,
  noiseTexture,
  xform,
  planarUV,
} from './shapes.js';
import { fabric as procFabric, cordura as procCordura, leather as procLeather, skinTex as procSkinTex } from './proctex.js';
import {
  gaitParams,
  headingAngle,
  lowerBodyTarget,
  crouchPose,
  damp,
  readyTarget,
  armsPose,
  flinchAmount,
  swapAmount,
  SWAP_TIME,
  deathPose,
  LAND_TIME,
  landDip,
  reloadPose,
  slashPose,
  SLASH_TIME,
} from './gait.js';
import { tryBuildGlbCharacter, refreshGlbCharacterSkins } from './glbCharacter.js';
import { CLASSIC_CS_SKIN, getTeamSkin, getModelMode } from './skinStore.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';

const fabricRough = noiseTexture(21, 128, 128, 255, 3);
let colorblindEnabled = false;

const CLOTH_TILE = 0.14;
function makeDataTexture(data, size, tile, srgb) {
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / tile, 1 / tile);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function clothTextures() {
  try {
    const s = procFabric(256, 61, [200, 200, 200], 30);
    let sum = 0;
    for (let i = 0; i < s.color.length; i += 4) sum += s.color[i];
    const gain = 232 / (sum / (s.color.length / 4));
    for (let i = 0; i < s.color.length; i += 4) for (let j = 0; j < 3; j++) s.color[i + j] = Math.min(255, s.color[i + j] * gain);
    return { map: makeDataTexture(s.color, s.size, CLOTH_TILE, true), normal: makeDataTexture(s.normal, s.size, CLOTH_TILE, false) };
  } catch (e) {
    console.warn('[characters] Không sinh được texture vải, dùng vật liệu phẳng:', e);
    return null;
  }
}

function corduraTextures() {
  try {
    const s = procCordura(256, 83, [215, 215, 215]);
    return {
      map: makeDataTexture(s.color, s.size, 0.1, true),
      normal: makeDataTexture(s.normal, s.size, 0.1, false),
      orm: makeDataTexture(s.orm, s.size, 0.1, false),
    };
  } catch {
    return null;
  }
}

function leatherTextures() {
  try {
    const s = procLeather(256, 97, [220, 220, 220]);
    return {
      map: makeDataTexture(s.color, s.size, 0.11, true),
      normal: makeDataTexture(s.normal, s.size, 0.11, false),
      orm: makeDataTexture(s.orm, s.size, 0.11, false),
    };
  } catch {
    return null;
  }
}

function skinNormalTexture() {
  try {
    const s = procSkinTex(256, 71, [205, 152, 120]);
    const t = new THREE.DataTexture(s.normal, s.size, s.size, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1, 1);
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  } catch {
    return null;
  }
}

let cloth;
let corduraSet;
let leatherSet;
let skinNormal;
const camoMaps = new Map();
const patchMaps = new Map();
const faceMaps = new Map();
const irisMaps = new Map();

// 8 Archetype chuẩn phong cách CS cổ điển (4 CT + 4 T), khác nhau hoàn toàn về silhouette & trang bị.
export const CHARACTER_ARCHETYPES = Object.freeze({
  B: [
    {
      id: 'ct_swat',
      label: 'Classic SWAT',
      uniform: '#214c8c',
      pants: '#1e4278',
      vest: '#1a1e24',
      pouch: '#242933',
      helmet: '#224c80',
      boot: '#15181e',
      mask: '#181b20',
      glove: '#25282e',
      glass: '#253138',
      headgearCol: '#224c80',
      headgear: 'pasgt_goggles_brow',
      face: 'balaclava',
      vestStyle: 'tactical_kevlar',
      shortSleeves: false,
      fingerless: true,
      kneePads: true,
      legHolster: true,
      bag: 'radio_chest',
      patch: 'cs_crest',
      camo: 'solid_tactical',
      helmetCamo: 'solid',
    },
    {
      id: 'ct_gign',
      label: 'GIGN Tactical',
      uniform: '#1c2a42',
      pants: '#192539',
      vest: '#161a20',
      pouch: '#222731',
      helmet: '#1f2c3f',
      boot: '#13161b',
      mask: '#15181d',
      glove: '#20242a',
      glass: '#1f2830',
      headgearCol: '#1f2c3f',
      headgear: 'pasgt_visor_down',
      face: 'balaclava',
      vestStyle: 'tactical_kevlar',
      shortSleeves: false,
      fingerless: false,
      kneePads: true,
      legHolster: true,
      bag: 'radio_comms',
      patch: 'swat_shield',
      camo: 'solid_tactical',
      helmetCamo: 'woodland',
    },
    {
      id: 'ct_gsg9',
      label: 'GSG-9 Field',
      uniform: '#2b476b',
      pants: '#262d36',
      vest: '#1d2229',
      pouch: '#282d35',
      helmet: '#465239',
      boot: '#15181d',
      mask: '#16191f',
      glove: '#22262c',
      glass: '#263440',
      headgearCol: '#465239',
      headgear: 'pasgt_earpro',
      face: 'balaclava',
      vestStyle: 'tactical_kevlar',
      shortSleeves: false,
      fingerless: false,
      kneePads: true,
      legHolster: true,
      bag: 'radio_chest',
      patch: 'cs_crest',
      camo: 'solid_tactical',
      helmetCamo: 'woodland',
    },
    {
      id: 'ct_urban',
      label: 'Urban CT',
      uniform: '#2d3f54',
      pants: '#1f252e',
      vest: '#1a1e24',
      pouch: '#242933',
      helmet: '#1c232d',
      boot: '#14171c',
      mask: '#191c22',
      glove: '#24282e',
      glass: '#253138',
      headgearCol: '#1c232d',
      headgear: 'beret_headset',
      face: 'open',
      vestStyle: 'light_rig',
      shortSleeves: false,
      fingerless: true,
      kneePads: false,
      legHolster: true,
      bag: 'radio_chest',
      patch: 'cs_crest',
      camo: 'solid_tactical',
      helmetCamo: 'solid',
    },
  ],
  A: [
    {
      id: 't_desert',
      label: 'Desert Insurgent',
      uniform: '#945244',
      pants: '#3a3e38',
      vest: '#423c2f',
      pouch: '#574e3b',
      helmet: '#d9cfba',
      boot: '#241c16',
      mask: '#d9cfba',
      glove: '#b69f78',
      glass: '#1f1b18',
      headgearCol: '#d9cfba',
      headgear: 'desert_wrap',
      face: 'wrapped_lower',
      vestStyle: 'light_webbing',
      shortSleeves: false,
      rolledSleeves: true,
      fingerless: true,
      kneePads: false,
      legHolster: true,
      bag: 'crossbody_strap',
      patch: 't_emblem',
      camo: 'classic_t',
      helmetCamo: 'shemagh',
    },
    {
      id: 't_guerilla',
      label: 'Guerilla Fighter',
      uniform: '#585c3a',
      pants: '#6e6045',
      vest: '#423324',
      pouch: '#544330',
      helmet: '#6e2c24',
      boot: '#241b15',
      mask: '#383026',
      glove: '#3b2e22',
      glass: '#221c16',
      headgearCol: '#6e2c24',
      headgear: 'bandana_headband',
      face: 'open',
      vestStyle: 'ammo_belt_rig',
      shortSleeves: true,
      fingerless: true,
      kneePads: false,
      legHolster: false,
      bag: 'none',
      patch: 'none',
      camo: 'classic_t',
      helmetCamo: 'solid',
    },
    {
      id: 't_urban',
      label: 'Urban Insurgent',
      uniform: '#4a3533',
      pants: '#2c3037',
      vest: '#2e2722',
      pouch: '#3b3129',
      helmet: '#24272d',
      boot: '#18181b',
      mask: '#23262b',
      glove: '#2b2520',
      glass: '#1c1e22',
      headgearCol: '#24272d',
      headgear: 'beanie_glasses',
      face: 'sunglasses',
      vestStyle: 'civilian_jacket',
      shortSleeves: false,
      fingerless: true,
      kneePads: false,
      legHolster: true,
      bag: 'messenger_bag',
      patch: 'none',
      camo: 'classic_t',
      helmetCamo: 'solid',
    },
    {
      id: 't_militia',
      label: 'Militia',
      uniform: '#66573f',
      pants: '#3f4634',
      vest: '#3b3226',
      pouch: '#4e4434',
      helmet: '#594f3d',
      boot: '#221a14',
      mask: '#2b261f',
      glove: '#3a2e23',
      glass: '#201b16',
      headgearCol: '#594f3d',
      headgear: 'backwards_cap',
      face: 'open_bearded',
      vestStyle: 'bandolier',
      shortSleeves: false,
      fingerless: true,
      kneePads: false,
      legHolster: false,
      bag: 'field_backpack',
      patch: 'none',
      camo: 'classic_t',
      helmetCamo: 'solid',
    },
  ],
});

function normHex(v) {
  return String(v || '').trim().toLowerCase();
}

function isUsingDefaultSkin(team, cfg) {
  const def = CLASSIC_CS_SKIN.teams[team === 'A' ? 'A' : 'B'];
  return (
    normHex(cfg.uniform) === normHex(def.uniform) &&
    normHex(cfg.pants) === normHex(def.pants) &&
    normHex(cfg.vest) === normHex(def.vest) &&
    normHex(cfg.helmet) === normHex(def.helmet) &&
    cfg.camo === def.camo &&
    cfg.helmetCamo === def.helmetCamo &&
    cfg.headgear === def.headgear &&
    cfg.face === def.face &&
    !cfg.uniformTexture &&
    !cfg.helmetTexture
  );
}

export function getArchetype(team, variant = 0, cfgOverride = null) {
  const t = team === 'A' ? 'A' : 'B';
  const list = CHARACTER_ARCHETYPES[t];
  const idx = ((Math.floor(Number(variant) || 0) % list.length) + list.length) % list.length;
  const base = list[idx];
  const cfg = cfgOverride || getTeamSkin(t);
  const def = CLASSIC_CS_SKIN.teams[t];
  if (isUsingDefaultSkin(t, cfg)) {
    return { ...base, team: t, variant: idx, uniformTexture: '', helmetTexture: '' };
  }
  // Khi người dùng nạp skin/texture riêng từ thư mục skins/ hoặc tùy biến màu: giữ silhouette của archetype nhưng áp màu & họa tiết người dùng chọn.
  const customHead = cfg.headgear !== def.headgear;
  const customFace = cfg.face !== def.face;
  const mappedHeadgear = customHead
    ? (cfg.headgear === 'beret_headset' ? 'beret_headset' : cfg.headgear === 'balaclava_cap' ? 'backwards_cap' : 'pasgt_goggles_brow')
    : base.headgear;
  const mappedFace = customFace ? cfg.face : base.face;
  return {
    ...base,
    team: t,
    variant: idx,
    uniform: cfg.uniform || base.uniform,
    pants: cfg.pants || base.pants,
    vest: cfg.vest || base.vest,
    pouch: cfg.pouch || base.pouch,
    helmet: cfg.helmet || base.helmet,
    boot: cfg.boot || base.boot,
    mask: cfg.mask || base.mask,
    glove: cfg.glove || base.glove,
    glass: cfg.glass || base.glass,
    headgearCol: cfg.helmet || base.headgearCol,
    camo: cfg.camo || base.camo,
    helmetCamo: cfg.helmetCamo || base.helmetCamo,
    headgear: mappedHeadgear,
    face: mappedFace,
    fingerless: typeof cfg.fingerless === 'boolean' ? cfg.fingerless : base.fingerless,
    patch: cfg.patch || base.patch,
    uniformTexture: cfg.uniformTexture || '',
    helmetTexture: cfg.helmetTexture || '',
  };
}

function shiftHex(hexStr, delta) {
  const c = new THREE.Color(hexStr || '#214c8c');
  const hsl = {};
  c.getHSL(hsl);
  c.setHSL(hsl.h, Math.min(1, Math.max(0, hsl.s + (delta > 0 ? -0.04 : 0.04))), Math.min(0.95, Math.max(0.05, hsl.l + delta)));
  return '#' + c.getHexString();
}

function drawPattern(g, mode, baseHex, seedInit) {
  let seed = seedInit >>> 0;
  const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);

  if (mode === 'woodland') {
    const pal = ['#586437', '#8b3e24', '#9e8859', '#323a22', '#20211a'];
    g.fillStyle = pal[0];
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 110; i++) {
      g.fillStyle = pal[1 + Math.floor(rnd() * (pal.length - 1))];
      g.beginPath();
      g.ellipse(rnd() * 256, rnd() * 256, 8 + rnd() * 26, 6 + rnd() * 18, rnd() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
    return;
  }

  if (mode === 'urban_digital') {
    const pal = [baseHex, shiftHex(baseHex, -0.08), shiftHex(baseHex, 0.08), '#10141c'];
    g.fillStyle = pal[0];
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 240; i++) {
      g.fillStyle = pal[1 + Math.floor(rnd() * (pal.length - 1))];
      const x = Math.floor(rnd() * 32) * 8;
      const y = Math.floor(rnd() * 32) * 8;
      g.fillRect(x, y, 8 + Math.floor(rnd() * 3) * 8, 8 + Math.floor(rnd() * 2) * 8);
    }
    return;
  }

  if (mode === 'desert') {
    const pal = [baseHex, shiftHex(baseHex, 0.1), shiftHex(baseHex, -0.1), '#6f4e32'];
    g.fillStyle = pal[0];
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 90; i++) {
      g.fillStyle = pal[1 + Math.floor(rnd() * (pal.length - 1))];
      g.beginPath();
      g.ellipse(rnd() * 256, rnd() * 256, 6 + rnd() * 24, 4 + rnd() * 14, rnd() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
    return;
  }

  if (mode === 'arctic') {
    const pal = [baseHex, '#e2e8f0', '#64748b', '#cbd5e1'];
    g.fillStyle = pal[0];
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 100; i++) {
      g.fillStyle = pal[1 + Math.floor(rnd() * (pal.length - 1))];
      g.beginPath();
      g.ellipse(rnd() * 256, rnd() * 256, 8 + rnd() * 26, 5 + rnd() * 16, rnd() * Math.PI, 0, Math.PI * 2);
      g.fill();
    }
    return;
  }

  if (mode === 'tiger_stripe') {
    const pal = [baseHex, shiftHex(baseHex, -0.12), '#172419', shiftHex(baseHex, 0.08)];
    g.fillStyle = pal[0];
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 85; i++) {
      g.fillStyle = pal[1 + Math.floor(rnd() * (pal.length - 1))];
      g.beginPath();
      g.ellipse(rnd() * 256, rnd() * 256, 18 + rnd() * 28, 3 + rnd() * 6, (rnd() - 0.5) * 0.45, 0, Math.PI * 2);
      g.fill();
    }
    return;
  }

  if (mode === 'shemagh') {
    const cream = baseHex || '#dbd1bc';
    const check = '#2b2b27';
    const warmLine = '#8b4b38';
    g.fillStyle = cream;
    g.fillRect(0, 0, 256, 256);
    g.fillStyle = check;
    const step = 16;
    for (let y = 0; y < 256; y += step) {
      for (let x = 0; x < 256; x += step) {
        if (((x / step) + (y / step)) % 2 === 0) {
          g.globalAlpha = 0.72;
          g.fillRect(x + 2, y + 2, 5, 5);
          g.fillRect(x + 9, y + 9, 5, 5);
        } else {
          g.globalAlpha = 0.28;
          g.fillRect(x + 4, y + 4, 8, 2);
          g.fillRect(x + 4, y + 10, 8, 2);
        }
      }
    }
    g.globalAlpha = 0.85;
    g.fillStyle = warmLine;
    g.fillRect(0, 224, 256, 6);
    g.fillRect(0, 236, 256, 3);
    g.globalAlpha = 1;
    return;
  }

  // solid_tactical / classic_t / solid: vải dã chiến tự nhiên có sờn nhẹ (T) hoặc dệt chéo (CT)
  g.fillStyle = baseHex;
  g.fillRect(0, 0, 256, 256);
  if (mode !== 'solid') {
    const dark = shiftHex(baseHex, -0.055);
    const light = shiftHex(baseHex, 0.045);
    g.globalAlpha = mode === 'classic_t' ? 0.42 : 0.28;
    for (let i = 0; i < 180; i++) {
      g.fillStyle = rnd() > 0.5 ? dark : light;
      const x = rnd() * 256;
      const y = rnd() * 256;
      g.fillRect(x, y, 2 + rnd() * 16, 1 + rnd() * 3);
    }
    g.globalAlpha = 1;
  }
}

function buildClothOrCustomTexture(cacheKey, mode, baseHex, customDataUrl, seedInit, repeat = 2.2) {
  const fullKey = `${cacheKey}:${mode}:${baseHex}:${customDataUrl ? customDataUrl.length + customDataUrl.slice(-24) : ''}`;
  if (camoMaps.has(fullKey)) return camoMaps.get(fullKey);

  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  drawPattern(g, mode, baseHex, seedInit);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;

  if (customDataUrl && typeof Image !== 'undefined') {
    const img = new Image();
    img.onload = () => {
      g.clearRect(0, 0, 256, 256);
      g.drawImage(img, 0, 0, 256, 256);
      tex.needsUpdate = true;
    };
    img.src = customDataUrl;
  }

  camoMaps.set(fullKey, tex);
  return tex;
}

function actorFaceTexture(team, faceMode, variant = 0) {
  const key = `${team}:${faceMode}:${variant}`;
  if (faceMaps.has(key)) return faceMaps.get(key);

  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');

  const isBearded = faceMode === 'open_bearded';
  const isOpenFace = faceMode === 'open' || faceMode === 'sunglasses' || faceMode === 'open_bearded';
  const baseSkin = team === 'A' ? '#c28864' : '#cc9674';
  const warmSkin = team === 'A' ? '#ae6f4d' : '#bc7c5b';
  const shadowSkin = team === 'A' ? '#78442c' : '#824c34';

  g.fillStyle = baseSkin;
  g.fillRect(0, 0, 512, 512);

  const blush = (cx, cy, rx, ry, col, alpha) => {
    g.save();
    g.globalAlpha = alpha;
    const grd = g.createRadialGradient(cx, cy, rx * 0.1, cx, cy, Math.max(rx, ry));
    grd.addColorStop(0, col);
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.translate(cx, cy);
    g.scale(1, ry / rx);
    g.beginPath();
    g.arc(0, 0, rx, 0, Math.PI * 2);
    g.fill();
    g.restore();
  };

  blush(256, 168, 86, 48, '#e4b494', 0.38);
  blush(256, 275, 21, 58, '#e3b596', 0.42);
  blush(192, 286, 44, 30, warmSkin, 0.38);
  blush(320, 286, 44, 30, warmSkin, 0.38);
  blush(184, 338, 36, 42, shadowSkin, 0.24);
  blush(328, 338, 36, 42, shadowSkin, 0.24);
  blush(256, 412, 42, 34, '#dab092', 0.28);

  blush(208, 228, 42, 24, shadowSkin, 0.56);
  blush(304, 228, 42, 24, shadowSkin, 0.56);
  blush(256, 224, 18, 16, shadowSkin, 0.38);

  // Nếp trán & sống mũi tự nhiên
  g.strokeStyle = 'rgba(84, 42, 26, 0.24)';
  g.lineWidth = 2;
  for (const fy of [146, 162]) {
    g.beginPath();
    g.moveTo(205, fy);
    g.quadraticCurveTo(256, fy - 4, 307, fy);
    g.stroke();
  }
  // Nếp nhăn giữa hai đầu lông mày (vẻ tập trung)
  g.strokeStyle = 'rgba(72, 34, 20, 0.32)';
  g.lineWidth = 2.2;
  for (const fx of [247, 265]) {
    g.beginPath();
    g.moveTo(fx, 196);
    g.lineTo(fx, 214);
    g.stroke();
  }

  // Lỗ mũi & cánh mũi
  blush(241, 316, 9, 6, '#502618', 0.48);
  blush(271, 316, 9, 6, '#502618', 0.48);
  blush(256, 306, 12, 10, '#e6ba9b', 0.24);

  if (isOpenFace) {
    let seed = (team === 'A' ? 913 : 421) + variant * 37;
    const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);

    // Rãnh nhân trung & rãnh cười hai bên miệng
    g.strokeStyle = 'rgba(86, 42, 26, 0.28)';
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(212, 316);
    g.quadraticCurveTo(202, 344, 208, 368);
    g.stroke();
    g.beginPath();
    g.moveTo(300, 316);
    g.quadraticCurveTo(310, 344, 304, 368);
    g.stroke();

    blush(256, 385, 118, 72, '#2d211b', isBearded ? 0.58 : 0.28);
    g.fillStyle = '#201611';
    const count = isBearded ? 3800 : 1900;
    for (let i = 0; i < count; i++) {
      const ang = rnd() * Math.PI;
      const rad = 42 + rnd() * 90;
      const sx = 256 + Math.cos(ang) * rad * 1.18;
      const sy = 330 + Math.sin(ang) * rad * 0.94;
      if (sy > 322 && sy < 452 && !(Math.abs(sx - 256) < 36 && sy > 338 && sy < 366)) {
        g.globalAlpha = (isBearded ? 0.34 : 0.14) + rnd() * 0.28;
        g.fillRect(sx, sy, isBearded ? 2.2 : 1.7, isBearded ? 2.8 : 2.1);
      }
    }
    g.globalAlpha = 1;

    blush(256, 324, 14, 14, shadowSkin, 0.26);
    g.fillStyle = '#8b4d40';
    g.globalAlpha = 0.68;
    g.beginPath();
    g.moveTo(222, 352);
    g.quadraticCurveTo(244, 341, 256, 345);
    g.quadraticCurveTo(268, 341, 290, 352);
    g.quadraticCurveTo(256, 356, 222, 352);
    g.fill();

    g.fillStyle = '#a36153';
    g.globalAlpha = 0.54;
    g.beginPath();
    g.moveTo(226, 354);
    g.quadraticCurveTo(256, 369, 286, 354);
    g.quadraticCurveTo(256, 360, 226, 354);
    g.fill();

    g.strokeStyle = 'rgba(54, 24, 18, 0.72)';
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(220, 353);
    g.quadraticCurveTo(256, 357, 292, 353);
    g.stroke();
    g.globalAlpha = 1;

    // Vết sẹo chiến trận tinh tế cho một số variant
    if (variant === 1 || variant === 3) {
      g.strokeStyle = 'rgba(130, 62, 52, 0.5)';
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(variant === 1 ? 286 : 196, variant === 1 ? 196 : 254);
      g.quadraticCurveTo(variant === 1 ? 294 : 212, variant === 1 ? 228 : 276, variant === 1 ? 298 : 226, variant === 1 ? 256 : 294);
      g.stroke();
    }
  }

  let pSeed = 1337 + variant * 17;
  const prnd = () => ((pSeed = (Math.imul(pSeed, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 1400; i++) {
    g.fillStyle = prnd() > 0.5 ? 'rgba(90,46,28,0.1)' : 'rgba(255,220,195,0.08)';
    g.fillRect(prnd() * 512, 90 + prnd() * 340, 1.5, 1.5);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  faceMaps.set(key, tex);
  return tex;
}

function irisTexture(team) {
  if (irisMaps.has(team)) return irisMaps.get(team);
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const outerCol = team === 'A' ? '#3b2416' : '#26435e';
  const innerCol = team === 'A' ? '#7a4b29' : '#4b7ea6';

  const bg = g.createRadialGradient(64, 64, 14, 64, 64, 62);
  bg.addColorStop(0, innerCol);
  bg.addColorStop(0.68, outerCol);
  bg.addColorStop(0.92, '#10151c');
  bg.addColorStop(1, '#0b0e12');
  g.fillStyle = bg;
  g.fillRect(0, 0, 128, 128);

  g.fillStyle = '#060709';
  g.beginPath();
  g.arc(64, 64, 21, 0, Math.PI * 2);
  g.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  irisMaps.set(team, tex);
  return tex;
}

function patchTexture(style) {
  if (!style || style === 'none') return null;
  if (patchMaps.has(style)) return patchMaps.get(style);
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 128, 128);

  if (style === 'swat_shield') {
    g.fillStyle = '#151c28';
    g.strokeStyle = '#8b95a5';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(22, 18);
    g.lineTo(106, 18);
    g.lineTo(102, 72);
    g.lineTo(64, 114);
    g.lineTo(26, 72);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = '#d4dbe4';
    g.font = 'bold 26px Segoe UI, Arial, sans-serif';
    g.textAlign = 'center';
    g.fillText('CT', 64, 68);
  } else if (style === 't_emblem') {
    g.fillStyle = '#a62622';
    g.strokeStyle = '#e0b341';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(22, 22);
    g.lineTo(106, 22);
    g.lineTo(96, 84);
    g.lineTo(64, 114);
    g.lineTo(32, 84);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = '#f2cc55';
    g.beginPath();
    g.arc(64, 58, 18, 0, Math.PI * 2);
    g.fill();
  } else {
    g.beginPath();
    g.arc(64, 64, 56, 0, Math.PI * 2);
    g.fillStyle = '#171d26';
    g.fill();
    g.lineWidth = 6;
    g.strokeStyle = '#8f9aa8';
    g.stroke();
    g.strokeStyle = '#b97732';
    g.lineWidth = 8;
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(30, 74);
    g.lineTo(48, 52);
    g.lineTo(64, 68);
    g.lineTo(80, 52);
    g.lineTo(98, 74);
    g.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  patchMaps.set(style, tex);
  return tex;
}

const mats = new Map();
function teamMats(team, variant = 0) {
  const rawCfg = getTeamSkin(team);
  const arch = getArchetype(team, variant, rawCfg);
  const sig = `${team}:v${arch.variant}:${colorblindEnabled ? 1 : 0}:${arch.uniform}:${arch.pants}:${arch.vest}:${arch.pouch}:${arch.helmet}:${arch.boot}:${arch.mask}:${arch.glove}:${arch.glass}:${arch.headgearCol}:${arch.camo}:${arch.helmetCamo}:${arch.headgear}:${arch.face}:${arch.patch}:${arch.uniformTexture ? arch.uniformTexture.length : 0}:${arch.helmetTexture ? arch.helmetTexture.length : 0}:${rawCfg.accent}`;
  const mapKey = `${team}:${arch.variant}`;
  const existing = mats.get(mapKey);
  if (existing && existing._sig === sig) return existing;
  if (existing) disposeMatSet(existing);

  const cbPal = colorblindEnabled ? { A: '#f97316', B: '#38bdf8' } : null;
  const accentHex = (cbPal && cbPal[team]) || rawCfg.accent || TEAM_COLORS[team] || '#2589ff';
  const accent = new THREE.Color(accentHex);

  if (cloth === undefined) cloth = clothTextures();
  if (corduraSet === undefined) corduraSet = corduraTextures();
  if (leatherSet === undefined) leatherSet = leatherTextures();
  if (skinNormal === undefined) skinNormal = skinNormalTexture();

  const fab = (c, r = 0.92) => new THREE.MeshPhysicalMaterial({
    color: c,
    roughness: r,
    metalness: 0,
    roughnessMap: fabricRough,
    sheen: 0.25,
    sheenRoughness: 0.78,
    sheenColor: new THREE.Color(0x9a9b94),
    ...(cloth ? { map: cloth.map, normalMap: cloth.normal, normalScale: new THREE.Vector2(0.55, 0.55) } : {}),
  });

  const corduraMat = (c, r = 0.88) => new THREE.MeshPhysicalMaterial({
    color: c,
    roughness: r,
    metalness: 0.02,
    sheen: 0.16,
    sheenRoughness: 0.8,
    sheenColor: new THREE.Color(0x838890),
    ...(corduraSet
      ? { map: corduraSet.map, normalMap: corduraSet.normal, normalScale: new THREE.Vector2(0.65, 0.65), roughnessMap: corduraSet.orm }
      : { roughnessMap: fabricRough }),
  });

  const leatherMat = (c, r = 0.64) => new THREE.MeshPhysicalMaterial({
    color: c,
    roughness: r,
    metalness: 0.02,
    clearcoat: 0.06,
    clearcoatRoughness: 0.68,
    ...(leatherSet
      ? { map: leatherSet.map, normalMap: leatherSet.normal, normalScale: new THREE.Vector2(0.55, 0.55), roughnessMap: leatherSet.orm }
      : {}),
  });

  const seed = (team === 'B' ? 0x51a7 : 0x7a31) + arch.variant * 41;
  const uniTex = buildClothOrCustomTexture(`uni-${team}-v${arch.variant}`, arch.camo, arch.uniform, arch.uniformTexture, seed, 2.2);
  const pantsTex = arch.uniformTexture
    ? uniTex
    : buildClothOrCustomTexture(`pants-${team}-v${arch.variant}`, arch.camo, arch.pants || arch.uniform, '', seed + 19, 2.2);
  const hasHelmetTex = Boolean(arch.helmetTexture) || (arch.helmetCamo && arch.helmetCamo !== 'solid');
  const helmetTex = hasHelmetTex
    ? buildClothOrCustomTexture(`helm-${team}-v${arch.variant}`, arch.helmetCamo || 'woodland', arch.helmet, arch.helmetTexture, seed + 73, arch.helmetCamo === 'shemagh' ? 2.8 : 1.8)
    : null;
  const shemaghTex = arch.helmetCamo === 'shemagh'
    ? (helmetTex || buildClothOrCustomTexture(`shemagh-${team}-v${arch.variant}`, 'shemagh', '#dbd1bc', '', seed + 91, 2.8))
    : null;

  const pTex = patchTexture(arch.patch);
  const fTex = actorFaceTexture(team, arch.face, arch.variant);
  const iTex = irisTexture(team);

  const m = {
    _sig: sig,
    uniform: new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: uniTex,
      roughness: 0.91,
      metalness: 0,
      roughnessMap: fabricRough,
      sheen: 0.24,
      sheenRoughness: 0.78,
      sheenColor: new THREE.Color(0xaab0ba),
      ...(cloth ? { normalMap: cloth.normal, normalScale: new THREE.Vector2(0.55, 0.55) } : {}),
    }),
    pants: new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: pantsTex,
      roughness: 0.92,
      metalness: 0,
      roughnessMap: fabricRough,
      sheen: 0.2,
      sheenRoughness: 0.8,
      ...(cloth ? { normalMap: cloth.normal, normalScale: new THREE.Vector2(0.52, 0.52) } : {}),
    }),
    vest: corduraMat(arch.vest, 0.88),
    pouch: corduraMat(arch.pouch, 0.9),
    helmet: new THREE.MeshPhysicalMaterial({
      color: hasHelmetTex ? 0xffffff : arch.helmet,
      map: helmetTex,
      roughness: arch.helmetCamo === 'shemagh' ? 0.92 : 0.68,
      metalness: arch.helmetCamo === 'shemagh' ? 0 : 0.03,
      clearcoat: arch.helmetCamo === 'shemagh' ? 0 : 0.04,
      clearcoatRoughness: 0.68,
      roughnessMap: fabricRough,
      ...(cloth ? { normalMap: cloth.normal, normalScale: new THREE.Vector2(0.28, 0.28) } : {}),
    }),
    headgear: shemaghTex
      ? new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: shemaghTex,
        roughness: 0.92,
        metalness: 0,
        sheen: 0.28,
        sheenRoughness: 0.8,
        roughnessMap: fabricRough,
        ...(cloth ? { normalMap: cloth.normal, normalScale: new THREE.Vector2(0.45, 0.45) } : {}),
      })
      : fab(arch.headgearCol || arch.helmet, 0.91),
    boot: leatherMat(arch.boot, 0.64),
    mask: shemaghTex
      ? new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        map: shemaghTex,
        roughness: 0.93,
        metalness: 0,
        sheen: 0.25,
        sheenRoughness: 0.82,
        roughnessMap: fabricRough,
        ...(cloth ? { normalMap: cloth.normal, normalScale: new THREE.Vector2(0.45, 0.45) } : {}),
      })
      : fab(arch.mask, 0.94),
    // Tuyệt đối không dùng emissive phát sáng trên trang phục quân sự.
    team: new THREE.MeshStandardMaterial({
      color: accent,
      roughness: 0.85,
      metalness: 0.02,
      emissive: 0x000000,
    }),
    skin: GUN_MAT.skin,
    face: new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: fTex,
      ...(skinNormal ? { normalMap: skinNormal, normalScale: new THREE.Vector2(0.36, 0.36) } : {}),
      roughness: 0.66,
      metalness: 0,
      sheen: 0.16,
      sheenRoughness: 0.68,
      sheenColor: new THREE.Color(0xf4a688),
      clearcoat: 0.04,
      clearcoatRoughness: 0.72,
    }),
    hair: new THREE.MeshPhysicalMaterial({
      color: team === 'A' ? 0x1e1814 : 0x261e18,
      roughness: 0.86,
      metalness: 0,
      sheen: 0.14,
      sheenRoughness: 0.78,
      ...(cloth ? { normalMap: cloth.normal, normalScale: new THREE.Vector2(0.32, 0.32) } : {}),
    }),
    glove: leatherMat(arch.glove, 0.66),
    glass: new THREE.MeshPhysicalMaterial({
      color: arch.glass,
      roughness: 0.14,
      metalness: 0.58,
      clearcoat: 0.42,
      clearcoatRoughness: 0.16,
    }),
    metal: new THREE.MeshStandardMaterial({ color: 0x4b5058, roughness: 0.4, metalness: 0.84 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xc59b38, roughness: 0.32, metalness: 0.86 }),
    copper: new THREE.MeshStandardMaterial({ color: 0xb86d3a, roughness: 0.34, metalness: 0.84 }),
    eye: new THREE.MeshStandardMaterial({ color: 0xffffff, map: iTex, roughness: 0.16, metalness: 0.02 }),
    sclera: new THREE.MeshStandardMaterial({ color: 0xeee7df, roughness: 0.32, metalness: 0 }),
    patch: pTex
      ? new THREE.MeshStandardMaterial({ map: pTex, roughness: 0.84, metalness: 0.02, transparent: true, alphaTest: 0.12 })
      : fab(arch.uniform, 0.91),
  };
  mats.set(mapKey, m);
  return m;
}

function disposeMatSet(set) {
  for (const [k, mat] of Object.entries(set)) {
    if (k === '_sig' || !mat || mat === GUN_MAT.skin) continue;
    if (typeof mat.dispose === 'function') mat.dispose();
  }
}

export function setTeamColorblind(enabled) {
  colorblindEnabled = !!enabled;
  for (const m of mats.values()) {
    if (!m || !m.team) continue;
    const keyTeam = m._sig && m._sig.startsWith('A:') ? 'A' : 'B';
    const cfg = getTeamSkin(keyTeam);
    const pal = colorblindEnabled ? { A: '#f97316', B: '#38bdf8' } : { A: cfg.accent || '#ff4b36', B: cfg.accent || '#2589ff' };
    m.team.color.set(pal[keyTeam]);
    m.team.emissive.setHex(0x000000);
  }
}

export function refreshCharacterMaterials() {
  for (const m of mats.values()) disposeMatSet(m);
  mats.clear();
  for (const entry of geoCache.values()) {
    for (const geo of Object.values(entry)) {
      if (geo && typeof geo.dispose === 'function') geo.dispose();
    }
  }
  geoCache.clear();
  for (const tex of camoMaps.values()) {
    if (tex && typeof tex.dispose === 'function') tex.dispose();
  }
  camoMaps.clear();
  for (const tex of faceMaps.values()) {
    if (tex && typeof tex.dispose === 'function') tex.dispose();
  }
  faceMaps.clear();
  refreshGlbCharacterSkins();
}

// 3 mức LOD theo khoảng cách chuẩn (0m, 15m, 40m). Cache hình học đã gộp theo (archetype, part, lod).
const LOD_DISTANCES = [0, 15, 40];
const geoCache = new Map();

function buildMeshGroup(entry, m, castShadow) {
  const g = new THREE.Group();
  for (const [name, geo] of Object.entries(entry)) {
    const mesh = new THREE.Mesh(geo, m[name] || m.uniform);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    g.add(mesh);
  }
  return g;
}

function part(key, team, build, shadow = true, variant = 0) {
  const cfg = getTeamSkin(team);
  const arch = getArchetype(team, variant, cfg);
  const ck = `${arch.team}:${arch.id}:${arch.headgear}:${arch.face}:${arch.fingerless ? 1 : 0}:${arch.patch}:${arch.shortSleeves ? 1 : 0}:${arch.rolledSleeves ? 1 : 0}:${key}`;
  const m = teamMats(team, variant);
  const lod = new THREE.LOD();

  for (let lv = 0; lv < 3; lv++) {
    const lck = `${ck}:lod${lv}`;
    let entry = geoCache.get(lck);
    if (!entry) {
      const parts = build(arch, lv);
      entry = {};
      for (const [name, geos] of Object.entries(parts)) {
        if (!geos || !geos.length) continue;
        const keepUv = geos.every((g) => g.userData && g.userData.keepUv);
        const merged = mergeAll(geos);
        entry[name] = keepUv ? merged : planarUV(merged);
      }
      geoCache.set(lck, entry);
    }
    const grp = buildMeshGroup(entry, m, lv === 0 ? shadow : false);
    lod.addLevel(grp, LOD_DISTANCES[lv]);
  }
  return lod;
}

const V = (a) => new THREE.Vector3(a[0], a[1], a[2]);
const smooth01 = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function elbow(s, h, l1, l2, hint) {
  const S = V(s);
  const H = V(h);
  const d = Math.min(S.distanceTo(H), l1 + l2 - 0.002);
  const dir = H.clone().sub(S).normalize();
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const hh = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const hv = V(hint);
  const perp = hv.sub(dir.clone().multiplyScalar(hv.dot(dir))).normalize();
  return S.clone().add(dir.multiplyScalar(a)).add(perp.multiplyScalar(hh)).toArray();
}

// WeaponSocket theo từng vũ khí: đặt báng tựa sát hõm vai phải (không xuyên ra sau lưng/ngực),
// hai tay đặt chuẩn lên tay cầm cò và ốp lót nòng.
export const WEAPON_SOCKETS = Object.freeze({
  1:  { pos: [0.072, -0.055, -0.295], rot: [0.03, 0.34, 0], scale: 1.0,  grip: [0, -0.092, 0.11],  fore: [0, -0.014, -0.24] }, // rifle
  2:  { pos: [0.036, -0.048, -0.35],  rot: [0.02, 0.08, 0], scale: 1.0,  grip: [0, -0.070, 0.07],  fore: [-0.015, -0.072, 0.072], pistol: true }, // pistol
  3:  { pos: [0.072, -0.055, -0.295], rot: [0.03, 0.34, 0], scale: 1.0,  grip: [0, -0.082, 0.11],  fore: [0, -0.025, -0.26] }, // shotgun
  4:  { pos: [0.072, -0.055, -0.295], rot: [0.03, 0.34, 0], scale: 1.0,  grip: [0, -0.090, 0.11],  fore: [0, -0.006, -0.24] }, // ak
  5:  { pos: [0.070, -0.055, -0.295], rot: [0.03, 0.30, 0], scale: 1.0,  grip: [0, -0.085, 0.105], fore: [0, -0.008, -0.21] }, // smg
  6:  { pos: [0.076, -0.052, -0.31],  rot: [0.03, 0.33, 0], scale: 0.92, grip: [0, -0.088, 0.11],  fore: [0, -0.014, -0.25] }, // sniper
  7:  { pos: [0.075, -0.058, -0.30],  rot: [0.03, 0.34, 0], scale: 0.94, grip: [0, -0.090, 0.11],  fore: [0, -0.014, -0.25] }, // lmg
  8:  { pos: [0.036, -0.048, -0.35],  rot: [0.02, 0.08, 0], scale: 1.0,  grip: [0, -0.076, 0.072], fore: [-0.016, -0.078, 0.074], pistol: true }, // deagle
  9:  { pos: [0.072, -0.055, -0.295], rot: [0.03, 0.34, 0], scale: 1.0,  grip: [0, -0.082, 0.11],  fore: [0, -0.020, -0.25] }, // autoshotgun
  10: { pos: [0.145, -0.095, -0.24],  rot: [-0.15, 0.12, 0], scale: 1.0, grip: [0, -0.020, 0.02],  fore: [-0.14, -0.14, -0.20], melee: true }, // knife
});

export function socketWorldPoint(slot, localArr) {
  const sk = WEAPON_SOCKETS[slot] || WEAPON_SOCKETS[1];
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(...sk.pos),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(...sk.rot)),
    new THREE.Vector3(sk.scale, sk.scale, sk.scale)
  );
  return new THREE.Vector3(...localArr).applyMatrix4(m).toArray();
}

function buildHandBlock(P, sx, hand, wristPt, arch, lod, sk) {
  const hp = V(hand);
  const wPt = V(wristPt);
  const dir = hp.clone().sub(wPt);
  if (dir.lengthSq() < 1e-6) dir.set(0, 0, -1);
  else dir.normalize();

  // Xoay bàn tay hướng dọc trục cẳng tay -> vũ khí để cổ tay & ngón ôm đúng vào tay cầm/ốp lót
  const qBase = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), dir);
  const qTilt = new THREE.Quaternion().setFromEuler(
    sx > 0
      ? new THREE.Euler(sk.pistol ? 0.18 : 0.32, 0, -0.18)
      : new THREE.Euler(sk.melee ? 0.2 : sk.pistol ? 0.18 : -0.06, 0, sk.pistol || sk.melee ? 0.25 : 0.95)
  );
  qBase.multiply(qTilt);
  const eul = new THREE.Euler().setFromQuaternion(qBase);
  const rot = [eul.x, eul.y, eul.z];
  const place = (g) => { xform(g, { r: rot, p: [hp.x, hp.y, hp.z] }); return g; };

  P.glove.push(place(rbox(0.05, 0.028, 0.056, 0.008, 0, 0, 0.006)));

  if (lod >= 2) return;
  if (lod === 1) {
    // LOD1: ngón tay gộp gọn
    (arch.fingerless ? P.skin : P.glove).push(place(rbox(0.046, 0.024, 0.036, 0.006, 0, -0.01, -0.032)));
    return;
  }

  // LOD0: cổ tay + giáp bảo vệ khớp ngón (knuckle guard) + 4 ngón tay ôm cò/ốp lót + ngón cái
  P.glove.push(place(rbox(0.052, 0.026, 0.018, 0.004, 0, 0, 0.04)));
  P.vest.push(place(rbox(0.05, 0.012, 0.016, 0.004, 0, 0.015, -0.012)));
  const seg = 6;
  for (let fi = 0; fi < 4; fi++) {
    const fx = (-0.015 + fi * 0.01) * sx;
    const p0 = [fx, 0.003, -0.022];
    const p1 = [fx, -0.01, -0.042];
    const p2 = [fx, -0.026, -0.042];
    P.glove.push(place(limb(p0, p1, 0.0064, 0.0058, seg)));
    (arch.fingerless ? P.skin : P.glove).push(place(limb(p1, p2, 0.0058, 0.005, seg)));
  }
  const t0 = [-sx * 0.02, 0.005, 0.016];
  const t1 = [-sx * 0.026, 0.013, -0.012];
  const t2 = [-sx * 0.028, 0.016, -0.036];
  P.glove.push(place(limb(t0, t1, 0.0095, 0.0085, 6)));
  (arch.fingerless ? P.skin : P.glove).push(place(limb(t1, t2, 0.0085, 0.0072, 6)));
}

// Tay & găng chiến thuật: hỗ trợ áo dài tay lẫn áo xắn tay trần cẳng tay (Guerilla / Desert).
function armsFor(team, slot, variant = 0) {
  return part(`arms${slot}`, team, (arch, lod) => {
    const P = { uniform: [], glove: [], skin: [], vest: [], metal: [], glass: [], patch: [] };
    const sk = WEAPON_SOCKETS[slot] || WEAPON_SOCKETS[1];
    const holdR = socketWorldPoint(slot, sk.grip);
    const holdL = sk.melee ? sk.fore : socketWorldPoint(slot, sk.fore);
    const segR = lod === 0 ? 14 : lod === 1 ? 8 : 6;
    const segL = lod === 0 ? 8 : 5;

    for (const sx of [1, -1]) {
      const hand = sx > 0 ? holdR : holdL;
      const shoulder = [sx * 0.184, 0.02, 0.015];
      const el = elbow(shoulder, hand, 0.305, 0.295, [sx * 0.85, -1, 0.12]);
      const wristPt = [
        el[0] * 0.16 + hand[0] * 0.84,
        el[1] * 0.16 + hand[1] * 0.84,
        el[2] * 0.16 + hand[2] * 0.84,
      ];

      // Vai & cơ delta điêu khắc
      if (lod === 0) {
        P.uniform.push(sculptedEllipsoid(0.058, 0.064, 0.06, (v) => {
          if (v.y > 0.01) v.x *= 0.9;
          if (Math.abs(v.x) > 0.025 && v.y < 0) v.x *= 1.05;
        }, shoulder[0], shoulder[1], shoulder[2], 14, 9));
      } else {
        P.uniform.push(ellipsoid(0.055, 0.06, 0.056, shoulder[0], shoulder[1], shoulder[2], 8, 6));
      }

      if (arch.shortSleeves) {
        // Áo xắn tay kiểu Guerilla: tay áo ngắn tới giữa bắp tay, lộ bắp tay & cẳng tay cơ bắp
        const cuffPt = [
          shoulder[0] * 0.48 + el[0] * 0.52,
          shoulder[1] * 0.48 + el[1] * 0.52,
          shoulder[2] * 0.48 + el[2] * 0.52,
        ];
        P.uniform.push(limb(shoulder, cuffPt, 0.056, 0.06, segR));
        if (lod === 0) {
          P.skin.push(sculptedLimb(cuffPt, el, (t, ang) => 0.047 - t * 0.003 + Math.sin(t * Math.PI) * (0.005 + 0.003 * Math.cos(ang)), segR, segL));
          P.skin.push(sculptedLimb(el, wristPt, (t, ang) => 0.045 - t * 0.013 + Math.sin(t * Math.PI * 0.68) * (0.005 + 0.003 * Math.sin(ang)), segR, segL));
        } else {
          P.skin.push(limb(cuffPt, el, 0.046, 0.044, segR));
          P.skin.push(limb(el, wristPt, 0.044, 0.032, segR));
        }
        P.skin.push(ellipsoid(0.044, 0.044, 0.044, el[0], el[1], el[2], segL + 2, 6));
      } else if (arch.rolledSleeves) {
        // Tay áo xắn trên khuỷu tay: vòng gấu tay áo dày + cẳng tay trần cơ bắp
        const cuffEnd = [
          el[0] * 0.85 + wristPt[0] * 0.15,
          el[1] * 0.85 + wristPt[1] * 0.15,
          el[2] * 0.85 + wristPt[2] * 0.15,
        ];
        const cuffStart = [
          el[0] * 0.96 + shoulder[0] * 0.04,
          el[1] * 0.96 + shoulder[1] * 0.04,
          el[2] * 0.96 + shoulder[2] * 0.04,
        ];
        if (lod === 0) {
          P.uniform.push(sculptedLimb(shoulder, el, (t) => 0.055 - t * 0.007 + Math.sin(t * Math.PI) * 0.006, segR, segL));
          P.uniform.push(limb(cuffStart, cuffEnd, 0.054, 0.052, segR));
          P.skin.push(sculptedLimb(cuffEnd, wristPt, (t) => 0.043 - t * 0.011 + Math.sin(t * Math.PI * 0.7) * 0.005, segR, segL));
        } else {
          P.uniform.push(limb(shoulder, el, 0.053, 0.046, segR));
          P.skin.push(limb(el, wristPt, 0.041, 0.032, segR));
        }
      } else {
        if (lod === 0) {
          P.uniform.push(sculptedLimb(shoulder, el, (t) => 0.055 - t * 0.008 + Math.sin(t * Math.PI) * 0.006 + Math.sin(t * Math.PI * 5) * 0.0014, segR, segL));
          P.uniform.push(sculptedLimb(el, wristPt, (t) => 0.047 - t * 0.011 + (t > 0.88 ? 0.003 : 0) + Math.sin(t * Math.PI * 4) * 0.0015, segR, segL));
          P.uniform.push(ellipsoid(0.048, 0.048, 0.048, el[0], el[1], el[2], 10, 6));
        } else {
          P.uniform.push(limb(shoulder, el, 0.053, 0.045, segR));
          P.uniform.push(limb(el, wristPt, 0.045, 0.035, segR));
        }
      }

      // Đồng hồ chiến thuật trên cổ tay trái ở LOD0
      if (lod === 0 && sx < 0) {
        const wx = el[0] * 0.22 + hand[0] * 0.78;
        const wy = el[1] * 0.22 + hand[1] * 0.78;
        const wz = el[2] * 0.22 + hand[2] * 0.78;
        P.vest.push(ellipsoid(0.034, 0.034, 0.016, wx, wy, wz, 10, 6));
        P.metal.push(rbox(0.022, 0.022, 0.008, 0.002, wx - 0.012, wy + 0.022, wz));
        P.glass.push(rbox(0.016, 0.016, 0.006, 0.0015, wx - 0.014, wy + 0.025, wz));
      }

      buildHandBlock(P, sx, hand, wristPt, arch, lod, sk);

      // Phù hiệu vai đặc nhiệm ở LOD0 (chỉ khi archetype có patch)
      if (lod === 0 && sx < 0 && arch.patch && arch.patch !== 'none') {
        const patchGeo = new THREE.PlaneGeometry(0.058, 0.058, 4, 4);
        const pos = patchGeo.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const px = pos.getX(i);
          const py = pos.getY(i);
          pos.setZ(i, -(px * px + py * py) * 2.0);
        }
        pos.needsUpdate = true;
        patchGeo.computeVertexNormals();
        patchGeo.rotateY(-Math.PI / 2);
        patchGeo.translate(shoulder[0] - 0.058, shoulder[1] - 0.045, shoulder[2] - 0.01);
        patchGeo.userData.keepUv = true;
        P.patch.push(patchGeo);
      }
    }
    return P;
  }, false, variant);
}

// Đùi & túi hộp / bao súng đùi / bọc gối điêu khắc sắc nét tùy biến theo CT vs T.
function legPart(team, side, variant = 0) {
  return part(`thigh${side}`, team, (arch, lod) => {
    const P = { pants: [], vest: [], pouch: [], metal: [] };
    if (lod === 0) {
      P.pants.push(sculptedLimb([0, 0.02, 0], [0, -0.43, 0.01], (t, ang) => {
        const quad = Math.max(0, -Math.cos(ang)) * Math.sin(t * Math.PI) * 0.011;
        const seam = Math.sin(t * Math.PI * 5) * 0.0014;
        return 0.092 - t * 0.025 + quad + seam;
      }, 16, 10));
      P.pants.push(ellipsoid(0.09, 0.094, 0.094, 0, 0.0, 0, 12, 8));
    } else {
      P.pants.push(limb([0, 0.02, 0], [0, -0.43, 0.01], 0.09, 0.068, lod === 1 ? 10 : 8));
    }

    if (lod <= 1) {
      // Túi hộp quần cargo + nắp túi vát + nếp vải
      P.pouch.push(rbox(0.028, 0.138, 0.096, 0.006, side * 0.08, -0.2, 0.004));
      if (lod === 0) {
        P.vest.push(rbox(0.032, 0.028, 0.1, 0.004, side * 0.081, -0.142, 0.004));
        P.metal.push(rbox(0.008, 0.008, 0.008, 0.002, side * 0.094, -0.148, 0.004));
      }
      if (arch.legHolster && side > 0) {
        P.vest.push(curvedArc(0.088, 0.09, 0.022, 0.007, 0, Math.PI * 2, 18, 0, -0.15, 0.003));
        P.pouch.push(rbox(0.038, 0.155, 0.08, 0.007, 0.088, -0.185, 0.01));
        if (lod === 0) {
          P.vest.push(curvedArc(0.082, 0.084, 0.018, 0.006, 0, Math.PI * 2, 18, 0, -0.225, 0.005));
          P.metal.push(rbox(0.024, 0.048, 0.024, 0.004, 0.09, -0.095, -0.01));
          P.vest.push(rbox(0.026, 0.024, 0.044, 0.004, 0.092, -0.108, 0.016)); // báng súng ngắn trong bao đùi
        }
      }
      if (arch.kneePads) {
        P.vest.push(curvedArc(0.071, 0.077, 0.108, 0.018, -Math.PI * 0.34, Math.PI * 0.68, 16, 0, -0.43, -0.016));
        if (lod === 0) {
          P.vest.push(curvedArc(0.068, 0.072, 0.018, 0.007, 0, Math.PI * 2, 16, 0, -0.405, 0.002));
          P.metal.push(rbox(0.074, 0.072, 0.018, 0.006, 0, -0.43, -0.082)); // vỏ nhựa cứng ốp gối
        }
      }
    }
    return P;
  }, true, variant);
}

// Bắp chân + ủng chiến thuật cổ cao có đế gai, mũi giày gia cố & dây buộc.
function shinPart(team, variant = 0) {
  return part('shin', team, (arch, lod) => {
    const P = { pants: [], boot: [], vest: [], metal: [] };
    if (lod === 0) {
      P.pants.push(sculptedLimb([0, 0, 0], [0, -0.34, 0], (t, ang) => {
        const calf = Math.max(0, Math.cos(ang)) * Math.sin(t * Math.PI * 0.9) * 0.013;
        const blouse = t > 0.85 ? 0.007 : 0;
        return 0.066 - t * 0.014 + calf + blouse;
      }, 16, 9));
      P.boot.push(sculptedLimb([0, -0.27, 0], [0, -0.43, 0], (t) => 0.058 - t * 0.004 + (t < 0.18 ? 0.006 : 0), 14, 6));
      P.boot.push(sculptedEllipsoid(0.053, 0.043, 0.136, (v) => {
        if (v.y < -0.01) v.y = -0.02;
        if (v.z < -0.04) v.y *= 0.72;
      }, 0, -0.448, -0.048, 16, 10));
      P.vest.push(rbox(0.108, 0.024, 0.272, 0.006, 0, -0.483, -0.05));
      P.vest.push(rbox(0.098, 0.028, 0.056, 0.008, 0, -0.456, -0.162)); // mũi ủng gia cố
      P.boot.push(rbox(0.098, 0.024, 0.064, 0.006, 0, -0.464, 0.052));
      for (let i = 0; i < 4; i++) {
        const y = -0.335 - i * 0.022;
        const z = -0.056 - i * 0.007;
        P.metal.push(limb([-0.02, y, z], [0.02, y - 0.008, z - 0.004], 0.003, 0.003, 5));
      }
    } else {
      P.pants.push(limb([0, 0, 0], [0, -0.33, 0], 0.065, 0.052, lod === 1 ? 10 : 8));
      P.boot.push(limb([0, -0.29, 0], [0, -0.44, 0], 0.058, 0.054, lod === 1 ? 10 : 8));
      P.boot.push(rbox(0.102, 0.064, 0.262, 0.014, 0, -0.464, -0.048));
    }
    return P;
  }, true, variant);
}

// Thân trên: tách biệt hẳn silhouette CT (áo giáp kevlar / radio / túi đạn cong / bọc cổ) vs T (áo dân sự-quân dụng, dây đai nhẹ, túi chéo / bandolier 3D / balo cuộn bạt).
function torsoPart(team, variant = 0) {
  return part('torso', team, (arch, lod) => {
    const P = { uniform: [], vest: [], pouch: [], metal: [], mask: [], boot: [], brass: [], copper: [] };
    const isL0 = lod === 0;
    const isL2 = lod === 2;

    // Cơ thể người trưởng thành điêu khắc V-taper, khuôn ngực và đường sống lưng tự nhiên
    if (isL0) {
      P.uniform.push(sculptedEllipsoid(0.184, 0.27, 0.12, (v) => {
        const ny = v.y / 0.27;
        const ax = Math.abs(v.x) / 0.184;
        v.x *= 1 - 0.16 * smooth01(0.12, -0.78, ny);
        v.z *= 1 - 0.09 * smooth01(0.2, -0.82, ny);
        if (ny > 0.65) v.y -= 0.036 * smooth01(0.06, 0.18, Math.abs(v.x));
        // Nổi khối ngực nhẹ & rãnh xương sống phía sau
        if (v.z < -0.04 && ny > 0.05 && ny < 0.65) {
          v.z -= 0.011 * smooth01(0.12, 0.55, ax) * Math.sin(smooth01(0.05, 0.65, ny) * Math.PI);
        }
        if (v.z > 0.04 && ax < 0.22 && ny > -0.3 && ny < 0.7) {
          v.z -= 0.01 * (1 - ax / 0.22);
        }
      }, 0, -0.03, 0, 22, 16));
    } else {
      P.uniform.push(ellipsoid(0.18, 0.27, 0.116, 0, -0.03, 0, isL2 ? 8 : 12, isL2 ? 6 : 10));
    }

    // Hông/đũng quần điêu khắc mềm mại thay cho khối vuông
    if (isL0) {
      P.uniform.push(sculptedEllipsoid(0.168, 0.095, 0.112, (v) => {
        const ny = v.y / 0.095;
        if (ny < -0.2) v.z *= 0.88;
        if (v.z > 0.02) v.y += 0.008;
      }, 0, -0.265, 0, 22, 14));
    } else {
      P.uniform.push(ellipsoid(0.165, 0.09, 0.108, 0, -0.265, 0, isL2 ? 8 : 10, isL2 ? 6 : 8));
    }

    // Cổ áo theo trang phục
    if (arch.team === 'B') {
      P.mask.push(curvedArc(0.082, 0.086, 0.056, 0.012, 0, Math.PI * 2, isL2 ? 12 : 18, 0, 0.24, 0));
    } else {
      P.uniform.push(curvedArc(0.086, 0.09, 0.044, 0.011, 0.35, Math.PI * 1.75, isL2 ? 12 : 16, 0, 0.236, 0));
    }

    // Thắt lưng quân dụng + khóa kim loại + bình khói hông
    P.vest.push(curvedArc(0.172, 0.122, 0.044, 0.014, 0, Math.PI * 2, isL2 ? 14 : 22, 0, -0.182, 0));
    if (isL0) {
      P.metal.push(rbox(0.048, 0.034, 0.016, 0.004, 0, -0.182, -0.126));
      P.metal.push(limb([0.178, -0.255, -0.02], [0.178, -0.16, -0.02], 0.024, 0.024, 10));
      P.brass.push(curvedArc(0.025, 0.025, 0.012, 0.004, 0, Math.PI * 2, 10, 0.178, -0.19, -0.02));
    }

    // Trang bị thân theo vestStyle riêng từng archetype
    if (arch.vestStyle === 'tactical_kevlar' || arch.vestStyle === 'chest_rig' || arch.vestStyle === 'light_rig') {
      const heavy = arch.vestStyle === 'tactical_kevlar';
      P.vest.push(sculptedPlate(heavy ? 0.32 : 0.3, heavy ? 0.36 : 0.32, heavy ? 0.054 : 0.042, (v, nx, ny) => {
        v.z += (nx * nx) * 0.024;
        if (ny > 0.52) v.x *= 1 - (ny - 0.52) * 0.42;
      }, 0, 0.02, -0.118, isL2 ? 4 : 10, isL2 ? 4 : 10, 2));
      P.vest.push(sculptedPlate(heavy ? 0.315 : 0.295, heavy ? 0.35 : 0.31, heavy ? 0.05 : 0.04, (v, nx, ny) => {
        v.z -= (nx * nx) * 0.022;
        if (ny > 0.52) v.x *= 1 - (ny - 0.52) * 0.38;
      }, 0, 0.02, 0.116, isL2 ? 4 : 10, isL2 ? 4 : 10, 2));

      if (!isL2) {
        // Đai sườn cummerbund ôm hông áo giáp
        P.vest.push(curvedArc(0.184, 0.132, 0.095, 0.015, Math.PI * 0.2, Math.PI * 0.6, 10, 0, -0.07, 0));
        P.vest.push(curvedArc(0.184, 0.132, 0.095, 0.015, -Math.PI * 0.8, Math.PI * 0.6, 10, 0, -0.07, 0));
        for (const sx of [-1, 1]) {
          P.vest.push(rbox(0.06, 0.042, 0.215, 0.01, sx * 0.142, 0.215, 0));
          if (isL0) {
            P.metal.push(rbox(0.036, 0.018, 0.012, 0.003, sx * 0.135, 0.16, -0.128));
            P.pouch.push(rbox(0.052, 0.014, 0.15, 0.004, sx * 0.142, 0.232, 0)); // đệm vai áo giáp
          }
        }
        if (isL0) {
          // Đai MOLLE ngang ngực + túi admin trước ngực + túi nước/IFAK sau lưng
          for (const my of [0.12, 0.085, 0.05]) P.pouch.push(rbox(0.21, 0.013, 0.014, 0.003, 0, my, -0.142));
          P.pouch.push(rbox(0.14, 0.072, 0.024, 0.005, 0.015, 0.09, -0.148));
          P.vest.push(curvedArc(0.11, 0.098, 0.046, 0.016, Math.PI * 0.35, Math.PI * 1.3, 16, 0, 0.225, 0.01));
          P.pouch.push(rbox(0.19, 0.22, 0.056, 0.012, 0, 0.03, 0.158)); // túi cấp cứu/nước sau lưng
        }
        // 3 túi đạn ngực có nắp gập + băng đạn nhô đầu
        for (const x of [-0.095, 0, 0.095]) {
          P.pouch.push(rbox(0.082, 0.118, 0.042, 0.007, x, -0.05, -0.158));
          if (isL0) {
            P.vest.push(rbox(0.084, 0.028, 0.046, 0.006, x, 0.0, -0.158));
            P.metal.push(rbox(0.054, 0.026, 0.024, 0.003, x, 0.018, -0.156));
          }
        }
      }
    } else if (arch.vestStyle === 'light_webbing') {
      // Desert T: khăn rằn Keffiyeh quàng tam giác có nếp gấp trước ngực + dây đeo chest rig + túi đạn
      if (arch.headgear === 'desert_wrap') {
        const bib = sculptedPlate(0.24, 0.24, 0.034, (v, nx, ny) => {
          v.x *= 0.25 + 0.75 * smooth01(-1, 0.85, ny);
          v.z += (nx * nx) * 0.032 - Math.sin(ny * Math.PI * 3) * 0.005;
        }, 0, 0.11, -0.126, isL2 ? 4 : 8, isL2 ? 4 : 8, 2);
        P.mask.push(bib);
      }
      for (const sx of [-1, 1]) {
        P.vest.push(rbox(0.042, 0.34, 0.024, 0.006, sx * 0.11, 0.04, -0.12));
        P.vest.push(rbox(0.042, 0.34, 0.024, 0.006, sx * 0.11, 0.04, 0.118));
        if (isL0) P.brass.push(rbox(0.036, 0.018, 0.014, 0.003, sx * 0.11, 0.15, -0.128));
      }
      if (!isL2) {
        for (const x of [-0.085, 0.085]) P.pouch.push(rbox(0.088, 0.115, 0.044, 0.008, x, -0.075, -0.138));
      }
    } else if (arch.vestStyle === 'ammo_belt_rig') {
      // Guerilla: dây đai vải ngang bụng & ngực + túi đạn vải thô + nắp khóa đồng
      P.vest.push(curvedArc(0.184, 0.128, 0.052, 0.014, 0, Math.PI * 2, isL2 ? 12 : 18, 0, -0.09, 0));
      if (!isL2) {
        for (const x of [-0.1, 0, 0.1]) {
          P.pouch.push(rbox(0.076, 0.108, 0.042, 0.008, x, -0.09, -0.145));
          if (isL0) P.brass.push(rbox(0.016, 0.016, 0.01, 0.002, x, -0.065, -0.166));
        }
      }
    } else if (arch.vestStyle === 'civilian_jacket') {
      // Urban T: áo khoác dân sự có ve áo mở chữ V, khóa kéo kim loại & túi ngực
      for (const sx of [-1, 1]) {
        P.pouch.push(rbox(0.058, 0.125, 0.03, 0.008, sx * 0.075, 0.14, -0.118));
      }
      if (isL0) {
        P.boot.push(rbox(0.026, 0.28, 0.018, 0.004, 0, 0.02, -0.122));
        P.metal.push(rbox(0.012, 0.26, 0.01, 0.002, 0, 0.015, -0.132));
        P.pouch.push(rbox(0.085, 0.09, 0.03, 0.006, -0.1, -0.08, -0.128));
      }
    } else if (arch.vestStyle === 'bandolier') {
      // Militia: dây đạn chéo vai với các viên đạn 2 phần vỏ đồng + đầu đạn đồng đỏ
      P.vest.push(tubePath([[-0.15, 0.22, -0.12], [-0.03, 0.08, -0.145], [0.14, -0.15, -0.13]], 0.018, isL2 ? 8 : 16, 7));
      if (!isL2) {
        for (let i = 0; i < 5; i++) {
          const t = (i + 0.5) / 5;
          const bx = -0.115 + t * 0.225;
          const by = 0.165 - t * 0.265;
          P.brass.push(limb([bx, by, -0.148], [bx + 0.008, by + 0.026, -0.148], 0.006, 0.006, 7));
          if (isL0) P.copper.push(limb([bx + 0.008, by + 0.026, -0.148], [bx + 0.012, by + 0.039, -0.148], 0.0058, 0.0015, 7));
        }
      }
    }

    // Túi đeo chéo / balo / bộ đàm theo phe
    if (arch.bag === 'radio_chest' || arch.bag === 'radio_comms') {
      if (!isL2) {
        P.pouch.push(rbox(0.068, 0.11, 0.046, 0.01, -0.178, 0.205, -0.01));
        if (isL0) {
          P.metal.push(tubePath([[-0.192, 0.25, -0.01], [-0.198, 0.34, 0.0]], 0.0045, 8, 5));
          P.vest.push(tubePath([[-0.175, 0.22, -0.03], [-0.12, 0.18, -0.13], [-0.08, 0.22, -0.09]], 0.004, 12, 5));
          P.metal.push(rbox(0.026, 0.036, 0.016, 0.003, -0.075, 0.18, -0.135)); // micro PTT trên vai áo
        }
      }
    } else if (arch.bag === 'crossbody_strap') {
      P.vest.push(tubePath([[0.15, 0.22, -0.11], [0.02, 0.05, -0.138], [-0.16, -0.16, -0.12]], 0.015, isL2 ? 8 : 14, 6));
      if (!isL2) P.pouch.push(rbox(0.11, 0.14, 0.065, 0.012, -0.185, -0.22, 0.02));
    } else if (arch.bag === 'messenger_bag') {
      P.vest.push(tubePath([[0.14, 0.22, -0.11], [0.0, 0.06, -0.13], [-0.175, -0.14, -0.02]], 0.016, isL2 ? 8 : 14, 6));
      P.boot.push(rbox(0.095, 0.19, 0.18, 0.016, -0.195, -0.18, 0.02));
    } else if (arch.bag === 'field_backpack') {
      P.pouch.push(rbox(0.24, 0.31, 0.11, 0.02, 0, 0.02, 0.185));
      if (!isL2) {
        P.pouch.push(rbox(0.18, 0.11, 0.065, 0.012, 0, -0.07, 0.255));
        if (isL0) P.vest.push(limb([-0.11, -0.15, 0.2], [0.11, -0.15, 0.2], 0.036, 0.036, 10)); // cuộn bạt dưới đáy balo
      }
    }

    if (isL0) {
      for (const x of [-0.182, 0.182]) {
        P.pouch.push(rbox(0.076, 0.11, 0.068, 0.012, x, -0.225, -0.01));
      }
    }
    return P;
  }, true, variant);
}

// Đầu, khuôn mặt & mũ/khăn trùm đặc trưng cho cả 8 archetype.
function headPart(team, variant = 0) {
  return part(`head_v${variant}`, team, (arch, lod) => {
    const P = { face: [], hair: [], helmet: [], headgear: [], mask: [], glass: [], pouch: [], metal: [], vest: [], brass: [], eye: [], sclera: [] };
    const isL0 = lod === 0;
    const isL2 = lod === 2;
    const hg = arch.headgear;
    const fm = arch.face;
    const isBalaclava = fm === 'balaclava';
    const isWrappedLower = fm === 'wrapped_lower' || hg === 'desert_wrap';

    // Cổ
    ((isBalaclava || isWrappedLower) ? P.mask : P.face).push(
      limb([0, -0.16, 0.004], [0, -0.015, 0], 0.05, 0.046, isL2 ? 8 : 12)
    );

    // Đầu / Mặt điêu khắc
    if (isL0) {
      const faceGeo = sculptedEllipsoid(
        0.078, 0.11, 0.096,
        (v) => {
          const ax = Math.abs(v.x) / 0.078;
          const ny = v.y / 0.11;
          const front = Math.max(0, -v.z / 0.096);
          if (ny < -0.04) {
            v.x *= 1 - 0.34 * smooth01(-0.04, -0.94, ny);
            const jawAngle = smooth01(-0.52, -0.16, ny) * smooth01(0.4, 0.85, ax) * smooth01(-0.05, 0.02, -v.z);
            v.x += Math.sign(v.x || 1) * 0.008 * jawAngle;
          }
          const chinMask = smooth01(-0.48, -0.88, ny) * smooth01(0.45, 0.92, front) * (1 - smooth01(0.05, 0.48, ax));
          v.z -= 0.014 * chinMask;
          v.y -= 0.005 * chinMask;
          const browMask = smooth01(0.06, 0.18, ny) * (1 - smooth01(0.22, 0.38, ny)) * smooth01(0.55, 0.95, front) * (1 - smooth01(0.52, 0.86, ax));
          v.z -= 0.01 * browMask;
          const eyeSocket = smooth01(-0.05, 0.04, ny) * (1 - smooth01(0.09, 0.18, ny)) * smooth01(0.12, 0.34, ax) * (1 - smooth01(0.48, 0.72, ax)) * smooth01(0.45, 0.9, front);
          v.z += 0.011 * eyeSocket;
          if (v.z < -0.04) {
            const noseRidge = (1 - smooth01(0.02, 0.22, ax)) * smooth01(-0.25, -0.1, ny) * (1 - smooth01(0.12, 0.24, ny)) * smooth01(0.52, 0.95, front);
            const noseTip = Math.exp(-Math.pow((ny + 0.15) / 0.08, 2));
            v.z -= (0.014 + 0.01 * noseTip) * noseRidge;
          }
        },
        0, 0.044, -0.004, 24, 18,
        (v) => {
          const ang = Math.atan2(v.x, -v.z);
          const u = Math.max(0.04, Math.min(0.96, 0.5 + (ang / Math.PI) * 0.72));
          const vv = Math.max(0.04, Math.min(0.96, 0.54 + (v.y / 0.23)));
          return [u, vv];
        }
      );
      P.face.push(faceGeo);
    } else {
      P.face.push(ellipsoid(0.078, 0.108, 0.094, 0, 0.044, -0.004, isL2 ? 8 : 12, isL2 ? 6 : 10));
    }

    // Mặt nạ Balaclava (CT SWAT / GIGN / GSG-9)
    if (isBalaclava) {
      if (isL0) {
        const maskGeo = sculptedEllipsoid(
          0.0815, 0.1125, 0.099,
          (v) => {
            const ax = Math.abs(v.x) / 0.0815;
            const ny = v.y / 0.1125;
            const front = Math.max(0, -v.z / 0.099);
            if (ny < -0.04) v.x *= 1 - 0.33 * smooth01(-0.04, -0.94, ny);
            const chinMask = smooth01(-0.48, -0.88, ny) * smooth01(0.45, 0.92, front) * (1 - smooth01(0.05, 0.48, ax));
            v.z -= 0.014 * chinMask;
            if (v.z < -0.04) {
              const noseRidge = (1 - smooth01(0.02, 0.23, ax)) * smooth01(-0.25, -0.1, ny) * (1 - smooth01(0.12, 0.24, ny)) * smooth01(0.52, 0.95, front);
              v.z -= 0.014 * noseRidge;
            }
            const inEyeSlot = smooth01(-0.04, 0.005, ny) * (1 - smooth01(0.135, 0.185, ny)) * (1 - smooth01(0.48, 0.62, ax)) * smooth01(0.55, 0.85, front);
            const noseBridgeCover = (1 - smooth01(0.04, 0.14, ax)) * (1 - smooth01(0.01, 0.07, ny));
            const slitDepth = Math.max(0, inEyeSlot - noseBridgeCover);
            if (slitDepth > 0) v.z += 0.02 * slitDepth;
          },
          0, 0.044, -0.004, 24, 16
        );
        P.mask.push(maskGeo);
      } else {
        P.mask.push(ellipsoid(0.081, 0.111, 0.098, 0, 0.044, -0.004, isL2 ? 8 : 12, isL2 ? 6 : 8));
      }
    } else if (isL0) {
      for (const sx of [-1, 1]) {
        P.face.push(ellipsoid(0.01, 0.024, 0.014, sx * 0.078, 0.038, 0.004, 8, 6));
      }
    }

    // Mắt + mí mắt 3D + lông mày biểu cảm (chỉ vẽ ở LOD0)
    if (isL0) {
      const lidMatTarget = isBalaclava ? P.mask : P.face;
      for (const sx of [-1, 1]) {
        const ex = sx * 0.026;
        const ey = 0.05;
        const ez = -0.085;
        P.sclera.push(ellipsoid(0.011, 0.008, 0.009, ex, ey, ez, 10, 8));
        const iris = ellipsoid(0.006, 0.006, 0.0042, 0, 0, 0, 10, 8);
        const iPos = iris.attributes.position;
        const iUv = iris.attributes.uv;
        for (let i = 0; i < iPos.count; i++) iUv.setXY(i, 0.5 + iPos.getX(i) / 0.012, 0.5 + iPos.getY(i) / 0.012);
        iUv.needsUpdate = true;
        iris.userData.keepUv = true;
        xform(iris, { p: [ex, ey, ez - 0.006] });
        P.eye.push(iris);
        // Viền mí trên & mí dưới 3D giúp đôi mắt sâu có thần
        lidMatTarget.push(tubePath([[ex - 0.011, ey + 0.003, ez - 0.004], [ex, ey + 0.0082, ez - 0.008], [ex + 0.011, ey + 0.003, ez - 0.004]], 0.0021, 6, 4));
        lidMatTarget.push(tubePath([[ex - 0.01, ey - 0.004, ez - 0.004], [ex, ey - 0.0072, ez - 0.007], [ex + 0.01, ey - 0.004, ez - 0.004]], 0.0017, 6, 4));
        // Lông mày 3D hơi cau tạo ánh nhìn tập trung
        P.hair.push(tubePath([[sx * 0.012, 0.064, -0.09], [sx * 0.028, 0.068, -0.087], [sx * 0.044, 0.063, -0.079]], 0.0034, 6, 4));
      }
    }

    // ---------- MŨ / KHĂN TRÙM ĐẶC TRƯNG TỪNG ARCHETYPE ----------
    if (hg === 'pasgt_goggles_brow' || hg === 'pasgt_visor_down' || hg === 'pasgt_earpro') {
      // Mũ bảo hộ PASGT CS cổ điển + giá gắn NVG, thanh ray bên hông & hộp đối trọng sau gáy
      const shell = new THREE.SphereGeometry(1, isL2 ? 10 : isL0 ? 22 : 14, isL2 ? 6 : 12, 0, Math.PI * 2, 0, Math.PI * 0.56);
      shell.scale(0.122, 0.116, 0.144);
      xform(shell, { p: [0, 0.074, 0.006], r: [-0.08, 0, 0] });
      P.helmet.push(shell);

      if (!isL2) {
        P.helmet.push(curvedArc(0.12, 0.14, 0.02, 0.014, Math.PI * 0.65, Math.PI * 0.7, 16, 0, 0.048, 0.008));
        P.vest.push(tubePath([[-0.11, 0.056, 0], [-0.08, -0.022, -0.028], [0, -0.074, -0.054], [0.08, -0.022, -0.028], [0.11, 0.056, 0]], 0.0055, 16, 5));
        if (isL0) {
          P.vest.push(rbox(0.036, 0.032, 0.014, 0.003, 0, 0.132, -0.124)); // đế NVG
          P.metal.push(rbox(0.024, 0.02, 0.01, 0.002, 0, 0.132, -0.13)); // ngàm thép NVG
          P.pouch.push(rbox(0.072, 0.044, 0.028, 0.006, 0, 0.088, 0.145)); // túi đối trọng sau mũ
          for (const sx of [-1, 1]) {
            P.vest.push(rbox(0.014, 0.024, 0.082, 0.003, sx * 0.122, 0.095, -0.012)); // thanh ray ARC bên mũ
          }
        }
      }

      if (hg === 'pasgt_goggles_brow' || hg === 'pasgt_visor_down') {
        const gOnFace = hg === 'pasgt_visor_down' || fm === 'goggles';
        const gY = gOnFace ? 0.052 : 0.114;
        const gZ = gOnFace ? -0.01 : -0.002;
        const gTilt = gOnFace ? 0 : -0.22;
        const gRx = gOnFace ? 0.095 : 0.12;
        const gRz = gOnFace ? 0.106 : 0.142;

        if (!isL2) P.vest.push(curvedArc(gRx + 0.004, gRz + 0.003, 0.024, 0.007, Math.PI * 0.2, Math.PI * 1.6, 20, 0, gY - 0.005, gZ, gTilt));
        P.vest.push(curvedArc(gRx + 0.005, gRz + 0.008, 0.044, 0.014, -0.52, 1.04, isL2 ? 10 : 18, 0, gY, gZ, gTilt));
        P.glass.push(curvedArc(gRx + 0.008, gRz + 0.012, 0.036, 0.006, -0.46, 0.92, isL2 ? 10 : 18, 0, gY, gZ, gTilt));
      }

      if (hg === 'pasgt_earpro') {
        // Khiên kính đạn đạo vểnh lên trán mũ GSG-9 (đặc trưng trong ảnh GSG-9)
        const shield = curvedArc(0.126, 0.148, 0.068, 0.005, -0.62, 1.24, isL2 ? 10 : 18, 0, 0.128, -0.015, -0.55);
        P.glass.push(shield);
        if (!isL2) P.vest.push(curvedArc(0.126, 0.148, 0.012, 0.009, -0.64, 1.28, 16, 0, 0.156, 0.004, -0.55));
      }

      if ((hg === 'pasgt_visor_down' || hg === 'pasgt_earpro') && !isL2) {
        // Tai nghe chụp tai chiến thuật hai bên mũ
        for (const sx of [-1, 1]) {
          P.vest.push(ellipsoid(0.024, 0.046, 0.046, sx * 0.124, 0.062, 0.008, 10, 6));
        }
        if (isL0) {
          P.metal.push(tubePath([[0.128, 0.088, 0.02], [0.132, 0.145, 0.025]], 0.004, 6, 5));
          P.metal.push(tubePath([[-0.12, 0.046, -0.015], [-0.078, -0.012, -0.072], [-0.03, -0.026, -0.095]], 0.0034, 10, 5));
        }
      }
    } else if (hg === 'beret_headset') {
      // Mũ nồi Beret quân sự + tóc cắt ngắn + tai nghe 1 bên & mic
      P.hair.push(sculptedEllipsoid(0.079, 0.088, 0.095, (v) => {
        if (v.z < -0.03 && v.y < 0.045) v.z += 0.024;
      }, 0, 0.054, 0.002, isL2 ? 8 : 16, isL2 ? 6 : 10));
      const crown = ellipsoid(0.112, 0.052, 0.122, -0.016, 0.13, 0.004, isL2 ? 10 : 18, isL2 ? 6 : 12);
      xform(crown, { r: [0.06, 0, 0.22] });
      P.headgear.push(crown);
      P.vest.push(curvedArc(0.084, 0.098, 0.018, 0.01, 0, Math.PI * 2, isL2 ? 12 : 20, 0, 0.098, -0.002));
      if (!isL2) {
        P.brass.push(ellipsoid(0.015, 0.018, 0.005, 0.04, 0.116, -0.098, 8, 6));
        P.vest.push(ellipsoid(0.02, 0.042, 0.042, -0.092, 0.045, 0.008, 10, 6));
        if (isL0) {
          P.metal.push(tubePath([[-0.092, 0.03, -0.015], [-0.07, -0.01, -0.068], [-0.03, -0.025, -0.094]], 0.0035, 10, 5));
        }
      }
    } else if (hg === 'desert_wrap') {
      // Khăn rằn Keffiyeh / Shemagh kẻ caro phủ đỉnh đầu, che miệng mũi, thả vải sau gáy + kính phi công
      const wrapTop = ellipsoid(0.094, 0.074, 0.11, 0, 0.094, 0.006, isL2 ? 10 : 18, isL2 ? 6 : 12);
      P.headgear.push(wrapTop);
      P.headgear.push(curvedArc(0.092, 0.106, 0.028, 0.012, 0, Math.PI * 2, isL2 ? 12 : 20, 0, 0.088, 0.002, -0.08));
      // Vòng dây Agal đen quấn giữ khăn trên trán
      P.vest.push(curvedArc(0.094, 0.109, 0.014, 0.011, 0, Math.PI * 2, isL2 ? 12 : 20, 0, 0.108, 0.004, -0.08));
      // Khăn che mũi miệng + vạt vải phủ hai bên má & thả sau gáy
      P.mask.push(curvedArc(0.084, 0.101, 0.088, 0.015, -Math.PI * 0.5, Math.PI, isL2 ? 10 : 18, 0, -0.01, -0.004));
      const tail = rbox(0.165, 0.16, 0.038, 0.015, 0, -0.018, 0.094);
      xform(tail, { r: [0.16, 0, 0] });
      P.headgear.push(tail);
      if (!isL2) {
        // Kính phi công gọng kim loại & tròng tối phản chiếu (giống ảnh Desert T)
        P.metal.push(rbox(0.02, 0.004, 0.006, 0.001, 0, 0.056, -0.098));
        for (const sx of [-1, 1]) {
          P.metal.push(rbox(0.038, 0.028, 0.006, 0.006, sx * 0.027, 0.049, -0.096));
          P.glass.push(rbox(0.034, 0.024, 0.007, 0.006, sx * 0.027, 0.049, -0.098));
          P.metal.push(limb([sx * 0.046, 0.054, -0.092], [sx * 0.08, 0.052, -0.01], 0.0022, 0.0022, 5));
        }
      }
    } else if (hg === 'bandana_headband') {
      // Guerilla: tóc cắt ngắn + băng đô buộc trán & 2 dải vải buộc sau gáy
      P.hair.push(sculptedEllipsoid(0.08, 0.088, 0.096, (v) => {
        if (v.z < -0.028 && v.y < 0.048) v.z += 0.026;
      }, 0, 0.058, 0.002, isL2 ? 8 : 16, isL2 ? 6 : 10));
      P.headgear.push(curvedArc(0.084, 0.1, 0.032, 0.011, 0, Math.PI * 2, isL2 ? 12 : 22, 0, 0.092, -0.002, -0.06));
      if (!isL2) {
        P.headgear.push(limb([0.01, 0.086, 0.098], [0.048, 0.015, 0.135], 0.012, 0.008, 6));
        P.headgear.push(limb([-0.01, 0.086, 0.098], [-0.04, 0.022, 0.14], 0.012, 0.008, 6));
      }
    } else if (hg === 'beanie_glasses') {
      // Urban T: mũ len knit beanie + kính râm tối màu chống lóa
      const beanie = new THREE.SphereGeometry(1, isL2 ? 10 : 18, isL2 ? 6 : 12, 0, Math.PI * 2, 0, Math.PI * 0.56);
      beanie.scale(0.088, 0.096, 0.106);
      xform(beanie, { p: [0, 0.072, 0.005], r: [-0.06, 0, 0] });
      P.headgear.push(beanie);
      P.headgear.push(curvedArc(0.088, 0.104, 0.032, 0.013, 0, Math.PI * 2, isL2 ? 12 : 20, 0, 0.082, 0.002, -0.06));
      if (!isL2) {
        P.vest.push(curvedArc(0.086, 0.098, 0.012, 0.006, -0.65, 1.3, 14, 0, 0.052, -0.004));
        P.glass.push(rbox(0.034, 0.022, 0.008, 0.003, -0.027, 0.05, -0.096));
        P.glass.push(rbox(0.034, 0.022, 0.008, 0.003, 0.027, 0.05, -0.096));
      }
    } else {
      // backwards_cap (Militia)
      P.hair.push(sculptedEllipsoid(0.079, 0.085, 0.095, (v) => {
        if (v.z < -0.03 && v.y < 0.04) v.z += 0.024;
      }, 0, 0.054, 0.002, isL2 ? 8 : 14, isL2 ? 6 : 10));
      const dome = new THREE.SphereGeometry(1, isL2 ? 10 : 18, isL2 ? 6 : 10, 0, Math.PI * 2, 0, Math.PI * 0.52);
      dome.scale(0.09, 0.082, 0.105);
      xform(dome, { p: [0, 0.082, 0.002] });
      P.headgear.push(dome);
      const brim = rbox(0.135, 0.01, 0.075, 0.004, 0, 0.082, 0.112); // lưỡi trai quay ra sau!
      xform(brim, { r: [-0.08, 0, 0] });
      P.headgear.push(brim);
    }

    // Khăn ống cổ
    if (arch.team === 'B' || hg === 'desert_wrap') {
      P.mask.push(curvedArc(0.088, 0.09, 0.034, 0.018, 0, Math.PI * 2, isL2 ? 12 : 18, 0, -0.105, 0.002));
    }
    return P;
  }, true, variant);
}

function makeNameSprite(name, color) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const g = c.getContext('2d');
  if (g) {
    g.font = 'bold 34px Segoe UI, Arial, sans-serif';
    g.textAlign = 'center';
    g.lineWidth = 6;
    g.strokeStyle = 'rgba(0,0,0,0.8)';
    g.strokeText(name, 128, 44);
    g.fillStyle = color;
    g.fillText(name, 128, 44);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, toneMapped: false }));
  sp.scale.set(1.5, 0.375, 1);
  sp.position.y = 2.2;
  sp.renderOrder = 10;
  return sp;
}

const SLOT_ID = { 1: 'rifle', 2: 'pistol', 3: 'shotgun', 4: 'ak', 5: 'smg', 6: 'sniper', 7: 'lmg', 8: 'deagle', 9: 'autoshotgun', 10: 'knife' };
const gunCache = {};
export function clearGunCache() {
  for (const k of Object.keys(gunCache)) delete gunCache[k];
}
function gunFor(id) {
  if (!gunCache[id]) gunCache[id] = buildGun(id);
  return gunCache[id];
}

export class Character {
  constructor(name, team, showName, variant = 0) {
    this.team = team;
    this.variant = ((Math.floor(Number(variant) || 0) % 4) + 4) % 4;
    this.group = new THREE.Group();
    this.phase = Math.random() * 6;
    this.slot = 1;
    this.lean = 0;
    this.t = Math.random() * 10;
    this.lowerYaw = 0;
    this.dir = 1;
    this.mv = 0;
    this.air = 0;
    this.wasAir = false;
    this.landT = 0;
    this.reloadT = 0;
    this.reloadDur = 1.15;
    this.kickV = 0;
    this.slashT = 0;
    this.slashDur = SLASH_TIME;
    this.slashCombo = 0;
    this.aimT = 0;
    this.ready = 0;
    this.flinchV = 0;
    this.flinchHead = false;
    this.flinchBack = 1;
    this.flinchSide = 0;
    this.wantSlot = 1;
    this.swapT = 0;

    this.glb = getModelMode() === 'glb_mannequin' ? tryBuildGlbCharacter(team, this.variant) : null;
    if (this.glb) {
      this.group.add(this.glb.root);
      this.legs = [];
      this.torso = new THREE.Group();
      this.head = new THREE.Group();
      this.arms = new THREE.Group();
      this.gunHolder = new THREE.Group();
      this.glb.socket.add(this.gunHolder);
    } else {
      this.lower = new THREE.Group();
      this.lower.userData.role = 'lower';
      this.group.add(this.lower);
      this.legs = [];
      for (const sx of [-1, 1]) {
        const hip = new THREE.Group();
        hip.userData.role = 'hip';
        hip.position.set(sx * 0.1, 0.92, 0);
        hip.add(legPart(team, sx, this.variant));
        const knee = new THREE.Group();
        knee.userData.role = 'knee';
        knee.position.set(0, -0.43, 0.01);
        knee.add(shinPart(team, this.variant));
        hip.add(knee);
        this.lower.add(hip);
        this.legs.push({ hip, knee });
      }

      this.torso = new THREE.Group();
      this.torso.userData.role = 'torso';
      this.torso.position.set(0, 1.2, 0);
      this.torso.add(torsoPart(team, this.variant));
      this.group.add(this.torso);

      this.head = new THREE.Group();
      this.head.userData.role = 'head';
      this.head.position.set(0, 1.62, 0);
      this.head.add(headPart(team, this.variant));
      this.group.add(this.head);

      this.arms = new THREE.Group();
      this.arms.userData.role = 'arms';
      this.arms.position.set(0, 1.4, 0);
      this.group.add(this.arms);
      this.gunHolder = new THREE.Group();
      this._applySocketPose(1);
      this.arms.add(this.gunHolder);
    }

    this.guns = {};
    this.armSets = {};
    this.ensureSlot(1);
    this._showSlot(1);

    if (showName) {
      this.label = makeNameSprite(name, TEAM_COLORS[team] || '#ffffff');
      this.group.add(this.label);
    }
    this.group.visible = false;
  }

  _applySocketPose(slot) {
    if (this.glb) {
      if (this.glb.setWeaponSlot) this.glb.setWeaponSlot(slot);
      return;
    }
    const sk = WEAPON_SOCKETS[slot] || WEAPON_SOCKETS[1];
    this.gunHolder.position.set(...sk.pos);
    this.gunHolder.rotation.set(...sk.rot);
    this.gunHolder.scale.setScalar(sk.scale || 1);
  }

  ensureSlot(slot) {
    if (this.guns[slot]) return;
    const id = SLOT_ID[slot];
    if (!id) return;
    const g = gunFor(id).group.clone();
    g.visible = false;
    g.traverse((x) => { x.castShadow = false; });
    this.gunHolder.add(g);
    this.guns[slot] = g;
    if (!this.glb) {
      const a = armsFor(this.team, slot, this.variant);
      a.visible = false;
      this.arms.add(a);
      this.armSets[slot] = a;
    }
  }

  setSlot(slot) {
    if (slot === this.wantSlot) return;
    this.wantSlot = slot;
    this.ensureSlot(slot);
    if (!this.group.visible) { this._showSlot(slot); this.swapT = 0; return; }
    this.swapT = SWAP_TIME;
  }

  _showSlot(slot) {
    this.slot = slot;
    this._applySocketPose(slot);
    for (const [s, g] of Object.entries(this.guns)) g.visible = Number(s) === slot;
    for (const [s, a] of Object.entries(this.armSets)) a.visible = Number(s) === slot;
  }

  flinch(head = false, back = 1, side = 0) {
    if (this.glb) this.glb.playHit(head);
    this.flinchV = 1;
    this.flinchHead = !!head;
    this.flinchBack = back;
    this.flinchSide = side;
  }

  kick(power = 1, isMelee = false) {
    if (this.glb) this.glb.playFire();
    if (isMelee || this.slot === 10) {
      this.slashT = this.slashDur;
      this.slashCombo ^= 1;
      this.aimT = 0.9;
      return;
    }
    this.kickV = Math.min(1.2, power);
    this.aimT = 0.9;
  }

  reload(dur = 1.15) {
    if (this.glb && this.glb.playReload) this.glb.playReload();
    this.reloadDur = Math.max(0.4, dur);
    this.reloadT = this.reloadDur;
  }

  animate(dt, speed, pitch, airborne, o = {}) {
    const c = Math.min(1, Math.max(0, o.crouch || 0));
    let swap = 0;
    if (this.swapT > 0) {
      this.swapT -= dt;
      swap = swapAmount(this.swapT);
      if (this.swapT <= SWAP_TIME / 2 && this.slot !== this.wantSlot) this._showSlot(this.wantSlot);
      if (this.swapT <= 0 && this.slot !== this.wantSlot) this._showSlot(this.wantSlot);
    }
    if (this.glb) { this.glb.update(dt, speed, pitch, airborne, c > 0.5); return; }

    this.t += dt;
    const isAir = !!airborne;
    if (this.wasAir && !isAir && c < 0.5) this.landT = LAND_TIME;
    this.wasAir = isAir;
    if (this.landT > 0) this.landT = Math.max(0, this.landT - dt);
    if (this.reloadT > 0) this.reloadT = Math.max(0, this.reloadT - dt);
    if (this.slashT > 0) this.slashT = Math.max(0, this.slashT - dt);

    const dip = landDip(this.landT);
    const rp = reloadPose(this.reloadT, this.reloadDur);
    const sp = slashPose(this.slashT, this.slashDur, this.slashCombo);

    const k = Math.min(speed / 5.6, 1);
    const g = gaitParams(speed, c);
    this.mv = damp(this.mv, g.moving, 12, dt);
    this.air = damp(this.air, isAir ? 1 : 0, 14, dt);
    const mv = this.mv * (1 - this.air);

    const a = o.vx !== undefined && speed > 0.35 ? headingAngle(o.vx, o.vz, o.yaw || 0) : 0;
    const tg = lowerBodyTarget(a, speed);
    this.lowerYaw = damp(this.lowerYaw, tg.yaw, 9, dt);
    if (tg.active) this.dir = tg.dir;
    this.lower.rotation.y = this.lowerYaw;
    this.phase += this.dir * g.omega * dt;

    const cp = crouchPose(c);
    for (let i = 0; i < 2; i++) {
      const ph = this.phase + (i ? Math.PI : 0);
      const swing = Math.sin(ph) * g.amp * mv;
      const swingFlex = Math.max(0, Math.cos(ph) * this.dir);
      const flex = mv * (0.08 + 1.2 * swingFlex * (0.35 + 0.65 * k));
      const leg = this.legs[i];
      leg.hip.rotation.x = (swing + cp.thigh + dip * 0.24) * (1 - this.air) + (i ? 0.55 : -0.4) * this.air;
      leg.knee.rotation.x = (-flex + cp.knee - dip * 0.45) * (1 - this.air) - 0.95 * this.air;
    }
    this.lower.position.y = -cp.hipDrop - dip * 0.06;

    const target = k * 0.1 + this.air * 0.04;
    this.lean += (target - this.lean) * Math.min(1, dt * 10);
    const bob = Math.abs(Math.cos(this.phase)) * 0.035 * mv * (1 - 0.5 * c);
    const breath = Math.sin(this.t * 1.7) * (1 - mv);
    const idleScan = Math.sin(this.t * 0.72) * 0.045 * (1 - mv) * (this.slashT > 0 ? 0 : 1);
    this.flinchV = Math.max(0, this.flinchV - dt * 4.5);
    const fl = flinchAmount(this.flinchV);
    const flB = this.flinchBack;
    this.torso.position.y = 1.2 + bob - this.air * 0.05 - cp.torsoDrop - dip * 0.065 + breath * 0.004 - fl * 0.02 + sp.dropY;
    this.torso.position.z = -cp.forward * 0.6 + sp.lungeZ * 0.55;
    this.torso.rotation.x = this.lean + cp.torsoLean + dip * 0.1 + breath * 0.008 - fl * 0.16 * flB + sp.torsoLean;
    this.torso.rotation.y = Math.sin(this.phase) * 0.07 * mv + this.lowerYaw * 0.3 + sp.torsoYaw;
    this.torso.rotation.z = Math.sin(this.phase) * 0.025 * mv - Math.sin(a) * 0.05 * k + fl * 0.09 * this.flinchSide;
    this.head.position.y = 1.62 + bob * 0.85 - cp.headDrop - dip * 0.065 + breath * 0.002 + sp.dropY;
    this.head.position.z = -cp.forward * 1.6 + sp.lungeZ * 0.65;
    this.head.rotation.x = pitch * 0.8 - (this.lean + cp.torsoLean) * 0.6 - fl * (this.flinchHead ? 0.5 : 0.18) * flB;
    this.head.rotation.y = -this.torso.rotation.y * 0.65 + idleScan + (o.headYaw || 0);

    this.kickV = Math.max(0, this.kickV - dt * 7);
    this.aimT = Math.max(0, this.aimT - dt);
    this.ready = damp(this.ready, readyTarget(speed, this.aimT, isAir), this.aimT > 0 ? 18 : 7, dt);
    const kick = this.kickV * this.kickV;
    const ap = armsPose(this.ready, pitch);
    this.arms.position.y = 1.4 + bob - cp.torsoDrop - dip * 0.065 + breath * 0.005 + ap.y - swap * 0.1 - rp.drop + sp.dropY;
    this.arms.position.z = -cp.forward + kick * 0.035 + ap.z + sp.lungeZ;
    this.arms.rotation.x = ap.rx + kick * 0.05 - swap * 0.85 - rp.tilt + fl * 0.12 + sp.armRx;
    this.arms.rotation.y = -Math.sin(this.phase) * 0.03 * mv + ap.ry + sp.armRy;
    this.arms.rotation.z = Math.sin(this.phase * 2) * 0.008 * mv + ap.rz + swap * 0.18 + rp.roll + sp.armRz;
  }

  dispose() {
    if (this.glb) this.glb.dispose();
    if (this.label) {
      this.label.material.map.dispose();
      this.label.material.dispose();
    }
  }
}

export function makeCorpse(character, x, y, z, yaw, info = null) {
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);
  pivot.rotation.y = yaw;
  const body = character.glb ? cloneSkinned(character.group) : character.group.clone(true);
  body.position.set(0, 0, 0);
  body.rotation.set(0, 0, 0);
  body.visible = true;
  const parts = { hips: [], knees: [] };
  body.traverse((o) => {
    if (o.isSprite) o.visible = false;
    const r = o.userData && o.userData.role;
    if (!character.glb && r) {
      if (r === 'hip') parts.hips.push(o);
      else if (r === 'knee') parts.knees.push(o);
      else parts[r] = o;
    }
  });
  pivot.add(body);
  const side = info && typeof info.side === 'number' ? info.side : Math.random() < 0.5 ? -0.7 : 0.7;
  const c = { pivot, body, t: 0, life: 7, side, back: info && info.back ? info.back : 1, head: !!(info && info.head) };
  if (parts.torso && parts.head && parts.arms && parts.lower && parts.hips.length === 2 && parts.knees.length === 2) {
    const snap = (o) => ({ o, px: o.position.x, py: o.position.y, pz: o.position.z, rx: o.rotation.x, ry: o.rotation.y, rz: o.rotation.z });
    c.rig = {
      torso: snap(parts.torso), head: snap(parts.head), arms: snap(parts.arms), lower: snap(parts.lower),
      hips: parts.hips.map(snap), knees: parts.knees.map(snap),
    };
  }
  return c;
}

export function updateCorpse(c, dt) {
  c.t += dt;
  if (c.rig) {
    const d = deathPose(c.t, { back: c.back, side: c.side, head: c.head });
    const R = c.rig;
    c.body.rotation.x = d.bodyRx;
    c.body.rotation.z = d.bodyRz;
    c.body.position.y = d.bodyY;
    R.lower.o.position.y = R.lower.py - d.lowerDrop;
    R.hips.forEach((h, i) => {
      h.o.rotation.x = h.rx + d.hipX * (i ? 1 : 0.6);
      h.o.rotation.z = h.rz + d.hipSplay * (i ? 1 : -1);
    });
    R.knees.forEach((k) => { k.o.rotation.x = k.rx + d.kneeX; });
    R.torso.o.rotation.x = R.torso.rx + d.torsoRx;
    R.torso.o.position.y = R.torso.py - d.lowerDrop;
    R.head.o.rotation.x = R.head.rx + d.headRx;
    R.head.o.position.y = R.head.py - d.lowerDrop;
    R.arms.o.rotation.x = R.arms.rx + d.armsRx;
    R.arms.o.rotation.z = R.arms.rz + d.armsRz;
    R.arms.o.position.y = R.arms.py - d.lowerDrop - d.armsDrop;
  } else {
    const k = Math.min(c.t / 0.55, 1);
    const ease = 1 - Math.pow(1 - k, 3);
    c.body.rotation.x = ease * (Math.PI / 2 - 0.12);
    c.body.rotation.z = ease * 0.25 * Math.sign(c.side || 1);
    c.body.position.y = ease * 0.12;
  }
  if (c.t > c.life - 1) c.pivot.position.y -= dt * 0.25;
  return c.t < c.life;
}
