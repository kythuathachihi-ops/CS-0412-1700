// Hệ thống AI tương tác cho 4 nữ nhân viên HCH trong map Phố công nghệ HCH:
// - Bình thường đi dạo tự nhiên như người thật (đánh hông, co gối gót giày, đánh tay, quay đầu nhìn người chơi)
// - Hiện bong bóng chữ trên đầu ("Ahihi xin chào! ✨", ...) khi người chơi đến gần trước khi nổ súng
// - Nghe tiếng súng / nổ: hoảng sợ kêu la, chạy hốt hoảng tới bàn gần nhất và cúi thấp người trốn gầm bàn (cao ~0.67m < 0.72m)
import * as THREE from 'three';
import { buildArticulatedHchStaff } from './staffModels.js';

export const HCH_STAFF_PROFILES = [
  {
    id: 'be_linh',
    name: 'Bé Linh',
    floorId: 'G',
    baseY: 0.018,
    appearance: { hairStyle: 'long', hair: '#171215', polo: '#1467df', skirt: '#172338', lip: '#df6b77' },
    waypoints: [
      { x: -3.6, z: 6.4, wait: 2.2 },
      { x: -1.1, z: 5.9, wait: 1.6 },
      { x: 2.2, z: 5.6, wait: 2.0 },
      { x: -0.2, z: 6.2, wait: 1.4 },
    ],
    approachPos: { x: 1.2, z: 4.55 },
    hidePos: { x: 1.2, z: 3.60, yaw: 0.15 },
    greetLines: ['Ahihi xin chào! ✨', 'Chào mừng đến HCH ạ!', 'Anh xem laptop nào ạ?'],
    fleeLines: ['Á!! Có súng kìa!! 😱', 'Chạy nhanh trốn thôi!!'],
    hideLines: ['Trốn dưới gầm bàn...', 'Huhu sợ quá đừng bắn!! 😭'],
  },
  {
    id: 'thao_vy',
    name: 'Thảo Vy',
    floorId: 'G',
    baseY: 0.018,
    appearance: { hairStyle: 'bob', hair: '#2a1a15', polo: '#1670eb', skirt: '#1b263b', lip: '#d65d6a' },
    waypoints: [
      { x: -3.2, z: 1.1, wait: 2.0 },
      { x: 0.8, z: 0.6, wait: 1.8 },
      { x: 0.2, z: 1.6, wait: 2.2 },
      { x: -4.4, z: 0.7, wait: 1.5 },
    ],
    approachPos: { x: -2.8, z: -0.15 },
    hidePos: { x: -2.8, z: -1.20, yaw: -0.2 },
    greetLines: ['Ahihi xin chào quý khách!', 'Laptop mới về nhiều lắm ạ!', 'HCH bảo hành siêu nhanh~'],
    fleeLines: ['Trời ơi có bắn nhau!!', 'Chạy đi trốn lẹ!! 😱'],
    hideLines: ['Nấp dưới gầm bàn cho an toàn...', 'Xin đừng bắn em!!'],
  },
  {
    id: 'ngoc_han',
    name: 'Ngọc Hân',
    floorId: 'L1',
    baseY: 3.60,
    appearance: { hairStyle: 'ponytail', hair: '#151216', polo: '#1467df', skirt: '#162236', lip: '#e0727e' },
    waypoints: [
      { x: -7.4, z: -2.2, wait: 2.1 },
      { x: -7.4, z: 2.2, wait: 1.8 },
      { x: -2.4, z: 2.6, wait: 2.2 },
      { x: -1.6, z: -3.1, wait: 1.6 },
    ],
    approachPos: { x: -3.1, z: 1.55 },
    hidePos: { x: -3.1, z: -0.40, yaw: Math.PI * 0.5 },
    greetLines: ['Ahihi xin chào! ✨', 'Phòng họp lầu 1 bên này ạ!', 'Mời anh tham quan nhé!'],
    fleeLines: ['Á!! Súng nổ kìa!! 😱', 'Mau chui gầm bàn thôi!!'],
    hideLines: ['Chui gầm bàn họp trốn...', 'Đừng qua đây huhu!!'],
  },
  {
    id: 'minh_anh',
    name: 'Minh Anh',
    floorId: 'L3',
    baseY: 10.80,
    appearance: { hairStyle: 'long', hair: '#301d16', polo: '#156ee6', skirt: '#182438', lip: '#d96975' },
    waypoints: [
      { x: -5.2, z: 6.4, wait: 2.0 },
      { x: 2.2, z: 6.4, wait: 2.0 },
      { x: 3.2, z: 2.2, wait: 1.8 },
      { x: -5.2, z: 2.2, wait: 1.6 },
    ],
    approachPos: { x: 0.0, z: 5.55 },
    hidePos: { x: 0.0, z: 4.52, yaw: Math.PI },
    greetLines: ['Ahihi xin chào! ✨', 'Văn phòng kính HCH đây ạ!', 'Hôm nay view đẹp ghê~'],
    fleeLines: ['Ối trời ơi có súng!! 😱', 'Trốn gầm bàn lẹ lên!!'],
    hideLines: ['Núp gầm bàn làm việc...', 'Huhu bao giờ mới hết bắn!!'],
  },
];

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function lerpAngle(a, b, t) {
  return a + wrapAngle(b - a) * Math.min(1, t);
}

