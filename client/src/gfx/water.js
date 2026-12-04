// Hệ thống đồ họa nước động & sóng vỗ bờ biển (GLSL world-space):
// - Bề mặt nước có dòng chảy đa tầng, gợn sóng nổi 3D, ánh nắng lấp lánh trên mặt nước và biến thiên độ sâu.
// - Dải sóng vỗ bờ & bọt nước trắng xóa cho map bãi biển (Phú Quốc), cảng biển (Nha Trang, Tàu hàng), vịnh/cầu (Hạ Long, Cầu Cổng Vàng, Đà Nẵng) và sông/hồ (Hội An, Huế, Hồ Gươm, Paris, Seoul, Fuji, Mansion).
// - Hàm planWaterFeatures(MAP) thuần dữ liệu để chạy được trong Node test.
import * as THREE from 'three';

export const WATER_UNIFORMS = {
  uTime: { value: 0 },
  uSunDir: { value: new THREE.Vector3(-0.35, 0.82, -0.4).normalize() },
  uFlow: { value: new THREE.Vector2(0.85, 0.35) },
};

const WATER_MATS = new Set();

export function tickWater(dt) {
  WATER_UNIFORMS.uTime.value += dt;
}

export function configureWaterForMap(MAP, sunDir) {
  if (sunDir) WATER_UNIFORMS.uSunDir.value.copy(sunDir).normalize();
  const id = String(MAP?.id || '');
  const style = classifyWaterStyle(MAP);
  if (id === 'phuquoc') {
    // Sóng biển Phú Quốc xô từ vịnh Đông (-X) vào bãi cát Tây
    WATER_UNIFORMS.uFlow.value.set(-1.05, 0.18);
  } else if (id === 'danang' || id === 'paris' || id === 'seoul') {
    // Dòng sông chảy xuôi theo trục dọc bản đồ
    WATER_UNIFORMS.uFlow.value.set(0.22, 1.05);
  } else if (id === 'hoian' || id === 'hue') {
    WATER_UNIFORMS.uFlow.value.set(0.95, 0.25);
  } else if (style === 'coastal') {
    WATER_UNIFORMS.uFlow.value.set(-0.75, 0.55);
  } else {
    WATER_UNIFORMS.uFlow.value.set(0.45, 0.35);
  }
}

export function classifyWaterStyle(MAP) {
  const groundKind = MAP?.theme?.ground?.kind || '';
  const themeKind = MAP?.theme?.kind || '';
  if (groundKind === 'sand') return 'beach';
  if (['coastal', 'cargoship', 'bridge', 'island'].includes(themeKind) || groundKind === 'water') {
    return 'coastal';
  }
  return 'river';
}

