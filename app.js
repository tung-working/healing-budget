// === 收支小本本 v2 ===
// 純前端 PWA，資料只存使用者自己的手機 localStorage

const STORAGE_KEY = 'healing-budget-v1';

const DEFAULT_TAG_EMOJI = {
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
    { id: 'w1', name: '錢包一' },
    { id: 'w2', name: '錢包二' },
    { id: 'w3', name: '錢包三' },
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
let currentWallet = 'all';   // 'all' | wallet id
let currentMonth = todayISO().slice(0, 7);
let currentDay = todayISO();
let editingId = null;
let entryType = 'expense';
let selectedTag = null;
let calcExpr = '';
let entryWallet = null;
let entryDate = null;
let calcVisible = false;
let pickerSource = 'grid';
let pickerCatIdx = 0;
let pickedEmoji = '📌';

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
const DONUT_COLORS = ['#F5A5A5', '#A8D5BA', '#F5D78E', '#B5D7E7', '#C8B6D9', '#F8B5B5', '#FCEBC5', '#E8DAEF', '#FFE0CF', '#D4E8D4'];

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
function saveData() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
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
  return (loan.repayments || []).reduce((s, r) => s + r.amount, 0);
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

function renderLoansDialog() {
  const loans = state.loans || [];
  const lent = loans.filter(l => l.direction === 'lend' && !loanIsClosed(l)).reduce((s, l) => s + loanRemaining(l), 0);
  const borrowed = loans.filter(l => l.direction === 'borrow' && !loanIsClosed(l)).reduce((s, l) => s + loanRemaining(l), 0);
  $('#totalLent').textContent = fmt(lent);
  $('#totalBorrowed').textContent = fmt(borrowed);

  const active = loans.filter(l => !loanIsClosed(l));
  const closed = loans.filter(l => loanIsClosed(l));
  $('#loanCountActive').textContent = active.length;
  $('#loanCountClosed').textContent = closed.length;

  $$('#loanTabs .loan-tab').forEach(b => b.classList.toggle('active', b.dataset.status === activeLoanTab));

  const list = $('#loanList');
  const showList = activeLoanTab === 'active' ? active : closed;
  if (showList.length === 0) {
    if (activeLoanTab === 'active') {
      list.innerHTML = `<div class="empty">
        <div class="empty-emoji">💳</div>
        <p>沒有借貸往來，輕鬆～</p>
        <small>點右上 + 新增借貸或貸款</small>
      </div>`;
    } else {
      list.innerHTML = `<div class="empty">
        <div class="empty-emoji">✓</div>
        <p>還沒有已結清的借貸</p>
        <small>慢慢還、慢慢結清就好 ♡</small>
      </div>`;
    }
    return;
  }
  list.innerHTML = showList.map(l => {
    const paid = loanPaid(l);
    const total = l.totalAmount;
    const pct = loanProgress(l);
    const remain = loanRemaining(l);
    const dirLbl = l.direction === 'lend' ? '借出去' : '借進來';
    const dirCls = l.direction;
    const cardCls = loanIsClosed(l) ? 'loan-card closed' : 'loan-card';
    return `<div class="${cardCls}" data-loan-id="${l.id}">
      <div class="loan-card-head">
        <div class="loan-card-name">
          ${escapeHtml(l.counterparty)}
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
function openLoanForm(loan = null) {
  editingLoanId = loan ? loan.id : null;
  editingLoanDirection = loan ? loan.direction : 'lend';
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
    const loan = state.loans.find(l => l.id === editingLoanId);
    if (!loan) return;
    loan.direction = editingLoanDirection;
    loan.counterparty = counter;
    loan.totalAmount = total;
    loan.date = date;
    loan.note = note;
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
  if (!confirm('確定刪除這筆借貸？所有還款歷程也會一起刪除。')) return;
  state.loans = state.loans.filter(l => l.id !== editingLoanId);
  saveData();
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
  const l = state.loans.find(x => x.id === viewingLoanId);
  if (!l) return;
  const paid = loanPaid(l);
  const total = l.totalAmount;
  const pct = loanProgress(l);
  const remain = loanRemaining(l);
  const dirLbl = l.direction === 'lend' ? `借給 ${l.counterparty}` : `跟 ${l.counterparty} 借`;
  const dirCls = l.direction;
  const closed = loanIsClosed(l);
  $('#loanDetailTitle').textContent = closed ? '借貸明細（已結清）' : '借貸明細';
  $('#loanDetailHeader').innerHTML = `
    <div class="name">
      ${escapeHtml(l.counterparty)}
      <span class="dir ${dirCls}" style="font-size:12px;font-weight:600;padding:1px 6px;border-radius:999px;background:${l.direction === 'lend' ? 'var(--green-soft)' : 'var(--pink-bg)'};color:${l.direction === 'lend' ? 'var(--green-deep)' : 'var(--pink-deep)'}">${dirLbl}</span>
    </div>
    <div class="meta">${l.date}${l.note ? ' · ' + escapeHtml(l.note) : ''}</div>
    <div class="loan-card-progress" style="margin:10px 0 4px"><div class="fill ${dirCls}" style="width:${pct}%"></div></div>
    <div class="progress-row">
      <span class="total">已還 $${fmt(paid)} / $${fmt(total)} (${pct}%)</span>
      ${closed ? '<span style="color:var(--green-deep);font-weight:700">✓ 已結清</span>' : `<span class="remain">剩 $${fmt(remain)}</span>`}
    </div>
  `;
  // 還款列表
  const reps = (l.repayments || []).slice().sort((a, b) => b.date.localeCompare(a.date));
  const list = $('#loanRepaymentList');
  if (reps.length === 0) {
    list.innerHTML = `<div class="empty" style="padding:14px"><p>還沒有還款紀錄</p></div>`;
  } else {
    list.innerHTML = reps.map(r => `
      <div class="repayment-item" data-rid="${r.id}">
        <div class="info">${r.date.slice(5).replace('-', '/')}<small>${escapeHtml(r.note || '')}</small></div>
        <div class="amt">$${fmt(r.amount)}</div>
      </div>
    `).join('');
    list.querySelectorAll('.repayment-item').forEach(el => {
      el.onclick = () => {
        if (!confirm('刪除這筆還款？')) return;
        const rid = el.dataset.rid;
        const idx = (l.repayments || []).findIndex(r => r.id === rid);
        if (idx >= 0) {
          l.repayments.splice(idx, 1);
          saveData();
          renderLoanDetail();
          renderLoansDialog();
          toast('已刪除');
        }
      };
    });
  }
  // 結清/取消結清按鈕
  $('#btnCloseLoan').textContent = l.closed ? '取消結清' : '標記已結清';
  $('#btnAddRepayment').style.display = closed ? 'none' : 'block';
}
function openAddRepayment() {
  const l = state.loans.find(x => x.id === viewingLoanId);
  if (!l) return;
  const remain = loanRemaining(l);
  $('#repayTitle').textContent = `為「${l.counterparty}」加一筆還款`;
  $('#repayHint').textContent = `目前還剩 $${fmt(remain)} 未還。可以填部分還款金額。`;
  $('#rpAmount').value = '';
  $('#rpDate').value = todayISO();
  $('#rpNote').value = '';
  openDialog('dlgRepayment');
}
function saveRepayment() {
  const l = state.loans.find(x => x.id === viewingLoanId);
  if (!l) return;
  const amt = parseFloat($('#rpAmount').value);
  if (!amt || amt <= 0) { toast('請填金額'); return; }
  l.repayments = l.repayments || [];
  l.repayments.push({
    id: 'R' + uid(),
    amount: amt,
    date: $('#rpDate').value || todayISO(),
    note: $('#rpNote').value.trim(),
  });
  saveData();
  closeDialog('dlgRepayment');
  toast(`已記錄還款 $${fmt(amt)}`);
  renderLoanDetail();
  renderLoansDialog();
}
function toggleCloseLoan() {
  const l = state.loans.find(x => x.id === viewingLoanId);
  if (!l) return;
  l.closed = !l.closed;
  saveData();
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
  if (name === 'add') { openEntryDialog(); return; }
  currentView = name;
  $$('.view').forEach(v => v.classList.toggle('active', v.dataset.view === name));
  $$('.nav-item').forEach(n => n.classList.toggle('active', n.dataset.nav === name));
  if (name === 'home') renderHome();
  if (name === 'calendar') renderCalendar();
  if (name === 'reports') renderReports();
  if (name === 'profile') renderProfile();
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
function renderHome() {
  // 錢包 chips
  renderHomeWalletChips();

  // 問候語
  const h = new Date().getHours();
  let greet = '今天也要好好記帳喔！';
  if (h < 12) greet = '早安，今天也要好好記帳喔！';
  else if (h < 18) greet = '午安，記得記下今天花了什麼～';
  else greet = '晚安，今天的帳記了嗎？';
  $('#greetMain').textContent = greet;
  // 副標：顯示目前篩選的錢包
  const subEl = $('#greetSub');
  if (currentWallet === 'all') subEl.textContent = '慢慢記、慢慢存';
  else {
    const w = state.wallets.find(x => x.id === currentWallet);
    subEl.textContent = `現在看：${w?.name || ''}`;
  }

  // 今日
  const today = txInDay(todayISO());
  const tInc = today.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const tExp = today.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  $('#todayIncome').textContent = fmt(tInc);
  $('#todayExpense').textContent = fmt(tExp);

  // 餘額（依篩選錢包累積）
  const allTx = txAll();
  const allInc = allTx.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const allExp = allTx.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const balance = allInc - allExp;
  const bEl = $('#balanceVal');
  if (state.hideBalance) {
    bEl.textContent = '✱ ✱ ✱ ✱';
    bEl.classList.add('hidden');
  } else {
    bEl.textContent = (balance < 0 ? '-$' : '$') + fmt(balance);
    bEl.classList.remove('hidden');
  }
  bEl.classList.toggle('over', balance < 0);

  // 月度
  const monthTx = txInMonth(currentMonth);
  const mInc = monthTx.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const mExp = monthTx.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const mSave = mInc - mExp;
  $('#mIncome').textContent = fmt(mInc);
  $('#mExpense').textContent = fmt(mExp);
  $('#mSave').textContent = fmt(mSave);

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
  const recent = txAll().slice().sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)).slice(0, 5);
  const list = $('#recentList');
  if (recent.length === 0) {
    list.innerHTML = `<div class="empty">
      <div class="empty-emoji">📒</div>
      <p>還沒有記錄喔</p>
      <small>記下第一筆，錢錢就會慢慢清楚 ♡</small>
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
  const walletPart = w ? ` · <span class="tx-wallet">${escapeHtml(w.name)}</span>` : '';
  return `<div class="tx-item" data-id="${t.id}">
    <div class="tx-ico">${iconHtml(t.tag)}</div>
    <div class="tx-body">
      <div class="tx-title">${escapeHtml(t.note || t.tag)}</div>
      <div class="tx-meta">${md} · ${escapeHtml(t.tag)}${walletPart}</div>
    </div>
    <div class="tx-amount ${t.type}">${sign}$${fmt(t.amount)}</div>
  </div>`;
}

function renderHomeWalletChips() {
  const wrap = $('#homeWalletChips');
  if (!wrap) return;
  wrap.innerHTML = '';
  const all = [{ id: 'all', name: '全部錢包' }, ...state.wallets];
  all.forEach(w => {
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
  monthTx.filter(t => t.type === 'expense').forEach(t => {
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
    c.innerHTML = `<span>${d}</span>`;
    if (dayMap[d]) {
      const topTag = Object.entries(dayMap[d]).sort((a, b) => b[1] - a[1])[0][0];
      c.innerHTML += `<span class="day-emoji">${iconHtml(topTag)}</span>`;
    }
    c.onclick = () => { currentDay = dateStr; renderCalendar(); };
    grid.appendChild(c);
  }

  // 當日明細
  const dayTx = txInDay(currentDay);
  const dayExp = dayTx.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const dayInc = dayTx.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const wd = ['日','一','二','三','四','五','六'][new Date(currentDay + 'T00:00:00').getDay()];
  const md = currentDay.slice(5).replace('-', '/');
  $('#calDayLabel').textContent = `${md} (${wd}) 的支出`;
  $('#calDayTotal').textContent = '-$' + fmt(dayExp);

  const list = $('#calDayList');
  if (dayTx.length === 0) {
    list.innerHTML = `<div class="empty">
      <div class="empty-emoji">📅</div>
      <p>這天還沒有記錄</p>
      <small>休息日也是好日子 ♡</small>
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
function renderReports() {
  const [y, m] = currentMonth.split('-').map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  $('#reportRange').textContent = `${y}年${m}月 (${m}/1 ~ ${m}/${lastDay})`;

  const monthTx = txInMonth(currentMonth);
  const inc = monthTx.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const exp = monthTx.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  $('#rIncome').textContent = fmt(inc);
  $('#rExpense').textContent = fmt(exp);
  $('#rSave').textContent = fmt(inc - exp);

  // === Donut: 支出分類比例 ===
  renderDonut(monthTx.filter(t => t.type === 'expense'));

  // === Bar chart: 過去 6 個月支出趨勢 ===
  renderBarChart();
}

function renderDonut(expTx) {
  const svg = $('#donutSvg');
  const legend = $('#donutLegend');
  const totalEl = $('#donutTotal');
  const total = expTx.reduce((s, t) => s + t.amount, 0);
  totalEl.textContent = '$' + fmt(total);

  if (total === 0) {
    svg.innerHTML = `<circle cx="50" cy="50" r="40" fill="none" stroke="#F0E8DC" stroke-width="14"/>`;
    legend.innerHTML = `<div style="text-align:center;width:100%;padding:14px 0">
      <div style="font-size:32px;opacity:0.5;margin-bottom:4px">📊</div>
      <div style="color:var(--ink-soft);font-size:12px;font-weight:600">本月還沒有支出</div>
      <small style="color:var(--ink-mute);font-size:10px;display:block;margin-top:4px">先去花一下再回來看看 ♡</small>
    </div>`;
    return;
  }

  const sums = {};
  expTx.forEach(t => { sums[t.tag] = (sums[t.tag] || 0) + t.amount; });
  const items = Object.entries(sums).sort((a, b) => b[1] - a[1]);

  const cx = 50, cy = 50, r = 40, stroke = 14;
  let acc = 0;
  let svgPaths = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#F0E8DC" stroke-width="${stroke}"/>`;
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
      .filter(t => t.type === 'expense' && monthOf(t.date) === M.ym)
      .reduce((s, t) => s + t.amount, 0),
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
  refreshBackupStatus();
  renderWalletEditor();
  renderTagEditor();
  $('#budgetSummary').textContent = state.monthlyBudget > 0
    ? `每月 $${fmt(state.monthlyBudget)}`
    : '尚未設定';
  // 借貸摘要
  const active = (state.loans || []).filter(l => !loanIsClosed(l));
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

function renderWalletEditor() {
  const we = $('#walletEdit');
  we.innerHTML = '';
  state.wallets.forEach((w, idx) => {
    const row = document.createElement('div');
    row.className = 'wallet-edit-row';
    const canDelete = state.wallets.length > 1;
    row.innerHTML = `
      <span style="font-size:18px">💼</span>
      <input type="text" value="${escapeHtml(w.name)}" maxlength="8" />
      <button class="del-btn" ${canDelete ? '' : 'disabled style="opacity:0.3"'}>×</button>
    `;
    const inp = row.querySelector('input');
    const del = row.querySelector('.del-btn');
    inp.oninput = () => {
      state.wallets[idx].name = inp.value.trim() || `錢包 ${idx+1}`;
      saveData();
    };
    if (canDelete) {
      del.onclick = () => {
        const used = state.transactions.filter(t => t.wallet === w.id).length;
        const msg = used > 0 ? `刪除「${w.name}」？此錢包還有 ${used} 筆紀錄會一起刪除！` : `刪除「${w.name}」？`;
        if (!confirm(msg)) return;
        state.transactions = state.transactions.filter(t => t.wallet !== w.id);
        state.wallets.splice(idx, 1);
        saveData();
        renderWalletEditor();
        renderHome();
      };
    }
    we.appendChild(row);
  });
  // 新增列
  const addRow = document.createElement('div');
  addRow.className = 'wallet-edit-row';
  addRow.innerHTML = `
    <span style="font-size:18px;color:var(--green-deep)">＋</span>
    <input type="text" placeholder="新增錢包名稱…" maxlength="8" />
    <button class="del-btn add">＋</button>
  `;
  const inp = addRow.querySelector('input');
  const btn = addRow.querySelector('.del-btn');
  btn.onclick = () => {
    const v = inp.value.trim();
    if (!v) return;
    if (state.wallets.length >= 10) { toast('最多 10 個錢包'); return; }
    state.wallets.push({ id: 'w' + uid(), name: v });
    saveData();
    inp.value = '';
    renderWalletEditor();
  };
  inp.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); btn.click(); } };
  we.appendChild(addRow);
}

function renderTagEditor() {
  const te = $('#tagEdit');
  te.innerHTML = '';
  state.tags.forEach((tag, idx) => {
    const row = document.createElement('div');
    row.className = 'wallet-edit-row';
    row.innerHTML = `
      <button class="ico-btn-edit" style="border:none;background:transparent;width:32px;height:32px;border-radius:50%;display:grid;place-items:center;background:var(--paper)">${iconHtml(tag)}</button>
      <input type="text" value="${escapeHtml(tag)}" maxlength="8" />
      <button class="del-btn">×</button>
    `;
    const icoBtn = row.querySelector('.ico-btn-edit');
    const inp = row.querySelector('input');
    const del = row.querySelector('.del-btn');
    icoBtn.onclick = () => openEmojiPicker(tag);
    inp.oninput = () => {
      const newName = inp.value.trim();
      if (!newName) return;
      const old = state.tags[idx];
      state.tags[idx] = newName;
      state.transactions.forEach(t => { if (t.tag === old) t.tag = newName; });
      if (state.tagEmojis[old]) {
        state.tagEmojis[newName] = state.tagEmojis[old];
        delete state.tagEmojis[old];
      }
      saveData();
    };
    del.onclick = () => {
      if (!confirm(`刪除分類「${tag}」？已使用此分類的紀錄會改成「其他」`)) return;
      state.tags.splice(idx, 1);
      state.transactions.forEach(t => { if (t.tag === tag) t.tag = '其他'; });
      saveData();
      renderTagEditor();
    };
    te.appendChild(row);
  });
  // 新增列
  const addRow = document.createElement('div');
  addRow.className = 'wallet-edit-row';
  addRow.style.cursor = 'pointer';
  addRow.innerHTML = `
    <span style="font-size:18px;width:32px;text-align:center;color:var(--green-deep);font-weight:700">＋</span>
    <div style="flex:1;font-size:14px;color:var(--ink-soft);font-weight:600">新增分類…</div>
    <button class="del-btn add">＋</button>
  `;
  addRow.onclick = () => openNewTagDialog('settings');
  te.appendChild(addRow);
}

// ============================================
// === Dialog 控制
// ============================================
function openDialog(id) { $('#' + id).classList.add('show'); }
function closeDialog(id) { $('#' + id).classList.remove('show'); }

// === 新增/編輯 紀錄 ===
function openEntryDialog(tx = null) {
  editingId = tx ? tx.id : null;
  entryType = tx ? tx.type : 'expense';
  selectedTag = tx ? tx.tag : (state.tags[0] || '其他');
  entryWallet = tx ? tx.wallet : (state.wallets[0]?.id || 'w1');
  entryDate = tx ? tx.date : todayISO();
  calcExpr = tx ? String(tx.amount) : '';
  calcVisible = false;

  $('#entryTitle').textContent = tx ? '編輯記錄' : '新增記錄';
  $('#btnDelete').hidden = !tx;
  $('#inNote').value = tx ? (tx.note || '') : '';
  $('#noteCount').textContent = ($('#inNote').value.length) + '/50';
  $('#inDate').value = entryDate;
  $('#calcPad').style.display = 'none';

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
  state.tags.forEach(tag => {
    const cell = document.createElement('button');
    cell.className = 'cat-cell' + (selectedTag === tag ? ' selected ' + entryType : '');
    cell.innerHTML = `<span class="ico">${iconHtml(tag)}</span><span class="lbl">${escapeHtml(tag)}</span>`;
    cell.onclick = () => { selectedTag = tag; renderTagGrid(); };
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
  state.wallets.forEach(w => {
    const c = document.createElement('button');
    c.className = 'wallet-chip' + (entryWallet === w.id ? ' active' : '');
    c.textContent = w.name;
    c.onclick = () => { entryWallet = w.id; renderEntryWalletChips(); };
    wrap.appendChild(c);
  });
}

function renderCalcDisplay() {
  const v = evalCalc(calcExpr);
  const el = $('#calcDisplay');
  el.classList.remove('income', 'expense');
  el.classList.add(entryType);
  el.textContent = '$' + (calcExpr || fmt(v));
}

function evalCalc(expr) {
  if (!expr) return 0;
  if (!/^[0-9+\-.]+$/.test(expr)) return 0;
  try {
    let e = expr.replace(/[+\-.]+$/, '');
    if (!e) return 0;
    return Number(Function('"use strict"; return (' + e + ')')()) || 0;
  } catch { return 0; }
}

function calcKey(k) {
  if (k === 'AC') calcExpr = '';
  else if (k === 'DEL') calcExpr = calcExpr.slice(0, -1);
  else if (k === '+' || k === '-') {
    if (!calcExpr) return;
    if (/[+\-]$/.test(calcExpr)) calcExpr = calcExpr.slice(0, -1) + k;
    else calcExpr += k;
  }
  else if (k === '.') {
    const seg = calcExpr.split(/[+\-]/).pop();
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
    type: entryType,
    amount,
    tag: selectedTag || '其他',
    note: $('#inNote').value.trim(),
    date: $('#inDate').value || todayISO(),
  };
  if (editingId) {
    const i = state.transactions.findIndex(t => t.id === editingId);
    if (i >= 0) state.transactions[i] = data;
  } else {
    state.transactions.push(data);
  }
  saveData();
  closeDialog('dlgEntry');
  toast(editingId ? '已更新' : '已記錄 ✓');
  if (currentView === 'home') renderHome();
  else if (currentView === 'calendar') renderCalendar();
  else if (currentView === 'reports') renderReports();
}

function deleteEntry() {
  if (!editingId) return;
  if (!confirm('確定要刪除這筆紀錄？')) return;
  state.transactions = state.transactions.filter(t => t.id !== editingId);
  saveData();
  closeDialog('dlgEntry');
  toast('已刪除');
  if (currentView === 'home') renderHome();
  else if (currentView === 'calendar') renderCalendar();
  else if (currentView === 'reports') renderReports();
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
  $('#newTagName').disabled = true;
  $('#btnNewTagSave').textContent = '儲存圖示';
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
    state.tagEmojis[_editingTagName] = pickedEmoji;
    saveData();
    closeDialog('dlgNewTag');
    toast('已更新圖示');
    renderTagEditor();
    if (currentView === 'home') renderHome();
    return;
  }
  const name = $('#newTagName').value.trim().slice(0, 6);
  if (!name) { toast('請輸入分類名稱'); return; }
  if (state.tags.includes(name)) {
    state.tagEmojis[name] = pickedEmoji;
    selectedTag = name;
  } else {
    state.tags.push(name);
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
      else if (currentView === 'reports') renderReports();
    };
    list.appendChild(cell);
  });
  openDialog('dlgMonth');
}

// === 預算 ===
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
  if (currentView === 'home') renderHome();
  if (currentView === 'profile') renderProfile();
}
function clearBudget() {
  if (!confirm('確定取消預算？')) return;
  state.monthlyBudget = 0;
  saveData();
  closeDialog('dlgBudget');
  toast('預算已取消');
  if (currentView === 'home') renderHome();
  if (currentView === 'profile') renderProfile();
}

// === 轉帳 ===
function openTransferDialog() {
  if (state.wallets.length < 2) { toast('至少要有 2 個錢包才能轉帳'); return; }
  const from = $('#trFrom');
  const to = $('#trTo');
  from.innerHTML = '';
  to.innerHTML = '';
  state.wallets.forEach(w => {
    from.innerHTML += `<option value="${w.id}">${escapeHtml(w.name)}</option>`;
    to.innerHTML += `<option value="${w.id}">${escapeHtml(w.name)}</option>`;
  });
  to.value = state.wallets[1].id;
  $('#trAmount').value = '';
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
  const fromName = state.wallets.find(w => w.id === fromId).name;
  const toName = state.wallets.find(w => w.id === toId).name;
  state.transactions.push({
    id: uid(), wallet: fromId, type: 'expense', amount: amt,
    tag: '轉帳', note: `轉到 ${toName}`, date,
  });
  state.transactions.push({
    id: uid(), wallet: toId, type: 'income', amount: amt,
    tag: '轉帳', note: `從 ${fromName}`, date,
  });
  saveData();
  closeDialog('dlgTransfer');
  toast('轉帳完成');
  renderHome();
}

// === 備份 / 還原 ===
function daysSinceBackup() {
  if (!state.lastBackupAt) return null;
  const ms = Date.now() - new Date(state.lastBackupAt).getTime();
  return Math.floor(ms / 86400000);
}
function exportJSON() {
  const payload = {
    app: '收支小本本',
    version: 2,
    exportedAt: new Date().toISOString(),
    state: {
      wallets: state.wallets,
      tags: state.tags,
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
  a.download = `收支小本本_備份_${todayISO()}_${count}筆.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  state.lastBackupAt = new Date().toISOString();
  saveData();
  refreshBackupStatus();
  alert(`✓ 已產生備份檔（${count} 筆）\n\n👉 請存到 LINE Keep / Google Drive / iCloud，換手機時就能還原。`);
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
      switchView('home');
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
  if (!confirm('再確認一次：所有紀錄、錢包、分類、預算都會消失！')) return;
  state = JSON.parse(JSON.stringify(DEFAULT_DATA));
  saveData();
  currentMonth = todayISO().slice(0, 7);
  currentDay = todayISO();
  switchView('home');
  toast('已清除');
}

// ============================================
// === 事件
// ============================================
function bindEvents() {
  // Bottom nav
  $$('.nav-item').forEach(el => {
    el.onclick = () => switchView(el.dataset.nav);
  });

  // 首頁
  $('#btnGoProfile').onclick = () => switchView('profile');
  $('#btnToggleEye').onclick = () => {
    state.hideBalance = !state.hideBalance;
    saveData();
    renderHome();
  };
  $('#monthCardClickable').onclick = openMonthPicker;
  $('#goAllRecords').onclick = () => switchView('calendar');
  $$('.quick-btn').forEach(b => {
    b.onclick = () => {
      const k = b.dataset.quick;
      if (k === 'income') { entryType = 'income'; openEntryDialog(); }
      else if (k === 'expense') { entryType = 'expense'; openEntryDialog(); }
      else if (k === 'transfer') openTransferDialog();
      else if (k === 'budget') openBudgetDialog();
    };
  });

  // 我的頁的借貸入口
  $('#rowGoLoans').onclick = openLoansDialog;

  // 借貸
  $('#btnNewLoan').onclick = () => openLoanForm();
  $('#btnSaveLoan').onclick = saveLoan;
  $('#btnDeleteLoan').onclick = deleteLoan;
  $('#btnEditLoan').onclick = () => {
    const l = state.loans.find(x => x.id === viewingLoanId);
    if (l) openLoanForm(l);
  };
  $('#btnAddRepayment').onclick = openAddRepayment;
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

  // 報表
  $$('#trendToggle button').forEach(b => {
    b.onclick = () => {
      $$('#trendToggle button').forEach(x => x.classList.toggle('active', x === b));
      // 簡化：只實作月，週/日先 placeholder
      renderBarChart();
    };
  });

  // 我的
  $('#btnBackupJSON').onclick = exportJSON;
  $('#btnRestoreJSON').onclick = importJSON;
  $('#btnClear').onclick = clearAll;
  $('#rowSetBudget').onclick = openBudgetDialog;

  // 紀錄彈窗
  $('#btnSave').onclick = saveEntry;
  $('#btnDelete').onclick = deleteEntry;
  $$('#typeToggle button').forEach(b => {
    b.onclick = () => {
      entryType = b.dataset.type;
      $$('#typeToggle button').forEach(x => x.classList.toggle('active', x === b));
      renderTagGrid();
      renderCalcDisplay();
    };
  });
  $('#btnToggleCalc').onclick = () => {
    calcVisible = !calcVisible;
    $('#calcPad').style.display = calcVisible ? 'grid' : 'none';
  };
  $$('.calc-key').forEach(b => { b.onclick = () => calcKey(b.dataset.k); });
  $('#inNote').oninput = (e) => {
    $('#noteCount').textContent = e.target.value.length + '/50';
  };
  $('#inDate').onchange = (e) => { entryDate = e.target.value || todayISO(); };

  // 新增分類彈窗
  $('#btnNewTagSave').onclick = saveNewTag;

  // 預算
  $('#btnSaveBudget').onclick = saveBudget;
  $('#btnClearBudget').onclick = clearBudget;

  // 轉帳
  $('#btnSaveTransfer').onclick = saveTransfer;

  // Dialog 關閉
  $$('[data-close]').forEach(el => {
    el.onclick = () => el.closest('.dialog-bg').classList.remove('show');
  });
  $$('.dialog-bg').forEach(bg => {
    bg.onclick = (e) => { if (e.target === bg) bg.classList.remove('show'); };
  });
}

// === 啟動前的小遷移：修正舊的轉帳 emoji（其實 iconHtml 已經特例處理，這只是讓 state 乾淨） ===
(function migrate() {
  if (state.tagEmojis && ['💱', '🔄', '↔️'].includes(state.tagEmojis['轉帳'])) {
    state.tagEmojis['轉帳'] = '⇄';
    saveData();
  }
})();

// === 一鍵搬到新版 CoWallet ===
// 資料壓縮後放在網址 # 後面帶到新網址（# 後面的內容不會送到任何伺服器）
const NEW_APP_URL = 'https://tung-healing-budget.web.app/';
function bytesToB64url(bytes) {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
async function migrateToNew() {
  const n = state.transactions.length;
  if (!confirm(`要把這裡的 ${n} 筆記錄搬到新版 CoWallet 嗎？\n\n到新版後登入帳號，資料就會存進去。\n這裡的資料不會刪除。`)) return;
  const json = JSON.stringify({
    wallets: state.wallets, tags: state.tags, tagEmojis: state.tagEmojis,
    transactions: state.transactions, monthlyBudget: state.monthlyBudget, loans: state.loans || [],
  });
  let payload;
  try {
    if (!('CompressionStream' in window)) throw new Error('no gzip');
    const stream = new Blob([json]).stream().pipeThrough(new CompressionStream('gzip'));
    payload = 'g.' + bytesToB64url(new Uint8Array(await new Response(stream).arrayBuffer()));
  } catch {
    payload = 'j.' + bytesToB64url(new TextEncoder().encode(json));
  }
  location.href = NEW_APP_URL + '#migrate=' + payload;
}
document.querySelectorAll('[data-move-new]').forEach(b => { b.onclick = migrateToNew; });

// === 啟動 ===
bindEvents();
switchView('home');
