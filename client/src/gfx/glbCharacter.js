// Nhân vật dựng từ model GLB có rig: 3 mức LOD (0m, 15m, 40m), phân biệt rõ CT vs T và 4 variant mỗi phe.
// Không sử dụng dải màu phát sáng trên trang phục; hỗ trợ WeaponSocket hiệu chỉnh theo từng loại súng.
import * as THREE from 'three';
import { visuals } from './visuals.js';
import { AnimationController } from './animationManager.js';
import { rbox, sculptedPlate, curvedArc, mergeAll } from './shapes.js';
import { TEAM_COLORS } from '../config.js';
import { CLASSIC_CS_SKIN, getTeamSkin } from './skinStore.js';

const DISTANCES = [0, 15, 40];

// Model nhìn về +Z (chuẩn glTF); game cần nhìn về -Z khi yaw = 0.
export const MODEL_FACES_PLUS_Z = true;
const GUN_REST = new THREE.Vector3(0.08, 1.18, -0.32);
const TEAM_TINT = 0.64;

const GLB_VARIANTS = {
  B: [
    { id: 'swat', uniform: '#214c8c', vest: '#1a1e24', pouch: '#242933', helmet: '#224c80', mask: '#181b20', glass: '#253138', head: 'pasgt_brow', vestType: 'kevlar' },
    { id: 'gign', uniform: '#1c2a42', vest: '#161a20', pouch: '#222731', helmet: '#1f2c3f', mask: '#15181d', glass: '#1f2830', head: 'pasgt_visor', vestType: 'kevlar' },
    { id: 'gsg9', uniform: '#3f4e36', vest: '#1f242a', pouch: '#2b3129', helmet: '#3b4832', mask: '#171a1f', glass: '#222b32', head: 'pasgt_earpro', vestType: 'rig' },
    { id: 'urban', uniform: '#323b47', vest: '#1a1e24', pouch: '#242933', helmet: '#1c232d', mask: '#191c22', glass: '#253138', head: 'beret', vestType: 'rig' },
  ],
  A: [
    { id: 'desert', uniform: '#8e7f60', vest: '#453b2c', pouch: '#5a4e3a', helmet: '#9a8b6c', mask: '#8f8062', glass: '#251e18', head: 'wrap', vestType: 'webbing' },
    { id: 'guerilla', uniform: '#585c3a', vest: '#423324', pouch: '#544330', helmet: '#6e2c24', mask: '#383026', glass: '#221c16', head: 'bandana', vestType: 'belt' },
    { id: 'urban', uniform: '#4a3533', vest: '#2e2722', pouch: '#3b3129', helmet: '#24272d', mask: '#23262b', glass: '#1c1e22', head: 'beanie', vestType: 'bag' },
    { id: 'militia', uniform: '#66573f', vest: '#3b3226', pouch: '#4e4434', helmet: '#594f3d', mask: '#2b261f', glass: '#201b16', head: 'cap_back', vestType: 'pack' },
  ],
};

function resolveGlbProfile(team, variant) {
  const t = team === 'A' ? 'A' : 'B';
  const list = GLB_VARIANTS[t];
  const idx = ((Math.floor(Number(variant) || 0) % list.length) + list.length) % list.length;
  const base = list[idx];
  const cfg = getTeamSkin(t);
  const def = CLASSIC_CS_SKIN.teams[t];
  const isDefault = String(cfg.uniform || '').toLowerCase() === def.uniform.toLowerCase() && !cfg.uniformTexture;
  if (isDefault) return { ...base, variant: idx };
  return {
    ...base,
    variant: idx,
    uniform: cfg.uniform || base.uniform,
    vest: cfg.vest || base.vest,
    pouch: cfg.pouch || base.pouch,
    helmet: cfg.helmet || base.helmet,
    mask: cfg.mask || base.mask,
    glass: cfg.glass || base.glass,
  };
}

function findFirst(root, re) {
  let f = null;
  root.traverse((o) => { if (!f && re.test(o.name)) f = o; });
  return f;
}

const tinted = new Map();
function tintFor(team, variant, m) {
  const prof = resolveGlbProfile(team, variant);
  const baseCol = prof.uniform || TEAM_COLORS[team] || '#888888';
  const key = `${team}:v${prof.variant}:${baseCol}:${m.uuid}`;
  let t = tinted.get(key);
  if (!t) {
    t = m.clone();
    if (t.color) t.color.lerp(new THREE.Color(baseCol), TEAM_TINT);
    if (t.roughness !== undefined) t.roughness = Math.max(t.roughness, 0.84);
    if (t.metalness !== undefined) t.metalness = Math.min(t.metalness, 0.05);
    tinted.set(key, t);
  }
  return t;
}