// Tạo vật liệu nước chảy phản chiếu ánh sáng & gợn sóng 3D theo toạ độ thế giới.
// Giữ opaque (transparent: false) để hỗ trợ shadow, fog và gộp mesh tĩnh (mergeStaticMeshes).
export function createWaterMaterial(colorHex = '#2c7ea6', opts = {}) {
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: opts.roughness ?? 0.14,
    metalness: opts.metalness ?? 0.2,
    envMapIntensity: opts.envMapIntensity ?? 1.35,
  });

  WATER_MATS.add(mat);
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = WATER_UNIFORMS.uTime;
    shader.uniforms.uSunDir = WATER_UNIFORMS.uSunDir;
    shader.uniforms.uFlow = WATER_UNIFORMS.uFlow;

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
varying vec3 vWaterWPos;
varying vec3 vWaterWNorm;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vWaterWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
vWaterWNorm = normalize((modelMatrix * vec4(objectNormal, 0.0)).xyz);`);

    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vWaterWPos;
varying vec3 vWaterWNorm;
uniform float uTime;
uniform vec3 uSunDir;
uniform vec2 uFlow;

float wHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float wNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(wHash(i), wHash(i + vec2(1.0, 0.0)), u.x),
    mix(wHash(i + vec2(0.0, 1.0)), wHash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float wWaveHeight(vec2 p, float t, vec2 flow) {
  vec2 f1 = normalize(flow + vec2(0.001, 0.002));
  vec2 f2 = vec2(-f1.y * 0.72 + f1.x * 0.69, f1.x * 0.72 + f1.y * 0.69);
  float s1 = sin(dot(p, f1) * 1.15 - t * 2.15 + wNoise(p * 0.22 + t * 0.14) * 2.1);
  float s2 = sin(dot(p, f2) * 1.85 - t * 2.75 + wNoise(p * 0.36 - t * 0.18) * 1.8);
  float n1 = wNoise(p * 0.58 - f1 * t * 0.75) - 0.5;
  float n2 = wNoise(p * 1.65 + f2 * t * 1.15) - 0.5;
  return s1 * 0.36 + s2 * 0.24 + n1 * 0.52 + n2 * 0.26;
}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
float wTop = smoothstep(0.55, 0.9, abs(vWaterWNorm.y));
vec2 wP = vWaterWPos.xz;
float wH = wWaveHeight(wP, uTime, uFlow);
float wHdx = wWaveHeight(wP + vec2(0.18, 0.0), uTime, uFlow) - wH;
float wHdz = wWaveHeight(wP + vec2(0.0, 0.18), uTime, uFlow) - wH;
float wSlope = clamp(length(vec2(wHdx, wHdz)) * 3.8, 0.0, 1.0);

// Caustic ánh nắng nhảy nhẹ dưới làn nước trong
float wCaustA = wNoise(wP * 0.95 + uFlow * uTime * 0.42);
float wCaustB = wNoise(wP * 1.35 - vec2(uFlow.y, -uFlow.x) * uTime * 0.36);
float wCaust = pow(clamp(1.0 - abs(wCaustA - wCaustB) * 3.1, 0.0, 1.0), 2.5);

// Phân tầng màu: vùng lõm sâu thẫm hơn, đỉnh sóng ánh xanh ngọc tươi & bọt nhẹ
vec3 wDeep = diffuseColor.rgb * vec3(0.62, 0.76, 0.92);
vec3 wShallow = mix(diffuseColor.rgb, vec3(0.24, 0.76, 0.84), 0.38);
float wCrest = smoothstep(-0.35, 0.65, wH);
vec3 wSurfCol = mix(wDeep, wShallow, wCrest);
wSurfCol += vec3(0.09, 0.19, 0.22) * wCaust;

// Bọt lăn tăn li ti ở đỉnh gợn sóng mạnh
float wFleck = smoothstep(0.68, 0.95, wCrest * 0.68 + wNoise(wP * 2.4 - uFlow * uTime * 0.55) * 0.45);
wSurfCol = mix(wSurfCol, vec3(0.84, 0.94, 0.98), wFleck * 0.26);

// Thành đứng của khối nước (bờ cắt) có chuyển sắc chiều sâu
vec3 wSideCol = diffuseColor.rgb * mix(0.62, 0.96, clamp(vWaterWPos.y * 0.45, 0.0, 1.0));
diffuseColor.rgb = mix(wSideCol, wSurfCol, wTop);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
float wTopR = smoothstep(0.55, 0.9, abs(vWaterWNorm.y));
float wDynamicRough = mix(0.045, 0.22, clamp(wSlope * 0.7 + wFleck * 0.5, 0.0, 1.0));
roughnessFactor = mix(roughnessFactor, wDynamicRough, wTopR);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
float wTopN = smoothstep(0.55, 0.9, abs(vWaterWNorm.y));
vec3 wRipWorld = vec3(-wHdx * 1.45, 0.0, -wHdz * 1.45) * wTopN;
vec3 wRipView = (viewMatrix * vec4(wRipWorld, 0.0)).xyz;
normal = normalize(normal + wRipView);`);
  };
  mat.customProgramCacheKey = () => 'ahihi-water-v1';
  return mat;
}

