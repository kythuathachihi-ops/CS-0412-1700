// Logic thang leo dùng chung cho client (va chạm, điểm bám, bước ra sàn nghỉ, kiểm tra người đang đứng trên sàn, tầng hiện tại).
// Không phụ thuộc Three.js hay DOM để dùng lại được trong test Node và Controller.

export const LADDER_CLIMB_SPEED = 3.4; // m/s
export const LADDER_STOP_TOL = 0.78;   // khoảng dung sai theo trục Y để chọn dừng & bước ra sàn nghỉ / cửa sổ
export const LADDER_PLAYER_RADIUS = 0.36;

export function pointInBox3(x, y, z, box, padXZ = 0, padY = 0) {
  if (!box) return false;
  return (
    x >= box.minX - padXZ && x <= box.maxX + padXZ &&
    z >= box.minZ - padXZ && z <= box.maxZ + padXZ &&
    y >= box.minY - padY && y <= box.maxY + padY
  );
}

export function normalizeYaw(yaw) {
  let y = yaw;
  while (y > Math.PI) y -= Math.PI * 2;
  while (y < -Math.PI) y += Math.PI * 2;
  return y;
}

export function getLadderById(mapData, id) {
  if (!mapData || !Array.isArray(mapData.ladders) || !id) return null;
  return mapData.ladders.find((l) => l.id === id) || null;
}

// Tìm điểm bám thang gần người chơi nhất (từ mặt đất chân thang, từ sàn nghỉ L1/L2/L3, từ mép sân thượng, hoặc dọc trục thang).
export function findAttachCandidate(mapData, x, y, z, maxDist = 2.8) {
  const ladders = mapData && Array.isArray(mapData.ladders) ? mapData.ladders : [];
  let best = null;
  let bestScore = Infinity;

  for (const ladder of ladders) {
    // 1. Chân thang (mặt đất)
    if (ladder.footBox && pointInBox3(x, y, z, ladder.footBox, 0.35, 0.45)) {
      const cx = (ladder.footBox.minX + ladder.footBox.maxX) * 0.5;
      const cz = (ladder.footBox.minZ + ladder.footBox.maxZ) * 0.5;
      const d = Math.hypot(x - cx, z - cz);
      if (d <= maxDist && d < bestScore) {
        bestScore = d;
        best = {
          ladder,
          attachY: ladder.minY,
          fromStop: null,
          mode: 'up',
        };
      }
    }

    // 2. Các sàn nghỉ tầng (L1, L2, L3) và lối ra sân thượng
    for (const stop of ladder.stops || []) {
      const box = stop.attachBox || stop.landingBox;
      if (!box) continue;
      if (pointInBox3(x, y, z, box, 0.3, 0.55)) {
        const cx = (box.minX + box.maxX) * 0.5;
        const cz = (box.minZ + box.maxZ) * 0.5;
        const d = Math.hypot(x - cx, z - cz);
        if (d <= maxDist && d < bestScore) {
          bestScore = d;
          const attachY = Math.min(ladder.maxY, Math.max(ladder.minY, stop.stopY));
          best = {
            ladder,
            attachY,
            fromStop: stop,
            mode: stop.stopY >= ladder.maxY - 0.15 ? 'down' : 'climb',
          };
        }
      }
    }

    // 3. Dọc trục thân thang (ví dụ nhảy tới thang hoặc đứng sát các bậc thang)
    if (y >= ladder.minY - 0.35 && y <= ladder.maxY + 0.55) {
      const dShaft = Math.hypot(x - ladder.climbX, z - ladder.climbZ);
      const vx = ladder.visual ? ladder.visual.x : ladder.climbX;
      const vz = ladder.visual ? ladder.visual.z : ladder.climbZ;
      const dVis = Math.hypot(x - vx, z - vz);
      const d = Math.min(dShaft, dVis);
      if (d <= 1.25 && d < bestScore) {
        bestScore = d;
        const clampedY = Math.min(ladder.maxY, Math.max(ladder.minY, y));
        const nearGround = clampedY <= ladder.minY + 0.55;
        const nearStop = nearGround ? null : findStepOutStop(ladder, clampedY, 0.7);
        const attachY = nearGround ? ladder.minY : (nearStop ? nearStop.stopY : clampedY);
        best = {
          ladder,
          attachY,
          fromStop: nearStop,
          mode: nearGround ? 'up' : (attachY >= ladder.maxY - 0.15 ? 'down' : 'climb'),
        };
      }
    }
  }

  return best;
}

// Tự động bám thang khi người chơi đi/chạm thẳng vào thân thang sắt (W/A/S/D hướng về thang hoặc ở ngay sát bậc thang).
export function findTouchLadderCandidate(mapData, x, y, z, moveX = 0, moveZ = 0) {
  const ladders = mapData && Array.isArray(mapData.ladders) ? mapData.ladders : [];
  const moveLen = Math.hypot(moveX, moveZ);
  if (moveLen < 0.05) return null;
  const mx = moveX / moveLen;
  const mz = moveZ / moveLen;

  let best = null;
  let bestD = Infinity;
  for (const ladder of ladders) {
    if (y < ladder.minY - 0.35 || y > ladder.maxY + 0.55) continue;
    const vx = ladder.visual ? ladder.visual.x : ladder.climbX;
    const vz = ladder.visual ? ladder.visual.z : ladder.climbZ;
    const dClimb = Math.hypot(x - ladder.climbX, z - ladder.climbZ);
    const dVis = Math.hypot(x - vx, z - vz);
    const d = Math.min(dClimb, dVis);
    if (d > 1.05) continue;

    // Nếu ở gần mặt đất mà rất sát thân thang (<= 0.9m), hoặc đang di chuyển hướng về trục thang (dot > 0.1)
    const tx = ladder.climbX - x;
    const tz = ladder.climbZ - z;
    const tLen = Math.hypot(tx, tz);
    const toward = tLen < 0.45 || ((tx / tLen) * mx + (tz / tLen) * mz) > 0.1;
    if (!toward && d > 0.65) continue;

    if (d < bestD) {
      bestD = d;
      const clampedY = Math.min(ladder.maxY, Math.max(ladder.minY, y));
      const nearGround = clampedY <= ladder.minY + 0.45;
      const nearStop = nearGround ? null : findStepOutStop(ladder, clampedY, 0.7);
      const attachY = nearGround ? ladder.minY : (nearStop ? nearStop.stopY : clampedY);
      best = {
        ladder,
        attachY,
        fromStop: nearStop,
        mode: nearGround ? 'up' : (attachY >= ladder.maxY - 0.15 ? 'down' : 'climb'),
      };
    }
  }
  return best;
}

