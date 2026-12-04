// HUD tiền/giáp/lựu đạn, menu mua đồ CS-style (phím B + Mua lại F2) và thông báo nhỏ.
import { WEAPONS, GEAR } from '../weapons/weapons.js';
import { WEAPON_META, weaponSvg, weaponStats } from './weaponIcons.js';

const LAYOUT = [
  { cat: 'secondary', title: 'SÚNG PHỤ', items: ['deagle'] },
  { cat: 'smg', title: 'TIỂU LIÊN / SHOTGUN', items: ['smg', 'shotgun', 'autoshotgun'] },
  { cat: 'rifle', title: 'SÚNG TRƯỜNG', items: ['ak', 'rifle'] },
  { cat: 'heavy', title: 'HẠNG NẶNG', items: ['sniper', 'lmg'] },
  { cat: 'gear', title: 'TRANG BỊ', items: ['armor', 'frag', 'smoke'] },
];

const TABS = [
  { id: 'all', label: 'Tất cả' },
  { id: 'rifle', label: 'Súng trường' },
  { id: 'smg', label: 'SMG / Shotgun' },
  { id: 'heavy', label: 'Bắn tỉa / LMG' },
  { id: 'secondary', label: 'Súng phụ' },
  { id: 'gear', label: 'Trang bị' },
];

const KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'KeyQ'];
const KEY_LABEL = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'Q'];
const ORDER = LAYOUT.flatMap((g) => g.items);

const info = (id) => WEAPONS[id] || GEAR[id];

export class Shop {
  constructor(hudEl, send) {
    this.send = send;
    this.open = false;
    this.self = null;
    this.economy = true;
    this.keyLabel = 'B';
    this.activeTab = 'all';
    this.selectedId = 'rifle';
    this.lastLoadout = { primary: 'rifle', secondary: '', armor: true, frag: true, smoke: false };
    this.currentPurchases = [];

    this.box = document.createElement('div');
    this.box.id = 'moneybox';
    this.box.innerHTML = '$<b id="money">0</b><span id="armorbox"></span><span id="nadebox"></span>';
    hudEl.appendChild(this.box);
    this.moneyEl = this.box.querySelector('#money');
    this.armorEl = this.box.querySelector('#armorbox');
    this.nadeEl = this.box.querySelector('#nadebox');

    this.menu = document.createElement('div');
    this.menu.id = 'buymenu';
    this.menu.className = 'hidden';
    document.body.appendChild(this.menu);

    this.menu.addEventListener('click', (e) => {
      const tabBtn = e.target.closest('[data-bmtab]');
      if (tabBtn) {
        e.stopPropagation();
        this.activeTab = tabBtn.dataset.bmtab;
        this.render();
        return;
      }
      const rebuyBtn = e.target.closest('[data-act="rebuy"]');
      if (rebuyBtn) {
        e.stopPropagation();
        this.rebuy();
        return;
      }
      const closeBtn = e.target.closest('[data-act="closebm"]');
      if (closeBtn) {
        e.stopPropagation();
        this.setOpen(false);
        return;
      }
      const it = e.target.closest('[data-item]');
      if (it) {
        e.stopPropagation();
        this.selectedId = it.dataset.item;
        this.buy(it.dataset.item);
      }
    });

    this.menu.addEventListener('mouseover', (e) => {
      const it = e.target.closest('[data-item]');
      if (!it || it.dataset.item === this.selectedId) return;
      this.selectedId = it.dataset.item;
      this._updateInspector();
    });

    this.toastEl = document.createElement('div');
    this.toastEl.id = 'toast';
    hudEl.appendChild(this.toastEl);
    this.toastT = 0;
  }

  notePurchased(id) {
    if (!id) return;
    const w = WEAPONS[id];
    if (w) {
      if (w.cat === 'primary') this.lastLoadout.primary = id;
      else if (w.cat === 'secondary') this.lastLoadout.secondary = id;
    } else if (id === 'armor') {
      this.lastLoadout.armor = true;
    } else if (id === 'frag') {
      this.lastLoadout.frag = true;
    } else if (id === 'smoke') {
      this.lastLoadout.smoke = true;
    }
    if (!this.currentPurchases.includes(id)) this.currentPurchases.push(id);
  }

  buy(id) {
    this.notePurchased(id);
    this.send({ t: 'buy', item: id });
  }

  rebuy() {
    const s = this.self || {};
    if (!this.economy || !s.alive) return false;
    const owned = s.owned || [];
    const nades = s.nades || [0, 0];
    const items = [];
    if (this.lastLoadout.primary && !owned.includes(this.lastLoadout.primary)) items.push(this.lastLoadout.primary);
    if (this.lastLoadout.secondary && !owned.includes(this.lastLoadout.secondary)) items.push(this.lastLoadout.secondary);
    if (this.lastLoadout.armor && (s.armor || 0) < 100) items.push('armor');
    if (this.lastLoadout.frag && !nades[0]) items.push('frag');
    if (this.lastLoadout.smoke && !nades[1]) items.push('smoke');
    if (!items.length) {
      this.toast('Trang bị của bạn đã đầy đủ như vòng trước.');
      return true;
    }
    let boughtAny = false;
    let budget = s.money || 0;
    for (const id of items) {
      const item = info(id);
      if (item && budget >= item.price) {
        budget -= item.price;
        this.send({ t: 'buy', item: id });
        boughtAny = true;
      }
    }
    if (!boughtAny) this.toast('Không đủ tiền để mua lại bộ đồ vòng trước.', 'err');
    return true;
  }