export function createHchStaffState(profile, index = 0) {
  const start = profile.waypoints[0];
  const next = profile.waypoints[1 % profile.waypoints.length];
  return {
    profile,
    index,
    x: start.x,
    y: profile.baseY,
    z: start.z,
    yaw: Math.atan2(next.x - start.x, next.z - start.z),
    wpIdx: 1 % profile.waypoints.length,
    pauseT: 0.8 + index * 0.4,
    state: 'patrol', // 'patrol' | 'greet' | 'flee' | 'hide' | 'emerge'
    fleeStage: 'approach', // 'approach' -> 'under'
    panicT: 0,
    crouchAmt: 0,
    gaitPhase: index * 1.7,
    idlePhase: index * 1.1,
    moveSpeed: 0,
    bubbleText: '',
    bubbleTimer: 0,
    greetCooldown: 0,
    lineIdx: index % profile.greetLines.length,
    hasShownInitialGreet: false,
  };
}

export function resetHchStaffState(st) {
  const fresh = createHchStaffState(st.profile, st.index);
  Object.assign(st, fresh);
  return st;
}

export function triggerHchStaffPanic(st, duration = 12.0) {
  const wasCalm = st.state === 'patrol' || st.state === 'greet' || st.state === 'emerge';
  st.panicT = Math.max(st.panicT, duration);
  if (st.state === 'hide') {
    st.bubbleText = st.profile.hideLines[(st.lineIdx++) % st.profile.hideLines.length];
    st.bubbleTimer = 3.2;
    return false;
  }
  st.state = 'flee';
  const distToHide = Math.hypot(st.profile.hidePos.x - st.x, st.profile.hidePos.z - st.z);
  const distToApproach = Math.hypot(st.profile.approachPos.x - st.x, st.profile.approachPos.z - st.z);
  st.fleeStage = distToHide < distToApproach && distToHide < 1.35 ? 'under' : 'approach';
  st.pauseT = 0;
  if (wasCalm) {
    st.bubbleText = st.profile.fleeLines[(st.lineIdx++) % st.profile.fleeLines.length];
    st.bubbleTimer = 3.2;
  }
  return wasCalm;
}

