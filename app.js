// === CoWallet v3 ===
// 兩種模式：
//   local：不登入，資料只存這支手機 localStorage（STORAGE_KEY）
//   cloud：登入後資料存 Firebase（cloud.js），localStorage 只當快取（hb-cloud-<uid>）

const STORAGE_KEY = 'healing-budget-v1';

const DEFAULT_TAG_EMOJI = {
  '薪水': '💰', '獎金': '🎉', '回饋': '🎁', '投資': '📈', '股息': '📊', '租金': '🏠', '紅包': '🧧', '副業': '💼', '退款': '↩️',
  '共同支出': '👥', '公基金': '🏦',
  '日用': '🧺','菜錢': '🥬','吃喝': '🍱','早餐': '🍞','午餐': '🍗',
  '晚餐': '🍚','宵夜': '🍜','飲品': '🥤','咖啡': '☕','水果': '🍉',
  '甜品': '🍮','甜點': '🍰','零食': '🍪','速食': '🍔','日料': '🍣',
  '中餐': '🍜','西餐': '🍕','火鍋': '🍲','燒烤': '🍢','披薩': '🍕',
  '蛋糕': '🍰','冰淇淋': '🍦',
  '交通': '🚗','加油': '⛽','停車': '🅿️','計程車': '🚕','高鐵': '🚄',
  '機票': '✈️','油費': '⛽',
  '房租': '🏠','水電': '💡','水電瓦斯': '💡','瓦斯': '🔥','網費': '📶',
  '管理費': '🏢','物業': '🔧',
  '小孩': '🧸','寵物': '🐱','貓': '🐱','狗': '🐶','娛樂': '🎬',
  '電影': '🎬','遊樂園': '🎡','旅遊': '🧳','遊戲': '🎮','音樂': '🎵',
  '書籍': '📚','學習': '📖','訂閱': '📺','健身': '💪','運動': '⚽',
  '醫療': '💊','美容': '💄','美髮': '💇','保養': '🧴','購物': '🛒',
  '衣服': '👗','鞋子': '👟','包包': '👜','飾品': '💍',
  '禮物': '🎁','紅包': '🧧','薪水': '💰','薪資': '💰','獎金': '💴',
  '加班': '💼','副業': '💵','投資': '📈','退費': '↩️',
  '其他': '📌',
};

const DEFAULT_DATA = {
  wallets: [
    { id: 'w1', name: '日常生活' },
    { id: 'w2', name: '儲蓄基金' },
    { id: 'w3', name: '自由支配' },
  ],
  tags: ['餐飲', '交通', '購物', '咖啡', '日用品', '娛樂', '醫療', '其他'],
  tagEmojis: {
    '餐飲': '🍱', '交通': '🚗', '購物': '🛒', '咖啡': '☕',
    '日用品': '🧴', '娛樂': '🎮', '醫療': '💊', '其他': '📌',
  },
  transactions: [],
  monthlyBudget: 0,
  lastBackupAt: null,
  hideBalance: false,
  loans: [],   // 借貸：[{id, direction:'lend'|'borrow', counterparty, totalAmount, date, note, repayments:[{id,date,amount,note}]}]
};

// === 狀態 ===
let state = loadData();
let currentView = 'home';
const START_VIEW = 'calendar';  // 開 App 先到月曆
let currentWallet = 'all';   // 'all' | wallet id
let currentMonth = todayISO().slice(0, 7);
let currentDay = todayISO();
let editingId = null;
let entryType = 'expense';
let selectedTag = null;
let calcExpr = '';
let entryWallet = null;
let entryAccount = null;
let entryReimb = false;
let entryDate = null;
let calcVisible = false;
let pickerSource = 'grid';
let pickerCatIdx = 0;
let pickedEmoji = '📌';
let prevView = 'home';
let walletEditTarget = '#walletEdit';
let cloudReady = false;            // 雲端個人帳第一次載入完成
const MODE_KEY = 'hb-mode';          // 'local' | 'cloud'
let cloudUser = null;                // { uid, email, name }
let books = [];                      // 分帳（雲端）
let bookItems = {};                  // bookId -> items[]
let currentBookId = null;
let bookTab = 'items';

// === Emoji picker 資料 ===
const EMOJI_GROUPS = [
  { name: '吃喝', items: ['🍱','🍞','🍗','🍚','🍜','🍕','🍔','🍣','🍝','🥗','🍰','🍮','🍦','🍪','🍩','☕','🥤','🍵','🥛','🍺','🍷','🍉','🍎','🍊','🍌','🍓','🥬','🌽','🥒','🍆','🥩','🍳','🥚','🥯','🥐','🧈','🌭','🌮','🍙','🍡','🥟','🍢','🍫','🥨','🍇','🍑','🍒','🥝'] },
  { name: '交通', items: ['🚗','🚕','🚌','🚄','🚆','🚇','✈️','🚢','🛵','🏍️','⛽','🅿️','🚲','🛴','🚁','🚀'] },
  { name: '生活', items: ['🏠','🛏️','🛁','🚿','💡','🔥','📶','💧','🧺','🧹','🧼','🧴','🪑','🛋️','🪞','🚽','🪥','🧻','📺','🌿','🪴','🌸'] },
  { name: '娛樂', items: ['🎬','🎵','🎮','🎯','🎡','🎢','🧸','📚','📖','💪','⚽','🏀','🎾','🏊','🚴','🎨','🎤','🎧','🎻','🎲','🎰','🎁','🧧','🎂','🎉','🎊'] },
  { name: '個人', items: ['💊','💄','💇','💅','🧖','🛒','👗','👚','👖','👔','👟','👠','👜','🎒','💍','💎','📱','💻','⌚','🎒','🪒','🦷','👓','💆','👶'] },
  { name: '寵物', items: ['🐱','🐶','🐰','🐹','🐭','🐻','🐼','🐨','🐯','🦁','🐮','🐷','🐸','🐵','🐔','🐧','🐦','🐤','🦆','🦅','🦉','🦋','🐝','🐞','🐠','🐟','🐢','🐍','🦎','🐳','🐬','🦄'] },
  { name: '收支', items: ['💰','💴','💵','💸','💳','💎','📈','📉','💹','🧾','🏦','🪙','📊','💼','✏️','📝','✂️','📌','📎','🔖','📁','📂','📅','📆','⏰','⏳'] },
  { name: '心情', items: ['❤️','💖','💗','💓','💕','💝','💜','💙','💚','💛','🧡','🤍','🤎','🖤','💯','✨','⭐','🌟','💫','🌈','☀️','🌙','☁️','⚡','🔥','💧','🌸','🌺','🌷','🌻','🌹','🍀'] },
];

// 圓餅圖配色（依分類順序循環）
const DONUT_COLORS = ['#5B8DC6', '#F2A7BF', '#8FC1A3', '#F2C76E', '#A99BD6', '#7FB7D9', '#E89A84', '#B5C2D1', '#C9A6D9', '#9CCFC4'];
const MEMBER_COLORS = ['#5B8DC6', '#E58BA8', '#6FAE85', '#D9A441', '#8E7CC3', '#4FA3C7', '#D9806A', '#7C8EA3'];

// === 帳戶類型 ===
const WALLET_TYPES = [
  { k: 'general', ico: '👛', name: '一般' },
  { k: 'cash',    ico: '💵', name: '現金' },
  { k: 'bank',    ico: '🏦', name: '銀行' },
  { k: 'epay',    ico: '📱', name: '電子支付' },
  { k: 'card',    ico: '💳', name: '信用卡' },
];
const wType = (w) => WALLET_TYPES.find(x => x.k === (w && w.type)) || WALLET_TYPES[0];
// 付款方式（帳戶）：現金 / 銀行 / 電子支付 / 信用卡；跟錢包（用途）分開
function ensureAccounts() {
  if (!Array.isArray(state.accounts) || !state.accounts.length) state.accounts = [{ id: 'a_cash', name: '現金', type: 'cash', opening: 0 }];
  return state.accounts;
}
function accountBalance(a) {
  let b = Number(a.opening) || 0;
  const today = todayISO();
  state.transactions.forEach(t => { if (t.account === a.id && t.date <= today) b += t.type === 'income' ? t.amount : -t.amount; });
  return Math.round(b * 100) / 100;
}
function accountPending(a) {
  const today = todayISO();
  return round2(state.transactions.filter(t => t.account === a.id && t.date > today && t.type === 'expense').reduce((s, t) => s + t.amount, 0));
}
const LAST_ACCT_KEY = 'hb-last-account';
function defaultAccount() {
  const a = localStorage.getItem(LAST_ACCT_KEY);
  return ensureAccounts().some(x => x.id === a) ? a : state.accounts[0].id;
}
const isTransfer = (t) => t.tag === '轉帳';
// 收支統計不算轉帳（轉帳只是錢換地方放）
// 分帳墊付的整筆從帳戶扣，但收支統計只算「我的份」
const statAmt = (t) => t.reimb ? 0 : (t.link && typeof t.link.share === 'number') ? t.link.share : t.amount;   // 報銷（代墊）不算支出
const sumType = (list, type) => list.filter(t => t.type === type && !isTransfer(t)).reduce((s, t) => s + statAmt(t), 0);
// 單一帳戶餘額 = 期初 + 收入 − 支出（含轉帳）；信用卡負數 = 未繳
// 錢包＝每月預算的信封：本月還剩 = 本月預算 − 本月花的（別的錢包轉進來或記在這個錢包的收入會加上去）
function walletBudget(w) { return Number((state.walletBudgets || {})[w.id]) || 0; }
function hasWalletBudgets() { return state.wallets.some(w => walletBudget(w) > 0); }
function walletSpent(w, ym = todayISO().slice(0, 7)) {
  return round2(state.transactions.filter(t => t.wallet === w.id && t.type === 'expense' && monthOf(t.date) === ym)
    .reduce((s, t) => s + (isTransfer(t) ? t.amount : statAmt(t)), 0));
}
function walletBalance(w, ym = todayISO().slice(0, 7)) {
  let b = walletBudget(w);
  state.transactions.forEach(t => {
    if (t.wallet !== w.id || monthOf(t.date) !== ym) return;
    if (t.type === 'income' && !isTransfer(t)) return;   // 收入不算進錢包，錢包的錢來自每月預算
    const v = isTransfer(t) ? t.amount : statAmt(t);
    b += t.type === 'income' ? v : -v;
  });
  return round2(b);
}
function accountsMoney() { ensureAccounts(); return round2(state.accounts.filter(a => a.type !== 'card').reduce((s, a) => s + accountBalance(a), 0)); }

// === 工具 ===
const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);
const fmt = (n) => Math.round(Math.abs(n)).toLocaleString('en-US');
function todayISO() { const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }
const monthOf = (iso) => iso.slice(0, 7);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
}
function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return JSON.parse(JSON.stringify(DEFAULT_DATA));
    return { ...JSON.parse(JSON.stringify(DEFAULT_DATA)), ...JSON.parse(raw) };
  } catch { return JSON.parse(JSON.stringify(DEFAULT_DATA)); }
}
function saveData() {
  if (cloudUser) {
    try { localStorage.setItem('hb-cloud-' + cloudUser.uid, JSON.stringify(state)); } catch {}
    if (window.Cloud) window.Cloud.pushState(state).catch(e => { console.warn(e); toast('同步失敗，稍後會再試'); });
  } else {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }
}
function emojiOf(tag) { return state.tagEmojis[tag] || DEFAULT_TAG_EMOJI[tag] || '📌'; }
function twemojiUrl(emoji) {
  if (!emoji) return '';
  const cps = [...emoji].filter(c => c.codePointAt(0) !== 0xFE0F).map(c => c.codePointAt(0).toString(16)).join('-');
  return `https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/${cps}.svg`;
}
function iconHtml(tag, fallbackEmoji) {
  // 轉帳特例：用文字符號 ⇄，跟首頁快速按鈕一致
  if (tag === '轉帳') {
    return `<span class="tw-text-ico">⇄</span>`;
  }
  const e = fallbackEmoji || emojiOf(tag);
  return `<img class="tw-ico" src="${twemojiUrl(e)}" alt="${e}" onerror="this.replaceWith(document.createTextNode('${e}'))" />`;
}

// === 借貸計算 ===
function loanPaid(loan) {
  return (loan.repayments || []).filter(r => r.status !== 'pending').reduce((s, r) => s + r.amount, 0);
}
// === 雙方同步的借貸：存在 Firestore loans/{id}，兩人各自看到自己角度（借出 / 借入互換）
let sharedLoans = [];   // 雲端原始資料
const flipDir = (d) => d === 'lend' ? 'borrow' : 'lend';
function loanView(d) {
  const me = cloudUser && cloudUser.uid;
  const own = d.ownerUid === me;
  return {
    id: d.id, _cloud: true, _owner: own, _joined: !!d.partnerUid,
    direction: own ? d.direction : flipDir(d.direction),
    counterparty: (d.names || {})[me] || (own ? d.partnerName : d.ownerName) || '對方',
    totalAmount: d.totalAmount, date: d.date, note: d.note || '',
    repayments: (d.repayments || []).map(r => ({ ...r })), closed: !!d.closed,
  };
}
function allLoans() { return [...(state.loans || []), ...sharedLoans.map(loanView)]; }
function findLoan(id) { return allLoans().find(l => l.id === id); }
// 改完借貸後存檔：本機的存個人資料，同步的寫回雲端
function commitLoan(l) {
  if (!l || !l._cloud) { saveData(); return Promise.resolve(); }
  const me = cloudUser.uid;
  return window.Cloud.updateLoan(l.id, {
    direction: l._owner ? l.direction : flipDir(l.direction),
    ['names.' + me]: l.counterparty,
    totalAmount: l.totalAmount, date: l.date, note: l.note || '',
    repayments: l.repayments || [], closed: !!l.closed,
  }).catch(e => { console.warn(e); toast('同步失敗，請再試一次'); });
}
const myDisplayName = () => cloudUser ? ((cloudUser.name || cloudUser.email.split('@')[0] || '我').slice(0, 12)) : '我';
async function shareLoan(l) {
  if (!cloudUser || !window.Cloud) { toast('要先登入才能和對方同步'); showAuth(); return; }
  let id = l.id;
  if (!l._cloud) {
    if (!confirm(`把這筆借貸改成和「${l.counterparty}」同步？\n\n對方點連結登入後，兩邊都看得到、都能記還款。`)) return;
    try {
      id = await window.Cloud.createLoan({
        ownerName: myDisplayName(), partnerName: l.counterparty,
        direction: l.direction, names: { [cloudUser.uid]: l.counterparty },
        totalAmount: l.totalAmount, date: l.date, note: l.note || '',
        repayments: (l.repayments || []).map(r => ({ ...r, status: r.status || 'ok', by: r.by || cloudUser.uid })),
        closed: !!l.closed,
      });
    } catch (e) { console.warn(e); toast('建立失敗，請再試一次'); return; }
    state.loans = state.loans.filter(x => x.id !== l.id);
    saveData();
    viewingLoanId = id;
    if (findLoan(id)) renderLoanDetail();
    else setTimeout(() => { if (findLoan(id)) renderLoanDetail(); }, 800);
  }
  const url = `${location.origin}${location.pathname}?loan=${id}`;
  const text = `我在 CoWallet 記了我們的借貸，點連結一起看、一起記還款：`;
  if (navigator.share) {
    try { await navigator.share({ title: 'CoWallet', text, url }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(`${text}\n${url}`); toast('連結已複製，貼給對方就好'); }
  catch { prompt('複製這個連結傳給對方：', url); }
}
function openLoanMerge(id, cands) {
  const box = $('#loanMergeList');
  box.innerHTML = cands.map(l => `<button class="fund-opt" data-m="${l.id}">
      <b>${escapeHtml(l.counterparty)}　$${fmt(l.totalAmount)}</b>
      <small>${l.date} · ${l.direction === 'lend' ? '借出' : '借入'} · 已還 $${fmt(loanPaid(l))}（${(l.repayments || []).length} 筆）${l.note ? ' · ' + escapeHtml(l.note) : ''}</small>
    </button>`).join('') + `<button class="btn-secondary" id="btnMergeNo" style="margin:4px 0 0;width:100%">沒有，不用合併</button>`;
  box.querySelectorAll('[data-m]').forEach(b => { b.onclick = () => mergeLocalLoan(id, b.dataset.m); });
  $('#btnMergeNo').onclick = () => closeDialog('dlgLoanMerge');
  openDialog('dlgLoanMerge');
}
async function mergeLocalLoan(id, localId) {
  const l = findLoan(id), src = (state.loans || []).find(x => x.id === localId);
  if (!l || !src) return;
  // 借錢的人帶進來的還款要等借出的人確認；重複的（同日同金額）跳過
  const status = l.direction === 'borrow' ? 'pending' : 'ok';
  let n = 0;
  (src.repayments || []).forEach(r => {
    if (l.repayments.some(x => x.date === r.date && Math.abs(x.amount - r.amount) < 0.005)) return;
    l.repayments.push({ id: 'R' + uid(), amount: r.amount, date: r.date, note: r.note || '', by: cloudUser.uid, status });
    n++;
  });
  await commitLoan(l);
  state.loans = state.loans.filter(x => x.id !== localId);
  saveData();
  closeDialog('dlgLoanMerge');
  toast(n ? `已合併，帶入 ${n} 筆還款${status === 'pending' ? '（等對方確認）' : ''}` : '已合併');
}
async function joinLoanById(id) {
  try {
    const { status, data } = await window.Cloud.joinLoan(id, myDisplayName());
    if (status === 'full') { toast('這筆借貸已經有人加入了'); return; }
    if (status === 'own') toast('這是你自己建立的借貸');
    else if (status === 'ok') toast('已加入，借貸會出現在首頁');
    switchView(START_VIEW);
    // 對方自己原本也記過這筆 → 問要不要合併
    const myDir = flipDir(data.direction);
    const cands = status === 'ok' ? (state.loans || []).filter(l => l.direction === myDir) : [];
    setTimeout(() => {
      renderLoansDialog(); openDialog('dlgLoans'); openLoanDetail(id);
      if (cands.length) openLoanMerge(id, cands);
    }, 800);
  } catch (e) {
    toast(e.message === 'not-found' ? '找不到這筆借貸，連結可能失效了' : '加入失敗，請再試一次');
  }
}
function loanRemaining(loan) {
  return Math.max(0, loan.totalAmount - loanPaid(loan));
}
function loanProgress(loan) {
  if (!loan.totalAmount) return 0;
  return Math.min(100, Math.round(loanPaid(loan) / loan.totalAmount * 100));
}
function loanIsClosed(loan) {
  return loan.closed === true || loanRemaining(loan) <= 0;
}

let editingLoanId = null;
let editingLoanDirection = 'lend';
let activeLoanTab = 'active';
let viewingLoanId = null;

// === 開借貸頁 ===
function openLoansDialog() {
  renderLoansDialog();
  openDialog('dlgLoans');
}

function renderHomeLoans() {
  const el = $('#homeLoans');
  if (!el) return;
  const active = allLoans().filter(l => !loanIsClosed(l));
  const lent = active.filter(l => l.direction === 'lend').reduce((s, l) => s + loanRemaining(l), 0);
  const borrowed = active.filter(l => l.direction === 'borrow').reduce((s, l) => s + loanRemaining(l), 0);
  const list = active.slice().sort((a, b) => loanRemaining(b) - loanRemaining(a)).slice(0, 3);
  // 可以開合：收起時標題列只顯示兩個總數
  const open = localStorage.getItem('hb-loans-open') === '1';
  el.hidden = !open;
  $('#loanCaret').classList.toggle('open', open);
  $('#loanHead').classList.toggle('closed', !open);
  const pend = active.some(l => (l.repayments || []).some(r => r.status === 'pending'));
  $('#loanHeadSum').innerHTML = open ? '' : `<small>借</small><b class="inc">$${fmt(lent)}</b>　<small>貸</small><b class="exp">$${fmt(borrowed)}</b>${pend ? ' <em class="wait">待確認</em>' : ''}`;
  $('#loanHead').onclick = (e) => { if (e.target.closest('#btnHomeLoansAll')) return; localStorage.setItem('hb-loans-open', open ? '0' : '1'); renderHomeLoans(); };
  el.innerHTML = `
    <div class="loan-mini-sum">
      <div><small>借</small><b class="inc">$${fmt(lent)}</b></div>
      <div><small>貸</small><b class="exp">$${fmt(borrowed)}</b></div>
    </div>
    ${list.length === 0 ? `<div class="loan-mini-empty">沒有進行中的借貸</div>` : list.map(l => `
      <div class="loan-mini" data-loan="${l.id}">
        <div class="loan-mini-top"><span><b>${escapeHtml(l.counterparty)}</b>${l._cloud ? ' 🔗' : ''}${(l.repayments || []).some(r => r.status === 'pending') ? '<em class="wait">待確認</em>' : ''}<em class="${l.direction}">${l.direction === 'lend' ? '借給他' : '跟他借'}</em></span><span>剩 <b>$${fmt(loanRemaining(l))}</b></span></div>
        <div class="loan-card-progress" style="margin:6px 0 0"><div class="fill ${l.direction}" style="width:${loanProgress(l)}%"></div></div>
      </div>`).join('')}
    ${active.length > 3 ? `<div class="loan-mini-more" id="btnHomeLoansMore">還有 ${active.length - 3} 筆進行中 ›</div>` : ''}
    <button class="acct-more" id="btnHomeAddLoan">＋ 新增借貸</button>`;
  const more = $('#btnHomeLoansMore'); if (more) more.onclick = openLoansDialog;
  el.querySelectorAll('[data-loan]').forEach(r => { r.onclick = () => { renderLoansDialog(); openDialog('dlgLoans'); openLoanDetail(r.dataset.loan); }; });
  $('#btnHomeAddLoan').onclick = () => openLoanForm();
}
function renderLoansDialog() {
  setTimeout(renderHomeLoans, 0);
  const loans = allLoans();
  const lent = loans.filter(l => l.direction === 'lend' && !loanIsClosed(l)).reduce((s, l) => s + loanRemaining(l), 0);
  const borrowed = loans.filter(l => l.direction === 'borrow' && !loanIsClosed(l)).reduce((s, l) => s + loanRemaining(l), 0);
  $('#totalLent').textContent = fmt(lent);
  $('#totalBorrowed').textContent = fmt(borrowed);

  const active = loans.filter(l => !loanIsClosed(l));
  const closed = loans.filter(l => loanIsClosed(l));
  $('#loanCountActive').textContent = active.length;
  $('#loanCountClosed').textContent = closed.length;

  $$('#loanTabs .loan-tab').forEach(b => b.classList.toggle('active', b.dataset.status === activeLoanTab));
  $('#loansTitle').textContent = activeLoanTab === 'closed' ? '已結清' : '借出／借入';
  $('#btnLoanArchive').classList.toggle('on', activeLoanTab === 'closed');

  const list = $('#loanList');
  const showList = activeLoanTab === 'active' ? active : closed;
  if (showList.length === 0) {
    if (activeLoanTab === 'active') {
      list.innerHTML = `<div class="empty">
        <p>沒有進行中的借貸</p>
        <small>按下方「新增借貸」</small>
      </div>`;
    } else {
      list.innerHTML = `<div class="empty">
        <p>還沒有已結清的借貸</p>
      </div>`;
    }
    return;
  }
  list.innerHTML = showList.map(l => {
    const paid = loanPaid(l);
    const total = l.totalAmount;
    const pct = loanProgress(l);
    const remain = loanRemaining(l);
    const dirLbl = l.direction === 'lend' ? '借出' : '借入';
    const dirCls = l.direction;
    const cardCls = loanIsClosed(l) ? 'loan-card closed' : 'loan-card';
    return `<div class="${cardCls}" data-loan-id="${l.id}">
      <div class="loan-card-head">
        <div class="loan-card-name">
          ${escapeHtml(l.counterparty)}${l._cloud ? ' 🔗' : ''}
          <span class="dir ${dirCls}">${dirLbl}</span>
        </div>
        <div class="loan-card-pct">${pct}%</div>
      </div>
      <div class="loan-card-progress"><div class="fill ${dirCls}" style="width:${pct}%"></div></div>
      <div class="loan-card-meta">
        <span>已還 $${fmt(paid)} / $${fmt(total)}</span>
        ${remain > 0 ? `<span class="remain">剩 $${fmt(remain)}</span>` : `<span class="remain" style="color:var(--green-deep)">已結清</span>`}
      </div>
      ${l.note ? `<div class="loan-card-meta" style="margin-top:2px">${escapeHtml(l.note)}</div>` : ''}
    </div>`;
  }).join('');
  list.querySelectorAll('.loan-card').forEach(el => {
    el.onclick = () => openLoanDetail(el.dataset.loanId);
  });
}

// === 新增/編輯 借貸 ===
function openLoanForm(loan = null, dir = 'lend') {
  editingLoanId = loan ? loan.id : null;
  editingLoanDirection = loan ? loan.direction : dir;
  $('#loanFormTitle').textContent = loan ? '編輯借貸' : '新增借貸';
  $('#btnDeleteLoan').hidden = !loan;
  $('#lnCounter').value = loan ? loan.counterparty : '';
  $('#lnTotal').value = loan ? loan.totalAmount : '';
  $('#lnDate').value = loan ? loan.date : todayISO();
  $('#lnNote').value = loan ? (loan.note || '') : '';
  $('#ldLend').classList.toggle('active', editingLoanDirection === 'lend');
  $('#ldBorrow').classList.toggle('active', editingLoanDirection === 'borrow');
  openDialog('dlgLoanForm');
  setTimeout(() => $('#lnCounter').focus(), 60);
}
function saveLoan() {
  const counter = $('#lnCounter').value.trim();
  const total = parseFloat($('#lnTotal').value);
  const date = $('#lnDate').value || todayISO();
  const note = $('#lnNote').value.trim();
  if (!counter) { toast('請填對方名字'); return; }
  if (!total || total <= 0) { toast('請填總金額'); return; }
  if (editingLoanId) {
    const loan = findLoan(editingLoanId);
    if (!loan) return;
    loan.direction = editingLoanDirection;
    loan.counterparty = counter;
    loan.totalAmount = total;
    loan.date = date;
    loan.note = note;
    if (loan._cloud) {
      commitLoan(loan);
      closeDialog('dlgLoanForm');
      toast('已更新');
      return;
    }
  } else {
    state.loans.push({
      id: 'L' + uid(),
      direction: editingLoanDirection,
      counterparty: counter,
      totalAmount: total,
      date,
      note,
      repayments: [],
      closed: false,
    });
  }
  saveData();
  closeDialog('dlgLoanForm');
  toast(editingLoanId ? '已更新' : '已新增借貸');
  renderLoansDialog();
}
function deleteLoan() {
  if (!editingLoanId) return;
  const l = findLoan(editingLoanId);
  if (l && l._cloud) {
    if (l._owner) {
      if (!confirm('確定刪除這筆借貸？對方那邊也會一起消失。')) return;
      window.Cloud.deleteLoan(l.id);
    } else {
      if (!confirm('不再同步這筆借貸？（從你這邊移除，對方的紀錄還在）')) return;
      window.Cloud.leaveLoan(l.id);
    }
  } else {
    if (!confirm('確定刪除這筆借貸？所有還款歷程也會一起刪除。')) return;
    state.loans = state.loans.filter(l => l.id !== editingLoanId);
    saveData();
  }
  closeDialog('dlgLoanForm');
  closeDialog('dlgLoanDetail');
  toast('已刪除');
  renderLoansDialog();
}

// === 借貸明細 ===
function openLoanDetail(id) {
  viewingLoanId = id;
  renderLoanDetail();
  openDialog('dlgLoanDetail');
}
function renderLoanDetail() {
  const l = findLoan(viewingLoanId);
  if (!l) return;
  const paid = loanPaid(l);
  const total = l.totalAmount;
  const pct = loanProgress(l);
  const remain = loanRemaining(l);
  const dirLbl = l.direction === 'lend' ? `借出・${l.counterparty}` : `借入・${l.counterparty}`;
  const dirCls = l.direction;
  const closed = loanIsClosed(l);
  $('#loanDetailTitle').textContent = closed ? '借貸明細（已結清）' : '借貸明細';
  $('#loanDetailHeader').innerHTML = `
    <div class="name">
      ${escapeHtml(l.counterparty)}
      <span class="dir ${dirCls}" style="font-size:12px;font-weight:600;padding:1px 6px;border-radius:999px;background:${l.direction === 'lend' ? 'var(--green-soft)' : 'var(--pink-bg)'};color:${l.direction === 'lend' ? 'var(--green-deep)' : 'var(--pink-deep)'}">${dirLbl}</span>
    </div>
    <div class="meta" id="loanMetaEdit" style="cursor:pointer">${l.date}${l.note ? ' · ' + escapeHtml(l.note) : ''} <span style="color:var(--blue)">✎ 修改</span></div>
    <div class="loan-card-progress" style="margin:10px 0 4px"><div class="fill ${dirCls}" style="width:${pct}%"></div></div>
    <div class="progress-row">
      <span class="total">已還 $${fmt(paid)} / $${fmt(total)} (${pct}%)</span>
      ${closed ? '<span style="color:var(--green-deep);font-weight:700">✓ 已結清</span>' : `<span class="remain">剩 $${fmt(remain)}</span>`}
    </div>
  `;
  $('#loanDetailHeader').insertAdjacentHTML('beforeend', l._cloud
    ? (l._joined ? `<div class="loan-sync on">🔗 和 ${escapeHtml(l.counterparty)} 同步中</div>`
                 : `<div class="loan-sync wait" id="btnShareLoan">⏳ 等 ${escapeHtml(l.counterparty)} 加入　<b>再傳一次連結 ›</b></div>`)
    : `<div class="loan-sync" id="btnShareLoan">🔗 邀請 ${escapeHtml(l.counterparty)} 一起看、一起記還款 ›</div>`);
  const sb = $('#btnShareLoan'); if (sb) sb.onclick = () => shareLoan(l);
  // 還款列表
  const reps = (l.repayments || []).slice().sort((a, b) => b.date.localeCompare(a.date));
  const list = $('#loanRepaymentList');
  if (reps.length === 0) {
    list.innerHTML = `<div class="empty" style="padding:14px"><p>還沒有還款紀錄</p></div>`;
  } else {
    const iLend = l.direction === 'lend';
    list.innerHTML = reps.map(r => {
      const pend = r.status === 'pending';
      const who = l._cloud ? (r.by === cloudUser.uid ? '我記的' : `${escapeHtml(l.counterparty)} 記的`) : '';
      return `
      <div class="repayment-item${pend ? ' pending' : ''}" data-rid="${r.id}">
        <div class="info">${r.date.slice(5).replace('-', '/')}<small>${[who, escapeHtml(r.note || '')].filter(Boolean).join(' · ')}</small></div>
        ${pend ? (iLend ? `<button class="mini-btn" data-confirm="${r.id}">確認收到</button>` : `<span class="pill gray">等對方確認</span>`) : ''}
        <div class="amt">$${fmt(r.amount)}</div>
      </div>`;
    }).join('');
    list.querySelectorAll('[data-confirm]').forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const r = l.repayments.find(x => x.id === btn.dataset.confirm);
        if (!r || !confirm(`確認收到 ${l.counterparty} 還的 $${fmt(r.amount)}？`)) return;
        r.status = 'ok';
        commitLoan(l);
        toast('已確認收到');
      };
    });
    list.querySelectorAll('.repayment-item').forEach(el => {
      el.onclick = () => openAddRepayment((l.repayments || []).find(r => r.id === el.dataset.rid));
    });
  }
  $('#loanMetaEdit').onclick = () => openLoanForm(l);
  // 結清/取消結清按鈕
  $('#btnCloseLoan').textContent = l.closed ? '取消結清' : '標記已結清';
  $('#btnAddRepayment').style.display = closed ? 'none' : 'block';
}
let editingRepayId = null;
function openAddRepayment(rep = null) {
  const l = findLoan(viewingLoanId);
  if (!l) return;
  editingRepayId = rep && rep.id ? rep.id : null;
  const remain = loanRemaining(l);
  $('#repayTitle').textContent = editingRepayId ? '編輯還款' : `為「${l.counterparty}」加一筆還款`;
  $('#repayHint').textContent = editingRepayId ? '' : `未還餘額 $${fmt(remain)}`;
  $('#rpAmount').value = editingRepayId ? rep.amount : '';
  $('#rpDate').value = editingRepayId ? rep.date : todayISO();
  $('#rpNote').value = editingRepayId ? (rep.note || '') : '';
  $('#btnDeleteRepay').hidden = !editingRepayId;
  openDialog('dlgRepayment');
}
function deleteRepayment() {
  const l = findLoan(viewingLoanId);
  if (!l || !editingRepayId || !confirm('刪除這筆還款？')) return;
  l.repayments = (l.repayments || []).filter(r => r.id !== editingRepayId);
  commitLoan(l);
  closeDialog('dlgRepayment');
  renderLoanDetail();
  renderLoansDialog();
  toast('已刪除');
}
function saveRepayment() {
  const l = findLoan(viewingLoanId);
  if (!l) return;
  const amt = parseFloat($('#rpAmount').value);
  if (!amt || amt <= 0) { toast('請填金額'); return; }
  l.repayments = l.repayments || [];
  const rec = { amount: amt, date: $('#rpDate').value || todayISO(), note: $('#rpNote').value.trim() };
  // 同步的借貸：借錢的人記的還款要等借出的人確認
  const needConfirm = l._cloud && l._joined && l.direction === 'borrow';
  if (l._cloud) { rec.by = cloudUser.uid; rec.status = needConfirm ? 'pending' : 'ok'; }
  const old = editingRepayId && l.repayments.find(r => r.id === editingRepayId);
  if (old) Object.assign(old, rec);
  else l.repayments.push({ id: 'R' + uid(), ...rec });
  commitLoan(l);
  closeDialog('dlgRepayment');
  toast(needConfirm ? `已送出，等 ${l.counterparty} 確認收到` : old ? '已更新' : `已記錄還款 $${fmt(amt)}`);
  renderLoanDetail();
  renderLoansDialog();
}
function toggleCloseLoan() {
  const l = findLoan(viewingLoanId);
  if (!l) return;
  l.closed = !l.closed;
  commitLoan(l);
  toast(l.closed ? '已標記結清' : '已取消結清');
  renderLoanDetail();
  renderLoansDialog();
}

