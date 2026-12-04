// Súng & dao cầm trên tay (góc nhìn thứ nhất), vẽ trong một scene riêng để không bị xuyên tường.
import * as THREE from 'three';
import { WEAPON_ORDER } from './weapons.js';

import { buildGun as buildGunModel, buildHands, applyViewmodelSkin } from '../gfx/guns.js';
import { glowSprite, smokeSprite } from '../gfx/textures.js';
import { visuals } from '../gfx/visuals.js';

let flashTex = null;
let starFlashTex = null;
let smokeTex = null;

function makeStarFlashTex(size = 128) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;
  const core = g.createRadialGradient(cx, cy, 0, cx, cy, size * 0.44);
  core.addColorStop(0, 'rgba(255,255,255,1)');
  core.addColorStop(0.22, 'rgba(255,236,178,0.85)');
  core.addColorStop(0.55, 'rgba(255,158,64,0.28)');
  core.addColorStop(1, 'rgba(255,120,20,0)');
  g.fillStyle = core;
  g.fillRect(0, 0, size, size);

  // 6 tia loé nòng sắc nét kiểu chụp ảnh thực tế
  for (let i = 0; i < 6; i++) {
    g.save();
    g.translate(cx, cy);
    g.rotate((i * Math.PI) / 3 + (i % 2 ? 0.14 : -0.08));
    const len = size * (i % 2 ? 0.47 : 0.38);
    const w = size * 0.065;
    const grd = g.createLinearGradient(0, 0, len, 0);
    grd.addColorStop(0, 'rgba(255,250,235,0.95)');
    grd.addColorStop(0.45, 'rgba(255,190,95,0.45)');
    grd.addColorStop(1, 'rgba(255,120,20,0)');
    g.fillStyle = grd;
    g.beginPath();
    g.moveTo(0, -w);
    g.lineTo(len, 0);
    g.lineTo(0, w);
    g.closePath();
    g.fill();
    g.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Hình vòng cung lưỡi liềm 3D cho vệt chém dao góc nhìn thứ nhất
function makeSlashArcMesh() {
  const segs = 36;
  const innerR = 0.24;
  const outerR = 0.48;
  const startA = -Math.PI * 0.42;
  const endA = Math.PI * 0.46;
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const a = startA + (endA - startA) * u;
    const taper = Math.sin(Math.PI * Math.pow(u, 0.85));
    const rIn = innerR + (outerR - innerR) * (1 - taper) * 0.62;
    const rOut = innerR + (outerR - innerR) * (0.25 + 0.75 * taper);
    const zCurve = -Math.sin(u * Math.PI) * 0.08;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    positions.push(ca * rIn, sa * rIn * 0.68, zCurve);
    positions.push(ca * rOut, sa * rOut * 0.68, zCurve - 0.02);
    uvs.push(u, 0);
    uvs.push(u, 1);
    if (i < segs) {
      const b = i * 2;
      indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);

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
        // Quét từ đầu cung (u=0) tới mũi chém (uProgress), đuôi tan mềm
        float head = 1.0 - smoothstep(uProgress - 0.04, uProgress + 0.03, vUv.x);
        float tail = smoothstep(max(0.0, uProgress - 0.72), uProgress, vUv.x);
        float along = head * tail;
        // Mép ngoài (vUv.y -> 1) là lưỡi thép sáng sắc lẹm, bên trong là luồng khí mờ
        float edge = pow(clamp(vUv.y, 0.0, 1.0), 1.8);
        float rim = smoothstep(0.76, 0.96, vUv.y) * (1.0 - smoothstep(0.96, 1.0, vUv.y));
        float tip = smoothstep(uProgress - 0.14, uProgress, vUv.x) * head;
        vec3 airCol = vec3(0.72, 0.88, 1.0);
        vec3 hotCol = vec3(1.5, 1.65, 1.85);
        vec3 col = mix(airCol, hotCol, clamp(rim * 0.9 + tip * 0.85, 0.0, 1.0));
        float alpha = along * (0.28 * edge + 0.95 * rim + 0.45 * tip) * uOpacity;
        if (alpha < 0.004) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.visible = false;
  mesh.renderOrder = 25;
  return mesh;
}

function buildGun(id, finish = 'default') {
  const g = new THREE.Group();
  const model = buildGunModel(id, finish);
  g.add(model.group);
  g.add(buildHands(id));
  if (!flashTex) flashTex = glowSprite(64);
  if (!starFlashTex) starFlashTex = makeStarFlashTex(128);
  if (!smokeTex) smokeTex = smokeSprite(64);

  // Loé nòng hai lớp: lõi sáng + tia sao 6 cánh
  const fm = new THREE.SpriteMaterial({
    map: flashTex, color: new THREE.Color(2.6, 1.8, 0.95), transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const flash = new THREE.Sprite(fm);
  flash.scale.set(0.2, 0.2, 1);
  flash.position.copy(model.muzzle).add(new THREE.Vector3(0, 0, -0.035));
  flash.visible = false;
  g.add(flash);

  const sm = new THREE.SpriteMaterial({
    map: starFlashTex, color: new THREE.Color(2.4, 1.65, 0.85), transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, toneMapped: false,
  });
  const starFlash = new THREE.Sprite(sm);
  starFlash.scale.set(0.36, 0.36, 1);
  starFlash.position.copy(model.muzzle).add(new THREE.Vector3(0, 0, -0.045));
  starFlash.visible = false;
  g.add(starFlash);

  // Làn khói mảnh bốc lên từ nòng sau phát bắn
  const wispMat = new THREE.SpriteMaterial({
    map: smokeTex, color: new THREE.Color(0.75, 0.78, 0.82), transparent: true, depthWrite: false, opacity: 0,
  });
  const wisp = new THREE.Sprite(wispMat);
  wisp.position.copy(model.muzzle).add(new THREE.Vector3(0, 0.02, -0.04));
  wisp.scale.set(0.11, 0.11, 1);
  wisp.visible = false;
  g.add(wisp);

  g.userData.flash = flash;
  g.userData.starFlash = starFlash;
  g.userData.wisp = wisp;
  g.userData.muzzle = model.muzzle;
  g.userData.eject = model.eject;
  g.visible = false;
  return g;
}

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth01 = (a, b, v) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// Độ cao thước ngắm (m) của từng súng so với gốc súng: để căn thước ngắm trùng tâm màn hình khi nhắm.
const ADS_Y = { rifle: -0.105, ak: -0.078, smg: -0.08, lmg: -0.088, pistol: -0.066, deagle: -0.07 };

export class ViewModel {
  constructor() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.01, 10);
    // Ánh sáng hoàng hôn ấm từ phía mặt trời + sáng nền xanh lạnh; bản đồ môi trường cho phản chiếu kim loại
    this.hemi = new THREE.HemisphereLight(0xb6c2d2, 0x5c5c5a, 1.0);
    this.scene.add(this.hemi);
    this.dir = new THREE.DirectionalLight(0xfff0dc, 2.2);
    this.dir.position.set(-1, 1.2, -1.4);
    this.scene.add(this.dir);

    this.root = new THREE.Group();
    this.root.scale.setScalar(0.82);
    this.scene.add(this.root);

    // Vệt chém dao 3D gắn vào camera viewmodel
    this.slashArc = makeSlashArcMesh();
    this.slashArc.position.set(0.01, -0.03, -0.44);
    this.scene.add(this.slashArc);

    this.guns = {};
    this.current = 'rifle';
    this.finish = 'default';
    this._buildGuns();

    this.recoil = 0;
    this.ads = 0; // 0..1: mức nhắm (chuột phải) cho súng không có ống ngắm riêng
    this.flash = 0;
    this.wispT = 0;
    this.slashT = 0;
    this.SLASH_DUR = 0.38;
    this.slashCombo = 0;
    this.bob = 0;
    this.reloading = false;
    this.reloadBlend = 0;
    this.deploy = 0;
    this.inspectT = 0;
    this.INSPECT_DUR = 1.85;
    this.swayX = 0; // súng trễ theo hướng xoay chuột
    this.swayY = 0;
    this.landDip = 0; // súng chúi xuống khi tiếp đất
    this.wasGrounded = true;
    this.t = 0; // đồng hồ cho nhịp thở / dao động khi thay đạn
  }

  // Dựng (hoặc dựng lại) mọi súng cầm tay. Gọi lại sau khi thư viện model GLB nạp xong hoặc đổi finish.
  _buildGuns() {
    for (const g of Object.values(this.guns)) this.root.remove(g);
    this.guns = {};
    for (const id of WEAPON_ORDER) {
      this.guns[id] = buildGun(id, this.finish);
      this.guns[id].visible = false;
      this.root.add(this.guns[id]);
    }
    if (!this.guns[this.current]) this.current = 'rifle';
    this.guns[this.current].visible = true;
  }

  rebuildGuns() { this._buildGuns(); }

  setFinish(finish = 'default') {
    const f = finish || 'default';
    if (f === this.finish) return;
    this.finish = f;
    this._buildGuns();
  }

  setTeamSkin(teamCfg) {
    if (!teamCfg) return;
    applyViewmodelSkin(teamCfg);
    this._buildGuns();
  }

  inspect() {
    if (this.reloading || this.ads > 0.2 || this.slashT > 0) return false;
    this.inspectT = this.INSPECT_DUR;
    return true;
  }

  // Gọi khi xoay chuột: súng hơi "trễ" lại rồi bắt kịp, cho cảm giác có trọng lượng.
  look(dx, dy) {
    this.swayX = Math.max(-0.06, Math.min(0.06, this.swayX + dx * 0.00025));
    this.swayY = Math.max(-0.05, Math.min(0.05, this.swayY + dy * 0.00025));
  }

  setEnv(tex) {
    this.scene.environment = tex;
    this.scene.environmentIntensity = 0.8;
  }

  // Đồng bộ ánh sáng vũ khí cầm tay khi bước vào phòng tối thui hoặc bật đèn pin.
  setRoomDarkness(darkFactor = 0, flashlightOn = false) {
    const k = Math.max(0, Math.min(1, darkFactor || 0));
    const fl = flashlightOn ? 1 : 0;
    const flashBoost = this.flash > 0 ? 0.8 : 0;
    this.hemi.intensity = (1.0 * (1 - k) + (0.015 + fl * 0.14) * k) + flashBoost * 0.4;
    this.dir.intensity = (2.2 * (1 - k) + (0.0 + fl * 0.55) * k) + flashBoost * 0.9;
    this.scene.environmentIntensity = 0.8 * (1 - k) + (0.015 + fl * 0.16) * k;
  }

  // Vị trí nòng/cửa thoát vỏ đạn trong không gian thế giới (dựa vào camera súng, đã đồng bộ với camera chính).
  muzzleWorld(cam, out) {
    const g = this.guns[this.current];
    this.root.updateMatrixWorld(true);
    out.copy(g.userData.muzzle).applyMatrix4(this.root.matrixWorld);
    return out.applyMatrix4(cam.matrixWorld);
  }

  ejectWorld(cam, out) {
    const g = this.guns[this.current];
    out.copy(g.userData.eject).applyMatrix4(this.root.matrixWorld);
    return out.applyMatrix4(cam.matrixWorld);
  }

  resize(aspect) {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  setWeapon(id) {
    if (!this.guns[id]) return;
    this.guns[this.current].visible = false;
    this.current = id;
    this.guns[id].visible = true;
    this.deploy = 1;
    this.flash = 0;
    this.wispT = 0;
    this.slashT = 0;
    this.slashArc.visible = false;
    this.inspectT = 0;
  }

  setReloading(on) {
    this.reloading = on;
    if (on) this.inspectT = 0;
  }

  // strength: 1 = súng trường; shotgun giật mạnh hơn; với dao sẽ kích hoạt chuỗi động tác chém luân phiên trái/phải + vệt sáng.
  kick(strength = 1) {
    this.inspectT = 0;
    if (this.current === 'knife') {
      this.slashT = this.SLASH_DUR;
      this.slashCombo = (this.slashCombo + 1) % 2;
      this.recoil = 0.7;
      return this.slashCombo;
    }
    this.recoil = Math.min(this.recoil * 0.6 + strength, 1.6 * Math.max(1, strength * 0.6));
    this.flash = 0.048;
    this.wispT = 0.34;
    return 0;
  }

  update(dt, speed, grounded) {
    this.t += dt;
    this.recoil *= Math.exp(-14 * dt);
    this.deploy = Math.max(0, this.deploy - dt * 4);
    this.reloadBlend += ((this.reloading ? 1 : 0) - this.reloadBlend) * (1 - Math.exp(-9 * dt));
    if (grounded && speed > 0.5) this.bob += dt * speed * 1.7;

    if (this.ads > 0.2 || this.reloading) this.inspectT = 0;
    if (this.inspectT > 0) this.inspectT = Math.max(0, this.inspectT - dt);
    let insp = 0;
    let inspFlip = 0;
    if (this.inspectT > 0) {
      const u = 1 - this.inspectT / this.INSPECT_DUR;
      insp = Math.sin(Math.PI * u);
      inspFlip = Math.sin(Math.PI * Math.max(0, (u - 0.15) / 0.7)) * (u >= 0.15 && u <= 0.85 ? 1 : 0);
    }

    if (this.slashT > 0) this.slashT = Math.max(0, this.slashT - dt);

    const sd = Math.exp(-10 * dt);
    this.swayX *= sd;
    this.swayY *= sd;
    if (grounded && !this.wasGrounded) this.landDip = 1;
    this.wasGrounded = grounded;
    this.landDip *= Math.exp(-9 * dt);

    const move = Math.min(speed / 5, 1);
    const bx = Math.cos(this.bob) * 0.006 * move;
    const by = Math.abs(Math.sin(this.bob)) * 0.01 * move;
    const airLift = grounded ? 0 : 0.012;

    // Nhắm (chuột phải): súng dịch vào giữa màn hình, thước ngắm trùng tâm; giảm rung lắc khi nhắm
    const a = this.ads;
    const keep = 1 - a * 0.75;
    const fit = visuals.weaponFit(this.current);
    const adsY = fit && fit.adsY !== undefined ? fit.adsY : ADS_Y[this.current] === undefined ? -0.1 : ADS_Y[this.current];
    const isKnife = this.current === 'knife';

    // Hoạt ảnh chém dao đa pha: thu dao lấy đà -> vung chém chéo rộng màn hình -> thu hồi mượt
    let kPosX = 0;
    let kPosY = 0;
    let kPosZ = 0;
    let kRotX = 0;
    let kRotY = 0;
    let kRotZ = 0;

    if (isKnife && this.slashT > 0) {
      const p = 1 - this.slashT / this.SLASH_DUR;
      const forehand = this.slashCombo === 0;
      const dirSign = forehand ? 1 : -1;
      const wind = smooth01(0.0, 0.17, p) * (1 - smooth01(0.17, 0.28, p));
      const sweep = smooth01(0.15, 0.48, p);
      const recover = smooth01(0.5, 1.0, p);
      const strikeBell = Math.sin(Math.PI * clamp01((p - 0.14) / 0.38));
      const arcSweep = sweep * (1 - recover);

      // Di chuyển dao theo cung chém chéo rõ nét từ phải-trên xuống trái-dưới (hoặc ngược lại)
      kPosX = dirSign * (0.075 * wind - 0.34 * arcSweep) + (forehand ? 0 : -0.11 * (1 - recover));
      kPosY = 0.055 * wind + 0.03 * strikeBell - 0.095 * arcSweep;
      kPosZ = 0.045 * wind - 0.16 * strikeBell + 0.02 * recover;

      // Xoay cổ tay & sống dao nằm ngang theo mặt phẳng chém để lưỡi cắt quét ngang
      kRotX = 0.42 * wind - 0.68 * strikeBell - 0.18 * arcSweep;
      kRotY = dirSign * (-0.55 * wind + 1.55 * arcSweep);
      kRotZ = dirSign * (-0.48 * wind + 1.18 * strikeBell) + (forehand ? 0.82 : -0.82) * strikeBell;

      // Hiện & quét dải sáng lưỡi liềm 3D trong pha vung chém
      const trailWindow = clamp01((p - 0.14) / 0.44);
      if (p >= 0.14 && p <= 0.68) {
        this.slashArc.visible = true;
        this.slashArc.material.uniforms.uProgress.value = Math.min(1.08, trailWindow * 1.15);
        const fade = p < 0.24 ? smooth01(0.14, 0.24, p) : 1 - smooth01(0.42, 0.68, p);
        this.slashArc.material.uniforms.uOpacity.value = fade;
        this.slashArc.rotation.set(0.12, 0.04 * dirSign, forehand ? -0.34 : -2.78);
        this.slashArc.scale.set(1, forehand ? 1 : -1, 1);
      } else {
        this.slashArc.visible = false;
      }
    } else {
      this.slashArc.visible = false;
    }

    const knifeOffX = isKnife ? -0.028 + kPosX : 0;
    const knifeOffY = isKnife ? 0.026 + kPosY : 0;
    const knifeOffZ = isKnife ? 0.042 + kPosZ : 0;
    this.root.position.set(
      (0.17 + knifeOffX + bx * keep - this.swayX * 0.5 * keep - this.reloadBlend * 0.035 - insp * 0.055) * (1 - a),
      (-0.2 + knifeOffY + by * keep - this.reloadBlend * 0.17 - this.deploy * 0.3 + airLift - this.landDip * 0.03 + this.swayY * 0.4 * keep + insp * 0.035) * (1 - a) + adsY * a,
      -0.52 + knifeOffZ + (isKnife ? 0 : this.recoil * 0.07 * (1 - a * 0.4)) + insp * 0.055 * (1 - a)
    );
    this.root.rotation.set(
      (isKnife ? 0.17 + kRotX : this.recoil * 0.1) - this.reloadBlend * 0.55 + this.swayY + insp * 0.24 * (1 - a),
      (isKnife ? 0.24 + kRotY : 0) - this.swayX * 1.5 + insp * 0.82 * (1 - a),
      (isKnife ? -0.16 + kRotZ : 0) + this.reloadBlend * 0.3 + Math.sin(this.t * 1.7) * 0.003 + Math.sin(this.t * 17) * 0.012 * this.reloadBlend - (insp * 0.28 + inspFlip * 0.16) * (1 - a)
    );

    const gun = this.guns[this.current];
    this.flash -= dt;
    const flashOn = this.flash > 0;
    gun.userData.flash.visible = flashOn;
    if (gun.userData.starFlash) gun.userData.starFlash.visible = flashOn;
    if (flashOn) {
      const rot = (this.recoil * 7.3 + this.t * 45) % 6.28;
      gun.userData.flash.material.rotation = rot;
      if (gun.userData.starFlash) {
        gun.userData.starFlash.material.rotation = -rot * 0.85;
        const pulse = 0.85 + Math.sin(this.t * 95) * 0.15;
        gun.userData.starFlash.scale.set(0.36 * pulse, 0.36 * pulse, 1);
      }
    }

    if (this.wispT > 0) this.wispT = Math.max(0, this.wispT - dt);
    const wisp = gun.userData.wisp;
    if (wisp) {
      if (this.wispT > 0 && !isKnife) {
        const u = 1 - this.wispT / 0.34;
        wisp.visible = true;
        wisp.position.set(
          gun.userData.muzzle.x + Math.sin(u * 6) * 0.012,
          gun.userData.muzzle.y + 0.015 + u * 0.08,
          gun.userData.muzzle.z - 0.04
        );
        wisp.scale.setScalar(0.08 + u * 0.16);
        wisp.material.opacity = 0.28 * (1 - u);
        wisp.material.rotation = u * 1.6;
      } else {
        wisp.visible = false;
      }
    }
  }
}

