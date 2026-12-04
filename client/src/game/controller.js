// Điều khiển nhân vật người chơi: di chuyển, nhảy, va chạm với bản đồ.
// File này không phụ thuộc Three.js nên dễ kiểm thử. Luôn gọi update() với bước thời gian cố định.
import { findStepOutStop, findDropStopBelow } from './ladder.js';

export const EYE = 1.6; // độ cao mắt khi đứng
export const EYE_CROUCH = 1.15; // khi ngồi (khớp CROUCH_EYE_HEIGHT của server)

const R = 0.4; // bán kính thân
const H = 1.8; // chiều cao khi đứng
const H_CROUCH = 1.25; // chiều cao khi ngồi (khớp CROUCH_PLAYER_HEIGHT của server)
const STEP_GROUND = 0.45; // bước lên bậc thấp khi đứng trên mặt đất
const STEP_AIR = 0.3; // hỗ trợ trèo mép khi đang nhảy

// Thông số chuyển động (tách riêng từng loại để dễ chỉnh cảm giác).
export const MOVE = {
  run: 5.6, // m/s
  walk: 2.8, // giữ Shift
  crouch: 2.6, // đang ngồi
  jump: 7.6, // vận tốc nhảy; đỉnh ~1.31m, đủ trèo thùng cao 1.2m
  gravity: 22,
  maxFall: 40,
  groundAccel: 14, // tốc độ đạt vận tốc mong muốn khi có input (càng cao càng nhạy)
  groundFriction: 20, // tốc độ phanh khi nhả phím (dừng gần hẳn sau ~0.1s)
  airAccel: 2.5, // kiểm soát trên không (không có input thì giữ nguyên đà)
};

export function makeBoxes(mapData) {
  return mapData.boxes.map((b) => ({
    minX: b.p[0] - b.s[0] / 2, maxX: b.p[0] + b.s[0] / 2,
    minY: b.p[1] - b.s[1] / 2, maxY: b.p[1] + b.s[1] / 2,
    minZ: b.p[2] - b.s[2] / 2, maxZ: b.p[2] + b.s[2] / 2,
  }));
}

export class Controller {
  constructor(boxes) {
    this.boxes = boxes;
    this.x = 0; this.y = 0; this.z = 0;
    this.px = 0; this.py = 0; this.pz = 0; // vị trí bước trước, để nội suy hình ảnh
    this.vx = 0; this.vy = 0; this.vz = 0;
    this.yaw = 0; this.pitch = 0;
    this.grounded = true;
    this.canMove = true;
    this.speed = 0;
    this.crouching = false; // đang ngồi (đứng dậy chỉ khi phía trên còn chỗ)
    this.h = H; // chiều cao thân hiện tại (dùng cho va chạm)
    this.eye = EYE; // độ cao mắt hiện tại (mượt dần khi ngồi/đứng)
    this.keys = { f: false, b: false, l: false, r: false, jump: false, walk: false, crouch: false };
    this.ladder = null;
    this.ladderY = 0;
    this.autoLadderCooldown = 0;
    this._topHoldT = 0;
    this._ladderExitCooldown = 0;
    this.onAutoDetach = null;
    this.onLadderStopRequest = null;
    this.onLadderGroundExit = null;
    // Độ lệch hình ảnh khi server kéo vị trí lại: giảm dần về 0 thay vì giật camera.
    this.cx = 0; this.cy = 0; this.cz = 0;
    this._out = { x: 0, y: 0, z: 0 };
  }

  setPosition(x, y, z, yaw) {
    this.x = x; this.y = y; this.z = z;
    this.px = x; this.py = y; this.pz = z;
    this.vx = 0; this.vy = 0; this.vz = 0;
    this.cx = 0; this.cy = 0; this.cz = 0;
    this.ladder = null; this.ladderY = 0;
    this.autoLadderCooldown = 0; this._topHoldT = 0; this._ladderExitCooldown = 0;
    this.crouching = false; this.h = H; this.eye = EYE;
    if (typeof yaw === 'number') this.yaw = yaw;
  }

  desiredMoveDir() {
    const f = (this.keys.f ? 1 : 0) - (this.keys.b ? 1 : 0);
    const s = (this.keys.r ? 1 : 0) - (this.keys.l ? 1 : 0);
    if (!f && !s) return null;
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    const wx = -sin * f + cos * s;
    const wz = -cos * f - sin * s;
    const len = Math.hypot(wx, wz);
    return len > 1e-6 ? { wx: wx / len, wz: wz / len, f, s } : null;
  }

