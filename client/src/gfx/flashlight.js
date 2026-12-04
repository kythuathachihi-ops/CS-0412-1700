// Đèn pin chiến thuật (nút P): đèn chiếu SpotLight sắc nét, đèn tràn mềm, đèn dội tường gần và chùm tia thể tích GLSL.
import * as THREE from 'three';
import { glowSprite } from './textures.js';

const _aimDir = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const _origin = new THREE.Vector3();
const _target = new THREE.Vector3();
const _camQuat = new THREE.Quaternion();
const _beamOffset = new THREE.Vector3(0.15, -0.105, -0.32);

function makeVolumetricBeamMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uCol: { value: new THREE.Color(1.0, 0.94, 0.82) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vUv = uv;
        vN = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vN;
      varying vec3 vV;
      uniform float uTime;
      uniform float uIntensity;
      uniform vec3 uCol;
      void main() {
        // vUv.y = 1 ở gần ống kính đèn, 0 ở đầu xa 9m
        float nearFade = smoothstep(1.0, 0.86, vUv.y);
        float farFade = pow(clamp(vUv.y, 0.0, 1.0), 1.85);
        float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.75);
        float dust = 0.88 + 0.12 * sin(vUv.y * 18.0 - uTime * 2.1 + vUv.x * 12.566);
        float a = nearFade * farFade * edge * dust * uIntensity;
        if (a < 0.002) discard;
        gl_FragColor = vec4(uCol * a, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
}

export class FlashlightSystem {
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera;
    this.on = false;
    this.level = 0; // mức sáng mượt 0..1 khi bật/tắt
    this.time = 0;

    // 1. Luồng chiếu tâm chính: sáng rõ xa ~36m, độ tập trung tốt để soi phòng tối thui
    this.spot = new THREE.SpotLight(0xfff4de, 0, 38, 0.43, 0.56, 1.35);
    this.spot.castShadow = false;
    this.spotTarget = new THREE.Object3D();
    this.spot.target = this.spotTarget;
    this.spot.visible = false;
    scene.add(this.spot, this.spotTarget);

    // 2. Luồng tràn rộng: tạo quầng sáng ngoại vi tự nhiên quanh điểm rọi chính
    this.spill = new THREE.SpotLight(0xffe6bd, 0, 20, 0.78, 0.92, 1.55);
    this.spill.castShadow = false;
    this.spill.target = this.spotTarget;
    this.spill.visible = false;
    scene.add(this.spill);

    // 3. Ánh dội tường/sàn ở cự ly gần khi rọi trong phòng tối
    this.bounce = new THREE.PointLight(0xfff0d6, 0, 7.5, 1.8);
    this.bounce.castShadow = false;
    this.bounce.visible = false;
    scene.add(this.bounce);

    // 4. Chùm tia bụi thể tích mờ trước ống kính (tăng mạnh khi ở phòng tối)
    const beamLen = 9.0;
    const beamGeo = new THREE.CylinderGeometry(0.055, 2.1, beamLen, 22, 1, true);
    beamGeo.translate(0, -beamLen * 0.5, 0);
    beamGeo.rotateX(Math.PI * 0.5); // hướng -Z về phía trước camera
    this.beamMat = makeVolumetricBeamMaterial();
    this.beam = new THREE.Mesh(beamGeo, this.beamMat);
    this.beam.frustumCulled = false;
    this.beam.renderOrder = 6;
    this.beam.visible = false;
    scene.add(this.beam);
  }

  setOn(on) {
    const next = !!on;
    if (next === this.on) return this.on;
    this.on = next;
    return this.on;
  }

  toggle() {
    return this.setOn(!this.on);
  }

  update(dt, darkFactor = 0, nearWallDist = 8) {
    this.time += dt;
    const target = this.on ? 1 : 0;
    const rate = this.on ? 28 : 20;
    this.level += (target - this.level) * Math.min(1, dt * rate);
    if (Math.abs(target - this.level) < 0.004) this.level = target;

    const active = this.level > 0.005;
    this.spot.visible = active;
    this.spill.visible = active;
    this.bounce.visible = active;
    this.beam.visible = active;
    if (!active) {
      this.spot.intensity = 0;
      this.spill.intensity = 0;
      this.bounce.intensity = 0;
      return;
    }

    const cam = this.camera;
    _camQuat.copy(cam.quaternion);
    _aimDir.set(0, 0, -1).applyQuaternion(_camQuat).normalize();
    _right.set(1, 0, 0).applyQuaternion(_camQuat).normalize();
    _up.set(0, 1, 0).applyQuaternion(_camQuat).normalize();

    // Đặt nguồn đèn lệch nhẹ về phải-dưới mắt (như đèn gắn trên súng/vai)
    _origin.copy(cam.position)
      .addScaledVector(_right, 0.14)
      .addScaledVector(_up, -0.09)
      .addScaledVector(_aimDir, 0.16);
    _target.copy(cam.position).addScaledVector(_aimDir, 18);

    this.spot.position.copy(_origin);
    this.spill.position.copy(_origin);
    this.spotTarget.position.copy(_target);
    this.spotTarget.updateMatrixWorld();

    // Khi ở phòng tối thui: tăng cường độ tương phản và độ dài chùm sáng rõ rệt
    const darkBoost = 1 + darkFactor * 0.85;
    this.spot.intensity = 78 * this.level * darkBoost;
    this.spill.intensity = 22 * this.level * darkBoost;

    // Đèn dội ở vị trí trước mặt (gần tường hơn khi rọi sát tường)
    const bounceDist = Math.max(0.65, Math.min(3.8, nearWallDist * 0.82));
    this.bounce.position.copy(cam.position).addScaledVector(_aimDir, bounceDist);
    const closeFactor = nearWallDist < 5 ? (1 - nearWallDist / 5) * 0.9 + 0.35 : 0.35;
    this.bounce.intensity = (3.2 + darkFactor * 4.5) * closeFactor * this.level;

    // Chùm tia thể tích bám theo hướng camera
    this.beam.position.copy(cam.position).add(_aimDir.clone().multiplyScalar(0)); // reset tránh sai lệch
    this.beam.position.copy(_beamOffset).applyQuaternion(_camQuat).add(cam.position);
    this.beam.quaternion.copy(_camQuat);
    this.beamMat.uniforms.uTime.value = this.time;
    this.beamMat.uniforms.uIntensity.value = this.level * (0.022 + darkFactor * 0.068);
  }

  dispose() {
    this.scene.remove(this.spot, this.spotTarget, this.spill, this.bounce, this.beam);
    this.beam.geometry.dispose();
    this.beamMat.dispose();
  }
}

