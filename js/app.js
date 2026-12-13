/* GemBox 互動式 Gem 教學寶庫 — 主程式 */
'use strict';

/* ---------- 基本工具 ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const root = document.documentElement;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const darkScheme = matchMedia('(prefers-color-scheme: dark)');
const hoverable = matchMedia('(hover: hover) and (pointer: fine)');
const esc = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

const store = {
  get(key, fallback) {
    try { return JSON.parse(localStorage.getItem('gemBox.' + key)) ?? fallback; } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem('gemBox.' + key, JSON.stringify(value)); } catch { /* 私密模式等情況無法儲存 */ }
  }
};

const DEFAULTS = { sound: 'on', device: 'auto', layout: 'auto', lang: 'zh', font: 'standard', theme: 'system', view: 'grid' };
const opt = { ...DEFAULTS, ...store.get('settings', {}) };
let saved = store.get('saved', []);
let recent = store.get('recent', []);
const learned = new Set(store.get('learned', []));

const state = { tab: 'explore', cat: 'all', sort: 'id', limit: 24, results: [], current: null, sections: [], zoom: store.get('zoom', 1) };
const L = (zh, en) => (opt.lang === 'en' ? en : zh);

const CATS = {
  all: { icon: 'grid', emoji: '🌈', zh: '全部', en: 'All' },
  t: { icon: 'bolt', emoji: '⚡', zh: '效率工具', en: 'Productivity' },
  e: { icon: 'cap', emoji: '🎓', zh: '學習教育', en: 'Education' },
  w: { icon: 'pen', emoji: '✍️', zh: '語言寫作', en: 'Writing' },
  d: { icon: 'palette', emoji: '🎨', zh: '創意設計', en: 'Design' },
  c: { icon: 'code', emoji: '💻', zh: '程式科技', en: 'Technology' },
  l: { icon: 'heart', emoji: '💼', zh: '生活職涯', en: 'Life & career' }
};
const TABS = {
  explore: { icon: 'compass', zh: '探索 Gem', en: 'Explore', short: ['探索', 'Explore'] },
  learn: { icon: 'school', zh: '學習教室', en: 'Learn', short: ['學習', 'Learn'] },
  saved: { icon: 'bookmark', zh: '我的收藏', en: 'Saved', short: ['收藏', 'Saved'] },
  recent: { icon: 'history', zh: '最近瀏覽', en: 'Recent', short: ['最近', 'Recent'] }
};
const catName = k => L(CATS[k].zh, CATS[k].en);
const byId = id => GEMS.find(g => g.id === id);
const NO_REF = '未附加參考資料';
const NO_TOOL = '沒有預設工具';

/* 搜尋索引 */
const INDEX = new Map(GEMS.map(g => [g.id, [g.title, '#' + g.id, ...g.summary, g.description, g.tool, g.references, g.instructions, CATS[g.category].zh, CATS[g.category].en].join('\n').toLowerCase()]));
const COUNTS = GEMS.reduce((m, g) => (m[g.category] = (m[g.category] || 0) + 1, m), {});

/* 讓提示與特效顯示在對話框之上（使用 popover 頂層） */
function toTop(el) {
  if (!el.showPopover) return;
  try { if (el.matches(':popover-open')) el.hidePopover(); el.showPopover(); } catch { /* 不支援時維持一般圖層 */ }
}

/* ---------- 音效（Web Audio 即時合成，不需音檔） ---------- */
const Sound = (() => {
  let ctx;
  function tone(freq, dur, { type = 'sine', vol = 0.05, delay = 0, slide = 0 } = {}) {
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(slide, t + dur);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }
  function whoosh(dur = 0.28, vol = 0.05, up = true) {
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    src.buffer = buf;
    filter.type = 'bandpass';
    filter.Q.value = 1.2;
    const t = ctx.currentTime;
    filter.frequency.setValueAtTime(up ? 500 : 2400, t);
    filter.frequency.exponentialRampToValueAtTime(up ? 2600 : 450, t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start();
  }
  const patterns = {
    tap: () => tone(900, 0.06, { type: 'triangle', vol: 0.035 }),
    toggle: () => { tone(620, 0.05, { type: 'square', vol: 0.018 }); tone(930, 0.06, { type: 'square', vol: 0.014, delay: 0.04 }); },
    open: () => { whoosh(0.22, 0.035, true); tone(540, 0.18, { slide: 880, vol: 0.03 }); },
    close: () => { whoosh(0.2, 0.03, false); tone(720, 0.14, { slide: 440, vol: 0.025 }); },
    copy: () => { tone(784, 0.12, { vol: 0.05 }); tone(1175, 0.24, { vol: 0.05, delay: 0.08 }); },
    save: () => [659, 784, 988, 1319].forEach((f, i) => tone(f, 0.16, { vol: 0.04, delay: i * 0.055 })),
    unsave: () => { tone(587, 0.12, { vol: 0.04 }); tone(392, 0.2, { vol: 0.04, delay: 0.08 }); },
    success: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.22, { type: 'triangle', vol: 0.05, delay: i * 0.07 })),
    error: () => { tone(260, 0.16, { type: 'sawtooth', vol: 0.03 }); tone(196, 0.26, { type: 'sawtooth', vol: 0.03, delay: 0.12 }); },
    tick: () => tone(1500 + Math.random() * 300, 0.035, { type: 'square', vol: 0.014 }),
    page: () => whoosh(0.18, 0.03, true),
    pop: () => tone(420, 0.09, { slide: 1100, vol: 0.04 })
  };
  return {
    play(name) {
      if (opt.sound !== 'on') return;
      try {
        ctx ??= new (window.AudioContext || window.webkitAudioContext)();
        if (ctx.state === 'suspended') ctx.resume();
        patterns[name]?.();
      } catch { /* 音效為選用功能 */ }
    }
  };
})();

/* ---------- 彩帶特效 ---------- */
const Confetti = (() => {
  const canvas = $('#fx'), ctx = canvas.getContext('2d');
  const COLORS = ['#7c4dff', '#ff4fa3', '#ffb547', '#22d3ee', '#34d399', '#f97316', '#facc15'];
  let parts = [], running = false;
  function size() {
    const r = devicePixelRatio || 1;
    canvas.width = innerWidth * r; canvas.height = innerHeight * r;
    ctx.setTransform(r, 0, 0, r, 0, 0);
  }
  function loop() {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    parts = parts.filter(p => p.life > 0);
    for (const p of parts) {
      p.vy += p.g; p.vx *= 0.985; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life -= 1;
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.life / 30);
      ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.c;
      if (p.star) { ctx.font = p.s * 2 + 'px sans-serif'; ctx.fillText('✦', -p.s, p.s); }
      else ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
      ctx.restore();
    }
    if (parts.length) requestAnimationFrame(loop);
    else { running = false; ctx.clearRect(0, 0, innerWidth, innerHeight); try { canvas.hidePopover?.(); } catch { /* 略過 */ } }
  }
  function burst(x = innerWidth / 2, y = innerHeight / 2, n = 70, spread = 1) {
    if (reduceMotion.matches) return;
    if (!running) size();
    toTop(canvas);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = (2 + Math.random() * 6) * spread;
      parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 4, g: 0.18, s: 6 + Math.random() * 6, c: COLORS[i % COLORS.length], rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3, life: 70 + Math.random() * 40, star: Math.random() < 0.25 });
    }
    if (!running) { running = true; requestAnimationFrame(loop); }
  }
  return { burst, fromEl(el, n = 40) { const r = el.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, n, 0.7); } };
})();

/* ---------- 提示訊息 ---------- */
let toastTimer;
function notify(msg) {
  const toast = $('#toast');
  toTop(toast);
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2200);
}

/* ---------- 版面、色系、字體 ---------- */
function applyPrefs() {
  root.lang = L('zh-Hant', 'en');
  root.dataset.theme = opt.theme === 'system' ? (darkScheme.matches ? 'dark' : 'light') : opt.theme;
  root.dataset.font = opt.font;
  root.dataset.view = opt.view;
  window.applyLayout(opt);
  $('meta[name=theme-color]').content = root.dataset.theme === 'dark' ? '#15142b' : '#7c4dff';
  root.style.setProperty('--hdr', $('#topbar').offsetHeight + 'px');
}
darkScheme.addEventListener('change', () => { applyPrefs(); });
let resizeTimer;
addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(applyPrefs, 120); });
new ResizeObserver(() => root.style.setProperty('--hdr', $('#topbar').offsetHeight + 'px')).observe($('#topbar'));

function setLabel(el, text) { el.title = text; el.setAttribute('aria-label', text); }
function iconBtn(action, key, text, extra = '', cls = '') {
  return `<button class="${cls}" data-action="${action}" aria-label="${esc(text)}" title="${esc(text)}" ${extra}>${icon(key)}</button>`;
}

/* ---------- 外框（頁首、分頁、頁尾） ---------- */
function renderChrome() {
  applyPrefs();
  document.title = L('GemBox · 我的 Gem 寶庫', 'GemBox · My Gem library');
  $('.skip').textContent = L('跳到主要內容', 'Skip to content');
  $('#tabs').setAttribute('aria-label', L('主選單', 'Main menu'));
  $('#tabs').innerHTML = Object.entries(TABS).map(([k, v]) =>
    `<button data-tab="${k}" aria-current="${k === state.tab ? 'page' : 'false'}">${icon(v.icon, 20)}<span>${L(v.zh, v.en)}</span>${k === 'saved' && saved.length ? `<em class="count">${saved.length}</em>` : ''}</button>`).join('');
  $('#bottom-nav').setAttribute('aria-label', L('主選單', 'Main menu'));
  $('#bottom-nav').innerHTML = Object.entries(TABS).map(([k, v]) =>
    `<button data-tab="${k}" aria-current="${k === state.tab ? 'page' : 'false'}">${icon(v.icon, 23)}<span>${L(...v.short)}</span>${k === 'saved' && saved.length ? `<em class="count">${saved.length}</em>` : ''}</button>`).join('');

  const rnd = $('#btn-random'), snd = $('#btn-sound'), set = $('#btn-settings');
  rnd.innerHTML = icon('dice', 22) + `<span>${L('抽一個', 'Surprise')}</span>`;
  setLabel(rnd, L('隨機抽一個 Gem', 'Pick a random Gem'));
  const on = opt.sound === 'on';
  snd.innerHTML = icon(on ? 'volume' : 'mute', 22);
  snd.setAttribute('aria-pressed', on);
  setLabel(snd, on ? L('關閉音效', 'Mute sounds') : L('開啟音效', 'Enable sounds'));
  set.innerHTML = icon('settings', 22) + `<span>${L('設定', 'Settings')}</span>`;
  setLabel(set, L('⚙️ 顯示與操作設定', '⚙️ Display & controls'));

  renderHero();
  renderFooter();
  $('#top').innerHTML = icon('up', 24);
  setLabel($('#top'), L('回到頂端', 'Back to top'));
  if (state.tab === 'learn') renderLearn(); else renderLibrary();
}