function rectsOverlap1D(a0, a1, b0, b1, eps = 0.05) {
  return Math.min(a1, b1) - Math.max(a0, b0) > eps;
}

function hasAdjacentSameLevelWater(planes, selfIdx, side, eps = 0.25) {
  const me = planes[selfIdx];
  const minX = me.cx - me.sx * 0.5;
  const maxX = me.cx + me.sx * 0.5;
  const minZ = me.cz - me.sz * 0.5;
  const maxZ = me.cz + me.sz * 0.5;

  for (let i = 0; i < planes.length; i++) {
    if (i === selfIdx) continue;
    const o = planes[i];
    if (Math.abs(o.cy - me.cy) > 0.2) continue;
    const oMinX = o.cx - o.sx * 0.5;
    const oMaxX = o.cx + o.sx * 0.5;
    const oMinZ = o.cz - o.sz * 0.5;
    const oMaxZ = o.cz + o.sz * 0.5;
    if (side === 'west' && oMinX <= minX + eps && oMaxX >= minX - eps && rectsOverlap1D(minZ, maxZ, oMinZ, oMaxZ)) return true;
    if (side === 'east' && oMinX <= maxX + eps && oMaxX >= maxX - eps && rectsOverlap1D(minZ, maxZ, oMinZ, oMaxZ)) return true;
    if (side === 'north' && oMinZ <= minZ + eps && oMaxZ >= minZ - eps && rectsOverlap1D(minX, maxX, oMinX, oMaxX)) return true;
    if (side === 'south' && oMinZ <= maxZ + eps && oMaxZ >= maxZ - eps && rectsOverlap1D(minX, maxX, oMinX, oMaxX)) return true;
  }
  return false;
}

