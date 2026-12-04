// Dựng nhân vật nữ nhân viên HCH trong tòa nhà Phố Công Nghệ bằng Three.js + CanvasTexture.
// Tạo hình cân đối nữ tính: đồng phục áo thun polo xanh dương logo HCH, váy ngắn xếp ly, giày cao gót thanh lịch, đôi chân dài thon, khuôn mặt & mái tóc đa dạng.
import * as THREE from 'three';
import { makeCanvas } from './textures.js';
import { sculptedLimb, sculptedEllipsoid, curvedArc, tubePath, lathe, rbox } from './shapes.js';

function makePoloFabricTexture(poloHex = '#1467df') {
  const c = makeCanvas(512, 512);
  const g = c.getContext('2d');
  g.fillStyle = poloHex;
  g.fillRect(0, 0, 512, 512);

  // Sớ vải thun cá sấu mịn + chuyển sáng nhẹ ở phần eo/ngực
  const shade = g.createLinearGradient(0, 0, 0, 512);
  shade.addColorStop(0, 'rgba(255,255,255,0.12)');
  shade.addColorStop(0.45, 'rgba(255,255,255,0.03)');
  shade.addColorStop(1, 'rgba(0,0,0,0.16)');
  g.fillStyle = shade;
  g.fillRect(0, 0, 512, 512);

  g.fillStyle = 'rgba(255,255,255,0.035)';
  for (let y = 0; y < 512; y += 6) {
    for (let x = (y % 12 === 0 ? 0 : 3); x < 512; x += 6) {
      g.fillRect(x, y, 2, 2);
    }
  }

  // Nẹp cổ chữ V trắng tinh tế ở chính giữa mặt trước (u ≈ 0.50 -> x = 256)
  g.fillStyle = '#f2f6fb';
  g.fillRect(246, 16, 20, 118);
  g.strokeStyle = 'rgba(10,36,88,0.35)';
  g.lineWidth = 2;
  g.strokeRect(246, 16, 20, 118);
  for (const by of [44, 78, 108]) {
    g.fillStyle = '#d5e0ee';
    g.beginPath();
    g.arc(256, by, 4, 0, Math.PI * 2);
    g.fill();
  }

  // Logo chữ HCH màu trắng viền xanh nhạt trên ngực trái (u ≈ 0.57 -> chếch nhẹ sang trái ngực khi nhìn thẳng)
  g.fillStyle = '#ffffff';
  g.font = 'bold 24px Arial, sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('HCH', 298, 140);
  g.fillStyle = '#9cd3ff';
  g.fillRect(276, 155, 44, 4);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  return tex;
}

function makeSkirtTexture(skirtHex = '#172338') {
  const c = makeCanvas(256, 256);
  const g = c.getContext('2d');
  g.fillStyle = skirtHex;
  g.fillRect(0, 0, 256, 256);

  // Sọc chéo dệt vải công sở & 2 đường kẻ trắng thể thao tinh tế sát gấu váy ngắn
  g.strokeStyle = 'rgba(255,255,255,0.04)';
  g.lineWidth = 2;
  for (let i = -256; i < 512; i += 8) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i + 256, 256);
    g.stroke();
  }
  // Bóng dọc theo nếp ly
  for (let x = 0; x < 256; x += 16) {
    g.fillStyle = 'rgba(0,0,0,0.22)';
    g.fillRect(x, 42, 5, 214);
  }
  // Đường viền trắng mảnh sát gấu váy (trên bản đồ UV bottom v ≈ 0 -> y gần 256)
  g.fillStyle = 'rgba(235, 242, 252, 0.85)';
  g.fillRect(0, 232, 256, 5);
  g.fillRect(0, 242, 256, 3);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  return tex;
}

