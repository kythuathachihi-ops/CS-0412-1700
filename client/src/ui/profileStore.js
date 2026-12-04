// Hồ sơ sự nghiệp, cấp độ XP & Thành tích người chơi — đồng bộ với /api/profile & /api/matches và lưu dự phòng cục bộ.

const STORAGE_KEY = 'hachihi.profile';

export const ACHIEVEMENTS = [
  { id: 'first_blood', name: 'Phát Súng Đầu Tiên', desc: 'Đạt mạng hạ gục đầu tiên trong sự nghiệp.' },
  { id: 'marksman', name: 'Thiện Xạ', desc: 'Đạt ít nhất 10 pha bắn trúng đầu (Headshot).' },
  { id: 'veteran_10', name: 'Chiến Binh Dày Dạn', desc: 'Hoàn thành 10 trận đấu.' },
  { id: 'headhunter', name: 'Săn Đầu Chuyên Nghiệp', desc: 'Đạt 50 pha headshot tích luỹ.' },
  { id: 'winner_5', name: 'Bản Lĩnh Chiến Thắng', desc: 'Giành chiến thắng 5 trận đấu.' },
  { id: 'century_kills', name: 'Xạ Thủ Trăm Trận', desc: 'Tích luỹ 100 mạng hạ gục.' },
];

export function rankTitleForLevel(level) {
  if (level >= 25) return 'Huyền Thoại';
  if (level >= 15) return 'Chỉ Huy';
  if (level >= 10) return 'Biệt Kích';
  if (level >= 5) return 'Đặc Nhiệm';
  if (level >= 2) return 'Xạ Thủ';
  return 'Tân Binh';
}

export function xpProgress(xp = 0) {
  const safeXp = Math.max(0, Math.floor(xp));
  const level = Math.floor(safeXp / 500) + 1;
  const intoLevel = safeXp % 500;
  return { level, xp: safeXp, intoLevel, needed: 500, pct: Math.round((intoLevel / 500) * 100), title: rankTitleForLevel(level) };
}

function defaultProfile(name = 'Đặc nhiệm') {
  return {
    name,
    xp: 0,
    level: 1,
    matches: 0,
    wins: 0,
    losses: 0,
    kills: 0,
    deaths: 0,
    assists: 0,
    headshots: 0,
    shots: 0,
    hits: 0,
    achievements: [],
    history: [],
  };
}

export function loadLocalProfile(name) {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return { ...defaultProfile(name), ...p, name: name || p.name || 'Đặc nhiệm' };
    }
  } catch { /* ignore */ }
  return defaultProfile(name);
}

export function saveLocalProfile(p) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(p)); } catch { /* ignore */ }
  return p;
}

function evaluateAchievements(p) {
  const unlocked = new Set(Array.isArray(p.achievements) ? p.achievements : []);
  const newly = [];
  const grant = (id) => {
    if (!unlocked.has(id)) {
      unlocked.add(id);
      newly.push(ACHIEVEMENTS.find((a) => a.id === id) || { id, name: id });
    }
  };
  if (p.kills >= 1) grant('first_blood');
  if (p.headshots >= 10) grant('marksman');
  if (p.matches >= 10) grant('veteran_10');
  if (p.headshots >= 50) grant('headhunter');
  if (p.wins >= 5) grant('winner_5');
  if (p.kills >= 100) grant('century_kills');
  p.achievements = [...unlocked];
  return newly;
}

export class ProfileService {
  constructor() {
    this.profile = loadLocalProfile('Đặc nhiệm');
  }

  async sync(name) {
    const cleanName = (name || 'Đặc nhiệm').trim().slice(0, 14) || 'Đặc nhiệm';
    this.profile = loadLocalProfile(cleanName);
    try {
      const res = await fetch(`/api/profile?name=${encodeURIComponent(cleanName)}`);
      if (res.ok) {
        const data = await res.json();
        if (data && data.profile) {
          // Giữ giá trị lớn hơn nếu từng chơi offline
          const srv = data.profile;
          this.profile = saveLocalProfile({
            ...this.profile,
            ...srv,
            xp: Math.max(this.profile.xp || 0, srv.xp || 0),
            kills: Math.max(this.profile.kills || 0, srv.kills || 0),
            matches: Math.max(this.profile.matches || 0, srv.matches || 0),
          });
        }
      }
    } catch { /* offline fallback */ }
    return this.profile;
  }

  async recordMatch({ name, map, mode, won, kills = 0, deaths = 0, assists = 0, headshots = 0, shots = 0, hits = 0 }) {
    const cleanName = (name || this.profile.name || 'Đặc nhiệm').trim().slice(0, 14);
    const gainedXp = Math.max(40, (won ? 160 : 75) + kills * 22 + assists * 10 + headshots * 12);
    const p = { ...this.profile, name: cleanName };
    p.matches += 1;
    if (won) p.wins += 1;
    else p.losses += 1;
    p.kills += kills;
    p.deaths += deaths;
    p.assists += assists;
    p.headshots += headshots;
    p.shots += shots;
    p.hits += hits;
    p.xp += gainedXp;
    p.level = xpProgress(p.xp).level;
    p.history = [
      { ts: Date.now(), map, mode, won: !!won, kills, deaths, assists, xp: gainedXp },
      ...(Array.isArray(p.history) ? p.history : []),
    ].slice(0, 20);

    const newlyUnlocked = evaluateAchievements(p);
    this.profile = saveLocalProfile(p);

    try {
      await fetch('/api/matches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: cleanName, map, mode, won: !!won, kills, deaths, assists, headshots }),
      });
    } catch { /* offline ok */ }

    return { profile: this.profile, gainedXp, newlyUnlocked };
  }
}
