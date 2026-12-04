// Vẽ bản đồ chiến thuật 2D (Blueprint) cho Phòng chờ và thư viện Bản đồ.
import { deriveBombSites } from './radar.js';

function avgPoint(pts, fb) {
  if (!Array.isArray(pts) || !pts.length) return fb;
  let sx = 0; let sz = 0; let n = 0;
  for (const p of pts) {
    const x = Array.isArray(p) ? Number(p[0]) : Number(p?.x);
    const z = Array.isArray(p) ? Number(p.length >= 3 ? p[2] : p[1]) : Number(p?.z);
    if (Number.isFinite(x) && Number.isFinite(z)) { sx += x; sz += z; n++; }
  }
  return n ? { x: sx / n, z: sz / n } : fb;
}

export function drawTacticalBlueprint(canvas, mapData, options = {}) {
  if (!canvas || !mapData) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = canvas.clientWidth || canvas.width || 320;
  const h = canvas.clientHeight || canvas.height || 240;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Nền tối bảng vẽ kỹ thuật
  ctx.fillStyle = '#090e15';
  ctx.fillRect(0, 0, w, h);

  const pad = 16;
  const size = Math.max(40, Number(mapData.size) || 70);
  const half = size / 2;
  const side = Math.min(w - pad * 2, h - pad * 2);
  const ox = (w - side) / 2;
  const oy = (h - side) / 2;
  const toX = (wx) => ox + ((wx + half) / size) * side;
  const toY = (wz) => oy + ((wz + half) / size) * side;
  const scale = side / size;

  // Lưới toạ độ kỹ thuật
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
  ctx.lineWidth = 1;
  const stepM = size > 110 ? 20 : 10;
  for (let m = -half; m <= half; m += stepM) {
    const px = toX(m);
    const py = toY(m);
    ctx.beginPath();
    ctx.moveTo(px, oy);
    ctx.lineTo(px, oy + side);
    ctx.moveTo(ox, py);
    ctx.lineTo(ox + side, py);
    ctx.stroke();
  }

  // Khung biên bản đồ
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.strokeRect(ox, oy, side, side);

  // Vật cản phân tầng theo độ cao
  const boxes = Array.isArray(mapData.boxes) ? mapData.boxes : [];
  for (const b of boxes) {
    const sy = b.s[1];
    const maxY = b.p[1] + sy / 2;
    if (b.s[0] > size * 0.7 && b.s[2] > size * 0.7 && maxY <= 0.6) continue;
    const rx = toX(b.p[0] - b.s[0] / 2);
    const ry = toY(b.p[2] - b.s[2] / 2);
    const rw = Math.max(1.5, b.s[0] * scale);
    const rh = Math.max(1.5, b.s[2] * scale);
    const tall = maxY >= 2.6;
    ctx.fillStyle = tall ? 'rgba(100, 116, 139, 0.55)' : 'rgba(71, 85, 105, 0.35)';
    ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeStyle = tall ? 'rgba(203, 213, 225, 0.34)' : 'rgba(148, 163, 184, 0.2)';
    ctx.lineWidth = 0.75;
    ctx.strokeRect(rx, ry, rw, rh);
  }

  // Tuyến di chuyển gợi ý giữa 2 điểm xuất phát và Bomb Sites
  const spawns = mapData.spawns || {};
  const spA = avgPoint(spawns.A?.points, { x: 0, z: -half * 0.65 });
  const spB = avgPoint(spawns.B?.points, { x: 0, z: half * 0.65 });
  const sites = deriveBombSites(mapData);

  ctx.save();
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.28)';
  ctx.lineWidth = 1.2;
  for (const s of sites) {
    ctx.beginPath();
    ctx.moveTo(toX(spA.x), toY(spA.z));
    ctx.lineTo(toX(s.x), toY(s.z));
    ctx.lineTo(toX(spB.x), toY(spB.z));
    ctx.stroke();
  }
  ctx.restore();

  // Điểm đặt bom A / B
  for (const site of sites) {
    const sx = toX(site.x);
    const sy = toY(site.z);
    ctx.strokeStyle = site.id === 'A' ? '#fbbf24' : '#38bdf8';
    ctx.fillStyle = site.id === 'A' ? 'rgba(251, 191, 36, 0.16)' : 'rgba(56, 189, 248, 0.16)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(sx, sy, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = site.id === 'A' ? '#fde68a' : '#bae6fd';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(site.id, sx, sy + 0.5);
  }

  // Điểm xuất phát 2 phe
  const drawSpawn = (pt, col, label) => {
    const px = toX(pt.x);
    const py = toY(pt.z);
    ctx.fillStyle = col;
    ctx.strokeStyle = '#090e15';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(px, py, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(label, px, py - 8);
  };

  const cb = !!options.colorblind;
  drawSpawn(spA, cb ? '#f97316' : '#ff4b36', 'PHE CƯỚP');
  drawSpawn(spB, cb ? '#38bdf8' : '#2589ff', 'CẢNH SÁT');
}