// Tính danh sách dải sóng vỗ bờ & bọt tiếp giáp vật thể trên mặt nước (thuần JS, test được trong Node).
export function planWaterFeatures(MAP) {
  const style = classifyWaterStyle(MAP);
  const size = Number(MAP?.size) || 64;
  const half = size * 0.5;
  const groundKind = MAP?.theme?.ground?.kind || 'concrete';
  const planes = [];

  for (const d of MAP?.decor || []) {
    if (!d || d.k !== 'plane' || d.m !== 'water' || !Array.isArray(d.p) || !Array.isArray(d.s)) continue;
    planes.push({
      cx: Number(d.p[0]) || 0,
      cy: Number(d.p[1]) || 0,
      cz: Number(d.p[2]) || 0,
      sx: Math.max(0.5, Number(d.s[0]) || 1),
      sz: Math.max(0.5, Number(d.s[1]) || 1),
      fromGround: false,
    });
  }

  if (groundKind === 'water') {
    planes.push({
      cx: 0,
      cy: 0.01,
      cz: 0,
      sx: size,
      sz: size,
      fromGround: true,
    });
  }

  const shoreWidthBase = style === 'beach' ? 5.6 : style === 'coastal' ? 2.5 : 1.35;
  const shores = [];

  // 1. Sóng vỗ ở rìa các mặt nước tiếp giáp bờ cát / kè đá / bến cảng
  for (let i = 0; i < planes.length; i++) {
    const pl = planes[i];
    if (pl.fromGround) continue;
    const minX = pl.cx - pl.sx * 0.5;
    const maxX = pl.cx + pl.sx * 0.5;
    const minZ = pl.cz - pl.sz * 0.5;
    const maxZ = pl.cz + pl.sz * 0.5;
    const canWashShore = pl.cy <= 0.06 && groundKind !== 'water';
    const sides = [
      { id: 'west', edge: minX, span: pl.sz, inwardX: -1, inwardZ: 0, fixedCoord: minX, alongCenter: pl.cz, depthAvail: pl.sx },
      { id: 'east', edge: maxX, span: pl.sz, inwardX: 1, inwardZ: 0, fixedCoord: maxX, alongCenter: pl.cz, depthAvail: pl.sx },
      { id: 'north', edge: minZ, span: pl.sx, inwardX: 0, inwardZ: -1, fixedCoord: minZ, alongCenter: pl.cx, depthAvail: pl.sz },
      { id: 'south', edge: maxZ, span: pl.sx, inwardX: 0, inwardZ: 1, fixedCoord: maxZ, alongCenter: pl.cx, depthAvail: pl.sz },
    ];

    for (const s of sides) {
      if (s.span < 2.2) continue;
      if (hasAdjacentSameLevelWater(planes, i, s.id)) continue;
      const atOuterBoundary = Math.abs(Math.abs(s.edge) - half) < 1.25;
      // Ở bãi biển Phú Quốc (hoặc sông sát rìa), mép ngoài sát tường bao không cần sóng to như bờ cát chính
      if (atOuterBoundary && style === 'beach') continue;

      const maxStrip = Math.max(0.7, Math.min(shoreWidthBase, s.depthAvail * 0.42));
      const washOut = canWashShore ? (style === 'beach' ? 1.55 : 0.35) : 0.04;
      const totalWidth = maxStrip + washOut;
      // Đặt tâm dải sóng dịch vào phía nước sao cho mép bờ chỉ tràn lên đúng `washOut`
      const offsetIntoWater = totalWidth * 0.5 - washOut;
      const cx = s.inwardX !== 0 ? s.fixedCoord - s.inwardX * offsetIntoWater : s.alongCenter;
      const cz = s.inwardZ !== 0 ? s.fixedCoord - s.inwardZ * offsetIntoWater : s.alongCenter;

      shores.push({
        x: cx,
        y: pl.cy + 0.014,
        z: cz,
        length: Math.max(1.2, s.span - 0.15),
        width: totalWidth,
        inwardX: s.inwardX,
        inwardZ: s.inwardZ,
        style,
        washFraction: washOut / totalWidth,
      });
    }
  }

  // 2. Sóng & bọt vỗ quanh đảo đá, thân tàu, trụ cầu, cầu gỗ chạm mặt nước
  const obstacleBoxes = (MAP?.boxes || []).filter((b) => b && b.m !== 'water' && Array.isArray(b.p) && Array.isArray(b.s));
  for (const pl of planes) {
    const pMinX = pl.cx - pl.sx * 0.5;
    const pMaxX = pl.cx + pl.sx * 0.5;
    const pMinZ = pl.cz - pl.sz * 0.5;
    const pMaxZ = pl.cz + pl.sz * 0.5;

    for (const b of obstacleBoxes) {
      if (shores.length >= 34) break;
      const [bx, by, bz] = b.p;
      const [bw, bh, bd] = b.s;
      // Bỏ qua tường bao ngoài bản đồ
      if (bw > size * 0.85 || bd > size * 0.85) continue;
      if (Math.max(bw, bd) < 1.6) continue;
      const bMinY = by - bh * 0.5;
      const bMaxY = by + bh * 0.5;
      if (bMinY > pl.cy + 0.12 || bMaxY < pl.cy - 0.15) continue;

      const bMinX = bx - bw * 0.5;
      const bMaxX = bx + bw * 0.5;
      const bMinZ = bz - bd * 0.5;
      const bMaxZ = bz + bd * 0.5;
      if (!rectsOverlap1D(pMinX, pMaxX, bMinX, bMaxX, 0.2) || !rectsOverlap1D(pMinZ, pMaxZ, bMinZ, bMaxZ, 0.2)) continue;

      const wFoam = style === 'beach' ? 1.3 : style === 'coastal' ? 1.55 : 0.9;
      const edges = [
        { side: 'west', x: bMinX - wFoam * 0.45, z: Math.max(pMinZ, Math.min(pMaxZ, bz)), len: Math.min(bd, pl.sz), ix: 1, iz: 0, checkX: bMinX - 0.5, checkZ: bz },
        { side: 'east', x: bMaxX + wFoam * 0.45, z: Math.max(pMinZ, Math.min(pMaxZ, bz)), len: Math.min(bd, pl.sz), ix: -1, iz: 0, checkX: bMaxX + 0.5, checkZ: bz },
        { side: 'north', x: Math.max(pMinX, Math.min(pMaxX, bx)), z: bMinZ - wFoam * 0.45, len: Math.min(bw, pl.sx), ix: 0, iz: 1, checkX: bx, checkZ: bMinZ - 0.5 },
        { side: 'south', x: Math.max(pMinX, Math.min(pMaxX, bx)), z: bMaxZ + wFoam * 0.45, len: Math.min(bw, pl.sx), ix: 0, iz: -1, checkX: bx, checkZ: bMaxZ + 0.5 },
      ];
      for (const e of edges) {
        if (shores.length >= 34) break;
        if (e.len < 1.8) continue;
        if (e.checkX < pMinX || e.checkX > pMaxX || e.checkZ < pMinZ || e.checkZ > pMaxZ) continue;
        shores.push({
          x: e.x,
          y: pl.cy + 0.018,
          z: e.z,
          length: e.len,
          width: wFoam,
          inwardX: e.ix,
          inwardZ: e.iz,
          style: style === 'beach' ? 'coastal' : style,
          washFraction: 0.05,
        });
      }
    }
  }

  return { style, waterPlaneCount: planes.length, shores };
}

