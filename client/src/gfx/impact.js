// Tính hướng pháp tuyến bề mặt tại điểm đạn trúng, để đặt vết đạn và tia lửa đúng hướng. Không phụ thuộc Three.js.

// boxes: danh sách AABB { minX,maxX,minY,maxY,minZ,maxZ } (cùng dạng makeBoxes). p: [x,y,z].
// Trả về [nx,ny,nz] hoặc null nếu điểm không nằm trên bề mặt nào.
export function faceNormalAt(boxes, p, eps = 0.06) {
  if (p[1] < eps && p[1] > -eps) return [0, 1, 0];
  let best = null;
  let bestD = eps;
  for (const b of boxes) {
    if (p[0] < b.minX - eps || p[0] > b.maxX + eps || p[1] < b.minY - eps || p[1] > b.maxY + eps || p[2] < b.minZ - eps || p[2] > b.maxZ + eps) continue;
    const c = [
      [Math.abs(p[0] - b.minX), [-1, 0, 0]], [Math.abs(p[0] - b.maxX), [1, 0, 0]],
      [Math.abs(p[1] - b.minY), [0, -1, 0]], [Math.abs(p[1] - b.maxY), [0, 1, 0]],
      [Math.abs(p[2] - b.minZ), [0, 0, -1]], [Math.abs(p[2] - b.maxZ), [0, 0, 1]],
    ];
    for (const [d, n] of c) {
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
  }
  return best;
}

const METAL_TAGS = new Set(['container', 'shed', 'metal', 'barrel', 'car', 'truck', 'ship', 'crane', 'steel', 'pipe']);
const WOOD_TAGS = new Set(['crate', 'wood', 'roof', 'plank', 'fence', 'boat', 'door', 'pallet', 'table']);

export function boxMaterialAt(boxes, p, eps = 0.08) {
  if (p[1] < eps && p[1] > -eps) return 'concrete';
  let best = 'concrete';
  let bestDist = Infinity;
  for (const b of boxes || []) {
    const minX = b.minX !== undefined ? b.minX : b.p[0] - b.s[0] / 2;
    const maxX = b.maxX !== undefined ? b.maxX : b.p[0] + b.s[0] / 2;
    const minY = b.minY !== undefined ? b.minY : b.p[1] - b.s[1] / 2;
    const maxY = b.maxY !== undefined ? b.maxY : b.p[1] + b.s[1] / 2;
    const minZ = b.minZ !== undefined ? b.minZ : b.p[2] - b.s[2] / 2;
    const maxZ = b.maxZ !== undefined ? b.maxZ : b.p[2] + b.s[2] / 2;
    if (p[0] < minX - eps || p[0] > maxX + eps || p[1] < minY - eps || p[1] > maxY + eps || p[2] < minZ - eps || p[2] > maxZ + eps) continue;
    const d = Math.min(
      Math.abs(p[0] - minX), Math.abs(p[0] - maxX),
      Math.abs(p[1] - minY), Math.abs(p[1] - maxY),
      Math.abs(p[2] - minZ), Math.abs(p[2] - maxZ),
    );
    if (d < bestDist) {
      bestDist = d;
      const tag = String(b.m || '').toLowerCase();
      if (METAL_TAGS.has(tag)) best = 'metal';
      else if (WOOD_TAGS.has(tag)) best = 'wood';
      else best = 'concrete';
    }
  }
  return best;
}