  attachLadder(ladder, y) {
    if (!ladder) return;
    const minY = typeof ladder.minY === 'number' ? ladder.minY : 0;
    const maxY = typeof ladder.maxY === 'number' ? ladder.maxY : 14.4;
    this.ladder = ladder;
    this.ladderY = Math.max(minY, Math.min(maxY, typeof y === 'number' ? y : minY));
    this._topHoldT = 0;
    this._attachedAtTop = this.ladderY >= maxY - 0.12;
    this._ladderExitCooldown = 0.15;
    this.x = ladder.climbX;
    this.y = this.ladderY;
    this.z = ladder.climbZ;
    this.px = this.x; this.py = this.y; this.pz = this.z;
    this.cx = 0; this.cy = 0; this.cz = 0;
    this.vx = 0; this.vy = 0; this.vz = 0;
    this.crouching = false;
    this.h = H;
    this.grounded = true;
    this.speed = 0;
  }

  detachLadder(pos, yaw, crouch = false) {
    this.ladder = null;
    this.ladderY = 0;
    this.autoLadderCooldown = 0.7;
    this._topHoldT = 0;
    this._ladderExitCooldown = 0;
    this.vx = 0; this.vy = 0; this.vz = 0;
    if (Array.isArray(pos) && pos.length >= 3) {
      this.x = pos[0]; this.y = pos[1]; this.z = pos[2];
      this.px = this.x; this.py = this.y; this.pz = this.z;
      this.cx = 0; this.cy = 0; this.cz = 0;
    }
    if (typeof yaw === 'number') this.yaw = yaw;
    this.crouching = !!crouch;
    this.h = this.crouching ? H_CROUCH : H;
    this.eye = this.crouching ? EYE_CROUCH : EYE;
    this.grounded = true;
    this.speed = 0;
  }

  // Server sửa vị trí (reconciliation). Sai lệch nhỏ thì làm mượt, sai lệch lớn thì dịch chuyển luôn.
  correct(x, y, z) {
    const dx = this.x - x;
    const dy = this.y - y;
    const dz = this.z - z;
    const big = Math.hypot(dx, dy, dz) > 2;
    this.x = x; this.y = y; this.z = z;
    this.px = x; this.py = y; this.pz = z;
    this.vx *= 0.3; this.vz *= 0.3;
    if (this.vy > 0) this.vy = 0;
    if (big) {
      this.cx = 0; this.cy = 0; this.cz = 0;
      this.ladder = null; this.ladderY = 0;
    } else {
      this.cx += dx; this.cy += dy; this.cz += dz;
    }
  }

  clearKeys() {
    for (const k of Object.keys(this.keys)) this.keys[k] = false;
  }

  look(dx, dy, sens) {
    this.yaw -= dx * sens;
    this.pitch -= dy * sens;
    if (this.pitch > 1.55) this.pitch = 1.55;
    if (this.pitch < -1.55) this.pitch = -1.55;
  }

  // Vị trí để vẽ camera: nội suy giữa 2 bước vật lý (alpha) cộng độ lệch reconciliation.
  renderPos(alpha) {
    const o = this._out;
    o.x = this.px + (this.x - this.px) * alpha + this.cx;
    o.y = this.py + (this.y - this.py) * alpha + this.cy;
    o.z = this.pz + (this.z - this.pz) * alpha + this.cz;
    return o;
  }

  // Trả về mặt trên cao nhất của các hộp đang chồng lên thân người ở vị trí (x,y,z); -Infinity nếu không va chạm.
  collideTop(x, y, z, h = this.h) {
    let top = -Infinity;
    for (const b of this.boxes) {
      if (
        x + R > b.minX && x - R < b.maxX &&
        z + R > b.minZ && z - R < b.maxZ &&
        y + 0.001 < b.maxY && y + h > b.minY
      ) {
        if (b.maxY > top) top = b.maxY;
      }
    }
    return top;
  }