// === Toast ===
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 1800);
}

// === View 路由 ===
function switchView(name) {
  if (name === 'add') {
    if (currentView === 'shared' && currentBookId) openSharedForm();
    else openEntryDialog();
    return;
  }
  if (name !== 'profile') prevView = name;
  currentView = name;
  window.scrollTo(0, 0);
  $$('.view').forEach(v => v.classList.toggle('active', v.dataset.view === name));
  $$('.nav-item').forEach(n => n.classList.toggle('active', n.dataset.nav === name));
  if (name === 'home') renderHome();
  if (name === 'calendar') renderCalendar();
  if (name === 'budget') renderBudget();
  if (name === 'accounts') renderAccountsView();
  if (name === 'profile') renderProfile();
  if (name === 'shared') renderShared();
}

// === 篩選 ===
function inWallet(t) {
  return currentWallet === 'all' || t.wallet === currentWallet;
}
function txInMonth(month) {
  return state.transactions.filter(t => monthOf(t.date) === month && inWallet(t));
}
function txInDay(day) {
  return state.transactions.filter(t => t.date === day && inWallet(t));
}
function txAll() {
  return state.transactions.filter(t => inWallet(t));
}

// ============================================
// === 首頁 render
// ============================================
const HOME_PARTS = [
  { k: 'wallets', name: '錢包快捷鈕' }, { k: 'today', name: '今日收支' }, { k: 'month', name: '本月總覽（含預算）' }, { k: 'cards', name: '信用卡繳款' }, { k: 'reimb', name: '待報銷' }, { k: 'recur', name: '固定收支' }, { k: 'inst', name: '信用卡分期' }, { k: 'loans', name: '借貸' }, { k: 'books', name: '分帳／共享帳本' },
{ k: 'recent', name: '最近交易' },
];
function applyHomeParts() {
  const off = state.homeHidden || [];
  $$('[data-home]').forEach(el => { el.hidden = off.includes(el.dataset.home); });
  const grid = $('.home-grid');
  if (grid) homeOrderKeys().forEach(k => { const e = grid.querySelector(`:scope > [data-home="${k}"]`); if (e) grid.appendChild(e); });
}
// 首頁卡片順序（錢包快捷鈕固定在最上面，不參與排序）
function homeOrderKeys() {
  const keys = HOME_PARTS.map(p => p.k).filter(k => k !== 'wallets');
  const ord = state.homeOrder || [];
  return keys.slice().sort((a, b) => {
    const ia = ord.indexOf(a), ib = ord.indexOf(b);
    return (ia < 0 ? 100 + keys.indexOf(a) : ia) - (ib < 0 ? 100 + keys.indexOf(b) : ib);
  });
}
function renderHomeToggles() {
  const el = $('#homeToggles');
  if (!el) return;
  const off = state.homeHidden || [];
  const name = (k) => HOME_PARTS.find(p => p.k === k).name;
  const keys = homeOrderKeys();
  const row = (k, i) => `<div class="profile-row hm-row">
      ${i === undefined ? '<span class="hm-fix">置頂</span>' : `<span class="hm-mv"><button data-mv="${k}" data-d="-1" ${i === 0 ? 'disabled' : ''}>▲</button><button data-mv="${k}" data-d="1" ${i === keys.length - 1 ? 'disabled' : ''}>▼</button></span>`}
      <div class="name">${name(k)}</div>
      <input type="checkbox" class="switch" data-part="${k}" ${off.includes(k) ? '' : 'checked'} />
    </div>`;
  el.innerHTML = row('wallets') + keys.map((k, i) => row(k, i)).join('');
  el.querySelectorAll('[data-mv]').forEach(b => {
    b.onclick = () => {
      const ks = homeOrderKeys(), i = ks.indexOf(b.dataset.mv), j = i + Number(b.dataset.d);
      if (j < 0 || j >= ks.length) return;
      [ks[i], ks[j]] = [ks[j], ks[i]];
      state.homeOrder = ks;
      saveData(); applyHomeParts(); renderHomeToggles();
    };
  });
  el.querySelectorAll('[data-part]').forEach(cb => {
    cb.onchange = () => {
      const set = new Set(state.homeHidden || []);
      cb.checked ? set.delete(cb.dataset.part) : set.add(cb.dataset.part);
      state.homeHidden = [...set];
      saveData();
      applyHomeParts();
    };
  });
}
// 首頁：信用卡 未繳／繳款日倒數／本月刷卡／分期未入帳
function cardDueInfo(day) {
  if (!day) return null;
  const t = new Date(todayISO() + 'T00:00:00');
  const at = (y, m) => new Date(y, m, Math.min(day, new Date(y, m + 1, 0).getDate()));
  let d = at(t.getFullYear(), t.getMonth());
  if (d < t) d = at(t.getFullYear(), t.getMonth() + 1);
  const left = Math.round((d - t) / 86400000);
  return { md: `${d.getMonth() + 1}/${d.getDate()}`, left };
}
function renderHomeCards() {
  const card = $('#homeCardsCard'), el = $('#homeCards');
  if (!card) return;
  const cards = (state.accounts || []).filter(a => a.type === 'card');
  if (!cards.length || (state.homeHidden || []).includes('cards')) { card.hidden = true; return; }
  card.hidden = false;
  const ym = todayISO().slice(0, 7), today = todayISO(), hide = state.hideBalance;
  const m = (v) => hide ? '✱✱✱' : '$' + fmt(v);
  const rows = cards.map(a => {
    const unpaid = round2(Math.max(0, -accountBalance(a)));
    const spent = round2(state.transactions.filter(t => t.account === a.id && t.type === 'expense' && !isTransfer(t) && t.date.startsWith(ym) && t.date <= today).reduce((x, t) => x + t.amount, 0));
    const pend = round2(accountPending(a));
    const due = cardDueInfo(Number(a.dueDay) || 0);
    return { a, unpaid, spent, pend, due };
  }).sort((x, y) => (x.unpaid ? 0 : 1) - (y.unpaid ? 0 : 1) || ((x.due ? x.due.left : 99) - (y.due ? y.due.left : 99)));
  const due = rows.filter(r => r.unpaid > 0);
  if (!due.length) { card.hidden = true; return; }
  el.innerHTML = due.map(({ a, unpaid, due: d }) => `<div class="hc-line" data-hc="${a.id}">
      <span class="hc-date ${d && d.left <= 5 ? 'hc-urgent' : ''}">${d ? d.md : '—'}</span>
      <span class="hc-nm">${escapeHtml(a.name)}</span>
      <span class="hc-amt exp">應繳 ${m(unpaid)}</span>
    </div>`).join('');
  el.querySelectorAll('[data-hc]').forEach(r => { r.onclick = () => { acctViewSel = r.dataset.hc; switchView('accounts'); }; });
  $('#btnHomeCardsAll').onclick = () => switchView('accounts');
}
// 首頁：待報銷（沒有就整張不出現）
function renderHomeReimb() {
  const card = $('#homeReimbCard'); if (!card) return;
  const list = reimbPending();
  if (!list.length || (state.homeHidden || []).includes('reimb')) { card.hidden = true; return; }
  card.hidden = false;
  const m = (v) => state.hideBalance ? '✱✱✱' : '$' + fmt(v);
  const sum = round2(list.reduce((x, t) => x + t.amount, 0));
  $('#homeReimb').innerHTML = list.slice(0, 5).map(t => `<div class="hc-line">
      <span class="hc-date">${t.date.slice(5).replace('-', '/')}</span>
      <span class="hc-nm">${escapeHtml(t.note || t.tag)}</span>
      <span class="hc-amt">${m(t.amount)}</span>
    </div>`).join('') + (list.length > 5 ? `<div class="hc-more">還有 ${list.length - 5} 筆</div>` : '') +
    `<div class="rc-net">合計 ${list.length} 筆 <b class="exp">${m(sum)}</b></div>`;
  const open = () => { reimbTab = 'pending'; renderReimb(); openDialog('dlgReimbList'); };
  $('#homeReimb').onclick = open;
  $('#btnHomeReimbAll').onclick = open;
}
// 首頁：本月固定收支（已入帳／未到期）
function renderHomeRecur() {
  const card = $('#homeRecurCard'); if (!card) return;
  const list = (state.recurring || []).filter(r => r.active !== false);
  if (!list.length || (state.homeHidden || []).includes('recur')) { card.hidden = true; return; }
  card.hidden = false;
  const today = todayISO(), ym = today.slice(0, 7), [y, m] = ym.split('-').map(Number), last = new Date(y, m, 0).getDate();
  const mo = (v) => state.hideBalance ? '✱✱✱' : '$' + fmt(v);
  const rows = list.map(r => ({ r, date: `${ym}-${String(Math.min(r.day || 1, last)).padStart(2, '0')}` })).sort((a, b) => a.date.localeCompare(b.date));
  $('#homeRecur').innerHTML = rows.map(({ r, date }) => `<div class="hc-line">
      <span class="hc-date">${m}/${Number(date.slice(8))}</span>
      <span class="hc-nm">${escapeHtml(r.name)}<small class="hc-st">${date <= today ? '已入帳' : '未到期'}</small></span>
      <span class="hc-amt ${r.type === 'income' ? 'inc' : 'exp'}">${r.type === 'income' ? '+' : '-'}${mo(r.amount)}</span>
    </div>`).join('');
  const open = () => { renderRecurring(); openDialog('dlgRecurList'); };
  $('#homeRecur').onclick = open; $('#btnHomeRecurAll').onclick = open;
}
// 首頁：進行中的信用卡分期
function renderHomeInst() {
  const card = $('#homeInstCard'); if (!card) return;
  const plans = instPlans().filter(p => p.left);
  if (!plans.length || (state.homeHidden || []).includes('inst')) { card.hidden = true; return; }
  card.hidden = false;
  const today = todayISO(), mo = (v) => state.hideBalance ? '✱✱✱' : '$' + fmt(v);
  $('#homeInst').innerHTML = plans.map(p => {
    const nt = p.list.filter(t => t.date > today).sort((x, y) => x.date.localeCompare(y.date))[0], next = nt && nt.date;
    return `<div class="hc-line">
      <span class="hc-date">${next ? next.slice(5).replace('-', '/') : '—'}</span>
      <span class="hc-nm">${escapeHtml(p.name)}<small class="hc-st">第 ${p.done}/${p.n} 期</small></span>
      <span class="hc-amt exp">${mo(nt ? nt.amount : p.per)}</span>
    </div>`;
  }).join('');
  const open = () => { renderInstallments(); openDialog('dlgInstList'); };
  $('#homeInst').onclick = open; $('#btnHomeInstAll').onclick = open;
}
function renderHomeBooks() {
  const card = $('#homeBooksCard'); if (!card) return;
  const list = (typeof books !== 'undefined' && cloudUser) ? books : [];
  if (!list.length || (state.homeHidden || []).includes('books')) { card.hidden = true; return; }
  card.hidden = false;
  $('#homeBooks').innerHTML = list.map(b => {
    let side;
    if (b.shared) {
      const m = sharedMonth(b);
      side = m.budget ? `<b class="${m.left < 0 ? 'exp' : ''}">$${fmt2(m.left)}</b><small>本月預算還剩</small>` : `<b>$${fmt2(m.spent)}</b><small>本月支出</small>`;
    } else {
      const me = myMemberId(b), v = me ? (bookBalances(b)[me] || 0) : 0;
      side = Math.abs(v) < 0.005 ? `<b class="muted">已結清</b><small>&nbsp;</small>` : `<b class="${v > 0 ? 'inc' : 'exp'}">$${fmt2(Math.abs(v))}</b><small>${v > 0 ? '應收' : '應付'}</small>`;
    }
    return `<div class="hb-row" data-hb="${b.id}">
      <span class="hb-ico">${iconHtml(null, b.emoji || '🏠')}</span>
      <span class="hb-nm">${escapeHtml(b.name)}<small>${b.shared ? '共享帳本' : '分帳'}${b.purpose ? '・' + escapeHtml(b.purpose) : ''}</small></span>
      <span class="hb-side">${side}</span>
    </div>`;
  }).join('');
  $$('#homeBooks [data-hb]').forEach(r => { r.onclick = () => { currentBookId = r.dataset.hb; bookTab = 'items'; switchView('shared'); }; });
  $('#btnHomeBooksAll').onclick = () => { currentBookId = null; switchView('shared'); };
}
function renderHome() {
  applyHomeParts();
  renderHomeCards();
  renderHomeReimb();
  renderHomeRecur();
  renderHomeInst();
  renderHomeLoans();
  renderHomeBooks();
  // 錢包 chips
  renderHomeWalletChips();

  // 問候語 + 日期
  const now = new Date();
  const h = now.getHours();
  const hello = h < 5 ? '夜深了' : h < 12 ? '早安' : h < 18 ? '午安' : '晚安';
  const nm = cloudUser && (cloudUser.name || cloudUser.email.split('@')[0]);
  const greet = nm ? `${hello}，${nm}` : `${hello}，今天也輕鬆記一筆`;
  $('#greetMain').textContent = greet;
  const WD = ['SUN','MON','TUE','WED','THU','FRI','SAT'];
  $('#heroDate').textContent = `${now.getFullYear()}.${String(now.getMonth()+1).padStart(2,'0')}.${String(now.getDate()).padStart(2,'0')}  ${WD[now.getDay()]}`;
  const wSel = state.wallets.find(x => x.id === currentWallet);
  const monthSpent = sumType(state.transactions.filter(t => monthOf(t.date) === todayISO().slice(0, 7)), 'expense');
  const totalBudget = state.monthlyBudget || state.wallets.reduce((s2, w) => s2 + walletBudget(w), 0);
  let heroLbl, heroVal;
  if (wSel) {
    if (walletBudget(wSel)) { heroLbl = `${wSel.name} · 本月還剩`; heroVal = walletBalance(wSel); }
    else { heroLbl = `${wSel.name} · 本月支出`; heroVal = walletSpent(wSel); }
  } else if (totalBudget) { heroLbl = '本月預算還剩'; heroVal = round2(totalBudget - monthSpent); }
  else { heroLbl = '帳戶總額'; heroVal = accountsMoney(); }
  $('#balanceLbl').textContent = heroLbl;

  // 今日
  const today = txInDay(todayISO());
  const tInc = sumType(today, 'income');
  const tExp = sumType(today, 'expense');
  $('#todayIncome').textContent = fmt(tInc);
  $('#todayExpense').textContent = fmt(tExp);

  // 餘額（含期初；選信用卡時顯示「本期未繳」）
  const isCard = false;
  const balance = heroVal;
  if (isCard) $('#balanceLbl').textContent = `${wSel.name} · 未繳金額`;
  const shown = isCard ? Math.max(0, -balance) : balance;
  const bEl = $('#balanceVal');
  if (state.hideBalance) {
    bEl.textContent = '✱ ✱ ✱ ✱';
    bEl.classList.add('hidden');
  } else {
    bEl.textContent = (shown < 0 ? '-$' : '$') + fmt(shown);
    bEl.classList.remove('hidden');
  }
  bEl.classList.toggle('over', !isCard && balance < 0);
  renderAccountsCard();

  // 月度
  const monthTx = txInMonth(currentMonth);
  const mInc = sumType(monthTx, 'income');
  const mExp = sumType(monthTx, 'expense');
  const mSave = mInc - mExp;
  $('#mIncome').textContent = fmt(mInc);
  $('#mExpense').textContent = fmt(mExp);
  $('#mSave').textContent = (mSave < 0 ? '-$' : '$') + fmt(mSave);

  const [y, m] = currentMonth.split('-').map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  $('#monthRange').textContent = `${m}/1 ~ ${m}/${lastDay}`;

  // 預算進度
  const wrap = $('#budgetWrap');
  if (state.monthlyBudget > 0) {
    wrap.style.display = 'block';
    const pct = Math.min(999, Math.round(mExp / state.monthlyBudget * 100));
    $('#budgetPct').textContent = pct + '%';
    const fill = $('#budgetFill');
    fill.style.width = Math.min(100, pct) + '%';
    fill.classList.toggle('danger', pct > 80);
  } else {
    wrap.style.display = 'none';
  }

  // 最近交易（前 5 筆，依錢包篩選）
  const recent = txAll().filter(t => t.date <= todayISO()).sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)).slice(0, 5);
  const list = $('#recentList');
  if (recent.length === 0) {
    list.innerHTML = `<div class="empty">
      <p>還沒有記錄</p>
      <small>到「月曆」按「支出」或「收入」記第一筆</small>
    </div>`;
  } else {
    list.innerHTML = recent.map(t => txItemHtml(t)).join('');
    list.querySelectorAll('.tx-item').forEach(el => {
      el.onclick = () => {
        const tx = state.transactions.find(x => x.id === el.dataset.id);
        if (tx) openEntryDialog(tx);
      };
    });
  }
}

function txItemHtml(t, opts = {}) {
  const md = t.date.slice(5).replace('-', '/');
  const sign = t.type === 'income' ? '+' : '-';
  const w = state.wallets.find(x => x.id === t.wallet);
  // 錢包名永遠顯示（讓使用者一眼就分得出哪個錢包）
  const a = t.account && (state.accounts || []).find(x => x.id === t.account);
  const walletPart = (w ? ` · <span class="tx-wallet">${escapeHtml(w.name)}</span>` : '') + (a ? ` <span class="tx-wallet acct">${acctIconHtml(a, 14)} ${escapeHtml(a.name)}</span>` : '');
  return `<div class="tx-item" data-id="${t.id}">
    <div class="tx-ico">${iconHtml(t.tag)}</div>
    <div class="tx-body">
      <div class="tx-title">${escapeHtml(t.note || t.tag)}</div>
      <div class="tx-meta">${md} · ${escapeHtml(t.tag)}${walletPart}</div>
    </div>
    ${t.reimb ? `<div class="tx-amount neutral">-$${fmt(t.amount)}<small class="tx-paid">${t.reimb.status === 'done' ? '已報銷' : '待報銷'}</small></div>`
      : t.link && typeof t.link.share === 'number' && t.link.share !== t.amount
      ? `<div class="tx-amount ${t.type}">${sign}$${fmt(t.link.share)}<small class="tx-paid">${t.link.owed ? '他人代墊' : '代墊 $' + fmt(t.amount)}</small></div>`
      : `<div class="tx-amount ${t.type}">${sign}$${fmt(t.amount)}</div>`}
  </div>`;
}

// 首頁上方：全部 + 3 個常用帳戶（可自訂），其他帳戶點「全部」挑
function pinnedWallets() {
  const ids = (state.pinnedWallets || []).filter(id => state.wallets.some(w => w.id === id));
  const list = ids.length ? ids.map(id => state.wallets.find(w => w.id === id)) : state.wallets.slice(0, 3);
  return list.slice(0, 3);
}
function renderHomeWalletChips() {
  const wrap = $('#homeWalletChips');
  if (!wrap) return;
  if (currentWallet !== 'all' && !state.wallets.some(w => w.id === currentWallet)) currentWallet = 'all';
  const pins = (state.homeHidden || []).includes('wallets') ? [] : pinnedWallets();
  const other = currentWallet !== 'all' && !pins.some(w => w.id === currentWallet) ? state.wallets.find(w => w.id === currentWallet) : null;
  wrap.innerHTML = '';
  const allBtn = document.createElement('button');
  allBtn.className = 'wallet-chip' + (currentWallet === 'all' || other ? ' active' : '');
  allBtn.textContent = (other ? other.name : '全部') + ' ▾';
  allBtn.onclick = () => { renderAccountsCard(); openDialog('dlgPickWallet'); };
  wrap.appendChild(allBtn);
  pins.forEach(w => {
    const btn = document.createElement('button');
    btn.className = 'wallet-chip' + (currentWallet === w.id ? ' active' : '');
    btn.textContent = w.name;
    btn.onclick = () => { currentWallet = w.id; renderHome(); };
    wrap.appendChild(btn);
  });
}

// ============================================
// === 日曆頁 render
// ============================================
function renderCalendar() {
  const [y, m] = currentMonth.split('-').map(Number);
  $('#btnCalMonthPicker').textContent = `${y}年${m}月`;

  const firstDay = new Date(y, m - 1, 1).getDay();   // 0 = 週日
  const lastDate = new Date(y, m, 0).getDate();
  const monthTx = txInMonth(currentMonth);

  // 每天的代表 emoji（出現次數最多的分類，只看支出）
  const dayMap = {};
  monthTx.filter(t => t.type === 'expense' && !isTransfer(t)).forEach(t => {
    const d = parseInt(t.date.slice(8));
    if (!dayMap[d]) dayMap[d] = {};
    dayMap[d][t.tag] = (dayMap[d][t.tag] || 0) + 1;
  });

  const grid = $('#calGrid');
  grid.innerHTML = '';

  // 補空格（前一個月尾）
  for (let i = 0; i < firstDay; i++) {
    const c = document.createElement('div');
    c.className = 'cal-day muted';
    grid.appendChild(c);
  }
  // 本月
  const todayStr = todayISO();
  for (let d = 1; d <= lastDate; d++) {
    const dateStr = `${y}-${String(m).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const c = document.createElement('div');
    c.className = 'cal-day';
    if (dateStr === todayStr) c.classList.add('today');
    if (dateStr === currentDay) c.classList.add('selected');
    const wdN = (firstDay + d - 1) % 7;
    if (wdN === 0) c.classList.add('sun'); if (wdN === 6) c.classList.add('sat');
    c.innerHTML = `<span>${d}</span>`;
    // 格子裡直接看到當天花多少／賺多少
    const dl = monthTx.filter(t => t.date === dateStr);
    const dE = sumType(dl, 'expense'), dI = sumType(dl, 'income');
    if (dE) c.innerHTML += `<span class="day-amt exp">-${fmtShort(dE)}</span>`;
    if (dI) c.innerHTML += `<span class="day-amt inc">+${fmtShort(dI)}</span>`;
    if (dE || dI) c.classList.add('has');
    c.onclick = () => { currentDay = dateStr; renderCalendar(); };
    grid.appendChild(c);
  }

  // 月總結（點了跳出整年報表）
  const mInc = sumType(monthTx, 'income'), mExp = sumType(monthTx, 'expense'), mBal = mInc - mExp;
  $('#calSum').innerHTML = `
    <button data-yr><small>收入</small><b class="inc">$${fmt(mInc)}</b></button>
    <button data-yr><small>支出</small><b class="exp">$${fmt(mExp)}</b></button>
    <button data-yr><small>結餘</small><b>${mBal < 0 ? '-$' : '$'}${fmt(Math.abs(mBal))}</b></button>`;
  $$('#calSum [data-yr]').forEach(b => { b.onclick = openYearReport; });
  $('#calRecPane').hidden = calPane !== 'rec';
  $('#calRepPane').hidden = calPane !== 'rep';
  $$('#calSwitch button').forEach(b => b.classList.toggle('active', b.dataset.p === calPane));
  if (calPane === 'rep') renderReports();

  // 當日明細
  const dayTx = txInDay(currentDay);
  const dayExp = sumType(dayTx, 'expense');
  const dayInc = sumType(dayTx, 'income');
  const wd = ['日','一','二','三','四','五','六'][new Date(currentDay + 'T00:00:00').getDay()];
  const md = currentDay.slice(5).replace('-', '/');
  $('#calDayLabel').textContent = `${md} (${wd}) 的支出`;
  $('#calDayTotal').textContent = '-$' + fmt(dayExp);

  const list = $('#calDayList');
  if (dayTx.length === 0) {
    list.innerHTML = `<div class="empty">
      <p>這天沒有記錄</p>
    </div>`;
  } else {
    list.innerHTML = dayTx.map(t => txItemHtml(t)).join('');
    list.querySelectorAll('.tx-item').forEach(el => {
      el.onclick = () => {
        const tx = state.transactions.find(x => x.id === el.dataset.id);
        if (tx) openEntryDialog(tx);
      };
    });
  }
}

// ============================================
// === 報表頁 render
// ============================================
function renderReportAccounts() {
  const el = $('#reportAccounts');
  if (!el) return;
  ensureAccounts();
  const hide = state.hideBalance;
  el.innerHTML = state.accounts.map(a => {
    const b = accountBalance(a), t = wType(a);
    let val = (b < 0 ? '-$' : '$') + fmt(b), cls = b < 0 ? 'neg' : '';
    if (a.type === 'card') { val = b < 0 ? `未繳 $${fmt(-b)}` : '已繳清'; cls = b < 0 ? 'neg' : 'muted'; }
    if (hide) { val = '✱✱✱'; cls = 'muted'; }
    return `<div class="acct-row" style="cursor:default">
      ${acctIconHtml(a, 34)}
      <span class="acct-nm">${escapeHtml(a.name)}<small>${t.name}</small></span>
      <span class="acct-val ${cls}">${val}</span>
    </div>`;
  }).join('');
}
let acctViewSel = null;
function renderAccountsView() {
  ensureAccounts();
  const hide = state.hideBalance;
  const bals = state.accounts.map(a => ({ a, b: accountBalance(a) }));
  const have = round2(bals.filter(x => x.a.type !== 'card').reduce((s, x) => s + x.b, 0));
  const owe = round2(bals.filter(x => x.a.type === 'card' && x.b < 0).reduce((s, x) => s - x.b, 0));
  const money = (v) => hide ? '✱✱✱' : (v < 0 ? '-$' : '$') + fmt(v);
  $('#btnAcctEye').innerHTML = hide
    ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18"/><path d="M10.6 6.1A10 10 0 0 1 12 6c5 0 9 6 9 6a17 17 0 0 1-3 3.6M6.6 7.6C4.4 9.1 3 12 3 12s4 6 9 6c1.6 0 3-.4 4.3-1"/><path d="M9.9 10a3 3 0 0 0 4.1 4.1"/></svg>'
    : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  $('#acctHero').innerHTML = `
    <div><small>帳戶總額</small><b>${money(have)}</b></div>
    <div><small>信用卡未繳</small><b class="${owe ? 'exp' : ''}">${money(owe)}</b></div>`;
  const rowHtml = ({ a, b }) => {
    const t = wType(a);
    let val = money(b), cls = b < 0 ? 'neg' : '';
    if (a.type === 'card') { val = hide ? '✱✱✱' : b < 0 ? `未繳 $${fmt(-b)}` : '已繳清'; cls = b < 0 ? 'neg' : 'muted'; }
    return `<div class="acct-row${acctViewSel === a.id ? ' on' : ''}" data-a="${a.id}">
      ${acctIconHtml(a, 36)}
      <span class="acct-nm">${escapeHtml(a.name)}<small>${a.type === 'card' ? cardSub(a, b, hide) : t.name}</small></span>
      <span class="acct-val ${cls}">${val}</span>
      ${a.type === 'card' && b < 0 ? `<button class="pay-card" data-pay="${a.id}">繳卡費</button>` : ''}
    </div>`;
  };
  // 依類型分組，每組標題右邊是小計
  $('#acctList').innerHTML = ACCT_GROUPS.map(([k, label]) => {
    const g = bals.filter(x => (x.a.type || 'cash') === k || (k === 'cash' && x.a.type === 'general'));
    if (!g.length) return '';
    const sum = round2(g.reduce((s2, x) => s2 + x.b, 0));
    const sumTxt = hide ? '✱✱✱' : k === 'card' ? (sum < 0 ? `未繳 $${fmt(-sum)}` : '已繳清') : money(sum);
    return `<div class="acct-group-title"><span>${label}</span><span>${sumTxt}</span></div>` + g.map(rowHtml).join('');
  }).join('');
  $$('#acctList [data-pay]').forEach(btn => { btn.onclick = (e) => {
    e.stopPropagation();
    const a = state.accounts.find(x => x.id === btn.dataset.pay);
    openTransferDialog({ to: a.id, amount: round2(-accountBalance(a)) });
  }; });
  $$('#acctList .acct-row').forEach(r => { r.onclick = () => { acctViewSel = acctViewSel === r.dataset.a ? null : r.dataset.a; renderAccountsView(); }; });
  renderInstallments(true);
  // 點某個帳戶 → 下面列它的記錄
  const sel = state.accounts.find(a => a.id === acctViewSel);
  const wrap = $('#acctTxWrap');
  if (!sel) { wrap.innerHTML = ''; return; }
  const list = state.transactions.filter(t => t.account === sel.id).sort((x, y) => y.date.localeCompare(x.date)).slice(0, 30);
  wrap.innerHTML = `<div class="card" style="margin:0 16px 12px">
    <div class="card-head"><div class="card-title" style="display:flex;align-items:center;gap:8px">${acctIconHtml(sel, 24)} ${escapeHtml(sel.name)} 的記錄</div><small class="muted">本月消費 <b class="exp">${hide ? '✱✱✱' : '$' + fmt(round2(state.transactions.filter(t => t.account === sel.id && t.type === 'expense' && !isTransfer(t) && t.date.startsWith(todayISO().slice(0, 7))).reduce((x, t) => x + t.amount, 0)))}</b></small></div>
    ${list.length ? `<div class="tx-card">${list.map(t => txItemHtml(t)).join('')}</div>` : `<div class="empty" style="padding:10px 0"><p>還沒有記錄</p></div>`}
  </div>`;
  wrap.querySelectorAll('.tx-item').forEach(el => {
    el.onclick = () => { const tx = state.transactions.find(t => t.id === el.dataset.id); if (tx) openEntryDialog(tx); };
  });
}
function renderReports() {
  const [y, m] = currentMonth.split('-').map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  $('#reportRange').textContent = `${y}年${m}月 (${m}/1 ~ ${m}/${lastDay})`;

  const monthTx = txInMonth(currentMonth);
  const inc = sumType(monthTx, 'income');
  const exp = sumType(monthTx, 'expense');
  $('#rIncome').textContent = fmt(inc);
  $('#rExpense').textContent = fmt(exp);
  $('#rSave').textContent = (inc - exp < 0 ? '-$' : '$') + fmt(inc - exp);

  // === Donut: 支出分類比例 ===
  renderDonut(monthTx.filter(t => t.type === 'expense' && !isTransfer(t)));
  renderBalanceSheet();
  renderCatStats(monthTx);
  renderCardStats();

  // === Bar chart: 過去 6 個月支出趨勢 ===
  renderBarChart();
}

function renderDonut(expTx) {
  const svg = $('#donutSvg');
  const legend = $('#donutLegend');
  const totalEl = $('#donutTotal');
  const total = expTx.reduce((s, t) => s + statAmt(t), 0);
  totalEl.textContent = '$' + fmt(total);

  if (total === 0) {
    svg.innerHTML = `<circle cx="50" cy="50" r="40" fill="none" stroke="#EFEFEB" stroke-width="14"/>`;
    legend.innerHTML = `<div style="text-align:center;width:100%;padding:14px 0;color:var(--ink-mute);font-size:13px;font-weight:600">本月還沒有支出</div>`;
    return;
  }

  const sums = {};
  expTx.forEach(t => { sums[t.tag] = (sums[t.tag] || 0) + statAmt(t); });
  const items = Object.entries(sums).sort((a, b) => b[1] - a[1]);

  const cx = 50, cy = 50, r = 40, stroke = 14;
  let acc = 0;
  let svgPaths = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#EFEFEB" stroke-width="${stroke}"/>`;
  let legendHtml = '';
  items.forEach(([tag, amt], i) => {
    const pct = amt / total;
    const color = DONUT_COLORS[i % DONUT_COLORS.length];
    const dash = pct * 2 * Math.PI * r;
    const gap = 2 * Math.PI * r - dash;
    svgPaths += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-dasharray="${dash} ${gap}" stroke-dashoffset="${-acc}" transform="rotate(-90 ${cx} ${cy})"/>`;
    acc += dash;
    const pctNum = Math.round(pct * 100);
    legendHtml += `<div class="donut-legend-item">
      <span class="donut-legend-dot" style="background:${color}"></span>
      <span class="donut-legend-name">${escapeHtml(tag)}</span>
      <span class="donut-legend-pct">${pctNum}%</span>
      <span class="donut-legend-amt">$${fmt(amt)}</span>
    </div>`;
  });
  svg.innerHTML = svgPaths;
  legend.innerHTML = legendHtml;
}

function renderBarChart() {
  const wrap = $('#barChart');
  // 計算過去 6 個月（含本月）每月支出
  const months = [];
  const [y, m] = currentMonth.split('-').map(Number);
  for (let i = 5; i >= 0; i--) {
    const d = new Date(y, m - 1 - i, 1);
    months.push({
      label: `${d.getMonth() + 1}月`,
      ym: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2,'0')}`,
    });
  }
  const data = months.map(M => ({
    ...M,
    amt: state.transactions
      .filter(t => t.type === 'expense' && !isTransfer(t) && monthOf(t.date) === M.ym)
      .reduce((s, t) => s + statAmt(t), 0),
  }));
  const max = Math.max(1, ...data.map(d => d.amt));
  const peakIdx = data.findIndex(d => d.amt === max && d.amt > 0);

  wrap.innerHTML = data.map((d, i) => {
    const h = (d.amt / max) * 100;
    const isPeak = i === peakIdx && d.amt > 0;
    return `<div class="bar-col${isPeak ? ' peak' : ''}">
      <div class="bar" style="height:${h}%">
        ${isPeak ? `<span class="bar-amt">$${fmt(d.amt)}</span>` : ''}
      </div>
      <div class="bar-lbl">${d.label}</div>
    </div>`;
  }).join('');
}