function renderHero() {
  $('#hero-eyebrow').innerHTML = `<span>✨</span>${L(`${GEMS.length} 個精選 Gemini Gem・互動教學寶庫`, `${GEMS.length} curated Gemini Gems · Interactive guide`)}`;
  $('#hero-title').innerHTML = L('我的 <strong>Gem</strong> 寶庫', 'My <strong>Gem</strong> library') + '<b class="twinkle" aria-hidden="true">✦</b>';
  $('#hero-lead').textContent = L('一鍵搜尋、閱讀與複製 Gem 指令，再到「學習教室」學會打造屬於你的 AI 助手！', 'Search, read and copy Gem prompts — then visit Learn to build your own AI helper!');
  $('#search-icon').innerHTML = icon('search', 24);
  const q = $('#query');
  q.placeholder = L('搜尋名稱、關鍵字或 #編號…', 'Search name, keyword or #number…');
  q.setAttribute('aria-label', L('搜尋 Gem', 'Search Gems'));
  $('#clear').innerHTML = icon('close', 20);
  setLabel($('#clear'), L('清除搜尋', 'Clear search'));
  const hot = opt.lang === 'en'
    ? ['學習單', '簡報', '圖片', '英文', '評分', '教案', '程式']
    : ['學習單', '簡報', '圖片', '英文', '評分', '教案', '程式', '自主學習'];
  $('#hot').innerHTML = `<span>${L('🔥 熱門：', '🔥 Try:')}</span>` + hot.map(w => `<button data-hot="${w}">${w}</button>`).join('');
  const stats = [
    ['💎', GEMS.length, L('個 Gem', 'Gems'), 'explore'],
    ['🗂️', Object.keys(COUNTS).length, L('大分類', 'categories'), 'explore'],
    ['🔖', saved.length, L('個收藏', 'saved'), 'saved'],
    ['🏆', learned.size + '/5', L('課程完成', 'lessons done'), 'learn']
  ];
  $('#stats').innerHTML = stats.map(([e, n, t, go], i) =>
    `<button class="stat" data-tab="${go}" style="--i:${i}"><span class="stat-emoji">${e}</span><b data-count="${n}">${n}</b><small>${t}</small></button>`).join('');
  countUp();
}

function countUp() {
  if (reduceMotion.matches) return;
  $$('#stats b[data-count]').forEach(el => {
    const target = parseInt(el.dataset.count, 10), suffix = String(el.dataset.count).replace(/^\d+/, '');
    if (!target) return;
    let start;
    const step = ts => {
      start ??= ts;
      const p = Math.min(1, (ts - start) / 900);
      el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3))) + suffix;
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}

function renderFooter() {
  $('#footer').innerHTML = `<div class="wrap foot">
    <div class="foot-brand"><img src="assets/gem.svg" alt="" width="30" height="30"><b>GemBox</b><span>${L('互動式 Gem 教學寶庫', 'Interactive Gem guide')}</span></div>
    <p>${L('收錄', 'Includes')} ${GEMS.length} ${L('個 Gem・支援手機、平板、電腦・可安裝為 App 並離線使用', 'Gems · Works on phone, tablet & desktop · Installable & offline-ready')}</p>
    <p class="keys">${icon('key', 18)} <kbd>/</kbd> ${L('搜尋', 'Search')}　<kbd>R</kbd> ${L('隨機', 'Random')}　<kbd>,</kbd> ${L('設定', 'Settings')}　<kbd>←</kbd><kbd>→</kbd> ${L('切換 Gem', 'Prev / next')}　<kbd>Esc</kbd> ${L('關閉', 'Close')}</p>
  </div>`;
}

/* ---------- 搜尋與清單 ---------- */
const terms = () => [...new Set($('#query').value.trim().toLowerCase().split(/\s+/).filter(Boolean))];

function hl(text, words) {
  if (!words.length) return esc(text);
  const lower = text.toLowerCase();
  let pos = 0, html = '';
  while (pos < text.length) {
    let hit = -1, size = 0;
    for (const w of words) {
      const i = lower.indexOf(w, pos);
      if (i !== -1 && (hit === -1 || i < hit)) { hit = i; size = w.length; }
    }
    if (hit === -1) return html + esc(text.slice(pos));
    html += esc(text.slice(pos, hit)) + '<mark>' + esc(text.slice(hit, hit + size)) + '</mark>';
    pos = hit + size;
  }
  return html;
}

const charCount = g => g.instructions.replace(/\s/g, '').length;
const readMins = g => Math.max(1, Math.round(charCount(g) / 450));

function bookmarkBtn(g) {
  const on = saved.includes(g.id);
  return iconBtn('save', 'bookmark', on ? L('移除收藏', 'Remove bookmark') : L('加入收藏', 'Save Gem'), `aria-pressed="${on}"`, 'bm');
}

function card(g, words, i) {
  let preview = L(...g.summary);
  const miss = words.find(w => !(g.title + ' ' + preview).toLowerCase().includes(w));
  if (miss) {
    const src = [g.instructions, g.description, g.references, g.tool].find(s => s.toLowerCase().includes(miss));
    if (src) {
      const at = Math.max(0, src.toLowerCase().indexOf(miss) - 14);
      preview = (at ? '…' : '') + src.slice(at, at + 110).replace(/\n/g, ' ');
    }
  }
  const hasRef = g.references !== NO_REF;
  return `<article class="card" data-id="${g.id}" data-cat="${g.category}" style="--i:${i % 24}">
    <div class="card-top">${artwork(g, 'c')}<div class="card-title">
      <h3><button class="link" data-action="open">${hl(g.title, words)}</button></h3>
      <div class="meta"><span class="cat-chip">${CATS[g.category].emoji} ${catName(g.category)}</span><span class="num">#${g.id}</span></div>
    </div></div>
    ${bookmarkBtn(g)}
    <p class="summary">${hl(preview, words)}</p>
    <div class="facts"><span>📝 ${charCount(g).toLocaleString()} ${L('字', 'chars')}</span><span>⏱️ ${readMins(g)} ${L('分鐘', 'min')}</span>${hasRef ? `<span>📎 ${L('附參考資料', 'Has files')}</span>` : ''}</div>
    <div class="card-foot">
      <button class="btn-soft" data-action="copy">${icon('copy', 18)}${L('複製指令', 'Copy prompt')}</button>
      <button class="btn-go" data-action="open" tabindex="-1">${L('查看內容', 'View')}${icon('arrow', 18)}</button>
    </div>
  </article>`;
}

function filterResults() {
  const words = terms();
  const ids = state.tab === 'recent' ? recent : saved;
  let list = GEMS.filter(g => (state.tab === 'explore' || ids.includes(g.id))
    && (state.cat === 'all' || g.category === state.cat)
    && words.every(w => INDEX.get(g.id).includes(w)));
  if (state.sort === 'time') list.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  else if (state.sort === 'title') list.sort((a, b) => a.title.localeCompare(b.title, 'zh-Hant'));
  else if (state.sort === 'reverse') list.reverse();
  else if (state.sort === 'long') list.sort((a, b) => charCount(b) - charCount(a));
  else if (state.sort === 'short') list.sort((a, b) => charCount(a) - charCount(b));
  return list;
}

