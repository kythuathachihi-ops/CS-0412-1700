// Sân khấu 3D cho Menu chính & kho trang bị: hiển thị nhân vật + súng đang chọn trên bục chiến thuật, xoay bằng chuột.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Character } from '../gfx/characters.js';
import { getTeamSkin } from '../gfx/skinStore.js';
import { buildGun } from '../gfx/guns.js';
import { WEAPONS } from '../weapons/weapons.js';

function detectSoftwareGl() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function makeContactShadowTex() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 6, 64, 64, 62);
  grd.addColorStop(0, 'rgba(0,0,0,0.68)');
  grd.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class MenuShowcase {
  constructor(mount) {
    this.mount = mount;
    this.active = false;
    this.disposed = false;
    this.isSoftwareGl = detectSoftwareGl();
    this.state = { team: 'B', weapon: 'rifle', variant: 0, finish: 'default', skinRev: 0 };
    this.yaw = 0.42;
    this.targetYaw = 0.42;
    this.parallaxX = 0;
    this.parallaxY = 0;
    this.targetPX = 0;
    this.targetPY = 0;
    this.dragging = false;
    this.lastX = 0;
    this.rafId = 0;
    this.timerId = 0;
    this.lastTick = performance.now();
    this.character = null;
    this.customGunMesh = null;

    try {
      this._init();
    } catch (e) {
      console.warn('[MenuShowcase] Khởi tạo WebGL menu thất bại:', e);
      this.renderer = null;
    }
  }

  _init() {
    const r = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
      stencil: false,
    });
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.1;
    r.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    r.shadowMap.enabled = !this.isSoftwareGl;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.domElement.style.width = '100%';
    r.domElement.style.height = '100%';
    r.domElement.style.display = 'block';
    this.mount.appendChild(r.domElement);
    this.renderer = r;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b1017);
    this.scene.fog = new THREE.FogExp2(0x0b1017, 0.065);

    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 40);
    this.camera.position.set(0.35, 1.38, 3.35);
    this.camera.lookAt(0, 0.98, 0);

    try {
      const pmrem = new THREE.PMREMGenerator(r);
      this.envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      this.scene.environment = this.envTex;
      this.scene.environmentIntensity = 0.78;
      pmrem.dispose();
    } catch { /* fallback lighting still active */ }

    // 3-point tactical studio lighting
    this.hemi = new THREE.HemisphereLight(0x88a8cc, 0x1a1e24, 0.85);
    this.scene.add(this.hemi);

    this.keyLight = new THREE.DirectionalLight(0xffe9ce, 2.25);
    this.keyLight.position.set(2.4, 3.8, 2.6);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.left = -2.2;
    this.keyLight.shadow.camera.right = 2.2;
    this.keyLight.shadow.camera.top = 2.6;
    this.keyLight.shadow.camera.bottom = -1.2;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0xdbe7f5, 1.15);
    this.rimLight.position.set(-2.5, 2.2, -2.6);
    this.scene.add(this.rimLight);

    // Podium & contact shadow
    this.stage = new THREE.Group();
    this.scene.add(this.stage);

    const baseGeo = new THREE.CylinderGeometry(0.95, 1.08, 0.14, 36);
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x161c25, roughness: 0.58, metalness: 0.42 });
    const base = new THREE.Mesh(baseGeo, baseMat);
    base.position.y = -0.07;
    base.receiveShadow = true;
    this.stage.add(base);

    const ringGeo = new THREE.RingGeometry(0.91, 0.945, 48);
    this.ringMat = new THREE.MeshBasicMaterial({ color: 0x2589ff, transparent: true, opacity: 0.72, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(ringGeo, this.ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.003;
    this.stage.add(ring);

    const plateGeo = new THREE.CylinderGeometry(0.89, 0.89, 0.012, 36);
    const plateMat = new THREE.MeshStandardMaterial({ color: 0x1f2732, roughness: 0.78, metalness: 0.25 });
    const plate = new THREE.Mesh(plateGeo, plateMat);
    plate.position.y = -0.004;
    plate.receiveShadow = true;
    this.stage.add(plate);

    const shadowTex = makeContactShadowTex();
    const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.65 });
    const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), shadowMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.004;
    this.stage.add(shadowPlane);

    this.actorRoot = new THREE.Group();
    this.stage.add(this.actorRoot);

    this._onDown = (e) => {
      if (e.button !== 0) return;
      this.dragging = true;
      this.lastX = e.clientX;
    };
    this._onMove = (e) => {
      const rect = this.mount.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        this.targetPX = ((e.clientX - rect.left) / rect.width - 0.5) * 0.18;
        this.targetPY = ((e.clientY - rect.top) / rect.height - 0.5) * 0.09;
      }
      if (!this.dragging) return;
      const dx = e.clientX - this.lastX;
      this.lastX = e.clientX;
      this.targetYaw += dx * 0.01;
    };
    this._onUp = () => { this.dragging = false; };
    this._onResize = () => this.resize();
    this._onContextLost = (e) => { e.preventDefault(); this._stopLoop(); };
    this._onContextRestored = () => { if (this.active) this._startLoop(); };

    this.mount.addEventListener('pointerdown', this._onDown);
    window.addEventListener('pointermove', this._onMove);
    window.addEventListener('pointerup', this._onUp);
    window.addEventListener('resize', this._onResize);
    r.domElement.addEventListener('webglcontextlost', this._onContextLost);
    r.domElement.addEventListener('webglcontextrestored', this._onContextRestored);

    this._rebuildActor();
    this.resize();
  }

  _clearActor() {
    if (this.character) {
      this.actorRoot.remove(this.character.group);
      this.character.dispose();
      this.character = null;
    }
    this.customGunMesh = null;
  }

  _rebuildActor() {
    if (!this.renderer || this.disposed) return;
    this._clearActor();
    const { team, weapon, variant, finish } = this.state;
    const ch = new Character('', team === 'A' ? 'A' : 'B', false, variant);
    ch.group.visible = true;
    const slot = (WEAPONS[weapon] && WEAPONS[weapon].slot) || 1;
    ch.ensureSlot(slot);
    ch._showSlot(slot);

    // Áp dụng lớp sơn/finish vũ khí nếu khác mặc định
    if (finish && finish !== 'default' && ch.gunHolder) {
      for (const child of [...ch.gunHolder.children]) ch.gunHolder.remove(child);
      const custom = buildGun(weapon || 'rifle', finish).group;
      custom.traverse((o) => { if (o.isMesh) o.castShadow = false; });
      ch.gunHolder.add(custom);
      this.customGunMesh = custom;
    }

    this.actorRoot.add(ch.group);
    this.character = ch;
    const skinCfg = getTeamSkin(team === 'A' ? 'A' : 'B');
    const accent = skinCfg.accent || (team === 'A' ? '#ff5a36' : '#2589ff');
    if (this.ringMat) this.ringMat.color.set(accent);
    if (this.rimLight) this.rimLight.color.setHex(0xdbe7f5);
  }

  setState(next = {}) {
    const merged = { ...this.state, ...next };
    const changed =
      merged.team !== this.state.team ||
      merged.weapon !== this.state.weapon ||
      merged.variant !== this.state.variant ||
      merged.finish !== this.state.finish ||
      merged.skinRev !== this.state.skinRev;
    this.state = merged;
    if (changed) this._rebuildActor();
  }

  setActive(on) {
    const next = !!on && !this.disposed;
    if (next === this.active) return;
    this.active = next;
    if (this.active) {
      this.resize();
      this.lastTick = performance.now();
      this._startLoop();
    } else {
      this._stopLoop();
    }
  }

  resize() {
    if (!this.renderer || !this.mount) return;
    const w = Math.max(240, this.mount.clientWidth || window.innerWidth);
    const h = Math.max(240, this.mount.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  _stopLoop() {
    if (this.rafId) { cancelAnimationFrame(this.rafId); this.rafId = 0; }
    if (this.timerId) { clearTimeout(this.timerId); this.timerId = 0; }
  }

  _startLoop() {
    if (!this.renderer || !this.active || this.disposed) return;
    this._stopLoop();
    const tick = (now = performance.now()) => {
      if (!this.active || this.disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTick) / 1000));
      this.lastTick = now;

      if (!this.dragging) this.targetYaw += dt * 0.14;
      this.yaw = THREE.MathUtils.damp(this.yaw, this.targetYaw, 8, dt);
      this.parallaxX = THREE.MathUtils.damp(this.parallaxX, this.targetPX, 6, dt);
      this.parallaxY = THREE.MathUtils.damp(this.parallaxY, this.targetPY, 6, dt);

      this.stage.rotation.y = this.yaw;
      this.camera.position.set(0.32 + this.parallaxX, 1.38 - this.parallaxY, 3.35);
      this.camera.lookAt(0, 0.98, 0);

      if (this.character) this.character.animate(dt, 0, -0.05, false, { crouch: 0 });
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.timerId = window.setTimeout(() => { this.rafId = requestAnimationFrame(tick); }, 80);
      } else {
        this.rafId = requestAnimationFrame(tick);
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  dispose() {
    this.disposed = true;
    this.active = false;
    this._stopLoop();
    this._clearActor();
    this.mount?.removeEventListener('pointerdown', this._onDown);
    window.removeEventListener('pointermove', this._onMove);
    window.removeEventListener('pointerup', this._onUp);
    window.removeEventListener('resize', this._onResize);
    if (this.envTex) this.envTex.dispose();
    if (this.renderer) {
      this.renderer.domElement.removeEventListener('webglcontextlost', this._onContextLost);
      this.renderer.domElement.removeEventListener('webglcontextrestored', this._onContextRestored);
      this.renderer.dispose();
      this.renderer.domElement.remove();
      this.renderer = null;
    }
  }
}
