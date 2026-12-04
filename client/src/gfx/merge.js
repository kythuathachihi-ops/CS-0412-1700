// Gộp các mesh tĩnh cùng vật liệu thành một mesh để giảm draw call (CPU là nút thắt thường gặp của Three.js).
// Bỏ qua: InstancedMesh, ShaderMaterial, vật liệu trong suốt, mesh có renderOrder, và mesh đánh dấu userData.noMerge.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ensureBevelAttrs } from './geometry.js';

const REQ_ATTRS = ['position', 'normal', 'uv'];
const MERGE_ATTRS = ['position', 'normal', 'uv', 'aBevelUv', 'aBevelU', 'aBevelV'];
const _normMat = new THREE.Matrix3();
const _v = new THREE.Vector3();

function transformVec3Attr(attr, normMat) {
  if (!attr) return;
  const arr = attr.array;
  for (let i = 0; i < attr.count; i++) {
    const k = i * 3;
    _v.set(arr[k], arr[k + 1], arr[k + 2]).applyMatrix3(normMat);
    if (_v.lengthSq() > 1e-8) _v.normalize();
    arr[k] = _v.x;
    arr[k + 1] = _v.y;
    arr[k + 2] = _v.z;
  }
  attr.needsUpdate = true;
}

function slice(g, start, count) {
  const out = new THREE.BufferGeometry();
  for (const name of MERGE_ATTRS) {
    const a = g.attributes[name];
    if (!a) continue;
    const arr = a.array.slice(start * a.itemSize, (start + count) * a.itemSize);
    out.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize));
  }
  return out;
}

function mergeable(o) {
  if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || o.userData.noMerge || o.renderOrder !== 0) return false;
  const g = o.geometry;
  if (!g || !REQ_ATTRS.every((n) => g.attributes[n])) return false;
  const mats = Array.isArray(o.material) ? o.material : [o.material];
  return mats.every((m) => m && !m.isShaderMaterial && !m.transparent && !m.alphaTest && !m.isSpriteMaterial);
}

// cell: cạnh ô lưới (m). Mỗi ô một mesh gộp riêng, nên vùng ngoài tầm nhìn/ngoài vùng bóng bị bỏ qua.
export function mergeStaticMeshes(root, cell = 30) {
  root.updateMatrixWorld(true);
  const buckets = new Map();
  const box = new THREE.Box3();
  const ctr = new THREE.Vector3();
  const removed = [];
  let before = 0;
  root.traverse((o) => {
    if (!o.isMesh) return;
    before++;
    if (!mergeable(o)) return;
    const base = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    // Xoá các attribute ngoài chuẩn trước khi gộp để tránh lệch schema giữa Box/Cylinder/Extrude.
    for (const key of Object.keys(base.attributes)) {
      if (!MERGE_ATTRS.includes(key)) base.deleteAttribute(key);
    }
    ensureBevelAttrs(base);
    base.applyMatrix4(o.matrixWorld);
    _normMat.getNormalMatrix(o.matrixWorld);
    transformVec3Attr(base.attributes.aBevelU, _normMat);
    transformVec3Attr(base.attributes.aBevelV, _normMat);

    const mats = Array.isArray(o.material) ? o.material : [o.material];
    box.setFromObject(o).getCenter(ctr);
    const cellKey = `${Math.floor(ctr.x / cell)},${Math.floor(ctr.z / cell)}`;
    const parts = o.geometry.groups.length && Array.isArray(o.material)
      ? o.geometry.groups.map((gr) => ({ mat: mats[gr.materialIndex], start: gr.start, count: gr.count }))
      : [{ mat: mats[0], start: 0, count: base.attributes.position.count }];
    for (const p of parts) {
      if (!p.mat) continue;
      const key = `${p.mat.uuid}|${o.castShadow ? 1 : 0}${o.receiveShadow ? 1 : 0}|${cellKey}`;
      let b = buckets.get(key);
      if (!b) buckets.set(key, (b = { mat: p.mat, cast: o.castShadow, recv: o.receiveShadow, geos: [] }));
      b.geos.push(p.start === 0 && p.count === base.attributes.position.count ? base.clone() : slice(base, p.start, p.count));
    }
    base.dispose();
    removed.push(o);
  });
  for (const o of removed) {
    o.parent.remove(o);
    o.geometry.dispose();
  }
  for (const b of buckets.values()) {
    const geo = mergeGeometries(b.geos, false);
    for (const g of b.geos) g.dispose();
    if (!geo) continue;
    geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, b.mat);
    m.castShadow = b.cast;
    m.receiveShadow = b.recv;
    m.name = 'merged';
    root.add(m);
  }
  return { before, after: buckets.size, removed: removed.length };
}
