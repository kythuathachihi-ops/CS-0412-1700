// Toàn bộ thao tác với giao diện HTML: menu, phòng chờ, HUD, killfeed SVG, bảng điểm.
import { TEAM_NAMES } from '../config.js';
import { WEAPONS, WEAPON_ORDER } from '../weapons/weapons.js';
import { weaponSvg } from './weaponIcons.js';

const $ = (id) => document.getElementById(id);

const el = {
  optEconomy: $('optEconomy'), optMap: $('optMap'), mapDesc: $('mapDesc'), optRounds: $('optRounds'), optRoundTime: $('optRoundTime'),
  optMode: $('optMode'), optPass: $('optPass'), optNote: $('optNote'),
  menu: $('menu'), lobby: $('lobby'), hud: $('hud'), scoreboard: $('scoreboard'), clickplay: $('clickplay'),
  nick: $('nick'), serverUrl: $('serverUrl'), serverMode: $('serverMode'), serverLabel: $('serverLabel'), serverHint: $('serverHint'), sens: $('sens'), sensVal: $('sensVal'),
  btnCreate: $('btnCreate'), btnJoin: $('btnJoin'), btnQuickMatch: $('btnQuickMatch'), btnSolo: $('btnSolo'), pin: $('pin'), joinPass: $('joinPass'), menuStatus: $('menuStatus'), btnCancel: $('btnCancel'),
  lobbyPin: $('lobbyPin'), lobbyPing: $('lobbyPing'), listA: $('listA'), listB: $('listB'),
  countA: $('countA'), countB: $('countB'), joinA: $('joinA'), joinB: $('joinB'), offlinePresets: $('offlinePresets'),
  lobbyMsg: $('lobbyMsg'), btnStart: $('btnStart'), btnReady: $('btnReady'), btnBalance: $('btnBalance'), btnLeave: $('btnLeave'),
  lobbyMapCanvas: $('lobbyMapCanvas'), lobbyMapMeta: $('lobbyMapMeta'), voteBox: $('voteBox'),
  aliveA: $('aliveA'), aliveB: $('aliveB'), scoreA: $('scoreA'), scoreB: $('scoreB'),
  roundlabel: $('roundlabel'), timer: $('timer'), roundBox: document.querySelector('.round-box'), roundAlert: $('roundalert'), killfeed: $('killfeed'), hitmarker: $('hitmarker'),
  vignette: $('vignette'), banner: $('banner'), interactHint: $('interactHint'), floorBadge: $('floorBadge'), spectate: $('spectate'), spectateText: $('spectateText'), btnSpecMode: $('btnSpecMode'), pingbox: $('pingbox'),
  hp: $('hp'), wname: $('wname'), ammo: $('ammo'), flashlightBadge: $('flashlightBadge'), weaponbar: $('weaponbar'),
  btnGfx: $('btnGfx'), gfxSummary: $('gfxSummary'), stats: $('stats'), crosshair: $('crosshair'), dmgdir: $('dmgdir'), pops: $('pops'),
};

function setText(node, value) {
  if (!node) return;
  const v = String(value);
  if (node._v !== v) {
    node._v = v;
    node.textContent = v;
  }
}

function setClass(node, cls, on) {
  if (node) node.classList.toggle(cls, !!on);
}

let bannerTimer = 0;
let hitTimer = 0;
let vigTimer = 0;
let dirTimer = 0;
let roundFlashTimer = 0;
let roundBombState = { planted: false, site: '' };

const ROUND_FLASH_CLASSES = ['flash-win-a', 'flash-win-b', 'flash-draw', 'flash-bomb'];
const LEVEL_LABEL = { 1: 'Dở', 2: 'Thường', 3: 'Khá', 4: 'Giỏi', 5: 'Xuất sắc' };

function resolveWeaponId(weaponIdOrName) {
  if (!weaponIdOrName) return 'rifle';
  if (WEAPONS[weaponIdOrName] || weaponIdOrName === 'frag') return weaponIdOrName;
  const target = String(weaponIdOrName).trim().toLowerCase();
  for (const [id, w] of Object.entries(WEAPONS)) {
    if (w.name && w.name.toLowerCase() === target) return id;
  }
  return 'rifle';
}