  handleKey(code) {
    if (code === 'F2') {
      return this.rebuy();
    }
    if (!this.open) return false;
    const i = KEYS.indexOf(code);
    if (i < 0 || !ORDER[i]) return false;
    this.selectedId = ORDER[i];
    this.buy(ORDER[i]);
    return true;
  }

  setOpen(on) {
    this.open = on;
    this.menu.classList.toggle('hidden', !on);
    if (on) this.render();
  }

  toggle() {
    this.setOpen(!this.open);
  }

  update(self, economy) {
    this.self = self;
    this.economy = economy;
    this.box.classList.toggle('hidden', !economy);
    this.moneyEl.textContent = (self.money || 0).toLocaleString('en-US');
    this.armorEl.textContent = self.armor > 0 ? ` · Giáp ${self.armor}` : '';
    const n = self.nades || [0, 0];
    this.nadeEl.textContent = (n[0] ? ' · [G] Nổ' : '') + (n[1] ? ' · [H] Khói' : '');
    if (this.open) this.render();
  }

  _buildInspectorHtml(id) {
    const d = info(id) || WEAPONS.rifle;
    const meta = WEAPON_META[id] || { role: 'Trang bị', desc: '' };
    const st = WEAPONS[id] ? weaponStats(d) : null;
    const bars = st
      ? `<div class="bm-bars">
          <div class="bm-bar"><span>Sát thương</span><div><i style="width:${st.damage}%"></i></div><b>${st.damage}</b></div>
          <div class="bm-bar"><span>Tốc độ bắn</span><div><i style="width:${st.rof}%"></i></div><b>${st.rof}</b></div>
          <div class="bm-bar"><span>Xuyên giáp</span><div><i style="width:${st.pen}%"></i></div><b>${st.pen}%</b></div>
          <div class="bm-bar"><span>Cơ động</span><div><i style="width:${st.mobility}%"></i></div><b>${st.mobility}</b></div>
        </div>`
      : `<div class="bm-gear-note">${meta.desc}</div>`;
    return `
      <div class="bm-inspect-head">
        <div>
          <div class="bm-inspect-role">${meta.role}</div>
          <h5>${d.name}</h5>
        </div>
        <div class="bm-inspect-price">$${d.price}</div>
      </div>
      <div class="bm-inspect-art">${weaponSvg(id, 'bm-svg-large')}</div>
      <p class="bm-inspect-desc">${meta.desc}</p>
      ${bars}
    `;
  }

  _updateInspector() {
    const box = this.menu.querySelector('#bmInspector');
    if (box) box.innerHTML = this._buildInspectorHtml(this.selectedId);
  }

  render() {
    const s = this.self || {};
    const money = s.money || 0;
    const owned = s.owned || [];
    const groups = this.activeTab === 'all' ? LAYOUT : LAYOUT.filter((g) => g.cat === this.activeTab);

    const tabsHtml = TABS.map((t) =>
      `<button type="button" class="bm-tab ${this.activeTab === t.id ? 'active' : ''}" data-bmtab="${t.id}">${t.label}</button>`
    ).join('');

    let colsHtml = '';
    for (const g of groups) {
      colsHtml += `<div class="bm-col"><h4>${g.title}</h4>`;
      for (const id of g.items) {
        const d = info(id);
        const k = KEY_LABEL[ORDER.indexOf(id)];
        const has = owned.includes(id)
          || (id === 'armor' && s.armor >= 100)
          || (id === 'frag' && (s.nades || [])[0] >= 1)
          || (id === 'smoke' && (s.nades || [])[1] >= 1);
        const cls = [has ? 'have' : money < d.price ? 'poor' : '', this.selectedId === id ? 'selected' : ''].filter(Boolean).join(' ');
        const extra = WEAPONS[id] ? `Xuyên tường ${Math.round((d.pen || 0) * 100)}%` : (WEAPON_META[id]?.role || '');
        colsHtml += `
          <div class="bm-item ${cls}" data-item="${id}">
            <span class="k">${k}</span>
            <span class="bm-ico">${weaponSvg(id, 'bm-svg')}</span>
            <span class="n">${d.name}<small>${extra}</small></span>
            <span class="p">${has ? 'ĐÃ CÓ' : '$' + d.price}</span>
          </div>`;
      }
      colsHtml += '</div>';
    }

    this.menu.innerHTML = `
      <div class="bm-head">
        <div>
          <b>CỬA HÀNG TÁC CHIẾN</b>
          <small>Phím 1–0 / Q để mua nhanh · ${this.keyLabel} đóng</small>
        </div>
        <div class="bm-head-right">
          <button type="button" class="bm-rebuy" data-act="rebuy" title="Mua lại bộ đồ vòng trước (F2)">Mua lại [F2]</button>
          <span class="bm-cash">$${money.toLocaleString('en-US')}</span>
          <button type="button" class="mini" data-act="closebm" aria-label="Đóng cửa hàng">✕</button>
        </div>
      </div>
      <div class="bm-tabs">${tabsHtml}</div>
      <div class="bm-body">
        <div class="bm-cols">${colsHtml}</div>
        <aside id="bmInspector" class="bm-inspector">${this._buildInspectorHtml(this.selectedId)}</aside>
      </div>
    `;
  }

  toast(text, kind = '') {
    this.toastEl.textContent = text;
    this.toastEl.className = 'show ' + kind;
    clearTimeout(this.toastT);
    this.toastT = setTimeout(() => { this.toastEl.className = ''; }, 2600);
  }
}