function makeFaceTexture(skinHex = '#f5cab2', lipHex = '#d96975', eyeHex = '#2a1b16') {
  const c = makeCanvas(512, 512);
  const g = c.getContext('2d');
  g.fillStyle = skinHex;
  g.fillRect(0, 0, 512, 512);

  // Má hồng phấn nhẹ tự nhiên
  for (const cx of [136, 376]) {
    const blush = g.createRadialGradient(cx, 294, 4, cx, 294, 52);
    blush.addColorStop(0, 'rgba(242, 126, 128, 0.34)');
    blush.addColorStop(1, 'rgba(242, 126, 128, 0)');
    g.fillStyle = blush;
    g.beginPath();
    g.arc(cx, 294, 52, 0, Math.PI * 2);
    g.fill();
  }

  // Sống mũi thanh tú
  const noseShade = g.createLinearGradient(244, 232, 268, 232);
  noseShade.addColorStop(0, 'rgba(180,120,98,0)');
  noseShade.addColorStop(0.5, 'rgba(180,115,92,0.16)');
  noseShade.addColorStop(1, 'rgba(180,120,98,0)');
  g.fillStyle = noseShade;
  g.fillRect(244, 232, 24, 78);
  g.fillStyle = 'rgba(195,128,105,0.28)';
  g.beginPath();
  g.ellipse(256, 308, 11, 5, 0, 0, Math.PI * 2);
  g.fill();

  // Chân mày cong dịu dàng + đôi mắt to long lanh có mi & điểm sáng
  for (const side of [-1, 1]) {
    const ex = 256 + side * 82;
    const ey = 236;

    // Lông mày
    g.strokeStyle = '#291c18';
    g.lineWidth = 5.4;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(ex - side * 32, 196);
    g.quadraticCurveTo(ex + side * 2, 182, ex + side * 36, 198);
    g.stroke();

    // Lòng trắng mắt
    g.fillStyle = '#fcfdff';
    g.beginPath();
    g.ellipse(ex, ey, 30, 16, side * -0.05, 0, Math.PI * 2);
    g.fill();

    // Mống mắt
    g.fillStyle = eyeHex;
    g.beginPath();
    g.arc(ex, ey + 0.5, 14.5, 0, Math.PI * 2);
    g.fill();

    // Con ngươi đậm & 2 đốm sáng long lanh
    g.fillStyle = '#0c090a';
    g.beginPath();
    g.arc(ex, ey + 1, 7, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(ex - 5, ey - 5, 4.2, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.arc(ex + 4.5, ey + 4, 2.0, 0, Math.PI * 2);
    g.fill();

    // Đường kẻ eyeliner cong nhẹ ở đuôi mắt
    g.strokeStyle = '#181113';
    g.lineWidth = 5.5;
    g.beginPath();
    g.moveTo(ex - side * 32, ey + 2);
    g.quadraticCurveTo(ex, ey - 19, ex + side * 35, ey - 3);
    g.stroke();
  }

  // Đôi môi mỉm cười tươi tắn
  g.fillStyle = lipHex;
  g.beginPath();
  g.moveTo(206, 360);
  g.quadraticCurveTo(234, 348, 256, 354);
  g.quadraticCurveTo(278, 348, 306, 360);
  g.quadraticCurveTo(256, 386, 206, 360);
  g.closePath();
  g.fill();

  g.strokeStyle = 'rgba(135,44,56,0.45)';
  g.lineWidth = 2.4;
  g.beginPath();
  g.moveTo(210, 360);
  g.quadraticCurveTo(256, 370, 302, 360);
  g.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeBadgeTexture() {
  const c = makeCanvas(128, 160);
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 128, 160);
  g.fillStyle = '#1467df';
  g.fillRect(0, 0, 128, 38);
  g.fillStyle = '#ffffff';
  g.font = 'bold 20px Arial, sans-serif';
  g.textAlign = 'center';
  g.fillText('HCH', 64, 26);
  g.fillStyle = '#b9d8f4';
  g.fillRect(36, 52, 56, 62);
  g.fillStyle = '#1d2b3a';
  g.fillRect(22, 126, 84, 8);
  g.fillRect(32, 140, 64, 6);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFemaleTorsoGeo() {
  // Cylinder mở nắp nhẹ được điêu khắc chuẩn tỷ lệ eo thon - hông nở - ngực tự nhiên - vai mảnh
  const h = 0.44; // y từ 0.94 -> 1.38
  const g = new THREE.CylinderGeometry(1, 1, h, 36, 18, false);
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x0 = pos.getX(i);
    const y0 = pos.getY(i);
    const z0 = pos.getZ(i);
    const t = Math.min(1, Math.max(0, y0 / h + 0.5)); // 0 = gấu eo 0.94, 1 = cổ 1.38
    const r0 = Math.hypot(x0, z0);
    if (r0 < 1e-5) {
      // Nắp trên/dưới kín gọn
      pos.setY(i, y0);
      continue;
    }
    const nx = x0 / r0;
    const nz = z0 / r0;
    const ang = Math.atan2(nx, nz); // 0 = chính diện +Z

    // Bề ngang & bề dày cơ bản theo đường cong t:
    // t=0.04 (eo 0.96): rx=0.112, rz=0.085
    // t=0.60 (ngực 1.20): rx=0.140, rz=0.102
    // t=0.88 (vai 1.33): rx=0.162, rz=0.092
    // t=1.00 (cổ áo 1.38): rx=0.058, rz=0.056
    let rx;
    let rz;
    if (t < 0.14) {
      const k = t / 0.14;
      rx = THREE.MathUtils.lerp(0.118, 0.112, k);
      rz = THREE.MathUtils.lerp(0.090, 0.084, k);
    } else if (t < 0.62) {
      const k = Math.sin(((t - 0.14) / 0.48) * (Math.PI * 0.5));
      rx = THREE.MathUtils.lerp(0.112, 0.142, k);
      rz = THREE.MathUtils.lerp(0.084, 0.104, k);
    } else if (t < 0.89) {
      const k = (t - 0.62) / 0.27;
      rx = THREE.MathUtils.lerp(0.142, 0.162, Math.sin(k * Math.PI * 0.5));
      rz = THREE.MathUtils.lerp(0.104, 0.092, k);
    } else {
      const k = (t - 0.89) / 0.11;
      const smooth = k * k * (3 - 2 * k);
      rx = THREE.MathUtils.lerp(0.162, 0.056, smooth);
      rz = THREE.MathUtils.lerp(0.092, 0.054, smooth);
    }

    // Tạo đường nét ngực mềm mại tự nhiên phía trước (+Z) quanh t ∈ [0.38, 0.82]
    let bustPush = 0;
    if (nz > 0.08 && t > 0.36 && t < 0.84) {
      const yt = Math.exp(-Math.pow((t - 0.59) / 0.135, 2));
      const leftCup = Math.exp(-Math.pow((nx - 0.40) / 0.32, 2));
      const rightCup = Math.exp(-Math.pow((nx + 0.40) / 0.32, 2));
      bustPush = 0.040 * yt * (leftCup + rightCup) * Math.min(1, nz * 1.4);
    }

    // Lưng hõm nhẹ ở thắt lưng (-Z)
    let backCurve = 0;
    if (nz < -0.2 && t < 0.5) {
      backCurve = 0.012 * Math.exp(-Math.pow((t - 0.20) / 0.16, 2)) * (-nz);
    }

    const px = nx * rx;
    const pz = nz * rz + bustPush + backCurve;
    pos.setXYZ(i, px, y0, pz);

    // Gán UV chuẩn mặt trước vào chính giữa canvas (x=256)
    if (uv) {
      const u = (ang / (Math.PI * 2) + 0.5) % 1;
      uv.setXY(i, u, t);
    }
  }
  pos.needsUpdate = true;
  if (uv) uv.needsUpdate = true;
  g.computeVertexNormals();
  g.translate(0, 1.16, 0);
  return g;
}

function makeMiniSkirtGeo() {
  // Váy ngắn chữ A xếp ly ôm gọn eo (0.96m) -> phồng qua hông (0.83m) -> gấu váy ngắn (0.61m)
  const h = 0.36; // 0.61 -> 0.97
  const g = new THREE.CylinderGeometry(1, 1, h, 40, 12, false);
  const pos = g.attributes.position;
  const uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x0 = pos.getX(i);
    const y0 = pos.getY(i);
    const z0 = pos.getZ(i);
    const t = Math.min(1, Math.max(0, y0 / h + 0.5)); // 0 = gấu váy 0.61m, 1 = cạp váy 0.97m
    const r0 = Math.hypot(x0, z0);
    if (r0 < 1e-5) {
      pos.setY(i, y0);
      continue;
    }
    const nx = x0 / r0;
    const nz = z0 / r0;
    const ang = Math.atan2(nx, nz);

    // Độ rộng hình elip tôn dáng hông nữ
    const baseRx = THREE.MathUtils.lerp(0.194, 0.114, Math.pow(t, 1.18));
    const baseRz = THREE.MathUtils.lerp(0.156, 0.088, Math.pow(t, 1.15));

    // Độ cong phần hông sau (-Z)
    const hipBack = nz < 0 ? Math.exp(-Math.pow((t - 0.52) / 0.28, 2)) * (-nz) * 0.018 : 0;

    // Nếp xếp ly dịu dàng dần về phía gấu váy
    const pleat = Math.cos(ang * 16) * 0.0085 * (1 - t * 0.85);
    const rx = baseRx + pleat;
    const rz = baseRz + pleat * 0.85;
    pos.setXYZ(i, nx * rx, y0, nz * rz - hipBack);
    if (uv) {
      uv.setXY(i, (ang / (Math.PI * 2) + 0.5) * 2, t);
    }
  }
  pos.needsUpdate = true;
  if (uv) uv.needsUpdate = true;
  g.computeVertexNormals();
  g.translate(0, 0.79, 0);
  return g;
}

function makeFemLegGeo(a, b, isLeft = true) {
  return sculptedLimb(a, b, (t, ang) => {
    // t=0 cổ chân -> t=0.27 bắp chân thon -> t=0.47 đầu gối -> t=0.76 đùi -> t=1 trên đùi trong váy
    let r;
    if (t < 0.09) r = THREE.MathUtils.lerp(0.030, 0.034, t / 0.09);
    else if (t < 0.28) r = THREE.MathUtils.lerp(0.034, 0.048, Math.sin(((t - 0.09) / 0.19) * Math.PI * 0.5));
    else if (t < 0.46) r = THREE.MathUtils.lerp(0.048, 0.041, (t - 0.28) / 0.18);
    else if (t < 0.78) r = THREE.MathUtils.lerp(0.041, 0.066, Math.sin(((t - 0.46) / 0.32) * Math.PI * 0.5));
    else r = THREE.MathUtils.lerp(0.066, 0.074, (t - 0.78) / 0.22);

    // Đường cong bắp chân phía sau & đường nét đùi tự nhiên
    const nz = Math.cos(ang);
    if (t > 0.14 && t < 0.40 && nz < 0) {
      r += 0.005 * (-nz) * Math.sin(((t - 0.14) / 0.26) * Math.PI);
    }
    if (t > 0.55 && nz > 0) {
      r += 0.004 * nz * Math.sin(((t - 0.55) / 0.45) * Math.PI);
    }
    return r * (isLeft ? 1 : 1);
  }, 20, 14, 1.05);
}

function makeFemArmGeo(a, b, upper = true) {
  return sculptedLimb(a, b, (t) => {
    if (upper) {
      // Vai mảnh (0.035) -> giữa bắp tay (0.032) -> khuỷu tay (0.027)
      return THREE.MathUtils.lerp(0.036, 0.027, t);
    }
    // Khuỷu tay (0.028) -> cẳng tay (0.029) -> cổ tay thanh mảnh (0.020)
    if (t < 0.24) return THREE.MathUtils.lerp(0.027, 0.029, t / 0.24);
    return THREE.MathUtils.lerp(0.029, 0.020, (t - 0.24) / 0.76);
  }, 14, 8, 0.96);
}

function makeShoeGroup(shoeMat, skinMat, ownedGeos) {
  const g = new THREE.Group();
  // Thân giày cao gót mũi nhọn thanh thoát (pivot tại mũi/đế y=0)
  const upperGeo = sculptedEllipsoid(0.038, 0.024, 0.105, (v) => {
    if (v.z > 0.03) {
      const k = (v.z - 0.03) / 0.075;
      v.x *= 1 - k * 0.46;
      v.y *= 1 - k * 0.42;
    }
    if (v.y < -0.004) v.y = -0.004;
  }, 0, 0.032, 0.044, 18, 12);
  upperGeo.rotateX(0.18);
  const upper = new THREE.Mesh(upperGeo, shoeMat);
  upper.castShadow = true;

  // Phần mu bàn chân hở tinh tế của giày pump
  const footTopGeo = sculptedEllipsoid(0.031, 0.017, 0.062, (v) => {
    if (v.y < 0) v.y *= 0.4;
  }, 0, 0.048, 0.032, 14, 10);
  footTopGeo.rotateX(0.22);
  const footTop = new THREE.Mesh(footTopGeo, skinMat);

  // Gót cao 5.8cm mảnh thanh lịch
  const heelGeo = new THREE.CylinderGeometry(0.013, 0.0085, 0.058, 12);
  heelGeo.translate(0, 0.029, -0.044);
  const heel = new THREE.Mesh(heelGeo, shoeMat);
  heel.castShadow = true;

  // Quai mảnh ôm cổ chân
  const strapGeo = new THREE.TorusGeometry(0.033, 0.0045, 8, 18);
  strapGeo.rotateX(Math.PI / 2);
  strapGeo.translate(0, 0.072, -0.034);
  const strap = new THREE.Mesh(strapGeo, shoeMat);

  ownedGeos.push(upperGeo, footTopGeo, heelGeo, strapGeo);
  g.add(upper, footTop, heel, strap);
  return g;
}

function makeHeadGeo() {
  // Khuôn mặt nữ V-line thanh tú, UV chiếu thẳng lên nửa trước (+Z) để mắt/mũi/môi sắc nét cân đối
  return sculptedEllipsoid(0.086, 0.110, 0.095, (v) => {
    if (v.y < 0) {
      const k = Math.min(1, -v.y / 0.110);
      v.x *= 1 - k * 0.40;
      v.z *= 1 - k * 0.25;
      if (v.z > 0) v.z += k * 0.006; // cằm thon nhẹ
    }
    if (v.z > 0.02 && Math.abs(v.y) < 0.04) {
      // Đôi má đầy đặn nhẹ nhàng
      v.z += 0.004 * Math.exp(-Math.pow((Math.abs(v.x) - 0.045) / 0.03, 2));
    }
  }, 0, 0, 0, 32, 24, (v) => {
    if (v.z > 0.01) {
      const u = THREE.MathUtils.clamp(0.5 + v.x / 0.175, 0.04, 0.96);
      const vv = THREE.MathUtils.clamp(0.5 + v.y / 0.225, 0.04, 0.96);
      return [u, vv];
    }
    // Nửa sau dùng góc màu da đồng nhất
    return [0.04, 0.04];
  });
}

function buildHairGroup(style, hairMat, accentMat, ownedGeos) {
  const g = new THREE.Group();

  // Mũ tóc ôm trọn đỉnh đầu & sau gáy
  const crownGeo = sculptedEllipsoid(0.094, 0.116, 0.104, (v) => {
    if (v.z > 0.03 && v.y < 0.05) {
      // Cắt phần trán để không che mắt/khuôn mặt
      v.z = Math.min(v.z, 0.028);
    }
    if (v.y < -0.05 && v.z > -0.02) {
      v.y = -0.05;
    }
  }, 0, 0.012, -0.009, 26, 20);
  const crown = new THREE.Mesh(crownGeo, hairMat);
  crown.castShadow = true;
  ownedGeos.push(crownGeo);
  g.add(crown);

  // Mái thưa / mái chéo mềm mại ôm trán
  for (const [sx, tilt] of [[-0.032, 0.18], [0.036, -0.22]]) {
    const bangGeo = sculptedEllipsoid(0.044, 0.028, 0.026, (v) => {
      if (v.y < 0) v.z += -v.y * 0.15;
    }, sx, 0.068, 0.072, 14, 10);
    bangGeo.rotateZ(tilt);
    const bang = new THREE.Mesh(bangGeo, hairMat);
    ownedGeos.push(bangGeo);
    g.add(bang);
  }

  // Hai lọn tóc mai mềm ôm hai bên má/thái dương
  for (const sx of [-1, 1]) {
    const lockPts = [
      [sx * 0.076, 0.045, 0.038],
      [sx * 0.092, -0.02, 0.036],
      [sx * 0.088, -0.10, 0.024],
      [sx * 0.072, -0.17, 0.008],
    ];
    const lockGeo = tubePath(lockPts, 0.015, 14, 8, false);
    const lock = new THREE.Mesh(lockGeo, hairMat);
    lock.castShadow = true;
    ownedGeos.push(lockGeo);
    g.add(lock);
  }

  if (style === 'ponytail') {
    // Dây cột tóc xanh dương HCH
    const tieGeo = new THREE.TorusGeometry(0.024, 0.009, 8, 16);
    tieGeo.rotateX(Math.PI / 2);
    tieGeo.translate(0, 0.052, -0.108);
    const tie = new THREE.Mesh(tieGeo, accentMat);
    ownedGeos.push(tieGeo);
    g.add(tie);

    // Đuôi ngựa bồng bềnh rủ dài sau lưng
    const tailGeo = sculptedLimb([0, 0.052, -0.112], [0, -0.34, -0.155], (t) => {
      if (t < 0.25) return THREE.MathUtils.lerp(0.022, 0.046, t / 0.25);
      return THREE.MathUtils.lerp(0.046, 0.010, Math.pow((t - 0.25) / 0.75, 0.85));
    }, 14, 10, 1.1);
    const tail = new THREE.Mesh(tailGeo, hairMat);
    tail.castShadow = true;
    ownedGeos.push(tailGeo);
    g.add(tail);
  } else if (style === 'bob') {
    // Tóc bob ngang vai uốn cúp thanh lịch phía sau gáy (-Z)
    const bobGeo = curvedArc(0.098, 0.096, 0.165, 0.034, -Math.PI * 0.56, Math.PI * 1.12, 22, 0, -0.055, -0.015, 0.10);
    const bob = new THREE.Mesh(bobGeo, hairMat);
    bob.castShadow = true;
    ownedGeos.push(bobGeo);
    g.add(bob);
  } else {
    // Tóc dài suôn mượt ngang lưng (-Z)
    const backSheet = curvedArc(0.102, 0.092, 0.34, 0.036, -Math.PI * 0.54, Math.PI * 1.08, 24, 0, -0.145, -0.025, 0.12);
    const sheetMesh = new THREE.Mesh(backSheet, hairMat);
    sheetMesh.castShadow = true;
    ownedGeos.push(backSheet);
    g.add(sheetMesh);
  }
  return g;
}

export function buildHchStaff(parent, d = {}) {
  const root = new THREE.Group();
  const pos = Array.isArray(d.p) ? d.p : [0, 0, 0];
  root.position.set(pos[0], pos[1], pos[2]);
  if (Array.isArray(d.r)) root.rotation.set(d.r[0] || 0, d.r[1] || 0, d.r[2] || 0);
  else if (typeof d.ry === 'number') root.rotation.y = d.ry;

  const ownedTexs = [];
  const ownedMats = [];
  const ownedGeos = [];

  const poloHex = d.polo || '#1467df';
  const skirtHex = d.skirt || '#182438';
  const skinHex = d.skin || '#f4c8af';
  const hairHex = d.hair || '#181316';
  const hairStyle = d.hairStyle || 'long';
  const pose = d.pose || 'welcome';

  const poloTex = makePoloFabricTexture(poloHex);
  const skirtTex = makeSkirtTexture(skirtHex);
  const faceTex = makeFaceTexture(skinHex, d.lip || '#d96975', '#2a1a15');
  const badgeTex = makeBadgeTexture();
  ownedTexs.push(poloTex, skirtTex, faceTex, badgeTex);

  const skinMat = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.56, metalness: 0.02 });
  const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.54, metalness: 0.02 });
  const poloMat = new THREE.MeshStandardMaterial({ map: poloTex, roughness: 0.78, metalness: 0.02 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.72, metalness: 0.02 });
  const skirtMat = new THREE.MeshStandardMaterial({ map: skirtTex, roughness: 0.82, metalness: 0.04, side: THREE.DoubleSide });
  const shoeMat = new THREE.MeshStandardMaterial({ color: d.shoe || '#17191e', roughness: 0.22, metalness: 0.16 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.34, metalness: 0.12 });
  const beltMetalMat = new THREE.MeshStandardMaterial({ color: 0xd8dfe8, roughness: 0.22, metalness: 0.86 });
  const badgeMat = new THREE.MeshStandardMaterial({ map: badgeTex, roughness: 0.35, metalness: 0.08 });
  const tabletBodyMat = new THREE.MeshStandardMaterial({ color: 0x222830, roughness: 0.3, metalness: 0.75 });
  const tabletScreenMat = new THREE.MeshBasicMaterial({ color: 0x62c4ff });
  ownedMats.push(skinMat, faceMat, poloMat, trimMat, skirtMat, shoeMat, hairMat, beltMetalMat, badgeMat, tabletBodyMat, tabletScreenMat);

  // 1. Đôi chân dài thon & giày cao gót (chạm sát mặt sàn y = 0)
  const strideZ = pose === 'casual' ? 0.045 : 0;
  const legDefs = [
    { hipX: -0.080, footX: -0.072, footZ: strideZ, yaw: 0.09, left: true },
    { hipX: 0.080, footX: 0.072, footZ: -strideZ * 0.6, yaw: -0.07, left: false },
  ];
  for (const ld of legDefs) {
    const legGeo = makeFemLegGeo([ld.footX, 0.056, ld.footZ - 0.006], [ld.hipX, 0.88, 0.002], ld.left);
    const legMesh = new THREE.Mesh(legGeo, skinMat);
    legMesh.castShadow = true;
    legMesh.receiveShadow = true;
    ownedGeos.push(legGeo);
    root.add(legMesh);

    const shoe = makeShoeGroup(shoeMat, skinMat, ownedGeos);
    shoe.position.set(ld.footX, 0, ld.footZ);
    shoe.rotation.y = ld.yaw;
    root.add(shoe);
  }

  // 2. Váy ngắn xếp ly chữ A (0.61m -> 0.97m) + thắt lưng tinh tế
  const skirtGeo = makeMiniSkirtGeo();
  const skirtMesh = new THREE.Mesh(skirtGeo, skirtMat);
  skirtMesh.castShadow = true;
  skirtMesh.receiveShadow = true;
  ownedGeos.push(skirtGeo);
  root.add(skirtMesh);

  const briefCapGeo = new THREE.CylinderGeometry(0.155, 0.140, 0.08, 16);
  briefCapGeo.scale(1.05, 1, 0.85);
  briefCapGeo.translate(0, 0.72, 0);
  const briefMesh = new THREE.Mesh(briefCapGeo, shoeMat);
  ownedGeos.push(briefCapGeo);
  root.add(briefMesh);

  const beltGeo = new THREE.TorusGeometry(0.113, 0.012, 8, 28);
  beltGeo.rotateX(Math.PI / 2);
  beltGeo.scale(1.0, 1, 0.78);
  beltGeo.translate(0, 0.955, 0);
  const beltMesh = new THREE.Mesh(beltGeo, shoeMat);
  const buckleGeo = rbox(0.032, 0.022, 0.012, 0.003, 0, 0.955, 0.091);
  ownedGeos.push(beltGeo, buckleGeo);
  root.add(beltMesh, new THREE.Mesh(buckleGeo, beltMetalMat));

  // Nhóm phần thân trên (thở & nghiêng đầu tự nhiên theo nhịp animate)
  const upperPivot = new THREE.Group();
  upperPivot.position.set(0, 0.95, 0);
  root.add(upperPivot);

  // Offset về cục bộ của upperPivot (trừ 0.95)
  const torsoGeo = makeFemaleTorsoGeo();
  torsoGeo.translate(0, -0.95, 0);
  const torsoMesh = new THREE.Mesh(torsoGeo, poloMat);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  ownedGeos.push(torsoGeo);
  upperPivot.add(torsoMesh);

  // Cổ áo polo trắng thanh lịch
  const collarGeo = curvedArc(0.064, 0.062, 0.036, 0.014, -Math.PI * 0.85, Math.PI * 1.70, 20, 0, 1.375 - 0.95, -0.002, 0.14);
  const collarMesh = new THREE.Mesh(collarGeo, trimMat);
  collarMesh.castShadow = true;
  ownedGeos.push(collarGeo);
  upperPivot.add(collarMesh);

  // Dây đeo thẻ nhân viên HCH
  const lanyardGeo = tubePath([
    [-0.044, 1.38 - 0.95, 0.02],
    [-0.034, 1.24 - 0.95, 0.098],
    [0, 1.145 - 0.95, 0.118],
    [0.034, 1.24 - 0.95, 0.098],
    [0.044, 1.38 - 0.95, 0.02],
  ], 0.0038, 16, 6, false);
  const badgeCardGeo = rbox(0.046, 0.062, 0.006, 0.002, 0, 1.11 - 0.95, 0.120);
  ownedGeos.push(lanyardGeo, badgeCardGeo);
  upperPivot.add(new THREE.Mesh(lanyardGeo, poloMat), new THREE.Mesh(badgeCardGeo, badgeMat));

  // Hai bên tay áo thun ngắn xanh dương viền trắng + cánh tay thon + dáng đứng đa dạng
  const armPoses = {
    welcome: {
      l: { sh: [-0.158, 0.355, -0.005], el: [-0.185, 0.175, 0.038], wr: [-0.045, 0.065, 0.155] },
      r: { sh: [0.158, 0.355, -0.005], el: [0.185, 0.175, 0.038], wr: [0.045, 0.060, 0.148] },
    },
    tablet: {
      l: { sh: [-0.158, 0.355, -0.005], el: [-0.185, 0.180, 0.045], wr: [-0.095, 0.175, 0.215] },
      r: { sh: [0.158, 0.355, -0.005], el: [0.205, 0.165, 0.005], wr: [0.185, -0.02, 0.055] },
    },
    present: {
      l: { sh: [-0.158, 0.355, -0.005], el: [-0.195, 0.170, 0.015], wr: [-0.170, -0.01, 0.065] },
      r: { sh: [0.158, 0.355, -0.005], el: [0.235, 0.220, 0.115], wr: [0.265, 0.265, 0.290] },
    },
  };
  const cfg = armPoses[pose] || armPoses.welcome;

  for (const [sideKey, sideSign] of [['l', -1], ['r', 1]]) {
    const ap = cfg[sideKey];
    const dirVec = new THREE.Vector3(ap.el[0] - ap.sh[0], ap.el[1] - ap.sh[1], ap.el[2] - ap.sh[2]).normalize();
    const sleeveEnd = [ap.sh[0] + dirVec.x * 0.115, ap.sh[1] + dirVec.y * 0.115, ap.sh[2] + dirVec.z * 0.115];

    // Tay áo thun xanh dương + viền trắng cổ tay áo
    const sleeveGeo = sculptedLimb(ap.sh, sleeveEnd, (t) => THREE.MathUtils.lerp(0.046, 0.042, t), 14, 4);
    const cuffStart = [ap.sh[0] + dirVec.x * 0.098, ap.sh[1] + dirVec.y * 0.098, ap.sh[2] + dirVec.z * 0.098];
    const cuffEnd = [ap.sh[0] + dirVec.x * 0.118, ap.sh[1] + dirVec.y * 0.118, ap.sh[2] + dirVec.z * 0.118];
    const cuffGeo = sculptedLimb(cuffStart, cuffEnd, () => 0.0435, 14, 2);

    const upperArmGeo = makeFemArmGeo(ap.sh, ap.el, true);
    const foreArmGeo = makeFemArmGeo(ap.el, ap.wr, false);
    const handGeo = sculptedEllipsoid(0.018, 0.032, 0.012, (v) => {
      if (v.y < 0) v.x *= 0.72;
    }, ap.wr[0], ap.wr[1] - 0.015, ap.wr[2] + 0.006, 10, 8);
    handGeo.rotateX(0.35);

    const sleeveM = new THREE.Mesh(sleeveGeo, poloMat);
    const cuffM = new THREE.Mesh(cuffGeo, trimMat);
    const uArmM = new THREE.Mesh(upperArmGeo, skinMat);
    const fArmM = new THREE.Mesh(foreArmGeo, skinMat);
    const handM = new THREE.Mesh(handGeo, skinMat);
    sleeveM.castShadow = uArmM.castShadow = fArmM.castShadow = true;
    ownedGeos.push(sleeveGeo, cuffGeo, upperArmGeo, foreArmGeo, handGeo);
    upperPivot.add(sleeveM, cuffM, uArmM, fArmM, handM);
  }

  // Nếu tư thế cầm máy tính bảng: thêm tablet mỏng màn hình sáng trên tay trái
  if (pose === 'tablet') {
    const tabGroup = new THREE.Group();
    tabGroup.position.set(-0.065, 0.215, 0.235);
    tabGroup.rotation.set(-0.62, 0.22, 0.12);
    const tbGeo = rbox(0.17, 0.23, 0.010, 0.004);
    const tsGeo = new THREE.PlaneGeometry(0.145, 0.198);
    tsGeo.translate(0, 0, 0.006);
    ownedGeos.push(tbGeo, tsGeo);
    tabGroup.add(new THREE.Mesh(tbGeo, tabletBodyMat), new THREE.Mesh(tsGeo, tabletScreenMat));
    upperPivot.add(tabGroup);
  }

  // 3. Cổ & Đầu + Khuôn mặt thanh tú + Tóc
  const neckGeo = sculptedLimb([0, 1.36 - 0.95, -0.004], [0, 1.48 - 0.95, 0.004], (t) => THREE.MathUtils.lerp(0.042, 0.036, t), 14, 4);
  const neckMesh = new THREE.Mesh(neckGeo, skinMat);
  neckMesh.castShadow = true;
  ownedGeos.push(neckGeo);
  upperPivot.add(neckMesh);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.56 - 0.95, 0.006);
  upperPivot.add(headPivot);

  const headGeo = makeHeadGeo();
  const headMesh = new THREE.Mesh(headGeo, faceMat);
  headMesh.castShadow = true;
  ownedGeos.push(headGeo);
  headPivot.add(headMesh);

  const hairGroup = buildHairGroup(hairStyle, hairMat, trimMat, ownedGeos);
  headPivot.add(hairGroup);

  root.userData.noMerge = true;
  root.userData.ownedTextures = ownedTexs;
  root.userData.ownedMaterials = ownedMats;
  root.userData.ownedGeometries = ownedGeos;
  root.userData.staffAnim = {
    upperPivot,
    headPivot,
    phase: Number(d.phase) || (pos[0] * 0.7 + pos[2] * 0.4),
  };
  parent.add(root);
  return root;
}