  moveHoriz(dx, dz) {
    if (!dx && !dz) return;
    const nx = this.x + dx;
    const nz = this.z + dz;
    const top = this.collideTop(nx, this.y, nz);
    if (top === -Infinity) {
      this.x = nx;
      this.z = nz;
      return;
    }
    // Thử bước/trèo lên mép thấp.
    const stepMax = this.grounded ? STEP_GROUND : STEP_AIR;
    if (top - this.y <= stepMax && this.collideTop(nx, top, nz) === -Infinity) {
      this.x = nx;
      this.z = nz;
      this.y = top;
      if (this.vy > 0) this.vy = 0;
      return;
    }
    if (dx) this.vx = 0;
    if (dz) this.vz = 0;
  }

  // Một bước vật lý. dt nên là bước cố định (xem PHYSICS_STEP).
  update(dt) {
    this.px = this.x; this.py = this.y; this.pz = this.z;
    if (this.autoLadderCooldown > 0) this.autoLadderCooldown = Math.max(0, this.autoLadderCooldown - dt);
    if (this._ladderExitCooldown > 0) this._ladderExitCooldown = Math.max(0, this._ladderExitCooldown - dt);

    // Độ lệch hình ảnh từ reconciliation giảm dần.
    const decay = Math.exp(-12 * dt);
    this.cx *= decay; this.cy *= decay; this.cz *= decay;
    if (Math.abs(this.cx) < 1e-4) this.cx = 0;
    if (Math.abs(this.cy) < 1e-4) this.cy = 0;
    if (Math.abs(this.cz) < 1e-4) this.cz = 0;

    if (this.ladder) {
      this.crouching = false;
      this.h = H;
      this.eye += (EYE - this.eye) * (1 - Math.exp(-16 * dt));
      const l = this.ladder;
      const speed = l.climbSpeed || 3.4;
      const minY = typeof l.minY === 'number' ? l.minY : 0;
      const maxY = typeof l.maxY === 'number' ? l.maxY : 14.4;
      const f = this.canMove ? ((this.keys.f ? 1 : 0) - (this.keys.b ? 1 : 0)) : 0;
      const rawY = this.y + f * speed * dt;
      if (f < 0 && rawY < minY - 0.02) {
        const fp = l.footPos || [l.climbX, minY, l.climbZ];
        this.detachLadder(fp);
        if (this.onAutoDetach) this.onAutoDetach(l);
        return;
      }
      this.y = Math.max(minY, Math.min(maxY, rawY));
      this.ladderY = this.y;
      this.x = l.climbX;
      this.z = l.climbZ;
      this.vx = 0; this.vy = 0; this.vz = 0;
      this.grounded = true;
      this.speed = Math.abs(f * speed);

      if (this.canMove && this._ladderExitCooldown <= 0) {
        if (f <= 0 || this.y < maxY - 0.15) this._attachedAtTop = false;
        // Giữ W tiếp ở đỉnh thang sau khi leo từ dưới lên -> tự bước lên Sân thượng
        if (f > 0 && this.y >= maxY - 0.04 && !this._attachedAtTop) {
          this._topHoldT += dt;
          if (this._topHoldT >= 0.10 && this.onLadderStopRequest) {
            const topStop = findStepOutStop(l, maxY, 0.5);
            if (topStop) {
              this._topHoldT = 0;
              this._ladderExitCooldown = 0.45;
              this.onLadderStopRequest(topStop, l);
              return;
            }
          }
        } else {
          this._topHoldT = 0;
        }

        // Nhảy (Space) ngang sàn nghỉ / ban công hoặc giữa hai tầng thang trước -> nhảy xuống ban công
        if (this.keys.jump) {
          if (this.y <= minY + 0.65 && this.onLadderGroundExit) {
            this._ladderExitCooldown = 0.45;
            this.onLadderGroundExit(l);
            return;
          }
          const jumpStop = findStepOutStop(l, this.y);
          if (jumpStop && this.onLadderStopRequest) {
            this._ladderExitCooldown = 0.45;
            this.onLadderStopRequest(jumpStop, l);
            return;
          }
          if (l.allowDrop && this.y > minY + 1.0 && this.onLadderStopRequest) {
            const dropStop = findDropStopBelow(l, this.y);
            if (dropStop) {
              this._ladderExitCooldown = 0.45;
              this.onLadderStopRequest(dropStop, l, { drop: true });
              return;
            }
          }
        }

        // Cúi người (Ctrl/C) ngang cửa sổ tầng sau -> cúi chui vào cửa sổ
        if (this.keys.crouch && this.onLadderStopRequest) {
          const crouchStop = findStepOutStop(l, this.y, 0.85);
          if (crouchStop && crouchStop.crouchOnExit) {
            this._ladderExitCooldown = 0.45;
            this.onLadderStopRequest(crouchStop, l, { crouch: true });
            return;
          }
        }

        // Đi ngang (A/D) khi dừng ngang cửa/ban công -> bước ra
        if (f === 0 && (this.keys.l || this.keys.r) && this.onLadderStopRequest) {
          const dir = this.desiredMoveDir();
          const stop = findStepOutStop(l, this.y);
          if (dir && stop && stop.exitPos) {
            if (stop.allowAnySide) {
              this._ladderExitCooldown = 0.45;
              this.onLadderStopRequest(stop, l);
              return;
            }
            const tx = stop.exitPos[0] - l.climbX;
            const tz = stop.exitPos[2] - l.climbZ;
            const tLen = Math.hypot(tx, tz);
            if (tLen > 0.05 && ((tx / tLen) * dir.wx + (tz / tLen) * dir.wz) > 0.25) {
              this._ladderExitCooldown = 0.45;
              this.onLadderStopRequest(stop, l);
              return;
            }
          }
        }
      } else {
        this._topHoldT = 0;
      }
      return;
    }

    // Ngồi: giữ phím để ngồi; nhả phím chỉ đứng dậy khi phía trên không bị vật chắn (tránh kẹt vào trần/hộp thấp).
    if (this.canMove && this.keys.crouch) this.crouching = true;
    else if (this.crouching && this.collideTop(this.x, this.y, this.z, H) === -Infinity) this.crouching = false;
    this.h = this.crouching ? H_CROUCH : H;
    this.eye += ((this.crouching ? EYE_CROUCH : EYE) - this.eye) * (1 - Math.exp(-16 * dt));

    // Hướng muốn đi (yaw=0 nhìn về -Z).
    let wx = 0;
    let wz = 0;
    let hasInput = false;
    if (this.canMove) {
      const f = (this.keys.f ? 1 : 0) - (this.keys.b ? 1 : 0);
      const s = (this.keys.r ? 1 : 0) - (this.keys.l ? 1 : 0);
      if (f || s) {
        hasInput = true;
        const sin = Math.sin(this.yaw);
        const cos = Math.cos(this.yaw);
        wx = -sin * f + cos * s;
        wz = -cos * f - sin * s;
        const len = Math.hypot(wx, wz);
        wx /= len;
        wz /= len;
      }
    }

    const sp = this.crouching ? MOVE.crouch : this.keys.walk ? MOVE.walk : MOVE.run;
    if (this.grounded) {
      const a = 1 - Math.exp(-(hasInput ? MOVE.groundAccel : MOVE.groundFriction) * dt);
      this.vx += (wx * sp - this.vx) * a;
      this.vz += (wz * sp - this.vz) * a;
    } else if (hasInput) {
      const a = 1 - Math.exp(-MOVE.airAccel * dt);
      this.vx += (wx * sp - this.vx) * a;
      this.vz += (wz * sp - this.vz) * a;
    } // trên không không có input: giữ nguyên đà

    if (this.canMove && this.keys.jump && this.grounded) {
      this.vy = MOVE.jump;
      this.grounded = false;
    }

    this.moveHoriz(this.vx * dt, 0);
    this.moveHoriz(0, this.vz * dt);

    // Trục đứng
    this.vy = Math.max(this.vy - MOVE.gravity * dt, -MOVE.maxFall);
    const ny = this.y + this.vy * dt;
    this.grounded = false;
    if (this.vy <= 0) {
      let land = ny <= 0 ? 0 : -Infinity;
      for (const b of this.boxes) {
        if (
          this.x + R > b.minX && this.x - R < b.maxX &&
          this.z + R > b.minZ && this.z - R < b.maxZ &&
          b.maxY <= this.y + 0.05 && b.maxY >= ny && b.maxY > land
        ) land = b.maxY;
      }
      if (land > -Infinity) {
        this.y = land;
        this.vy = 0;
        this.grounded = true;
      } else {
        this.y = ny;
      }
    } else if (this.collideTop(this.x, ny, this.z) !== -Infinity) {
      this.vy = 0; // đụng đầu
    } else {
      this.y = ny;
    }

    this.speed = Math.hypot(this.vx, this.vz);
  }
}