function applyTeamTint(object, team, variant) {
  object.traverse((o) => {
    if (!o.isMesh || !o.material) return;
    o.material = Array.isArray(o.material)
      ? o.material.map((m) => tintFor(team, variant, m))
      : tintFor(team, variant, o.material);
  });
}

const kitCache = new Map();
export function refreshGlbCharacterSkins() {
  for (const m of tinted.values()) {
    if (m && typeof m.dispose === 'function') m.dispose();
  }
  tinted.clear();
  for (const k of kitCache.values()) {
    for (const mat of [k.armor, k.pouch, k.helmet, k.rubber, k.glass]) {
      if (mat && typeof mat.dispose === 'function') mat.dispose();
    }
    for (const geo of k._geos || []) {
      if (geo && typeof geo.dispose === 'function') geo.dispose();
    }
  }
  kitCache.clear();
}

function bone(root, re) { return findFirst(root, re); }

function kitFor(team, variant) {
  const prof = resolveGlbProfile(team, variant);
  const sig = `${team}:v${prof.variant}:${prof.vest}:${prof.pouch}:${prof.helmet}:${prof.mask}:${prof.glass}`;
  const mapKey = `${team}:${prof.variant}`;
  const cached = kitCache.get(mapKey);
  if (cached && cached._sig === sig) return cached;

  const armor = new THREE.MeshStandardMaterial({ color: prof.vest, roughness: 0.88, metalness: 0.02 });
  const pouch = new THREE.MeshStandardMaterial({ color: prof.pouch, roughness: 0.9, metalness: 0.01 });
  const helmet = new THREE.MeshStandardMaterial({ color: prof.helmet, roughness: 0.72, metalness: 0.03 });
  const rubber = new THREE.MeshStandardMaterial({ color: prof.mask, roughness: 0.94, metalness: 0 });
  const glass = new THREE.MeshStandardMaterial({ color: prof.glass, roughness: 0.24, metalness: 0.14 });

  const box = (w, h, d) => rbox(w, h, d, Math.min(w, h, d) * 0.14);
  const sphere = (w, h, d, s = 14) => {
    const g = new THREE.SphereGeometry(1, s, Math.max(7, Math.floor(s * 0.72)));
    g.scale(w, h, d);
    return g;
  };
  const merged = (items) => {
    const gs = items.map(([g, pos, rot]) => {
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(...pos),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot || [0, 0, 0]))),
        new THREE.Vector3(1, 1, 1)
      );
      const c = g.clone();
      c.applyMatrix4(m);
      return c;
    });
    const out = mergeAll(gs);
    items.forEach(([g]) => g.dispose());
    return out;
  };

  // Thân trên (LOD0 đầy đủ túi/balo điêu khắc bo cong, LOD1 gọn)
  let chestArmor = null;
  let chestPouch = null;
  if (prof.vestType === 'kevlar' || prof.vestType === 'rig') {
    const heavy = prof.vestType === 'kevlar';
    chestArmor = merged([
      [sculptedPlate(heavy ? 0.36 : 0.33, heavy ? 0.39 : 0.33, heavy ? 0.17 : 0.14, (v, nx, ny) => {
        if (ny > 0.5) v.x *= 1 - (ny - 0.5) * 0.35;
      }), [0, 0.015, 0.01]],
      [sculptedPlate(0.28, 0.25, 0.028, (v, nx) => { v.z -= nx * nx * 0.02; }), [0, 0.015, 0.105]],
      [curvedArc(0.18, 0.125, 0.06, 0.016, 0, Math.PI * 2, 18), [0, -0.15, 0.0]],
    ]);
    chestPouch = merged([
      [-0.115, -0.09, 0.115],
      [0, -0.09, 0.115],
      [0.115, -0.09, 0.115],
    ].map((p) => [rbox(0.082, 0.112, 0.072, 0.01), p]));
  } else if (prof.vestType === 'webbing' || prof.vestType === 'belt') {
    chestArmor = merged([
      [rbox(0.048, 0.34, 0.21, 0.008), [0.105, 0.02, 0.0]],
      [rbox(0.048, 0.34, 0.21, 0.008), [-0.105, 0.02, 0.0]],
      [curvedArc(0.18, 0.12, 0.058, 0.016, 0, Math.PI * 2, 18), [0, -0.13, 0.0]],
    ]);
    chestPouch = merged([[rbox(0.09, 0.105, 0.06, 0.01), [-0.09, -0.08, 0.12]], [rbox(0.09, 0.105, 0.06, 0.01), [0.09, -0.08, 0.12]]]);
  } else if (prof.vestType === 'bag') {
    chestArmor = merged([[rbox(0.045, 0.42, 0.23, 0.008), [0.0, 0.0, 0.0], [0, 0, 0.45]]]);
    chestPouch = merged([[rbox(0.11, 0.21, 0.17, 0.018), [-0.21, -0.14, -0.02]]]);
  } else {
    chestArmor = merged([[rbox(0.042, 0.4, 0.22, 0.008), [0.0, 0.02, 0.0], [0, 0, -0.45]]]);
    chestPouch = merged([[rbox(0.25, 0.31, 0.12, 0.022), [0, 0.02, -0.15]]]);
  }

  // Đầu theo từng archetype CT/T
  let headMain = null;
  let headSecondary = null;
  let headGlass = null;
  if (prof.head.startsWith('pasgt')) {
    headMain = sphere(0.145, 0.115, 0.16);
    headSecondary = merged([[curvedArc(0.105, 0.105, 0.1, 0.016, -Math.PI * 0.42, Math.PI * 0.84, 16), [0, -0.1, 0.01]]]);
    if (prof.head === 'pasgt_brow' || prof.head === 'pasgt_visor') {
      const gy = prof.head === 'pasgt_visor' ? -0.015 : 0.065;
      headGlass = merged([[-0.065, gy, 0.145], [0.065, gy, 0.145]].map((p) => [rbox(0.105, 0.04, 0.018, 0.006), p]));
    } else {
      // GSG-9 earpro
      headSecondary = merged([
        [sphere(0.024, 0.046, 0.044, 10), [-0.14, 0.01, 0]],
        [sphere(0.024, 0.046, 0.044, 10), [0.14, 0.01, 0]],
      ]);
    }
  } else if (prof.head === 'beret') {
    headMain = merged([[sphere(0.132, 0.055, 0.142), [-0.015, 0.075, 0], [0, 0, 0.22]]]);
    headSecondary = merged([[sphere(0.022, 0.042, 0.038, 10), [-0.12, -0.01, 0]]]);
  } else if (prof.head === 'wrap') {
    headMain = merged([[sphere(0.135, 0.105, 0.15), [0, 0.02, -0.01]], [rbox(0.19, 0.15, 0.05, 0.016), [0, -0.06, -0.1]]]);
    headSecondary = merged([[curvedArc(0.102, 0.108, 0.09, 0.016, -Math.PI * 0.45, Math.PI * 0.9, 16), [0, -0.075, 0.01]]]);
  } else if (prof.head === 'bandana') {
    headMain = merged([[curvedArc(0.125, 0.132, 0.046, 0.012, 0, Math.PI * 2, 18), [0, 0.05, 0]], [rbox(0.05, 0.12, 0.04, 0.008), [0.03, -0.02, -0.15]]]);
  } else if (prof.head === 'beanie') {
    headMain = sphere(0.128, 0.105, 0.138);
    headGlass = merged([[-0.045, -0.015, 0.128], [0.045, -0.015, 0.128]].map((p) => [rbox(0.068, 0.032, 0.014, 0.005), p]));
  } else {
    // cap_back
    headMain = merged([[sphere(0.128, 0.09, 0.14), [0, 0.03, 0]], [rbox(0.15, 0.018, 0.1, 0.006), [0, 0.01, -0.14]]]);
  }

  const knee = team === 'B' ? curvedArc(0.064, 0.07, 0.095, 0.016, -Math.PI * 0.34, Math.PI * 0.68, 12) : null;
  const _geos = [chestArmor, chestPouch, headMain, headSecondary, headGlass, knee].filter(Boolean);

  const kit = {
    _sig: sig,
    _geos,
    armor,
    pouch,
    helmet,
    rubber,
    glass,
    chestArmor,
    chestPouch,
    headMain,
    headSecondary,
    headGlass,
    knee,
  };
  kitCache.set(mapKey, kit);
  return kit;
}