export function stepHchStaffAgent(st, dt, camPos = null, combatActive = false) {
  const step = Math.min(dt, 0.05);
  st.idlePhase += step * 2.2;
  if (st.bubbleTimer > 0) {
    st.bubbleTimer = Math.max(0, st.bubbleTimer - step);
    if (st.bubbleTimer === 0) st.bubbleText = '';
  }
  if (st.greetCooldown > 0) st.greetCooldown = Math.max(0, st.greetCooldown - step);

  if (st.panicT > 0) {
    st.panicT = Math.max(0, st.panicT - step);
  }

  let dxCam = 0;
  let dyCam = 99;
  let dzCam = 0;
  let camDist = 99;
  if (camPos) {
    dxCam = camPos.x - st.x;
    dyCam = Math.abs((camPos.y - 1.5) - st.y);
    dzCam = camPos.z - st.z;
    camDist = Math.hypot(dxCam, dzCam);
  }
  const sameFloorNearby = camPos && dyCam < 2.2 && camDist < 8.5;

  if (st.state === 'flee') {
    st.crouchAmt = Math.max(0, st.crouchAmt - step * 6.0);
    const tgt = st.fleeStage === 'approach' ? st.profile.approachPos : st.profile.hidePos;
    const dx = tgt.x - st.x;
    const dz = tgt.z - st.z;
    const dist = Math.hypot(dx, dz);
    const spd = st.fleeStage === 'approach' ? 3.85 : 2.85;
    if (dist <= 0.14) {
      if (st.fleeStage === 'approach') {
        st.fleeStage = 'under';
      } else {
        st.x = st.profile.hidePos.x;
        st.z = st.profile.hidePos.z;
        st.state = 'hide';
        st.moveSpeed = 0;
        st.bubbleText = st.profile.hideLines[(st.lineIdx++) % st.profile.hideLines.length];
        st.bubbleTimer = 3.8;
      }
    } else {
      const move = Math.min(dist, spd * step);
      st.x += (dx / dist) * move;
      st.z += (dz / dist) * move;
      st.yaw = lerpAngle(st.yaw, Math.atan2(dx, dz), step * 12);
      st.moveSpeed = spd;
      st.gaitPhase += step * 13.5;
    }
    return st;
  }

  if (st.state === 'hide') {
    st.moveSpeed = 0;
    st.crouchAmt = Math.min(1, st.crouchAmt + step * 7.2);
    st.yaw = lerpAngle(st.yaw, st.profile.hidePos.yaw, step * 7);
    if (st.bubbleTimer <= 0 && (st.panicT > 2 || combatActive)) {
      if (Math.sin(st.idlePhase * 0.7) > 0.92) {
        st.bubbleText = st.profile.hideLines[(st.lineIdx++) % st.profile.hideLines.length];
        st.bubbleTimer = 2.6;
      }
    }
    if (st.panicT <= 0 && !combatActive) {
      st.state = 'emerge';
      st.bubbleText = 'Chắc an toàn rồi...';
      st.bubbleTimer = 2.2;
    }
    return st;
  }

  if (st.state === 'emerge') {
    st.crouchAmt = Math.max(0, st.crouchAmt - step * 3.5);
    if (st.crouchAmt > 0.25) {
      st.moveSpeed = 0;
      return st;
    }
    const tgt = st.profile.approachPos;
    const dx = tgt.x - st.x;
    const dz = tgt.z - st.z;
    const dist = Math.hypot(dx, dz);
    if (dist <= 0.16) {
      st.state = 'patrol';
      st.pauseT = 0.6;
      st.moveSpeed = 0;
    } else {
      const spd = 1.45;
      const move = Math.min(dist, spd * step);
      st.x += (dx / dist) * move;
      st.z += (dz / dist) * move;
      st.yaw = lerpAngle(st.yaw, Math.atan2(dx, dz), step * 7);
      st.moveSpeed = spd;
      st.gaitPhase += step * 6.5;
    }
    return st;
  }

  // Trạng thái bình tĩnh ('patrol' hoặc 'greet'): thấy người chơi lại gần khi chưa bắn nhau -> đứng chào & hiện chữ "Ahihi xin chào!"
  st.crouchAmt = Math.max(0, st.crouchAmt - step * 5.0);
  if (!combatActive && sameFloorNearby && (st.state === 'greet' || st.greetCooldown <= 0)) {
    if (st.state !== 'greet') {
      st.state = 'greet';
      st.pauseT = st.profile.floorId === 'G' ? 1.1 : 3.2;
      st.greetCooldown = 9.0;
      st.bubbleText = !st.hasShownInitialGreet
        ? st.profile.greetLines[0]
        : st.profile.greetLines[(st.lineIdx++) % st.profile.greetLines.length];
      st.hasShownInitialGreet = true;
      st.bubbleTimer = 3.4;
    }
  }

  if (st.state === 'greet') {
    st.moveSpeed = 0;
    if (camPos) {
      const targetYaw = Math.atan2(dxCam, dzCam);
      st.yaw = lerpAngle(st.yaw, targetYaw, step * 5.5);
    }
    st.pauseT -= step;
    if (st.pauseT <= 0 || !sameFloorNearby) {
      st.state = 'patrol';
      st.pauseT = 0.5;
    }
    return st;
  }

  // Đi dạo tự nhiên giữa các điểm dừng trong showroom / văn phòng
  if (st.pauseT > 0) {
    st.pauseT -= step;
    st.moveSpeed = 0;
    if (!combatActive && st.bubbleTimer <= 0 && st.index === 0 && !st.hasShownInitialGreet) {
      // Cho Bé Linh ngay gần cửa chính luôn chào nhẹ khi mới vào map
      st.bubbleText = 'Ahihi xin chào! ✨';
      st.bubbleTimer = 4.0;
      st.hasShownInitialGreet = true;
    }
    return st;
  }

  const wps = st.profile.waypoints;
  const wp = wps[st.wpIdx % wps.length];
  const dx = wp.x - st.x;
  const dz = wp.z - st.z;
  const dist = Math.hypot(dx, dz);
  if (dist <= 0.16) {
    const showroom = st.profile.floorId === 'G';
    const direction = showroom && Math.random() < 0.35 ? -1 : 1;
    st.wpIdx = (st.wpIdx + direction + wps.length) % wps.length;
    st.pauseT = showroom ? 0.25 + Math.random() * 0.8 : (wp.wait || 1.8);
    st.moveSpeed = 0;
    return st;
  }
  const walkSpd = 1.28;
  const move = Math.min(dist, walkSpd * step);
  st.x += (dx / dist) * move;
  st.z += (dz / dist) * move;
  st.yaw = lerpAngle(st.yaw, Math.atan2(dx, dz), step * 6.0);
  st.moveSpeed = walkSpd;
  st.gaitPhase += step * 5.6;
  return st;
}