// ============================================
// === 我的頁 render
// ============================================
function renderProfile() {
  renderAccountCard();
  refreshBackupStatus();
  const rp = reimbPending();
  $('#reimbSummary').textContent = rp.length ? `待報銷 ${rp.length} 筆 $${fmt(round2(rp.reduce((x, t) => x + t.amount, 0)))}` : '尚無待報銷';
  const ip = instPlans().filter(p => p.left);
  $('#instSummary').textContent = ip.length ? `進行中 ${ip.length} 組` : '尚無分期';
  const rc = (state.recurring || []).filter(r => r.active !== false);
  $('#recurSummary').textContent = rc.length ? `${rc.length} 項` : '尚未設定';
  $('#walletSummary').textContent = state.wallets.map(w => w.name).join('、');
  $('#catSummary').textContent = `支出 ${tagsFor('expense').filter(t => t !== '轉帳').length} 個・收入 ${tagsFor('income').length} 個`;
  renderHomeToggles();
  $('#budgetSummary').textContent = state.monthlyBudget > 0
    ? `每月 $${fmt(state.monthlyBudget)}`
    : '尚未設定';
  // 借貸摘要
  const active = allLoans().filter(l => !loanIsClosed(l));
  if (active.length === 0) {
    $('#loanSummary').textContent = '尚無進行中借貸';
  } else {
    const lent = active.filter(l => l.direction === 'lend').reduce((s, l) => s + loanRemaining(l), 0);
    const borrowed = active.filter(l => l.direction === 'borrow').reduce((s, l) => s + loanRemaining(l), 0);
    const parts = [];
    if (lent > 0) parts.push(`借出 $${fmt(lent)}`);
    if (borrowed > 0) parts.push(`借入 $${fmt(borrowed)}`);
    $('#loanSummary').textContent = parts.join(' · ') || `${active.length} 筆進行中`;
  }
}

// 錢包編輯：「我的」頁和首頁 ✎ 對話框共用；離開欄位才存
function renderWalletEditor(sel = walletEditTarget) {
  walletEditTarget = sel;
  renderListEditor(sel, 'wallet');
}
// 錢包（用途）與付款方式（帳戶）共用的編輯清單
function renderListEditor(sel, kind) {
  const isAcct = kind === 'account';
  if (isAcct) ensureAccounts();
  const list = isAcct ? state.accounts : state.wallets;
  const field = isAcct ? 'account' : 'wallet';
  const again = () => { renderListEditor(sel, kind); if (currentView === 'home') renderHome(); if (currentView === 'calendar') renderCalendar(); };
  const we = $(sel);
  if (!we) return;
  we.innerHTML = '';
  list.forEach((w, idx) => {
    const row = document.createElement('div');
    row.className = 'wallet-edit-row acct';
    const canDelete = list.length > 1;
    const card = isAcct && w.type === 'card';
    const op = Number(w.opening) || 0;
    row.innerHTML = `
      <div class="acct-line">
        ${isAcct ? `<select class="acct-type">${WALLET_TYPES.filter(t => t.k !== 'general').map(t => `<option value="${t.k}" ${wType(w).k === t.k ? 'selected' : ''}>${t.ico} ${t.name}</option>`).join('')}</select>` : `<span class="acct-ico" style="width:30px;height:30px">👛</span>`}
        <input class="acct-name" type="text" value="${escapeHtml(w.name)}" maxlength="16" />
        ${isAcct ? '' : `<button class="pin-btn${pinnedWallets().some(x => x.id === w.id) ? ' on' : ''}" title="首頁顯示">★</button>`}
        <button class="del-btn" ${canDelete ? '' : 'disabled style="opacity:0.3"'}>×</button>
      </div>
      ${isAcct ? `<div class="acct-line sub">
        <span>${card ? '目前未繳' : '期初餘額'}</span>
        <input class="acct-open" type="number" inputmode="decimal" value="${op ? (card ? -op : op) : ''}" placeholder="0" />
      </div>` : ''}
    `;
    const inp = row.querySelector('.acct-name');
    const tsel = row.querySelector('.acct-type');
    const opIn = row.querySelector('.acct-open');
    const del = row.querySelector('.del-btn');
    const pin = row.querySelector('.pin-btn');
    if (pin) pin.onclick = () => {
      let pins = pinnedWallets().map(x => x.id);
      if (pins.includes(w.id)) pins = pins.filter(id => id !== w.id);
      else if (pins.length >= 3) { toast('首頁最多放 3 個，先取消一個 ★'); return; }
      else pins.push(w.id);
      state.pinnedWallets = pins.length ? pins : [w.id];
      saveData(); again();
    };
    inp.onchange = () => { list[idx].name = inp.value.trim() || `${isAcct ? '帳戶' : '錢包'} ${idx + 1}`; saveData(); again(); };
    if (tsel) tsel.onchange = () => {
      const wasCard = list[idx].type === 'card';
      list[idx].type = tsel.value;
      // 切換成 / 不再是信用卡：期初金額正負號跟著換（未繳 $500 = 期初 −500）
      if (wasCard !== (tsel.value === 'card') && list[idx].opening) list[idx].opening = -list[idx].opening;
      saveData(); again();
    };
    if (opIn) opIn.onchange = () => {
      const v = parseFloat(opIn.value) || 0;
      if (!isAcct) { state.walletBudgets = { ...(state.walletBudgets || {}), [w.id]: Math.max(0, Math.round(v)) }; saveData(); again(); return; }
      list[idx].opening = card ? -Math.abs(v) : v;
      saveData(); again();
    };
    if (canDelete) {
      del.onclick = () => {
        const used = state.transactions.filter(t => t[field] === w.id).length;
        if (isAcct) {
          if (!confirm(used ? `刪除付款方式「${w.name}」？那 ${used} 筆記錄會保留，只是變成沒有付款方式。` : `刪除「${w.name}」？`)) return;
          state.transactions.forEach(t => { if (t.account === w.id) delete t.account; });
        } else {
          if (used && w.name === '未分類') { toast('「未分類」還有紀錄，無法刪除'); return; }
          if (!confirm(used > 0 ? `確定刪除「${w.name}」？此錢包的 ${used} 筆紀錄將移至「未分類」。` : `確定刪除「${w.name}」？`)) return;
          if (used) {
            let un = state.wallets.find(x => x.name === '未分類' && x.id !== w.id);
            if (!un) { un = { id: 'w_' + uid(), name: '未分類' }; state.wallets.push(un); }
            state.transactions.forEach(t => { if (t.wallet === w.id) t.wallet = un.id; });
            (state.recurring || []).forEach(r => { if (r.wallet === w.id) r.wallet = un.id; });
          }
          if (currentWallet === w.id) currentWallet = 'all';
        }
        list.splice(idx, 1);
        saveData(); again();
      };
    }
    we.appendChild(row);
  });
  const addRow = document.createElement('div');
  addRow.className = 'wallet-edit-row';
  addRow.innerHTML = `
    <span style="font-size:18px;width:32px;text-align:center;color:var(--blue);font-weight:700">＋</span>
    <input type="text" placeholder="${isAcct ? '新增付款方式（例如：國泰信用卡、LINE Pay）' : '新增錢包（例如：旅遊基金）'}" maxlength="16" />
    <button class="del-btn add">＋</button>
  `;
  const ainp = addRow.querySelector('input');
  const btn = addRow.querySelector('.del-btn');
  btn.onclick = () => {
    const v = ainp.value.trim();
    if (!v) return;
    if (list.length >= 20) { toast('最多 20 個'); return; }
    if (isAcct) {
      // 依名稱猜類型，猜錯可以自己改
      const guess = /卡|card|visa|master|jcb/i.test(v) ? 'card'
        : /pay|街口|悠遊|ipass|一卡通|全支付|money|錢包/i.test(v) ? 'epay'
        : /現金/.test(v) ? 'cash' : 'bank';
      list.push({ id: 'a' + uid(), name: v, type: guess, opening: 0 });
    } else {
      list.push({ id: 'w' + uid(), name: v });
    }
    saveData();
    ainp.value = '';
    again();
  };
  ainp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); btn.click(); } };
  we.appendChild(addRow);
}

// 支出、收入各用一組分類
const DEFAULT_INCOME_TAGS = ['薪水', '獎金', '回饋', '投資', '股息', '租金', '紅包', '其他'];
function tagsFor(type) {
  if (type !== 'income') return state.tags;
  if (!Array.isArray(state.incomeTags) || !state.incomeTags.length) state.incomeTags = DEFAULT_INCOME_TAGS.slice();
  return state.incomeTags;
}
let tagEditType = 'expense', tagEditMode = false;
function renderTagEditor() {
  const te = $('#tagEdit');
  const tags = tagsFor(tagEditType);
  te.innerHTML = `<div class="tg-top"><div class="seg"><button data-t="expense" class="${tagEditType === 'expense' ? 'active' : ''}">支出</button><button data-t="income" class="${tagEditType === 'income' ? 'active' : ''}">收入</button></div>
      <button class="tg-edit ${tagEditMode ? 'on' : ''}" id="btnTagMode">${tagEditMode ? '完成' : '編輯'}</button></div>
    <div class="tg-grid">${tags.filter(t => t !== '轉帳').map(t => `<button class="tg-cell" data-tg="${escapeHtml(t)}">${tagEditMode ? '<i class="tg-x" data-del="1">×</i>' : ''}<span class="tg-ico">${iconHtml(t)}</span><span class="tg-nm">${escapeHtml(t)}</span></button>`).join('')}
      <button class="tg-cell add" id="btnTagAdd"><span class="tg-ico">＋</span><span class="tg-nm">新增</span></button></div>`;
  te.querySelectorAll('.seg button').forEach(b => { b.onclick = () => { tagEditType = b.dataset.t; renderTagEditor(); }; });
  $('#btnTagMode').onclick = () => { tagEditMode = !tagEditMode; renderTagEditor(); };
  $('#btnTagAdd').onclick = () => openNewTagDialog('settings');
  te.querySelectorAll('[data-tg]').forEach(c => {
    c.onclick = (e) => {
      const tag = c.dataset.tg;
      if (tagEditMode && e.target.closest('[data-del]')) { deleteTag(tag); return; }
      if (tagEditMode) openEmojiPicker(tag); else openTagTx(tag);
    };
  });
}
function deleteTag(tag) {
  const tags = tagsFor(tagEditType);
  if (!confirm(`刪除分類「${tag}」？已使用此分類的紀錄改為「其他」`)) return;
  tags.splice(tags.indexOf(tag), 1);
  state.transactions.forEach(t => { if (t.tag === tag && (t.type === 'income') === (tagEditType === 'income')) t.tag = '其他'; });
  saveData(); renderTagEditor();
}
function renameTag(old, name) {
  const tags = tagsFor(tagEditType);
  if (!name || name === old) return true;
  if (tags.includes(name)) { toast('已有同名分類'); return false; }
  tags[tags.indexOf(old)] = name;
  state.transactions.forEach(t => { if (t.tag === old && (t.type === 'income') === (tagEditType === 'income')) t.tag = name; });
  if (state.tagEmojis[old]) { state.tagEmojis[name] = state.tagEmojis[old]; delete state.tagEmojis[old]; }
  if (state.catBudgets && state.catBudgets[old] !== undefined) { state.catBudgets[name] = state.catBudgets[old]; delete state.catBudgets[old]; }
  return true;
}
function openTagTx(tag) {
  const list = state.transactions.filter(t => t.tag === tag && (t.type === 'income') === (tagEditType === 'income')).sort((a, b) => b.date.localeCompare(a.date));
  const ym = todayISO().slice(0, 7);
  const m = round2(list.filter(t => t.date.startsWith(ym)).reduce((s2, t) => s2 + statAmt(t), 0));
  $('#tagTxTitle').textContent = tag;
  $('#tagTxBody').innerHTML = `<div class="tg-sum">本月 <b class="${tagEditType === 'income' ? 'inc' : 'exp'}">$${fmt(m)}</b>・共 ${list.length} 筆</div>
    ${list.length ? `<div class="tx-card">${list.slice(0, 100).map(t => txItemHtml(t)).join('')}</div>` : '<div class="bs-empty">尚無紀錄</div>'}`;
  $$('#tagTxBody .tx-item').forEach(el => { el.onclick = () => { const tx = state.transactions.find(t => t.id === el.dataset.id); if (tx) { closeDialog('dlgTagTx'); openEntryDialog(tx); } }; });
  openDialog('dlgTagTx');
}

// ============================================
// === Dialog 控制
// ============================================
function openDialog(id) { $('#' + id).classList.add('show'); }
function closeDialog(id) { $('#' + id).classList.remove('show'); }

// === 新增/編輯 紀錄 ===
function openEntryDialog(tx = null, type = 'expense', date = null) {
  editingId = tx ? tx.id : null;
  entryType = tx ? tx.type : type;
  selectedTag = tx ? tx.tag : (tagsFor(entryType)[0] || '其他');
  entryWallet = tx ? (tx.wallet || '') : '';   // 新增時不預選錢包，沒選＝不指定
  entryAccount = tx ? (tx.account || '') : defaultAccount();
  entryDate = tx ? tx.date : (date || todayISO());
  entryReimb = !!(tx && tx.reimb);
  $('#entryReimb').checked = entryReimb;
  calcExpr = tx ? String(tx.amount) : '';
  calcVisible = false;

  $('#entryTitle').textContent = tx ? '編輯記錄' : '新增記錄';
  $('#btnDelete').hidden = !tx;
  $('#inNote').value = tx ? (tx.note || '') : '';
  $('#noteCount').textContent = ($('#inNote').value.length) + '/50';
  $('#inDate').value = entryDate;
  renderEntryDate();

  $$('#typeToggle button').forEach(b => {
    b.classList.toggle('active', b.dataset.type === entryType);
  });

  renderTagGrid();
  renderEntryWalletChips();
  renderCalcDisplay();

  openDialog('dlgEntry');
}

function renderTagGrid() {
  const grid = $('#tagGrid');
  grid.innerHTML = '';
  const list = tagsFor(entryType).slice();
  if (selectedTag && !list.includes(selectedTag)) list.unshift(selectedTag);  // 舊記錄用了另一組的分類
  list.forEach(tag => {
    const cell = document.createElement('button');
    cell.className = 'cat-cell' + (selectedTag === tag ? ' selected ' + entryType : '');
    cell.innerHTML = `<span class="ico">${iconHtml(tag)}</span><span class="lbl">${escapeHtml(tag)}</span>`;
    cell.onclick = () => { selectedTag = tag; renderTagGrid(); renderCalcDisplay(); };
    grid.appendChild(cell);
  });
  const add = document.createElement('button');
  add.className = 'cat-cell add';
  add.innerHTML = `<span class="ico">＋</span><span class="lbl">新增</span>`;
  add.onclick = () => openNewTagDialog('grid');
  grid.appendChild(add);
}

function renderEntryWalletChips() {
  const wrap = $('#entryWalletChips');
  wrap.innerHTML = '';
  ensureAccounts();
  $('#entryAcctLabel').textContent = entryType === 'income' ? '存入帳戶' : '付款帳戶';
  // 收入不算進錢包，記收入時不用選錢包
  $('#entryWalletLabel').hidden = wrap.hidden = entryType === 'income';
  const aw = $('#entryAcctChips');
  aw.innerHTML = '';
  state.accounts.forEach(a => {
    const c = document.createElement('button');
    c.className = 'wallet-chip' + (entryAccount === a.id ? ' active' : '');
    c.innerHTML = `${acctIconHtml(a, 20)} ${escapeHtml(a.name)}`;
    c.classList.add('with-ico');
    c.onclick = () => { entryAccount = a.id; renderEntryWalletChips(); };
    aw.appendChild(c);
  });
  const add = document.createElement('button');
  add.className = 'wallet-chip';
  add.textContent = '＋';
  add.onclick = () => openAcctForm(null, null);
  aw.appendChild(add);
  state.wallets.forEach(w => {
    const c = document.createElement('button');
    c.className = 'wallet-chip' + (entryWallet === w.id ? ' active' : '');
    c.textContent = w.name;
    c.onclick = () => { entryWallet = entryWallet === w.id ? '' : w.id; renderEntryWalletChips(); };   // 再點一次取消
    wrap.appendChild(c);
  });
}

