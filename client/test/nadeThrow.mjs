import assert from 'node:assert/strict';
import { NadeThrowController, NADE_HOLD_MS } from '../src/game/nadeThrow.js';

// 1. Nhấn 1 cái (tap < NADE_HOLD_MS): thả ra là ném ngay, không bật mode giữ canh
{
  const ctrl = new NadeThrowController(160);
  const p = ctrl.press('frag', 1000, true);
  assert.equal(p.started, true);
  assert.equal(ctrl.isActive(), true);
  assert.equal(ctrl.isAiming(), false);

  const u1 = ctrl.update(1050, true);
  assert.equal(u1.event, 'pending');
  assert.equal(ctrl.isAiming(), false);

  const rel = ctrl.release('frag', 1090, true);
  assert.equal(rel.thrown, true);
  assert.equal(rel.kind, 'frag');
  assert.equal(rel.mode, 'tap');
  assert.equal(ctrl.isActive(), false);
}

// 2. Giữ nút (>= NADE_HOLD_MS): chưa ném trong lúc giữ; chỉ ném khi thả ra
{
  const ctrl = new NadeThrowController(160);
  ctrl.press('smoke', 2000, true);
  assert.equal(ctrl.update(2100, true).event, 'pending');

  const uStart = ctrl.update(2000 + NADE_HOLD_MS, true);
  assert.equal(uStart.event, 'hold_start');
  assert.equal(uStart.kind, 'smoke');
  assert.equal(ctrl.isAiming(), true);

  // Giữ lâu hơn vẫn chỉ là aiming, chưa ném
  assert.equal(ctrl.update(3500, true).event, 'aiming');
  assert.equal(ctrl.isAiming(), true);

  // Thả phím khác không làm ném smoke
  assert.equal(ctrl.release('frag', 3520, true).thrown, false);
  assert.equal(ctrl.isAiming(), true);

  // Thả đúng phím smoke mới ném
  const rel = ctrl.release('smoke', 3600, true);
  assert.equal(rel.thrown, true);
  assert.equal(rel.kind, 'smoke');
  assert.equal(rel.mode, 'hold_release');
  assert.equal(rel.heldMs, 1600);
  assert.equal(ctrl.isActive(), false);
}

// 3. Huỷ khi bấm chuột phải hoặc mất hiệu lực -> khi thả phím không ném nhầm
{
  const ctrl = new NadeThrowController(160);
  ctrl.press('frag', 5000, true);
  ctrl.update(5200, true);
  assert.equal(ctrl.isAiming(), true);
  const c = ctrl.cancel();
  assert.equal(c.cancelled, true);
  assert.equal(c.wasAiming, true);
  assert.equal(ctrl.release('frag', 5400, true).thrown, false);

  // Chết / hết vòng khi đang giữ cũng tự huỷ
  ctrl.press('frag', 6000, true);
  const uDead = ctrl.update(6100, false);
  assert.equal(uDead.event, 'cancelled');
  assert.equal(ctrl.release('frag', 6200, false).thrown, false);
}

console.log('NADE THROW OK');