// Chiều cao ước lượng của nhân viên theo mức độ cúi (dùng kiểm tra chui gọn gầm bàn < 0.72m).
export function computeStaffEffectiveHeight(crouchAmt) {
  return 1.67 * (1 - crouchAmt) + 0.67 * crouchAmt;
}

function drawSpeechBubble(canvas, text, tone = 'calm') {
  const w = canvas.width;
  const h = canvas.height;
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, w, h);
  if (!text) return;

  const isPanic = tone === 'flee' || tone === 'hide';
  g.font = 'bold 28px Arial, sans-serif';
  const metrics = g.measureText(text);
  const padX = 30;
  const boxW = Math.min(w - 24, Math.max(210, Math.ceil(metrics.width + padX * 2)));
  const boxH = 74;
  const bx = (w - boxW) * 0.5;
  const by = 18;
  const r = 22;

  g.save();
  g.shadowColor = 'rgba(0,0,0,0.30)';
  g.shadowBlur = 10;
  g.shadowOffsetY = 4;

  g.beginPath();
  g.moveTo(bx + r, by);
  g.lineTo(bx + boxW - r, by);
  g.quadraticCurveTo(bx + boxW, by, bx + boxW, by + r);
  g.lineTo(bx + boxW, by + boxH - r);
  g.quadraticCurveTo(bx + boxW, by + boxH, bx + boxW - r, by + boxH);
  g.lineTo(w * 0.5 + 14, by + boxH);
  g.lineTo(w * 0.5, by + boxH + 18);
  g.lineTo(w * 0.5 - 14, by + boxH);
  g.lineTo(bx + r, by + boxH);
  g.quadraticCurveTo(bx, by + boxH, bx, by + boxH - r);
  g.lineTo(bx, by + r);
  g.quadraticCurveTo(bx, by, bx + r, by);
  g.closePath();

  g.fillStyle = isPanic ? 'rgba(255, 241, 240, 0.96)' : 'rgba(255, 255, 255, 0.96)';
  g.fill();
  g.restore();

  g.lineWidth = 3.5;
  g.strokeStyle = isPanic ? '#d93838' : '#1467df';
  g.stroke();

  g.fillStyle = isPanic ? '#a31717' : '#0f2848';
  g.font = 'bold 27px Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, w * 0.5, by + boxH * 0.5, boxW - 24);
}

function createBubbleSprite() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 136;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.55, 0.41, 1);
  sprite.position.set(0, 1.92, 0);
  sprite.visible = false;
  return { canvas, tex, mat, sprite, lastText: '', lastTone: '' };
}

