// === CoWallet：雲端同步（Firebase） ===
// 個人帳：users/{uid}（設定）＋ users/{uid}/tx/{id}（每筆紀錄）
// 共同帳：books/{bookId}（帳本＋成員）＋ books/{bookId}/items/{id}（支出 / 還款）
// app.js 先載入並提供 window.App；這裡提供 window.Cloud。

import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import {
  getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signInWithRedirect,
  getRedirectResult, signInWithEmailAndPassword, createUserWithEmailAndPassword,
  sendPasswordResetEmail, signOut,
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager,
  doc, collection, onSnapshot, setDoc, getDoc, updateDoc, writeBatch, query, where,
  arrayUnion, arrayRemove, deleteField,
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

const app = initializeApp({
  apiKey: 'AIzaSyDaE0KAK-Ib26BqY5QD5DPPh_O60yPjjqU',
  // 登入中轉頁用「目前這個網址」：iPhone Safari 會擋跨網域的登入交接（登入完又跳回登入頁）。
  // web.app 的 /__/auth/handler 由 Firebase Hosting 自動提供；Google OAuth 用戶端要加這個轉址網址。
  authDomain: location.hostname === 'tung-healing-budget.web.app' ? 'tung-healing-budget.web.app' : 'tung-healing-budget.firebaseapp.com',
  projectId: 'tung-healing-budget',
  storageBucket: 'tung-healing-budget.firebasestorage.app',
  messagingSenderId: '242797878175',
  appId: '1:242797878175:web:9a4575c4121cecb5977baa',
});
const auth = getAuth(app);
let db;
try {
  db = initializeFirestore(app, {
    ignoreUndefinedProperties: true,
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });
} catch {
  db = initializeFirestore(app, { ignoreUndefinedProperties: true });
}

const SETTINGS_KEYS = ['wallets', 'tags', 'incomeTags', 'tagEmojis', 'monthlyBudget', 'hideBalance', 'loans', 'lastBackupAt', 'pinnedWallets', 'accounts', 'homeHidden', 'catBudgets', 'savingGoals', 'walletBudgets', 'recurring', 'homeOrder'];
const pick = (o) => { const r = {}; SETTINGS_KEYS.forEach(k => { if (o && o[k] !== undefined) r[k] = o[k]; }); return r; };

let uid = null;
let unsubs = [];
let bookUnsubs = new Map();
let synced = { settings: null, tx: new Map() };
let ready = false;

function stopAll() {
  unsubs.forEach(f => f()); unsubs = [];
  bookUnsubs.forEach(f => f()); bookUnsubs = new Map();
  synced = { settings: null, tx: new Map() };
  ready = false;
}

onAuthStateChanged(auth, (user) => {
  stopAll();
  uid = user ? user.uid : null;
  window.App.onAuth(user ? { uid, email: user.email || '', name: user.displayName || '' } : null);
  if (!user) return;

  // ── 個人帳：兩個監聽都回來才算「第一次載入完成」
  let gotS = false, gotT = false, firstS = null, firstT = null;
  const maybeFirst = () => {
    if (!gotS || !gotT || ready) return;
    ready = true;
    window.App.onRemoteInitial({ settings: firstS, tx: firstT });
  };
  // includeMetadataChanges：新帳號雲端是空的時，「快取空的 → 伺服器確認也是空的」資料沒變，
  // 不開這個就不會再通知，第一次載入會永遠卡住（同步永遠不啟動）。
  const META = { includeMetadataChanges: true };
  let lastS = null, lastT = null;
  unsubs.push(onSnapshot(doc(db, 'users', uid), META, (snap) => {
    const d = snap.exists() ? pick(snap.data()) : null;
    const str = d ? JSON.stringify(d) : null;
    if (!snap.metadata.hasPendingWrites) synced.settings = str; else lastS = str;
    // 新手機快取是空的：空的快取結果不算數，等伺服器回來才判斷「雲端有沒有資料」
    if (!gotS) { if (!d && snap.metadata.fromCache) return; gotS = true; firstS = d; lastS = str; maybeFirst(); return; }
    if (ready && d && !snap.metadata.hasPendingWrites && str !== lastS) { lastS = str; window.App.onRemoteSettings(d); }
  }, (e) => console.warn('settings', e)));
  unsubs.push(onSnapshot(collection(db, 'users', uid, 'tx'), META, (snap) => {
    const list = snap.docs.map(x => x.data());
    const str = JSON.stringify(list);
    if (!snap.metadata.hasPendingWrites) synced.tx = new Map(list.map(t => [t.id, JSON.stringify(t)])); else lastT = str;
    if (!gotT) { if (!list.length && snap.metadata.fromCache) return; gotT = true; firstT = list; lastT = str; maybeFirst(); return; }
    if (ready && !snap.metadata.hasPendingWrites && str !== lastT) { lastT = str; window.App.onRemoteTx(list); }
  }, (e) => console.warn('tx', e)));

  // ── 共同帳本：我加入的所有帳本
  unsubs.push(onSnapshot(query(collection(db, 'loans'), where('memberUids', 'array-contains', uid)), (snap) => {
    window.App.onLoans(snap.docs.map(d => ({ id: d.id, ...d.data() })));
  }, (e) => console.warn('loans', e)));
  unsubs.push(onSnapshot(query(collection(db, 'books'), where('memberUids', 'array-contains', uid)), (snap) => {
    const books = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    const ids = new Set(books.map(b => b.id));
    bookUnsubs.forEach((f, id) => { if (!ids.has(id)) { f(); bookUnsubs.delete(id); } });
    books.forEach(b => { if (!bookUnsubs.has(b.id)) listenItems(b.id, 0); });
    window.App.onBooks(books);
  }, (e) => console.warn('books', e)));
});

// 帳本明細監聽。剛建立 / 剛加入時，伺服器可能還沒確認成員身分 → 權限被擋，
// 監聽會直接死掉，所以被擋就隔一下重新掛（最多重試 8 次）。
function listenItems(bookId, tries) {
  const myUid = uid;
  bookUnsubs.set(bookId, onSnapshot(collection(db, 'books', bookId, 'items'), (s2) => {
    window.App.onBookItems(bookId, s2.docs.map(x => x.data()));
  }, (e) => {
    if (e.code !== 'permission-denied' || tries >= 8) { console.warn('items', e); return; }
    setTimeout(() => {
      if (uid === myUid && bookUnsubs.has(bookId)) listenItems(bookId, tries + 1);
    }, 600 * (tries + 1));
  }));
}

getRedirectResult(auth).catch((e) => window.App.onAuthError(e));

// ── 個人帳：只寫有變動的部分
async function pushState(s) {
  if (!uid || !ready) return;
  const ops = [];
  const st = pick(s);
  const stStr = JSON.stringify(st);
  if (stStr !== synced.settings) {
    ops.push(['set', doc(db, 'users', uid), { ...st, updatedAt: Date.now() }]);
    synced.settings = stStr;
  }
  const seen = new Set();
  for (const t of s.transactions) {
    seen.add(t.id);
    const str = JSON.stringify(t);
    if (synced.tx.get(t.id) !== str) {
      ops.push(['set', doc(db, 'users', uid, 'tx', t.id), t]);
      synced.tx.set(t.id, str);
    }
  }
  for (const id of [...synced.tx.keys()]) {
    if (!seen.has(id)) { ops.push(['del', doc(db, 'users', uid, 'tx', id)]); synced.tx.delete(id); }
  }
  for (let i = 0; i < ops.length; i += 450) {
    const b = writeBatch(db);
    ops.slice(i, i + 450).forEach(([k, ref, data]) => k === 'set' ? b.set(ref, data) : b.delete(ref));
    await b.commit();
  }
}

// ── 共同帳本
async function createBook({ name, emoji, members, myMemberId, cats, fund, shared, budget, purpose, importUids, importMe }) {
  const ref = doc(collection(db, 'books'));
  // 從舊帳本帶入成員：那些人直接是成員（不用再點連結），「我是誰」也沿用舊帳本的對應
  const me = { ...(importMe || {}) };
  if (myMemberId) me[uid] = myMemberId; else delete me[uid];
  await setDoc(ref, {
    name, emoji, members, cats: cats || [], fund: !!fund, shared: !!shared, budget: Number(budget) || 0, purpose: purpose || '',
    memberUids: [uid, ...(importUids || []).filter(u => u !== uid)], ownerUid: uid,
    me,
    createdAt: Date.now(),
  });
  return ref.id;
}
async function updateBook(id, { name, emoji, members, myMemberId, cats, fund, shared, budget, purpose }) {
  const patch = { name, emoji, members, cats: cats || [], fund: !!fund, shared: !!shared, budget: Number(budget) || 0, purpose: purpose || '' };
  patch['me.' + uid] = myMemberId || deleteField();
  await updateDoc(doc(db, 'books', id), patch);
}
async function joinBook(id) {
  const ref = doc(db, 'books', id);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('not-found');
  const data = snap.data();
  if (!(data.memberUids || []).includes(uid)) await updateDoc(ref, { memberUids: arrayUnion(uid) });
  return { id, ...data };
}
async function leaveBook(id) {
  await updateDoc(doc(db, 'books', id), { memberUids: arrayRemove(uid), ['me.' + uid]: deleteField() });
}
async function deleteBook(id, itemIds) {
  const b = writeBatch(db);
  itemIds.slice(0, 450).forEach(i => b.delete(doc(db, 'books', id, 'items', i)));
  await b.commit();
  if (itemIds.length > 450) return deleteBook(id, itemIds.slice(450));
  const b2 = writeBatch(db);
  b2.delete(doc(db, 'books', id));
  await b2.commit();
}
const saveItem = (bookId, item) => setDoc(doc(db, 'books', bookId, 'items', item.id), item);
const deleteItem = async (bookId, itemId) => {
  const b = writeBatch(db); b.delete(doc(db, 'books', bookId, 'items', itemId)); await b.commit();
};

// ── 登入
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
// iPhone / iPad（含 App 內瀏覽器）popup 常常拿不到結果，一律走整頁轉址
const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
async function signInGoogle() {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  if (isStandalone() || isIOS()) return signInWithRedirect(auth, provider);
  try { await signInWithPopup(auth, provider); }
  catch (e) {
    if (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment') return signInWithRedirect(auth, provider);
    throw e;
  }
}

// ── 雙方同步的借貸
async function createLoan(data) {
  const ref = doc(collection(db, 'loans'));
  await setDoc(ref, { ...data, ownerUid: uid, partnerUid: null, memberUids: [uid], createdAt: Date.now() });
  return ref.id;
}
const updateLoan = (id, patch) => updateDoc(doc(db, 'loans', id), patch);
async function joinLoan(id, myName) {
  const ref = doc(db, 'loans', id);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error('not-found');
  const d = snap.data();
  if (d.ownerUid === uid) return { status: 'own', data: d };
  if (d.partnerUid === uid) return { status: 'again', data: d };
  if (d.partnerUid) return { status: 'full', data: d };
  await updateDoc(ref, { memberUids: arrayUnion(uid), partnerUid: uid, partnerName: myName });
  return { status: 'ok', data: d };
}
const leaveLoan = (id) => updateDoc(doc(db, 'loans', id), { memberUids: arrayRemove(uid), partnerUid: null, ['names.' + uid]: deleteField() });
const deleteLoan = async (id) => { const b = writeBatch(db); b.delete(doc(db, 'loans', id)); await b.commit(); };

window.Cloud = {
  createLoan, updateLoan, joinLoan, leaveLoan, deleteLoan,
  pushState, createBook, updateBook, joinBook, leaveBook, deleteBook, saveItem, deleteItem,
  signInGoogle,
  signInEmail: (e, p) => signInWithEmailAndPassword(auth, e, p),
  signUpEmail: (e, p) => createUserWithEmailAndPassword(auth, e, p),
  resetPassword: (e) => sendPasswordResetEmail(auth, e),
  signOut: () => signOut(auth),
};
window.App.onCloudLoaded && window.App.onCloudLoaded();
