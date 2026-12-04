// Thảm thực vật hữu cơ (bụi cây, hàng rào cây, tán cây, cụm cỏ) bằng thẻ lá alpha-test + instancing (1-2 draw call).
// Phá dáng hộp 90° của hàng rào cây (ví dụ Mansion) và nón/cầu tán cây trên toàn bộ bản đồ mà không đổi va chạm.
import * as THREE from 'three';

const HEDGE_COLORS = new Set(['#40533b', '#3d5438', '#4a7a3a', '#355e3b', '#5f7d42', '#2d5a27', '#3a6b35']);
const FOLIAGE_UNIFORMS = { uTime: { value: 0 } };

let leafTex = null;
let tuftTex = null;

function hashInt(n) {
  let x = (n | 0) ^ 0x9e3779b9;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}

export function isHedgeBox(b) {
  if (!b) return false;
  if (b.m === 'grass') return true;
  const c = String(b.c || '').toLowerCase();
  return HEDGE_COLORS.has(c) && (b.m === 'wall' || !b.m);
}

function createLeafTexture() {
  if (leafTex) return leafTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 128, 128);
  for (let i = 0; i < 42; i++) {
    const a = hashInt(i * 17 + 3) * Math.PI * 2;
    const rad = 10 + hashInt(i * 31 + 7) * 34;
    const cx = 64 + Math.cos(a) * rad;
    const cy = 64 + Math.sin(a) * rad * 0.92;
    const rx = 8 + hashInt(i * 43 + 11) * 11;
    const ry = 5 + hashInt(i * 59 + 13) * 7;
    const shade = 155 + Math.round(hashInt(i * 71 + 19) * 85);
    g.save();
    g.translate(cx, cy);
    g.rotate(a + (hashInt(i * 97) - 0.5) * 1.2);
    g.fillStyle = `rgb(${Math.round(shade * 0.85)},${shade},${Math.round(shade * 0.78)})`;
    g.beginPath();
    g.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  leafTex = t;
  return t;
}

function createTuftTexture() {
  if (tuftTex) return tuftTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 128, 128);
  for (let i = 0; i < 24; i++) {
    const bx = 22 + hashInt(i * 23 + 5) * 84;
    const h = 48 + hashInt(i * 41 + 9) * 66;
    const lean = (hashInt(i * 61 + 11) - 0.5) * 28;
    const w = 3 + hashInt(i * 79 + 13) * 3.5;
    const shade = 150 + Math.round(hashInt(i * 89 + 17) * 90);
    g.fillStyle = `rgb(${Math.round(shade * 0.88)},${shade},${Math.round(shade * 0.72)})`;
    g.beginPath();
    g.moveTo(bx - w, 126);
    g.quadraticCurveTo(bx + lean * 0.4, 126 - h * 0.55, bx + lean, 126 - h);
    g.quadraticCurveTo(bx + lean * 0.4 + w * 0.6, 126 - h * 0.55, bx + w, 126);
    g.closePath();
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  tuftTex = t;
  return t;
}

