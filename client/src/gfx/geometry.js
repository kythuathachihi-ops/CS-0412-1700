// Hộp có UV theo kích thước thật (mét) và thuộc tính vát cạnh theo không gian vật thể để shader giả lập bo cạnh cố định theo mét.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

// Trục cục bộ (u, v) cho 6 mặt của BoxGeometry (+x, -x, +y, -y, +z, -z).
const FACE_BASIS = [
  { ux: 0, uy: 0, uz: 1, vx: 0, vy: 1, vz: 0 }, // +x
  { ux: 0, uy: 0, uz: 1, vx: 0, vy: 1, vz: 0 }, // -x
  { ux: 1, uy: 0, uz: 0, vx: 0, vy: 0, vz: 1 }, // +y
  { ux: 1, uy: 0, uz: 0, vx: 0, vy: 0, vz: 1 }, // -y
  { ux: 1, uy: 0, uz: 0, vx: 0, vy: 1, vz: 0 }, // +z
  { ux: 1, uy: 0, uz: 0, vx: 0, vy: 1, vz: 0 }, // -z
];

// Gắn thuộc tính vát trung tính cho mesh không phải hộp (để gộp chung trong mergeStaticMeshes mà không vát nhầm).
export function ensureBevelAttrs(g) {
  const count = g.attributes.position ? g.attributes.position.count : 0;
  if (!count) return g;
  if (!g.attributes.aBevelUv) {
    const buv = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      buv[i * 4 + 2] = 999;
      buv[i * 4 + 3] = 999;
    }
    g.setAttribute('aBevelUv', new THREE.BufferAttribute(buv, 4));
  }
  if (!g.attributes.aBevelU) {
    const bu = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) bu[i * 3] = 1;
    g.setAttribute('aBevelU', new THREE.BufferAttribute(bu, 3));
  }
  if (!g.attributes.aBevelV) {
    const bv = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) bv[i * 3 + 1] = 1;
    g.setAttribute('aBevelV', new THREE.BufferAttribute(bv, 3));
  }
  return g;
}

// Thứ tự mặt của BoxGeometry: +x, -x, +y, -y, +z, -z. Mỗi mặt 4 đỉnh.
export function worldUvBox(w, h, d, tiles = [2, 2], tilesPerFace = null) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const pos = g.attributes.position;
  const faceDims = [
    [d, h], [d, h], // ±x: rộng theo z
    [w, d], [w, d], // ±y
    [w, h], [w, h], // ±z
  ];
  const buv = new Float32Array(pos.count * 4);
  const bu = new Float32Array(pos.count * 3);
  const bv = new Float32Array(pos.count * 3);

  for (let f = 0; f < 6; f++) {
    const t = tilesPerFace ? tilesPerFace[f] : tiles;
    const fw = faceDims[f][0];
    const fh = faceDims[f][1];
    const su = fw / t[0];
    const sv = fh / t[1];
    const halfU = fw * 0.5;
    const halfV = fh * 0.5;
    const basis = FACE_BASIS[f];
    for (let i = 0; i < 4; i++) {
      const k = f * 4 + i;
      uv.setXY(k, uv.getX(k) * su, uv.getY(k) * sv);
      const px = pos.getX(k);
      const py = pos.getY(k);
      const pz = pos.getZ(k);
      buv[k * 4] = px * basis.ux + py * basis.uy + pz * basis.uz;
      buv[k * 4 + 1] = px * basis.vx + py * basis.vy + pz * basis.vz;
      buv[k * 4 + 2] = halfU;
      buv[k * 4 + 3] = halfV;
      bu[k * 3] = basis.ux;
      bu[k * 3 + 1] = basis.uy;
      bu[k * 3 + 2] = basis.uz;
      bv[k * 3] = basis.vx;
      bv[k * 3 + 1] = basis.vy;
      bv[k * 3 + 2] = basis.vz;
    }
  }
  uv.needsUpdate = true;
  g.setAttribute('aBevelUv', new THREE.BufferAttribute(buv, 4));
  g.setAttribute('aBevelU', new THREE.BufferAttribute(bu, 3));
  g.setAttribute('aBevelV', new THREE.BufferAttribute(bv, 3));
  return g;
}

// Hộp bo cạnh thật theo hình học (dùng cho thùng, rào chắn, vật che chắn cận cảnh) với UV theo mét.
export function roundedWorldBox(w, h, d, radius = 0.032, segments = 2, tiles = [2, 2]) {
  const r = Math.max(0.008, Math.min(radius, w * 0.22, h * 0.22, d * 0.22));
  const g = new RoundedBoxGeometry(w, h, d, segments, r);
  const pos = g.attributes.position;
  const nor = g.attributes.normal;
  const uv = g.attributes.uv;
  const tx = Math.max(0.25, tiles[0] || 2);
  const ty = Math.max(0.25, tiles[1] || 2);
  for (let i = 0; i < pos.count; i++) {
    const ax = Math.abs(nor.getX(i));
    const ay = Math.abs(nor.getY(i));
    const az = Math.abs(nor.getZ(i));
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    if (ax >= ay && ax >= az) {
      uv.setXY(i, (z + d * 0.5) / tx, (y + h * 0.5) / ty);
    } else if (ay >= az) {
      uv.setXY(i, (x + w * 0.5) / tx, (z + d * 0.5) / ty);
    } else {
      uv.setXY(i, (x + w * 0.5) / tx, (y + h * 0.5) / ty);
    }
  }
  uv.needsUpdate = true;
  return ensureBevelAttrs(g);
}

// Mặt phẳng có UV theo mét (cho sàn, decal lớn).
export function worldUvPlane(w, h, tile = 2) {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / tile, (uv.getY(i) * h) / tile);
  uv.needsUpdate = true;
  return ensureBevelAttrs(g);
}