function addMesh(parent, geometry, material, pos = [0, 0, 0], castShadow = false) {
  if (!geometry) return null;
  const m = new THREE.Mesh(geometry, material);
  m.position.set(...pos);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function addTacticalKit(root, team, variant, lodIndex = 0) {
  if (lodIndex >= 2) return; // LOD 2 (>40m) chỉ giữ base mesh đã tint màu, không gắn phụ kiện
  const k = kitFor(team, variant);
  const chest = bone(root, /^(spine_?02|spine_?03)$/i);
  const head = bone(root, /^head$/i);
  const leftCalf = bone(root, /^calf_l$/i);
  const rightCalf = bone(root, /^calf_r$/i);

  if (chest) {
    addMesh(chest, k.chestArmor, k.armor);
    if (lodIndex === 0) addMesh(chest, k.chestPouch, k.pouch);
  }
  if (head) {
    addMesh(head, k.headMain, k.helmet, [0, 0.055, 0]);
    if (lodIndex === 0) {
      addMesh(head, k.headSecondary, k.rubber);
      addMesh(head, k.headGlass, k.glass);
    }
  }
  if (lodIndex === 0 && k.knee) {
    if (leftCalf) addMesh(leftCalf, k.knee, k.rubber, [0, 0.08, 0.075]);
    if (rightCalf) addMesh(rightCalf, k.knee, k.rubber, [0, 0.08, 0.075]);
  }
}

const GLB_SOCKET_PRESETS = {
  rifle: { offset: [0.06, -0.02, -0.06], rot: [0.04, 0.34, 0] },
  pistol: { offset: [0.02, 0.02, -0.14], rot: [0.02, 0.08, 0] },
  melee: { offset: [0.12, -0.06, -0.04], rot: [-0.15, 0.12, 0] },
};

export function tryBuildGlbCharacter(team, variant = 0) {
  if (!visuals.ready) return null;
  const b = visuals.assets.bindings;
  const list = b.characters && b.characters[team];
  if (!list || !list.length || !visuals.has(list[0])) return null;
  const extraClips = [].concat(b.animations || []).flatMap((id) => visuals.clips(id));

  const parts = [];
  const levels = [];
  list.forEach((id, i) => {
    if (!visuals.has(id)) return;
    const inst = visuals.instantiate(id);
    if (!inst) return;
    applyTeamTint(inst.object, team, variant);
    addTacticalKit(inst.object, team, variant, i);
    inst.object.traverse((o) => {
      if (o.isMesh) o.castShadow = i === 0;
    });
    const clips = inst.animations.length ? inst.animations : extraClips;
    parts.push({ inst, ctrl: new AnimationController(inst.object, clips), spine: findFirst(inst.object, /spine/i) });
    levels.push({ object: inst.object, distance: DISTANCES[Math.min(i, DISTANCES.length - 1)] });
  });
  if (!levels.length) return null;

  const root = new THREE.Group();
  const lod = levels.length > 1 ? visuals.lod.create(levels) : null;
  const holder = new THREE.Group();
  if (MODEL_FACES_PLUS_Z) holder.rotation.y = Math.PI;
  holder.add(lod || levels[0].object);
  root.add(holder);
  root.updateMatrixWorld(true);

  const first = parts[0].inst.object;
  let socket = findFirst(first, /^weaponsocket$/i);
  const baseSocketPos = new THREE.Vector3();
  const chest = findFirst(first, /^(spine_?03|chest|upper_?chest)$/i) || findFirst(first, /spine/i);
  if (!socket) {
    socket = new THREE.Object3D();
    if (chest) {
      const m = new THREE.Matrix4().copy(chest.matrixWorld).invert().multiply(
        new THREE.Matrix4().makeTranslation(GUN_REST.x, GUN_REST.y, GUN_REST.z)
      );
      baseSocketPos.setFromMatrixPosition(m);
      socket.position.copy(baseSocketPos);
      chest.add(socket);
    } else {
      baseSocketPos.copy(GUN_REST);
      socket.position.copy(GUN_REST);
      root.add(socket);
    }
  } else {
    baseSocketPos.copy(socket.position);
  }

  const pitchAxes = parts.map((p) => {
    if (!p.spine) return null;
    const rot = new THREE.Quaternion();
    p.spine.getWorldQuaternion(rot);
    return new THREE.Vector3(1, 0, 0).applyQuaternion(rot.invert()).normalize();
  });
  const qTmp = new THREE.Quaternion();

  return {
    root,
    socket,
    setWeaponSlot(slot) {
      const kind = (slot === 2 || slot === 8) ? 'pistol' : slot === 10 ? 'melee' : 'rifle';
      const p = GLB_SOCKET_PRESETS[kind];
      socket.position.set(
        baseSocketPos.x + p.offset[0],
        baseSocketPos.y + p.offset[1],
        baseSocketPos.z + p.offset[2]
      );
      socket.rotation.set(...p.rot);
    },
    playHit(head = false) { for (const p of parts) p.ctrl.playHit(head); },
    playFire() { for (const p of parts) p.ctrl.playFire(); },
    playReload() { for (const p of parts) p.ctrl.playReload(); },
    playLand() { for (const p of parts) p.ctrl.playLand(); },
    playDeath() { for (const p of parts) p.ctrl.playDeath(); },
    revive() { for (const p of parts) p.ctrl.revive(); },
    isDead() { return parts.some((p) => p.ctrl.oneShot === 'death'); },
    update(dt, speed, pitch, airborne, crouch = false, dead = false) {
      parts.forEach((p, i) => {
        if (lod && p.inst.object.visible === false) return;
        p.ctrl.setLocomotion({ speed, airborne, crouch, dead });
        p.ctrl.update(dt);
        if (p.spine && pitchAxes[i] && !dead) p.spine.quaternion.multiply(qTmp.setFromAxisAngle(pitchAxes[i], pitch * 0.5));
      });
    },
    dispose() {
      if (lod) visuals.lod.remove(lod);
      for (const p of parts) { p.ctrl.dispose(); visuals.cache.release(p.inst); }
    },
  };
}