function makeFemThighGeo() {
  return sculptedLimb([0, -0.40, 0], [0, 0, 0], (t, ang) => {
    let r;
    if (t < 0.16) r = THREE.MathUtils.lerp(0.041, 0.048, t / 0.16);
    else if (t < 0.70) r = THREE.MathUtils.lerp(0.048, 0.068, Math.sin(((t - 0.16) / 0.54) * Math.PI * 0.5));
    else r = THREE.MathUtils.lerp(0.068, 0.074, (t - 0.70) / 0.30);
    const nz = Math.cos(ang);
    if (t > 0.35 && nz > 0) r += 0.004 * nz * Math.sin(((t - 0.35) / 0.65) * Math.PI);
    return r;
  }, 18, 10, 1.04);
}

function makeFemCalfGeo() {
  return sculptedLimb([0, -0.424, 0], [0, 0, 0], (t, ang) => {
    let r;
    if (t < 0.22) r = THREE.MathUtils.lerp(0.030, 0.035, t / 0.22);
    else if (t < 0.64) r = THREE.MathUtils.lerp(0.035, 0.049, Math.sin(((t - 0.22) / 0.42) * Math.PI * 0.5));
    else r = THREE.MathUtils.lerp(0.049, 0.041, (t - 0.64) / 0.36);
    const nz = Math.cos(ang);
    if (t > 0.34 && t < 0.85 && nz < 0) r += 0.005 * (-nz) * Math.sin(((t - 0.34) / 0.51) * Math.PI);
    return r;
  }, 18, 10, 1.04);
}