export const ui = {
  el,

  showScreen(name) {
    el.menu.classList.toggle('hidden', name !== 'menu');
    el.lobby.classList.toggle('hidden', name !== 'lobby');
    el.hud.classList.toggle('hidden', name !== 'game');
    if (name !== 'game') {
      el.scoreboard.classList.add('hidden');
      el.clickplay.classList.add('hidden');
    }
  },

  setMenuStatus(text, kind = '') {
    el.menuStatus.textContent = text || '';
    el.menuStatus.className = 'status ' + kind;
  },

  setBusy(busy) {
    el.btnCreate.disabled = busy;
    el.btnJoin.disabled = busy;
    if (el.btnQuickMatch) el.btnQuickMatch.disabled = busy;
    if (el.btnSolo) el.btnSolo.disabled = busy;
    el.btnCancel.classList.toggle('hidden', !busy);
  },

  setLobbyMsg(text, kind = '') {
    el.lobbyMsg.textContent = text || '';
    el.lobbyMsg.className = 'status ' + kind;
  },

  renderLobby(room, meId, ping, jitter = 0) {
    if (!room) return;
    const isOffline = !!(room.offline || room.pin === 'SOLO');
    const lockNote = room.settings && room.settings.hasPassword ? ' · Có mật khẩu' : '';
    el.lobbyPin.textContent = isOffline ? 'OFFLINE' : room.pin;
    if (isOffline) {
      el.lobbyPing.textContent = 'Chơi cục bộ · không cần mạng';
    } else if (ping) {
      el.lobbyPing.textContent = jitter >= 1 ? `Ping ${ping} ms · ±${Math.round(jitter)} ms${lockNote}` : `Ping ${ping} ms${lockNote}`;
    } else {
      el.lobbyPing.textContent = lockNote ? 'Phòng trực tuyến' + lockNote : '';
    }
    if (el.offlinePresets) el.offlinePresets.classList.toggle('hidden', !isOffline);

    const isHost = room.host === meId;
    const fill = (listEl, team) => {
      listEl.textContent = '';
      let n = 0;
      for (const p of room.players) {
        if (p.team !== team) continue;
        n++;
        const li = document.createElement('li');
        const name = document.createElement('span');
        name.textContent = p.name;
        li.appendChild(name);
        const tag = document.createElement('span');
        tag.className = 'tag';
        const tags = [];
        if (p.bot) tags.push('MÁY · ' + (LEVEL_LABEL[p.lvl] || ''));
        if (p.id === room.host) tags.push('CHỦ PHÒNG');
        if (!p.bot && p.ready) tags.push('SẴN SÀNG');
        if (!p.on) tags.push('MẤT KẾT NỐI');
        tag.textContent = tags.join(' · ');
        li.appendChild(tag);
        if (isHost) {
          const to = team === 'A' ? 'B' : 'A';
          const mv = document.createElement('button');
          mv.type = 'button'; mv.className = 'mini'; mv.textContent = '⇄'; mv.title = 'Chuyển sang ' + (to === 'A' ? 'Phe Cướp (Đỏ)' : 'Cảnh sát (Xanh)');
          mv.dataset.act = 'move'; mv.dataset.id = p.id; mv.dataset.team = to;
          li.appendChild(mv);
          if (p.bot) {
            const rm = document.createElement('button');
            rm.type = 'button'; rm.className = 'mini'; rm.textContent = '✕'; rm.title = 'Xoá máy';
            rm.dataset.act = 'remove'; rm.dataset.id = p.id;
            li.appendChild(rm);
          } else if (p.id !== meId) {
            const kk = document.createElement('button');
            kk.type = 'button'; kk.className = 'mini'; kk.textContent = 'Kick'; kk.title = 'Mời người chơi ra khỏi phòng';
            kk.dataset.act = 'kick'; kk.dataset.id = p.id;
            li.appendChild(kk);
          }
        } else if (!p.bot && p.id !== meId && p.id !== room.host && !isOffline) {
          const vk = document.createElement('button');
          vk.type = 'button'; vk.className = 'mini'; vk.textContent = 'Phiếu kick'; vk.title = 'Bỏ phiếu kick người chơi';
          vk.dataset.act = 'votekick'; vk.dataset.id = p.id;
          li.appendChild(vk);
        }
        if (p.id === meId) li.classList.add('me');
        if (!p.on) li.classList.add('off');
        listEl.appendChild(li);
      }
      return n;
    };
    const a = fill(el.listA, 'A');
    const b = fill(el.listB, 'B');
    el.countA.textContent = `${a}/5`;
    el.countB.textContent = `${b}/5`;
    const me = room.players.find((p) => p.id === meId);
    el.joinA.disabled = !me || me.team === 'A' || a >= 5;
    el.joinB.disabled = !me || me.team === 'B' || b >= 5;

    if (el.btnReady) {
      el.btnReady.classList.toggle('hidden', isOffline);
      if (me) {
        el.btnReady.textContent = me.ready ? 'Đã sẵn sàng ✓' : 'Sẵn sàng';
        el.btnReady.classList.toggle('primary', !!me.ready);
      }
    }
    if (el.btnBalance) {
      el.btnBalance.disabled = !isHost;
      el.btnBalance.classList.toggle('hidden', !isHost);
    }

    for (const row of document.querySelectorAll('.botrow')) {
      row.classList.toggle('hidden', !isHost);
      row.querySelector('.addBotBtn').disabled = (row.dataset.team === 'A' ? a : b) >= 5;
    }
    if (room.settings) {
      el.optEconomy.checked = !!room.settings.economy;
      el.optRounds.value = String(room.settings.rounds);
      if (el.optRoundTime) {
        el.optRoundTime.value = String(room.settings.roundSec || 180);
        el.optRoundTime.disabled = !isHost;
      }
      if (el.optMode) {
        el.optMode.value = room.settings.mode || 'competitive';
        el.optMode.disabled = !isHost;
      }
      if (el.optPass) {
        el.optPass.disabled = !isHost || isOffline;
        el.optPass.placeholder = room.settings.hasPassword ? 'Đã đặt mật khẩu (nhập để đổi)' : 'Mật khẩu phòng (tuỳ chọn)';
      }
      el.optEconomy.disabled = !isHost;
      el.optRounds.disabled = !isHost;
      if (el.optMap.options.length) {
        el.optMap.value = room.settings.map;
        el.optMap.disabled = !isHost;
        const o = el.optMap.selectedOptions[0];
        el.mapDesc.textContent = o ? o.dataset.desc : '';
      }
      el.optNote.textContent = isHost ? '' : '(chủ phòng chọn)';
    }
    el.btnStart.disabled = !isHost;
    el.btnStart.textContent = isHost ? 'Bắt đầu trận' : 'Chờ chủ phòng bắt đầu...';
  },

  setHp(hp) {
    setText(el.hp, Math.max(0, Math.round(hp)));
    setClass(el.hp, 'low', hp <= 30);
  },

  setAmmo(self) {
    const w = WEAPONS[self.weapon];
    const a = self.ammo[self.weapon] || [0, 0];
    setText(el.wname, w ? w.name : '');
    if (w && w.cat === 'melee') {
      setText(el.ammo, 'CẬN CHIẾN');
    } else if (self.reloading) {
      setText(el.ammo, 'THAY ĐẠN...');
    } else {
      setText(el.ammo, `${a[0]} / ${a[1]}`);
    }
    setClass(el.ammo, 'reloading', self.reloading);
    const list = self.owned && self.owned.length ? self.owned : ['pistol'];
    const key = list.join(',');
    if (el.weaponbar._key !== key) {
      el.weaponbar._key = key;
      el.weaponbar.textContent = '';
      for (const id of WEAPON_ORDER) {
        if (!list.includes(id)) continue;
        const s2 = document.createElement('span');
        s2.dataset.id = id;
        s2.textContent = WEAPONS[id].name;
        el.weaponbar.appendChild(s2);
      }
    }
    for (const s2 of el.weaponbar.children) setClass(s2, 'on', s2.dataset.id === self.weapon);
  },

  setScore(a, b) {
    setText(el.scoreA, a);
    setText(el.scoreB, b);
  },

  setAlive(a, b) {
    setText(el.aliveA, a);
    setText(el.aliveB, b);
  },

  setRoundLabel(text) {
    setText(el.roundlabel, text);
  },

  setTimer(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000));
    setText(el.timer, `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
  },

  flashRoundBox(kind = 'draw', alertText = '', ms = 2600) {
    const box = el.roundBox;
    const alert = el.roundAlert;
    if (!box) return;
    box.classList.remove(...ROUND_FLASH_CLASSES);
    void box.offsetWidth;
    const cls = ROUND_FLASH_CLASSES.includes(kind) ? kind : `flash-${kind}`;
    box.classList.add(cls);
    if (alert) {
      if (alertText) {
        alert.textContent = alertText;
        alert.classList.remove('hidden');
      } else if (!roundBombState.planted) {
        alert.classList.add('hidden');
      }
    }
    clearTimeout(roundFlashTimer);
    if (ms > 0) {
      roundFlashTimer = setTimeout(() => {
        box.classList.remove(...ROUND_FLASH_CLASSES);
        if (alert) {
          if (roundBombState.planted) {
            alert.textContent = roundBombState.site ? `BOM ĐÃ ĐẶT · SITE ${roundBombState.site}` : 'BOM ĐÃ ĐẶT';
            alert.classList.remove('hidden');
          } else {
            alert.classList.add('hidden');
          }
        }
      }, ms);
    }
  },

  setBombState(planted, site = '') {
    const box = el.roundBox;
    const alert = el.roundAlert;
    const cleanSite = String(site || '').toUpperCase();
    const wasPlanted = roundBombState.planted;
    roundBombState = { planted: !!planted, site: cleanSite };
    if (!box) return;
    box.classList.toggle('bomb-planted', !!planted);
    if (planted) {
      const label = cleanSite ? `BOM ĐÃ ĐẶT · SITE ${cleanSite}` : 'BOM ĐÃ ĐẶT';
      if (!wasPlanted) {
        this.flashRoundBox('bomb', label, 1800);
      } else if (alert) {
        alert.textContent = label;
        alert.classList.remove('hidden');
      }
    } else if (alert && !ROUND_FLASH_CLASSES.some((c) => box.classList.contains(c))) {
      alert.classList.add('hidden');
    }
  },

  clearRoundEffects() {
    clearTimeout(roundFlashTimer);
    roundBombState = { planted: false, site: '' };
    if (el.roundBox) el.roundBox.classList.remove(...ROUND_FLASH_CLASSES, 'bomb-planted');
    if (el.roundAlert) {
      el.roundAlert.textContent = '';
      el.roundAlert.classList.add('hidden');
    }
  },

  setPing(rtt, jitter = 0) {
    if (!rtt) {
      setText(el.pingbox, '');
      return;
    }
    setText(el.pingbox, jitter >= 1 ? `Ping ${rtt} ms · ±${Math.round(jitter)} ms` : `Ping ${rtt} ms`);
  },

  banner(text, small = '', cls = '', ms = 2500) {
    el.banner.textContent = '';
    el.banner.className = cls;
    el.banner.appendChild(document.createTextNode(text));
    if (small) {
      const s = document.createElement('small');
      s.textContent = small;
      el.banner.appendChild(s);
    }
    el.banner.style.display = '';
    clearTimeout(bannerTimer);
    if (ms > 0) bannerTimer = setTimeout(() => { el.banner.style.display = 'none'; }, ms);
  },

  hideBanner() {
    clearTimeout(bannerTimer);
    el.banner.style.display = 'none';
  },

  setInteractHint(text = '') {
    if (!el.interactHint) return;
    setText(el.interactHint, text || '');
    el.interactHint.classList.toggle('hidden', !text);
  },

  setFloor(text = '') {
    if (!el.floorBadge) return;
    setText(el.floorBadge, text || '');
    el.floorBadge.classList.toggle('hidden', !text);
  },

  setFlashlight(on, keyLabel = 'P') {
    if (!el.flashlightBadge) return;
    setText(el.flashlightBadge, `[${keyLabel || 'P'}] Đèn pin: ${on ? 'BẬT' : 'TẮT'}`);
    setClass(el.flashlightBadge, 'on', on);
  },

  setSpectate(text, thirdPerson = false, canSwitch = false) {
    if (el.spectateText) {
      setText(el.spectateText, text || '');
      if (el.spectate) el.spectate.classList.toggle('hidden', !text);
      if (el.btnSpecMode) {
        el.btnSpecMode.classList.toggle('hidden', !canSwitch);
        setText(el.btnSpecMode, thirdPerson ? '[V] Góc nhìn thứ 3' : '[V] Góc nhìn thứ 1');
      }
    } else {
      setText(el.spectate, text || '');
    }
  },

  hitmarker(kill, head) {
    el.hitmarker.classList.add('show');
    setClass(el.hitmarker, 'kill', kill);
    setClass(el.hitmarker, 'head', head && !kill);
    clearTimeout(hitTimer);
    hitTimer = setTimeout(() => el.hitmarker.classList.remove('show'), head ? 140 : 90);
  },

  damagePop(dmg, head) {
    const s = document.createElement('span');
    s.textContent = String(dmg);
    if (head) s.classList.add('head');
    s.style.left = 14 + Math.round(Math.random() * 16) + 'px';
    el.pops.appendChild(s);
    while (el.pops.children.length > 6) el.pops.removeChild(el.pops.firstChild);
    setTimeout(() => s.remove(), 720);
  },

  damageIndicator(rel) {
    const i = el.dmgdir.firstElementChild;
    i.style.transform = `rotate(${(-rel).toFixed(3)}rad)`;
    el.dmgdir.classList.add('show');
    clearTimeout(dirTimer);
    dirTimer = setTimeout(() => el.dmgdir.classList.remove('show'), 150);
  },

  setCrosshair(gap) {
    const g = Math.round(gap);
    if (el.crosshair._g !== g) {
      el.crosshair._g = g;
      el.crosshair.style.setProperty('--gap', g + 'px');
    }
  },

  setStats(text) {
    el.stats.textContent = text;
  },

  toggleStats() {
    el.stats.classList.toggle('hidden');
    return !el.stats.classList.contains('hidden');
  },

  setStatsVisible(on) {
    el.stats.classList.toggle('hidden', !on);
  },

  statsVisible() {
    return !el.stats.classList.contains('hidden');
  },

  vignette() {
    el.vignette.classList.add('show');
    clearTimeout(vigTimer);
    vigTimer = setTimeout(() => el.vignette.classList.remove('show'), 120);
  },

  killfeed(killer, victim, weaponIdOrName, head, meId, wallbang = false) {
    const row = document.createElement('div');
    const k = document.createElement('span');
    k.textContent = killer.name;
    k.className = killer.team === 'A' ? 'r' : 'b';

    const wid = resolveWeaponId(weaponIdOrName);
    const w = document.createElement('span');
    w.className = 'w';
    w.innerHTML = weaponSvg(wid, 'kf-svg');
    if (wallbang) {
      const wb = document.createElement('span');
      wb.className = 'kf-wb';
      wb.title = 'Xuyên tường';
      wb.textContent = '⫸';
      w.appendChild(wb);
    }
    if (head) {
      const hs = document.createElement('span');
      hs.className = 'kf-hs';
      hs.title = 'Headshot';
      hs.textContent = '⊕';
      w.appendChild(hs);
    }

    const v = document.createElement('span');
    v.textContent = victim.name;
    v.className = victim.team === 'A' ? 'r' : 'b';
    row.append(k, w, v);
    if (killer.id === meId || victim.id === meId) row.classList.add('me');
    el.killfeed.appendChild(row);
    while (el.killfeed.children.length > 5) el.killfeed.removeChild(el.killfeed.firstChild);
    setTimeout(() => row.remove(), 6000);
  },

  showClickPlay(on) {
    el.clickplay.classList.toggle('hidden', !on);
  },

  showScoreboard(on, room, meId) {
    if (on) this.renderScoreboard(room, meId);
    el.scoreboard.classList.toggle('hidden', !on);
  },

  renderScoreboard(room, meId) {
    if (!room) return;
    const sb = el.scoreboard;
    sb.textContent = '';
    const cols = document.createElement('div');
    cols.className = 'cols';
    for (const team of ['A', 'B']) {
      const col = document.createElement('div');
      col.className = team === 'A' ? 'red' : 'blue';
      const h = document.createElement('h3');
      const t = document.createElement('span');
      t.textContent = TEAM_NAMES[team];
      const sc = document.createElement('span');
      sc.textContent = team === 'A' ? room.scoreA : room.scoreB;
      h.append(t, sc);
      col.appendChild(h);

      const table = document.createElement('table');
      const head = document.createElement('tr');
      for (const label of ['Tên', 'Hạ', 'Chết']) {
        const th = document.createElement('th');
        th.textContent = label;
        head.appendChild(th);
      }
      table.appendChild(head);
      const players = room.players.filter((p) => p.team === team).sort((a, b) => b.k - a.k || a.d - b.d);
      for (const p of players) {
        const tr = document.createElement('tr');
        if (p.id === meId) tr.classList.add('me');
        if (!p.alive) tr.classList.add('dead');
        for (const val of [p.name + (p.on ? '' : ' (mất kết nối)'), p.k, p.d]) {
          const td = document.createElement('td');
          td.textContent = val;
          tr.appendChild(td);
        }
        table.appendChild(tr);
      }
      col.appendChild(table);
      cols.appendChild(col);
    }
    sb.appendChild(cols);
  },
};
