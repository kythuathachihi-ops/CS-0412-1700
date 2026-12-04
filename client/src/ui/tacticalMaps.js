// Siêu dữ liệu chiến thuật và nhóm kiến trúc cho 31 bản đồ trong game.
import { deriveBombSites } from './radar.js';

export const MAP_TACTICAL_META = {
  pho_cong_nghe: { style: 'Đô thị thương mại HCH · 5 cao độ', layout: 'Trệt – L1 – L2 – L3 – Sân thượng · Cầu thang bộ + 2 thang leo', callouts: ['Trệt · Showroom HCH', 'Lầu 1 · Phòng họp', 'Lầu 2 · Kho thiết bị', 'Lầu 3 · Văn phòng kính', 'Sân thượng'] },
  hoian: { style: '1. Phố cổ Việt Nam', layout: 'Hẻm ngoằn ngoèo · Cận chiến', callouts: ['Cổng Chùa Cầu', 'Hẻm Đèn Lồng', 'Sân Trong', 'Ban Công Gỗ'] },
  saigon: { style: '2. Đô thị hiện đại', layout: 'Ba tuyến · Đô thị rộng', callouts: ['Đại Lộ Trung Tâm', 'Sảnh Văn Phòng', 'Công Trường', 'Bãi Đỗ Xe'] },
  newyork: { style: '2. Đô thị hiện đại', layout: 'Chéo NW–SE · Cầu sắt High Line 2.8m', callouts: ['Cầu Thép High Line', 'Khán Đài Times Square', 'Ga Broadway', 'Ngã Tư Taxi Vàng'] },
  london: { style: '2. Đô thị hiện đại', layout: 'Chéo SW–NE · Cầu vượt 2 tầng', callouts: ['Mặt Cầu Westminster', 'Tháp Big Ben', 'Hầm Chui Dưới Cầu', 'Xe Buýt Đỏ'] },
  seoul: { style: '2. Đô thị hiện đại', layout: 'Trục Đông–Tây · Điện bậc thang 1.6m', callouts: ['Điện Cần Chính', 'Hồ Sen Hoa Viên', 'Hẻm Làng Cổ Hanok', 'Sân Tây'] },
  paris: { style: '2. Đô thị hiện đại', layout: 'Quảng trường đối xứng · Bốn chân tháp', callouts: ['Chân Tháp Eiffel', 'Đài Phun Nước Bắc', 'Đài Phun Nước Nam', 'Quán Cà Phê'] },
  factory: { style: '3. Nhà máy công nghiệp', layout: 'Nhiều tầng · Cầu thép', callouts: ['Dây Chuyền A', 'Bồn Chứa B', 'Cầu Thép Trên Cao', 'Tầng Lửng'] },
  warehouse: { style: '3. Nhà máy công nghiệp', layout: 'Ba tuyến · Kho bãi đa tầng', callouts: ['Sàn Thao Tác', 'Kho Container', 'Cổng Nhập Hàng', 'Hành Lang Giữa'] },
  giza: { style: '4. Căn cứ sa mạc', layout: 'Sân trung tâm · Kim tự tháp trèo đỉnh', callouts: ['Đỉnh Kim Tự Tháp', 'Hành Lang Đá', 'Trạm Cát', 'Sân Giữa'] },
  petra: { style: '4. Căn cứ sa mạc', layout: 'Hẻm núi chữ S · Bệ đá cao 2.4m', callouts: ['Mặt Tiền Kho Báu', 'Hẻm Al-Siq', 'Bệ Đá Đông Nam', 'Ngã Ba Đá Hồng'] },
  rome: { style: '4. Căn cứ sa mạc', layout: 'Đấu trường tròn · Vòm đá 2 lớp', callouts: ['Đài Trung Tâm', 'Vòm Ngoài Đông', 'Vòm Ngoài Tây', 'Khải Hoàn Môn'] },
  iceland: { style: '5. Căn cứ vùng tuyết', layout: 'Bất đối xứng · Boong-ke 2 tầng', callouts: ['Trạm Nghiên Cứu', 'Kho Đông Lạnh', 'Nóc Boong-ke', 'Bãi Trực Thăng'] },
  phuquoc: { style: '6. Cảng biển nhiệt đới', layout: 'Chia đôi Tây–Đông · Bãi cát & Cầu gỗ chữ T', callouts: ['Bungalow Bãi Cát', 'Cầu Gỗ Trên Biển', 'Vịnh Ngọc Đông', 'Rặng Dừa'] },
  nhatrang: { style: '6. Cảng biển nhiệt đới', layout: 'Chữ L · Boong tàu & Mê cung Container', callouts: ['Boong Tàu Hàng', 'Bãi Container', 'Nhà Kho Hải Quan', 'Cần Cẩu Đỏ'] },
  rio: { style: '6. Cảng biển nhiệt đới', layout: 'Favela tầng cao 2.4m · Bãi biển mở', callouts: ['Sân Thượng Favela', 'Đại Lộ Đá Sóng', 'Sân Bóng Chuyền', 'Tháp Cứu Hộ'] },
  halong: { style: '6. Cảng biển nhiệt đới', layout: 'Quần đảo · Thuyền buồm & Cầu gỗ nổi', callouts: ['Mỏm Đá Trung Tâm', 'Thuyền Buồm Tây', 'Đảo Hang Đông', 'Cầu Gỗ Nổi'] },
  sapa: { style: '7. Làng núi', layout: 'Địa hình dốc · Nhiều cao độ', callouts: ['Nhà Gỗ Cao', 'Cầu Treo', 'Ruộng Bậc Thang', 'Tháp Chuông Đá'] },
  mocchau: { style: '7. Làng núi', layout: 'Chéo SW–NE · Đồi chè & Nhà sàn 2.0m', callouts: ['Đồi Chè Tây', 'Nhà Sàn Gỗ', 'Vườn Mận Trắng', 'Sườn Chè Đông'] },
  dalat: { style: '7. Làng núi', layout: 'Xoay tâm · Thủy đình & Đài thông 2.0m', callouts: ['Thủy Đình Trung Tâm', 'Đài Gỗ Rừng Thông', 'Vườn Cẩm Tú Cầu', 'Biệt Thự Gỗ'] },
  fuji: { style: '7. Làng núi', layout: 'Nửa Tây–Đông · Đồi chùa 2.4m & Onsen', callouts: ['Đỉnh Chùa 3 Tầng', 'Cổng Torii Giữa', 'Suối Nước Nóng', 'Rừng Tre Sakura'] },
  subway: { style: '8. Nhà ga tàu điện ngầm', layout: 'Trong nhà · Cận chiến hẹp', callouts: ['Sân Ga A', 'Đường Ray Chính', 'Phòng Điều Khiển', 'Hành Lang Kỹ Thuật'] },
  mansion: { style: '9. Biệt thự & khuôn viên', layout: 'Trong nhà – ngoài trời · Công tắc & cửa', callouts: ['Đại Sảnh', 'Hồ Bơi', 'Ban Công Tầng 2', 'Gara Xe'] },
  angkor: { style: '10. Đền cổ trong rừng', layout: 'Tàn tích đối xứng · Tháp trung tâm 2.4m', callouts: ['Sân Nghi Lễ', 'Tháp Đá Cổ', 'Hành Lang Tượng Đá', 'Cổng Đông'] },
  machupicchu: { style: '10. Đền cổ trong rừng', layout: 'Dốc 1 chiều T→Đ · 3 tầng bậc thang', callouts: ['Đền Mặt Trời 3.2m', 'Ruộng Bậc Thang 1.6m', 'Thung Lũng Đông', 'Rìa Vực Đá'] },
  hue: { style: '10. Đền cổ trong rừng', layout: 'Thành vuông hào nước · Lầu Ngũ Phụng 2.4m', callouts: ['Lầu Ngũ Phụng', 'Điện Thái Hòa', 'Duyệt Thị Đường', 'Hào Nước Hoàng Thành'] },
  hoguom: { style: '10. Đền cổ trong rừng', layout: 'Nhỏ gọn · Hồ nước & Tháp Rùa giữa sân', callouts: ['Tháp Rùa', 'Đền Ngọc Sơn', 'Cầu Thê Húc', 'Bờ Hồ Tây'] },
  greatwall: { style: '10. Đền cổ trong rừng', layout: 'Trường Thành 5m · Cầu thang & Đồi đá', callouts: ['Đường Trên Tường', 'Cổng Vọng Lâu', 'Đồi Đá Nam', 'Tháp Canh Bắc'] },
  bridge: { style: '11. Cầu chiến lược', layout: 'Tuyến dài · Che chắn xe cộ', callouts: ['Tháp Cầu Bắc', 'Làn Xe Giữa', 'Trụ Cầu Nam', 'Đường Dẫn'] },
  danang: { style: '11. Cầu chiến lược', layout: 'Đông–Tây qua Sông Hàn · 3 cầu đa cao độ', callouts: ['Cầu Rồng 2.8m', 'Cầu Đá Bắc 1.2m', 'Bến Sà Lan Nam 0.8m', 'Bờ Tây Sông Hàn'] },
  cargoship: { style: '12. Tàu hàng / quân sự', layout: 'Nhiều tầng · Khoang & Boong tàu', callouts: ['Boong Container', 'Buồng Chỉ Huy', 'Khoang Hàng', 'Hành Lang Sắt'] },
  santorini: { style: '12. Đảo Địa Trung Hải', layout: 'Hẻm trắng hẹp · Cầu mái vòm 2.4m', callouts: ['Nhà Thờ Mái Xanh', 'Cầu Vòm Trên Cao', 'Tháp Chuông Đông', 'Hẻm Đá Vôi'] },
};

export function getTacticalInfo(mapData) {
  if (!mapData) return null;
  const meta = MAP_TACTICAL_META[mapData.id] || {};
  const boxes = Array.isArray(mapData.boxes) ? mapData.boxes : [];
  const sites = deriveBombSites(mapData);
  const tallCount = boxes.filter((b) => (b.p[1] + b.s[1] / 2) >= 3.2).length;
  const elevated = boxes.filter((b) => b.p[1] - b.s[1] / 2 >= 1.5).length;

  return {
    id: mapData.id,
    name: mapData.name,
    size: mapData.size || 70,
    style: meta.style || (mapData.tag || 'Bản đồ chiến thuật'),
    layout: meta.layout || (elevated > 2 ? 'Đa tầng · 3 tuyến' : 'Cân bằng 3 tuyến'),
    callouts: meta.callouts || ['Khu A', 'Trung Tâm', 'Khu B', 'Đường Vòng'],
    sites,
    obstacleCount: boxes.length,
    coverDensity: tallCount > 18 ? 'Dày đặc' : tallCount > 9 ? 'Vừa phải' : 'Thoáng tầm bắn',
    desc: mapData.desc || '',
  };
}