function createShoreWaveMaterial(style, washFraction) {
  const isBeach = style === 'beach';
  const isCoastal = style === 'coastal';
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
    uniforms: {
      uTime: WATER_UNIFORMS.uTime,
      uWash: { value: washFraction },
      uSpeed: { value: isBeach ? 1.35 : isCoastal ? 1.55 : 0.95 },
      uFreq: { value: isBeach ? 11.0 : isCoastal ? 8.5 : 7.0 },
      uStrength: { value: isBeach ? 1.0 : isCoastal ? 0.78 : 0.48 },
      uWetTint: { value: isBeach ? 1.0 : 0.0 },
    },
    vertexShader: `varying vec2 vUv;
varying vec3 vShoreWPos;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vShoreWPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`,
    fragmentShader: `varying vec2 vUv;
varying vec3 vShoreWPos;
uniform float uTime;
uniform float uWash;
uniform float uSpeed;
uniform float uFreq;
uniform float uStrength;
uniform float uWetTint;

float sHash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float sNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(sHash(i), sHash(i + vec2(1.0, 0.0)), u.x),
    mix(sHash(i + vec2(0.0, 1.0)), sHash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

void main() {
  // vUv.y: 0 = phía ngoài khơi/lòng sông -> 1 = mép bờ cát/tường
  float yShore = vUv.y;
  float endFade = smoothstep(0.0, 0.06, vUv.x) * smoothstep(1.0, 0.94, vUv.x);
  float waterEdgeFade = smoothstep(0.0, 0.16, yShore);

  float along = vShoreWPos.x + vShoreWPos.z;
  float curve = sin(along * 0.23 + uTime * 0.55) * 0.045 + (sNoise(vec2(along * 0.42, uTime * 0.2)) - 0.5) * 0.075;
  float yOrg = yShore + curve;

  // Sóng chính cuộn từ ngoài khơi tiến vào bờ (y tăng dần theo uTime)
  float wavePhase = yOrg * uFreq - uTime * uSpeed;
  float crest1 = pow(clamp(0.5 + 0.5 * sin(wavePhase), 0.0, 1.0), 4.2);
  float crest2 = pow(clamp(0.5 + 0.5 * sin(wavePhase * 1.65 + 1.8), 0.0, 1.0), 5.0);

  // Vệt bọt trắng xé ren tự nhiên (lacy seafoam)
  float lace = sNoise(vShoreWPos.xz * 2.1 - vec2(uTime * 0.25, -uTime * 0.18));
  float fineBubble = sNoise(vShoreWPos.xz * 5.2 + uTime * 0.35);

  // Đường sóng vỗ sát mép bờ (swash line) tiến lên rồi rút xuống theo nhịp sóng
  float shoreContact = 1.0 - max(0.04, uWash * 0.88);
  float swashOsc = sin(uTime * uSpeed * 0.85 + along * 0.18) * (0.045 + uWash * 0.22);
  float swashPos = shoreContact + swashOsc;
  float swashBand = exp(-pow((yOrg - swashPos) * 18.0, 2.0));
  float shoreMask = 1.0 - smoothstep(swashPos - 0.02, swashPos + 0.065, yOrg);

  // Bãi cát ẩm ướt phía trước sóng
  float wetZone = uWetTint * smoothstep(shoreContact - 0.22, shoreContact + 0.02, yOrg) * (1.0 - smoothstep(shoreContact + 0.02, 0.99, yOrg));

  float foam = (crest1 * 0.72 + crest2 * 0.42) * smoothstep(0.28, 0.78, lace + 0.25) * shoreMask;
  foam += swashBand * (0.68 + 0.32 * fineBubble);
  foam *= smoothstep(0.14, 0.52, yShore);
  foam = clamp(foam * uStrength, 0.0, 1.0);

  vec3 aquaGlow = vec3(0.42, 0.86, 0.92);
  vec3 foamWhite = vec3(0.93, 0.98, 1.0);
  vec3 wetSand = vec3(0.46, 0.40, 0.31);

  vec3 col = mix(aquaGlow, foamWhite, clamp(foam * 1.15, 0.0, 1.0));
  float alpha = clamp((foam * 0.84 + crest1 * 0.18 * shoreMask) * waterEdgeFade * endFade, 0.0, 0.92);

  // Pha vùng cát ướt sẫm nhẹ trước mép sóng bãi biển
  col = mix(col, wetSand, wetZone * (1.0 - foam) * 0.65);
  alpha = max(alpha, wetZone * 0.38 * endFade);

  if (alpha < 0.01) discard;
  gl_FragColor = vec4(col, alpha);
}`,
  });
}