// Tạo danh sách cụm lá & bụi cỏ thuần JS (test được trong Node).
export function planFoliageClusters(MAP, maxCards = 900) {
  const leafCards = [];
  const grassTufts = [];
  let seed = 1;

  for (const b of MAP?.boxes || []) {
    if (!isHedgeBox(b)) continue;
    const [cx, cy, cz] = b.p;
    const [w, h, d] = b.s;
    const baseColor = b.c || '#40533b';
    const perimeterSteps = Math.min(28, Math.max(4, Math.round((w + d) * 1.15)));
    for (let i = 0; i < perimeterSteps && leafCards.length < maxCards; i++) {
      const r1 = hashInt(seed++);
      const r2 = hashInt(seed++);
      const r3 = hashInt(seed++);
      const r4 = hashInt(seed++);
      const onX = r1 * (w + d) < w;
      let px, pz;
      if (onX) {
        px = cx + (r2 - 0.5) * Math.max(0.2, w - 0.2);
        pz = cz + (r3 < 0.5 ? -d * 0.5 : d * 0.5);
      } else {
        px = cx + (r3 < 0.5 ? -w * 0.5 : w * 0.5);
        pz = cz + (r2 - 0.5) * Math.max(0.2, d - 0.2);
      }
      const py = cy + (r4 - 0.32) * Math.max(0.25, h * 0.92);
      const scale = 0.55 + hashInt(seed++) * 0.42;
      leafCards.push({ p: [px, py, pz], s: scale, rot: hashInt(seed++) * Math.PI, c: baseColor, tint: 0.8 + hashInt(seed++) * 0.35 });
    }
    // Phủ thêm một hàng tán lá phía đỉnh hàng rào để xoá viền thẳng
    const topCount = Math.min(18, Math.max(2, Math.round((w * d) / 3.2)));
    for (let i = 0; i < topCount && leafCards.length < maxCards; i++) {
      const px = cx + (hashInt(seed++) - 0.5) * Math.max(0.2, w - 0.3);
      const pz = cz + (hashInt(seed++) - 0.5) * Math.max(0.2, d - 0.3);
      const py = cy + h * 0.48 + (hashInt(seed++) - 0.5) * 0.16;
      leafCards.push({ p: [px, py, pz], s: 0.62 + hashInt(seed++) * 0.4, rot: hashInt(seed++) * Math.PI, c: baseColor, tint: 0.88 + hashInt(seed++) * 0.3 });
    }
  }

  for (const d of MAP?.decor || []) {
    if (d.m !== 'grass' || (d.k !== 'cone' && d.k !== 'sphere')) continue;
    const rad = d.s?.[0] || 1.4;
    const h = d.k === 'cone' ? (d.s?.[1] || 2.4) : rad * 1.4;
    const baseColor = d.c || '#3a6b35';
    const count = Math.min(18, Math.max(6, Math.round(rad * 6)));
    for (let i = 0; i < count && leafCards.length < maxCards; i++) {
      const a = hashInt(seed++) * Math.PI * 2;
      const elev = d.k === 'cone' ? (hashInt(seed++) - 0.45) * h * 0.78 : (hashInt(seed++) - 0.5) * rad * 1.1;
      const ringR = d.k === 'cone'
        ? rad * Math.max(0.22, 0.95 - ((elev + h * 0.5) / Math.max(0.5, h)) * 0.72)
        : Math.sqrt(Math.max(0.1, rad * rad - elev * elev)) * 0.88;
      leafCards.push({
        p: [d.p[0] + Math.cos(a) * ringR, d.p[1] + elev, d.p[2] + Math.sin(a) * ringR],
        s: 0.65 + hashInt(seed++) * 0.45,
        rot: a,
        c: baseColor,
        tint: 0.82 + hashInt(seed++) * 0.34,
      });
    }
  }

  // Cụm cỏ rìa cho các bản đồ nền cỏ (không vướng chỗ xuất phát)
  if (MAP?.theme?.ground?.kind === 'grass') {
    const half = (Number(MAP.size) || 64) * 0.46;
    const baseColor = MAP.theme.ground.c || '#5e7845';
    const boxes = MAP.boxes || [];
    for (let i = 0; i < 240 && grassTufts.length < 140; i++) {
      const px = (hashInt(seed++) - 0.5) * 2 * half;
      const pz = (hashInt(seed++) - 0.5) * 2 * half;
      const hit = boxes.some((b) => (
        px > b.p[0] - b.s[0] * 0.5 - 0.4 && px < b.p[0] + b.s[0] * 0.5 + 0.4 &&
        pz > b.p[2] - b.s[2] * 0.5 - 0.4 && pz < b.p[2] + b.s[2] * 0.5 + 0.4 &&
        b.p[1] - b.s[1] * 0.5 < 1.2
      ));
      if (hit) continue;
      grassTufts.push({
        p: [px, 0.16, pz],
        s: 0.34 + hashInt(seed++) * 0.24,
        rot: hashInt(seed++) * Math.PI,
        c: baseColor,
        tint: 0.78 + hashInt(seed++) * 0.38,
      });
    }
  }

  return { leafCards, grassTufts };
}