// Dựng nhân vật nữ HCH đa khớp thật (hông, gối, vai, khuỷu tay, cổ, đầu) để đi lại tự nhiên, vẫy chào và cúi người trốn gầm bàn.
export function buildArticulatedHchStaff(parent, d = {}) {
  const root = new THREE.Group();
  const pos = Array.isArray(d.p) ? d.p : [0, 0, 0];
  root.position.set(pos[0], pos[1], pos[2]);
  if (typeof d.ry === 'number') root.rotation.y = d.ry;

  const ownedTexs = [];
  const ownedMats = [];
  const ownedGeos = [];

  const poloHex = d.polo || '#1467df';
  const skirtHex = d.skirt || '#182438';
  const skinHex = d.skin || '#f4c8af';
  const hairHex = d.hair || '#181316';
  const hairStyle = d.hairStyle || 'long';

  const poloTex = makePoloFabricTexture(poloHex);
  const skirtTex = makeSkirtTexture(skirtHex);
  const faceTex = makeFaceTexture(skinHex, d.lip || '#d96975', '#2a1a15');
  const badgeTex = makeBadgeTexture();
  ownedTexs.push(poloTex, skirtTex, faceTex, badgeTex);

  const skinMat = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.56, metalness: 0.02 });
  const faceMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.54, metalness: 0.02 });
  const poloMat = new THREE.MeshStandardMaterial({ map: poloTex, roughness: 0.78, metalness: 0.02 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.72, metalness: 0.02 });
  const skirtMat = new THREE.MeshStandardMaterial({ map: skirtTex, roughness: 0.82, metalness: 0.04, side: THREE.DoubleSide });
  const shoeMat = new THREE.MeshStandardMaterial({ color: d.shoe || '#17191e', roughness: 0.22, metalness: 0.16 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairHex, roughness: 0.34, metalness: 0.12 });
  const beltMetalMat = new THREE.MeshStandardMaterial({ color: 0xd8dfe8, roughness: 0.22, metalness: 0.86 });
  const badgeMat = new THREE.MeshStandardMaterial({ map: badgeTex, roughness: 0.35, metalness: 0.08 });
  ownedMats.push(skinMat, faceMat, poloMat, trimMat, skirtMat, shoeMat, hairMat, beltMetalMat, badgeMat);

  const pelvisGroup = new THREE.Group();
  root.add(pelvisGroup);

  const thighGeo = makeFemThighGeo();
  const calfGeo = makeFemCalfGeo();
  ownedGeos.push(thighGeo, calfGeo);

  const legJoints = {};
  for (const [sideKey, sx] of [['L', -1], ['R', 1]]) {
    const hip = new THREE.Group();
    hip.position.set(sx * 0.080, 0.88, 0.002);
    pelvisGroup.add(hip);

    const thighMesh = new THREE.Mesh(thighGeo, skinMat);
    thighMesh.castShadow = true;
    thighMesh.receiveShadow = true;
    hip.add(thighMesh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.40, 0);
    hip.add(knee);

    const calfMesh = new THREE.Mesh(calfGeo, skinMat);
    calfMesh.castShadow = true;
    calfMesh.receiveShadow = true;
    knee.add(calfMesh);

    const shoe = makeShoeGroup(shoeMat, skinMat, ownedGeos);
    shoe.position.set(0, -0.48, -0.006);
    shoe.rotation.y = sx * -0.05;
    knee.add(shoe);

    legJoints[sideKey] = { hip, knee };
  }

  // Váy ngắn xếp ly + đai lưng gắn vào nhóm hông
  const skirtPivot = new THREE.Group();
  skirtPivot.position.set(0, 0.94, 0);
  pelvisGroup.add(skirtPivot);

  const skirtGeo = makeMiniSkirtGeo();
  skirtGeo.translate(0, -0.94, 0);
  const skirtMesh = new THREE.Mesh(skirtGeo, skirtMat);
  skirtMesh.castShadow = true;
  skirtMesh.receiveShadow = true;
  ownedGeos.push(skirtGeo);
  skirtPivot.add(skirtMesh);

  const briefCapGeo = new THREE.CylinderGeometry(0.152, 0.138, 0.08, 16);
  briefCapGeo.scale(1.05, 1, 0.85);
  briefCapGeo.translate(0, 0.72 - 0.94, 0);
  ownedGeos.push(briefCapGeo);
  skirtPivot.add(new THREE.Mesh(briefCapGeo, shoeMat));

  const beltGeo = new THREE.TorusGeometry(0.113, 0.012, 8, 28);
  beltGeo.rotateX(Math.PI / 2);
  beltGeo.scale(1.0, 1, 0.78);
  beltGeo.translate(0, 0.955, 0);
  const buckleGeo = rbox(0.032, 0.022, 0.012, 0.003, 0, 0.955, 0.091);
  ownedGeos.push(beltGeo, buckleGeo);
  pelvisGroup.add(new THREE.Mesh(beltGeo, shoeMat), new THREE.Mesh(buckleGeo, beltMetalMat));

  // Nhóm phần thân trên (eo 0.95m)
  const upperPivot = new THREE.Group();
  upperPivot.position.set(0, 0.95, 0);
  pelvisGroup.add(upperPivot);

  const torsoGeo = makeFemaleTorsoGeo();
  torsoGeo.translate(0, -0.95, 0);
  const torsoMesh = new THREE.Mesh(torsoGeo, poloMat);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  ownedGeos.push(torsoGeo);
  upperPivot.add(torsoMesh);

  const collarGeo = curvedArc(0.064, 0.062, 0.036, 0.014, -Math.PI * 0.85, Math.PI * 1.70, 20, 0, 1.375 - 0.95, -0.002, 0.14);
  const collarMesh = new THREE.Mesh(collarGeo, trimMat);
  collarMesh.castShadow = true;
  ownedGeos.push(collarGeo);
  upperPivot.add(collarMesh);

  const lanyardGeo = tubePath([
    [-0.044, 1.38 - 0.95, 0.02],
    [-0.034, 1.24 - 0.95, 0.098],
    [0, 1.145 - 0.95, 0.118],
    [0.034, 1.24 - 0.95, 0.098],
    [0.044, 1.38 - 0.95, 0.02],
  ], 0.0038, 16, 6, false);
  const badgeCardGeo = rbox(0.046, 0.062, 0.006, 0.002, 0, 1.11 - 0.95, 0.120);
  ownedGeos.push(lanyardGeo, badgeCardGeo);
  upperPivot.add(new THREE.Mesh(lanyardGeo, poloMat), new THREE.Mesh(badgeCardGeo, badgeMat));

  // Hai cánh tay đa khớp (vai -> khuỷu tay -> cẳng tay + bàn tay)
  const armJoints = {};
  for (const [sideKey, sx] of [['L', -1], ['R', 1]]) {
    const shoulder = new THREE.Group();
    shoulder.position.set(sx * 0.158, 0.355, -0.005);
    upperPivot.add(shoulder);

    const elLocal = [sx * 0.026, -0.182, 0.012];
    const dirVec = new THREE.Vector3(...elLocal).normalize();
    const sleeveEnd = [dirVec.x * 0.115, dirVec.y * 0.115, dirVec.z * 0.115];
    const cuffStart = [dirVec.x * 0.098, dirVec.y * 0.098, dirVec.z * 0.098];
    const cuffEnd = [dirVec.x * 0.118, dirVec.y * 0.118, dirVec.z * 0.118];

    const sleeveGeo = sculptedLimb([0, 0, 0], sleeveEnd, (t) => THREE.MathUtils.lerp(0.046, 0.042, t), 14, 4);
    const cuffGeo = sculptedLimb(cuffStart, cuffEnd, () => 0.0435, 14, 2);
    const upperArmGeo = makeFemArmGeo([0, 0, 0], elLocal, true);
    const sleeveM = new THREE.Mesh(sleeveGeo, poloMat);
    const cuffM = new THREE.Mesh(cuffGeo, trimMat);
    const uArmM = new THREE.Mesh(upperArmGeo, skinMat);
    sleeveM.castShadow = uArmM.castShadow = true;
    ownedGeos.push(sleeveGeo, cuffGeo, upperArmGeo);
    shoulder.add(sleeveM, cuffM, uArmM);

    const elbow = new THREE.Group();
    elbow.position.set(...elLocal);
    shoulder.add(elbow);

    const wrLocal = [-sx * 0.015, -0.195, 0.025];
    const foreArmGeo = makeFemArmGeo([0, 0, 0], wrLocal, false);
    const handGeo = sculptedEllipsoid(0.018, 0.032, 0.012, (v) => {
      if (v.y < 0) v.x *= 0.72;
    }, wrLocal[0], wrLocal[1] - 0.014, wrLocal[2] + 0.005, 10, 8);
    handGeo.rotateX(0.32);
    const fArmM = new THREE.Mesh(foreArmGeo, skinMat);
    const handM = new THREE.Mesh(handGeo, skinMat);
    fArmM.castShadow = true;
    ownedGeos.push(foreArmGeo, handGeo);
    elbow.add(fArmM, handM);

    armJoints[sideKey] = { shoulder, elbow };
  }

  // Cổ, Đầu & Tóc
  const neckGeo = sculptedLimb([0, 1.36 - 0.95, -0.004], [0, 1.48 - 0.95, 0.004], (t) => THREE.MathUtils.lerp(0.042, 0.036, t), 14, 4);
  const neckMesh = new THREE.Mesh(neckGeo, skinMat);
  neckMesh.castShadow = true;
  ownedGeos.push(neckGeo);
  upperPivot.add(neckMesh);

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.56 - 0.95, 0.006);
  upperPivot.add(headPivot);

  const headGeo = makeHeadGeo();
  const headMesh = new THREE.Mesh(headGeo, faceMat);
  headMesh.castShadow = true;
  ownedGeos.push(headGeo);
  headPivot.add(headMesh);

  const hairGroup = buildHairGroup(hairStyle, hairMat, trimMat, ownedGeos);
  headPivot.add(hairGroup);

  root.userData.noMerge = true;
  root.userData.ownedTextures = ownedTexs;
  root.userData.ownedMaterials = ownedMats;
  root.userData.ownedGeometries = ownedGeos;

  if (parent) parent.add(root);
  return {
    root,
    pelvisGroup,
    skirtPivot,
    upperPivot,
    headPivot,
    hipL: legJoints.L.hip,
    kneeL: legJoints.L.knee,
    hipR: legJoints.R.hip,
    kneeR: legJoints.R.knee,
    shoulderL: armJoints.L.shoulder,
    elbowL: armJoints.L.elbow,
    shoulderR: armJoints.R.shoulder,
    elbowR: armJoints.R.elbow,
  };
}