// Tạo các dải sóng vỗ bờ cho map có nước; trả về số dải đã thêm.
export function addWaterShoreEffects(parent, MAP) {
  const plan = planWaterFeatures(MAP);
  if (!plan.shores.length) return 0;

  const mats = new Map();
  const seenOwned = new Set();
  for (const s of plan.shores) {
    const key = `${s.style}|${s.washFraction.toFixed(2)}`;
    let mat = mats.get(key);
    if (!mat) {
      mat = createShoreWaveMaterial(s.style, s.washFraction);
      mats.set(key, mat);
    }

    // PlaneGeometry mặc định UV: u = [0..1] theo X, v = [0..1] theo Y (+Y tương ứng v=1).
    // Sau rotateX(-PI/2): local +X giữ nguyên, local +Y trở thành -Z (v=1 hướng -Z).
    // Xoay quanh trục Y để local -Z (v=1) chỉ đúng hướng `inward` (từ nước vào bờ).
    const geo = new THREE.PlaneGeometry(s.length, s.width, 1, 1);
    geo.rotateX(-Math.PI / 2);
    const yaw = Math.atan2(-s.inwardX, -s.inwardZ);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(s.x, s.y, s.z);
    mesh.rotation.y = yaw;
    mesh.renderOrder = 3;
    mesh.userData.noMerge = true;
    if (!seenOwned.has(mat)) {
      seenOwned.add(mat);
      mesh.userData.ownedMaterial = mat;
    }
    parent.add(mesh);
  }
  return plan.shores.length;
}
