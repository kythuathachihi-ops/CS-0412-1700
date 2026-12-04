// Bộ sinh chi tiết kiến trúc tự động (WS2 & WS7) cho toàn bộ 33 bản đồ từ dữ liệu MAP sẵn có.
// Không sửa map.json hay va chạm gameplay; mọi hình khối mỏng đều gộp chung qua mergeStaticMeshes().
import * as THREE from 'three';
import { worldUvBox, ensureBevelAttrs } from './geometry.js';
import { decorMaterial } from './textures.js';
import { isHedgeBox } from './foliage.js';

function boxAabb(b) {
  return {
    minX: b.p[0] - b.s[0] * 0.5,
    maxX: b.p[0] + b.s[0] * 0.5,
    minY: b.p[1] - b.s[1] * 0.5,
    maxY: b.p[1] + b.s[1] * 0.5,
    minZ: b.p[2] - b.s[2] * 0.5,
    maxZ: b.p[2] + b.s[2] * 0.5,
  };
}

function pointInsideBoxes(x, y, z, aabbs, skipIdx = -1, pad = 0.05) {
  for (let i = 0; i < aabbs.length; i++) {
    if (i === skipIdx) continue;
    const b = aabbs[i];
    if (
      x > b.minX - pad && x < b.maxX + pad &&
      y > b.minY - pad && y < b.maxY + pad &&
      z > b.minZ - pad && z < b.maxZ + pad
    ) return true;
  }
  return false;
}

function hasDoorNear(x, y, z, doors, rad = 1.6) {
  for (const d of doors) {
    if (Math.hypot(x - d.p[0], z - d.p[2]) < rad && Math.abs(y - d.p[1]) < 3.5) return true;
  }
  return false;
}

function detectStairFlights(boxes) {
  const candidates = [];
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    const m = b.m || 'concrete';
    if (m !== 'stone' && m !== 'wood' && m !== 'concrete') continue;
    const minY = b.p[1] - b.s[1] * 0.5;
    const topY = b.p[1] + b.s[1] * 0.5;
    if (minY > 4.5 || topY < 0.14 || topY > 9.5) continue;
    const minHoriz = Math.min(b.s[0], b.s[2]);
    const maxHoriz = Math.max(b.s[0], b.s[2]);
    if (minHoriz < 0.35 || minHoriz > 1.5 || maxHoriz < 1.2) continue;
    candidates.push({ idx: i, b, topY, dir: b.s[0] < b.s[2] ? 'x' : 'z' });
  }

  const used = new Set();
  const flights = [];
  for (let i = 0; i < candidates.length; i++) {
    if (used.has(i)) continue;
    const seed = candidates[i];
    const group = [seed];
    for (let j = 0; j < candidates.length; j++) {
      if (i === j || used.has(j)) continue;
      const o = candidates[j];
      if (o.dir !== seed.dir) continue;
      const sameLane = seed.dir === 'x'
        ? Math.abs(o.b.p[2] - seed.b.p[2]) < 0.6 && Math.abs(o.b.s[2] - seed.b.s[2]) < 0.8
        : Math.abs(o.b.p[0] - seed.b.p[0]) < 0.6 && Math.abs(o.b.s[0] - seed.b.s[0]) < 0.8;
      if (sameLane) group.push(o);
    }
    if (group.length < 3) continue;
    group.sort((a, c) => (seed.dir === 'x' ? a.b.p[0] - c.b.p[0] : a.b.p[2] - c.b.p[2]));
    // Tách theo cụm liên tiếp nếu có nhiều cầu thang thẳng hàng
    let run = [group[0]];
    const commitRun = (r) => {
      if (r.length < 3) return;
      const dy = r[r.length - 1].topY - r[0].topY;
      if (Math.abs(dy) < 0.45) return;
      for (const item of r) used.add(candidates.indexOf(item));
      flights.push({ axis: seed.dir, steps: r.map((x) => ({ b: x.b, topY: x.topY })) });
    };
    for (let k = 1; k < group.length; k++) {
      const prev = group[k - 1];
      const cur = group[k];
      const stepDist = seed.dir === 'x' ? Math.abs(cur.b.p[0] - prev.b.p[0]) : Math.abs(cur.b.p[2] - prev.b.p[2]);
      const stepRise = Math.abs(cur.topY - prev.topY);
      if (stepDist > 0.35 && stepDist < 1.65 && stepRise > 0.1 && stepRise < 0.6) {
        run.push(cur);
      } else {
        commitRun(run);
        run = [cur];
      }
    }
    commitRun(run);
  }
  return flights;
}