// Đèn pin gắn trên nhân vật người chơi khác (góc nhìn thứ 3: thấu kính phát sáng + chùm tia nhẹ, không tốn shadow light).
let _remoteBeamGeo = null;
let _remoteGlowTex = null;

export function attachRemoteFlashlight(group) {
  if (!_remoteBeamGeo) {
    _remoteBeamGeo = new THREE.CylinderGeometry(0.035, 1.05, 5.2, 14, 1, true);
    _remoteBeamGeo.translate(0, -2.6, 0);
    _remoteBeamGeo.rotateX(Math.PI * 0.5);
  }
  if (!_remoteGlowTex) _remoteGlowTex = glowSprite(64);
  const mat = makeVolumetricBeamMaterial();
  mat.uniforms.uIntensity.value = 0.048;
  const beam = new THREE.Mesh(_remoteBeamGeo, mat);
  beam.position.set(0.22, 1.32, -0.34);
  beam.renderOrder = 6;
  beam.visible = false;

  const lensMat = new THREE.SpriteMaterial({
    map: _remoteGlowTex,
    color: new THREE.Color(2.0, 1.85, 1.45),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const lens = new THREE.Sprite(lensMat);
  lens.scale.set(0.32, 0.32, 1);
  lens.position.set(0.22, 1.32, -0.36);
  lens.visible = false;

  group.add(beam, lens);
  return {
    beam,
    lens,
    mat,
    lensMat,
    set(on, pitch = 0, time = 0) {
      const vis = !!on;
      beam.visible = vis;
      lens.visible = vis;
      if (!vis) return;
      beam.rotation.x = pitch;
      mat.uniforms.uTime.value = time;
    },
    dispose() {
      group.remove(beam, lens);
      mat.dispose();
      lensMat.dispose();
    },
  };
}
