// Hướng dẫn tương tác cho người mới (Onboarding Checklist) trong chế độ Tập bắn / Khởi đầu.

const KEY = 'hachihi.onboardingDone';

export const ONBOARDING_TASKS = [
  { id: 'move', label: 'Di chuyển bằng W / A / S / D' },
  { id: 'look', label: 'Xoay chuột ngắm xung quanh' },
  { id: 'shoot', label: 'Bấm chuột trái để bắn' },
  { id: 'reload', label: 'Thay đạn bằng phím R' },
  { id: 'inspect', label: 'Kiểm tra vũ khí bằng phím F' },
  { id: 'kill', label: 'Hạ gục 3 mục tiêu trong phòng tập' },
];

export class OnboardingChecklist {
  constructor(rootEl) {
    this.rootEl = rootEl;
    this.active = false;
    this.kills = 0;
    this.doneSet = new Set();
    this.completedBefore = this._loadDone();
  }

  _loadDone() {
    try { return localStorage.getItem(KEY) === '1'; } catch { return false; }
  }

  _saveDone() {
    this.completedBefore = true;
    try { localStorage.setItem(KEY, '1'); } catch { /* ignore */ }
  }

  resetProgress() {
    this.completedBefore = false;
    this.doneSet.clear();
    this.kills = 0;
    try { localStorage.removeItem(KEY); } catch { /* ignore */ }
    this.render();
  }

  start(force = false) {
    if (!force && this.completedBefore) {
      this.stop();
      return false;
    }
    this.active = true;
    this.kills = 0;
    this.doneSet.clear();
    this.render();
    return true;
  }

  stop() {
    this.active = false;
    if (this.rootEl) this.rootEl.classList.add('hidden');
  }

  mark(id) {
    if (!this.active || this.doneSet.has(id)) return false;
    if (id === 'kill') {
      this.kills++;
      if (this.kills < 3) {
        this.render();
        return false;
      }
    }
    this.doneSet.add(id);
    if (this.doneSet.size >= ONBOARDING_TASKS.length) {
      this._saveDone();
      setTimeout(() => this.stop(), 3500);
    }
    this.render();
    return true;
  }

  render() {
    if (!this.rootEl) return;
    if (!this.active) {
      this.rootEl.classList.add('hidden');
      return;
    }
    this.rootEl.classList.remove('hidden');
    const allDone = this.doneSet.size >= ONBOARDING_TASKS.length;
    this.rootEl.textContent = '';

    const head = document.createElement('div');
    head.className = 'ob-head';
    const title = document.createElement('strong');
    title.textContent = allDone ? 'HOÀN THÀNH TẬP HUẤN!' : 'HƯỚNG DẪN TÂN BINH';
    const skip = document.createElement('button');
    skip.type = 'button';
    skip.className = 'mini';
    skip.textContent = 'Bỏ qua';
    skip.onclick = () => { this._saveDone(); this.stop(); };
    head.append(title, skip);
    this.rootEl.appendChild(head);

    const list = document.createElement('ul');
    list.className = 'ob-list';
    for (const t of ONBOARDING_TASKS) {
      const li = document.createElement('li');
      const ok = this.doneSet.has(t.id);
      if (ok) li.classList.add('done');
      const label = t.id === 'kill' && !ok ? `${t.label} (${this.kills}/3)` : t.label;
      li.textContent = (ok ? '✓ ' : '○ ') + label;
      list.appendChild(li);
    }
    this.rootEl.appendChild(list);
  }
}