function renderLibrary(reset = false) {
  if (reset) state.limit = 24;
  const words = terms();
  const isExplore = state.tab === 'explore';
  $('#view-library').hidden = false;
  $('#view-learn').hidden = true;
  $('#hero').hidden = !isExplore;
  $('#page-head').hidden = isExplore;
  if (!isExplore) {
    const t = TABS[state.tab];
    $('#page-head').innerHTML = `<div class="wrap ph"><span class="ph-icon">${icon(t.icon, 34)}</span><div>
      <h1>${L(t.zh, t.en)}</h1><p>${state.tab === 'saved'
        ? L('點選卡片右上角的書籤即可收藏，收藏會保存在這台裝置的瀏覽器中。', 'Tap the bookmark on any card to save it on this device.')
        : L('最近開啟的 50 個 Gem 會依時間排列在這裡。', 'The last 50 Gems you opened appear here.')}</p></div>
      ${state.tab === 'recent' && recent.length ? `<button class="btn-outline" data-action="clear-recent">${icon('refresh', 18)}${L('清除紀錄', 'Clear history')}</button>` : ''}</div>`;
  }

  // 分類
  const pool = isExplore ? GEMS : GEMS.filter(g => (state.tab === 'recent' ? recent : saved).includes(g.id));
  const cnt = pool.reduce((m, g) => (m[g.category] = (m[g.category] || 0) + 1, m), {});
  $('#filters').setAttribute('aria-label', L('分類', 'Categories'));
  $('#filters').innerHTML = Object.keys(CATS).map(k =>
    `<button data-cat="${k}" aria-pressed="${k === state.cat}">${icon(CATS[k].icon, 19)}<span>${catName(k)}</span><em>${k === 'all' ? pool.length : (cnt[k] || 0)}</em></button>`).join('');

  // 排序
  const sorts = { id: L('編號順序', 'Number'), reverse: L('編號倒序', 'Reverse'), title: L('名稱排序', 'Name'), long: L('指令最長', 'Longest'), short: L('指令最短', 'Shortest') };
  if (!isExplore) sorts.time = state.tab === 'saved' ? L('最新收藏', 'Last saved') : L('最近瀏覽', 'Last opened');
  $('#sort').innerHTML = Object.entries(sorts).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
  $('#sort').value = state.sort;
  $('#sort').setAttribute('aria-label', L('排序方式', 'Sort by'));
  $('.sort-ico').innerHTML = icon('sort', 18);
  $('.sort-arrow').innerHTML = icon('down', 16);
  $('.views').setAttribute('aria-label', L('檢視方式', 'View'));
  for (const v of ['grid', 'list']) {
    const b = $('#view-' + v);
    b.innerHTML = icon(v, 20);
    b.setAttribute('aria-pressed', opt.view === v);
    setLabel(b, v === 'grid' ? L('卡片檢視', 'Grid view') : L('清單檢視', 'List view'));
  }

  $('#clear').hidden = !$('#query').value;
  $('kbd', $('#search-box')).hidden = !!$('#query').value;

  state.results = filterResults();
  const title = words.length ? L('搜尋結果', 'Results') : state.cat === 'all' ? (isExplore ? L('全部 Gem', 'All Gems') : L(TABS[state.tab].zh, TABS[state.tab].en)) : `${CATS[state.cat].emoji} ${catName(state.cat)}`;
  $('#heading').innerHTML = `${title}<span class="badge">${state.results.length}</span>`;

  const cards = $('#cards');
  if (!state.results.length) {
    const emptyList = !isExplore && !(state.tab === 'recent' ? recent : saved).length;
    const msg = emptyList
      ? (state.tab === 'recent' ? L('還沒有瀏覽紀錄，打開任何一個 Gem 就會出現在這裡。', 'Gems you open will appear here.') : L('還沒有收藏，點選卡片上的書籤 🔖 加入吧！', 'No bookmarks yet — tap 🔖 on a card!'))
      : L('找不到符合的 Gem，換個關鍵字或分類試試看。', 'No matches. Try another keyword or category.');
    cards.innerHTML = `<div class="empty"><div class="empty-art">${emptyList ? '🪄' : '🔍'}</div><p>${msg}</p><button class="btn-primary" data-action="reset">${icon('compass', 19)}${L('瀏覽全部 Gem', 'Explore all Gems')}</button></div>`;
  } else {
    cards.innerHTML = state.results.slice(0, state.limit).map((g, i) => card(g, words, i)).join('');
  }
  const left = state.results.length - state.limit;
  $('#more').innerHTML = left > 0
    ? `<button class="btn-outline" data-action="more">${icon('down', 18)}${L('載入更多', 'Load more')}<small>${state.limit} / ${state.results.length}</small></button>`
    : state.results.length > 6 ? `<p class="end">🎉 ${L('已經看完全部結果了！', "That's everything!")}</p>` : '';
}

/* 搜尋建議 */
let activeSuggest = -1;
function suggestions() {
  const words = terms(), box = $('#suggest'), q = $('#query');
  if (!words.length) { box.hidden = true; q.setAttribute('aria-expanded', 'false'); return; }
  const scored = GEMS.map(g => {
    const idx = INDEX.get(g.id);
    if (!words.every(w => idx.includes(w))) return null;
    const title = (g.title + ' #' + g.id).toLowerCase();
    let score = 0;
    for (const w of words) score += title.includes(w) ? 10 : (g.summary.join(' ').toLowerCase().includes(w) ? 4 : 1);
    return [score, g];
  }).filter(Boolean).sort((a, b) => b[0] - a[0] || a[1].id.localeCompare(b[1].id)).slice(0, 6);
  activeSuggest = -1;
  if (!scored.length) {
    box.innerHTML = `<li class="none">${L('沒有符合的 Gem', 'No matching Gems')}</li>`;
  } else {
    box.innerHTML = scored.map(([, g], i) => `<li role="option" id="sg-${i}" data-id="${g.id}" data-cat="${g.category}" aria-selected="false">
      ${artwork(g, 's')}<span><b>${hl(g.title, words)}</b><small>${CATS[g.category].emoji} ${catName(g.category)} · #${g.id}</small></span>${icon('arrow', 18)}</li>`).join('');
  }
  box.hidden = false;
  q.setAttribute('aria-expanded', 'true');
}
function moveSuggest(d) {
  const items = $$('#suggest li[data-id]');
  if (!items.length) return;
  activeSuggest = (activeSuggest + d + items.length) % items.length;
  items.forEach((li, i) => li.setAttribute('aria-selected', i === activeSuggest));
  $('#query').setAttribute('aria-activedescendant', items[activeSuggest].id);
  items[activeSuggest].scrollIntoView({ block: 'nearest' });
  Sound.play('tick');
}
function hideSuggest() { $('#suggest').hidden = true; $('#query').setAttribute('aria-expanded', 'false'); $('#query').removeAttribute('aria-activedescendant'); }

/* ---------- 導覽 ---------- */
function go(tab, { scroll = true } = {}) {
  if (!TABS[tab]) tab = 'explore';
  const changed = tab !== state.tab;
  state.tab = tab;
  if (changed) {
    state.cat = 'all';
    state.sort = tab === 'explore' || tab === 'learn' ? 'id' : 'time';
    state.limit = 24;
    $('#query').value = '';
    hideSuggest();
  }
  renderChrome();
  if (scroll && changed) scrollTo({ top: 0, behavior: 'instant' });
}