function renderEntryDate() {
  const d = entryDate || todayISO();
  $('#inDate').value = d;
  const dt = new Date(d + 'T00:00:00');
  const wd = '日一二三四五六'[dt.getDay()];
  const diff = Math.round((new Date(todayISO() + 'T00:00:00') - dt) / 86400000);
  const pre = diff === 0 ? '今天 ' : diff === 1 ? '昨天 ' : diff === -1 ? '明天 ' : '';
  $('#entryDateLbl').textContent = `${pre}${d.replace(/-/g, '/')}（${wd}）`;
}
function renderCalcDisplay() {
  const v = evalCalc(calcExpr);
  const ico = $('#entryTagIco'); if (ico) ico.innerHTML = iconHtml(selectedTag || '其他');
  const el = $('#calcDisplay');
  el.classList.remove('income', 'expense');
  el.classList.add(entryType);
  const ok = $('#btnSave'); if (ok) ok.textContent = calcHasOp() ? '=' : 'OK';   // 有算式先按＝算出答案
  el.textContent = '$' + (calcExpr ? calcExpr.replace(/\*/g, '×').replace(/\//g, '÷').replace(/-/g, '−') : fmt(v));
}

const calcHasOp = () => /\d[+\-*\/]\d/.test(calcExpr);
function evalCalc(expr) {
  if (!expr) return 0;
  if (!/^[0-9+\-*\/.]+$/.test(expr)) return 0;
  try {
    let e = expr.replace(/[+\-*\/.]+$/, '');
    if (!e) return 0;
    const v = Number(Function('"use strict"; return (' + e + ')')());
    return isFinite(v) ? Math.round(v * 100) / 100 : 0;   // 除以 0 當 0；四捨五入到小數 2 位
  } catch { return 0; }
}

function calcKey(k) {
  if (k === 'AC') calcExpr = '';
  else if (k === 'DEL') calcExpr = calcExpr.slice(0, -1);
  else if (k === '+' || k === '-' || k === '*' || k === '/') {
    if (!calcExpr) return;
    if (/[+\-*\/]$/.test(calcExpr)) calcExpr = calcExpr.slice(0, -1) + k;   // 連按運算鍵＝換成新的
    else calcExpr += k;
  }
  else if (k === '.') {
    const seg = calcExpr.split(/[+\-*\/]/).pop();
    if (!seg.includes('.')) calcExpr += (seg ? '.' : '0.');
  }
  else calcExpr += k;
  renderCalcDisplay();
}

function saveEntry() {
  const amount = evalCalc(calcExpr) || parseFloat(calcExpr) || 0;
  if (!amount || amount <= 0) { toast('請輸入金額'); return; }
  const data = {
    id: editingId || uid(),
    wallet: entryWallet,
    ...(entryAccount ? { account: entryAccount } : {}),
    type: entryType,
    amount,
    tag: selectedTag || '其他',
    note: $('#inNote').value.trim(),
    date: entryDate || $('#inDate').value || todayISO(),
  };
  if (entryType === 'expense' && $('#entryReimb').checked) {
    const old = editingId && state.transactions.find(t => t.id === editingId);
    data.reimb = (old && old.reimb) || { status: 'pending' };
  }
  if (editingId) {
    const i = state.transactions.findIndex(t => t.id === editingId);
    if (i >= 0) {
      const o = state.transactions[i], partner = transferPartner(o);
      state.transactions[i] = o.link ? { ...o, ...data } : data;
      if (!data.reimb) delete state.transactions[i].reimb;
      if (o.pair) state.transactions[i].pair = o.pair;
      if (partner) { partner.amount = data.amount; partner.date = data.date; }
    }
  } else {
    state.transactions.push(data);
  }
  if (entryAccount) localStorage.setItem(LAST_ACCT_KEY, entryAccount);
  saveData();
  closeDialog('dlgEntry');
  toast(editingId ? '已更新' : '已記錄 ✓');
  if (currentView === 'home') renderHome();
  else if (currentView === 'calendar') renderCalendar();
  else if (currentView === 'budget') renderBudget();
  else if (currentView === 'accounts') renderAccountsView();
}

function transferPartner(t) {
  if (!t || t.tag !== '轉帳') return null;
  if (t.pair) return state.transactions.find(x => x.pair === t.pair && x.id !== t.id) || null;
  if (t.link || t.reimbIn) return null;
  const want = t.type === 'expense' ? 'income' : 'expense';
  const nameOf = (x) => { const a = state.accounts.find(y => y.id === x.account) || state.wallets.find(y => y.id === x.wallet); return a ? a.name : null; };
  const c = state.transactions.filter(x => x.id !== t.id && x.tag === '轉帳' && !x.pair && !x.link && !x.reimbIn && x.type === want && x.date === t.date && Math.abs(x.amount - t.amount) < 0.005);
  const named = c.filter(x => {
    const out = t.type === 'expense' ? t : x, inn = t.type === 'expense' ? x : t;
    return out.note === `轉到 ${nameOf(inn)}` || inn.note === `從 ${nameOf(out)}`;
  });
  const pick = named.length ? named : c;
  return pick.length === 1 ? pick[0] : null;
}
function deleteEntry() {
  if (!editingId) return;
  const gone = state.transactions.find(t => t.id === editingId);
  const partner = transferPartner(gone);
  if (!confirm(partner ? '確定要刪除這筆轉帳？轉出與轉入兩筆紀錄會一起刪除。' : '確定要刪除這筆紀錄？')) return;
  if (gone && gone.rec) { const r = (state.recurring || []).find(x => x.id === gone.rec); if (r) { r.skip = r.skip || []; r.skip.push(gone.date.slice(0, 7)); } }
  if (gone && gone.reimbIn) state.transactions.forEach(t => { if (gone.reimbIn.includes(t.id) && t.reimb) t.reimb = { status: 'pending' }; });
  state.transactions = state.transactions.filter(t => t.id !== editingId && !(partner && t.id === partner.id));
  saveData();
  closeDialog('dlgEntry');
  toast('已刪除');
  if (currentView === 'home') renderHome();
  else if (currentView === 'calendar') renderCalendar();
  else if (currentView === 'budget') renderBudget();
}

// === 新增分類 + Emoji picker ===
let _editingTagName = null;
function openNewTagDialog(source) {
  pickerSource = source;
  _editingTagName = null;
  pickedEmoji = '📌';
  pickerCatIdx = 0;
  $('#newTagName').value = '';
  $('#newTagName').disabled = false;
  $$('.dialog-head .title')[1] && ($$('.dialog-head .title')[1].textContent = '新增分類');
  $('#btnNewTagSave').textContent = '建立分類';
  renderEmojiCatTabs();
  renderEmojiGrid();
  openDialog('dlgNewTag');
  setTimeout(() => $('#newTagName').focus(), 60);
}
function openEmojiPicker(tag) {
  pickerSource = 'editTag';
  _editingTagName = tag;
  pickedEmoji = state.tagEmojis[tag] || DEFAULT_TAG_EMOJI[tag] || '📌';
  pickerCatIdx = 0;
  $('#newTagName').value = tag;
  $('#newTagName').disabled = false;
  $('#btnNewTagSave').textContent = '儲存';
  renderEmojiCatTabs();
  renderEmojiGrid();
  openDialog('dlgNewTag');
}
function renderEmojiCatTabs() {
  const wrap = $('#emojiCatTabs');
  wrap.innerHTML = '';
  EMOJI_GROUPS.forEach((g, idx) => {
    const btn = document.createElement('button');
    btn.className = 'emoji-cat-tab' + (pickerCatIdx === idx ? ' active' : '');
    btn.textContent = g.name;
    btn.onclick = () => { pickerCatIdx = idx; renderEmojiCatTabs(); renderEmojiGrid(); };
    wrap.appendChild(btn);
  });
}
function renderEmojiGrid() {
  const grid = $('#emojiGrid');
  grid.innerHTML = '';
  EMOJI_GROUPS[pickerCatIdx].items.forEach(emoji => {
    const cell = document.createElement('button');
    cell.type = 'button';
    cell.className = 'emoji-cell' + (pickedEmoji === emoji ? ' selected' : '');
    cell.innerHTML = iconHtml(null, emoji);
    cell.onclick = () => { pickedEmoji = emoji; renderEmojiGrid(); };
    grid.appendChild(cell);
  });
}
function saveNewTag() {
  if (pickerSource === 'editTag' && _editingTagName) {
    const nm = $('#newTagName').value.trim().slice(0, 6);
    if (!renameTag(_editingTagName, nm)) return;
    state.tagEmojis[nm || _editingTagName] = pickedEmoji;
    saveData();
    closeDialog('dlgNewTag');
    toast('已更新');
    renderTagEditor();
    if (currentView === 'home') renderHome();
    return;
  }
  const name = $('#newTagName').value.trim().slice(0, 6);
  if (!name) { toast('請輸入分類名稱'); return; }
  const tl = tagsFor(pickerSource === 'grid' ? entryType : tagEditType);
  if (tl.includes(name)) {
    state.tagEmojis[name] = pickedEmoji;
    selectedTag = name;
  } else {
    tl.push(name);
    state.tagEmojis[name] = pickedEmoji;
    selectedTag = name;
  }
  saveData();
  closeDialog('dlgNewTag');
  toast('已新增分類');
  if (pickerSource === 'grid') renderTagGrid();
  else renderTagEditor();
}

// === 月份選擇 ===
function openMonthPicker() {
  const months = new Set([currentMonth, todayISO().slice(0, 7)]);
  state.transactions.forEach(t => months.add(monthOf(t.date)));
  const arr = [...months].sort().reverse();
  const list = $('#monthList');
  list.innerHTML = '';
  arr.forEach(ym => {
    const cell = document.createElement('button');
    cell.className = 'month-cell' + (ym === currentMonth ? ' active' : '');
    const [y, m] = ym.split('-');
    cell.innerHTML = `${y}年${parseInt(m)}月<small>${ym}</small>`;
    cell.onclick = () => {
      currentMonth = ym;
      closeDialog('dlgMonth');
      if (currentView === 'home') renderHome();
      else if (currentView === 'calendar') renderCalendar();
      else if (currentView === 'budget') renderBudget();
    };
    list.appendChild(cell);
  });
  openDialog('dlgMonth');
}

// === 預算 ===
let calPane = 'rec', bgPane = 'budget';
// === 整年報表（月／年）===
let yrMode = 'month', yrYear = new Date().getFullYear();
function openYearReport() {
  yrYear = Number(currentMonth.slice(0, 4));
  renderYearReport();
  openDialog('dlgYear');
}
function renderYearReport() {
  $$('#yrMode button').forEach(b => b.classList.toggle('active', b.dataset.m === yrMode));
  $('#yrPick').style.visibility = yrMode === 'month' ? 'visible' : 'hidden';
  $('#yrLbl').textContent = yrYear;
  const pool = state.transactions.filter(inWallet);
  const money = (v) => (v < 0 ? '-$' : '$') + fmt(Math.abs(v));
  let rows = [];
  if (yrMode === 'month') {
    const now = todayISO().slice(0, 7);
    for (let m = 12; m >= 1; m--) {
      const ym = `${yrYear}-${String(m).padStart(2, '0')}`;
      if (ym > now && yrYear >= new Date().getFullYear()) continue;
      const list = pool.filter(t => monthOf(t.date) === ym);
      rows.push({ key: ym, label: `${m} 月`, inc: sumType(list, 'income'), exp: sumType(list, 'expense') });
    }
  } else {
    const years = [...new Set(pool.map(t => Number(t.date.slice(0, 4))))];
    years.push(new Date().getFullYear());
    const lo = Math.min(...years), hi = Math.max(...years);
    for (let y = hi; y >= lo; y--) {
      const list = pool.filter(t => t.date.startsWith(y + '-'));
      rows.push({ key: String(y), label: `${y}`, inc: sumType(list, 'income'), exp: sumType(list, 'expense') });
    }
  }
  const tInc = rows.reduce((a, r) => a + r.inc, 0), tExp = rows.reduce((a, r) => a + r.exp, 0);
  const n = Math.max(1, rows.length);
  $('#yrBody').innerHTML = `
    <div class="yr-hero"><small>${yrMode === 'month' ? yrYear + ' 年結餘' : '全部結餘'}</small><b>${money(tInc - tExp)}</b>
      <div><span>收入 ${money(tInc)}</span><span>支出 ${money(tExp)}</span></div></div>
    <table class="yr-table"><thead><tr><th>${yrMode === 'month' ? '月' : '年'}</th><th>收入</th><th>支出</th><th>結餘</th></tr></thead><tbody>
    ${rows.map(r => `<tr data-k="${r.key}"><td>${r.label}</td><td class="inc">${money(r.inc)}</td><td class="exp">${money(r.exp)}</td><td class="${r.inc - r.exp < 0 ? 'exp' : ''}">${money(r.inc - r.exp)}</td></tr>`).join('')}
    <tr class="avg"><td>平均</td><td>${money(Math.round(tInc / n))}</td><td>${money(Math.round(tExp / n))}</td><td>${money(Math.round((tInc - tExp) / n))}</td></tr>
    </tbody></table>`;
  $$('#yrBody tr[data-k]').forEach(tr => {
    tr.onclick = () => {
      if (yrMode === 'year') { yrYear = Number(tr.dataset.k); yrMode = 'month'; renderYearReport(); return; }
      currentMonth = tr.dataset.k; currentDay = currentMonth + '-01';
      closeDialog('dlgYear'); renderCalendar();
    };
  });
}

// === 預算頁：月預算 + 分類預算 + 存錢計畫 ===
function shiftMonth(ym, n) { const [y, m] = ym.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; }
function goalSaved(g) { return (g.deposits || []).reduce((a, d) => a + d.amount, 0); }
function renderBudget() {
  const [y, m] = currentMonth.split('-').map(Number);
  $('#bgMonthLbl').textContent = `${y}年${m}月`;
  $('#bgMonthLbl').parentElement.style.display = bgPane === 'budget' ? '' : 'none';
  $$('#bgSwitch button').forEach(b => b.classList.toggle('active', b.dataset.p === bgPane));
  const root = $('#budgetRoot');
  const money = (v) => (v < 0 ? '-$' : '$') + fmt(Math.abs(v));
  if (bgPane === 'goal') {
    const goals = state.savingGoals || [];
    if (!goals.length) {
      root.innerHTML = `<div class="bg-empty"><div class="big">🐷</div><p>還沒有存錢計畫</p><button class="btn-primary" id="btnGoalNew">＋ 新增存錢計畫</button></div>`;
    } else {
      root.innerHTML = goals.map(g => {
        const saved = goalSaved(g), pct = g.target ? Math.min(100, Math.round(saved / g.target * 100)) : 0;
        let sub = saved >= g.target ? '🎉 達成了！' : `還差 ${money(g.target - saved)}`;
        if (g.due && saved < g.target) {
          const months = Math.max(1, (Number(g.due.slice(0, 4)) - new Date().getFullYear()) * 12 + Number(g.due.slice(5, 7)) - (new Date().getMonth() + 1));
          sub += `・每月約存 ${money(Math.ceil((g.target - saved) / months))}（${g.due.replace(/-/g, '/')} 前）`;
        }
        return `<div class="card goal-card" data-g="${g.id}">
          <div class="goal-top"><span class="goal-emoji">${g.emoji || '🐷'}</span><div class="goal-nm"><b>${escapeHtml(g.name)}</b><small>${sub}</small></div><button class="goal-add" data-dep="${g.id}">＋ 存一筆</button></div>
          <div class="bar"><i style="width:${pct}%"></i></div>
          <div class="goal-num"><span>${money(saved)}</span><span>${pct}%・目標 ${money(g.target)}</span></div>
        </div>`;
      }).join('') + `<button class="acct-more" id="btnGoalNew" style="margin:4px 16px;width:calc(100% - 32px)">＋ 新增存錢計畫</button>`;
    }
    $('#btnGoalNew').onclick = () => openGoalForm(null);
    $$('#budgetRoot [data-g]').forEach(c => { c.onclick = (e) => { if (e.target.closest('[data-dep]')) return; openGoalForm(c.dataset.g); }; });
    $$('#budgetRoot [data-dep]').forEach(b => { b.onclick = () => openGoalDeposit(b.dataset.dep); });
    return;
  }
  const cb = state.catBudgets || {};
  const exp = state.transactions.filter(t => monthOf(t.date) === currentMonth && t.type === 'expense' && !isTransfer(t));
  const spent = exp.reduce((a, t) => a + statAmt(t), 0);
  const cats = Object.keys(cb).filter(k => cb[k] > 0);
  const wSum = state.wallets.reduce((s2, w) => s2 + walletBudget(w), 0);
  if (!state.monthlyBudget && !cats.length && !wSum) {
    root.innerHTML = `<div class="bg-empty"><div class="big">🎯</div><p>還沒有設定預算</p><button class="btn-primary" id="btnBgSet">立即設定</button></div>`;
    $('#btnBgSet').onclick = openBudgetDialog;
    return;
  }
  let html = '';
  if (state.monthlyBudget || wSum) {
    const B = state.monthlyBudget || wSum, left = B - spent, pct = Math.min(100, Math.round(spent / B * 100));
    let perDay = '';
    if (currentMonth === todayISO().slice(0, 7) && left > 0) {
      const daysLeft = new Date(y, m, 0).getDate() - new Date().getDate() + 1;
      perDay = `<small>這個月還有 ${daysLeft} 天，每天約可花 ${money(Math.floor(left / daysLeft))}</small>`;
    }
    html += `<div class="card bg-total ${left < 0 ? 'over' : ''}" id="bgTotal">
      <div class="bg-total-top"><span>本月總預算 ${money(B)}${state.monthlyBudget ? '' : '（錢包加總）'}</span><span class="edit">${state.monthlyBudget ? '✎' : ''}</span></div>
      <b>${left < 0 ? '超支 ' + money(-left) : '還剩 ' + money(left)}</b>
      <div class="bar"><i style="width:${pct}%"></i></div>
      <div class="goal-num"><span>已花 ${money(spent)}</span><span>${Math.round(spent / B * 100)}%</span></div>
      ${perDay}
    </div>`;
  } else {
    html += `<button class="acct-more" id="bgTotal" style="margin:0 16px 12px;width:calc(100% - 32px)">＋ 設定本月總預算</button>`;
  }
  html += `<div class="card" style="margin:0 16px 12px"><div class="card-head"><div class="card-title">預算項目</div></div>`;
  // 錢包預算也放在這裡，跟分類一起
  const wRows = state.wallets.filter(w => walletBudget(w) > 0).map(w => {
    const B = walletBudget(w), used = walletSpent(w, currentMonth), left = walletBalance(w, currentMonth);
    const pct = Math.min(100, Math.round(used / B * 100));
    return `<div class="cb-row ${left < 0 ? 'over' : pct >= 80 ? 'warn' : ''}" data-cb="w:${w.id}">
      <span class="cb-ico">👛</span>
      <div class="cb-mid"><div class="cb-line"><b>${escapeHtml(w.name)} <em class="cb-kind">錢包</em></b><span>${left < 0 ? '超支 ' + money(-left) : '剩 ' + money(left)}</span></div>
      <div class="bar"><i style="width:${pct}%"></i></div><small>${money(used)} / ${money(B)}</small></div>
    </div>`;
  }).join('');
  html += wRows;
  html += (cats.length || wRows) ? cats.map(tag => {
    const used = exp.filter(t => t.tag === tag).reduce((a, t) => a + statAmt(t), 0), B = cb[tag], left = B - used;
    const pct = Math.min(100, Math.round(used / B * 100));
    return `<div class="cb-row ${left < 0 ? 'over' : pct >= 80 ? 'warn' : ''}" data-cb="c:${escapeHtml(tag)}">
      <span class="cb-ico">${iconHtml(tag)}</span>
      <div class="cb-mid"><div class="cb-line"><b>${escapeHtml(tag)}</b><span>${left < 0 ? '超支 ' + money(-left) : '剩 ' + money(left)}</span></div>
      <div class="bar"><i style="width:${pct}%"></i></div><small>${money(used)} / ${money(B)}</small></div>
    </div>`;
  }).join('') : `<div class="empty" style="padding:8px 0"><p>例如：日常生活錢包 20,000、化妝品 3,000、交通 2,000</p></div>`;
  html += `<button class="acct-more" id="btnCbNew">＋ 新增預算</button></div>`;
  root.innerHTML = html;
  $('#bgTotal').onclick = openBudgetDialog;
  $('#btnCbNew').onclick = () => openCatBudget(null);
  $$('#budgetRoot [data-cb]').forEach(r => { r.onclick = () => openCatBudget(r.dataset.cb); });
}
function bindWalletBudgetRows() {
  $$('#budgetRoot [data-wb]').forEach(r => { r.onclick = () => openWalletBudget(r.dataset.wb); });
}
let wbEditing = null;
function openWalletBudget(id) {
  wbEditing = id;
  const w = state.wallets.find(x => x.id === id);
  $('#wbTitle').textContent = `「${w.name}」每月預算`;
  $('#wbAmount').value = walletBudget(w) || '';
  openDialog('dlgWalletBudget');
  setTimeout(() => $('#wbAmount').focus(), 150);
}
function saveWalletBudget() {
  const v = Math.max(0, Math.round(parseFloat($('#wbAmount').value) || 0));
  state.walletBudgets = { ...(state.walletBudgets || {}), [wbEditing]: v };
  saveData(); closeDialog('dlgWalletBudget'); renderBudget(); toast(v ? '已設定' : '已取消這個錢包的預算');
}
let cbSel = null, cbEditing = null;   // 'w:<錢包id>' 或 'c:<分類>'
function cbAmountOf(key) {
  if (!key) return 0;
  return key.startsWith('w:') ? walletBudget({ id: key.slice(2) }) : Number((state.catBudgets || {})[key.slice(2)]) || 0;
}
function openCatBudget(key) {
  cbEditing = key || null;
  const freeTag = state.tags.find(t => t !== '轉帳' && !(state.catBudgets || {})[t]);
  cbSel = key || (state.wallets.find(w => !walletBudget(w)) ? 'w:' + state.wallets.find(w => !walletBudget(w)).id : 'c:' + (freeTag || state.tags[0]));
  $('#cbAmount').value = key ? cbAmountOf(key) : '';
  $('#cbNewTag').value = '';
  $('#btnCbDelete').hidden = !key;
  const draw = () => {
    $('#cbWallets').innerHTML = state.wallets.map(w => `<button class="wallet-chip ${cbSel === 'w:' + w.id ? 'active' : ''}" data-k="w:${w.id}">👛 ${escapeHtml(w.name)}</button>`).join('');
    $('#cbTags').innerHTML = state.tags.filter(t => t !== '轉帳').map(t => `<button class="wallet-chip with-ico ${cbSel === 'c:' + t ? 'active' : ''}" data-k="c:${escapeHtml(t)}">${iconHtml(t)} ${escapeHtml(t)}</button>`).join('');
    $$('#dlgCatBudget [data-k]').forEach(b => { b.onclick = () => { cbSel = b.dataset.k; $('#cbNewTag').value = ''; draw(); }; });
  };
  draw();
  openDialog('dlgCatBudget');
}
function saveCatBudget() {
  const v = Math.round(parseFloat($('#cbAmount').value) || 0);
  if (v <= 0) { toast('請輸入金額'); return; }
  // 自己打的新項目（例如：化妝品）→ 新增成支出分類
  const nt = $('#cbNewTag').value.trim().slice(0, 6);
  if (nt) { if (!state.tags.includes(nt)) state.tags.push(nt); cbSel = 'c:' + nt; }
  if (cbEditing && cbEditing !== cbSel) clearBudgetKey(cbEditing);
  if (cbSel.startsWith('w:')) state.walletBudgets = { ...(state.walletBudgets || {}), [cbSel.slice(2)]: v };
  else state.catBudgets = { ...(state.catBudgets || {}), [cbSel.slice(2)]: v };
  saveData(); closeDialog('dlgCatBudget'); renderBudget();
}
function clearBudgetKey(key) {
  if (key.startsWith('w:')) { state.walletBudgets = { ...(state.walletBudgets || {}) }; delete state.walletBudgets[key.slice(2)]; }
  else { state.catBudgets = { ...(state.catBudgets || {}) }; delete state.catBudgets[key.slice(2)]; }
}
function deleteCatBudget() {
  clearBudgetKey(cbEditing);
  saveData(); closeDialog('dlgCatBudget'); renderBudget();
}
const GOAL_EMOJI = ['🐷', '✈️', '🏠', '🚗', '💍', '🎓', '👶', '🩺', '📱', '🎁', '🏖️', '💰'];
let goalEditing = null, goalEmoji = '🐷';
function openGoalForm(id) {
  const g = id ? state.savingGoals.find(x => x.id === id) : null;
  goalEditing = id; goalEmoji = g ? g.emoji : '🐷';
  $('#goalTitle').textContent = g ? '編輯存錢計畫' : '新增存錢計畫';
  $('#goalName').value = g ? g.name : '';
  $('#goalTarget').value = g ? g.target : '';
  $('#goalDue').value = g ? (g.due || '') : '';
  $('#btnGoalDelete').hidden = !g;
  const drawE = () => {
    $('#goalEmojis').innerHTML = GOAL_EMOJI.map(e => `<button class="${e === goalEmoji ? 'on' : ''}" data-e="${e}">${e}</button>`).join('');
    $$('#goalEmojis [data-e]').forEach(b => { b.onclick = () => { goalEmoji = b.dataset.e; drawE(); }; });
  };
  drawE();
  const deps = g ? (g.deposits || []).slice().sort((a, b) => b.date.localeCompare(a.date)) : [];
  $('#goalHistory').innerHTML = deps.length ? `<div class="form-label" style="margin-top:14px">存款紀錄</div>` + deps.map(d =>
    `<div class="gd-row"><span>${d.date.replace(/-/g, '/')}</span><b class="${d.amount < 0 ? 'exp' : 'inc'}">${d.amount < 0 ? '領出 -' : '+'}$${fmt(Math.abs(d.amount))}</b><button data-del="${d.id}">×</button></div>`).join('') : '';
  $$('#goalHistory [data-del]').forEach(b => { b.onclick = () => {
    if (!confirm('刪除這筆？')) return;
    g.deposits = g.deposits.filter(d => d.id !== b.dataset.del); saveData(); openGoalForm(id); renderBudget();
  }; });
  openDialog('dlgGoal');
}
function saveGoal() {
  const name = $('#goalName').value.trim(), target = Math.round(parseFloat($('#goalTarget').value) || 0);
  if (!name) { toast('請輸入名稱'); return; }
  if (target <= 0) { toast('請輸入目標金額'); return; }
  state.savingGoals = state.savingGoals || [];
  const data = { name, target, due: $('#goalDue').value || '', emoji: goalEmoji };
  if (goalEditing) Object.assign(state.savingGoals.find(x => x.id === goalEditing), data);
  else state.savingGoals.push({ id: 'g' + uid(), deposits: [], ...data });
  saveData(); closeDialog('dlgGoal'); renderBudget();
}
function deleteGoal() {
  if (!confirm('刪除這個存錢計畫？')) return;
  state.savingGoals = state.savingGoals.filter(x => x.id !== goalEditing);
  saveData(); closeDialog('dlgGoal'); renderBudget();
}
let gdGoal = null, gdKind = 'in';
function openGoalDeposit(id) {
  gdGoal = id; gdKind = 'in';
  const g = state.savingGoals.find(x => x.id === id);
  $('#gdTitle').textContent = `${g.emoji || '🐷'} ${g.name}`;
  $('#gdAmount').value = ''; $('#gdDate').value = todayISO();
  $$('#gdKind button').forEach(b => b.classList.toggle('active', b.dataset.k === 'in'));
  openDialog('dlgGoalDeposit');
  setTimeout(() => $('#gdAmount').focus(), 200);
}
function saveGoalDeposit() {
  const v = Math.round(parseFloat($('#gdAmount').value) || 0);
  if (v <= 0) { toast('請輸入金額'); return; }
  const g = state.savingGoals.find(x => x.id === gdGoal);
  g.deposits = g.deposits || [];
  g.deposits.push({ id: 'd' + uid(), amount: gdKind === 'out' ? -v : v, date: $('#gdDate').value || todayISO() });
  saveData(); closeDialog('dlgGoalDeposit'); renderBudget();
  if (goalSaved(g) >= g.target) toast('🎉 「' + g.name + '」達成目標了！'); else toast('已存入');
}

function openBudgetDialog() {
  $('#inBudget').value = state.monthlyBudget || '';
  openDialog('dlgBudget');
}
function saveBudget() {
  const v = parseFloat($('#inBudget').value);
  if (!v || v <= 0) { toast('請輸入金額'); return; }
  state.monthlyBudget = Math.round(v);
  saveData();
  closeDialog('dlgBudget');
  toast('預算已設定');
  if (currentView === 'budget') renderBudget();
  if (currentView === 'home') renderHome();
  if (currentView === 'profile') renderProfile();
}
function clearBudget() {
  if (!confirm('確定取消預算？')) return;
  state.monthlyBudget = 0;
  saveData();
  closeDialog('dlgBudget');
  toast('預算已取消');
  if (currentView === 'budget') renderBudget();
  if (currentView === 'home') renderHome();
  if (currentView === 'profile') renderProfile();
}

// === 轉帳 ===
let trKind = 'account';
function fillTransferOptions() {
  const list = trKind === 'account' ? ensureAccounts() : state.wallets;
  const opt = (x) => `<option value="${x.id}">${escapeHtml(x.name)}${trKind === 'account' ? '（' + wType(x).name + '）' : ''}</option>`;
  $('#trFrom').innerHTML = list.map(opt).join('');
  $('#trTo').innerHTML = list.map(opt).join('');
  if (list[1]) $('#trTo').value = list[1].id;
  $$('#trKind button').forEach(b => b.classList.toggle('active', b.dataset.k === trKind));
}
function openTransferDialog(opt = {}) {
  trKind = 'account';
  fillTransferOptions();
  // 有欠款的信用卡：一鍵帶入
  const owe = state.accounts.filter(a => a.type === 'card' && accountBalance(a) < 0);
  $('#trCards').innerHTML = owe.length ? `<div class="form-label">待繳信用卡</div><div class="wallet-chips tr-cards">${owe.map(a => `<button class="wallet-chip with-ico" data-tc="${a.id}">${acctIconHtml(a, 18)} ${escapeHtml(a.name)} $${fmt(round2(-accountBalance(a)))}</button>`).join('')}</div>` : '';
  $$('#trCards [data-tc]').forEach(b => { b.onclick = () => {
    const a = state.accounts.find(x => x.id === b.dataset.tc);
    $('#trTo').value = a.id; $('#trAmount').value = round2(-accountBalance(a));
    const f = state.accounts.find(x => x.type === 'bank') || state.accounts.find(x => x.type !== 'card'); if (f) $('#trFrom').value = f.id;
    $$('#trCards [data-tc]').forEach(x => x.classList.toggle('active', x === b));
  }; });
  if (opt.to) {
    $('#trTo').value = opt.to;
    const from = state.accounts.find(a => a.type === 'bank') || state.accounts.find(a => a.type !== 'card' && a.id !== opt.to);
    if (from) $('#trFrom').value = from.id;
  }
  $('#trAmount').value = opt.amount || '';
  if (opt.to) { openDialog('dlgTransfer'); $('#trDate').value = todayISO(); return; }
  $('#trDate').value = todayISO();
  openDialog('dlgTransfer');
}
function saveTransfer() {
  const fromId = $('#trFrom').value;
  const toId = $('#trTo').value;
  const amt = parseFloat($('#trAmount').value);
  const date = $('#trDate').value || todayISO();
  if (fromId === toId) { toast('來源和目的不能相同'); return; }
  if (!amt || amt <= 0) { toast('請輸入金額'); return; }
  // 寫入兩筆紀錄：from 一筆 expense，to 一筆 income，tag = 「轉帳」
  if (!state.tags.includes('轉帳')) {
    state.tags.push('轉帳');
  }
  state.tagEmojis['轉帳'] = '⇄';   // iconHtml 對 '轉帳' 有特例處理，會渲染文字符號
  const list = trKind === 'account' ? state.accounts : state.wallets;
  const fromName = list.find(w => w.id === fromId).name;
  const toName = list.find(w => w.id === toId).name;
  // 付款方式之間（繳卡費、儲值）不算進任何錢包；錢包之間不動付款方式
  const f = trKind === 'account' ? { wallet: '', account: fromId } : { wallet: fromId };
  const t = trKind === 'account' ? { wallet: '', account: toId } : { wallet: toId };
  const pair = 'p' + uid();
  state.transactions.push({ id: uid(), ...f, type: 'expense', amount: amt, tag: '轉帳', note: `轉到 ${toName}`, date, pair });
  state.transactions.push({ id: uid(), ...t, type: 'income', amount: amt, tag: '轉帳', note: `從 ${fromName}`, date, pair });
  saveData();
  closeDialog('dlgTransfer');
  toast('轉帳完成');
  renderHome();
  if (currentView === 'accounts') renderAccountsView();
}

// === 備份 / 還原 ===
function daysSinceBackup() {
  if (!state.lastBackupAt) return null;
  const ms = Date.now() - new Date(state.lastBackupAt).getTime();
  return Math.floor(ms / 86400000);
}
function exportJSON() {
  const payload = {
    app: 'CoWallet',
    version: 3,
    exportedAt: new Date().toISOString(),
    state: {
      wallets: state.wallets,
      tags: state.tags,
      incomeTags: state.incomeTags,
      tagEmojis: state.tagEmojis,
      transactions: state.transactions,
      monthlyBudget: state.monthlyBudget,
      loans: state.loans || [],
    },
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const count = state.transactions.length;
  a.href = url;
  a.download = `CoWallet_備份_${todayISO()}_${count}筆.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  state.lastBackupAt = new Date().toISOString();
  saveData();
  refreshBackupStatus();
  alert(`已產生備份檔（${count} 筆）\n\n分帳存在雲端，不在備份檔裡。`);
}
function importJSON() {
  const inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = '.json,application/json';
  inp.onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      const s = data.state || data;
      if (!s || !Array.isArray(s.transactions) || !Array.isArray(s.wallets)) {
        alert('❌ 這不是有效的備份檔');
        return;
      }
      const count = s.transactions.length;
      const ok = confirm(`要還原這份備份嗎？\n\n📅 備份日期：${(data.exportedAt||'').slice(0,10)||'不明'}\n📝 紀錄：${count} 筆\n💰 錢包：${s.wallets.length} 個\n\n⚠️ 這會覆蓋目前所有資料！`);
      if (!ok) return;
      state = {
        ...JSON.parse(JSON.stringify(DEFAULT_DATA)),
        wallets: s.wallets,
        tags: s.tags || DEFAULT_DATA.tags,
        tagEmojis: s.tagEmojis || {},
        transactions: s.transactions,
        monthlyBudget: s.monthlyBudget || 0,
        loans: s.loans || [],
        lastBackupAt: state.lastBackupAt,
      };
      saveData();
      currentMonth = todayISO().slice(0, 7);
      currentDay = todayISO();
      switchView(START_VIEW);
      toast(`還原完成 ✓ 共 ${count} 筆`);
    } catch (err) {
      alert('❌ 還原失敗：檔案損壞或格式不對');
    }
  };
  inp.click();
}
function refreshBackupStatus() {
  const el = $('#backupStatus');
  if (!el) return;
  const days = daysSinceBackup();
  el.classList.remove('warn', 'never');
  if (days === null) {
    el.classList.add('never');
    el.innerHTML = `<span class="dot-status"></span><div>從未備份過 · <strong>建議現在做一份</strong></div>`;
  } else if (days >= 14) {
    el.classList.add('warn');
    el.innerHTML = `<span class="dot-status"></span><div>上次備份 <strong>${days} 天前</strong> · 該再備份了</div>`;
  } else if (days === 0) {
    el.innerHTML = `<span class="dot-status"></span><div>今天剛備份過 ✓</div>`;
  } else {
    el.innerHTML = `<span class="dot-status"></span><div>上次備份 <strong>${days} 天前</strong></div>`;
  }
}
function clearAll() {
  if (!confirm('真的要清除全部資料嗎？')) return;
  if (!confirm(cloudUser ? '再確認一次：帳號裡所有個人紀錄、錢包、分類、預算都會刪除（分帳不受影響）' : '再確認一次：所有紀錄、錢包、分類、預算都會消失！')) return;
  state = JSON.parse(JSON.stringify(DEFAULT_DATA));
  saveData();
  currentMonth = todayISO().slice(0, 7);
  currentDay = todayISO();
  switchView(START_VIEW);
  toast('已清除');
}

// ============================================
// === 事件
// ============================================
function bindEvents() {
  $$('.dialog-bg.page .dialog-head [data-close]').forEach(b => { b.classList.add('page-back'); b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6 L9 12 L15 18"/></svg>'; });
  // Bottom nav
  $$('.nav-item').forEach(el => {
    el.onclick = () => switchView(el.dataset.nav);
  });

  // 首頁
  $('#btnGoProfile').onclick = () => switchView('profile');
  $('#btnEditAccounts').onclick = () => { closeDialog('dlgPickWallet'); renderWalletEditor('#walletEditDlg'); openDialog('dlgWallets'); };
  $('#btnProfileBack').onclick = () => switchView(prevView || 'home');
  const toggleHide = () => { state.hideBalance = !state.hideBalance; saveData(); renderAccountsView(); };
  $('#btnAcctEye').onclick = toggleHide;
  $('#acctHero').onclick = toggleHide;
  $('#btnToggleEye').onclick = () => {
    state.hideBalance = !state.hideBalance;
    saveData();
    renderHome();
  };
  $('#monthCardClickable').onclick = openMonthPicker;
  $('#goAllRecords').onclick = () => switchView('calendar');
  // 月曆下方：記到目前選的那一天
  $$('[data-cal-add]').forEach(b => { b.onclick = () => openEntryDialog(null, b.dataset.calAdd, currentDay); });
  $$('.quick-btn').forEach(b => {
    b.onclick = () => {
      const k = b.dataset.quick;
      if (k === 'income') openEntryDialog(null, 'income');
      else if (k === 'expense') openEntryDialog(null, 'expense');
      else if (k === 'transfer') openTransferDialog();
      else if (k === 'budget') openBudgetDialog();

    };
  });

  // 我的頁的借貸入口
  $('#rowGoLoans').onclick = openLoansDialog;
  $('#rowReimb').onclick = () => { reimbTab = 'pending'; renderReimb(); openDialog('dlgReimbList'); };
  $('#rowInst').onclick = () => { renderInstallments(); openDialog('dlgInstList'); };
  $('#rowRecur').onclick = () => { renderRecurring(); openDialog('dlgRecurList'); };
  $('#rowHome').onclick = () => { renderHomeToggles(); openDialog('dlgHome'); };
  $('#btnReimbAdd').onclick = () => openReimbForm();
  $('#btnRfSave').onclick = saveReimbForm;
  $('#btnRfDelete').onclick = () => {
    if (!rfForm.id || !confirm('確定刪除這筆待報銷？')) return;
    state.transactions = state.transactions.filter(t => t.id !== rfForm.id);
    saveData(); closeDialog('dlgReimbForm'); toast('已刪除'); rerender();
  };
  $$('#reimbTabs button').forEach(b => { b.onclick = () => { reimbTab = b.dataset.r; renderReimb(); }; });
  $('#rowWallets').onclick = () => { renderWalletEditor('#walletEditDlg'); openDialog('dlgWallets'); };
  $('#rowCats').onclick = () => { tagEditMode = false; renderTagEditor(); openDialog('dlgCats'); };
  $('#btnHomeLoansAll').onclick = openLoansDialog;

  // 借貸
  $('#btnNewLoan').onclick = () => openLoanForm();
  $$('[data-new-loan]').forEach(b => { b.onclick = () => openLoanForm(null, b.dataset.newLoan); });
  $('#btnLoanArchive').onclick = () => { activeLoanTab = activeLoanTab === 'closed' ? 'active' : 'closed'; renderLoansDialog(); };
  $('#btnSaveLoan').onclick = saveLoan;
  $('#btnDeleteLoan').onclick = deleteLoan;
  $('#btnEditLoan').onclick = () => {
    const l = findLoan(viewingLoanId);
    if (l) openLoanForm(l);
  };
  $('#btnAddRepayment').onclick = () => openAddRepayment();
  $('#btnDeleteRepay').onclick = deleteRepayment;
  $('#btnSaveRepayment').onclick = saveRepayment;
  $('#btnCloseLoan').onclick = toggleCloseLoan;
  $('#ldLend').onclick = () => {
    editingLoanDirection = 'lend';
    $('#ldLend').classList.add('active');
    $('#ldBorrow').classList.remove('active');
  };
  $('#ldBorrow').onclick = () => {
    editingLoanDirection = 'borrow';
    $('#ldBorrow').classList.add('active');
    $('#ldLend').classList.remove('active');
  };
  $$('#loanTabs .loan-tab').forEach(b => {
    b.onclick = () => { activeLoanTab = b.dataset.status; renderLoansDialog(); };
  });

  // 日曆
  $('#btnCalPrev').onclick = () => {
    const [y, m] = currentMonth.split('-').map(Number);
    const d = new Date(y, m - 2, 1);
    currentMonth = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
    renderCalendar();
  };
  $('#btnCalNext').onclick = () => {
    const [y, m] = currentMonth.split('-').map(Number);
    const d = new Date(y, m, 1);
    currentMonth = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;
    renderCalendar();
  };
  $('#btnCalGoToday').onclick = () => {
    currentMonth = todayISO().slice(0, 7);
    currentDay = todayISO();
    renderCalendar();
  };
  $('#btnCalMonthPicker').onclick = openMonthPicker;


  // 我的
  $('#btnBackupJSON').onclick = exportJSON;
  $('#btnRestoreJSON').onclick = importJSON;
  $('#btnClear').onclick = clearAll;
  $('#rowSetBudget').onclick = openBudgetDialog;
  $$('#calSwitch button').forEach(b => { b.onclick = () => { calPane = b.dataset.p; window.scrollTo(0, 0); renderCalendar(); }; });
  $$('#bgSwitch button').forEach(b => { b.onclick = () => { bgPane = b.dataset.p; renderBudget(); }; });
  $('#btnBgPrev').onclick = () => { currentMonth = shiftMonth(currentMonth, -1); renderBudget(); };
  $('#btnBgNext').onclick = () => { currentMonth = shiftMonth(currentMonth, 1); renderBudget(); };
  $$('#yrMode button').forEach(b => { b.onclick = () => { yrMode = b.dataset.m; renderYearReport(); }; });
  $('#yrPrev').onclick = () => { yrYear--; renderYearReport(); };
  $('#yrNext').onclick = () => { yrYear++; renderYearReport(); };
  $('#btnCbSave').onclick = saveCatBudget;
  $('#btnWbSave').onclick = saveWalletBudget;
  $('#btnCbDelete').onclick = deleteCatBudget;
  $('#btnGoalSave').onclick = saveGoal;
  $('#btnGoalDelete').onclick = deleteGoal;
  $('#btnGdSave').onclick = saveGoalDeposit;
  $$('#gdKind button').forEach(b => { b.onclick = () => { gdKind = b.dataset.k; $$('#gdKind button').forEach(x => x.classList.toggle('active', x === b)); }; });

  // 紀錄彈窗
  $('#btnSave').onclick = () => { if (calcHasOp()) { calcExpr = String(evalCalc(calcExpr)); renderCalcDisplay(); } else saveEntry(); };
  $('#btnDelete').onclick = deleteEntry;
  $$('#typeToggle button').forEach(b => {
    b.onclick = () => {
      entryType = b.dataset.type;
      if (!tagsFor(entryType).includes(selectedTag)) selectedTag = tagsFor(entryType)[0] || '其他';
      $$('#typeToggle button').forEach(x => x.classList.toggle('active', x === b));
      renderTagGrid();
      renderCalcDisplay();
      renderEntryWalletChips();
    };
  });
  const shiftDate = (n) => {
    const d = new Date((entryDate || todayISO()) + 'T00:00:00'); d.setDate(d.getDate() + n);
    entryDate = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    renderEntryDate();
  };
  $('#btnDatePrev').onclick = () => shiftDate(-1);
  $('#btnDateNext').onclick = () => shiftDate(1);
  $$('.calc-key').forEach(b => { b.onclick = () => calcKey(b.dataset.k); });
  $('#inNote').oninput = (e) => {
    $('#noteCount').textContent = e.target.value.length + '/50';
  };
  $('#inDate').onchange = (e) => { entryDate = e.target.value || todayISO(); renderEntryDate(); };

  // 新增分類彈窗
  $('#btnNewTagSave').onclick = saveNewTag;

  // 預算
  $('#btnSaveBudget').onclick = saveBudget;
  $('#btnClearBudget').onclick = clearBudget;

  // 轉帳
  $('#btnSaveTransfer').onclick = saveTransfer;
  $('#btnStSave').onclick = saveSettle;
  $('#btnInstSave').onclick = saveInst;
  $('#btnRcSave').onclick = saveRecur;
  $('#btnRcDelete').onclick = deleteRecur;
  $('#btnInstDelete').onclick = deleteInst;
  $('#btnAcctDone').onclick = () => {
    closeDialog('dlgAccounts'); if ($('#dlgEntry').classList.contains('show')) renderEntryWalletChips(); if (currentView === 'accounts') renderAccountsView(); };
  $$('#trKind button').forEach(b => { b.onclick = () => { trKind = b.dataset.k; fillTransferOptions(); }; });
  $('#btnAcctManage').onclick = () => { renderAccountEditor('#acctEditDlg'); openDialog('dlgAccounts'); };
  $('#btnAfSave').onclick = saveAcctForm;
  $('#btnAfDelete').onclick = deleteAcctForm;
  $('#afIcon').onclick = openIconPicker;
  $('#afName').oninput = () => { if (!acctForm.icon) renderAcctForm(); };
  $$('#afType button').forEach(b => { b.onclick = () => { acctForm.type = b.dataset.t; renderAcctForm(); }; });
  $('#btnAcctTransfer').onclick = () => { trKind = 'account'; openTransferDialog(); };

  // Dialog 關閉
  $$('[data-close]').forEach(el => {
    el.onclick = () => el.closest('.dialog-bg').classList.remove('show');
  });
  $$('.dialog-bg').forEach(bg => {
    bg.onclick = (e) => { if (e.target === bg && !bg.classList.contains('page')) bg.classList.remove('show'); };
  });
}

// === 啟動前的小遷移：修正舊的轉帳 emoji（其實 iconHtml 已經特例處理，這只是讓 state 乾淨） ===
(function migrate() {
  // 舊預設錢包名（沒改過的）換成新名字
  const OLD = { w1: '錢包一', w2: '錢包二', w3: '錢包三' }, NEW = { w1: '日常生活', w2: '儲蓄基金', w3: '自由支配' };
  window.__migrateWalletNames = (st) => {
    let changed = false;
    (st.wallets || []).forEach(w => { if (OLD[w.id] && w.name === OLD[w.id]) { w.name = NEW[w.id]; changed = true; } });
    return changed;
  };
  if (window.__migrateWalletNames(state)) saveData();
  if (state.tagEmojis && ['💱', '🔄', '↔️'].includes(state.tagEmojis['轉帳'])) {
    state.tagEmojis['轉帳'] = '⇄';
    saveData();
  }
})();


// ============================================
// === 登入 / 雲端模式
// ============================================
let authIsSignup = false;

function showAuth() {
  const mig = localStorage.getItem('hb-pending-migrate');
  $('#authJoinHint').textContent = mig ? '登入後會把舊版「收支小本本」的資料搬進來' : '登入後就會加入分帳';
  $('#authJoinHint').hidden = !mig && !localStorage.getItem('hb-pending-join') && !localStorage.getItem('hb-pending-loan');
  $('#authErr').textContent = '';
  $('#authScreen').classList.add('show');
}
function hideAuth() { $('#authScreen').classList.remove('show'); }

function authErrorText(e) {
  const c = (e && e.code) || '';
  if (c.includes('invalid-credential') || c.includes('wrong-password') || c.includes('user-not-found')) return 'Email 或密碼不對';
  if (c.includes('email-already-in-use')) return '這個 Email 已經註冊過，請直接登入';
  if (c.includes('weak-password')) return '密碼至少要 6 碼';
  if (c.includes('invalid-email')) return 'Email 格式不對';
  if (c.includes('popup-closed') || c.includes('cancelled-popup')) return '';
  if (c.includes('network')) return '網路連不上，請稍後再試';
  if (c.includes('operation-not-allowed') || c.includes('configuration-not-found')) return '登入功能尚未開通';
  return '登入失敗：' + (c || (e && e.message) || '');
}

function bindAuthEvents() {
  $('#btnGoogle').onclick = async () => {
    if (!window.Cloud) { $('#authErr').textContent = '連線中，請稍等一下再按'; return; }
    $('#authErr').textContent = '';
    try { await window.Cloud.signInGoogle(); }
    catch (e) { $('#authErr').textContent = authErrorText(e); }
  };
  $('#btnEmailAuth').onclick = async () => {
    if (!window.Cloud) { $('#authErr').textContent = '連線中，請稍等一下再按'; return; }
    const email = $('#authEmail').value.trim();
    const pw = $('#authPw').value;
    if (!email || !pw) { $('#authErr').textContent = '請填 Email 和密碼'; return; }
    $('#btnEmailAuth').disabled = true;
    $('#authErr').textContent = '';
    try {
      if (authIsSignup) await window.Cloud.signUpEmail(email, pw);
      else await window.Cloud.signInEmail(email, pw);
    } catch (e) { $('#authErr').textContent = authErrorText(e); }
    $('#btnEmailAuth').disabled = false;
  };
  $('#authSwitch').onclick = () => {
    authIsSignup = !authIsSignup;
    $('#btnEmailAuth').textContent = authIsSignup ? '註冊' : '登入';
    $('#authSwitch').textContent = authIsSignup ? '已經有帳號？登入' : '還沒有帳號？註冊';
    $('#authPw').autocomplete = authIsSignup ? 'new-password' : 'current-password';
  };
  $('#authForgot').onclick = async () => {
    const email = $('#authEmail').value.trim();
    if (!email) { $('#authErr').textContent = '先在上面填 Email，再按忘記密碼'; return; }
    try { await window.Cloud.resetPassword(email); $('#authErr').textContent = '已寄出重設密碼信，請收信'; }
    catch (e) { $('#authErr').textContent = authErrorText(e); }
  };
  $('#btnUseLocal').onclick = () => {
    localStorage.setItem(MODE_KEY, 'local');
    hideAuth();
    state = loadData();
    if (window.__migrateWalletNames(state)) saveData();
    switchView(START_VIEW);
    applyPendingMigrate();
  };
}

function renderAccountCard() {
  const el = $('#accountCard');
  if (cloudUser) {
    el.innerHTML = `
      <div class="profile-row" style="cursor:default">
        <div class="lead">☁️</div>
        <div class="name">${escapeHtml(cloudUser.name || cloudUser.email)}<small>${escapeHtml(cloudUser.email)} · 已同步到雲端</small></div>
      </div>
      <div class="profile-row" id="rowSignOut">
        <div class="lead">↩</div>
        <div class="name">登出</div>
        <div class="trail">›</div>
      </div>`;
    $('#rowSignOut').onclick = async () => {
      if (!confirm('要登出嗎？資料都在雲端，下次登入就會回來。')) return;
      localStorage.removeItem(MODE_KEY);
      await window.Cloud.signOut();
    };
    $('#storageNote').innerHTML = '資料存在你的帳號裡，換手機登入同一個帳號就能接著用。';
  } else {
    el.innerHTML = `
      <div class="profile-row" id="rowSignIn">
        <div class="lead">☁️</div>
        <div class="name">登入帳號<small>存到雲端，換手機也能接著用；還能跟朋友分帳</small></div>
        <div class="trail">›</div>
      </div>`;
    $('#rowSignIn').onclick = showAuth;
    $('#storageNote').innerHTML = '目前資料只存在這支手機裡，記得偶爾備份。';
  }
}

// cloud.js 回呼
window.App = {
  onCloudLoaded() {},
  onAuthError(e) { const t = authErrorText(e); if (t) { showAuth(); $('#authErr').textContent = t; } },
  onAuth(user) {
    cloudUser = user;
    cloudReady = false;
    if (user) {
      localStorage.setItem(MODE_KEY, 'cloud');
      localStorage.setItem('hb-last-uid', user.uid);
      hideAuth();
      const cached = localStorage.getItem('hb-cloud-' + user.uid);
      if (cached) { try { state = { ...JSON.parse(JSON.stringify(DEFAULT_DATA)), ...JSON.parse(cached) }; } catch {} }
      rerender();
      handlePendingJoin();
    } else {
      books = []; bookItems = {}; currentBookId = null;
      if (localStorage.getItem(MODE_KEY) === 'local') { state = loadData(); window.__migrateWalletNames(state); rerender(); return; }
      state = loadData();
      localStorage.removeItem(MODE_KEY);
      switchView(START_VIEW);
      showAuth();
    }
  },
  onRemoteInitial({ settings, tx }) {
    if (!settings && tx.length === 0) {
      // 這個帳號雲端還沒有資料
      const local = loadData();
      const n = local.transactions.length;
      if ((n > 0 || (local.loans || []).length > 0) &&
          confirm(`這支手機裡有 ${n} 筆記錄，要上傳到你的帳號嗎？\n\n按「取消」則從空白開始（手機裡的資料不會刪除）。`)) {
        state = local;
      } else {
        state = JSON.parse(JSON.stringify(DEFAULT_DATA));
      }
      saveData();
    } else {
      state = { ...JSON.parse(JSON.stringify(DEFAULT_DATA)), ...(settings || {}), transactions: tx };
      if (window.__migrateWalletNames(state)) saveData();
      else try { localStorage.setItem('hb-cloud-' + cloudUser.uid, JSON.stringify(state)); } catch {}
    }
    cloudReady = true;
    applyRecurring();
    rerender();
    applyPendingMigrate();
    offerMergeLocal();
  },
  onRemoteSettings(d) { Object.assign(state, d); cacheCloud(); rerender(); },
  onRemoteTx(list) { state.transactions = list; cacheCloud(); rerender(); },
  onLoans(list) {
    sharedLoans = list;
    renderHomeLoans();
    if ($('#dlgLoans').classList.contains('show')) renderLoansDialog();
    if ($('#dlgLoanDetail').classList.contains('show')) {
      if (findLoan(viewingLoanId)) renderLoanDetail(); else closeDialog('dlgLoanDetail');
    }
  },
  onBooks(list) {
    books = list.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
    if (currentBookId && !books.find(b => b.id === currentBookId)) currentBookId = null;
    if (currentView === 'shared') renderShared();
    if (currentView === 'home') renderHomeBooks();
  },
  onBookItems(id, items) {
    bookItems[id] = items;
    reconcileOwedTx(id);
    if (currentView === 'shared') renderShared();
    if (currentView === 'home') renderHomeBooks();
  },
};
function cacheCloud() { if (cloudUser) try { localStorage.setItem('hb-cloud-' + cloudUser.uid, JSON.stringify(state)); } catch {} }

// 遠端更新時重畫目前頁面（正在打字就先不動）
function rerender() {
  applyRecurring();
  const a = document.activeElement;
  if (a && a.closest && a.closest('.view') && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return;
  if (currentView === 'home') renderHome();
  else if (currentView === 'calendar') renderCalendar();
  else if (currentView === 'budget') renderBudget();
  else if (currentView === 'profile') renderProfile();
  else if (currentView === 'shared') renderShared();
  else if (currentView === 'accounts') renderAccountsView();
  if ($('#dlgReimbList').classList.contains('show')) renderReimb();
  if ($('#dlgInstList').classList.contains('show')) renderInstallments();
  if ($('#dlgRecurList').classList.contains('show')) renderRecurring();
}

// ============================================
// === 分帳
// ============================================
const BOOK_EMOJIS = ['🏠', '✈️', '🍽️', '💑', '👨‍👩‍👧', '👵', '🎉', '🛒', '🚗', '💼', '🐱', '🎮', '🏕️'];
// 帳本用途 → 預設分類（之後可在帳本設定增刪）
const BOOK_TEMPLATES = [
  { k: 'trip', name: '出遊', emoji: '✈️', cats: ['餐飲', '交通', '住宿', '門票', '購物', '其他'] },
  { k: 'home', name: '室友・家用', emoji: '🏠', cats: ['房租', '水電瓦斯', '網路', '日用品', '餐飲', '其他'] },
  { k: 'care', name: '照顧家人', emoji: '👵', cats: ['看護', '醫療掛號', '藥品', '尿布耗材', '營養品', '生活費', '交通', '其他'] },
  { k: 'other', name: '其他', emoji: '🎉', cats: ['餐飲', '交通', '購物', '其他'] },
];
const DEFAULT_BOOK_CATS = ['餐飲', '交通', '住宿', '購物', '日用品', '醫療', '其他'];
const bookCats = (book) => (book && book.cats && book.cats.length) ? book.cats : DEFAULT_BOOK_CATS;

// 邀請連結：?join=<bookId>
function captureJoinLink() {
  const p = new URLSearchParams(location.search);
  const lj = p.get('loan');
  if (lj) {
    localStorage.setItem('hb-pending-loan', lj);
    history.replaceState(null, '', location.pathname);
    if (localStorage.getItem(MODE_KEY) === 'local') showAuth();
  }
  const j = p.get('join');
  if (j) {
    localStorage.setItem('hb-pending-join', j);
    history.replaceState(null, '', location.pathname);
    if (localStorage.getItem(MODE_KEY) === 'local') {
      // 只用手機模式的人點了邀請連結 → 要登入
      showAuth();
    }
  }
}
function parseJoinCode(text) {
  const t = (text || '').trim();
  const m = t.match(/[?&]join=([A-Za-z0-9]+)/);
  if (m) return m[1];
  return /^[A-Za-z0-9]{15,30}$/.test(t) ? t : null;
}
async function handlePendingJoin() {
  const lid = localStorage.getItem('hb-pending-loan');
  if (lid && cloudUser && window.Cloud) { localStorage.removeItem('hb-pending-loan'); await joinLoanById(lid); }
  const id = localStorage.getItem('hb-pending-join');
  if (!id || !cloudUser || !window.Cloud) return;
  localStorage.removeItem('hb-pending-join');
  await joinBookById(id);
}
async function joinBookById(id) {
  try {
    const b = await window.Cloud.joinBook(id);
    toast(`已加入「${b.name}」`);
    currentBookId = id;
    bookTab = 'items';
    switchView('shared');
    if (!(b.me || {})[cloudUser.uid]) setTimeout(() => openBookForm(books.find(x => x.id === id) || b, true), 400);
  } catch (e) {
    toast(e.message === 'not-found' ? '找不到這本帳本，連結可能失效了' : '加入失敗，請再試一次');
  }
}

function memberName(book, id) { return id === FUND ? '公基金' : (book.members.find(m => m.id === id) || {}).name || '（已移除）'; }
function memberColor(book, id) {
  const i = book.members.findIndex(m => m.id === id);
  return MEMBER_COLORS[(i < 0 ? 0 : i) % MEMBER_COLORS.length];
}
function myMemberId(book) { return cloudUser && book.me ? book.me[cloudUser.uid] : null; }
function avatarHtml(book, id) {
  if (id === FUND) return `<div class="avatar" style="background:#E8B33A">🏦</div>`;
  const n = memberName(book, id);
  return `<div class="avatar" style="background:${memberColor(book, id)}">${escapeHtml([...n][0] || '?')}</div>`;
}
const round2 = (n) => Math.round(n * 100) / 100;
const fmt2 = (n) => {
  const v = Math.abs(round2(n));
  return Number.isInteger(v) ? v.toLocaleString('en-US') : v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

// 公基金：繳款（kind 'deposit'）進公基金，付款人選「公基金」的支出從公基金扣
const FUND = 'fund';
const isExp = (it) => !it.kind || it.kind === 'expense';
function bookFund(book) {
  const items = bookItems[book.id] || [];
  const dep = round2(items.filter(it => it.kind === 'deposit').reduce((s, it) => s + it.amount, 0));
  const spent = round2(items.filter(it => isExp(it) && it.payer === FUND).reduce((s, it) => s + it.amount, 0));
  return { dep, spent, left: round2(dep - spent) };
}
function bookBalances(book) {
  const bal = {};
  book.members.forEach(m => { bal[m.id] = 0; });
  (bookItems[book.id] || []).forEach(it => {
    if (it.kind === 'settle') {
      bal[it.from] = (bal[it.from] || 0) + it.amount;
      bal[it.to] = (bal[it.to] || 0) - it.amount;
    } else if (it.kind === 'deposit') {
      bal[it.from] = (bal[it.from] || 0) + it.amount;   // 繳進公基金 = 先出了錢
    } else {
      if (it.payer !== FUND) bal[it.payer] = (bal[it.payer] || 0) + it.amount;
      Object.entries(it.shares || {}).forEach(([mid, a]) => { bal[mid] = (bal[mid] || 0) - a; });
    }
  });
  // 公基金裡還沒花掉的錢算大家平均持有，這樣「每個月固定繳一樣多」的人彼此是結清的
  const left = bookFund(book).left;
  const ids = book.members.map(m => m.id);
  if (Math.abs(left) > 0.004 && ids.length) ids.forEach(id => { bal[id] -= left / ids.length; });
  delete bal[FUND];
  Object.keys(bal).forEach(k => { bal[k] = round2(bal[k]); });
  return bal;   // 正 = 應該收回、負 = 應該付出
}
// 用最少筆數算出「誰付給誰」
function settleSuggestions(bal) {
  const cred = [], debt = [];
  Object.entries(bal).forEach(([id, v]) => {
    if (v > 0.004) cred.push({ id, v });
    else if (v < -0.004) debt.push({ id, v: -v });
  });
  cred.sort((a, b) => b.v - a.v); debt.sort((a, b) => b.v - a.v);
  const out = [];
  let i = 0, j = 0;
  while (i < debt.length && j < cred.length) {
    const amt = round2(Math.min(debt[i].v, cred[j].v));
    if (amt > 0) out.push({ from: debt[i].id, to: cred[j].id, amount: amt });
    debt[i].v = round2(debt[i].v - amt); cred[j].v = round2(cred[j].v - amt);
    if (debt[i].v <= 0.004) i++;
    if (cred[j].v <= 0.004) j++;
  }
  return out;
}
function bookTotal(book) {
  return round2((bookItems[book.id] || []).filter(isExp).reduce((s, it) => s + it.amount, 0));
}

let bookKind = 'split';   // 分帳頁上方切換：分帳（含公基金）／共享帳本
function renderShared() {
  const root = $('#sharedRoot');
  const book = currentBookId && books.find(b => b.id === currentBookId);
  if (book) { renderBookDetail(root, book); return; }
  currentBookId = null;

  let html = `<div class="page-head">
    <div class="page-title">分帳</div>
    ${cloudUser ? `<button class="icon-btn" id="btnNewBook" aria-label="新增帳本"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></button>` : ''}
  </div>`;
  if (!cloudUser) {
    html += `<div class="card need-login">
      <div class="empty" style="padding:10px 0 4px"><p>分帳要登入才能用</p><small>登入後可以邀請家人、室友、旅伴一起記</small></div>
      <button class="btn-primary" id="btnSharedLogin" style="width:100%;margin:14px 0 0">登入</button>
    </div>`;
    root.innerHTML = html;
    $('#btnSharedLogin').onclick = showAuth;
    return;
  }
  html += `<div class="pane-switch" id="bookKindSwitch"><button data-k="split" class="${bookKind === 'split' ? 'active' : ''}">分帳</button><button data-k="shared" class="${bookKind === 'shared' ? 'active' : ''}">共享帳本</button></div>`;
  const shown = books.filter(b => !!b.shared === (bookKind === 'shared'));
  if (shown.length === 0) {
    html += `<div class="card" style="margin:0 14px"><div class="empty"><p>尚無${bookKind === 'shared' ? '共享帳本' : '分帳'}</p></div></div>`;
  } else {
    html += shown.map(b => {
      const me = myMemberId(b);
      const bal = bookBalances(b);
      let side = `<div class="amt">$${fmt2(bookTotal(b))}</div><small>總花費</small>`;
      const hasItems = (bookItems[b.id] || []).length > 0;
      if (b.shared) {
        const m = sharedMonth(b);
        side = m.budget ? `<div class="amt ${m.left < 0 ? 'neg' : ''}">$${fmt2(m.left)}</div><small>本月預算還剩</small>` : `<div class="amt">$${fmt2(m.spent)}</div><small>本月支出</small>`;
      } else if (!hasItems) side = `<div class="amt" style="color:var(--ink-mute)">—</div><small>還沒有記錄</small>`;
      else if (me && bal[me] !== undefined) {
        const v = bal[me];
        side = Math.abs(v) < 0.005
          ? `<div class="amt" style="color:var(--ink-mute)">已結清</div><small>總花費 $${fmt2(bookTotal(b))}</small>`
          : `<div class="amt ${v > 0 ? 'pos' : 'neg'}">$${fmt2(v)}</div><small>${v > 0 ? '應收' : '應付'}</small>`;
      }
      return `<div class="book-card" data-book="${b.id}">
        <div class="book-ico">${iconHtml(null, b.emoji || '🏠')}</div>
        <div class="book-body">
          <div class="book-name">${escapeHtml(b.name)}${b.shared ? '<em class="book-kind">共享</em>' : ''}</div>
          <div class="book-meta">${b.purpose ? escapeHtml(b.purpose) : b.members.map(m => escapeHtml(m.name)).join('、')}</div>
        </div>
        <div class="book-side">${side}</div>
      </div>`;
    }).join('');
  }
  html += `<div class="join-row">
    <input id="joinInput" type="text" placeholder="貼上邀請連結加入帳本" />
    <button class="mini-btn" id="btnJoin">加入</button>
  </div>`;
  root.innerHTML = html;
  $('#btnNewBook').onclick = () => { openBookForm(null); if (bookKind === 'shared') { bookForm.shared = true; renderBookForm(); } };
  $$('#bookKindSwitch [data-k]').forEach(b => { b.onclick = () => { bookKind = b.dataset.k; renderShared(); }; });
  root.querySelectorAll('.book-card').forEach(el => {
    el.onclick = () => { currentBookId = el.dataset.book; bookTab = 'items'; window.scrollTo(0, 0); renderShared(); };
  });
  $('#btnJoin').onclick = () => {
    const id = parseJoinCode($('#joinInput').value);
    if (!id) { toast('看不懂這個連結'); return; }
    $('#joinInput').value = '';
    joinBookById(id);
  };
}

function sharedMonth(book, ym = todayISO().slice(0, 7)) {
  const list = (bookItems[book.id] || []).filter(it => isExp(it) && it.date.startsWith(ym));
  const spent = round2(list.reduce((s, it) => s + it.amount, 0));
  const budget = Number(book.budget) || 0;
  return { spent, budget, left: round2(budget - spent) };
}
function renderBookDetail(root, book) {
  bookKind = book.shared ? 'shared' : 'split';
  if (book.shared && bookTab === 'settle') bookTab = 'items';
  const items = (bookItems[book.id] || []).slice().sort((a, b) => b.date.localeCompare(a.date) || (b.createdAt || 0) - (a.createdAt || 0));
  const me = myMemberId(book);
  const bal = bookBalances(book);
  const total = bookTotal(book);
  const hasItems = items.length > 0;

  let mine = `<div class="mine" id="btnPickMe">設定本人身分 ›</div>`;
  if (me && bal[me] !== undefined && !hasItems) {
    mine = `<div class="mine" style="cursor:default">還沒有共同支出，記第一筆吧</div>`;
  } else if (me && bal[me] !== undefined) {
    const v = bal[me];
    mine = `<div class="mine" id="btnGoSettle">${Math.abs(v) < 0.005 ? '已結清' : v > 0 ? `應收 <b>$${fmt2(v)}</b>` : `應付 <b>$${fmt2(v)}</b>`} ›</div>`;
  }

  let html = `<div class="page-head">
    <button class="icon-btn" id="btnBookBack" aria-label="返回"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6 L9 12 L15 18"/></svg></button>
    <div class="page-title">${escapeHtml(book.name)}${book.purpose ? `<small class="book-purpose">${escapeHtml(book.purpose)}</small>` : ''}</div>
    <button class="icon-btn" id="btnShareBook" aria-label="邀請"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><path d="M19 8v6M16 11h6"/></svg></button>
    <button class="icon-btn" id="btnEditBook" aria-label="設定"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4v16h16v-7"/><path d="M18.5 2.5a2.121 2.121 0 113 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></button>
  </div>
  <div class="book-hero">
    <div class="lbl">總花費</div>
    <div class="big">$${fmt2(total)}</div>
    <div class="row">${book.members.map(m => `<span class="chip${m.id === me ? ' me' : ''}">${escapeHtml(m.name)}${m.id === me ? '（我）' : ''}</span>`).join('')}</div>
    ${book.fund ? (() => { const f = bookFund(book); return `<div class="mine fund-line" id="btnGoFund">🏦 公基金剩 <b>$${fmt2(f.left)}</b><small>繳了 $${fmt2(f.dep)} · 用掉 $${fmt2(f.spent)}</small></div>`; })() : ''}
    ${book.shared ? (() => { const m = sharedMonth(book); return m.budget
      ? `<div class="mine shared-budget" style="cursor:default">本月預算還剩 <b class="${m.left < 0 ? 'neg' : ''}">$${fmt2(m.left)}</b><small>預算 $${fmt2(m.budget)} · 已花 $${fmt2(m.spent)}</small><i class="sb-bar"><i style="width:${Math.min(100, Math.round(m.spent / m.budget * 100))}%"></i></i></div>`
      : `<div class="mine" style="cursor:default">本月支出 <b>$${fmt2(m.spent)}</b></div>`; })() : mine}
  </div>
  <div class="seg book-tabs" id="bookTabs">
    <button data-tab="items" class="${bookTab === 'items' ? 'active' : ''}">明細</button>
    <button data-tab="stats" class="${bookTab === 'stats' ? 'active' : ''}">分類統計</button>
    ${book.shared ? '' : `<button data-tab="settle" class="${bookTab === 'settle' ? 'active' : ''}">結算</button>`}
  </div>`;

  if (bookTab === 'stats') {
    const exps = items.filter(isExp);
    const months = [...new Set(exps.map(it => it.date.slice(0, 7)))].sort().reverse();
    if (!bookStatMonth || (bookStatMonth !== 'all' && !months.includes(bookStatMonth))) bookStatMonth = months[0] || 'all';
    const list = bookStatMonth === 'all' ? exps : exps.filter(it => it.date.startsWith(bookStatMonth));
    const sum = round2(list.reduce((s, it) => s + it.amount, 0));
    const byCat = {};
    list.forEach(it => { const c = it.cat || '未分類'; byCat[c] = round2((byCat[c] || 0) + it.amount); });
    const cats = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
    const byPayer = {};
    list.forEach(it => { byPayer[it.payer] = round2((byPayer[it.payer] || 0) + it.amount); });
    const mLabel = (m) => m === 'all' ? '全部' : `${+m.slice(0, 4) === new Date().getFullYear() ? '' : m.slice(0, 4) + '/'}${+m.slice(5)}月`;
    html += exps.length === 0
      ? `<div class="card" style="margin:0 14px"><div class="empty"><p>還沒有共同支出</p></div></div>`
      : `<div class="chip-pick" id="bookStatMonths" style="margin:0 14px 12px">${['all', ...months].map(m => `<button data-m="${m}" class="${bookStatMonth === m ? 'active' : ''}">${mLabel(m)}</button>`).join('')}</div>
    <div class="card" style="margin:0 14px 12px">
      <div class="card-head"><div class="card-title">${mLabel(bookStatMonth)}花費</div><div class="card-title" style="color:var(--ink)">$${fmt2(sum)}</div></div>
      ${cats.map(([c, v]) => `<div class="cat-bar">
        <div class="cat-bar-top"><span>${escapeHtml(c)}</span><span>$${fmt2(v)}<small>${sum ? Math.round(v / sum * 100) : 0}%</small></span></div>
        <div class="cat-bar-track"><i style="width:${sum ? v / sum * 100 : 0}%"></i></div>
      </div>`).join('')}
    </div>
    <div class="card" style="margin:0 14px 12px">
      <div class="card-head"><div class="card-title">誰付的</div></div>
      ${[{ id: FUND, name: '公基金' }, ...book.members].filter(m => byPayer[m.id]).map(m => `<div class="bal-row">
        ${avatarHtml(book, m.id)}
        <div class="bal-name">${escapeHtml(m.name)}${m.id === me ? '（我）' : ''}</div>
        <div class="tx-amount neutral">$${fmt2(byPayer[m.id])}</div>
      </div>`).join('')}
    </div>`;
    if (book.fund) {
      const deps = items.filter(it => it.kind === 'deposit' && (bookStatMonth === 'all' || it.date.startsWith(bookStatMonth)));
      const f = bookFund(book);
      html += `<div class="card" style="margin:0 14px 12px">
        <div class="card-head"><div class="card-title">🏦 公基金${bookStatMonth === 'all' ? '' : ' · ' + mLabel(bookStatMonth) + '繳款'}</div><div class="card-title" style="color:var(--ink)">剩 $${fmt2(f.left)}</div></div>
        ${book.members.map(m => { const v = round2(deps.filter(d => d.from === m.id).reduce((s, d) => s + d.amount, 0)); return `<div class="bal-row">
          ${avatarHtml(book, m.id)}
          <div class="bal-name">${escapeHtml(m.name)}${m.id === me ? '（我）' : ''}</div>
          <div class="tx-amount ${v ? 'income' : 'neutral'}">${v ? '繳 $' + fmt2(v) : '還沒繳'}</div>
        </div>`; }).join('')}
      </div>`;
    }
    root.innerHTML = html;
    bindBookDetail(book);
    root.querySelectorAll('#bookStatMonths button').forEach(b => { b.onclick = () => { bookStatMonth = b.dataset.m; renderShared(); }; });
    return;
  }

  if (bookTab === 'items') {
    const exps = items.filter(it => it.kind !== 'settle');
    if (exps.length === 0) {
      html += `<div class="card" style="margin:0 14px"><div class="empty"><p>還沒有共同支出</p><small>按下方「記一筆支出」</small></div></div>`;
    } else {
      let lastDate = '';
      html += `<div style="margin:0 14px">`;
      let open = false;
      exps.forEach(it => {
        if (it.date !== lastDate) {
          if (open) html += `</div>`;
          const wd = ['日','一','二','三','四','五','六'][new Date(it.date + 'T00:00:00').getDay()];
          html += `<div class="date-sep">${it.date.slice(5).replace('-', '/')}（${wd}）</div><div class="tx-card">`;
          open = true; lastDate = it.date;
        }
        if (it.kind === 'deposit') {
          html += `<div class="tx-item" data-deposit="${it.id}">
            ${avatarHtml(book, it.from)}
            <div class="tx-body">
              <div class="tx-title">${escapeHtml(memberName(book, it.from))} 繳公基金</div>
              <div class="tx-meta"><span class="pill green">公基金</span>${it.note ? ' ' + escapeHtml(it.note) : ''}</div>
            </div>
            <div class="tx-amount income"><small>存入</small>$${fmt2(it.amount)}</div>
          </div>`;
          return;
        }
        const n = Object.keys(it.shares || {}).length;
        // 右邊直接寫「這筆對我的結果」：我付的 → 應收（總額 − 我的份）；別人付的 → 應付我的份
        let right = `<div class="tx-amount neutral">$${fmt2(it.amount)}</div>`;
        if (me) {
          const myShare = (it.shares || {})[me] || 0;
          const net = it.payer === me ? round2(it.amount - myShare) : -myShare;
          if (it.payer === FUND) right = `<div class="tx-amount neutral"><small>公基金付</small>$${fmt2(it.amount)}</div>`;
          else if (book.shared) right = `<div class="tx-amount expense"><small>${escapeHtml(memberName(book, it.payer))}</small>$${fmt2(it.amount)}</div>`;
          else
          right = Math.abs(net) < 0.005
            ? `<div class="tx-amount neutral"><small>${it.payer === me ? '僅本人分攤' : '無分攤'}</small></div>`
            : `<div class="tx-amount ${net > 0 ? 'income' : 'expense'}"><small>${net > 0 ? '應收' : '應付'}</small>$${fmt2(net)}</div>`;
        }
        html += `<div class="tx-item" data-item="${it.id}">
          ${avatarHtml(book, it.payer)}
          <div class="tx-body">
            <div class="tx-title">${escapeHtml(it.title || '共同支出')}</div>
            <div class="tx-meta">${it.cat ? `<span class="pill gray">${escapeHtml(it.cat)}</span> ` : ''}${it.payer === FUND ? '公基金' : escapeHtml(memberName(book, it.payer))} 付 $${fmt2(it.amount)}${book.shared ? '' : ` · ${n} 人${it.mode === 'custom' ? '自訂分' : '平分'}`}</div>
          </div>
          ${right}
        </div>`;
      });
      if (open) html += `</div>`;
      html += `</div>`;
    }
  } else {
    const sugg = settleSuggestions(bal);
    html += `<div class="card" style="margin:0 14px 12px">
      <div class="card-head"><div class="card-title">怎麼還最簡單</div></div>
      ${!hasItems ? `<div class="empty" style="padding:12px 0 4px"><p>還沒有記錄</p></div>` : sugg.length === 0 ? `<div class="all-clear">大家都結清了 ✓</div>` : sugg.map((s, i) => `
        <div class="settle-row">
          ${avatarHtml(book, s.from)}
          <div class="settle-txt"><b>${escapeHtml(memberName(book, s.from))}</b> 給 <b>${escapeHtml(memberName(book, s.to))}</b><span class="amt">$${fmt2(s.amount)}</span><br/><span class="pill pink">待付款</span></div>
          <button class="mini-btn ghost" data-settle="${i}">${s.to === me ? '已收款' : s.from === me ? '已付款' : '標記已付'}</button>
        </div>`).join('')}
    </div>
    <div class="card" style="margin:0 14px 12px">
      <div class="card-head"><div class="card-title">每個人的狀況</div></div>
      ${book.members.map(m => {
        const v = bal[m.id] || 0;
        const paid = round2((bookItems[book.id] || []).filter(it => isExp(it) && it.payer === m.id).reduce((s, it) => s + it.amount, 0));
        const owe = round2((bookItems[book.id] || []).filter(isExp).reduce((s, it) => s + ((it.shares || {})[m.id] || 0), 0));
        const dep = round2((bookItems[book.id] || []).filter(it => it.kind === 'deposit' && it.from === m.id).reduce((s, it) => s + it.amount, 0));
        return `<div class="bal-row">
          ${avatarHtml(book, m.id)}
          <div class="bal-name">${escapeHtml(m.name)}${m.id === me ? '（我）' : ''}<small>${book.fund ? `繳公基金 $${fmt2(dep)} · ` : ''}墊付 $${fmt2(paid)} · 該負擔 $${fmt2(owe)}</small></div>
          <div class="tx-amount ${!hasItems || Math.abs(v) < 0.005 ? 'neutral' : v > 0 ? 'income' : 'expense'}">${!hasItems ? '—' : Math.abs(v) < 0.005 ? '結清' : (v > 0 ? '收 $' : '付 $') + fmt2(v)}</div>
        </div>`;
      }).join('')}
    </div>`;
    const settles = items.filter(it => it.kind === 'settle');
    if (settles.length) {
      html += `<div class="card" style="margin:0 14px 12px">
        <div class="card-head"><div class="card-title">還款紀錄</div></div>
        <div class="tx-card">${settles.map(it => `
          <div class="tx-item" data-settle-item="${it.id}">
            ${avatarHtml(book, it.from)}
            <div class="tx-body">
              <div class="tx-title">${escapeHtml(memberName(book, it.from))} → ${escapeHtml(memberName(book, it.to))}</div>
              <div class="tx-meta">${it.date.slice(5).replace('-', '/')}</div>
            </div>
            <div class="tx-amount neutral">$${fmt2(it.amount)}</div>
          </div>`).join('')}</div>
      </div>`;
    }
    root.innerHTML = html;
    bindBookDetail(book);
    root.querySelectorAll('[data-settle]').forEach(btn => {
      btn.onclick = async () => {
        const s = sugg[+btn.dataset.settle];
        if (s.to === me || s.from === me) { openSettle(book, s, me); return; }
        if (!confirm(`確定 ${memberName(book, s.from)} 已經把 $${fmt2(s.amount)} 給 ${memberName(book, s.to)} 了嗎？\n\n確定後會記一筆還款，這筆就算結清。`)) return;
        await window.Cloud.saveItem(book.id, { id: uid(), kind: 'settle', from: s.from, to: s.to, amount: s.amount, date: todayISO(), createdAt: Date.now(), createdBy: cloudUser.uid });
        toast('已記錄還款');
      };
    });
    root.querySelectorAll('[data-settle-item]').forEach(el => {
      el.onclick = async () => {
        if (!confirm('刪除這筆還款紀錄？')) return;
        await window.Cloud.deleteItem(book.id, el.dataset.settleItem);
        const ti = state.transactions.findIndex(t => t.id === 'st_' + el.dataset.settleItem);
        if (ti >= 0) { state.transactions.splice(ti, 1); saveData(); rerender(); }
        toast('已刪除');
      };
    });
    return;
  }
  html += book.fund
    ? `<div class="book-actions"><button class="btn-primary" id="btnAddShared">＋ 記一筆支出</button><button class="btn-primary fund" id="btnAddDeposit">🏦 繳公基金</button></div>`
    : `<button class="btn-primary" id="btnAddShared" style="margin-top:16px">＋ ${book.shared ? '記一筆支出' : '記一筆共同支出'}</button>`;
  root.innerHTML = html;
  bindBookDetail(book);
  $('#btnAddShared').onclick = () => openSharedForm();
  if (book.fund) $('#btnAddDeposit').onclick = () => openDepositForm();
  root.querySelectorAll('[data-deposit]').forEach(el => {
    el.onclick = () => openDepositForm((bookItems[book.id] || []).find(x => x.id === el.dataset.deposit));
  });
  root.querySelectorAll('[data-item]').forEach(el => {
    el.onclick = () => openSharedForm((bookItems[book.id] || []).find(x => x.id === el.dataset.item));
  });
}

function bindBookDetail(book) {
  $('#btnBookBack').onclick = () => { currentBookId = null; renderShared(); };
  $('#btnEditBook').onclick = () => openBookForm(book);
  $('#btnShareBook').onclick = () => shareBook(book);
  $$('#bookTabs button').forEach(b => { b.onclick = () => { bookTab = b.dataset.tab; renderShared(); }; });
  const pick = $('#btnPickMe'); if (pick) pick.onclick = () => openBookForm(book, true);
  const gs = $('#btnGoSettle'); if (gs) gs.onclick = () => { bookTab = 'settle'; renderShared(); };
  const gf = $('#btnGoFund'); if (gf) gf.onclick = () => { bookTab = 'stats'; renderShared(); };
}

async function shareBook(book) {
  const url = `${location.origin}${location.pathname}?join=${book.id}`;
  const text = `一起用「CoWallet」記「${book.name}」的共同支出，點連結加入：`;
  if (navigator.share) {
    try { await navigator.share({ title: 'CoWallet', text, url }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(`${text}\n${url}`); toast('邀請連結已複製，貼給對方就好'); }
  catch { prompt('複製這個連結傳給對方：', url); }
}

// --- 帳本 新增 / 編輯 ---
let bookForm = null;   // { id, name, emoji, members:[{id,name}], me }
let bookStatMonth = null;
// 「從我的哪個帳戶付」：在個人帳記一筆，id 固定 bk_<項目id>，改/刪共同項目會跟著改/刪
const LINK_WALLET_KEY = 'hb-link-wallet';
function linkedTx(itemId) { return state.transactions.find(t => t.id === 'bk_' + itemId); }
function defaultLinkWallet() {
  const w = localStorage.getItem(LINK_WALLET_KEY);
  // 上次選「不記到個人帳」也不沿用，避免之後漏記；預設回到上次用的帳戶
  return ensureAccounts().some(x => x.id === w) ? w : defaultAccount();
}
function renderLinkWallet(wrapSel, pickSel, show, cur, onPick) {
  $(wrapSel).hidden = !show;
  if (!show) return;
  const w = $(pickSel);
  w.innerHTML = '';
  [...ensureAccounts().map(x => ({ id: x.id, name: x.name, a: x })), { id: '', name: '不記到個人帳' }].forEach(o => {
    const b = document.createElement('button');
    b.type = 'button';
    if (o.a) { b.innerHTML = `${acctIconHtml(o.a, 18)} ${escapeHtml(o.name)}`; b.classList.add('with-ico'); } else b.textContent = o.name;
    b.classList.toggle('active', cur === o.id);
    b.onclick = () => onPick(o.id);
    w.appendChild(b);
  });
}
// 分帳還款：我收到錢 → 錢進帳戶；我還錢 → 從帳戶扣。記成「轉帳」，不算收支、不動預算
let stForm = null;
function openSettle(book, s, me) {
  const accts = ensureAccounts().filter(a => a.type !== 'card' || s.from === me);
  const def = accts.find(a => a.type === 'cash') || accts[0];
  stForm = { book, s, me, acct: def ? def.id : '' };
  const inMe = s.to === me;
  $('#stTitle').textContent = inMe ? `收款・${memberName(book, s.from)}` : `付款・${memberName(book, s.to)}`;
  $('#stAmt').textContent = '$' + fmt2(s.amount);
  $('#stAcctLbl').textContent = inMe ? '存入帳戶' : '付款帳戶';
  const draw = () => {
    $('#stAccts').innerHTML = accts.map(a => `<button class="wallet-chip with-ico ${a.id === stForm.acct ? 'active' : ''}" data-st="${a.id}">${acctIconHtml(a, 18)} ${escapeHtml(a.name)}</button>`).join('');
    $$('#stAccts [data-st]').forEach(b => { b.onclick = () => { stForm.acct = b.dataset.st; draw(); }; });
  };
  draw();
  openDialog('dlgSettle');
}
async function saveSettle() {
  if (!stForm) return;
  if (stForm.reimb) { saveReimbIn(); return; }
  const { book, s, me, acct } = stForm;
  const id = uid();
  await window.Cloud.saveItem(book.id, { id, kind: 'settle', from: s.from, to: s.to, amount: s.amount, date: todayISO(), createdAt: Date.now(), createdBy: cloudUser.uid });
  if (acct) {
    if (!state.tags.includes('轉帳')) state.tags.push('轉帳');
    state.tagEmojis['轉帳'] = '⇄';
    const inMe = s.to === me;
    const other = memberName(book, inMe ? s.from : s.to);
    state.transactions.push({ id: 'st_' + id, wallet: '', account: acct, type: inMe ? 'income' : 'expense', amount: s.amount, tag: '轉帳',
      note: `${book.name}・${inMe ? '收款・' + other : '付款・' + other}`.slice(0, 50), date: todayISO(), link: { book: book.id, settle: id } });
    saveData(); rerender();
  }
  stForm = null;
  closeDialog('dlgSettle');
  toast('已記錄還款');
}
function syncLinkedTx(book, item, walletId, share, tag, title) {
  const id = 'bk_' + item.id;
  const i = state.transactions.findIndex(t => t.id === id);
  if (walletId) localStorage.setItem(LINK_WALLET_KEY, walletId);
  if (!walletId) { if (i >= 0) { state.transactions.splice(i, 1); saveData(); } return; }
  const wal = (state.wallets.find(w => w.id === currentWallet) || state.wallets[0] || {}).id || '';
  const tx = { id, wallet: wal, account: walletId, type: 'expense', amount: item.amount, tag, note: `${book.name}・${title}`.slice(0, 50), date: item.date,
    link: { book: book.id, item: item.id, share: round2(share) } };
  if (i >= 0) state.transactions[i] = tx; else state.transactions.push(tx);
  saveData();
}
// 別人先付、我有分到的共同支出 → 自動記成我的支出（只記我那一份，不動任何帳戶餘額）
function reconcileOwedTx(bookId) {
  const book = books.find(b => b.id === bookId);
  if (!book || !state || !Array.isArray(state.transactions)) return;
  const me = myMemberId(book);
  if (!me) return;
  const items = bookItems[bookId] || [];
  const want = {};
  items.forEach(it => {
    if (it.kind !== 'expense' || it.payer === me || it.payer === FUND) return;
    const share = round2((it.shares || {})[me] || 0);
    if (share <= 0) return;
    const payer = (book.members.find(m => m.id === it.payer) || {}).name || '別人';
    want['bk_' + it.id] = { it, share, payer };
  });
  let changed = false;
  // 刪掉已經不該存在的（項目刪了、改成我付、我沒分到）
  for (let i = state.transactions.length - 1; i >= 0; i--) {
    const t = state.transactions[i];
    if (t.link && t.link.owed && t.link.book === bookId && !want[t.id]) { state.transactions.splice(i, 1); changed = true; }
  }
  Object.entries(want).forEach(([id, { it, share, payer }]) => {
    const i = state.transactions.findIndex(t => t.id === id);
    const old = i >= 0 ? state.transactions[i] : null;
    if (old && !(old.link && old.link.owed)) return;   // 我自己付的那種，交給 syncLinkedTx
    const tx = {
      id, wallet: old ? old.wallet : ((state.wallets[0] || {}).id || ''), type: 'expense', amount: share,
      tag: '共同支出', note: `${book.name}・${it.title || it.cat || '共同支出'}（${payer} 代墊）`.slice(0, 50), date: it.date,
      link: { book: bookId, item: it.id, share, owed: true },
    };
    if (old && JSON.stringify(old) === JSON.stringify(tx)) return;
    if (i >= 0) state.transactions[i] = tx; else state.transactions.push(tx);
    changed = true;
  });
  if (changed) { saveData(); rerender(); }
}
function removeLinkedTx(itemId) {
  const i = state.transactions.findIndex(t => t.id === 'bk_' + itemId);
  if (i >= 0) { state.transactions.splice(i, 1); saveData(); }
}
let depForm = null;
function openDepositForm(item = null) {
  const book = books.find(b => b.id === currentBookId);
  if (!book) return;
  depForm = { id: item ? item.id : null, createdAt: item ? item.createdAt : null, from: item ? item.from : (myMemberId(book) || book.members[0].id),
    wallet: item ? ((linkedTx(item.id) || {}).account || '') : defaultLinkWallet() };
  $('#depTitle').textContent = item ? '編輯公基金繳款' : '繳公基金';
  $('#btnDeleteDep').hidden = !item;
  $('#depAmount').value = item ? item.amount : '';
  $('#depDate').value = item ? item.date : todayISO();
  $('#depNote').value = item ? (item.note || '') : '';
  renderDepForm();
  openDialog('dlgDeposit');
  if (!item) setTimeout(() => $('#depAmount').focus(), 80);
}
function renderDepForm() {
  const book = books.find(b => b.id === currentBookId);
  const w = $('#depWho');
  w.innerHTML = '';
  book.members.forEach(m => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = m.name;
    b.className = depForm.from === m.id ? 'active' : '';
    b.onclick = () => { depForm.from = m.id; renderDepForm(); };
    w.appendChild(b);
  });
  renderLinkWallet('#depWalletWrap', '#depWallet', depForm.from === myMemberId(book), depForm.wallet, (id) => { depForm.wallet = id; renderDepForm(); });
}
async function saveDeposit() {
  const amount = round2(parseFloat($('#depAmount').value) || 0);
  if (amount <= 0) { toast('請輸入金額'); return; }
  const item = { id: depForm.id || uid(), kind: 'deposit', from: depForm.from, amount, date: $('#depDate').value || todayISO(), note: $('#depNote').value.trim(), createdAt: depForm.createdAt || Date.now(), createdBy: cloudUser.uid };
  try {
    await window.Cloud.saveItem(currentBookId, item);
    const book = books.find(b => b.id === currentBookId);
    if (item.from === myMemberId(book)) syncLinkedTx(book, item, depForm.wallet, amount, '公基金', item.note ? `繳公基金（${item.note}）` : '繳公基金');
    else removeLinkedTx(item.id);
    closeDialog('dlgDeposit'); toast(depForm.id ? '已更新' : '已存入公基金 ✓'); }
  catch (e) { console.warn(e); toast('儲存失敗，請再試一次'); }
}
async function deleteDeposit() {
  if (!depForm.id || !confirm('刪除這筆公基金繳款？')) return;
  await window.Cloud.deleteItem(currentBookId, depForm.id);
  removeLinkedTx(depForm.id);
  closeDialog('dlgDeposit');
  toast('已刪除');
}
function openBookForm(book, focusMe = false) {
  if (!cloudUser) { showAuth(); return; }
  if (book) {
    bookForm = { id: book.id, name: book.name, emoji: book.emoji || '🏠', members: book.members.map(m => ({ ...m })), me: myMemberId(book) || null, ownerUid: book.ownerUid, cats: bookCats(book).slice(), fund: !!book.fund, shared: !!book.shared, budget: book.budget || 0, purpose: book.purpose || '', legacyFund: !!book.fund && !book.shared };
  } else {
    const myName = (cloudUser.name || cloudUser.email.split('@')[0] || '我').slice(0, 8);
    const mid = 'm' + uid();
    bookForm = { id: null, name: '', emoji: '🏠', members: [{ id: mid, name: myName }], me: mid, tpl: null, cats: DEFAULT_BOOK_CATS.slice(), importFrom: null, fund: false, shared: false, budget: 0, purpose: '' };
  }
  $('#bookPurpose').value = bookForm.purpose || '';
  $('#bookImportWrap').hidden = !!book || books.length === 0;
  $('#bookNewCat').value = '';
  $('#bookFormTitle').textContent = book ? '帳本設定' : '新增帳本';
  $('#bookBudget').value = bookForm.budget || '';
  $('#bookName').value = bookForm.name;
  $('#bookNewMember').value = '';
  $('#btnDeleteBook').hidden = !(book && book.ownerUid === cloudUser.uid);
  $('#btnLeaveBook').hidden = !(book && book.ownerUid !== cloudUser.uid);
  renderBookForm();
  openDialog('dlgBook');
  if (focusMe) setTimeout(() => $('#bookMeLabel').scrollIntoView({ behavior: 'smooth', block: 'center' }), 300);
}
function memberUsed(memberId) {
  if (!bookForm.id) return false;
  return (bookItems[bookForm.id] || []).some(it =>
    it.payer === memberId || it.from === memberId || it.to === memberId || (it.shares && it.shares[memberId] !== undefined));
}
function renderBookForm() {
  $('#bookEmojiBtn').textContent = bookForm.emoji;
  // 用途（只有新帳本）
  const tw = $('#bookTpl');
  tw.innerHTML = '';
  BOOK_TEMPLATES.forEach(t => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = `${t.emoji} ${t.name}`;
    b.className = bookForm.tpl === t.k ? 'active' : '';
    b.onclick = () => { bookForm.tpl = t.k; bookForm.emoji = t.emoji; bookForm.cats = t.cats.slice(); bookForm.fund = t.k === 'care'; renderBookForm(); };
    tw.appendChild(b);
  });
  // 從舊帳本帶入成員
  const iw = $('#bookImport');
  iw.innerHTML = '';
  books.forEach(bk => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = `${bk.emoji || '🏠'} ${bk.name}（${bk.members.length}人）`;
    b.className = bookForm.importFrom === bk.id ? 'active' : '';
    b.onclick = () => {
      if (bookForm.importFrom === bk.id) {
        const myName = (cloudUser.name || cloudUser.email.split('@')[0] || '我').slice(0, 8);
        const mid = 'm' + uid();
        Object.assign(bookForm, { importFrom: null, members: [{ id: mid, name: myName }], me: mid });
      } else {
        Object.assign(bookForm, { importFrom: bk.id, members: bk.members.map(m => ({ ...m })), me: myMemberId(bk) || null });
      }
      renderBookForm();
    };
    iw.appendChild(b);
  });
  const fw = $('#bookFund');
  const kind = bookForm.shared ? 'shared' : 'split';
  fw.innerHTML = `<button type="button" class="fund-opt${kind === 'split' ? ' active' : ''}"><b>💸 分帳</b><small>每筆設定分攤對象，結算應收／應付</small></button>
    <button type="button" class="fund-opt${kind === 'shared' ? ' active' : ''}"><b>🏠 共享帳本</b><small>成員共同記帳，付款人自行負擔；可設公基金、每月共享預算</small></button>`;
  const setKind = (k) => { bookForm.shared = k === 'shared'; if (k === 'split') bookForm.fund = !!bookForm.legacyFund; renderBookForm(); };
  fw.children[0].onclick = () => setKind('split');
  fw.children[1].onclick = () => setKind('shared');
  $('#bookBudgetWrap').hidden = !bookForm.shared;
  $('#bookFundRow').hidden = !bookForm.shared;
  $('#bookFundOn').checked = !!bookForm.fund;
  $('#bookFundOn').onchange = () => { bookForm.fund = $('#bookFundOn').checked; };
  // 分類
  const cw = $('#bookCats');
  cw.innerHTML = '';
  (bookForm.cats || []).forEach(c => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = c + '  ×';
    b.onclick = () => {
      if (bookForm.cats.length <= 1) { toast('至少留一個分類'); return; }
      bookForm.cats = bookForm.cats.filter(x => x !== c);
      renderBookForm();
    };
    cw.appendChild(b);
  });
  const wrap = $('#bookMembers');
  wrap.innerHTML = '';
  bookForm.members.forEach(m => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = m.name + '  ×';
    b.onclick = () => {
      if (bookForm.members.length <= 1) { toast('至少要有一位成員'); return; }
      if (memberUsed(m.id)) { toast(`${m.name} 已經有記錄，不能移除`); return; }
      if (!confirm(`移除成員「${m.name}」？`)) return;
      bookForm.members = bookForm.members.filter(x => x.id !== m.id);
      if (bookForm.me === m.id) bookForm.me = null;
      renderBookForm();
    };
    wrap.appendChild(b);
  });
  const mp = $('#bookMePick');
  mp.innerHTML = '';
  bookForm.members.forEach(m => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = m.name;
    b.className = bookForm.me === m.id ? 'active' : '';
    b.onclick = () => { bookForm.me = bookForm.me === m.id ? null : m.id; renderBookForm(); };
    mp.appendChild(b);
  });
}
function addBookMember() {
  const v = $('#bookNewMember').value.trim();
  if (!v) return;
  if (bookForm.members.some(m => m.name === v)) { toast('已經有這個名字'); return; }
  if (bookForm.members.length >= 20) { toast('最多 20 位成員'); return; }
  bookForm.members.push({ id: 'm' + uid(), name: v });
  $('#bookNewMember').value = '';
  renderBookForm();
}
async function saveBook() {
  if ($('#bookNewMember').value.trim()) addBookMember();
  const name = $('#bookName').value.trim();
  if (!name) { toast('請填帳本名稱'); return; }
  if (bookForm.members.length < 1) { toast('至少要有 1 位成員'); return; }
  const newCat = $('#bookNewCat').value.trim();
  if (newCat && !bookForm.cats.includes(newCat)) bookForm.cats.push(newCat);
  if (bookForm.id && !bookForm.fund && (bookItems[bookForm.id] || []).some(it => it.kind === 'deposit' || it.payer === FUND)) {
    toast('這本已經有公基金紀錄，不能關掉公基金'); return;
  }
  const data = { name, emoji: bookForm.emoji, members: bookForm.members, myMemberId: bookForm.me, cats: bookForm.cats, fund: !!bookForm.fund, shared: !!bookForm.shared, budget: bookForm.shared ? (parseFloat($('#bookBudget').value) || 0) : 0, purpose: $('#bookPurpose').value.trim() };
  const src = !bookForm.id && bookForm.importFrom ? books.find(b => b.id === bookForm.importFrom) : null;
  if (src) { data.importUids = src.memberUids || []; data.importMe = src.me || {}; }
  $('#btnSaveBook').disabled = true;
  try {
    if (bookForm.id) {
      await window.Cloud.updateBook(bookForm.id, data);
      toast('已更新');
    } else {
      const id = await window.Cloud.createBook(data);
      currentBookId = id; bookTab = 'items';
      toast(src ? `帳本建好了，${src.name} 的成員已經一起加進來` : '帳本建好了，按右上角邀請對方');
    }
    closeDialog('dlgBook');
    renderShared();
  } catch (e) { console.warn(e); toast('儲存失敗，請再試一次'); }
  $('#btnSaveBook').disabled = false;
}
async function deleteBook() {
  const b = books.find(x => x.id === bookForm.id);
  if (!b) return;
  if (!confirm(`刪除「${b.name}」？所有成員都會看不到，裡面的記錄全部刪除。`)) return;
  try {
    await window.Cloud.deleteBook(b.id, (bookItems[b.id] || []).map(x => x.id));
    closeDialog('dlgBook');
    currentBookId = null;
    toast('已刪除');
    renderShared();
  } catch { toast('刪除失敗'); }
}
async function leaveBook() {
  const b = books.find(x => x.id === bookForm.id);
  if (!b) return;
  if (!confirm(`退出「${b.name}」？記錄會保留給其他人，之後可以用邀請連結再加入。`)) return;
  await window.Cloud.leaveBook(b.id);
  closeDialog('dlgBook');
  currentBookId = null;
  toast('已退出');
  renderShared();
}

// --- 共同支出 新增 / 編輯 ---
let shForm = null;   // { id, payer, mode, parts:Set, custom:{} }
function openSharedForm(item = null) {
  const book = books.find(b => b.id === currentBookId);
  if (!book) return;
  const me = myMemberId(book);
  shForm = {
    id: item ? item.id : null,
    createdAt: item ? item.createdAt : null,
    payer: item ? item.payer : (book.fund ? FUND : (me || book.members[0].id)),
    mode: item ? (item.mode || 'equal') : 'equal',
    parts: new Set(item ? Object.keys(item.shares || {}) : book.members.map(m => m.id)),
    custom: item && item.mode === 'custom' ? { ...item.shares } : {},
    cat: item ? (item.cat || '') : '',
    wallet: item ? ((linkedTx(item.id) || {}).account || '') : defaultLinkWallet(),
  };
  $('#sharedFormTitle').textContent = book.shared ? (item ? '編輯支出' : '記一筆支出') : (item ? '編輯共同支出' : '記一筆共同支出');
  $('#shSplitWrap').hidden = !!book.shared;
  $('#btnDeleteShared').hidden = !item;
  $('#shAmount').value = item ? item.amount : '';
  $('#shTitle').value = item ? (item.title || '') : '';
  $('#shDate').value = item ? item.date : todayISO();
  renderSharedForm();
  openDialog('dlgShared');
  if (!item) setTimeout(() => $('#shAmount').focus(), 80);
}
// 平分：整數金額就分到「元」（500÷3 = 167/167/166），有小數才分到「角分」
function equalShares(total, ids) {
  const unit = Number.isInteger(total) ? 1 : 100;
  const units = Math.round(total * unit);
  const n = ids.length;
  const base = Math.floor(units / n), rem = units - base * n;
  const out = {};
  ids.forEach((id, i) => { out[id] = (base + (i < rem ? 1 : 0)) / unit; });
  return out;
}
function renderSharedForm() {
  const book = books.find(b => b.id === currentBookId);
  if (!book) return;
  const cw = $('#shCat');
  cw.innerHTML = '';
  const cats = bookCats(book).slice();
  if (shForm.cat && !cats.includes(shForm.cat)) cats.push(shForm.cat);
  cats.forEach(c => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = c;
    b.className = shForm.cat === c ? 'active' : '';
    b.onclick = () => { shForm.cat = shForm.cat === c ? '' : c; renderSharedForm(); };
    cw.appendChild(b);
  });
  const pw = $('#shPayer');
  pw.innerHTML = '';
  [...(book.fund ? [{ id: FUND, name: '🏦 公基金' }] : []), ...book.members].forEach(m => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = m.name;
    b.className = shForm.payer === m.id ? 'active' : '';
    b.onclick = () => { shForm.payer = m.id; renderSharedForm(); };
    pw.appendChild(b);
  });
  $$('#shMode button').forEach(b => b.classList.toggle('active', b.dataset.mode === shForm.mode));
  const meId = myMemberId(book);
  renderLinkWallet('#shWalletWrap', '#shWallet', !!meId && shForm.payer === meId, shForm.wallet, (id) => { shForm.wallet = id; renderSharedForm(); });
  renderShareRows();
}
function renderShareRows() {
  const book = books.find(b => b.id === currentBookId);
  const total = parseFloat($('#shAmount').value) || 0;
  const list = $('#shShares');
  const ids = book.members.map(m => m.id).filter(id => shForm.parts.has(id));
  const eq = ids.length ? equalShares(total, ids) : {};
  list.innerHTML = book.members.map(m => {
    const on = shForm.parts.has(m.id);
    const right = shForm.mode === 'custom'
      ? `<input type="number" inputmode="decimal" data-cm="${m.id}" value="${shForm.custom[m.id] ?? ''}" placeholder="0" />`
      : `<span class="calc">${on ? '$' + fmt2(eq[m.id] || 0) : '—'}</span>`;
    return `<div class="share-row">
      ${shForm.mode === 'equal' ? `<input type="checkbox" data-part="${m.id}" ${on ? 'checked' : ''} style="width:20px;height:20px;accent-color:var(--blue);padding:0;background:none" />` : ''}
      <span class="nm">${escapeHtml(m.name)}</span>
      ${right}
    </div>`;
  }).join('');
  list.querySelectorAll('[data-part]').forEach(cb => {
    cb.onchange = () => { cb.checked ? shForm.parts.add(cb.dataset.part) : shForm.parts.delete(cb.dataset.part); renderShareRows(); };
  });
  list.querySelectorAll('[data-cm]').forEach(inp => {
    inp.oninput = () => { shForm.custom[inp.dataset.cm] = inp.value === '' ? undefined : parseFloat(inp.value); updateShareSum(); };
  });
  updateShareSum();
}
function updateShareSum() {
  const el = $('#shSum');
  const total = parseFloat($('#shAmount').value) || 0;
  if (shForm.mode === 'equal') {
    el.className = 'share-sum';
    el.textContent = shForm.parts.size ? `${shForm.parts.size} 人平分` : '';
    return;
  }
  const sum = round2(Object.values(shForm.custom).reduce((s, v) => s + (v || 0), 0));
  const diff = round2(total - sum);
  el.className = 'share-sum' + (Math.abs(diff) > 0.004 ? ' bad' : '');
  el.textContent = Math.abs(diff) < 0.005 ? `合計 $${fmt2(sum)} ✓` : diff > 0 ? `還差 $${fmt2(diff)} 沒分` : `多分了 $${fmt2(-diff)}`;
}
async function saveShared() {
  const book = books.find(b => b.id === currentBookId);
  if (!book) return;
  const amount = round2(parseFloat($('#shAmount').value) || 0);
  if (amount <= 0) { toast('請輸入金額'); return; }
  let shares = {};
  if (book.shared) {
    shares = shForm.payer === FUND ? {} : { [shForm.payer]: amount };
  } else if (shForm.mode === 'equal') {
    const ids = book.members.map(m => m.id).filter(id => shForm.parts.has(id));
    if (!ids.length) { toast('至少要分給一個人'); return; }
    shares = equalShares(amount, ids);
  } else {
    Object.entries(shForm.custom).forEach(([k, v]) => { if (v) shares[k] = round2(v); });
    const sum = round2(Object.values(shares).reduce((s, v) => s + v, 0));
    if (Math.abs(sum - amount) > 0.004) { toast('每個人的金額加起來要等於總額'); return; }
  }
  const item = {
    id: shForm.id || uid(), kind: 'expense', amount, payer: shForm.payer, shares, mode: shForm.mode,
    cat: shForm.cat || '', title: $('#shTitle').value.trim() || shForm.cat || '', date: $('#shDate').value || todayISO(),
    createdAt: shForm.createdAt || Date.now(), createdBy: cloudUser.uid,
  };
  $('#btnSaveShared').disabled = true;
  try {
    await window.Cloud.saveItem(book.id, item);
    const meId = myMemberId(book);
    if (meId && item.payer === meId) syncLinkedTx(book, item, shForm.wallet, shares[meId] || 0, book.shared ? (item.cat || '共同支出') : '共同支出', item.title || item.cat || '共同支出');
    else { removeLinkedTx(item.id); reconcileOwedTx(book.id); }
    closeDialog('dlgShared');
    toast(shForm.id ? '已更新' : '已記錄 ✓');
  } catch (e) { console.warn(e); toast('儲存失敗，請再試一次'); }
  $('#btnSaveShared').disabled = false;
}
async function deleteShared() {
  if (!shForm.id || !confirm('刪除這筆共同支出？')) return;
  await window.Cloud.deleteItem(currentBookId, shForm.id);
  removeLinkedTx(shForm.id);
  closeDialog('dlgShared');
  toast('已刪除');
}

function bindSharedEvents() {
  $('#btnAddMember').onclick = addBookMember;
  $('#bookNewMember').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); addBookMember(); } };
  $('#bookEmojiBtn').onclick = () => {
    const i = BOOK_EMOJIS.indexOf(bookForm.emoji);
    bookForm.emoji = BOOK_EMOJIS[(i + 1) % BOOK_EMOJIS.length];
    renderBookForm();
  };
  $('#btnSaveBook').onclick = saveBook;
  const addCat = () => {
    const v = $('#bookNewCat').value.trim();
    if (!v) return;
    if (!bookForm.cats.includes(v)) bookForm.cats.push(v);
    $('#bookNewCat').value = '';
    renderBookForm();
  };
  $('#btnAddCat').onclick = addCat;
  $('#bookNewCat').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); addCat(); } };
  $('#btnDeleteBook').onclick = deleteBook;
  $('#btnLeaveBook').onclick = leaveBook;
  $('#btnSaveShared').onclick = saveShared;
  $('#btnSaveDep').onclick = saveDeposit;
  $('#btnDeleteDep').onclick = deleteDeposit;
  $('#btnDeleteShared').onclick = deleteShared;
  $('#shAmount').oninput = () => renderShareRows();
  $$('#shMode button').forEach(b => {
    b.onclick = () => {
      shForm.mode = b.dataset.mode;
      if (shForm.mode === 'custom' && Object.keys(shForm.custom).length === 0) {
        const book = books.find(x => x.id === currentBookId);
        const ids = book.members.map(m => m.id).filter(id => shForm.parts.has(id));
        const total = parseFloat($('#shAmount').value) || 0;
        if (total > 0 && ids.length) shForm.custom = equalShares(total, ids);
      }
      if (shForm.mode === 'equal' && Object.keys(shForm.custom).length) {
        shForm.parts = new Set(Object.entries(shForm.custom).filter(([, v]) => v).map(([k]) => k));
        if (!shForm.parts.size) { const book = books.find(x => x.id === currentBookId); shForm.parts = new Set(book.members.map(m => m.id)); }
      }
      renderSharedForm();
    };
  });
}

// ============================================
// === 從舊版「收支小本本」一鍵搬家
// ============================================
// 舊網址把資料壓縮後放在 #migrate=g.<base64url gzip> 或 j.<base64url json> 帶過來
function b64urlToBytes(str) {
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
async function decodeMigrate(payload) {
  const kind = payload.slice(0, 2), body = payload.slice(2);
  const bytes = b64urlToBytes(body);
  if (kind === 'g.') {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    return await new Response(stream).text();
  }
  return new TextDecoder().decode(bytes);
}
async function captureMigrateLink() {
  const m = location.hash.match(/^#migrate=(.+)$/);
  if (!m) return;
  history.replaceState(null, '', location.pathname + location.search);
  try {
    const text = await decodeMigrate(m[1]);
    const data = JSON.parse(text);
    if (!data || !Array.isArray(data.transactions)) throw new Error('bad');
    localStorage.setItem('hb-pending-migrate', JSON.stringify(data));
  } catch (e) {
    console.warn(e);
    alert('搬家資料讀不到，請回舊版改用「備份 → 還原」');
    return;
  }
  if (localStorage.getItem(MODE_KEY) === 'local') applyPendingMigrate();
  else if (cloudUser && cloudReady) applyPendingMigrate();
  else if (!cloudUser) showAuth();
}
// 合併（不覆蓋）：同一筆（同 id）不會加兩次
function applyPendingMigrate() {
  const raw = localStorage.getItem('hb-pending-migrate');
  if (!raw) return;
  if (!cloudUser && localStorage.getItem(MODE_KEY) !== 'local') return;
  if (cloudUser && !cloudReady) return;
  let d;
  try { d = JSON.parse(raw); } catch { localStorage.removeItem('hb-pending-migrate'); return; }
  const has = (arr, id) => arr.some(x => x.id === id);
  let nTx = 0, nLoan = 0;
  // 同一個錢包：新版這邊還是預設名字 → 用舊版自己取的名字
  const DEFAULT_NAMES = ['日常生活', '儲蓄基金', '自由支配', '錢包一', '錢包二', '錢包三'];
  (d.wallets || []).forEach(w => {
    const cur = state.wallets.find(x => x.id === w.id);
    if (!cur) state.wallets.push(w);
    else if (DEFAULT_NAMES.includes(cur.name) && w.name) cur.name = w.name;
  });
  (d.tags || []).forEach(t => { if (!state.tags.includes(t)) state.tags.push(t); });
  (d.incomeTags || []).forEach(t => { const l = tagsFor('income'); if (!l.includes(t)) l.push(t); });
  Object.entries(d.tagEmojis || {}).forEach(([k, v]) => { if (!state.tagEmojis[k]) state.tagEmojis[k] = v; });
  (d.transactions || []).forEach(t => { if (!has(state.transactions, t.id)) { state.transactions.push(t); nTx++; } });
  state.loans = state.loans || [];
  (d.loans || []).forEach(l => { if (!has(state.loans, l.id)) { state.loans.push(l); nLoan++; } });
  if (!state.monthlyBudget && d.monthlyBudget) state.monthlyBudget = d.monthlyBudget;
  window.__migrateWalletNames(state);
  saveData();
  localStorage.removeItem('hb-pending-migrate');
  currentWallet = 'all';
  switchView(START_VIEW);
  alert(`搬家完成！\n\n記錄：${nTx} 筆${nLoan ? `\n借貸：${nLoan} 筆` : ''}${cloudUser ? '\n\n已存到你的帳號，換手機登入也看得到。' : ''}\n\n舊網址的資料還在，不會刪除。`);
}

// ============================================
// === 首頁「我的帳戶」：每個帳戶各有多少
// ============================================
function renderAccountsCard() {
  const el = $('#accountsList');
  if (!el) return;
  const hide = state.hideBalance;
  const total = state.wallets.reduce((s, w) => s + walletBalance(w), 0);
  const row = (id, ico, nm, sub, val, cls) => `<div class="acct-row${currentWallet === id ? ' on' : ''}" data-w="${id}">
      <span class="acct-ico">${ico}</span>
      <span class="acct-nm">${escapeHtml(nm)}<small>${sub}</small></span>
      <span class="acct-val ${hide ? 'muted' : cls}">${hide ? '✱✱✱' : val}</span>
    </div>`;
  el.innerHTML = row('all', '🗂️', '全部', `${state.wallets.length} 個錢包`, (total < 0 ? '-$' : '$') + fmt(total), total < 0 ? 'neg' : '')
    + state.wallets.map(w => {
      const b = walletBalance(w);
      const bud = walletBudget(w);
      return row(w.id, '👛', w.name, (pinnedWallets().some(x => x.id === w.id) ? '★ 首頁・' : '') + (bud ? `本月預算 $${fmt(bud)}` : `本月花 $${fmt(walletSpent(w))}`), bud ? (b < 0 ? '-$' : '$') + fmt(b) : '未設預算', b < 0 ? 'neg' : (bud ? '' : 'muted'));
    }).join('');
  el.querySelectorAll('.acct-row').forEach(r => {
    r.onclick = () => { currentWallet = r.dataset.w; closeDialog('dlgPickWallet'); renderHome(); };
  });
}

// ============================================
// === 帳戶圖示：品牌色徽章（不是官方 logo）＋ 通用圖示 ＋ 自己上傳
// ============================================
const ACCT_BRANDS = [
  // 銀行
  { k: 'cathay', t: '國泰', bg: '#00855F', g: 'bank', m: /國泰/ },
  { k: 'taishin', t: '台新', bg: '#D7000F', g: 'bank', m: /台新/ },
  { k: 'richart', t: 'Richart', bg: '#F5B400', fg: '#3A2A00', g: 'bank', m: /richart/i, s: 1 },
  { k: 'ctbc', t: '中信', bg: '#00704A', g: 'bank', m: /中信|中國信託|ctbc/i },
  { k: 'esun', t: '玉山', bg: '#00A19A', g: 'bank', m: /玉山/ },
  { k: 'fubon', t: '富邦', bg: '#0067B1', g: 'bank', m: /富邦/ },
  { k: 'sinopac', t: '永豐', bg: '#C8102E', g: 'bank', m: /永豐|dawho/i },
  { k: 'mega', t: '兆豐', bg: '#9E1B32', g: 'bank', m: /兆豐/ },
  { k: 'first', t: '一銀', bg: '#B5121B', g: 'bank', m: /第一|一銀/ },
  { k: 'hnb', t: '華南', bg: '#C4161C', g: 'bank', m: /華南/ },
  { k: 'tcb', t: '合庫', bg: '#00843D', g: 'bank', m: /合庫|合作金庫/ },
  { k: 'bot', t: '台銀', bg: '#004B8D', g: 'bank', m: /台銀|臺銀|台灣銀行/ },
  { k: 'landbank', t: '土銀', bg: '#2E7D32', g: 'bank', m: /土銀|土地銀行/ },
  { k: 'chb', t: '彰銀', bg: '#D7000F', g: 'bank', m: /彰銀|彰化/ },
  { k: 'post', t: '郵局', bg: '#00733C', g: 'bank', m: /郵局|郵政/ },
  { k: 'ubot', t: '聯邦', bg: '#E60012', g: 'bank', m: /聯邦/ },
  { k: 'yuanta', t: '元大', bg: '#0A4DA2', g: 'bank', m: /元大/ },
  { k: 'skb', t: '新光', bg: '#E4002B', g: 'bank', m: /新光/ },
  { k: 'scsb', t: '上海', bg: '#B8202F', g: 'bank', m: /上海/ },
  { k: 'kgi', t: '凱基', bg: '#003F7D', g: 'bank', m: /凱基/ },
  { k: 'feib', t: '遠東', bg: '#F26522', g: 'bank', m: /遠東|bankee/i },
  { k: 'dbs', t: 'DBS', bg: '#E2231A', g: 'bank', m: /星展|dbs/i },
  { k: 'hsbc', t: 'HSBC', bg: '#DB0011', g: 'bank', m: /匯豐|hsbc/i, s: 1 },
  { k: 'sc', t: '渣打', bg: '#0473EA', g: 'bank', m: /渣打/ },
  { k: 'linebank', t: 'LINE\nBank', bg: '#06C755', g: 'bank', m: /line\s*bank/i, s: 1 },
  { k: 'nextbank', t: '將來', bg: '#5B3CC4', g: 'bank', m: /將來/ },
  { k: 'rakuten', t: '樂天', bg: '#BF0000', g: 'bank', m: /樂天/ },
  // 電子支付
  { k: 'linepay', t: 'LINE\nPay', bg: '#06C755', g: 'epay', m: /line\s*pay/i, s: 1 },
  { k: 'jko', t: '街口', bg: '#E60012', g: 'epay', m: /街口/ },
  { k: 'pxpay', t: '全支付', bg: '#FFD200', fg: '#1A1A1A', g: 'epay', m: /全支付/, s: 1 },
  { k: 'easywallet', t: '悠遊', bg: '#0091DA', g: 'epay', m: /悠遊/ },
  { k: 'ipass', t: 'iPASS', bg: '#1A9E48', g: 'epay', m: /ipass|一卡通/i, s: 1 },
  { k: 'pi', t: 'Pi', bg: '#2F80ED', g: 'epay', m: /^pi\b|pi錢包|pi拍/i },
  { k: 'icash', t: 'icash', bg: '#00A3A6', g: 'epay', m: /icash/i, s: 1 },
  { k: 'twpay', t: '台灣\nPay', bg: '#0098D8', g: 'epay', m: /台灣\s*pay/i, s: 1 },
  { k: 'applepay', t: ' Pay', bg: '#111111', g: 'epay', m: /apple/i, s: 1 },
  { k: 'googlepay', t: 'G Pay', bg: '#FFFFFF', fg: '#3C4043', bd: 1, g: 'epay', m: /google/i, s: 1 },
  { k: 'paypal', t: 'PayPal', bg: '#003087', g: 'epay', m: /paypal/i, s: 1 },
  { k: 'alipay', t: '支', bg: '#1677FF', g: 'epay', m: /支付寶|alipay/i },
  { k: 'wechat', t: '微信', bg: '#07C160', g: 'epay', m: /微信|wechat/i },
  // 卡組織
  { k: 'visa', t: 'VISA', bg: '#FFFFFF', fg: '#1A1F71', bd: 1, g: 'card', m: /visa/i, s: 1, i: 1 },
  { k: 'master', t: '', bg: '#FFFFFF', bd: 1, g: 'card', m: /master/i, mc: 1 },
  { k: 'jcb', t: 'JCB', bg: '#FFFFFF', fg: '#0B4EA2', bd: 1, g: 'card', m: /jcb/i, s: 1, i: 1 },
  { k: 'amex', t: 'AMEX', bg: '#2E77BC', g: 'card', m: /amex|美國運通/i, s: 1 },
  { k: 'uniopen', t: 'uni', bg: '#FFFFFF', bd: 1, g: 'card', m: /uniopen|統一.*聯名/i },
  { k: 'unionpay', t: '銀聯', bg: '#D7000F', g: 'card', m: /銀聯|union/i },
];
const ACCT_EMOJI = ['💵', '👛', '🏦', '💳', '📱', '🪙', '🐷', '💰', '📈', '🏠', '🚗', '🎁', '✈️', '🛒', '🎓', '❤️'];
const TYPE_EMOJI = { cash: '💵', bank: '🏦', epay: '📱', card: '💳', general: '👛' };
function guessAcctIcon(name) { const b = ACCT_BRANDS.find(x => x.m && x.m.test(name)); return b ? 'b:' + b.k : ''; }
const BRAND_LOGOS = new Set('uniopen alipay applepay bot cathay chb ctbc dbs easywallet esun feib first fubon googlepay hnb hsbc icash ipass jko kgi landbank linebank linepay master mega nextbank paypal pi post pxpay rakuten richart sc scsb sinopac skb taishin tcb twpay ubot visa wechat yuanta'.split(' '));
function brandBadge(b, size) {
  if (BRAND_LOGOS.has(b.k)) return `<span class="acct-badge logo" style="width:${size}px;height:${size}px;background-image:url('logos/${b.k}.png?v=1')"></span>`;
  const fs = Math.round(size * (b.s ? (b.t.length > 5 ? .2 : .26) : (b.t.length > 2 ? .26 : .36)));
  const inner = b.mc
    ? `<span class="mc"><i></i><i></i></span>`
    : escapeHtml(b.t).replace(/\n/g, '<br>');
  return `<span class="acct-badge" style="width:${size}px;height:${size}px;background:${b.bg};color:${b.fg || '#fff'};font-size:${fs}px;${b.bd ? 'box-shadow:inset 0 0 0 1px #E3E6EA;' : ''}${b.i ? 'font-style:italic;' : ''}">${inner}</span>`;
}
function acctIconHtml(a, size = 34) {
  const ic = (a && a.icon) || '';
  if (ic.startsWith('img:')) return `<span class="acct-badge" style="width:${size}px;height:${size}px;background:#fff url('${ic.slice(4)}') center/cover"></span>`;
  if (ic.startsWith('b:')) { const b = ACCT_BRANDS.find(x => x.k === ic.slice(2)); if (b) return brandBadge(b, size); }
  const e = ic.startsWith('e:') ? ic.slice(2) : (TYPE_EMOJI[a && a.type] || '👛');
  return `<span class="acct-badge emoji" style="width:${size}px;height:${size}px;font-size:${Math.round(size * .55)}px">${e}</span>`;
}

// === 帳戶管理：依類型分組列出，點一下編輯 ===
const ACCT_GROUPS = [['cash', '現金'], ['bank', '銀行帳戶'], ['epay', '電子支付'], ['card', '信用卡']];
function renderAccountEditor(sel) {
  ensureAccounts();
  const el = $(sel);
  if (!el) return;
  el.innerHTML = ACCT_GROUPS.map(([k, label]) => {
    const list = state.accounts.filter(a => (a.type || 'cash') === k || (k === 'cash' && a.type === 'general'));
    if (!list.length) return '';
    return `<div class="acct-group-title">${label}</div>` + list.map(a => {
      const b = accountBalance(a);
      const val = a.type === 'card' ? (b < 0 ? `未繳 $${fmt(-b)}` : '已繳清') : (b < 0 ? '-$' : '$') + fmt(b);
      return `<div class="acct-row" data-edit="${a.id}">${acctIconHtml(a, 36)}<span class="acct-nm">${escapeHtml(a.name)}</span><span class="acct-val muted">${state.hideBalance ? '✱✱✱' : val}</span><span class="acct-pen">✎</span></div>`;
    }).join('');
  }).join('') + `<button class="acct-more" data-add-acct>＋ 新增帳戶</button>`;
  el.querySelectorAll('[data-edit]').forEach(r => { r.onclick = () => openAcctForm(state.accounts.find(a => a.id === r.dataset.edit), sel); });
  el.querySelector('[data-add-acct]').onclick = () => openAcctForm(null, sel);
}
let acctForm = null;
function openAcctForm(a, backSel) {
  acctForm = a ? { id: a.id, name: a.name, type: a.type === 'general' ? 'cash' : (a.type || 'cash'), opening: Number(a.opening) || 0, icon: a.icon || '', backSel }
               : { id: null, name: '', type: 'bank', opening: 0, icon: '', backSel };
  $('#afLimit').value = a && a.limit ? a.limit : '';
  $('#afBillDay').value = a && a.billDay ? a.billDay : '';
  $('#afDueDay').value = a && a.dueDay ? a.dueDay : '';
  $('#afTitle').textContent = a ? '編輯帳戶' : '新增帳戶';
  $('#afName').value = acctForm.name;
  $('#afOpen').value = acctForm.opening ? Math.abs(acctForm.opening) : '';
  $('#btnAfDelete').hidden = !a || state.accounts.length <= 1;
  renderAcctForm();
  document.body.appendChild($('#dlgAcctForm'));  // 放到最上層，蓋在帳戶管理上面
  openDialog('dlgAcctForm');
}
function renderAcctForm() {
  const preview = { ...acctForm, icon: acctForm.icon || guessAcctIcon($('#afName').value) };
  $('#afIcon').innerHTML = acctIconHtml(preview, 64);
  $$('#afType button').forEach(b => b.classList.toggle('active', b.dataset.t === acctForm.type));
  const isCard = acctForm.type === 'card';
  $('#afOpenLbl').textContent = isCard ? '目前未繳金額（開始記帳前已刷、尚未繳的金額）' : '目前餘額（初始金額）';
  $('#afCardFields').hidden = !isCard;
}
function saveAcctForm() {
  const name = $('#afName').value.trim();
  if (!name) { toast('請輸入名稱'); return; }
  const v = Math.abs(parseFloat($('#afOpen').value) || 0);
  const data = { name, type: acctForm.type, opening: acctForm.type === 'card' ? -v : v, icon: acctForm.icon || guessAcctIcon(name) };
  if (acctForm.type === 'card') {
    data.limit = Math.round(parseFloat($('#afLimit').value) || 0);
    data.billDay = Number($('#afBillDay').value) || 0;
    data.dueDay = Number($('#afDueDay').value) || 0;
  }
  ensureAccounts();
  if (acctForm.id) Object.assign(state.accounts.find(a => a.id === acctForm.id), data);
  else {
    if (state.accounts.length >= 20) { toast('最多 20 個帳戶'); return; }
    state.accounts.push({ id: 'a' + uid(), ...data });
  }
  saveData();
  closeDialog('dlgAcctForm');
  toast(acctForm.id ? '已更新' : '已新增帳戶');
  afterAcctChange();
}
function deleteAcctForm() {
  const a = state.accounts.find(x => x.id === acctForm.id);
  if (!a) return;
  const used = state.transactions.filter(t => t.account === a.id).length;
  if (!confirm(used ? `刪除「${a.name}」？那 ${used} 筆記錄會保留，只是變成沒有付款方式。` : `刪除「${a.name}」？`)) return;
  state.transactions.forEach(t => { if (t.account === a.id) delete t.account; });
  state.accounts = state.accounts.filter(x => x.id !== a.id);
  saveData();
  closeDialog('dlgAcctForm');
  afterAcctChange();
}
function afterAcctChange() {
  if (acctForm && acctForm.backSel) renderAccountEditor(acctForm.backSel);
  if ($('#acctEdit')) renderAccountEditor('#acctEdit');
  if (currentView === 'accounts') renderAccountsView();
  if ($('#dlgEntry').classList.contains('show')) renderEntryWalletChips();
}
function openIconPicker() {
  const sec = (title, items) => `<div class="icon-sec">${title}</div><div class="icon-grid">${items}</div>`;
  const brands = (g) => ACCT_BRANDS.filter(b => b.g === g).map(b => `<button data-ic="b:${b.k}">${brandBadge(b, 46)}</button>`).join('');
  $('#iconPickBody').innerHTML =
    sec('一般', ACCT_EMOJI.map(e => `<button data-ic="e:${e}">${acctIconHtml({ icon: 'e:' + e }, 46)}</button>`).join('')) +
    sec('銀行', brands('bank')) + sec('電子支付', brands('epay')) + sec('卡片', brands('card')) +
    `<label class="icon-upload">📷 上傳自己的圖片<input type="file" accept="image/*" id="iconUpload" hidden /></label>`;
  $$('#iconPickBody [data-ic]').forEach(b => { b.onclick = () => { acctForm.icon = b.dataset.ic; closeDialog('dlgIconPick'); renderAcctForm(); }; });
  $('#iconUpload').onchange = (e) => {
    const f = e.target.files[0]; if (!f) return;
    const img = new Image();
    img.onload = () => {
      // 縮成 96×96，存進帳戶設定（很小，不會撐爆雲端）
      const c = document.createElement('canvas'); c.width = c.height = 96;
      const s = Math.min(img.width, img.height);
      c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 96, 96);
      acctForm.icon = 'img:' + c.toDataURL('image/jpeg', .85);
      URL.revokeObjectURL(img.src);
      closeDialog('dlgIconPick'); renderAcctForm();
    };
    img.src = URL.createObjectURL(f);
  };
  document.body.appendChild($('#dlgIconPick'));
  openDialog('dlgIconPick');
}

function fmtShort(v) { v = Math.round(v); return v >= 100000 ? Math.round(v / 1000) + 'k' : v >= 10000 ? (v / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : fmt(v); }

// 信用卡副標：剩餘額度＋幾號繳／幾天後要繳
// === 報銷：代墊款，帳戶照扣，不算支出；公司還錢 → 勾選後入帳（記成轉帳，不算收入）===
let reimbSel = null, reimbTab = 'pending';
function reimbPending() { return state.transactions.filter(t => t.reimb && t.reimb.status !== 'done').sort((a, b) => a.date.localeCompare(b.date)); }
function renderReimb() {
  let el = $('#reimbWrap');
  if (!el) { el = document.createElement('div'); el.id = 'reimbWrap'; $('#acctTxWrap').before(el); }
  $$('#reimbTabs button').forEach(b => b.classList.toggle('active', b.dataset.r === reimbTab));
  $('#btnReimbAdd').hidden = reimbTab === 'done';
  if (reimbTab === 'done') {
    const done = state.transactions.filter(t => t.reimb && t.reimb.status === 'done').sort((a, b) => b.date.localeCompare(a.date));
    el.innerHTML = done.length ? `<div class="card" style="margin:0">${done.map(t => `<div class="rb-row"><span class="rb-nm">${escapeHtml(t.note || t.tag)}<small>${t.date.slice(5).replace('-', '/')}・${escapeHtml(t.tag)}${t.reimb.at ? '・入帳 ' + t.reimb.at.slice(5).replace('-', '/') : ''}</small></span><b style="color:var(--ink-soft)">$${fmt(t.amount)}</b></div>`).join('')}</div>` : '<div class="bs-empty">尚無已報銷紀錄</div>';
    return;
  }
  const list = reimbPending();
  if (!list.length) { el.innerHTML = '<div class="bs-empty">尚無待報銷<br><small>先幫公司墊付的款項，按下方「新增待報銷」</small></div>'; reimbSel = null; return; }
  if (!reimbSel) reimbSel = new Set(list.map(t => t.id));
  const sel = list.filter(t => reimbSel.has(t.id));
  const sum = round2(sel.reduce((s2, t) => s2 + t.amount, 0)), all = round2(list.reduce((s2, t) => s2 + t.amount, 0));
  el.innerHTML = `<div class="card" style="margin:0">
    <div class="card-head"><div class="card-title">待報銷</div><small class="muted">合計 <b class="exp">$${fmt(all)}</b></small></div>
    ${list.map(t => { const ac = state.accounts.find(x => x.id === t.account); return `<div class="rb-row"><label class="rb-cb"><input type="checkbox" data-rb="${t.id}" ${reimbSel.has(t.id) ? 'checked' : ''} /></label>
      <div class="rb-edit" data-rbedit="${t.id}"><span class="rb-nm">${escapeHtml(t.note || t.tag)}<small>${t.date.slice(5).replace('-', '/')}・${escapeHtml(t.tag)}・${ac ? escapeHtml(ac.name) : '未扣帳戶'}</small></span><b>$${fmt(t.amount)}</b><span class="rb-pen">✎</span></div></div>`; }).join('')}
    <button class="btn-primary" id="btnReimbIn" ${sel.length ? '' : 'disabled'} style="margin-top:10px">已報銷入帳（${sel.length} 筆 $${fmt(sum)}）</button>
  </div>`;
  el.querySelectorAll('[data-rb]').forEach(cb => { cb.onchange = () => { cb.checked ? reimbSel.add(cb.dataset.rb) : reimbSel.delete(cb.dataset.rb); renderReimb(); }; });
  $('#btnReimbIn').onclick = () => openReimbIn(sel.map(t => t.id), sum);
  el.querySelectorAll('[data-rbedit]').forEach(n => { n.onclick = () => openReimbForm(n.dataset.rbedit); });
}
let rfForm = null;
function openReimbForm(id = null) {
  const t = id ? state.transactions.find(x => x.id === id) : null;
  const accts = ensureAccounts();
  rfForm = { id, account: t ? (t.account || '') : '' };   // 不預選；沒選＝不扣任何帳戶
  $('#dlgReimbForm .title').textContent = t ? '編輯待報銷' : '新增待報銷';
  $('#rfName').value = t ? (t.note || '') : '';
  $('#rfAmount').value = t ? t.amount : '';
  $('#rfDate').value = t ? t.date : todayISO();
  const tags = tagsFor('expense').filter(x => x !== '轉帳');
  const cur = t ? t.tag : '其他';
  $('#rfTag').innerHTML = (tags.includes(cur) ? tags : [cur, ...tags]).map(x => `<option ${x === cur ? 'selected' : ''}>${escapeHtml(x)}</option>`).join('');
  $('#btnRfDelete').hidden = !t;
  const draw = () => {
    $('#rfAccts').innerHTML = accts.map(a => `<button class="wallet-chip with-ico ${a.id === rfForm.account ? 'active' : ''}" data-rf="${a.id}">${acctIconHtml(a, 18)} ${escapeHtml(a.name)}</button>`).join('');
    $$('#rfAccts [data-rf]').forEach(b => { b.onclick = () => { rfForm.account = rfForm.account === b.dataset.rf ? '' : b.dataset.rf; draw(); }; });   // 再點一次取消
  };
  draw();
  openDialog('dlgReimbForm');
}
function saveReimbForm() {
  const name = $('#rfName').value.trim(), amount = parseFloat($('#rfAmount').value);
  if (!name) { toast('請輸入項目'); return; }
  if (!amount || amount <= 0) { toast('請輸入金額'); return; }
  const data = { type: 'expense', amount: round2(amount), tag: $('#rfTag').value, note: name, date: $('#rfDate').value || todayISO(), account: rfForm.account || undefined };
  if (!data.account) delete data.account;
  if (rfForm.id) {
    const t = state.transactions.find(x => x.id === rfForm.id);
    Object.assign(t, data);
    if (!data.account) delete t.account;   // 改成不扣帳戶
  } else {
    const w = currentWallet !== 'all' && state.wallets.some(x => x.id === currentWallet) ? currentWallet : (state.wallets[0] || {}).id || '';
    state.transactions.push({ id: uid(), wallet: w, ...data, reimb: { status: 'pending' } });
  }
  reimbSel = null;
  saveData(); closeDialog('dlgReimbForm'); toast('已儲存'); rerender();
}
function openReimbIn(ids, sum) {
  const accts = ensureAccounts().filter(a => a.type !== 'card');
  const def = accts.find(a => a.type === 'bank') || accts[0];
  stForm = { reimb: ids, sum, acct: def ? def.id : '' };
  $('#stTitle').textContent = '報銷入帳';
  $('#stAmt').textContent = '$' + fmt(sum);
  $('#stAcctLbl').textContent = '存入帳戶';
  const draw = () => {
    $('#stAccts').innerHTML = accts.map(a => `<button class="wallet-chip with-ico ${a.id === stForm.acct ? 'active' : ''}" data-st="${a.id}">${acctIconHtml(a, 18)} ${escapeHtml(a.name)}</button>`).join('');
    $$('#stAccts [data-st]').forEach(b => { b.onclick = () => { stForm.acct = b.dataset.st; draw(); }; });
  };
  draw();
  openDialog('dlgSettle');
}
function saveReimbIn() {
  const { reimb: ids, sum, acct } = stForm;
  if (!acct) { toast('請選擇存入帳戶'); return; }
  if (!state.tags.includes('轉帳')) state.tags.push('轉帳');
  state.tagEmojis['轉帳'] = '⇄';
  const id = 'rb_' + uid(), date = todayISO();
  state.transactions.push({ id, wallet: '', account: acct, type: 'income', amount: sum, tag: '轉帳', note: `報銷入帳（${ids.length} 筆）`, date, reimbIn: ids });
  state.transactions.forEach(t => { if (ids.includes(t.id)) t.reimb = { status: 'done', at: date, tx: id }; });
  reimbSel = null; stForm = null;
  saveData(); closeDialog('dlgSettle'); toast('已入帳'); rerender();
}
// === 固定收支：每月固定日自動記一筆（保險、房租、薪水…）；id 固定 rc_<規則>_<年月>，多支手機也不會重複 ===
function applyRecurring() {
  if (!state || !Array.isArray(state.recurring) || !state.recurring.length) return;
  if (cloudUser && !cloudReady) return;
  const today = todayISO(), ym0 = today.slice(0, 7);
  const have = new Set(state.transactions.map(t => t.id));
  let added = 0;
  state.recurring.forEach(r => {
    if (r.active === false || !r.start) return;
    for (let ym = r.start; ym <= ym0; ym = addMonthsISO(ym + '-01', 1).slice(0, 7)) {
      const [y, m] = ym.split('-').map(Number);
      const date = `${ym}-${String(Math.min(r.day || 1, new Date(y, m, 0).getDate())).padStart(2, '0')}`;
      if (date > today) break;
      const id = `rc_${r.id}_${ym}`;
      if (have.has(id) || (r.skip || []).includes(ym)) continue;
      state.transactions.push({ id, wallet: r.type === 'income' ? '' : (r.wallet || (state.wallets[0] || {}).id || ''), ...(r.account ? { account: r.account } : {}),
        type: r.type, amount: r.amount, tag: r.tag, note: r.name, date, rec: r.id });
      have.add(id); added++;
    }
  });
  if (added) saveData();
}
function renderRecurring() {
  let el = $('#recurWrap');
  if (!el) { el = document.createElement('div'); el.id = 'recurWrap'; $('#acctTxWrap').before(el); }
  const list = state.recurring || [];
  const mon = (r) => r.type === 'income' ? r.amount : -r.amount;
  const net = round2(list.filter(r => r.active !== false).reduce((s2, r) => s2 + mon(r), 0));
  el.innerHTML = `<div class="card" style="margin:0">
    <div class="card-head"><div class="card-title">固定收支</div><button class="mini-btn ghost" id="btnAddRecur">＋ 新增</button></div>
    ${list.length ? list.map(r => {
      const a = state.accounts.find(x => x.id === r.account);
      return `<div class="inst-row ${r.active === false ? 'done' : ''}" data-rc="${r.id}">
        <span class="tg-ico" style="width:30px;font-size:22px;text-align:center">${iconHtml(r.tag)}</span>
        <span class="inst-nm">${escapeHtml(r.name)}<small>每月 ${r.day} 號${a ? '・' + escapeHtml(a.name) : ''}${r.active === false ? '・已停用' : ''}</small></span>
        <b class="${r.type === 'income' ? 'rc-inc' : ''}">${r.type === 'income' ? '+' : '-'}$${fmt(r.amount)}</b>
      </div>`;
    }).join('') + `<div class="rc-net">每月合計 <b class="${net < 0 ? 'exp' : 'inc'}">${net < 0 ? '-' : '+'}$${fmt(Math.abs(net))}</b></div>` : '<div class="bs-empty">尚無固定收支</div>'}
  </div>`;
  $('#btnAddRecur').onclick = () => openRecur();
  el.querySelectorAll('[data-rc]').forEach(r => { r.onclick = () => openRecur(r.dataset.rc); });
}
let rcForm = null;
function openRecur(id = null) {
  const r = id ? (state.recurring || []).find(x => x.id === id) : null;
  rcForm = { id, type: r ? r.type : 'expense', account: r ? r.account : defaultAccount(), tag: r ? r.tag : '' };
  $('#rcTitle').textContent = r ? '編輯固定收支' : '新增固定收支';
  $('#rcName').value = r ? r.name : '';
  $('#rcAmount').value = r ? r.amount : '';
  $('#rcDay').value = r ? r.day : new Date().getDate();
  $('#rcStart').value = r ? r.start : todayISO().slice(0, 7);
  $('#rcStart').disabled = !!r;
  $('#rcActiveRow').hidden = !r;
  $('#rcActive').checked = !r || r.active !== false;
  $('#btnRcDelete').hidden = !r;
  drawRecurForm();
  openDialog('dlgRecur');
}
function drawRecurForm() {
  $$('#rcType button').forEach(b => { b.classList.toggle('active', b.dataset.t === rcForm.type); b.onclick = () => { rcForm.type = b.dataset.t; rcForm.tag = ''; drawRecurForm(); }; });
  const tags = tagsFor(rcForm.type).filter(t => t !== '轉帳');
  if (!rcForm.tag || !tags.includes(rcForm.tag)) rcForm.tag = rcForm.tag && !tags.includes(rcForm.tag) ? rcForm.tag : tags[0];
  $('#rcTag').innerHTML = (tags.includes(rcForm.tag) ? tags : [rcForm.tag, ...tags]).map(t => `<option ${t === rcForm.tag ? 'selected' : ''}>${escapeHtml(t)}</option>`).join('');
  $('#rcTag').onchange = () => { rcForm.tag = $('#rcTag').value; };
  $('#rcAcctLbl').textContent = rcForm.type === 'income' ? '存入帳戶' : '付款帳戶';
  const accts = ensureAccounts().filter(a => rcForm.type === 'expense' || a.type !== 'card');
  $('#rcAccts').innerHTML = accts.map(a => `<button class="wallet-chip with-ico ${a.id === rcForm.account ? 'active' : ''}" data-ra="${a.id}">${acctIconHtml(a, 18)} ${escapeHtml(a.name)}</button>`).join('');
  $$('#rcAccts [data-ra]').forEach(b => { b.onclick = () => { rcForm.account = b.dataset.ra; drawRecurForm(); }; });
}
function saveRecur() {
  const name = $('#rcName').value.trim(), amount = parseFloat($('#rcAmount').value), day = parseInt($('#rcDay').value);
  if (!name) { toast('請輸入項目'); return; }
  if (!amount || amount <= 0) { toast('請輸入金額'); return; }
  if (!day || day < 1 || day > 31) { toast('日期 1–31'); return; }
  state.recurring = state.recurring || [];
  const data = { type: rcForm.type, name, tag: $('#rcTag').value || rcForm.tag, amount: round2(amount), day, account: rcForm.account || '', wallet: currentWallet !== 'all' && state.wallets.some(w => w.id === currentWallet) ? currentWallet : '' };
  if (rcForm.id) {
    const r = state.recurring.find(x => x.id === rcForm.id);
    Object.assign(r, data, { active: $('#rcActive').checked });
  } else {
    state.recurring.push({ id: uid(), ...data, start: $('#rcStart').value || todayISO().slice(0, 7), active: true, skip: [] });
  }
  saveData(); closeDialog('dlgRecur'); toast('已儲存'); rerender();
}
function deleteRecur() {
  if (!rcForm.id || !confirm('刪除這個固定收支？已記的紀錄會保留')) return;
  state.recurring = (state.recurring || []).filter(x => x.id !== rcForm.id);
  saveData(); closeDialog('dlgRecur'); toast('已刪除'); rerender();
}
// === 信用卡分期：一次產生每月一筆（記在那張卡），未到的期數算「分期未入帳」===
function instPlans() {
  const g = {};
  state.transactions.forEach(t => { if (t.inst) (g[t.inst.g] = g[t.inst.g] || []).push(t); });
  return Object.entries(g).map(([id, list]) => {
    list.sort((x, y) => x.inst.i - y.inst.i);
    const today = todayISO();
    const posted = list.filter(t => t.date <= today);
    return { id, list, name: list[0].inst.name, account: list[0].account, n: list[0].inst.n, total: list[0].inst.total, per: list[0].amount,
      done: posted.length, left: round2(list.filter(t => t.date > today).reduce((s, t) => s + t.amount, 0)) };
  }).sort((a, b) => (b.left > 0) - (a.left > 0) || b.list[0].date.localeCompare(a.list[0].date));
}
function renderInstallments(inAcct = false) {
  let el = inAcct ? $('#instWrapAcct') : $('#instWrap');
  if (!el) { el = document.createElement('div'); el.id = 'instWrapAcct'; $('#acctTxWrap').before(el); }
  const cards = state.accounts.filter(a => a.type === 'card');
  if (!cards.length) { el.innerHTML = inAcct ? '' : '<div class="bs-empty">請先在帳戶頁新增信用卡</div>'; return; }
  const plans = instPlans(), hide = state.hideBalance;
  el.innerHTML = `<div class="card" style="margin:${inAcct ? '0 16px 12px' : '0'}">
    <div class="card-head"><div class="card-title">信用卡分期</div><button class="mini-btn ghost" data-add-inst>＋ 新增分期</button></div>
    ${plans.length ? plans.map(p => {
      const a = state.accounts.find(x => x.id === p.account);
      return `<div class="inst-row ${p.left ? '' : 'done'}" data-inst="${p.id}">
        ${a ? acctIconHtml(a, 30) : ''}
        <span class="inst-nm">${escapeHtml(p.name)}<small>${a ? escapeHtml(a.name) + '・' : ''}每期 $${fmt(p.per)}・第 ${p.done}/${p.n} 期</small>
          <i class="inst-bar"><i style="width:${Math.round(p.done / p.n * 100)}%"></i></i></span>
        <b>${p.left ? (hide ? '✱✱✱' : '$' + fmt(p.left)) + '<small>未入帳</small>' : '<small>已完成</small>'}</b>
      </div>`;
    }).join('') : '<div class="bs-empty">尚無分期</div>'}
  </div>`;
  el.querySelector('[data-add-inst]').onclick = () => openInstForm();
  el.querySelectorAll('[data-inst]').forEach(r => { r.onclick = () => openInstForm(r.dataset.inst); });
}
let instForm = null;
function openInstForm(planId = null) {
  const cards = state.accounts.filter(a => a.type === 'card');
  const p = planId ? instPlans().find(x => x.id === planId) : null;
  instForm = { id: planId, card: p ? p.account : (cards[0] || {}).id, tag: p ? p.list[0].tag : '購物' };
  $('#instTitle').textContent = p ? '分期明細' : '新增分期';
  $('#instName').value = p ? p.name : '';
  $('#instTotal').value = p ? p.total : '';
  $('#instN').value = p ? p.n : 12;
  $('#instDate').value = p ? p.list[0].date : todayISO();
  $('#instFirst').value = p && p.list[0].amount !== p.list[p.list.length - 1].amount ? p.list[0].amount : '';
  ['#instTotal', '#instN', '#instDate', '#instFirst'].forEach(q => { $(q).disabled = !!p; });
  $('#btnInstSave').textContent = p ? '儲存' : '新增分期';
  $('#btnInstDelete').hidden = !p;
  const drawCards = () => {
    $('#instCards').innerHTML = cards.map(a => `<button class="wallet-chip with-ico ${a.id === instForm.card ? 'active' : ''}" data-ic="${a.id}">${acctIconHtml(a, 18)} ${escapeHtml(a.name)}</button>`).join('');
    $$('#instCards [data-ic]').forEach(b => { b.onclick = () => { instForm.card = b.dataset.ic; drawCards(); }; });
  };
  drawCards();
  const tags = tagsFor('expense');
  $('#instTag').innerHTML = (tags.includes(instForm.tag) ? tags : [instForm.tag, ...tags]).map(t => `<option ${t === instForm.tag ? 'selected' : ''}>${escapeHtml(t)}</option>`).join('');
  $('#instList').innerHTML = p ? `<div class="tx-card">${p.list.map(t => txItemHtml(t)).join('')}</div>` : '';
  const upd = () => {
    const tot = parseFloat($('#instTotal').value) || 0, n = parseInt($('#instN').value) || 0;
    const sp = instSplit(tot, n, parseFloat($('#instFirst').value));
    $('#instPer').textContent = sp ? `首期 $${fmt(sp[0])}，之後每期 $${fmt(sp[1])}${sp[2] !== sp[1] ? `，末期 $${fmt(sp[2])}` : ''}` : '';
  };
  $('#instTotal').oninput = $('#instN').oninput = $('#instFirst').oninput = upd; upd();
  openDialog('dlgInst');
}
// 回傳 [首期, 中間每期, 末期]；有填首期就用它，其餘平均，零頭放末期
function instSplit(total, n, first) {
  if (!(total > 0) || !(n >= 2)) return null;
  if (first > 0) {
    if (first >= total) return null;
    const per = Math.floor((total - first) / (n - 1));
    return [round2(first), per, round2(total - first - per * (n - 2))];
  }
  const per = Math.floor(total / n);
  return [round2(total - per * (n - 1)), per, per];
}
function addMonthsISO(iso, k) {
  const [y, m, d] = iso.split('-').map(Number);
  const last = new Date(y, m - 1 + k + 1, 0).getDate();
  const dt = new Date(y, m - 1 + k, Math.min(d, last));
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}
function saveInst() {
  const name = $('#instName').value.trim();
  if (instForm.id) {   // 已有的分期：可改卡片、品項、分類（金額期數不動）
    if (!name) { toast('請輸入品項'); return; }
    const tag = $('#instTag').value;
    state.transactions.forEach(t => {
      if (!t.inst || t.inst.g !== instForm.id) return;
      t.account = instForm.card; t.tag = tag; t.inst.name = name;
      t.note = `${name}（${t.inst.i + 1}/${t.inst.n}）`.slice(0, 50);
    });
    saveData(); closeDialog('dlgInst'); toast('已更新'); rerender(); return;
  }
  const total = parseFloat($('#instTotal').value);
  const n = parseInt($('#instN').value);
  const start = $('#instDate').value || todayISO();
  if (!instForm.card) { toast('請先新增信用卡帳戶'); return; }
  if (!name) { toast('請輸入品項'); return; }
  if (!total || total <= 0) { toast('請輸入總額'); return; }
  if (!n || n < 2 || n > 60) { toast('期數 2–60'); return; }
  const tag = $('#instTag').value || '購物';
  const sp = instSplit(total, n, parseFloat($('#instFirst').value));
  if (!sp) { toast('首期金額要小於總額'); return; }
  const g = uid();
  const wal = (state.wallets.find(w => w.id === currentWallet) || state.wallets[0] || {}).id || '';
  for (let i = 0; i < n; i++) {
    state.transactions.push({ id: g + '_' + i, wallet: wal, account: instForm.card, type: 'expense', amount: i === 0 ? sp[0] : i === n - 1 ? sp[2] : sp[1], tag,
      note: `${name}（${i + 1}/${n}）`.slice(0, 50), date: addMonthsISO(start, i), inst: { g, i, n, name, total } });
  }
  saveData(); closeDialog('dlgInst'); toast('已新增分期'); rerender();
}
function deleteInst() {
  if (!instForm || !instForm.id) return;
  if (!confirm('刪除這組分期（含已入帳的期數）？')) return;
  state.transactions = state.transactions.filter(t => !(t.inst && t.inst.g === instForm.id));
  saveData(); closeDialog('dlgInst'); toast('已刪除'); rerender();
}
function cardSub(a, bal, hide) {
  const parts = [];
  const pend = accountPending(a);
  if (a.limit) parts.push('剩餘額度 ' + (hide ? '✱✱✱' : '$' + fmt(a.limit + Math.min(0, bal) - pend)));
  if (pend) parts.push('分期未入帳 ' + (hide ? '✱✱✱' : '$' + fmt(pend)));
  if (a.dueDay) {
    const now = new Date();
    let due = new Date(now.getFullYear(), now.getMonth(), a.dueDay);
    if (due < new Date(now.getFullYear(), now.getMonth(), now.getDate())) due = new Date(now.getFullYear(), now.getMonth() + 1, a.dueDay);
    const dd = Math.round((due - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
    parts.push(bal < 0 && dd <= 5 ? `<em class="due-soon">${dd === 0 ? '今天' : dd + ' 天後'}要繳</em>` : `每月 ${a.dueDay} 號繳`);
  }
  return parts.length ? parts.join('・') : '信用卡';
}

// === 資產負債表（現在這一刻）===
function renderBalanceSheet() {
  const el = $('#bsCard'); if (!el) return;
  ensureAccounts();
  const hide = state.hideBalance;
  const money = (v) => hide ? '✱✱✱' : '$' + fmt(Math.abs(v));
  const assets = [], debts = [];
  state.accounts.forEach(a => {
    const b = round2(accountBalance(a));
    if (a.type === 'card') {
      const pend = accountPending(a), owe = Math.max(0, -b);
      if (owe + pend > 0) debts.push({ ico: acctIconHtml(a, 26), name: a.name, sub: [owe ? '未繳 $' + fmt(owe) : '', pend ? '分期未入帳 $' + fmt(pend) : ''].filter(Boolean).join('・'), amt: round2(owe + pend) });
    }
    else if (b !== 0) assets.push({ ico: acctIconHtml(a, 26), name: a.name, sub: b < 0 ? '餘額變負數，可能還沒填初始金額' : '', amt: b, acct: a.id });
  });
  const rbSum = round2(reimbPending().reduce((s2, t) => s2 + t.amount, 0));
  if (rbSum) assets.push({ ico: `<span class="acct-badge emoji" style="width:26px;height:26px;font-size:15px">🧾</span>`, name: '待報銷', sub: '代墊款，尚未入帳', amt: rbSum });
  allLoans().filter(l => !loanIsClosed(l)).forEach(l => {
    const r = loanRemaining(l);
    const row = { ico: `<span class="acct-badge emoji" style="width:26px;height:26px;font-size:15px">${l.direction === 'lend' ? '🤝' : '🙏'}</span>`, name: l.direction === 'lend' ? '借出・' + (l.counterparty || '朋友') : '借入・' + (l.counterparty || '朋友'), amt: r };
    row.sub = l.direction === 'lend' ? '借出去還沒收回' : '借來還沒還';
    (l.direction === 'lend' ? assets : debts).push(row);
  });
  const A = assets.reduce((s, x) => s + x.amt, 0), D = debts.reduce((s, x) => s + x.amt, 0), N = A - D;
  const list = (rows, empty) => rows.length ? rows.sort((x, y) => y.amt - x.amt).map(r => `<div class="bs-row ${r.amt < 0 ? 'warn' : ''}" ${r.acct && r.amt < 0 ? `data-fix="${r.acct}"` : ''}>${r.ico}<span>${escapeHtml(r.name)}${r.sub ? `<small>${r.sub}</small>` : ''}</span><b>${r.amt < 0 && !hide ? '-' : ''}${money(r.amt)}</b></div>`).join('') : `<div class="bs-empty">${empty}</div>`;
  el.innerHTML = `
    <div class="card-head"><div class="card-title">資產負債表</div><small class="muted">現在這一刻</small></div>
    <div class="bs-net ${N < 0 ? 'neg' : ''}"><small>淨資產（資產 − 負債）</small><b>${N < 0 && !hide ? '-' : ''}${money(N)}</b>
      <div class="bs-split"><i style="width:${A + D ? Math.round(A / (A + D) * 100) : 50}%"></i></div></div>
    <div class="bs-cols">
      <div class="bs-col"><div class="bs-h inc"><span>資產</span><b>${money(A)}</b></div>${list(assets, '還沒有資產')}</div>
      <div class="bs-col"><div class="bs-h exp"><span>負債</span><b>${money(D)}</b></div>${list(debts, '沒有負債 👍')}</div>
    </div>
    <div class="bs-note">負債：信用卡未繳、分期未入帳、借入。</div>`;
  el.querySelectorAll('[data-fix]').forEach(r => { r.onclick = () => openAcctForm(state.accounts.find(a => a.id === r.dataset.fix), null); });
}

// === 分類統計：這個月每個分類花多少（點開看明細）===
let catStatType = 'expense', catStatOpen = null;
function renderCatStats(monthTx) {
  const el = $('#catStatCard'); if (!el) return;
  const list = monthTx.filter(t => t.type === catStatType && !isTransfer(t));
  const total = list.reduce((s, t) => s + statAmt(t), 0);
  const g = {};
  list.forEach(t => { (g[t.tag] = g[t.tag] || { amt: 0, items: [] }); g[t.tag].amt += statAmt(t); g[t.tag].items.push(t); });
  const rows = Object.entries(g).sort((a, b) => b[1].amt - a[1].amt);
  const max = rows.length ? rows[0][1].amt : 1;
  const cb = state.catBudgets || {};
  el.innerHTML = `
    <div class="card-head"><div class="card-title">分類統計</div>
      <div class="seg cs-seg"><button data-t="expense" class="${catStatType === 'expense' ? 'active' : ''}">支出</button><button data-t="income" class="${catStatType === 'income' ? 'active' : ''}">收入</button></div></div>
    <div class="cs-total">本月${catStatType === 'expense' ? '支出' : '收入'}合計 <b class="${catStatType === 'expense' ? 'exp' : 'inc'}">$${fmt(total)}</b></div>
    ${rows.length ? rows.map(([tag, v]) => {
      const pct = total ? Math.round(v.amt / total * 100) : 0;
      const bud = catStatType === 'expense' && cb[tag] ? `<em class="${v.amt > cb[tag] ? 'over' : ''}">預算 $${fmt(cb[tag])}</em>` : '';
      const open = catStatOpen === tag;
      return `<div class="cs-row ${catStatType}" data-cs="${escapeHtml(tag)}">
        <span class="cb-ico">${iconHtml(tag)}</span>
        <div class="cs-mid"><div class="cs-line"><b>${escapeHtml(tag)}</b><small>${v.items.length} 筆・${pct}%</small>${bud}<span>$${fmt(v.amt)}</span></div>
        <div class="bar"><i style="width:${Math.max(3, Math.round(v.amt / max * 100))}%"></i></div></div>
      </div>${open ? `<div class="tx-card cs-items">${v.items.sort((a, b) => b.date.localeCompare(a.date)).map(t => txItemHtml(t)).join('')}</div>` : ''}`;
    }).join('') : `<div class="bs-empty">這個月還沒有${catStatType === 'expense' ? '支出' : '收入'}</div>`}`;
  el.querySelectorAll('.cs-seg button').forEach(b => { b.onclick = () => { catStatType = b.dataset.t; catStatOpen = null; renderCatStats(monthTx); }; });
  el.querySelectorAll('[data-cs]').forEach(r => { r.onclick = () => { catStatOpen = catStatOpen === r.dataset.cs ? null : r.dataset.cs; renderCatStats(monthTx); }; });
  el.querySelectorAll('.cs-items .tx-item').forEach(it => { it.onclick = () => { const tx = state.transactions.find(t => t.id === it.dataset.id); if (tx) openEntryDialog(tx); }; });
}

// === 每張信用卡：這個月刷多少、還沒繳多少、額度用了多少（點開看這個月刷了什麼）===
let cardStatOpen = null;
function renderCardStats() {
  const el = $('#cardStatCard'); if (!el) return;
  const accts = ensureAccounts();
  const hide = state.hideBalance;
  const money = (v) => hide ? '✱✱✱' : '$' + fmt(Math.abs(v));
  const [y, m] = currentMonth.split('-').map(Number);
  // 本月實際從各帳戶付出的消費（不含轉帳；分帳代付、報銷代墊照實際付款金額算）
  const expOf = (fn) => state.transactions.filter(t => t.type === 'expense' && !isTransfer(t) && monthOf(t.date) === currentMonth && fn(t));
  const groups = accts.map(a => ({ a, list: expOf(t => t.account === a.id) }));
  const none = expOf(t => !t.account || !accts.some(a => a.id === t.account));
  if (none.length) groups.push({ a: { id: '__none', name: '未指定帳戶', type: 'none' }, list: none });
  const shown = groups.filter(g => g.list.length || g.a.type === 'card');
  if (!shown.length) { el.hidden = true; return; }
  el.hidden = false;
  shown.forEach(g => { g.spent = round2(g.list.reduce((s2, t) => s2 + t.amount, 0)); });
  shown.sort((p, q) => q.spent - p.spent);
  let totalSpent = 0;
  const rows = shown.map(({ a, list, spent }) => {
    totalSpent += spent;
    const isCard = a.type === 'card';
    const unpaid = isCard ? Math.max(0, -accountBalance(a)) : 0;
    const pct = a.limit ? Math.min(100, Math.round(unpaid / a.limit * 100)) : 0;
    const open = cardStatOpen === a.id;
    return `<div class="cd-row" data-cd="${a.id}">
      ${a.type === 'none' ? '<span class="acct-badge emoji" style="width:34px;height:34px;font-size:18px">❔</span>' : acctIconHtml(a, 34)}
      <div class="cs-mid">
        <div class="cs-line"><b>${escapeHtml(a.name)}</b><small>${list.length} 筆</small><span class="exp">${money(spent)}</span></div>
        ${a.limit ? `<div class="bar"><i style="width:${Math.max(2, pct)}%"></i></div>` : ''}
        ${isCard ? `<div class="cd-sub"><span>未繳 ${money(unpaid)}</span>${a.limit ? `<span>額度用了 ${pct}%</span>` : ''}${a.dueDay ? `<span>每月 ${a.dueDay} 號繳</span>` : ''}</div>` : `<div class="cd-sub"><span>${a.type === 'none' ? '記帳時未選付款帳戶' : wType(a).name}</span></div>`}
      </div>
    </div>${open ? (list.length ? `<div class="tx-card cs-items">${list.sort((p, q) => q.date.localeCompare(p.date)).map(t => txItemHtml(t)).join('')}</div>` : `<div class="bs-empty">${m} 月尚無消費</div>`) : ''}`;
  }).join('');
  el.innerHTML = `
    <div class="card-head"><div class="card-title">各帳戶消費</div><small class="muted">${m} 月合計 <b class="exp">${money(round2(totalSpent))}</b></small></div>
    ${rows}`;
  el.querySelectorAll('[data-cd]').forEach(r => { r.onclick = () => { cardStatOpen = cardStatOpen === r.dataset.cd ? null : r.dataset.cd; renderCardStats(); }; });
  el.querySelectorAll('.cs-items .tx-item').forEach(it => { it.onclick = () => { const tx = state.transactions.find(t => t.id === it.dataset.id); if (tx) openEntryDialog(tx); }; });
}
// 沒登入時記在這支手機的記錄 → 登入後問要不要併進帳號（日期+金額+分類+備註一樣就當作已經有了）
function offerMergeLocal() {
  if (!cloudUser) return;
  const local = loadData();
  const done = new Set(JSON.parse(localStorage.getItem('hb-merged-local') || '[]'));
  const key = t => [t.date, t.type, t.amount, t.tag, t.note || ''].join('|');
  const have = new Set(state.transactions.map(t => t.id));
  const haveKey = new Set(state.transactions.map(key));
  const extra = (local.transactions || []).filter(t => !done.has(t.id) && !have.has(t.id) && !haveKey.has(key(t)));
  if (!extra.length) return;
  const sum = extra.reduce((s2, t) => s2 + (t.type === 'expense' ? t.amount : 0), 0);
  const ok = confirm(`這支手機裡有 ${extra.length} 筆還沒上傳的記錄（支出共 $${fmt(sum)}），要加進你的帳號嗎？\n\n按「取消」就先不加（手機裡的不會刪除）。`);
  extra.forEach(t => done.add(t.id));
  localStorage.setItem('hb-merged-local', JSON.stringify([...done]));
  if (!ok) return;
  ensureAccounts();
  const wIds = new Set(state.wallets.map(w => w.id)), aIds = new Set(state.accounts.map(a => a.id));
  extra.forEach(t => {
    const tx = { ...t };
    if (!wIds.has(tx.wallet)) tx.wallet = (state.wallets[0] || {}).id || '';
    if (tx.account && !aIds.has(tx.account)) {
      // 本機的帳戶在雲端沒有：用名字對，對不到就放現金
      const la = (local.accounts || []).find(a => a.id === tx.account);
      const m = la && state.accounts.find(a => a.name === la.name);
      tx.account = m ? m.id : (state.accounts.find(a => a.type === 'cash') || state.accounts[0]).id;
    }
    state.transactions.push(tx);
  });
  saveData(); rerender();
  toast(`已加進 ${extra.length} 筆`);
}


// 啟動放在檔案最後：所有 const（ACCT_BRANDS、round2…）都準備好才開始畫畫面
// === 啟動 ===
bindEvents();
bindSharedEvents();
bindAuthEvents();
captureJoinLink();
captureMigrateLink();
if (localStorage.getItem(MODE_KEY) === 'cloud') {
  // 上次是登入狀態：先用快取畫面，等 cloud.js 確認登入
  const last = localStorage.getItem('hb-last-uid');
  const cached = last && localStorage.getItem('hb-cloud-' + last);
  if (cached) { try { state = { ...JSON.parse(JSON.stringify(DEFAULT_DATA)), ...JSON.parse(cached) }; } catch {} }
}
if (localStorage.getItem(MODE_KEY) === 'local') applyRecurring();
switchView(START_VIEW);
setTimeout(() => { if (!window.Cloud && localStorage.getItem(MODE_KEY) !== 'local' && !cloudUser) showAuth(); }, 6000);