// Tính toán kế hoạch chi tiết kiến trúc cho một bản đồ (thuần JS, chạy được trong Node test).
export function planArchDetails(MAP) {
  const boxes = Array.isArray(MAP?.boxes) ? MAP.boxes : [];
  const doors = Array.isArray(MAP?.doors) ? MAP.doors : [];
  const decor = Array.isArray(MAP?.decor) ? MAP.decor : [];
  const size = Number(MAP?.size) || 64;
  const half = size * 0.5;
  const aabbs = boxes.map(boxAabb);

  const pieces = [];
  const pushPiece = (item) => {
    if (pieces.length < 480) pieces.push(item);
  };

  // 1. Khung cửa & ngưỡng cửa cho mọi cửa mở được (MAP.doors)
  for (const d of doors) {
    const w = d.w || 1.2;
    const h = d.h || 2.8;
    const yaw = d.yaw || 0;
    const tx = Math.cos(yaw);
    const tz = -Math.sin(yaw);
    const nx = Math.sin(yaw);
    const nz = Math.cos(yaw);
    const [cx, cy, cz] = d.p;
    // Hai thanh đố cửa dọc
    for (const side of [-1, 1]) {
      pushPiece({
        kind: 'box',
        p: [cx + tx * side * (w * 0.5 + 0.06), cy + h * 0.5, cz + tz * side * (w * 0.5 + 0.06)],
        s: [0.13, h + 0.08, 0.24],
        r: [0, yaw, 0],
        m: 'wood',
        c: '#593b25',
        cast: false,
      });
    }
    // Thanh ngang đỉnh cửa (lintel)
    pushPiece({
      kind: 'box',
      p: [cx, cy + h + 0.09, cz],
      s: [w + 0.34, 0.18, 0.28],
      r: [0, yaw, 0],
      m: 'wood',
      c: '#4e3320',
      cast: false,
    });
    // Ngưỡng cửa đồng/kim loại
    pushPiece({
      kind: 'box',
      p: [cx + nx * 0.01, cy + 0.015, cz + nz * 0.01],
      s: [w + 0.04, 0.03, 0.22],
      r: [0, yaw, 0],
      m: 'metal',
      c: '#8d7448',
      cast: false,
    });
  }

  // 2. Chân tường (skirting/plinth) & gờ đỉnh tường (coping)
  const isMansion = MAP?.id === 'mansion';
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (isHedgeBox(b)) continue;
    const m = b.m || 'concrete';
    if (m !== 'wall' && m !== 'brick' && m !== 'plaster' && m !== 'stone') continue;
    const [w, h, d] = b.s;
    const minY = b.p[1] - h * 0.5;
    const maxY = b.p[1] + h * 0.5;
    const major = Math.max(w, d);
    const minor = Math.min(w, d);
    if (h < 2.2 || major < 2.5 || minor > 6.5) continue;

    // Bỏ qua tường ranh giới sát mép bản đồ ở phía quay ra ngoài trời
    const nearBoundX = Math.abs(b.p[0]) > half - 1.8;
    const nearBoundZ = Math.abs(b.p[2]) > half - 1.8;

    // Chân tường tầng trệt
    if (minY <= 0.15) {
      const longX = w >= d;
      const sides = longX ? [
        { nx: 0, nz: 1, span: w, depth: d },
        { nx: 0, nz: -1, span: w, depth: d },
      ] : [
        { nx: 1, nz: 0, span: d, depth: w },
        { nx: -1, nz: 0, span: d, depth: w },
      ];
      for (const sd of sides) {
        if ((nearBoundX && Math.sign(b.p[0]) === sd.nx) || (nearBoundZ && Math.sign(b.p[2]) === sd.nz)) continue;
        const sx = b.p[0] + sd.nx * (sd.depth * 0.5 + 0.016);
        const sz = b.p[2] + sd.nz * (sd.depth * 0.5 + 0.016);
        if (Math.abs(sx) >= half - 0.3 || Math.abs(sz) >= half - 0.3) continue;
        if (pointInsideBoxes(sx + sd.nx * 0.2, 0.12, sz + sd.nz * 0.2, aabbs, i, 0.05)) continue;
        if (hasDoorNear(sx, 0.2, sz, doors, 1.5)) continue;
        const trimSpan = Math.max(1.2, sd.span - 0.18);
        pushPiece({
          kind: 'box',
          p: [sx, 0.08, sz],
          s: longX ? [trimSpan, 0.16, 0.032] : [0.032, 0.16, trimSpan],
          m: 'stone',
          c: isMansion ? '#6b6052' : '#5b5e63',
          cast: false,
        });
        // Ốp tường gỗ (wainscot) cho tầng trệt bên trong Mansion
        if (isMansion && Math.abs(b.p[0] + 29) < 16 && Math.abs(b.p[2]) < 19 && h >= 3.2) {
          pushPiece({
            kind: 'box',
            p: [sx + sd.nx * 0.005, 0.54, sz + sd.nz * 0.005],
            s: longX ? [trimSpan, 0.76, 0.024] : [0.024, 0.76, trimSpan],
            m: 'wood',
            c: '#6e492e',
            cast: false,
          });
          pushPiece({
            kind: 'box',
            p: [sx + sd.nx * 0.014, 0.94, sz + sd.nz * 0.014],
            s: longX ? [trimSpan, 0.06, 0.042] : [0.042, 0.06, trimSpan],
            m: 'wood',
            c: '#52341f',
            cast: false,
          });
        }
      }
    }

    // Gờ đỉnh tường (coping) cho tường tự do ngoài trời không bị hộp khác đè lên trên
    if (maxY >= 2.2 && maxY <= 6.2 && minor <= 1.8 && !nearBoundX && !nearBoundZ) {
      if (!pointInsideBoxes(b.p[0], maxY + 0.18, b.p[2], aabbs, i, 0.05)) {
        pushPiece({
          kind: 'box',
          p: [b.p[0], maxY + 0.045, b.p[2]],
          s: [w + 0.12, 0.09, d + 0.12],
          m: 'stone',
          c: isMansion ? '#b2a690' : '#7a7d82',
          cast: false,
        });
      }
    }

    // 3. Bậu cửa sổ & máng nước ở khe mở trên cao (hộp tường bắt đầu từ y >= 1.1 hoặc dưới 3.6)
    if (minY >= 0.85 && minY <= 2.3 && h <= 2.2 && major >= 1.6 && minor <= 1.1) {
      const longX = w >= d;
      pushPiece({
        kind: 'box',
        p: [b.p[0], minY - 0.035, b.p[2]],
        s: longX ? [w + 0.18, 0.08, d + 0.18] : [w + 0.18, 0.08, d + 0.18],
        m: 'stone',
        c: '#b5aa97',
        cast: false,
      });
    }

    // 4. Đá góc (corner quoins) cho khối nhà cao ≥ 4.2m
    if (minY <= 0.2 && h >= 4.2 && w >= 4.5 && d >= 4.5 && !nearBoundX && !nearBoundZ) {
      const qMat = m === 'brick' ? 'stone' : 'stone';
      const qCol = isMansion ? '#baa98c' : '#8b8f94';
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          for (let qy = 0.6; qy < h - 0.5; qy += 0.9) {
            const cx = b.p[0] + sx * (w * 0.5 - 0.12);
            const cz = b.p[2] + sz * (d * 0.5 - 0.12);
            pushPiece({
              kind: 'box',
              p: [cx + sx * 0.025, qy, cz + sz * 0.025],
              s: [0.34, 0.36, 0.34],
              m: qMat,
              c: qCol,
              cast: false,
            });
          }
        }
      }
    }
  }

  // 5. Mũi bậc thang (stair nosing) & tay vịn cầu thang (handrails)
  const flights = detectStairFlights(boxes);
  for (const fl of flights) {
    const first = fl.steps[0];
    const last = fl.steps[fl.steps.length - 1];
    const climbPos = last.topY > first.topY;
    const stepSign = fl.axis === 'x'
      ? (climbPos ? -1 : 1)
      : (climbPos ? -1 : 1);

    for (const st of fl.steps) {
      const { b, topY } = st;
      if (fl.axis === 'x') {
        pushPiece({
          kind: 'box',
          p: [b.p[0] + stepSign * (b.s[0] * 0.5 - 0.06), topY + 0.014, b.p[2]],
          s: [0.16, 0.032, b.s[2] + 0.04],
          m: b.m === 'wood' ? 'wood' : 'stone',
          c: b.m === 'wood' ? '#583922' : '#c9bfa8',
          cast: false,
        });
      } else {
        pushPiece({
          kind: 'box',
          p: [b.p[0], topY + 0.014, b.p[2] + stepSign * (b.s[2] * 0.5 - 0.06)],
          s: [b.s[0] + 0.04, 0.032, 0.16],
          m: b.m === 'wood' ? 'wood' : 'stone',
          c: b.m === 'wood' ? '#583922' : '#c9bfa8',
          cast: false,
        });
      }
    }

    // Lan can/tay vịn ở rìa cầu thang rộng (nếu phía ngoài không vướng tường)
    const spanW = fl.axis === 'x' ? first.b.s[2] : first.b.s[0];
    if (spanW >= 1.8) {
      for (const side of [-1, 1]) {
        const railOffset = side * (spanW * 0.5 - 0.12);
        const startPos = fl.axis === 'x'
          ? [first.b.p[0], first.topY + 0.92, first.b.p[2] + railOffset]
          : [first.b.p[0] + railOffset, first.topY + 0.92, first.b.p[2]];
        const endPos = fl.axis === 'x'
          ? [last.b.p[0], last.topY + 0.92, last.b.p[2] + railOffset]
          : [last.b.p[0] + railOffset, last.topY + 0.92, last.b.p[2]];
        if (
          pointInsideBoxes(startPos[0], startPos[1], startPos[2], aabbs, -1, 0.15) ||
          pointInsideBoxes(endPos[0], endPos[1], endPos[2], aabbs, -1, 0.15)
        ) continue;

        pushPiece({
          kind: 'seg',
          a: startPos,
          b: endPos,
          r: 0.032,
          m: 'metal',
          c: isMansion ? '#2e2b27' : '#4a5058',
          cast: true,
        });
        for (const anchor of [first, fl.steps[Math.floor(fl.steps.length / 2)], last]) {
          const px = fl.axis === 'x' ? anchor.b.p[0] : anchor.b.p[0] + railOffset;
          const pz = fl.axis === 'x' ? anchor.b.p[2] + railOffset : anchor.b.p[2];
          pushPiece({
            kind: 'cyl',
            p: [px, anchor.topY + 0.46, pz],
            s: [0.034, 0.034, 0.92],
            m: 'metal',
            c: isMansion ? '#2e2b27' : '#4a5058',
            cast: true,
          });
        }
      }
    }
  }

  // 6. Sống mái (ridge cap) cho mái prism + ống khói gạch cho Biệt thự Mansion
  for (const d of decor) {
    if (d.k !== 'prism') continue;
    const w = d.s?.[0] || 6;
    const h = d.s?.[1] || 2;
    const ry = d.r?.[1] || 0;
    pushPiece({
      kind: 'box',
      p: [d.p[0], d.p[1] + h * 0.5 + 0.06, d.p[2]],
      s: [w + 0.35, 0.16, 0.28],
      r: [0, ry, 0],
      m: 'stone',
      c: '#4e4842',
      cast: false,
    });
  }

  if (isMansion) {
    // Hai ống khói gạch cổ điển trên mái biệt thự (tọa độ trên mái y > 13m)
    for (const cz of [-10, 10]) {
      pushPiece({
        kind: 'box',
        p: [-31.5, 16.2, cz],
        s: [1.35, 3.2, 1.35],
        m: 'brick',
        c: '#7b4333',
        cast: true,
      });
      pushPiece({
        kind: 'box',
        p: [-31.5, 17.88, cz],
        s: [1.58, 0.22, 1.58],
        m: 'stone',
        c: '#b5a78f',
        cast: true,
      });
    }
    // Viền sàn đá cẩm thạch ở đại sảnh tầng 1
    pushPiece({
      kind: 'box',
      p: [-22.5, 0.015, 0],
      s: [12.5, 0.025, 11.5],
      m: 'tile',
      c: '#cfc3ae',
      cast: false,
    });
  }

  return pieces;
}