/* ---------- Gem 詳細內容 ---------- */
const HEADING = /^(?:#{1,4}\s*\S.*|[一二三四五六七八九十]+[、.．]\s*\S.*|【[^】]{1,20}】|第[一二三四五六七八九十\d]+[步部分階段章節].*|(?:\d{1,2}[.、．)]\s*)?(?:角色|目標|任務|規則|限制|輸出格式|格式|步驟|流程|注意事項|背景|風格|語氣|互動流程|工作流程|核心任務|角色設定|任務目標|輸出要求|回覆格式|Role|Task|Goal|Rules?|Format|Steps?|Constraints?|Workflow)(?:設定|說明|規範|要求)?\s*[:：]?)$/i;

function splitSections(text) {
  const lines = text.split('\n');
  const sections = [];
  let cur = { head: '', lines: [] };
  for (const line of lines) {
    const tline = line.trim();
    if (tline.length <= 30 && HEADING.test(tline) && (cur.lines.length || cur.head)) {
      sections.push(cur);
      cur = { head: tline, lines: [] };
    } else if (tline.length <= 30 && HEADING.test(tline) && !cur.lines.length) {
      cur.head = tline;
    } else cur.lines.push(line);
  }
  sections.push(cur);
  return sections.filter(s => s.head || s.lines.join('').trim());
}

function infoRows(g) {
  return [
    ['info', L('說明', 'Description'), g.description],
    ['tool', L('預設工具', 'Default tool'), g.tool],
    ['clip', L('相關資訊（參考資料）', 'References'), g.references]
  ];
}

function showGem(g, dir = 0) {
  if (!g) return;
  state.current = g;
  recent = [g.id, ...recent.filter(id => id !== g.id)].slice(0, 50);
  store.set('recent', recent);
  if (!state.results.includes(g)) state.results = filterResults().includes(g) ? filterResults() : [g];
  const pos = state.results.indexOf(g), words = terms();
  state.sections = splitSections(g.instructions);
  const reader = $('#reader');
  reader.dataset.cat = g.category;
  const multi = state.sections.length > 1;
  reader.innerHTML = `
  <div class="r-head">
    <div class="r-id">${artwork(g, 'r')}<div>
      <p class="r-kicker">${CATS[g.category].emoji} ${catName(g.category)} · #${g.id} · ${L('彙編第 ' + g.page + ' 頁', 'Source p. ' + g.page)}</p>
      <h2 id="gem-title">${esc(g.title)}</h2>
      ${opt.lang === 'en' ? `<p class="r-sub">${esc(g.summary[1])}</p>` : `<p class="r-sub">${esc(g.summary[0])}</p>`}
    </div></div>
    <div class="r-actions">${bookmarkBtn(g)}${iconBtn('share', 'share', L('分享連結', 'Share link'))}${iconBtn('close', 'close', L('關閉', 'Close'))}</div>
    <div class="r-progress"><span></span></div>
  </div>
  <div class="r-body scroll" tabindex="0">
    <div class="r-info">${infoRows(g).map(([ic, k, v], i) => `<div class="info-card${(v === NO_REF || v === NO_TOOL || v === '未填寫') ? ' muted' : ''}">
      <b>${icon(ic, 18)}${k}</b><p>${hl(v, words)}</p>${iconBtn('copy-info', 'copy', L('複製', 'Copy') + ' ' + k, `data-i="${i}"`, 'mini')}</div>`).join('')}</div>
    <div class="r-tools">
      <h3>${icon('note', 22)}${L('使用說明（指示）', 'Instructions')}</h3>
      <span class="r-meta">📝 ${charCount(g).toLocaleString()} ${L('字', 'chars')} · ⏱️ ${readMins(g)} ${L('分鐘', 'min')}${multi ? ` · 🧩 ${state.sections.length} ${L('段', 'parts')}` : ''}</span>
      <div class="zoom" role="group" aria-label="${L('內文大小', 'Text size')}">
        ${iconBtn('zoom-out', 'minus', L('縮小內文', 'Smaller text'))}<output>${Math.round(state.zoom * 100)}%</output>${iconBtn('zoom-in', 'plus', L('放大內文', 'Larger text'))}
      </div>
      ${iconBtn('download', 'download', L('下載為文字檔', 'Download .txt'), '', 'tool-btn')}
    </div>
    ${multi ? `<p class="tip">💡 ${L('每一段右上角都有複製按鈕，可以只複製需要的段落；也可以直接選取文字複製。', 'Each part has its own copy button — or just select any text.')}</p>` : ''}
    <div class="prompt" style="--zoom:${state.zoom}" lang="zh-Hant">${state.sections.map((s, i) => `
      <section class="psec" style="--d:${i}">
        ${s.head || multi ? `<header><h4>${s.head ? hl(s.head.replace(/^#+\s*/, ''), words) : L('開場', 'Intro')}</h4>${iconBtn('copy-sec', 'copy', L('複製此段', 'Copy this part'), `data-i="${i}"`, 'mini')}</header>` : ''}
        <div class="ptext">${hl(s.lines.join('\n').replace(/^\n+|\n+$/g, ''), words)}</div>
      </section>`).join('')}
    </div>
  </div>
  <div class="r-foot">
    ${iconBtn('prev', 'left', L('上一個', 'Previous'), pos < 1 ? 'disabled' : '', 'nav-btn')}
    <span class="r-pos">${pos + 1} / ${state.results.length}</span>
    ${iconBtn('next', 'right', L('下一個', 'Next'), pos >= state.results.length - 1 ? 'disabled' : '', 'nav-btn')}
    <button class="btn-outline grow-l" data-action="copy-all">${icon('sheet', 18)}<span>${L('複製全部', 'Copy all')}</span></button>
    <button class="btn-primary" data-action="copy">${icon('copy', 19)}<span>${L('複製指令', 'Copy prompt')}</span></button>
  </div>`;
  reader.classList.remove('slide-l', 'slide-r');
  if (dir) { void reader.offsetWidth; reader.classList.add(dir > 0 ? 'slide-l' : 'slide-r'); }
  if (!reader.open) { reader.showModal(); Sound.play('open'); }
  const body = $('.r-body', reader);
  body.scrollTop = 0;
  body.focus({ preventScroll: true });
  body.addEventListener('scroll', () => {
    const p = body.scrollTop / Math.max(1, body.scrollHeight - body.clientHeight);
    $('.r-progress span', reader).style.transform = `scaleX(${p})`;
  }, { passive: true });
  history.replaceState(null, '', '#gem-' + g.id);
}

function fullText(g) {
  return [['名稱', g.title], ['說明', g.description], ['預設工具', g.tool], ['相關資訊', g.references], ['使用說明', g.instructions]]
    .map(([k, v]) => `【${k}】\n${v}`).join('\n\n');
}

async function copyText(text, el) {
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch {
    const box = $('#manual');
    box.innerHTML = `<div class="m-head"><h2 id="manual-title">${L('請手動複製選取的文字', 'Please copy the selected text')}</h2>${iconBtn('close', 'close', L('關閉', 'Close'))}</div><textarea readonly></textarea><p class="m-tip">${L('按 Ctrl + C（手機長按）即可複製。', 'Press Ctrl + C (or long-press) to copy.')}</p>`;
    box.showModal();
    const area = $('textarea', box);
    area.value = text; area.focus(); area.select();
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    if (ok) box.close(); else return;
  }
  if (ok) {
    Sound.play('copy');
    notify(L('✅ 已複製到剪貼簿', '✅ Copied to clipboard'));
    if (el) {
      Confetti.fromEl(el, 24);
      el.classList.add('done');
      setTimeout(() => el.classList.remove('done'), 1200);
    }
  }
}

function toggleSave(g, el) {
  const adding = !saved.includes(g.id);
  saved = adding ? [g.id, ...saved] : saved.filter(id => id !== g.id);
  store.set('saved', saved);
  Sound.play(adding ? 'save' : 'unsave');
  if (adding && el) Confetti.fromEl(el, 30);
  notify(adding ? L('🔖 已加入我的收藏', '🔖 Saved') : L('已移除收藏', 'Bookmark removed'));
  $$(`[data-id="${g.id}"] [data-action="save"], #reader [data-action="save"]`).forEach(b => {
    if (b.closest('#reader') && state.current?.id !== g.id) return;
    b.setAttribute('aria-pressed', adding);
    setLabel(b, adding ? L('移除收藏', 'Remove bookmark') : L('加入收藏', 'Save Gem'));
  });
  $$('[data-tab="saved"]').forEach(b => {
    let em = $('em.count', b);
    if (!saved.length) em?.remove();
    else { if (!em) { em = document.createElement('em'); em.className = 'count'; b.append(em); } em.textContent = saved.length; }
  });
  const st = $('#stats .stat[data-tab="saved"] b');
  if (st) st.textContent = saved.length;
  if (state.tab === 'saved' && !$('#reader').open) renderLibrary();
}

function download(g) {
  const blob = new Blob(['﻿' + fullText(g)], { type: 'text/plain;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `Gem-${g.id}-${g.title.replace(/[\\/:*?"<>|]/g, '_')}.txt`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  Sound.play('pop');
  notify(L('📥 已下載文字檔', '📥 Downloaded'));
}

async function share(g) {
  const url = location.href.split('#')[0] + '#gem-' + g.id;
  if (navigator.share) {
    try { await navigator.share({ title: g.title, text: L(...g.summary), url }); return; } catch { /* 使用者取消 */ return; }
  }
  copyText(url);
}

/* ---------- 隨機抽 Gem ---------- */
let luckyPick = null;
function lucky() {
  const dlg = $('#lucky');
  const pool = state.tab !== 'learn' && state.results.length ? state.results : GEMS;
  dlg.innerHTML = `<div class="lk">
    ${iconBtn('close', 'close', L('關閉', 'Close'), '', 'lk-close')}
    <h2 id="lucky-title">🎲 ${L('Gem 扭蛋機', 'Gem gacha')}</h2>
    <div class="machine"><div class="capsule" id="lk-cap"><span id="lk-emoji">💎</span></div><div class="lk-name" id="lk-name">…</div></div>
    <p class="lk-sum" id="lk-sum">${L('抽籤中，看看今天的幸運 Gem 是誰！', 'Spinning for your lucky Gem…')}</p>
    <div class="lk-btns" id="lk-btns" hidden>
      <button class="btn-outline" data-action="lucky-again">${icon('refresh', 18)}${L('再抽一次', 'Again')}</button>
      <button class="btn-primary" data-action="lucky-open">${icon('arrow', 18)}${L('打開看看', 'Open it')}</button>
    </div></div>`;
  if (!dlg.open) dlg.showModal();
  spin(pool);
}
function spin(pool) {
  const name = $('#lk-name'), emoji = $('#lk-emoji'), cap = $('#lk-cap');
  $('#lk-btns').hidden = true;
  cap.classList.add('spinning');
  luckyPick = pool[Math.floor(Math.random() * pool.length)];
  const total = reduceMotion.matches ? 1 : 16;
  let n = 0;
  const step = () => {
    const g = n === total - 1 ? luckyPick : pool[Math.floor(Math.random() * pool.length)];
    name.textContent = g.title;
    emoji.textContent = CATS[g.category].emoji;
    $('#lucky').dataset.cat = g.category;
    Sound.play('tick');
    n++;
    if (n < total) setTimeout(step, 50 + n * n * 1.3);
    else {
      cap.classList.remove('spinning');
      cap.classList.add('landed');
      setTimeout(() => cap.classList.remove('landed'), 700);
      $('#lk-sum').textContent = L(...luckyPick.summary);
      $('#lk-btns').hidden = false;
      Sound.play('success');
      Confetti.fromEl(cap, 60);
    }
  };
  step();
}

/* ---------- ⚙️ 顯示與操作設定 ---------- */
const SETTINGS = [
  ['full', 'full', '全螢幕', 'Fullscreen', '讓網頁佔滿整個螢幕', 'Use the whole screen', { on: ['開啟', 'On'], off: ['關閉', 'Off'] }],
  ['sound', 'volume', '音效', 'Sounds', '點擊、複製、收藏時播放提示音', 'Play feedback sounds', { on: ['開啟', 'On'], off: ['關閉', 'Off'] }],
  ['device', 'device', '裝置', 'Device', '模擬手機、平板或電腦版面', 'Preview as phone, tablet or desktop', { auto: ['自動', 'Auto'], phone: ['📱 手機', '📱 Phone'], tablet: ['📲 平板', '📲 Tablet'], desktop: ['💻 電腦', '💻 Desktop'] }],
  ['layout', 'layout', '版面', 'Layout', '直式較窄、橫式較寬', 'Portrait is narrower, landscape wider', { auto: ['自動', 'Auto'], portrait: ['▯ 直式', '▯ Portrait'], landscape: ['▭ 橫式', '▭ Landscape'] }],
  ['lang', 'globe', '語言', 'Language', 'Gem 原文維持繁體中文', 'Gem text stays in Chinese', { zh: ['繁體中文', '繁體中文'], en: ['英文', 'English'] }],
  ['font', 'type', '字體', 'Text size', '調整全站文字大小', 'Adjust text size', { small: ['A− 縮小', 'A− Small'], standard: ['A 標準', 'A Default'], large: ['A+ 放大', 'A+ Large'] }],
  ['theme', 'theme', '色系', 'Theme', '亮色或暗色主題', 'Light or dark colors', { system: ['🖥️ 跟隨系統', '🖥️ System'], light: ['☀️ 亮色', '☀️ Light'], dark: ['🌙 暗色', '🌙 Dark'] }]
];
const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement || root.classList.contains('focus-mode'));

function renderPrefs() {
  const dlg = $('#prefs');
  const scroll = $('.p-body', dlg)?.scrollTop || 0;
  const focusKey = document.activeElement?.dataset?.option;
  dlg.innerHTML = `<div class="p-head"><h2 id="prefs-title"><span class="gear">${icon('settings', 26)}</span>${L('顯示與操作設定', 'Display & controls')}</h2>${iconBtn('close', 'close', L('關閉', 'Close'))}</div>
  <div class="p-body scroll">${SETTINGS.map(([key, ic, zh, en, dz, de, values], i) => {
    const chosen = key === 'full' ? (isFull() ? 'on' : 'off') : opt[key];
    return `<div class="setting" style="--i:${i}"><div class="s-label"><span class="s-ico s${i}">${icon(ic, 21)}</span><div><b>${i + 1}. ${L(zh, en)}</b><small>${L(dz, de)}</small></div></div>
      <div class="seg" role="radiogroup" aria-label="${L(zh, en)}">${Object.entries(values).map(([v, n]) =>
        `<button role="radio" data-option="${key}" data-value="${v}" aria-checked="${v === chosen}">${L(...n)}</button>`).join('')}</div></div>`;
  }).join('')}</div>
  <div class="p-foot"><button class="btn-outline" data-action="defaults">${icon('refresh', 18)}${L('恢復預設', 'Reset')}</button><button class="btn-primary" data-action="close">${icon('check', 18)}${L('完成', 'Done')}</button></div>`;
  if (!dlg.open) { dlg.showModal(); Sound.play('open'); }
  $('.p-body', dlg).scrollTop = scroll;
  if (focusKey) $(`[data-option="${focusKey}"][aria-checked="true"]`, dlg)?.focus({ preventScroll: true });
}

async function fullscreen(on) {
  if (isFull() === on) return;
  try {
    if (on) await (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
    else if (root.classList.contains('focus-mode')) root.classList.remove('focus-mode');
    else await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  } catch {
    if (on) { root.classList.add('focus-mode'); notify(L('此瀏覽器不支援全螢幕，已改用專注模式', 'Fullscreen unavailable — focus mode on')); }
  }
  if ($('#prefs').open) renderPrefs();
}
['fullscreenchange', 'webkitfullscreenchange'].forEach(ev => document.addEventListener(ev, () => { if ($('#prefs').open) renderPrefs(); }));

function setOption(key, value) {
  if (key === 'full') return fullscreen(value === 'on');
  if (opt[key] === value) return;
  opt[key] = value;
  store.set('settings', opt);
  renderChrome();
  if ($('#reader').open && state.current && key === 'lang') showGem(state.current);
  if ($('#prefs').open) renderPrefs();
  if (key === 'sound' && value === 'on') Sound.play('success');
  const names = Object.fromEntries(SETTINGS.map(s => [s[0], s]));
  const s = names[key];
  if (s) notify(`${L(s[2], s[3])}${L('：', ': ')}${L(...s[6][value])}`);
}

/* ---------- 學習教室 ---------- */
const learn = { step: 0, part: 'all', quiz: 0, answers: [], gen: null };
const LESSONS = [
  ['intro', '🤔', '認識 Gem', 'What is a Gem'],
  ['steps', '🪜', '四步驟上手', '4 steps'],
  ['anatomy', '🔬', '拆解好指令', 'Prompt anatomy'],
  ['builder', '🛠️', '動手做指令', 'Build a prompt'],
  ['quiz', '🏆', '小測驗', 'Quiz']
];
function complete(key) {
  if (learned.has(key)) return;
  learned.add(key);
  store.set('learned', [...learned]);
  Sound.play('success');
  const lesson = LESSONS.find(l => l[0] === key);
  notify(`🏅 ${L('完成課程：', 'Lesson done: ')}${L(lesson[2], lesson[3])}`);
  Confetti.burst(innerWidth / 2, innerHeight / 3, learned.size === 5 ? 160 : 60);
  if (learned.size === 5) setTimeout(() => notify(L('🎉 恭喜！你已完成全部課程，成為 Gem 達人！', '🎉 All lessons done — you are a Gem master!')), 1600);
  updateProgress();
}
function updateProgress() {
  const box = $('#learn-progress');
  if (!box) return;
  const pct = learned.size / LESSONS.length;
  box.innerHTML = `<div class="ring" style="--p:${pct}"><b>${learned.size}/${LESSONS.length}</b></div>
    <div><b>${learned.size === 5 ? L('🎉 Gem 達人！', '🎉 Gem master!') : L('學習進度', 'Progress')}</b>
    <div class="lesson-dots">${LESSONS.map(([k, e, zh, en]) => `<a href="#lesson-${k}" class="${learned.has(k) ? 'ok' : ''}" title="${L(zh, en)}">${learned.has(k) ? '✓' : e}</a>`).join('')}</div></div>`;
}

const STEPS = [
  ['🔍', '挑選 Gem', 'Pick a Gem', '在「探索 Gem」用分類或搜尋找出合適的 Gem，點開卡片閱讀完整的使用說明。', 'Use categories or search in Explore, then open a card to read the full instructions.'],
  ['📋', '複製指示', 'Copy', '按下「複製指令」複製整份指示；若只需要一部分，可使用段落旁的複製按鈕。', 'Press “Copy prompt”, or copy just one part with the per-section button.'],
  ['✨', '建立 Gem', 'Create', '開啟 Gemini 網頁版，進入 Gem 管理工具並新增 Gem，輸入名稱後把指示貼到「指示」欄位；若原 Gem 附有參考資料，請自行上傳對應檔案。', 'Open Gemini on the web, go to the Gem manager and create a new Gem. Name it and paste into “Instructions”; upload any reference files yourself.'],
  ['🧪', '測試調整', 'Test & tweak', '在預覽區試著對話，依照回覆結果微調指示，滿意後按下儲存，就能隨時使用！', 'Chat in the preview, adjust the instructions based on the answers, then save it for later.']
];
function stepScreen(i) {
  const sample = GEMS[10];
  if (i === 0) return `<div class="mock-search">${icon('search', 18)}<span class="typing">${L('學習單', 'worksheet')}</span></div>
    <div class="mock-cards">${GEMS.slice(2, 5).map((g, k) => `<div class="mock-card ${k === 0 ? 'pick' : ''}" data-cat="${g.category}">${artwork(g, 'm' + k)}<span>${esc(g.title)}</span></div>`).join('')}</div>`;
  if (i === 1) return `<div class="mock-doc"><p>${esc(sample.instructions.slice(0, 90))}…</p><div class="mock-copy">${icon('copy', 18)} ${L('已複製！', 'Copied!')}</div></div><div class="clipboard">📋</div>`;
  if (i === 2) return `<div class="mock-form"><label>${L('名稱', 'Name')}<span>${esc(sample.title)}</span></label><label>${L('說明', 'Description')}<span class="faint">${L('（選填）', '(optional)')}</span></label>
    <label class="hl">${L('指示', 'Instructions')}<span class="typing long">${esc(sample.instructions.slice(0, 60))}…</span></label><label>${L('知識', 'Knowledge')}<span class="faint">📎 ${L('上傳參考檔案', 'Upload files')}</span></label></div>`;
  return `<div class="mock-chat"><div class="bub me">${L('請幫我設計一份學習單 🙋', 'Make me a worksheet 🙋')}</div><div class="bub ai">✨ ${L('好的！請告訴我年級與單元…', 'Sure! Which grade and unit…')}</div><div class="bub me">${L('高一、光合作用', 'Grade 10, photosynthesis')}</div><div class="bub ai typing-dots"><i></i><i></i><i></i></div></div>`;
}

const ANATOMY = {
  role: ['🎭', '角色', 'Role', '#8b5cf6', '你是一位有耐心的國中數學老師，擅長用生活中的例子解釋抽象觀念。', 'You are a patient middle-school math teacher who explains ideas with everyday examples.', '告訴 AI「你是誰」：身分、專長與說話語氣，回答會更有一致的風格。', 'Tell the AI who it is: identity, expertise and tone.'],
  task: ['🎯', '任務', 'Task', '#2f7bff', '學生會貼上一道題目，請一步一步引導他思考，不要直接給出答案。', 'The student will paste a problem. Guide them step by step instead of giving the answer.', '說清楚「要做什麼」與「為了誰」，越具體越好。', 'Say what to do and for whom — be specific.'],
  rules: ['📏', '規則', 'Rules', '#ec4899', '每次只問一個問題；學生答錯時先肯定努力再給提示；全程使用繁體中文。', 'Ask one question at a time; praise effort before hints; always reply in Traditional Chinese.', '設定界線與互動方式，避免 AI 自由發揮過頭。', 'Set boundaries and interaction style.'],
  format: ['🧾', '格式', 'Format', '#10b981', '最後用「重點整理」條列三點，並附上一題類似的練習題。', 'Finish with a 3-point “Key ideas” list and one similar practice problem.', '指定輸出的長相：條列、表格、段落或範本。', 'Describe the output shape: list, table or template.']
};

function renderLearn() {
  $('#view-library').hidden = true;
  const v = $('#view-learn');
  v.hidden = false;
  const counts = Object.keys(COUNTS);
  const max = Math.max(...Object.values(COUNTS));
  v.innerHTML = `
  <section class="learn-hero">
    <div class="hero-bg" aria-hidden="true"><span class="blob b1"></span><span class="blob b2"></span><span class="blob b3"></span></div>
    <div class="wrap lh">
      <div><p class="eyebrow"><span>🎓</span>${L('互動學習・5 堂小課程', 'Interactive · 5 mini lessons')}</p>
      <h1>${L('Gem <strong>學習教室</strong>', 'Gem <strong>Academy</strong>')}</h1>
      <p class="lead">${L('從認識 Gem、拆解指令到動手寫出自己的指示，跟著做完 5 堂課就能成為 Gem 達人！', 'From basics to writing your own instructions — finish 5 lessons to become a Gem master!')}</p></div>
      <div class="progress-card" id="learn-progress"></div>
    </div>
  </section>

  <div class="wrap lessons">
    <section class="lesson" id="lesson-intro" data-k="intro">
      <div class="l-head"><span class="l-num">1</span><div><h2>🤔 ${L('什麼是 Gem？', 'What is a Gem?')}</h2><p>${L('Gem 是 Google Gemini 中可自訂的專屬 AI 助手。先寫好一份「指示」，之後每次對話它都會照著扮演固定角色、完成特定任務，不必每次重新說明。', 'A Gem is a customizable assistant in Google Gemini. Write the instructions once and it will follow them every chat — no need to repeat yourself.')}</p></div></div>
      <div class="features">
        ${[['🎭', '固定角色', 'Fixed role', '預先設定身分、語氣與專業領域。', 'Preset identity, tone and expertise.', '#8b5cf6'],
           ['📋', '標準流程', 'Same workflow', '依照指定的步驟與格式產出結果。', 'Follows your steps and output format.', '#2f7bff'],
           ['📎', '附加知識', 'Extra knowledge', '可上傳檔案當作參考資料。', 'Upload files as reference knowledge.', '#10b981'],
           ['♻️', '重複使用', 'Reusable', '建立一次，隨時都能再次使用。', 'Create once, use any time.', '#f97316']]
          .map(([e, zh, en, dz, de, c], i) => `<button class="feature" data-action="feature" style="--c:${c};--i:${i}"><span class="f-emoji">${e}</span><b>${L(zh, en)}</b><small>${L(dz, de)}</small></button>`).join('')}
      </div>
      <div class="compare">
        <div class="cmp bad"><b>😩 ${L('一般對話', 'Plain chat')}</b><p>${L('每次都要重新交代：「你是老師、要用條列、要繁體中文…」', 'Repeat every time: “You are a teacher, use bullets…”')}</p></div>
        <div class="cmp-arrow">➜</div>
        <div class="cmp good"><b>😎 ${L('使用 Gem', 'With a Gem')}</b><p>${L('直接說：「高一光合作用」，Gem 就知道要做什麼。', 'Just say “Grade 10 photosynthesis” — the Gem knows the rest.')}</p></div>
      </div>
      <button class="btn-primary l-done" data-action="lesson-done" data-k="intro">${learned.has('intro') ? '✅ ' + L('已完成', 'Done') : icon('check', 18) + L('我懂了！', 'Got it!')}</button>
    </section>

    <section class="lesson" id="lesson-steps" data-k="steps">
      <div class="l-head"><span class="l-num">2</span><div><h2>🪜 ${L('四步驟用寶庫打造你的 Gem', 'Build a Gem in 4 steps')}</h2><p>${L('點選每個步驟，看看畫面怎麼操作。', 'Tap each step to see how it works.')}</p></div></div>
      <div class="stepper" id="stepper"></div>
      <p class="note">ℹ️ ${L('Gemini 的介面名稱可能因版本或語言略有不同。', 'Gemini’s labels may differ slightly by version or language.')}</p>
    </section>

    <section class="lesson" id="lesson-anatomy" data-k="anatomy">
      <div class="l-head"><span class="l-num">3</span><div><h2>🔬 ${L('拆解一份好指令', 'Anatomy of a good prompt')}</h2><p>${L('好的指示通常包含四個部分。點選色塊，看看每一部分的作用。', 'Good instructions usually have four parts. Tap a chip to explore each.')}</p></div></div>
      <div class="anatomy" id="anatomy"></div>
    </section>

    <section class="lesson" id="lesson-builder" data-k="builder">
      <div class="l-head"><span class="l-num">4</span><div><h2>🛠️ ${L('動手做：指令產生器', 'Hands-on: prompt builder')}</h2><p>${L('填入欄位，右側即時組合出完整指示，可直接複製到 Gemini 使用。', 'Fill in the fields to assemble instructions live, then copy them to Gemini.')}</p></div></div>
      <div class="builder" id="builder"></div>
    </section>

    <section class="lesson" id="lesson-quiz" data-k="quiz">
      <div class="l-head"><span class="l-num">5</span><div><h2>🏆 ${L('小測驗', 'Quick quiz')}</h2><p>${L('五題選擇題，檢查你是否已經掌握 Gem 的重點。', 'Five questions to check what you learned.')}</p></div></div>
      <div class="quiz" id="quiz"></div>
    </section>

    <section class="lesson map" id="lesson-map">
      <div class="l-head"><span class="l-num">★</span><div><h2>🗺️ ${L('寶庫地圖', 'Library map')}</h2><p>${L('寶庫中各分類的 Gem 數量，點一下長條就能前往瀏覽。', 'Gems per category — tap a bar to browse.')}</p></div></div>
      <div class="bars">${counts.sort((a, b) => COUNTS[b] - COUNTS[a]).map((k, i) => `<button class="bar-row" data-goto-cat="${k}" data-cat="${k}" style="--w:${COUNTS[k] / max};--i:${i}">
        <span class="bar-label">${CATS[k].emoji} ${catName(k)}</span><span class="bar-track"><span class="bar-fill"></span></span><b>${COUNTS[k]}</b></button>`).join('')}</div>
    </section>
  </div>`;
  updateProgress();
  renderStepper();
  renderAnatomy();
  renderBuilder();
  renderQuiz();
  observeReveal();
}

function renderStepper() {
  const el = $('#stepper');
  if (!el) return;
  el.innerHTML = `<div class="steps" role="tablist">${STEPS.map(([e, zh, en], i) =>
    `<button role="tab" data-step="${i}" aria-selected="${i === learn.step}" class="${i < learn.step ? 'past' : ''}"><span class="s-emoji">${e}</span><span class="s-num">${L('步驟', 'Step')} ${i + 1}</span><b>${L(zh, en)}</b></button>`).join('')}</div>
    <div class="step-panel" role="tabpanel">
      <div class="step-text"><h3>${STEPS[learn.step][0]} ${L(STEPS[learn.step][1], STEPS[learn.step][2])}</h3><p>${L(STEPS[learn.step][3], STEPS[learn.step][4])}</p>
        <div class="step-nav">
          <button class="btn-outline" data-action="step-prev" ${learn.step === 0 ? 'disabled' : ''}>${icon('left', 18)}${L('上一步', 'Back')}</button>
          ${learn.step < 3 ? `<button class="btn-primary" data-action="step-next">${L('下一步', 'Next')}${icon('right', 18)}</button>`
            : `<button class="btn-primary" data-action="lesson-done" data-k="steps">${learned.has('steps') ? '✅ ' + L('已完成', 'Done') : '🎉 ' + L('完成！', 'Finish!')}</button>`}
        </div></div>
      <div class="screen" data-step="${learn.step}"><div class="screen-bar"><i></i><i></i><i></i><span>gemini.google.com</span></div><div class="screen-body">${stepScreen(learn.step)}</div></div>
    </div>`;
}

function renderAnatomy() {
  const el = $('#anatomy');
  if (!el) return;
  const seen = store.get('anatomySeen', []);
  const p = learn.part;
  el.innerHTML = `<div class="chips">${Object.entries(ANATOMY).map(([k, a]) =>
    `<button data-part="${k}" style="--c:${a[3]}" aria-pressed="${p === k}">${a[0]} ${L(a[1], a[2])}${seen.includes(k) ? ' ✓' : ''}</button>`).join('')}
    <button data-part="all" aria-pressed="${p === 'all'}" class="all">🌈 ${L('全部顯示', 'Show all')}</button></div>
    <div class="sample" data-focus="${p}">${Object.entries(ANATOMY).map(([k, a]) =>
      `<span class="seg-${k}" style="--c:${a[3]}" data-part="${k}"><em>${a[0]} ${L(a[1], a[2])}</em>${L(a[4], a[5])}</span>`).join(' ')}</div>
    <div class="explain">${p === 'all'
      ? `<b>💡 ${L('小提醒', 'Tip')}</b><p>${L(`寶庫中的 Gem 大多也採用這種結構。試著點開幾個 Gem，找找它們的「角色」與「格式」在哪裡！（已探索 ${seen.length}/4）`, `Most Gems in the library follow this structure. Open a few and spot their role and format! (${seen.length}/4 explored)`)}</p>`
      : `<b style="color:${ANATOMY[p][3]}">${ANATOMY[p][0]} ${L(ANATOMY[p][1], ANATOMY[p][2])}</b><p>${L(ANATOMY[p][6], ANATOMY[p][7])}</p>`}
      <button class="btn-soft" data-action="copy-sample">${icon('copy', 18)}${L('複製範例指令', 'Copy sample')}</button></div>`;
}

const GEN_DEFAULT = { role: '', task: '', audience: '高中生', tone: '親切', formats: ['條列'], rules: '' };
function renderBuilder() {
  const el = $('#builder');
  if (!el) return;
  learn.gen ??= { ...GEN_DEFAULT, formats: [...GEN_DEFAULT.formats] };
  const g = learn.gen;
  const audiences = [['國小學生', 'Elementary students'], ['國中生', 'Middle schoolers'], ['高中生', 'High schoolers'], ['大學生', 'University students'], ['老師', 'Teachers'], ['一般大眾', 'General public']];
  const tones = [['親切', 'Friendly', '😊'], ['專業', 'Professional', '🧑‍💼'], ['幽默', 'Humorous', '😄'], ['簡潔', 'Concise', '✂️']];
  const formats = [['條列', 'Bullets', '•'], ['表格', 'Table', '▦'], ['步驟', 'Steps', '①'], ['範例', 'Examples', '💬'], ['問答', 'Q&A', '❓']];
  el.innerHTML = `<form class="gen-form" onsubmit="return false">
      <label><span>🎭 ${L('角色：你希望 AI 是誰？', 'Role: who is the AI?')}</span><input name="role" value="${esc(g.role)}" placeholder="${L('例如：資深英文老師', 'e.g. a senior English teacher')}"></label>
      <label><span>🎯 ${L('任務：要幫忙做什麼？', 'Task: what should it do?')}</span><input name="task" value="${esc(g.task)}" placeholder="${L('例如：批改作文並給出修改建議', 'e.g. grade essays and suggest edits')}"></label>
      <label><span>👥 ${L('對象', 'Audience')}</span><select name="audience">${audiences.map(([zh, en]) => `<option value="${zh}" ${g.audience === zh ? 'selected' : ''}>${L(zh, en)}</option>`).join('')}</select></label>
      <fieldset><legend>🗣️ ${L('語氣', 'Tone')}</legend><div class="pills">${tones.map(([zh, en, e]) => `<button type="button" data-tone="${zh}" aria-pressed="${g.tone === zh}">${e} ${L(zh, en)}</button>`).join('')}</div></fieldset>
      <fieldset><legend>🧾 ${L('輸出格式（可複選）', 'Output format (multi)')}</legend><div class="pills">${formats.map(([zh, en, e]) => `<button type="button" data-format="${zh}" aria-pressed="${g.formats.includes(zh)}">${e} ${L(zh, en)}</button>`).join('')}</div></fieldset>
      <label><span>📏 ${L('額外規則（選填）', 'Extra rules (optional)')}</span><textarea name="rules" rows="2" placeholder="${L('例如：每次回覆不超過 300 字', 'e.g. keep replies under 300 words')}">${esc(g.rules)}</textarea></label>
      <div class="gen-btns"><button type="button" class="btn-outline" data-action="gen-example">${icon('wand', 18)}${L('填入範例', 'Use example')}</button><button type="button" class="btn-outline" data-action="gen-reset">${icon('refresh', 18)}${L('清空', 'Clear')}</button></div>
    </form>
    <div class="gen-out"><div class="gen-head"><b>✨ ${L('即時預覽', 'Live preview')}</b><span id="gen-score"></span></div><pre id="gen-preview"></pre>
      <button class="btn-primary" data-action="gen-copy">${icon('copy', 18)}${L('複製這份指示', 'Copy instructions')}</button></div>`;
  updateBuilder();
}
function buildPrompt() {
  const g = learn.gen;
  const role = g.role.trim() || '（請填入角色）';
  const task = g.task.trim() || '（請填入任務）';
  const lines = [
    '# 角色', `你是一位${role}，說話語氣${g.tone}。`, '',
    '# 任務', `你的對象是${g.audience}。${task}。`, '',
    '# 規則', '1. 全程使用繁體中文與台灣常用語。', '2. 資訊不足時，先提出一個問題釐清需求。'
  ];
  let n = 3;
  for (const r of g.rules.split('\n').map(s => s.trim()).filter(Boolean)) lines.push(`${n++}. ${r}`);
  lines.push('', '# 輸出格式', g.formats.length ? `請以「${g.formats.join('、')}」的方式呈現回覆內容。` : '請以清楚易讀的段落呈現。');
  return lines.join('\n').replace(/。。/g, '。');
}
function updateBuilder() {
  const pre = $('#gen-preview');
  if (!pre) return;
  pre.textContent = buildPrompt();
  const g = learn.gen;
  const score = [g.role.trim(), g.task.trim(), g.formats.length, g.rules.trim()].filter(Boolean).length;
  $('#gen-score').innerHTML = `${L('完整度', 'Completeness')} ${'⭐'.repeat(score)}${'☆'.repeat(4 - score)}`;
}

const QUIZ = [
  ['Gem 的「指示」主要用途是什麼？', 'What are a Gem’s instructions for?', [['設定 Gem 的角色、任務與回覆方式', 'Setting its role, task and reply style', 1], ['儲存所有聊天紀錄', 'Storing chat history', 0], ['改變 Gemini 的介面顏色', 'Changing Gemini’s colors', 0]], '指示就是 Gem 的「說明書」，決定它是誰、做什麼、怎麼回答。', 'Instructions are the Gem’s manual: who it is, what it does, how it replies.'],
  ['想讓 Gem 每次都用表格回答，應該寫在哪一部分？', 'To always get tables, which part should say so?', [['角色', 'Role', 0], ['輸出格式', 'Output format', 1], ['Gem 名稱', 'Gem name', 0]], '輸出的長相屬於「格式」，寫清楚就能穩定產出表格。', 'Output shape belongs in the format part.'],
  ['下列哪一個是較好的「角色」設定？', 'Which role description is better?', [['「幫我回答問題」', '“Answer my questions”', 0], ['「你是一位擅長用生活例子解說的高中物理老師」', '“You are a high-school physics teacher who uses everyday examples”', 1], ['「AI」', '“AI”', 0]], '具體的身分、專長與風格，能讓回覆更貼近需求。', 'A specific identity and style makes replies fit better.'],
  ['在本寶庫中，若只想要指示中的某一段，可以怎麼做？', 'In GemBox, how do you copy only one part?', [['使用段落旁的「複製此段」按鈕', 'Use the “Copy this part” button', 1], ['只能整份複製', 'You can only copy everything', 0], ['截圖後再打字', 'Screenshot and retype', 0]], '詳細內容中每一段都有獨立的複製按鈕，也可以直接選取文字。', 'Each part has its own copy button, or select text directly.'],
  ['Gem 的回覆不如預期時，最好的做法是？', 'If a Gem’s replies aren’t right, what should you do?', [['直接刪除 Gem', 'Delete it', 0], ['依測試結果微調指示再試一次', 'Tweak the instructions and test again', 1], ['換一個帳號', 'Switch accounts', 0]], '寫指示是反覆測試、調整的過程，小改動常常就有大進步。', 'Writing prompts is iterative — small tweaks help a lot.']
];
function renderQuiz() {
  const el = $('#quiz');
  if (!el) return;
  const i = learn.quiz;
  if (i >= QUIZ.length) {
    const score = learn.answers.filter(Boolean).length;
    el.innerHTML = `<div class="q-result"><div class="q-trophy">${score === 5 ? '🏆' : score >= 3 ? '🥈' : '📚'}</div>
      <h3>${L(`你答對了 ${score} / ${QUIZ.length} 題`, `You got ${score} / ${QUIZ.length}`)}</h3>
      <div class="q-stars">${'⭐'.repeat(score)}${'☆'.repeat(QUIZ.length - score)}</div>
      <p>${score === 5 ? L('滿分！你已經是 Gem 高手了！', 'Perfect! You’re a Gem pro!') : L('再挑戰一次，拿下滿分吧！', 'Try again for a perfect score!')}</p>
      <button class="btn-primary" data-action="quiz-retry">${icon('refresh', 18)}${L('再玩一次', 'Play again')}</button></div>`;
    return;
  }
  const q = QUIZ[i], answered = learn.answers[i];
  el.innerHTML = `<div class="q-top"><span>${L('第', 'Q')} ${i + 1} / ${QUIZ.length} ${L('題', '')}</span><div class="q-bar"><span style="--p:${i / QUIZ.length}"></span></div></div>
    <h3 class="q-title">${L(q[0], q[1])}</h3>
    <div class="q-opts">${q[2].map(([zh, en, ok], k) => `<button data-answer="${k}" ${answered !== undefined ? 'disabled' : ''} class="${answered !== undefined ? (ok ? 'right' : (learn.pick === k ? 'wrong' : '')) : ''}"><span class="q-letter">${'ABC'[k]}</span>${L(zh, en)}</button>`).join('')}</div>
    ${answered !== undefined ? `<div class="q-feedback ${answered ? 'ok' : 'no'}"><b>${answered ? '🎉 ' + L('答對了！', 'Correct!') : '💪 ' + L('再想想看～', 'Not quite!')}</b><p>${L(q[3], q[4])}</p>
      <button class="btn-primary" data-action="quiz-next">${i < QUIZ.length - 1 ? L('下一題', 'Next') : L('看成績', 'See score')}${icon('right', 18)}</button></div>` : ''}`;
}

/* 進場動畫 */
let revealObs;
function observeReveal() {
  revealObs?.disconnect();
  if (!('IntersectionObserver' in window) || reduceMotion.matches) { $$('.lesson').forEach(e => e.classList.add('in')); return; }
  revealObs = new IntersectionObserver(entries => entries.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); revealObs.unobserve(en.target); } }), { threshold: 0.12 });
  $$('.lesson').forEach(e => revealObs.observe(e));
}