function buildCrossCardGeometry(w = 1, h = 1) {
  const p1 = new THREE.PlaneGeometry(w, h);
  const p2 = new THREE.PlaneGeometry(w, h);
  p2.rotateY(Math.PI / 3);
  const p3 = new THREE.PlaneGeometry(w, h);
  p3.rotateY(-Math.PI / 3);
  const geos = [p1, p2, p3];
  const posCount = geos.reduce((acc, g) => acc + g.attributes.position.count, 0);
  const idxCount = geos.reduce((acc, g) => acc + (g.index ? g.index.count : g.attributes.position.count), 0);
  const pos = new Float32Array(posCount * 3);
  const nor = new Float32Array(posCount * 3);
  const uv = new Float32Array(posCount * 2);
  const idx = new Uint16Array(idxCount);
  let vOff = 0;
  let iOff = 0;
  for (const g of geos) {
    const gp = g.attributes.position;
    const gn = g.attributes.normal;
    const gu = g.attributes.uv;
    pos.set(gp.array, vOff * 3);
    nor.set(gn.array, vOff * 3);
    uv.set(gu.array, vOff * 2);
    const gi = g.index;
    for (let i = 0; i < gi.count; i++) idx[iOff + i] = gi.getX(i) + vOff;
    vOff += gp.count;
    iOff += gi.count;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

function createFoliageMaterial(mapTex, swayAmp = 0.045) {
  const mat = new THREE.MeshStandardMaterial({
    map: mapTex,
    alphaTest: 0.46,
    side: THREE.DoubleSide,
    roughness: 0.88,
    metalness: 0,
    envMapIntensity: 0.65,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = FOLIAGE_UNIFORMS.uTime;
    shader.uniforms.uSwayAmp = { value: swayAmp };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
uniform float uWindTime;
uniform float uSwayAmp;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vec4 wp = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  wp = instanceMatrix * wp;
#endif
vec3 worldP = (modelMatrix * wp).xyz;
float tipWeight = clamp(uv.y, 0.0, 1.0);
float gust = sin(uWindTime * 1.9 + worldP.x * 0.7 + worldP.z * 0.55) * 0.7 + cos(uWindTime * 3.1 + worldP.z * 1.2) * 0.3;
transformed.x += gust * uSwayAmp * tipWeight;
transformed.z += gust * uSwayAmp * 0.6 * tipWeight;`);
  };
  mat.customProgramCacheKey = () => `ahihi-foliage-${swayAmp}`;
  return mat;
}

export function tickFoliageWind(dt) {
  FOLIAGE_UNIFORMS.uTime.value += dt;
}

export function addFoliageInstances(parent, MAP) {
  const { leafCards, grassTufts } = planFoliageClusters(MAP);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  const col = new THREE.Color();

  if (leafCards.length > 0) {
    const geo = buildCrossCardGeometry(0.95, 0.85);
    const mat = createFoliageMaterial(createLeafTexture(), 0.045);
    const inst = new THREE.InstancedMesh(geo, mat, leafCards.length);
    for (let i = 0; i < leafCards.length; i++) {
      const item = leafCards[i];
      p.set(item.p[0], item.p[1], item.p[2]);
      e.set((hashInt(i * 11) - 0.5) * 0.35, item.rot, (hashInt(i * 17) - 0.5) * 0.35);
      q.setFromEuler(e);
      s.setScalar(item.s);
      m4.compose(p, q, s);
      inst.setMatrixAt(i, m4);
      col.set(item.c).multiplyScalar(item.tint);
      inst.setColorAt(i, col);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.castShadow = false;
    inst.receiveShadow = true;
    inst.userData.ownedMaterial = true;
    inst.name = 'foliage-leaves';
    parent.add(inst);
  }

  if (grassTufts.length > 0) {
    const geo = buildCrossCardGeometry(0.7, 0.38);
    const mat = createFoliageMaterial(createTuftTexture(), 0.065);
    const inst = new THREE.InstancedMesh(geo, mat, grassTufts.length);
    for (let i = 0; i < grassTufts.length; i++) {
      const item = grassTufts[i];
      p.set(item.p[0], item.p[1], item.p[2]);
      e.set(0, item.rot, 0);
      q.setFromEuler(e);
      s.setScalar(item.s);
      m4.compose(p, q, s);
      inst.setMatrixAt(i, m4);
      col.set(item.c).multiplyScalar(item.tint);
      inst.setColorAt(i, col);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.castShadow = false;
    inst.receiveShadow = true;
    inst.userData.ownedMaterial = true;
    inst.name = 'foliage-tufts';
    parent.add(inst);
  }
}
