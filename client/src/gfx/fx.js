// Hiệu ứng chiến đấu: vệt đạn thuôn nhọn, tia lửa, mảnh vỡ vật lý, máu, vòng xung kích, vệt chém dao 3D, khói bụi, vết đạn, vỏ đạn, đèn loé nòng. Tất cả dùng pool cố định.
import * as THREE from 'three';
import { glowSprite, smokeSprite, bulletHoleTex } from './textures.js';
import { FX_TABLE } from './settings.js';

const MAX_SPARKS = 260;
const MAX_DECALS = 70;
const MAX_PUFFS = 48;
const MAX_CASINGS = 24;
const MAX_TRACERS = 32;
const MAX_CHIPS = 96;
const MAX_SLASHES = 8;
const MAX_RINGS = 8;

const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _col = new THREE.Color();
const _eul = new THREE.Euler();
const _mat4 = new THREE.Matrix4();
const _up = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);

function makeTracerTex() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 32;
  const g = c.getContext('2d');
  // Dọc theo X (u = 0 đuôi -> u = 1 đầu đạn sáng rực)
  const hGrd = g.createLinearGradient(0, 0, 128, 0);
  hGrd.addColorStop(0, 'rgba(255,140,40,0)');
  hGrd.addColorStop(0.35, 'rgba(255,190,80,0.28)');
  hGrd.addColorStop(0.78, 'rgba(255,235,165,0.85)');
  hGrd.addColorStop(0.95, 'rgba(255,255,240,1)');
  hGrd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = hGrd;
  g.fillRect(0, 0, 128, 32);

  // Làm mềm viền trên dưới theo trục Y để vệt đạn mảnh sắc nét
  g.globalCompositeOperation = 'destination-in';
  const vGrd = g.createLinearGradient(0, 0, 0, 32);
  vGrd.addColorStop(0, 'rgba(255,255,255,0)');
  vGrd.addColorStop(0.36, 'rgba(255,255,255,0.85)');
  vGrd.addColorStop(0.5, 'rgba(255,255,255,1)');
  vGrd.addColorStop(0.64, 'rgba(255,255,255,0.85)');
  vGrd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = vGrd;
  g.fillRect(0, 0, 128, 32);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeTracerGeo() {
  // Hai mặt phẳng giao nhau dọc trục Z: u=0 ở -0.5 (đuôi), u=1 ở +0.5 (đầu hướng theo lookAt)
  const positions = new Float32Array([
    // Mặt nằm ngang
    -0.5, 0, -0.5,
    0.5, 0, -0.5,
    0.5, 0, 0.5,
    -0.5, 0, 0.5,
    // Mặt đứng
    0, -0.5, -0.5,
    0, 0.5, -0.5,
    0, 0.5, 0.5,
    0, -0.5, 0.5,
  ]);
  const uvs = new Float32Array([
    0, 0, 0, 1, 1, 1, 1, 0,
    0, 0, 0, 1, 1, 1, 1, 0,
  ]);
  const indices = [
    0, 1, 2, 0, 2, 3,
    4, 5, 6, 4, 6, 7,
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  g.setIndex(indices);
  return g;
}

function makeWorldSlashGeo() {
  const segs = 28;
  const innerR = 0.28;
  const outerR = 0.68;
  const startA = -Math.PI * 0.44;
  const endA = Math.PI * 0.44;
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = startA + (endA - startA) * u;
    const taper = Math.sin(Math.PI * Math.pow(u, 0.85));
    const rIn = innerR + (outerR - innerR) * (1 - taper) * 0.58;
    const rOut = innerR + (outerR - innerR) * (0.28 + 0.72 * taper);
    const zPush = Math.cos(a) * 0.28;
    const sa = Math.sin(a);
    positions.push(sa * rIn, 0, zPush * (rIn / outerR));
    positions.push(sa * rOut, 0, zPush);
    uvs.push(u, 0, u, 1);
    if (i < segs) {
      const b = i * 2;
      indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  return g;
}

function makeRingTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 24, 64, 64, 62);
  grd.addColorStop(0, 'rgba(255,255,255,0)');
  grd.addColorStop(0.55, 'rgba(255,255,255,0.22)');
  grd.addColorStop(0.78, 'rgba(255,255,255,0.72)');
  grd.addColorStop(0.92, 'rgba(255,255,255,0.35)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeChipGeo() {
  const g = new THREE.OctahedronGeometry(0.024, 0);
  g.scale(1.25, 0.55, 0.85);
  return g;
}

export class Fx {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);

    // Đèn loé nòng (một đèn dùng chung, cường độ giảm nhanh)
    this.flashLight = new THREE.PointLight(0xffb060, 0, 9, 2);
    this.flashLight.position.set(0, -999, 0);
    scene.add(this.flashLight);
    this.flashT = 0;

    // Tia lửa: một Points với bộ đệm cố định
    this.sparkPos = new Float32Array(MAX_SPARKS * 3);
    this.sparkVel = new Float32Array(MAX_SPARKS * 3);
    this.sparkLife = new Float32Array(MAX_SPARKS);
    this.sparkCol = new Float32Array(MAX_SPARKS * 3);
    for (let i = 0; i < MAX_SPARKS; i++) this.sparkPos[i * 3 + 1] = -999;
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(this.sparkPos, 3));
    sg.setAttribute('color', new THREE.BufferAttribute(this.sparkCol, 3));
    this.sparks = new THREE.Points(sg, new THREE.PointsMaterial({
      size: 0.075, map: glowSprite(32), vertexColors: true, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, toneMapped: false,
    }));
    this.sparks.frustumCulled = false;
    this.group.add(this.sparks);
    this.sparkNext = 0;

    // Mảnh vỡ vật lý (bê tông, dăm gỗ, giọt máu, mảnh nổ): InstancedMesh cố định
    const chipMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78, metalness: 0.1 });
    this.chipsMesh = new THREE.InstancedMesh(makeChipGeo(), chipMat, MAX_CHIPS);
    this.chipsMesh.frustumCulled = false;
    this.chipsMesh.castShadow = false;
    this.chips = [];
    for (let i = 0; i < MAX_CHIPS; i++) {
      this.chipsMesh.setColorAt(i, _col.setHex(0x888888));
      _mat4.makeScale(0, 0, 0);
      this.chipsMesh.setMatrixAt(i, _mat4);
      this.chips.push({
        active: false,
        life: 0,
        max: 1,
        pos: new THREE.Vector3(0, -999, 0),
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(),
        spin: new THREE.Vector3(),
        scale: new THREE.Vector3(1, 1, 1),
      });
    }
    this.chipsMesh.instanceColor.needsUpdate = true;
    this.chipsMesh.instanceMatrix.needsUpdate = true;
    this.group.add(this.chipsMesh);
    this.chipNext = 0;

    // Vết đạn: vòng đệm các tấm phẳng
    const holeTex = bulletHoleTex(64);
    this.holeMat = new THREE.MeshBasicMaterial({
      map: holeTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    });
    this.decals = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), this.holeMat, MAX_DECALS);
    this.decals.count = 0;
    this.decals.frustumCulled = false;
    this.decals.renderOrder = 2;
    this.group.add(this.decals);
    this.decalNext = 0;
    this.decalLimit = MAX_DECALS;
    this._m = new THREE.Matrix4();
    this._s = new THREE.Vector3();
    this.cfg = FX_TABLE[2];
    this.casingLimit = MAX_CASINGS;

    // Khói bụi
    this.puffTex = smokeSprite(64);
    this.puffs = [];
    for (let i = 0; i < MAX_PUFFS; i++) {
      const m = new THREE.SpriteMaterial({ map: this.puffTex, transparent: true, depthWrite: false, opacity: 0, color: 0xcdbfa8 });
      const s = new THREE.Sprite(m);
      s.visible = false;
      this.group.add(s);
      this.puffs.push({ s, life: 0, max: 1, vel: new THREE.Vector3(), grow: 1, a0: 0.4 });
    }
    this.puffNext = 0;

    // Vòng sóng xung kích / bụi tỏa mặt đất
    this.ringTex = makeRingTex();
    this.ringGeo = new THREE.PlaneGeometry(1, 1);
    this.rings = [];
    for (let i = 0; i < MAX_RINGS; i++) {
      const m = new THREE.MeshBasicMaterial({
        map: this.ringTex, color: 0xead8be, transparent: true, depthWrite: false,
        opacity: 0, side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(this.ringGeo, m);
      mesh.visible = false;
      mesh.renderOrder = 3;
      this.group.add(mesh);
      this.rings.push({ mesh, mat: m, life: 0, max: 0.35, s0: 0.2, s1: 2.0, a0: 0.55 });
    }
    this.ringNext = 0;

    // Vỏ đạn
    this.casingGeo = new THREE.CylinderGeometry(0.0055, 0.0055, 0.03, 6);
    this.casingMat = new THREE.MeshStandardMaterial({ color: 0xc9a34a, metalness: 0.9, roughness: 0.3 });
    this.casings = [];
    for (let i = 0; i < MAX_CASINGS; i++) {
      const m = new THREE.Mesh(this.casingGeo, this.casingMat);
      m.visible = false;
      this.group.add(m);
      this.casings.push({ m, life: 0, vel: new THREE.Vector3(), spin: new THREE.Vector3() });
    }
    this.casingNext = 0;

    // Vệt đạn thuôn nhọn phát sáng (crossed ribbon)
    this.tracerGeo = makeTracerGeo();
    this.tracerTex = makeTracerTex();
    this.tracers = [];
    for (let i = 0; i < MAX_TRACERS; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.tracerTex,
        color: new THREE.Color(2.9, 2.0, 1.05),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      });
      const m = new THREE.Mesh(this.tracerGeo, mat);
      m.visible = false;
      m.frustumCulled = false;
      this.group.add(m);
      this.tracers.push({ m, mat, life: 0, max: 0.08 });
    }
    this.tracerNext = 0;

    // Vệt chém dao 3D trong không gian thế giới (để người chơi khác & góc nhìn ngoài thấy vung kiếm sáng)
    this.slashGeo = makeWorldSlashGeo();
    this.slashes = [];
    for (let i = 0; i < MAX_SLASHES; i++) {
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uProgress: { value: 0 },
          uOpacity: { value: 0 },
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          varying vec2 vUv;
          uniform float uProgress;
          uniform float uOpacity;
          void main() {
            float head = 1.0 - smoothstep(uProgress - 0.05, uProgress + 0.04, vUv.x);
            float tail = smoothstep(max(0.0, uProgress - 0.72), uProgress, vUv.x);
            float along = head * tail;
            float edge = pow(clamp(vUv.y, 0.0, 1.0), 1.7);
            float rim = smoothstep(0.75, 0.96, vUv.y) * (1.0 - smoothstep(0.96, 1.0, vUv.y));
            vec3 col = mix(vec3(0.68, 0.86, 1.0), vec3(1.5, 1.65, 1.85), rim);
            float alpha = along * (0.25 * edge + 0.92 * rim) * uOpacity;
            if (alpha < 0.005) discard;
            gl_FragColor = vec4(col, alpha);
          }
        `,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      });
      const m = new THREE.Mesh(this.slashGeo, mat);
      m.visible = false;
      m.frustumCulled = false;
      m.renderOrder = 6;
      this.group.add(m);
      this.slashes.push({ m, mat, t: 0, max: 0.2 });
    }
    this.slashNext = 0;
  }

  // ---- Đèn loé nòng ----
  muzzleFlash(pos, strength = 1) {
    if (!this.cfg.light) return;
    this.flashLight.position.set(pos[0], pos[1], pos[2]);
    this.flashLight.intensity = 55 * strength;
    this.flashT = 0.06;
  }

  // ---- Vệt đạn ----
  tracer(from, to) {
    const t = this.tracers[this.tracerNext++ % MAX_TRACERS];
    const dx = to[0] - from[0], dy = to[1] - from[1], dz = to[2] - from[2];
    const len = Math.hypot(dx, dy, dz);
    if (len < 0.3) return;
    t.m.position.set((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2);
    t.m.scale.set(0.032, 0.032, len);
    t.m.lookAt(to[0], to[1], to[2]);
    t.m.visible = true;
    t.life = t.max = 0.075;
    t.mat.opacity = 0.95;
  }

  // ---- Vòng xung kích / bụi tỏa ----
  shockRing(p, n = [0, 1, 0], sizeEnd = 1.6, col = [0.88, 0.82, 0.72], alpha = 0.45, life = 0.34) {
    if (this.cfg.puff <= 0) return;
    const r = this.rings[this.ringNext++ % MAX_RINGS];
    _q.setFromUnitVectors(Z, _v.set(n[0], n[1], n[2]).normalize());
    r.mesh.quaternion.copy(_q);
    r.mesh.position.set(p[0] + n[0] * 0.025, p[1] + n[1] * 0.025, p[2] + n[2] * 0.025);
    r.mesh.scale.setScalar(0.18);
    r.mat.color.setRGB(col[0], col[1], col[2]);
    r.mat.opacity = alpha;
    r.s0 = 0.18;
    r.s1 = sizeEnd;
    r.a0 = alpha;
    r.life = r.max = life;
    r.mesh.visible = true;
  }

  // ---- Mảnh vỡ vật lý ----
  debris(p, n, count, rgb, speed, sx = 1, sy = 1, sz = 1, lifeBase = 0.48) {
    if (count <= 0) return;
    for (let i = 0; i < count; i++) {
      const idx = this.chipNext++ % MAX_CHIPS;
      const c = this.chips[idx];
      c.active = true;
      c.life = c.max = lifeBase + Math.random() * 0.32;
      c.pos.set(p[0] + n[0] * 0.02, p[1] + n[1] * 0.02, p[2] + n[2] * 0.02);
      const sp = speed * (0.45 + Math.random() * 0.85);
      c.vel.set(
        n[0] * sp + (Math.random() - 0.5) * speed * 1.15,
        n[1] * sp + 0.7 + Math.random() * speed * 0.65,
        n[2] * sp + (Math.random() - 0.5) * speed * 1.15
      );
      c.rot.set(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28);
      c.spin.set((Math.random() - 0.5) * 24, (Math.random() - 0.5) * 24, (Math.random() - 0.5) * 24);
      const k = 0.65 + Math.random() * 0.75;
      c.scale.set(sx * k, sy * k, sz * k);
      const shade = 0.8 + Math.random() * 0.4;
      this.chipsMesh.setColorAt(idx, _col.setRGB(rgb[0] * shade, rgb[1] * shade, rgb[2] * shade));
      this._chipsDirty = true;
    }
  }

  // ---- Hiệu ứng chém dao 3D ----
  knifeSlash(origin, dir, combo = 0, showArc = true, endPos = null, n = null, hitPlayer = false, matType = 'concrete') {
    if (showArc) {
      const s = this.slashes[this.slashNext++ % MAX_SLASHES];
      _v.set(dir[0], dir[1], dir[2]).normalize();
      s.m.position.set(
        origin[0] + _v.x * 0.48,
        origin[1] - 0.14 + _v.y * 0.48,
        origin[2] + _v.z * 0.48
      );
      _v2.copy(s.m.position).add(_v);
      s.m.lookAt(_v2);
      s.m.rotateZ(combo & 1 ? -0.46 : 0.46);
      if (combo & 1) s.m.scale.set(-1, 1, 1);
      else s.m.scale.set(1, 1, 1);
      s.t = 0;
      s.max = 0.21;
      s.mat.uniforms.uProgress.value = 0;
      s.mat.uniforms.uOpacity.value = 1;
      s.m.visible = true;
    }

    if (!endPos) return;
    const c = this.cfg;
    if (hitPlayer) {
      this.burst(endPos, [-dir[0], 0.5, -dir[2]], Math.max(4, Math.round(9 * c.spark)), [2.1, 0.15, 0.1], 3.2);
      this.debris(endPos, [-dir[0], 0.45, -dir[2]], Math.max(3, Math.round(7 * c.spark)), [0.45, 0.03, 0.03], 3.1, 0.75, 0.75, 0.75, 0.36);
      if (c.puff > 0) this.puff(endPos, 0.34, 0.55, [0.58, 0.05, 0.05], 0.38 * c.puff, [-dir[0], 0.25, -dir[2]]);
    } else if (n) {
      if (matType === 'metal') {
        this.burst(endPos, n, Math.max(6, Math.round(14 * c.spark)), [4.4, 3.0, 1.4], 5.8);
      } else if (matType === 'wood') {
        this.debris(endPos, n, Math.max(3, Math.round(6 * c.spark)), [0.68, 0.48, 0.28], 3.2, 1.8, 0.55, 0.65);
        this.burst(endPos, n, Math.max(3, Math.round(6 * c.spark)), [2.0, 1.3, 0.65], 2.8);
      } else {
        this.burst(endPos, n, Math.max(4, Math.round(10 * c.spark)), [3.4, 2.3, 1.05], 4.4);
        this.debris(endPos, n, Math.max(3, Math.round(5 * c.spark)), [0.58, 0.58, 0.6], 3.0, 0.9, 0.9, 0.9);
      }
      if (c.puff > 0) this.puff(endPos, 0.32, 0.65, [0.78, 0.74, 0.68], 0.28 * c.puff, n);
    }
  }

  // ---- Va chạm ----
  // p: điểm trúng; n: pháp tuyến bề mặt hoặc null; hitPlayer: trúng người; matType: 'metal' | 'wood' | 'concrete'
  impact(p, n, hitPlayer, rnd = Math.random, matType = 'concrete', isHead = false) {
    const c = this.cfg;
    if (hitPlayer) {
      this.burst(p, [0, 1, 0], Math.max(4, Math.round((isHead ? 12 : 8) * c.spark)), [1.9, 0.14, 0.1], isHead ? 3.4 : 2.7);
      if (isHead) {
        this.burst(p, [0, 1, 0], Math.max(3, Math.round(7 * c.spark)), [4.0, 3.1, 1.5], 5.2);
      }
      this.debris(p, [0, 0.6, 0], Math.max(3, Math.round(6 * c.spark)), [0.46, 0.03, 0.03], 2.9, 0.7, 0.7, 0.7, 0.35);
      if (c.puff > 0) this.puff(p, isHead ? 0.36 : 0.28, 0.55, [0.55, 0.05, 0.05], (isHead ? 0.42 : 0.32) * c.puff);
      return;
    }
    const nn = n || [0, 1, 0];
    if (matType === 'metal') {
      this.burst(p, nn, Math.max(5, Math.round(14 * c.spark)), [4.4, 3.0, 1.35], 6.8);
      this.debris(p, nn, Math.max(2, Math.round(4 * c.spark)), [0.42, 0.44, 0.48], 4.2, 0.85, 0.5, 0.85, 0.4);
      if (c.puff > 0) this.puff(p, 0.34, 0.65, [0.76, 0.78, 0.82], 0.26 * c.puff, nn);
    } else if (matType === 'wood') {
      this.burst(p, nn, Math.max(4, Math.round(8 * c.spark)), [1.9, 1.2, 0.55], 3.3);
      this.debris(p, nn, Math.max(3, Math.round(6 * c.spark)), [0.64, 0.46, 0.26], 3.6, 1.9, 0.48, 0.58, 0.52);
      if (c.puff > 0) this.puff(p, 0.42, 0.85, [0.68, 0.54, 0.38], 0.34 * c.puff, nn);
    } else {
      this.burst(p, nn, Math.max(3, Math.round(9 * c.spark)), [2.8, 1.85, 0.85], 4.0);
      this.debris(p, nn, Math.max(3, Math.round(5 * c.spark)), [0.58, 0.57, 0.55], 3.4, 1.0, 0.85, 1.0, 0.5);
      if (c.puff > 0) this.puff(p, 0.48, 0.95, [0.78, 0.72, 0.64], 0.36 * c.puff, nn);
      if (c.puff >= 0.8) this.shockRing(p, nn, 0.55, [0.8, 0.75, 0.68], 0.24, 0.22);
    }
    this.decal(p, nn, rnd);
  }

  burst(p, n, count, col, speed) {
    for (let i = 0; i < count; i++) {
      const k = this.sparkNext++ % MAX_SPARKS;
      const o = k * 3;
      this.sparkPos[o] = p[0] + n[0] * 0.02;
      this.sparkPos[o + 1] = p[1] + n[1] * 0.02;
      this.sparkPos[o + 2] = p[2] + n[2] * 0.02;
      const sp = speed * (0.4 + Math.random() * 0.9);
      this.sparkVel[o] = n[0] * sp + (Math.random() - 0.5) * speed * 0.9;
      this.sparkVel[o + 1] = n[1] * sp + Math.random() * speed * 0.5;
      this.sparkVel[o + 2] = n[2] * sp + (Math.random() - 0.5) * speed * 0.9;
      this.sparkLife[k] = 0.25 + Math.random() * 0.35;
      this.sparkCol[o] = col[0];
      this.sparkCol[o + 1] = col[1];
      this.sparkCol[o + 2] = col[2];
    }
  }

  puff(p, size, life, rgb, alpha, n = [0, 1, 0]) {
    const e = this.puffs[this.puffNext++ % MAX_PUFFS];
    e.s.position.set(p[0] + n[0] * 0.05, p[1] + n[1] * 0.05, p[2] + n[2] * 0.05);
    e.s.material.color.setRGB(rgb[0], rgb[1], rgb[2]);
    e.s.scale.setScalar(size);
    e.s.visible = true;
    e.life = e.max = life;
    e.a0 = alpha;
    e.grow = 1.6;
    e.vel.set(n[0] * 0.5, 0.3 + Math.random() * 0.3, n[2] * 0.5);
  }

  decal(p, n, rnd) {
    const lim = Math.min(this.decalLimit, MAX_DECALS);
    if (lim <= 0) return;
    const i = this.decalNext++ % lim;
    _q.setFromUnitVectors(Z, _v.set(n[0], n[1], n[2]));
    const ang = rnd() * Math.PI * 2;
    const qz = _q2.setFromAxisAngle(Z, ang);
    _q.multiply(qz);
    const sc = 0.12 + rnd() * 0.08;
    this._m.compose(_v2.set(p[0] + n[0] * 0.012, p[1] + n[1] * 0.012, p[2] + n[2] * 0.012), _q, this._s.set(sc, sc, sc));
    this.decals.setMatrixAt(i, this._m);
    this.decals.count = Math.max(this.decals.count, i + 1);
    this.decals.instanceMatrix.needsUpdate = true;
  }

  setLevel(level) {
    const c = FX_TABLE[Math.max(0, Math.min(FX_TABLE.length - 1, level))];
    this.cfg = c;
    this.decalLimit = c.decals;
    if (this.decals.count > c.decals) this.decals.count = c.decals;
    this.casingLimit = c.casing;
    if (this.flashLight.visible !== c.light) this.flashLight.visible = c.light;
  }

  // ---- Vỏ đạn ----
  casing(pos, right, up) {
    if (this.casingLimit <= 0) return;
    const c = this.casings[this.casingNext++ % Math.min(this.casingLimit, MAX_CASINGS)];
    c.m.position.set(pos[0], pos[1], pos[2]);
    c.vel.set(
      right[0] * (1.6 + Math.random()) + up[0] * (1.4 + Math.random() * 0.6),
      right[1] * (1.6 + Math.random()) + up[1] * (1.4 + Math.random() * 0.6),
      right[2] * (1.6 + Math.random()) + up[2] * (1.4 + Math.random() * 0.6)
    );
    c.spin.set((Math.random() - 0.5) * 30, (Math.random() - 0.5) * 30, (Math.random() - 0.5) * 30);
    c.life = 1.6;
    c.m.visible = true;
  }

  update(dt) {
    // Đèn loé nòng
    if (this.flashT > 0) {
      this.flashT -= dt;
      this.flashLight.intensity *= Math.exp(-40 * dt);
      if (this.flashT <= 0) {
        this.flashLight.intensity = 0;
        this.flashLight.position.y = -999;
      }
    }

    // Vệt đạn
    for (const t of this.tracers) {
      if (!t.m.visible) continue;
      t.life -= dt;
      if (t.life <= 0) t.m.visible = false;
      else t.mat.opacity = (t.life / t.max) * 0.95;
    }

    // Vệt chém dao 3D
    for (const s of this.slashes) {
      if (!s.m.visible) continue;
      s.t += dt;
      const u = s.t / s.max;
      if (u >= 1) {
        s.m.visible = false;
      } else {
        s.mat.uniforms.uProgress.value = Math.min(1.08, u * 1.45);
        s.mat.uniforms.uOpacity.value = Math.sin(Math.PI * Math.min(1, u)) * (1 - u * 0.35);
      }
    }

    // Vòng xung kích
    for (const r of this.rings) {
      if (!r.mesh.visible) continue;
      r.life -= dt;
      if (r.life <= 0) {
        r.mesh.visible = false;
      } else {
        const u = 1 - r.life / r.max;
        const ease = 1 - Math.pow(1 - u, 2);
        r.mesh.scale.setScalar(r.s0 + (r.s1 - r.s0) * ease);
        r.mat.opacity = r.a0 * (1 - u);
      }
    }

    // Tia lửa
    let any = false;
    for (let i = 0; i < MAX_SPARKS; i++) {
      if (this.sparkLife[i] <= 0) continue;
      any = true;
      this.sparkLife[i] -= dt;
      const o = i * 3;
      this.sparkVel[o + 1] -= 9.8 * dt;
      this.sparkPos[o] += this.sparkVel[o] * dt;
      this.sparkPos[o + 1] += this.sparkVel[o + 1] * dt;
      this.sparkPos[o + 2] += this.sparkVel[o + 2] * dt;
      if (this.sparkPos[o + 1] < 0.01) {
        this.sparkPos[o + 1] = 0.01;
        this.sparkVel[o + 1] *= -0.3;
      }
      if (this.sparkLife[i] <= 0) {
        this.sparkPos[o + 1] = -999;
      } else {
        const f = Math.min(1, this.sparkLife[i] * 3);
        this.sparkCol[o] *= 0.94 + f * 0.05;
        this.sparkCol[o + 1] *= 0.92 + f * 0.05;
        this.sparkCol[o + 2] *= 0.9 + f * 0.05;
      }
    }
    if (any) {
      this.sparks.geometry.attributes.position.needsUpdate = true;
      this.sparks.geometry.attributes.color.needsUpdate = true;
    }

    // Mảnh vỡ vật lý
    let chipsMoved = false;
    for (let i = 0; i < MAX_CHIPS; i++) {
      const c = this.chips[i];
      if (!c.active) continue;
      chipsMoved = true;
      c.life -= dt;
      if (c.life <= 0) {
        c.active = false;
        _mat4.makeScale(0, 0, 0);
        this.chipsMesh.setMatrixAt(i, _mat4);
        continue;
      }
      c.vel.y -= 12.2 * dt;
      c.pos.addScaledVector(c.vel, dt);
      if (c.pos.y < 0.014) {
        c.pos.y = 0.014;
        c.vel.y *= -0.32;
        c.vel.x *= 0.62;
        c.vel.z *= 0.62;
        c.spin.multiplyScalar(0.5);
      }
      c.rot.x += c.spin.x * dt;
      c.rot.y += c.spin.y * dt;
      c.rot.z += c.spin.z * dt;
      const shrink = Math.min(1, (c.life / c.max) * 2.5);
      _q.setFromEuler(_eul.set(c.rot.x, c.rot.y, c.rot.z));
      this._s.set(c.scale.x * shrink, c.scale.y * shrink, c.scale.z * shrink);
      _mat4.compose(c.pos, _q, this._s);
      this.chipsMesh.setMatrixAt(i, _mat4);
    }
    if (chipsMoved) this.chipsMesh.instanceMatrix.needsUpdate = true;
    if (this._chipsDirty) {
      this._chipsDirty = false;
      this.chipsMesh.instanceColor.needsUpdate = true;
    }

    // Khói
    for (const e of this.puffs) {
      if (!e.s.visible) continue;
      e.life -= dt;
      if (e.life <= 0) {
        e.s.visible = false;
        continue;
      }
      const k = e.life / e.max;
      e.s.position.addScaledVector(e.vel, dt);
      e.vel.multiplyScalar(Math.exp(-2 * dt));
      e.s.scale.multiplyScalar(1 + (e.grow - 1) * dt * 1.8);
      e.s.material.opacity = e.a0 * k * k;
    }

    // Vỏ đạn
    for (const c of this.casings) {
      if (!c.m.visible) continue;
      c.life -= dt;
      if (c.life <= 0) {
        c.m.visible = false;
        continue;
      }
      c.vel.y -= 9.8 * dt;
      c.m.position.addScaledVector(c.vel, dt);
      if (c.m.position.y < 0.01) {
        c.m.position.y = 0.01;
        c.vel.y *= -0.35;
        c.vel.x *= 0.6;
        c.vel.z *= 0.6;
        c.spin.multiplyScalar(0.5);
      }
      c.m.rotation.x += c.spin.x * dt;
      c.m.rotation.y += c.spin.y * dt;
      c.m.rotation.z += c.spin.z * dt;
    }
  }

  clear() {
    this.decals.count = 0;
    this.decalNext = 0;
    this.sparkLife.fill(0);
    for (let i = 0; i < MAX_SPARKS; i++) this.sparkPos[i * 3 + 1] = -999;
    this.sparks.geometry.attributes.position.needsUpdate = true;
    _mat4.makeScale(0, 0, 0);
    for (let i = 0; i < MAX_CHIPS; i++) {
      this.chips[i].active = false;
      this.chipsMesh.setMatrixAt(i, _mat4);
    }
    this.chipsMesh.instanceMatrix.needsUpdate = true;
    for (const e of this.puffs) e.s.visible = false;
    for (const r of this.rings) r.mesh.visible = false;
    for (const s of this.slashes) s.m.visible = false;
    for (const c of this.casings) c.m.visible = false;
    for (const t of this.tracers) t.m.visible = false;
  }
}