/* ---------- 事件 ---------- */
const query = $('#query');
query.addEventListener('input', () => { renderLibrary(true); suggestions(); });
query.addEventListener('focus', () => { if (query.value) suggestions(); });
query.addEventListener('blur', () => setTimeout(hideSuggest, 160));
query.addEventListener('keydown', e => {
  if (e.isComposing) return;
  if (e.key === 'ArrowDown') { e.preventDefault(); moveSuggest(1); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); moveSuggest(-1); }
  else if (e.key === 'Enter') {
    const li = $$('#suggest li[data-id]')[activeSuggest];
    if (li && !$('#suggest').hidden) { hideSuggest(); showGem(byId(li.dataset.id)); }
    else { hideSuggest(); query.blur(); $('#heading').scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' }); }
  } else if (e.key === 'Escape') { if (!$('#suggest').hidden) { e.stopPropagation(); hideSuggest(); } }
});
$('#suggest').addEventListener('mousedown', e => e.preventDefault());
$('#suggest').addEventListener('click', e => {
  const li = e.target.closest('li[data-id]');
  if (li) { hideSuggest(); showGem(byId(li.dataset.id)); }
});
$('#sort').addEventListener('change', e => { state.sort = e.target.value; renderLibrary(true); Sound.play('toggle'); });

