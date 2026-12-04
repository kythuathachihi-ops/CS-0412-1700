// Hình bóng SVG vũ khí chiến thuật & thông số chuẩn hoá cho Buy Menu / Loadout / Killfeed.

const SVG_ATTR = 'viewBox="0 0 120 38" fill="currentColor" aria-hidden="true"';

export const WEAPON_SVGS = {
  rifle: `<svg ${SVG_ATTR}><path d="M10 22h8l3-5h28l4-3h18l2 3h29v3H76l-3 3H58l-3 9h-7l2-9H35l-4 11h-7l4-11H16l-6 5z"/><rect x="44" y="10" width="16" height="3" rx="1"/></svg>`,
  ak: `<svg ${SVG_ATTR}><path d="M8 25l8-8h26l4-3h20l3 3h33v3H70l-3 3H54c0 6 4 11 7 13h-8c-4-3-7-8-7-13H35l-4 10h-7l3-10H15l-5 5z"/><path d="M74 17h18l2-2H74z" opacity="0.65"/></svg>`,
  smg: `<svg ${SVG_ATTR}><path d="M22 22h10l3-6h32l3 3h19v3H72l-2 4h-9l-2 9h-6l2-9H42l-3 9h-6l3-9H22z"/><rect x="40" y="12" width="14" height="3" rx="1"/></svg>`,
  shotgun: `<svg ${SVG_ATTR}><path d="M10 26l10-8h22l4-3h58v3H52l-3 3H36l-6 9h-8l5-9H16l-4 6z"/><rect x="52" y="19" width="26" height="3.5" rx="1" opacity="0.75"/></svg>`,
  autoshotgun: `<svg ${SVG_ATTR}><path d="M12 23h12l3-6h38l3 2h34v3H68l-2 4H56l-2 8h-7l2-8H34l-4 9h-7l3-9H12z"/><rect x="53" y="22" width="11" height="8" rx="1.5" opacity="0.8"/></svg>`,
  sniper: `<svg ${SVG_ATTR}><path d="M6 24l12-6h26l3-3h24l2 2h41v2.5H72l-3 3H52l-2 9h-7l2-9H33l-5 10h-7l4-10H12l-4 4z"/><rect x="42" y="8" width="30" height="4" rx="1.5"/><rect x="52" y="12" width="3" height="4"/><rect x="64" y="12" width="3" height="4"/></svg>`,
  lmg: `<svg ${SVG_ATTR}><path d="M8 23h12l4-7h34l3 2h38v3H62l-2 4h-7v9H40v-9H31l-4 9h-7l3-9H8z"/><rect x="40" y="22" width="15" height="10" rx="1.5" opacity="0.85"/><path d="M76 21l8 12h3l-7-12z" opacity="0.75"/></svg>`,
  pistol: `<svg ${SVG_ATTR}><path d="M34 14h48v6H60l-3 4h-7l-4 11H34l5-14h-5z"/><rect x="52" y="20" width="7" height="5" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>`,
  deagle: `<svg ${SVG_ATTR}><path d="M28 13h58v7H60l-4 4h-7l-4 12H32l6-15H28z"/><rect x="52" y="20" width="8" height="5.5" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>`,
  knife: `<svg ${SVG_ATTR}><path d="M22 22h28l3-3h40c-6 6-17 9-36 9H53l-3-2H22z"/></svg>`,
  armor: `<svg ${SVG_ATTR}><path d="M44 6h10l6 5 6-5h10l9 8-4 8v12H39V22l-4-8z"/></svg>`,
  frag: `<svg ${SVG_ATTR}><ellipse cx="60" cy="22" rx="10" ry="12"/><rect x="56" y="6" width="8" height="5" rx="1"/><path d="M64 8h8l3 6" fill="none" stroke="currentColor" stroke-width="2"/></svg>`,
  smoke: `<svg ${SVG_ATTR}><rect x="51" y="9" width="18" height="24" rx="3"/><rect x="55" y="5" width="10" height="4" rx="1"/><line x1="51" y1="17" x2="69" y2="17" stroke="#0b0f14" stroke-width="2"/></svg>`,
};

export const WEAPON_META = {
  rifle: { role: 'Súng trường tấn công', desc: 'Cân bằng độ chính xác, tốc độ bắn và khả năng xuyên giáp.' },
  ak: { role: 'Súng trường sát thương cao', desc: 'Uy lực lớn ở tầm trung-xa, xuyên tường mạnh nhưng giật rõ.' },
  smg: { role: 'Tiểu liên cơ động', desc: 'Tốc độ bắn cực nhanh, chạy bắn linh hoạt và thưởng hạ gục cao.' },
  shotgun: { role: 'Shotgun cận chiến', desc: '8 viên đạn rải mỗi phát, áp đảo trong hành lang hẹp.' },
  autoshotgun: { role: 'Shotgun bán tự động', desc: 'Xả đạn liên tục ở cự ly gần, áp lực mạnh khi phá phòng.' },
  sniper: { role: 'Súng bắn tỉa công phá', desc: 'Ống ngắm phóng đại, xuyên tường 100%, hạ mục tiêu chỉ 1 phát.' },
  lmg: { role: 'Súng máy hạng nặng', desc: 'Băng đạn 100 viên giữ chốt và bắn yểm trợ đồng đội.' },
  pistol: { role: 'Súng lục tiêu chuẩn', desc: 'Trang bị mặc định, nhẹ, rút nhanh và chính xác khi đứng yên.' },
  deagle: { role: 'Súng lục hạng nặng', desc: 'Sát thương và độ xuyên tường vượt trội so với súng phụ thường.' },
  knife: { role: 'Vũ khí cận chiến', desc: 'Tốc độ di chuyển tối đa, hạ gục nhanh ở tầm sát người.' },
  armor: { role: 'Giáp Kevlar', desc: 'Giảm 50% sát thương nhận vào thân người.' },
  frag: { role: 'Lựu đạn nổ', desc: 'Nhấn G để ném ngay, hoặc giữ G canh quỹ đạo rồi thả để ném; bán kính 8m.' },
  smoke: { role: 'Bom khói chiến thuật', desc: 'Nhấn H để ném ngay, hoặc giữ H canh quỹ đạo rồi thả; tạo khói 18 giây.' },
};

export function weaponSvg(id, cls = 'w-svg') {
  const raw = WEAPON_SVGS[id] || WEAPON_SVGS.rifle;
  return raw.replace('<svg ', `<svg class="${cls}" `);
}

export function weaponStats(w) {
  if (!w) return { damage: 0, rof: 0, pen: 0, mobility: 0 };
  const pellets = w.pellets || 1;
  const rawDmg = (w.damage || 26) * (pellets > 1 ? Math.min(pellets, 5) * 0.72 : 1);
  const damage = Math.max(10, Math.min(100, Math.round((rawDmg / 115) * 100)));
  const rof = Math.max(8, Math.min(100, Math.round((62 / Math.max(62, w.interval || 150)) * 100)));
  const pen = Math.max(0, Math.min(100, Math.round((w.pen || 0) * 100)));
  const mobBase = w.cat === 'melee' ? 100 : w.cat === 'secondary' ? 92 : w.id === 'smg' ? 88 : w.id === 'lmg' ? 54 : w.id === 'sniper' ? 58 : 74;
  return { damage, rof, pen, mobility: mobBase };
}
