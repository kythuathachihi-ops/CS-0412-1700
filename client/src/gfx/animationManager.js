// Điều khiển hoạt cảnh nhân vật GLB: chọn clip theo trạng thái (đứng/đi/chạy/nhảy/ngồi/chết), chuyển mượt, clip một lần (thay đạn, chết).
import * as THREE from 'three';
import { STATES, findClipName, pickLocomotion, locomotionTimeScale } from './animLogic.js';

export class AnimationController {
  constructor(root, clips) {
    this.root = root;
    this.mixer = new THREE.AnimationMixer(root);
    this.actions = {};
    const names = clips.map((c) => c.name);
    for (const st of STATES) {
      const n = findClipName(names, st);
      if (n) this.actions[st] = this.mixer.clipAction(clips.find((c) => c.name === n));
    }
    this.current = null;
    this.oneShot = null;
    this.wasAirborne = false;
    this.mixer.addEventListener('finished', (e) => {
      if (this.oneShot && this.actions[this.oneShot] === e.action && this.oneShot !== 'death') this.oneShot = null;
    });
  }

  has(state) { return !!this.actions[state]; }

  play(state, { fade = 0.15 } = {}) {
    const next = this.actions[state];
    if (!next || next === this.current) return;
    if (this.current) {
      next.reset().setEffectiveWeight(1).fadeIn(fade).play();
      this.current.fadeOut(fade);
    } else {
      next.reset().setEffectiveWeight(1).play();
    }
    this.current = next;
  }

  // Clip phát một lần (reload, fire, land, death). Chết giữ nguyên tư thế cuối và không thể bị ghi đè.
  playOnce(state, { timeScale = 1, fade = 0.08 } = {}) {
    if (this.oneShot === 'death' && state !== 'death') return false;
    const a = this.actions[state];
    if (!a) return false;
    a.reset().setLoop(THREE.LoopOnce, 1);
    a.timeScale = timeScale;
    a.clampWhenFinished = true;
    this.oneShot = state;
    this.play(state, { fade });
    return true;
  }

  // Các phản ứng ngắn dùng chung controller, không thay đổi dữ liệu mạng.
  playHit(head = false) { return this.playOnce(head ? 'hit_head' : 'hit_chest'); }
  playFire() { return this.playOnce('fire'); }
  playReload() { return this.playOnce('reload'); }
  playLand() { return this.playOnce('land', { timeScale: 1.35, fade: 0.06 }); }
  playDeath() { return this.playOnce('death'); }

  // Hồi sinh: bỏ clip chết (giữ tư thế cuối) để nhân vật đứng dậy và chạy lại hoạt cảnh đi/chạy.
  revive() {
    const d = this.actions.death;
    this.oneShot = null;
    this.wasAirborne = false;
    if (d) { d.stop(); d.reset(); d.setEffectiveWeight(0); }
    this.current = null;
    for (const a of Object.values(this.actions)) if (a !== d) { a.stop(); a.reset(); }
    this.mixer.update(0);
  }

  // info: { speed, airborne, crouch, dead } — gọi mỗi khung hình.
  setLocomotion(info) {
    if (this.oneShot === 'death') return;
    if (info.dead) {
      if (!this.playOnce('death')) this.play('idle');
      return;
    }
    const airNow = !!info.airborne;
    const landed = this.wasAirborne && !airNow && !info.crouch;
    this.wasAirborne = airNow;
    if (landed && !this.oneShot && this.actions.land) {
      this.playLand();
      return;
    }
    if (this.oneShot) return;
    const st = pickLocomotion(info);
    const use = this.actions[st] ? st : (st === 'crouch_walk' ? 'crouch' : st === 'crouch' ? 'idle' : st === 'run' ? 'walk' : 'idle');
    this.play(use);
    const a = this.actions[use];
    if (a) a.timeScale = locomotionTimeScale(use, info.speed);
  }

  update(dt) { this.mixer.update(dt); }

  dispose() {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.root);
  }
}