document.querySelectorAll('dialog').forEach(d => {
  d.addEventListener('click', e => {
    if (e.target !== d) return;
    const r = d.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close();
  });
  d.addEventListener('close', () => { if (d.id !== 'manual') Sound.play('close'); });
});
$('#reader').addEventListener('close', () => {
  history.replaceState(null, '', '#' + state.tab);
  if (state.tab === 'recent' || state.tab === 'saved') renderLibrary();
  if (state.tab === 'learn') updateProgress();
});

// 詳細內容左右滑動切換
let touchX = 0, touchY = 0;
$('#reader').addEventListener('touchstart', e => { touchX = e.touches[0].clientX; touchY = e.touches[0].clientY; }, { passive: true });
$('#reader').addEventListener('touchend', e => {
  const dx = e.changedTouches[0].clientX - touchX, dy = e.changedTouches[0].clientY - touchY;
  if (Math.abs(dx) > 80 && Math.abs(dy) < 50 && !window.getSelection().toString()) {
    $(`#reader [data-action="${dx < 0 ? 'next' : 'prev'}"]:not([disabled])`)?.click();
  }
}, { passive: true });

// 卡片 3D 傾斜
$('#cards').addEventListener('pointermove', e => {
  if (!hoverable.matches || reduceMotion.matches) return;
  const c = e.target.closest('.card');
  if (!c) return;
  const r = c.getBoundingClientRect();
  c.style.setProperty('--rx', ((e.clientY - r.top) / r.height - 0.5) * -6 + 'deg');
  c.style.setProperty('--ry', ((e.clientX - r.left) / r.width - 0.5) * 8 + 'deg');
  c.style.setProperty('--mx', (e.clientX - r.left) + 'px');
  c.style.setProperty('--my', (e.clientY - r.top) + 'px');
});
$('#cards').addEventListener('pointerout', e => {
  const c = e.target.closest('.card');
  if (c && !c.contains(e.relatedTarget)) { c.style.removeProperty('--rx'); c.style.removeProperty('--ry'); }
});