function applyRigAnimation(rig, st) {
  const c = st.crouchAmt;
  const walkBlend = st.moveSpeed > 0.1 ? Math.min(1, st.moveSpeed / 1.4) * (1 - c) : 0;
  const isFlee = st.state === 'flee';
  const ph = st.gaitPhase;
  const id = st.idlePhase;

  // Hạ trọng tâm mượt mà khi cúi trốn dưới gầm bàn (y chân chạm ~0.04m, đỉnh đầu ~0.67m < 0.72m gầm bàn)
  const walkBob = walkBlend * Math.abs(Math.sin(ph)) * 0.018;
  const pelvisDrop = c * 0.68;
  rig.pelvisGroup.position.y = -pelvisDrop + walkBob;
  rig.skirtPivot.rotation.x = -0.42 * c;

  // Chuyển động 2 chân có gập đầu gối tự nhiên như người thật
  const strideAmp = isFlee ? 0.64 : 0.40;
  const hipStandL = -Math.sin(ph) * strideAmp * walkBlend;
  const hipStandR = Math.sin(ph) * strideAmp * walkBlend;
  // Gối chỉ gập ra sau (+rx), co mạnh ở pha nhấc chân
  const kneeStandL = Math.max(0.03, Math.sin(ph + 0.55) * (isFlee ? 0.92 : 0.54)) * walkBlend;
  const kneeStandR = Math.max(0.03, -Math.sin(ph + 0.55) * (isFlee ? 0.92 : 0.54)) * walkBlend;

  rig.hipL.rotation.set(THREE.MathUtils.lerp(hipStandL, -1.48, c), 0, -0.14 * c);
  rig.hipR.rotation.set(THREE.MathUtils.lerp(hipStandR, -1.48, c), 0, 0.14 * c);
  rig.kneeL.rotation.x = THREE.MathUtils.lerp(kneeStandL, 2.78, c);
  rig.kneeR.rotation.x = THREE.MathUtils.lerp(kneeStandR, 2.78, c);

  // Thân trên: thở nhẹ khi đứng, nghiêng về trước khi chạy, gập sâu khi chui gầm bàn
  const breath = Math.sin(id) * 0.012;
  const runLean = isFlee ? 0.24 : walkBlend * 0.05;
  const hideLean = c * 0.92;
  const tremble = st.state === 'hide' ? Math.sin(id * 9.5) * 0.025 : 0;
  rig.upperPivot.rotation.set(THREE.MathUtils.lerp(runLean, hideLean, c) + breath, 0, Math.sin(ph) * 0.022 * walkBlend + tremble);

  // Hai tay đánh tự nhiên theo bước chân / vẫy chào / giơ tay hoảng hốt / ôm gối dưới gầm bàn
  let shLX = Math.sin(ph) * 0.30 * walkBlend;
  let shRX = -Math.sin(ph) * 0.30 * walkBlend;
  let shLZ = -0.05;
  let shRZ = 0.05;
  let elLX = -0.20 - Math.max(0, -Math.sin(ph)) * 0.16 * walkBlend;
  let elRX = -0.20 - Math.max(0, Math.sin(ph)) * 0.16 * walkBlend;
  let elRZ = 0;

  if (st.state === 'greet') {
    // Vẫy tay phải thân thiện chào khách
    shRX = -0.75;
    shRZ = 0.42;
    elRX = -1.25;
    elRZ = 0.35 + Math.sin(id * 3.1) * 0.22;
  } else if (isFlee) {
    // Hoảng hốt giơ khuỷu tay phòng vệ vừa chạy
    shLX = -0.85 + Math.sin(ph * 1.1) * 0.35;
    shRX = -0.85 - Math.sin(ph * 1.1) * 0.35;
    shLZ = -0.25;
    shRZ = 0.25;
    elLX = -1.35;
    elRX = -1.35;
  }

  rig.shoulderL.rotation.set(THREE.MathUtils.lerp(shLX, -1.05, c), 0, THREE.MathUtils.lerp(shLZ, -0.14, c));
  rig.shoulderR.rotation.set(THREE.MathUtils.lerp(shRX, -1.05, c), 0, THREE.MathUtils.lerp(shRZ, 0.14, c));
  rig.elbowL.rotation.set(THREE.MathUtils.lerp(elLX, -1.65, c), 0, 0);
  rig.elbowR.rotation.set(THREE.MathUtils.lerp(elRX, -1.65, c), 0, THREE.MathUtils.lerp(elRZ, 0, c));

  // Đầu ngó nghiêng quan sát tự nhiên hoặc cúi xuống dưới gầm bàn
  const headYaw = st.state === 'greet' ? Math.sin(id * 0.9) * 0.10 : st.state === 'hide' ? Math.sin(id * 1.6) * 0.18 : Math.sin(id * 0.65) * 0.16;
  const headPitch = st.state === 'greet' ? -0.06 + Math.sin(id * 1.8) * 0.05 : c * 0.36;
  rig.headPivot.rotation.set(headPitch, headYaw, tremble * 0.6);

  rig.root.position.set(st.x, st.y, st.z);
  rig.root.rotation.y = st.yaw;
}