// Khi đang leo thang tại độ cao y, tìm sàn nghỉ / sân thượng phù hợp để bước ra.
export function findStepOutStop(ladder, y, tol = LADDER_STOP_TOL) {
  if (!ladder || !Array.isArray(ladder.stops)) return null;
  let best = null;
  let bestDy = Infinity;
  for (const stop of ladder.stops) {
    const dy = Math.abs(y - stop.stopY);
    if (dy <= tol && dy < bestDy) {
      bestDy = dy;
      best = stop;
    }
  }
  return best;
}

// Tìm sàn / ban công ngay phía dưới người chơi khi bấm Nhảy (Space) giữa các tầng trên thang trước.
export function findDropStopBelow(ladder, y, maxDrop = 3.65) {
  if (!ladder || !Array.isArray(ladder.stops)) return null;
  let best = null;
  let bestY = -Infinity;
  for (const stop of ladder.stops) {
    if (stop.stopY <= y + 0.15 && y - stop.stopY <= maxDrop && stop.stopY > bestY) {
      bestY = stop.stopY;
      best = stop;
    }
  }
  return best;
}

// Kiểm tra xem có người chơi còn sống khác đang đứng trên sàn nghỉ không.
export function isLandingOccupied(stop, selfId, playersIterable, radius = LADDER_PLAYER_RADIUS) {
  if (!stop || !stop.landingBox || !playersIterable) return false;
  const b = stop.landingBox;
  for (const p of playersIterable) {
    if (!p || !p.alive || p.id === selfId) continue;
    if (p.ladderId) continue; // người khác đang bám trên thân thang không chắn mặt sàn nghỉ
    if (p.y + 1.65 <= b.minY || p.y >= b.maxY) continue;
    if (
      p.x + radius > b.minX && p.x - radius < b.maxX &&
      p.z + radius > b.minZ && p.z - radius < b.maxZ
    ) {
      return true;
    }
  }
  return false;
}

// Kiểm tra vị trí bước ra (exitPos) có trống va chạm hay không.
export function isExitClear(boxes, exitPos, radius = 0.34, height = 1.75) {
  if (!boxes || !exitPos) return true;
  const [ex, ey, ez] = exitPos;
  for (const b of boxes) {
    if (
      ex + radius > b.minX && ex - radius < b.maxX &&
      ez + radius > b.minZ && ez - radius < b.maxZ &&
      ey + 0.08 < b.maxY && ey + height > b.minY
    ) {
      return false;
    }
  }
  return true;
}

// Xác định tầng & khu vực nhất quán (Trệt, Lầu 1, Lầu 2, Lầu 3, Sân thượng) cho HUD và minimap.
export function floorInfoAt(mapData, x, y, z, ladderState = null) {
  if (!mapData) return null;
  const floors = Array.isArray(mapData.floors) ? mapData.floors : null;
  const zones = Array.isArray(mapData.zones) ? mapData.zones : null;

  // Khi đang bám thang
  if (ladderState && ladderState.ladder) {
    const ladder = ladderState.ladder;
    const stop = findStepOutStop(ladder, y, 0.85);
    if (stop) {
      return {
        floorId: stop.floorId,
        floorLabel: stop.floorLabel,
        areaLabel: stop.areaLabel || '',
        ladderName: ladder.name,
        text: `${ladder.name} · ${stop.floorLabel}${stop.areaLabel ? ' · ' + stop.areaLabel : ''}`,
      };
    }
    if (floors) {
      const f = floors.find((fl) => y + 0.45 >= fl.minY && y + 0.45 < fl.maxY) || floors[0];
      return {
        floorId: f.id,
        floorLabel: f.label,
        areaLabel: f.area || '',
        ladderName: ladder.name,
        text: `${ladder.name} · ${f.label}${f.area ? ' · ' + f.area : ''}`,
      };
    }
  }

  // Kiểm tra zone chi tiết (Showroom, Đường phố, Sân sau, Sàn nghỉ, Phòng họp...)
  if (zones) {
    for (const zItem of zones) {
      if (pointInBox3(x, y + 0.2, z, zItem.box, 0, 0)) {
        return {
          floorId: zItem.floorId,
          floorLabel: zItem.floorLabel,
          areaLabel: zItem.areaLabel || '',
          ladderName: null,
          text: zItem.areaLabel ? `${zItem.floorLabel} · ${zItem.areaLabel}` : zItem.floorLabel,
        };
      }
    }
  }

  if (floors && floors.length) {
    const f = floors.find((fl) => y + 0.2 >= fl.minY && y + 0.2 < fl.maxY) || floors[floors.length - 1];
    return {
      floorId: f.id,
      floorLabel: f.label,
      areaLabel: f.area || '',
      ladderName: null,
      text: f.area ? `${f.label} · ${f.area}` : f.label,
    };
  }

  return null;
}