// 產生器輸入
document.addEventListener('input', e => {
  const f = e.target.closest('.gen-form');
  if (!f || !e.target.name) return;
  learn.gen[e.target.name] = e.target.value;
  updateBuilder();
});
document.addEventListener('change', e => {
  if (e.target.closest('.gen-form') && e.target.name) { learn.gen[e.target.name] = e.target.value; updateBuilder(); }
});

document.addEventListener('click', e => {
  const b = e.target.closest('button, a[href^="#lesson-"], .brand');
  const item = e.target.closest('[data-id]');
  if (!b) {
    if (item?.matches('.card') && !window.getSelection().toString()) showGem(byId(item.dataset.id));
    return;
  }
  if (b.matches('.brand')) { e.preventDefault(); Sound.play('page'); location.hash = 'explore'; if (state.tab === 'explore') go('explore'); return; }
  if (b.matches('a')) { e.preventDefault(); $(b.getAttribute('href'))?.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth' }); return; }
  const d = b.dataset;
  const g = item && byId(item.dataset.id) || ($('#reader').contains(b) ? state.current : null);

  if (d.option) { Sound.play('toggle'); return setOption(d.option, d.value); }
  if (d.tab) { Sound.play('page'); if (location.hash.slice(1) === d.tab) go(d.tab); else location.hash = d.tab; return; }
  if (d.gotoCat) {
    Sound.play('page'); state.tab = 'explore'; state.sort = 'id'; query.value = '';
    history.replaceState(null, '', '#explore'); renderChrome();
    state.cat = d.gotoCat; renderLibrary(true);
    $('#filters-bar').scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    return;
  }
  if (d.cat) {
    state.cat = d.cat; Sound.play('toggle');
    renderLibrary(true);
    $(`#filters [data-cat="${d.cat}"]`)?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    return;
  }
  if (d.hot) { query.value = d.hot; Sound.play('tap'); renderLibrary(true); query.focus(); suggestions(); return; }
  if (d.step !== undefined) { learn.step = +d.step; Sound.play('toggle'); renderStepper(); return; }
  if (d.part) {
    learn.part = d.part; Sound.play('pop');
    if (d.part !== 'all') {
      const seen = new Set(store.get('anatomySeen', [])); seen.add(d.part); store.set('anatomySeen', [...seen]);
      if (seen.size === 4) complete('anatomy');
    }
    renderAnatomy(); return;
  }
  if (d.tone) { learn.gen.tone = d.tone; Sound.play('toggle'); $$('[data-tone]').forEach(x => x.setAttribute('aria-pressed', x === b)); updateBuilder(); return; }
  if (d.format) {
    const f = learn.gen.formats, has = f.includes(d.format);
    learn.gen.formats = has ? f.filter(x => x !== d.format) : [...f, d.format];
    b.setAttribute('aria-pressed', !has); Sound.play('toggle'); updateBuilder(); return;
  }
  if (d.answer !== undefined) {
    const k = +d.answer, ok = !!QUIZ[learn.quiz][2][k][2];
    learn.answers[learn.quiz] = ok; learn.pick = k;
    Sound.play(ok ? 'success' : 'error');
    if (ok) Confetti.fromEl(b, 40); else { b.classList.add('shake'); }
    renderQuiz(); return;
  }

  switch (d.action || b.id) {
    case 'btn-settings': renderPrefs(); break;
    case 'btn-sound': setOption('sound', opt.sound === 'on' ? 'off' : 'on'); break;
    case 'btn-random': Sound.play('pop'); lucky(); break;
    case 'top': scrollTo({ top: 0, behavior: reduceMotion.matches ? 'auto' : 'smooth' }); Sound.play('page'); break;
    case 'clear': query.value = ''; query.focus(); hideSuggest(); renderLibrary(true); Sound.play('tap'); break;
    case 'view-grid': case 'view-list': Sound.play('toggle'); setOption('view', b.id.slice(5)); break;
    case 'close': b.closest('dialog').close(); break;
    case 'defaults':
      Object.assign(opt, DEFAULTS); store.set('settings', opt); fullscreen(false); renderChrome(); renderPrefs();
      Sound.play('success'); notify(L('已恢復預設設定', 'Settings reset')); break;
    case 'reset': Sound.play('page'); state.cat = 'all'; query.value = ''; if (state.tab === 'explore') renderLibrary(true); else location.hash = 'explore'; break;
    case 'more': {
      Sound.play('page');
      const first = state.limit + 1;
      state.limit += 24; renderLibrary();
      $(`#cards .card:nth-child(${first}) h3 button`)?.focus({ preventScroll: true });
      break;
    }
    case 'clear-recent': recent = []; store.set('recent', recent); Sound.play('unsave'); renderLibrary(true); break;
    case 'open': Sound.play('tap'); showGem(g); break;
    case 'prev': Sound.play('page'); showGem(state.results[state.results.indexOf(state.current) - 1], -1); break;
    case 'next': Sound.play('page'); showGem(state.results[state.results.indexOf(state.current) + 1], 1); break;
    case 'save': toggleSave(g, b); break;
    case 'copy': copyText(g.instructions, b); break;
    case 'copy-all': copyText(fullText(g), b); break;
    case 'copy-sec': { const s = state.sections[+d.i]; copyText([s.head, s.lines.join('\n').trim()].filter(Boolean).join('\n'), b); break; }
    case 'copy-info': copyText(infoRows(g)[+d.i][2], b); break;
    case 'share': Sound.play('tap'); share(g); break;
    case 'download': download(g); break;
    case 'zoom-in': case 'zoom-out': {
      state.zoom = Math.min(1.6, Math.max(0.8, +(state.zoom + (d.action === 'zoom-in' ? 0.1 : -0.1)).toFixed(1)));
      store.set('zoom', state.zoom);
      $('#reader .prompt').style.setProperty('--zoom', state.zoom);
      $('#reader .zoom output').textContent = Math.round(state.zoom * 100) + '%';
      Sound.play('toggle'); break;
    }
    case 'lucky-again': Sound.play('pop'); spin(state.tab !== 'learn' && state.results.length ? state.results : GEMS); break;
    case 'lucky-open': $('#lucky').close(); showGem(luckyPick); break;
    case 'lesson-done': complete(d.k); b.innerHTML = '✅ ' + L('已完成', 'Done'); break;
    case 'feature': Sound.play('pop'); b.classList.remove('wiggle'); void b.offsetWidth; b.classList.add('wiggle'); break;
    case 'step-next': learn.step = Math.min(3, learn.step + 1); Sound.play('page'); renderStepper(); break;
    case 'step-prev': learn.step = Math.max(0, learn.step - 1); Sound.play('page'); renderStepper(); break;
    case 'copy-sample': copyText(Object.values(ANATOMY).map(a => `# ${L(a[1], a[2])}\n${L(a[4], a[5])}`).join('\n\n'), b); break;
    case 'gen-example':
      learn.gen = opt.lang === 'en'
        ? { role: 'senior English writing coach', task: 'Review student essays, point out grammar issues and suggest better wording', audience: '高中生', tone: '親切', formats: ['條列', '範例'], rules: 'Keep each reply under 300 words\nEnd with one encouraging sentence' }
        : { role: '資深英文寫作老師', task: '批改學生的英文作文，指出文法錯誤並提供更好的寫法', audience: '高中生', tone: '親切', formats: ['條列', '範例'], rules: '每次回覆不超過 300 字\n最後給一句鼓勵的話' };
      Sound.play('pop'); renderBuilder(); break;
    case 'gen-reset': learn.gen = { ...GEN_DEFAULT, formats: [] }; Sound.play('unsave'); renderBuilder(); break;
    case 'gen-copy': copyText(buildPrompt(), b); if (learn.gen.role.trim() && learn.gen.task.trim()) complete('builder'); else notify(L('💡 填好「角色」與「任務」就能完成這堂課喔！', '💡 Fill in role and task to finish this lesson!')); break;
    case 'quiz-next': learn.quiz++; learn.pick = undefined; Sound.play('page'); renderQuiz();
      if (learn.quiz >= QUIZ.length && learn.answers.filter(Boolean).length >= 4) complete('quiz');
      break;
    case 'quiz-retry': learn.quiz = 0; learn.answers = []; learn.pick = undefined; Sound.play('pop'); renderQuiz(); break;
  }
});

document.addEventListener('keydown', e => {
  if (e.isComposing || e.altKey || e.metaKey || e.ctrlKey) return;
  const reader = $('#reader');
  if (reader.open && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !e.target.matches('input, textarea')) {
    $(`#reader [data-action="${e.key === 'ArrowLeft' ? 'prev' : 'next'}"]:not([disabled])`)?.click();
  }
  if ($('dialog[open]')) return;
  if (e.target.matches('input, textarea, select')) return;
  if (e.key === '/') { e.preventDefault(); if (state.tab === 'learn') location.hash = 'explore'; setTimeout(() => query.focus(), 30); }
  else if (e.key === 'r' || e.key === 'R') { Sound.play('pop'); lucky(); }
  else if (e.key === ',') renderPrefs();
  else if (e.key === 'Escape') root.classList.remove('focus-mode');
});

addEventListener('scroll', () => { $('#top').hidden = scrollY < 600; }, { passive: true });

/* ---------- 路由（網址 #hash） ---------- */
function route() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (h.startsWith('gem-')) {
    const g = byId(h.slice(4));
    if (g) { if (!state.booted) { state.booted = true; go('explore'); } showGem(g); return; }
  }
  state.booted = true;
  $$('dialog[open]').forEach(d => d.id === 'reader' && d.close());
  go(TABS[h] ? h : 'explore');
}
addEventListener('hashchange', route);
query.value = ''; // 避免瀏覽器還原上次輸入造成清單不同步
route();

/* ---------- PWA：Service Worker ---------- */
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').then(reg => {
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        nw?.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) notify(L('🔄 有新版本，重新整理即可更新', '🔄 New version — refresh to update'));
        });
      });
    }).catch(err => console.warn('離線快取無法使用', err));
  });
}
