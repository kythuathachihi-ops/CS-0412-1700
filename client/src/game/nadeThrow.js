// Điều khiển cơ chế ném lựu đạn & bom khói:
// - Nhấn 1 cái (tap nhanh, thả trước HOLD_MS): ném ngay lập tức.
// - Giữ phím (từ HOLD_MS trở lên): chưa ném, chuyển sang chế độ canh quỹ đạo; chỉ ném khi thả phím ra.
// - Chuột phải / mất tiêu điểm / chết / hết vòng: huỷ ném an toàn.

export const NADE_HOLD_MS = 160;

export class NadeThrowController {
  constructor(holdMs = NADE_HOLD_MS) {
    this.holdMs = holdMs;
    this.pending = null; // { kind: 'frag' | 'smoke', downAt: number, aiming: boolean }
  }

  isActive() {
    return !!this.pending;
  }

  isAiming() {
    return !!(this.pending && this.pending.aiming);
  }

  activeKind() {
    return this.pending ? this.pending.kind : null;
  }

  press(kind, now, canThrow) {
    if (this.pending) return { started: false, reason: 'busy' };
    if (kind !== 'frag' && kind !== 'smoke') return { started: false, reason: 'invalid' };
    if (!canThrow) return { started: false, reason: 'blocked' };
    this.pending = { kind, downAt: now, aiming: false };
    return { started: true, kind };
  }

  // Gọi mỗi khung hình: nếu người chơi giữ nút >= holdMs thì chuyển sang chế độ giữ-canh (chưa ném).
  update(now, stillValid) {
    if (!this.pending) return { event: 'idle', kind: null };
    if (!stillValid) {
      const wasAiming = this.pending.aiming;
      const kind = this.pending.kind;
      this.pending = null;
      return { event: 'cancelled', kind, wasAiming };
    }
    if (!this.pending.aiming && now - this.pending.downAt >= this.holdMs) {
      this.pending.aiming = true;
      return { event: 'hold_start', kind: this.pending.kind };
    }
    return { event: this.pending.aiming ? 'aiming' : 'pending', kind: this.pending.kind };
  }

  release(kind, now, stillValid) {
    if (!this.pending || this.pending.kind !== kind) return { thrown: false, reason: 'none' };
    const heldMs = Math.max(0, now - this.pending.downAt);
    const wasAiming = this.pending.aiming;
    this.pending = null;
    if (!stillValid) {
      return { thrown: false, cancelled: true, kind, wasAiming };
    }
    return {
      thrown: true,
      kind,
      mode: wasAiming ? 'hold_release' : 'tap',
      heldMs,
    };
  }

  cancel() {
    if (!this.pending) return { cancelled: false, kind: null, wasAiming: false };
    const { kind, aiming } = this.pending;
    this.pending = null;
    return { cancelled: true, kind, wasAiming: aiming };
  }
}