export class HchStaffManager {
  constructor(root, MAP) {
    this.root = root;
    this.MAP = MAP;
    this.enabled = MAP?.id === 'pho_cong_nghe';
    this.agents = [];
    this.combatQuietTimer = 0;

    if (!this.enabled) return;

    const canDraw = typeof document !== 'undefined';
    HCH_STAFF_PROFILES.forEach((profile, i) => {
      const state = createHchStaffState(profile, i);
      let rig = null;
      let bubble = null;
      if (canDraw && root) {
        rig = buildArticulatedHchStaff(root, {
          p: [state.x, state.y, state.z],
          ry: state.yaw,
          ...profile.appearance,
        });
        bubble = createBubbleSprite();
        rig.root.add(bubble.sprite);
      }
      this.agents.push({ state, rig, bubble });
    });
  }

  reset() {
    this.combatQuietTimer = 0;
    for (const a of this.agents) {
      resetHchStaffState(a.state);
      if (a.rig) applyRigAnimation(a.rig, a.state);
      if (a.bubble) a.bubble.sprite.visible = false;
    }
  }

  handleShot(from, to, cam, audio) {
    if (!this.enabled || !from || !to) return;
    const [ax, ay, az] = from;
    const [bx, by, bz] = to;
    this.combatQuietTimer = 11.5;

    let playedGasp = false;
    for (const a of this.agents) {
      const st = a.state;
      // Nổ súng trong hoặc sát tòa nhà -> nhân viên ở tầng gần hoặc toàn showroom hoảng sợ chạy trốn gầm bàn
      const abx = bx - ax;
      const aby = by - ay;
      const abz = bz - az;
      const lenSq = abx * abx + aby * aby + abz * abz || 1;
      const t = Math.max(0, Math.min(1, ((st.x - ax) * abx + (st.y + 1.0 - ay) * aby + (st.z - az) * abz) / lenSq));
      const cx = ax + abx * t;
      const cy = ay + aby * t;
      const cz = az + abz * t;
      const rayDist = Math.hypot(st.x - cx, (st.y + 1.0) - cy, st.z - cz);
      const shooterDist = Math.hypot(st.x - ax, st.y - ay, st.z - az);

      if (rayDist <= 14.0 || shooterDist <= 22.0) {
        const newlyPanicked = triggerHchStaffPanic(st, 12.0);
        if (newlyPanicked && !playedGasp && audio && cam) {
          playedGasp = true;
          audio.civilianGasp(st.x - cam.position.x, st.z - cam.position.z, cam.rotation.y, true);
        }
      }
    }
  }

  handleExplosion(pos, cam, audio) {
    if (!this.enabled || !pos) return;
    this.combatQuietTimer = 12.5;
    let playedGasp = false;
    for (const a of this.agents) {
      const st = a.state;
      if (Math.hypot(st.x - pos[0], st.y - pos[1], st.z - pos[2]) <= 26.0) {
        const newlyPanicked = triggerHchStaffPanic(st, 13.0);
        if (newlyPanicked && !playedGasp && audio && cam) {
          playedGasp = true;
          audio.civilianGasp(st.x - cam.position.x, st.z - cam.position.z, cam.rotation.y, true);
        }
      }
    }
  }

  update(dt, camPos = null) {
    if (!this.enabled) return;
    const step = Math.min(dt, 0.05);
    if (this.combatQuietTimer > 0) this.combatQuietTimer = Math.max(0, this.combatQuietTimer - step);
    const combatActive = this.combatQuietTimer > 0;

    for (const a of this.agents) {
      const st = a.state;
      stepHchStaffAgent(st, step, camPos, combatActive);
      if (a.rig) applyRigAnimation(a.rig, st);
      if (a.bubble) {
        const tone = st.state === 'flee' || st.state === 'hide' ? st.state : 'calm';
        if (st.bubbleText) {
          if (a.bubble.lastText !== st.bubbleText || a.bubble.lastTone !== tone) {
            drawSpeechBubble(a.bubble.canvas, st.bubbleText, tone);
            a.bubble.tex.needsUpdate = true;
            a.bubble.lastText = st.bubbleText;
            a.bubble.lastTone = tone;
          }
          a.bubble.sprite.visible = true;
          a.bubble.sprite.position.y = THREE.MathUtils.lerp(1.94, 1.05, st.crouchAmt);
          a.bubble.mat.opacity = Math.min(1, st.bubbleTimer * 2.2);
        } else {
          a.bubble.sprite.visible = false;
        }
      }
    }
  }

  dispose() {
    for (const a of this.agents) {
      if (a.bubble) {
        a.bubble.tex.dispose();
        a.bubble.mat.dispose();
      }
      if (a.rig?.root?.userData?.ownedTextures) {
        for (const t of a.rig.root.userData.ownedTextures) t.dispose();
      }
    }
  }
}