export function addArchDetails(parent, MAP) {
  const pieces = planArchDetails(MAP);
  const up = new THREE.Vector3(0, 1, 0);

  for (const item of pieces) {
    const mat = decorMaterial(item.m || 'stone', item.c || '#888888');
    let geo;
    let mesh;
    if (item.kind === 'box') {
      geo = worldUvBox(item.s[0], item.s[1], item.s[2], [2, 2], null);
      mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(item.p[0], item.p[1], item.p[2]);
      if (item.r) mesh.rotation.set(item.r[0], item.r[1], item.r[2]);
    } else if (item.kind === 'cyl') {
      geo = ensureBevelAttrs(new THREE.CylinderGeometry(item.s[0], item.s[1], item.s[2], 12, 1));
      mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(item.p[0], item.p[1], item.p[2]);
    } else if (item.kind === 'seg') {
      const a = new THREE.Vector3(...item.a);
      const b = new THREE.Vector3(...item.b);
      const len = a.distanceTo(b);
      if (len < 0.05) continue;
      geo = ensureBevelAttrs(new THREE.CylinderGeometry(item.r, item.r, len, 10, 1));
      mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(a).add(b).multiplyScalar(0.5);
      mesh.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize());
    } else {
      continue;
    }
    mesh.castShadow = !!item.cast;
    mesh.receiveShadow = true;
    parent.add(mesh);
  }
  return pieces.length;
}
