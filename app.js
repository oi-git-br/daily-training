'use strict';

/* =========================================================
   ことば
   ふだんは日本語。pt/ のページから開いたときだけブラジルのポルトガル語になる。
   ポルトガル語版はスクワットとプランクの2種目だけで、記録と設定も日本語版とは別に保存する。
   文字は tr('日本語', 'português') のように2つ並べて書く（index.html の文字の訳は pt/pt.js）
   ========================================================= */
const PT = document.documentElement.lang === 'pt-BR';
const tr = (ja, pt) => (PT ? pt : ja);
const nPt = (n, one, many) => `${n.toLocaleString('pt-BR')} ${n === 1 ? one : many}`; // 1 dia / 2 dias
const daysPt = (n) => nPt(n, 'dia', 'dias');
const leftPt = (n, text = n) => `${n === 1 ? 'falta' : 'faltam'} ${text}`; // falta 1 / faltam 2
const streakPt = (n) => nPt(n, 'dia seguido', 'dias seguidos');

/* =========================================================
   設定
   ========================================================= */
const DEFAULTS = {
  reps: 10,               // スクワットの回数
  sets: 3,                // スクワットのセット数
  plankSec: 60,           // プランクの秒数
  restSec: 60,            // スクワットのセット間の休憩
  pushReps: 5,            // 腕立て伏せの回数
  pushSets: 2,            // 腕立て伏せのセット数
  pushRestSec: 30,        // 腕立て伏せのセット間の休憩
  restBeforePushSec: 60,  // 腕立て伏せ前の休憩（スクワットのあと）
  crunchReps: 20,         // クランチの回数
  crunchSets: 2,          // クランチのセット数
  crunchRestSec: 60,      // クランチのセット間の休憩
  restBeforeCrunchSec: 60, // クランチ前の休憩（仰向けになる）
  restBeforePlankSec: 90, // プランク前の休憩
  prepSec: 5,             // 準備カウント
  sound: true,
  vibrate: true,
  voice: true,            // 声の案内（セット開始・休憩・残り10秒など）
  lightTheme: false,      // 明るい色の画面にする（標準は黒）
  accent: 'orange',       // アクセントの色
  bigText: false,         // 今日・記録・設定の文字を大きめにする
  confetti: true,         // お祝いの紙吹雪
  milestones: [3, 7, 14, 30, 50, 100, 300, 1000], // 連続日数がこの日数に届いたらお祝いする
};
// 保存済みの設定に、あとから増やした日数を1回だけ足す（2: 300日と1000日を追加）
const MILESTONE_REV = 2;
const MILESTONE_ADDED = { 2: [300, 1000] };
const MILESTONE_MIN = 2;
const MILESTONE_MAX = 9999;
const MILESTONE_COUNT_MAX = 20;
// 設定画面で変えられる範囲
const LIMITS = {
  reps:               { min: 1,  max: 50,  step: 1, unit: '回' },
  sets:               { min: 1,  max: 10,  step: 1, unit: 'セット' },
  plankSec:           { min: 10, max: 300, step: 5, unit: '秒' },
  restSec:            { min: 30, max: 120, step: 5, unit: '秒' },
  pushReps:           { min: 1,  max: 50,  step: 1, unit: '回' },
  pushSets:           { min: 1,  max: 10,  step: 1, unit: 'セット' },
  pushRestSec:        { min: 15, max: 120, step: 5, unit: '秒' },
  restBeforePushSec:  { min: 30, max: 120, step: 5, unit: '秒' },
  crunchReps:         { min: 2,  max: 60,  step: 1, unit: '回' },
  crunchSets:         { min: 1,  max: 10,  step: 1, unit: 'セット' },
  crunchRestSec:      { min: 30, max: 120, step: 5, unit: '秒' },
  restBeforeCrunchSec: { min: 30, max: 120, step: 5, unit: '秒' },
  restBeforePlankSec: { min: 30, max: 120, step: 5, unit: '秒' },
};
const SQUAT_EST_SEC = 30;   // 所要時間の目安と進み具合バーに使うスクワット1セットの目安
const PUSH_EST_SEC = 20;    // 同じく、腕立て伏せ1セットの目安
const CRUNCH_EST_SEC = 40;  // 同じく、クランチ1セットの目安
const CIRCLED = ['①', '②', '③', '④', '⑤'];
const TAP_GUARD_MS = 800;   // 画面が切り替わった直後の押し間違いを防ぐ
const COUNTDOWN_SEC = 5;    // 残り何秒から1秒ごとに「ピッ」を鳴らすか
// 合図の音は少し前に予約し、音の時計で正確な時刻に鳴らす（1秒の間隔がずれないように）
const CUE_LOOKAHEAD_MS = 150;
const TICK_MS = 50;
const SAY_AFTER_END_MS = 1300;  // 「ピーーー」のあと、声を出すまでの待ち
const SAY_AFTER_START_MS = 600; // 開始の「ピーン」のあと、声を出すまでの待ち
const SAY5_LEAD_MS = 200;        // 「5秒前」の声は出だしが少し遅れるので、その分だけ早めに読ませる
const KEY = tr('training.', 'training.pt.');
const SETTINGS_KEY = `${KEY}settings`;
const RECORDS_KEY = `${KEY}records`;
const UI_KEY = `${KEY}ui`; // 月のまとめを見たか・強さの提案に答えた日など（記録とは別）
const SYNC_KEY = `${KEY}sync`; // GitHub への自動保存（合言葉・最後に保存した時刻。バックアップには入れない）

const LIGHT_HOME_COLOR = '#f4f5f7';
const PHASE_COLORS = { home: '#121417', prep: '#3a4048', work: '#d9480f', rest: '#1971c2', done: '#2b8a3e' };
const WEEK = tr(['日', '月', '火', '水', '木', '金', '土'], ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']);
const MONTHS_PT = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const mdLabel = (d) => tr(`${d.getMonth() + 1}/${d.getDate()}`, `${d.getDate()}/${d.getMonth() + 1}`);

function clampSetting(key, value) {
  const L = LIMITS[key];
  const v = Math.round(Number(value));
  if (!Number.isFinite(v)) return DEFAULTS[key];
  return Math.min(L.max, Math.max(L.min, v));
}
// お祝いの日数：整数だけ、重複なし、小さい順、最大20個
function cleanMilestones(list) {
  const days = list
    .map((x) => Math.round(Number(x)))
    .filter((x) => Number.isFinite(x) && x >= MILESTONE_MIN && x <= MILESTONE_MAX);
  return [...new Set(days)].sort((a, b) => a - b).slice(0, MILESTONE_COUNT_MAX);
}
const ACCENTS = ['orange', 'blue', 'green', 'pink', 'purple'];
function normalizeSettings(obj) {
  const s = { ...DEFAULTS, milestones: DEFAULTS.milestones.slice() };
  if (obj && typeof obj === 'object') {
    for (const k of Object.keys(LIMITS)) if (k in obj) s[k] = clampSetting(k, obj[k]);
    for (const k of ['sound', 'vibrate', 'voice', 'lightTheme', 'bigText', 'confetti']) if (typeof obj[k] === 'boolean') s[k] = obj[k];
    if (ACCENTS.includes(obj.accent)) s.accent = obj.accent;
    if (Array.isArray(obj.milestones)) {
      const list = obj.milestones.slice();
      const rev = Number(obj.milestoneRev) || 1;
      for (let r = rev + 1; r <= MILESTONE_REV; r++) list.push(...(MILESTONE_ADDED[r] || []));
      s.milestones = cleanMilestones(list);
    }
  }
  s.milestoneRev = MILESTONE_REV;
  return s;
}
const nextMilestone = (streak) => settings.milestones.find((m) => m > streak);
// 「次のお祝い：14日連続まで あと3日」。次がなければ空
function nextGoalHTML(streak) {
  const next = nextMilestone(streak);
  if (!next) return '';
  return tr(`次のお祝い：<b>${next}日連続</b>まで あと<b>${next - streak}日</b>`,
    `Próxima medalha: <b>${daysPt(next)}</b> · ${leftPt(next - streak, `<b>${next - streak}</b>`)}`);
}
function setNextGoal(el, streak) {
  el.innerHTML = nextGoalHTML(streak);
  el.hidden = !el.innerHTML;
}
function loadSettings() {
  try {
    return normalizeSettings(JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}'));
  } catch {
    return { ...DEFAULTS };
  }
}
function saveSettings() {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  saveUi({ settingsAt: new Date().toISOString() }); // 自動保存で、新しいほうの設定を選ぶための時刻
  // 続けて押している間は待ち、落ち着いたら GitHub にも保存する
  clearTimeout(settingsSyncId);
  settingsSyncId = setTimeout(syncNow, SETTINGS_SYNC_WAIT_MS);
}
const SETTINGS_SYNC_WAIT_MS = 3000;
let settingsSyncId = null;
let settings = loadSettings();
applyTheme();

// 画面の小さな状態（記録やバックアップには入れない）
function loadUi() {
  try {
    const o = JSON.parse(localStorage.getItem(UI_KEY) || '{}');
    return o && typeof o === 'object' ? o : {};
  } catch {
    return {};
  }
}
function saveUi(patch) {
  localStorage.setItem(UI_KEY, JSON.stringify({ ...loadUi(), ...patch }));
}

const restSec = () => settings.restSec;
const restBeforePlankSec = () => settings.restBeforePlankSec;

/* =========================================================
   記録（1日1件。{ "2026-11-30": {...}, ... } の形で保存）
   ========================================================= */
function loadRecords() {
  try {
    const o = JSON.parse(localStorage.getItem(RECORDS_KEY) || '{}');
    return o && typeof o === 'object' && !Array.isArray(o) ? o : {};
  } catch {
    return {};
  }
}
function saveRecords(all) {
  localStorage.setItem(RECORDS_KEY, JSON.stringify(all));
}
// 同じ日にもう一度やったときは上書き。ただし「完了」を「途中」で上書きはしない
function saveRecord(rec) {
  const all = loadRecords();
  const old = all[rec.date];
  if (old && old.status === 'done' && rec.status !== 'done') return;
  all[rec.date] = rec;
  saveRecords(all);
}

/* =========================================================
   記録の自動保存（GitHub の非公開の保管場所）
   トレーニングが終わるたびに、端末の記録と GitHub の記録を合わせて両方に保存する。
   設定も、変えたあとに同じファイルへ保存する。
   Chrome のデータを消しても、合言葉（トークン）を入れ直せば GitHub から記録と設定が戻る。
   ========================================================= */
const SYNC_REPO = 'oi-git-br/daily-training-notes';
const SYNC_PATH = 'dev/training-records.json';
const SYNC_URL = `https://api.github.com/repos/${SYNC_REPO}/contents/${SYNC_PATH}`;
const SYNC_WHO = { name: 'oi-git-br', email: '292185877+oi-git-br@users.noreply.github.com' };

function loadSync() {
  try {
    const o = JSON.parse(localStorage.getItem(SYNC_KEY) || '{}');
    return o && typeof o === 'object' && !Array.isArray(o) ? o : {};
  } catch {
    return {};
  }
}
function saveSync(patch) {
  localStorage.setItem(SYNC_KEY, JSON.stringify({ ...loadSync(), ...patch }));
}
const syncOn = () => !PT && !!loadSync().token; // 保管場所が決まっているので、日本語版だけの機能

// 日付の順に並べた形にする（比べるときと保存するときに使う）
function sortedRecords(all) {
  const out = {};
  Object.keys(all).sort().forEach((d) => {
    if (isValidRecord(all[d])) out[d] = cleanRecord(all[d]);
  });
  return out;
}
// 2つの記録を合わせる。同じ日は「完了」を優先し、同じなら終わった時刻が新しいほう
function mergeRecords(a, b) {
  const out = { ...a };
  for (const [d, r] of Object.entries(b)) {
    if (!isValidRecord(r)) continue;
    const o = out[d];
    if (!isValidRecord(o) || (r.status !== o.status ? r.status === 'done' : String(r.finishedAt) > String(o.finishedAt))) out[d] = r;
  }
  return sortedRecords(out);
}

class SyncError extends Error {}
function syncHeaders(token) {
  return { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' };
}
function syncFail(status) {
  if (status === 401) return new SyncError('合言葉が正しくないか、期限が切れています。作り直して貼り付けてください。');
  if (status === 403 || status === 404) return new SyncError('合言葉に保管場所への読み書きが許可されていません。作り方を確かめてください。');
  return new SyncError(`GitHub から返事がありませんでした（${status}）。あとでもう一度保存します。`);
}
async function syncFetch(url, opts) {
  try {
    return await fetch(url, { cache: 'no-store', ...opts });
  } catch {
    throw new SyncError('電波がないため保存できませんでした。次に開いたときに保存します。');
  }
}
// GitHub の記録を読む（まだファイルが無ければ空）
async function ghRead(token) {
  const res = await syncFetch(`${SYNC_URL}?ref=main&t=${Date.now()}`, { headers: syncHeaders(token) });
  if (res.status === 404) {
    // ファイルが無いのか、保管場所に入れないのかを見分ける
    const repo = await syncFetch(`https://api.github.com/repos/${SYNC_REPO}`, { headers: syncHeaders(token) });
    if (!repo.ok) throw syncFail(repo.status);
    return { sha: null, records: {}, settings: null, settingsAt: '' };
  }
  if (!res.ok) throw syncFail(res.status);
  const j = await res.json();
  const bin = atob(String(j.content || '').replace(/\s/g, ''));
  const text = new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
  let list = [];
  let remoteSettings = null; // 設定も保存するようになる前のファイルには無い
  let settingsAt = '';
  try {
    const data = JSON.parse(text);
    if (data && data.settings && typeof data.settings === 'object' && !Array.isArray(data.settings)) {
      remoteSettings = normalizeSettings(data.settings);
      settingsAt = String(data.settingsAt || '');
    }
    list = Array.isArray(data) ? data : (data && data.records) || [];
  } catch {
    list = [];
  }
  const records = {};
  (Array.isArray(list) ? list : []).filter(isValidRecord).forEach((r) => { records[r.date] = cleanRecord(r); });
  return { sha: j.sha, records, settings: remoteSettings, settingsAt };
}
// GitHub の設定を使うか。この端末の設定をまだ一度も保存していない（データが消えたあとなど）か、GitHub のほうが新しいとき
function useRemoteSettings(remote) {
  const ui = loadUi();
  return !!remote.settings && (!ui.settingsSynced || remote.settingsAt > (ui.settingsAt || ''));
}
// GitHub の設定を端末に入れる。中身が変わったら true
function adoptSettings(remote) {
  const changed = JSON.stringify(remote.settings) !== JSON.stringify(settings);
  settings = remote.settings;
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  saveUi({ settingsAt: remote.settingsAt, settingsSynced: true });
  applyTheme();
  return changed;
}
// GitHub に記録と設定を書く。ほかで先に書き換えられていたら false
async function ghWrite(token, records, sha, settingsNow, settingsAt) {
  const data = { app: 'daily-training', version: 1, savedAt: localISO(new Date()), settingsAt, settings: settingsNow, records: Object.values(records) };
  const bytes = new TextEncoder().encode(JSON.stringify(data, null, 1));
  let bin = '';
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  const body = { message: `記録を保存（${ymd(new Date())}）`, content: btoa(bin), branch: 'main', committer: SYNC_WHO, author: SYNC_WHO };
  if (sha) body.sha = sha;
  const res = await syncFetch(SYNC_URL, { method: 'PUT', headers: { ...syncHeaders(token), 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (res.status === 409 || res.status === 422) return false;
  if (!res.ok) throw syncFail(res.status);
  return true;
}

let syncing = null;
// 端末と GitHub の記録を合わせて、両方を同じにする
function syncNow() {
  if (!syncOn()) return Promise.resolve(false);
  if (!syncing) syncing = doSync().finally(() => { syncing = null; });
  return syncing;
}
async function doSync() {
  const token = loadSync().token;
  saveSync({ pending: true });
  let settingsBack = false;
  try {
    for (let i = 0; i < 3; i++) {
      const remote = await ghRead(token);
      const replace = !!loadSync().replace; // 「記録をすべて消す」のあとは GitHub 側も端末に合わせる
      const local = sortedRecords(loadRecords());
      const merged = replace ? local : mergeRecords(local, remote.records);
      const restored = Object.keys(merged).length - Object.keys(local).length;
      if (JSON.stringify(merged) !== JSON.stringify(local)) {
        saveRecords(merged);
        refreshAfterSync();
      }
      if (useRemoteSettings(remote) && adoptSettings(remote)) {
        settingsBack = true;
        refreshAfterSync();
      }
      const settingsText = JSON.stringify(settings);
      if (remote.sha && JSON.stringify(remote.settings) === settingsText && JSON.stringify(merged) === JSON.stringify(sortedRecords(remote.records))) {
        saveSync({ pending: false, replace: false, lastAt: localISO(new Date()), error: '' });
        renderSync(restored, settingsBack);
        return true;
      }
      const settingsAt = loadUi().settingsAt || new Date().toISOString();
      if (!(await ghWrite(token, merged, remote.sha, JSON.parse(settingsText), settingsAt))) continue; // 書いている間にほかで変わった：読み直す
      saveUi({ settingsAt: loadUi().settingsAt || settingsAt, settingsSynced: true });
      if (JSON.stringify(settings) !== settingsText) continue; // 書いている間に設定が変わった
      if (JSON.stringify(sortedRecords(loadRecords())) !== JSON.stringify(merged)) continue; // 書いている間に端末の記録が増えた
      saveSync({ pending: false, replace: false, lastAt: localISO(new Date()), error: '' });
      renderSync(restored, settingsBack);
      return true;
    }
    throw new SyncError('うまく保存できませんでした。あとでもう一度保存します。');
  } catch (e) {
    saveSync({ error: e instanceof SyncError ? e.message : '保存できませんでした。あとでもう一度保存します。' });
    renderSync();
    return false;
  }
}
// GitHub から記録が戻ったら、表示を作り直す（トレーニング中は触らない）
function refreshAfterSync() {
  if (run) return;
  if (!$('screen-done').classList.contains('active')) setThemeColor(homeColor());
  if ($('screen-home').classList.contains('active')) renderHome();
  if ($('screen-records').classList.contains('active')) renderRecords();
  if ($('screen-settings').classList.contains('active')) renderSettings();
}
function isValidRecord(r) {
  return !!r && typeof r === 'object' &&
    /^\d{4}-\d{2}-\d{2}$/.test(r.date) &&
    (r.status === 'done' || r.status === 'partial') &&
    Array.isArray(r.squat);
}
function cleanRecord(r) {
  return {
    date: r.date,
    status: r.status,
    startedAt: String(r.startedAt || ''),
    finishedAt: String(r.finishedAt || ''),
    squat: r.squat
      .filter((x) => x && typeof x === 'object')
      .map((x) => ({ reps: Math.max(0, Number(x.reps) || 0), sec: Math.max(0, Number(x.sec) || 0) })),
    push: (Array.isArray(r.push) ? r.push : []) // 腕立て伏せ（追加する前の記録には無い）
      .filter((x) => x && typeof x === 'object')
      .map((x) => ({ reps: Math.max(0, Number(x.reps) || 0), sec: Math.max(0, Number(x.sec) || 0) })),
    crunch: (Array.isArray(r.crunch) ? r.crunch : []) // クランチ（追加する前の記録には無い）
      .filter((x) => x && typeof x === 'object')
      .map((x) => ({ reps: Math.max(0, Number(x.reps) || 0), sec: Math.max(0, Number(x.sec) || 0) })),
    plank: { sec: Math.max(0, Number(r.plank && r.plank.sec) || 0) },
    extra: !!r.extra,
  };
}

/* =========================================================
   小さな道具
   ========================================================= */
const $ = (id) => document.getElementById(id);
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const localISO = (d) => `${ymd(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
function addDays(d, n) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}
const mondayOf = (d) => addDays(startOfDay(d), -((d.getDay() + 6) % 7)); // 週は月曜はじまり
function parseYmd(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}
const dayLabel = (d) => tr(`${d.getMonth() + 1}月${d.getDate()}日（${WEEK[d.getDay()]}）`,
  `${WEEK[d.getDay()]}, ${d.getDate()} de ${MONTHS_PT[d.getMonth()].slice(0, 3)}`);

function fmtDuration(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (PT) return h > 0 ? `${h}h ${m}min` : m > 0 ? `${m}min ${pad(s)}s` : `${s}s`;
  if (h > 0) return `${h}時間${m}分`;
  return m > 0 ? `${m}分${pad(s)}秒` : `${s}秒`;
}
function recordDurationSec(r) {
  const sec = Math.round((new Date(r.finishedAt) - new Date(r.startedAt)) / 1000);
  return Number.isFinite(sec) && sec >= 0 ? sec : null;
}
// 履歴に出す終わった時刻（24時間形式）。日付をまたいだら「翌」を付ける。分からないときは空
function finishedTimeLabel(r) {
  const m = /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):([0-5]\d)/.exec(r.finishedAt);
  if (!m) return '';
  // 2026-12-05〜08 は消えた記録をあとから入れ直したもので、7:00〜7:06 は仮の時刻なので出さない
  if (r.date <= '2026-12-08' && r.startedAt === `${r.date}T07:00:00` && r.finishedAt === `${r.date}T07:06:30`) return '';
  const next = m[1] > r.date;
  return tr(`${next ? '翌' : ''}${m[2]}:${m[3]}`, `${m[2]}:${m[3]}${next ? ' (+1 dia)' : ''}`);
}
function setThemeColor(color) {
  document.querySelector('meta[name="theme-color"]').setAttribute('content', color);
}
const homeColor = () => (settings.lightTheme ? LIGHT_HOME_COLOR : PHASE_COLORS.home);
// 明るい色／黒の切り替え（トレーニング中と完了画面の色はそのまま）
function applyTheme() {
  const root = document.documentElement;
  if (settings.lightTheme) root.dataset.theme = 'light';
  else delete root.dataset.theme;
  if (settings.accent !== 'orange') root.dataset.accent = settings.accent;
  else delete root.dataset.accent;
  if (settings.bigText) root.dataset.text = 'big';
  else delete root.dataset.text;
}

/* =========================================================
   進捗の計算
   ========================================================= */
// 連続日数：「完了」の日を今日からさかのぼって数える。
// 日曜は休養日なので途切れ扱いにしない（やった日曜は1日に数える）。今日がまだなら昨日から数える
function calcStreak(records, today = new Date()) {
  let d = startOfDay(today);
  let count = 0;
  for (let i = 0; i < 3660; i++) {
    const r = records[ymd(d)];
    if (r && r.status === 'done') count++;
    else if (d.getDay() !== 0 && i > 0) break;
    d = addDays(d, -1);
  }
  return count;
}

// これまでの連続の記録を古い日から数え直す（calcStreak と同じ数え方）。
//   best     … いちばん長かった連続日数（今続いている分も含む）
//   pastBest … 今続いている分を除いた、これまでの最高（自己ベスト更新の判定に使う）
//   current  … 今の連続日数
//   reached  … n日連続に初めて届いた日（メダルを取った日）
//   lastRun  … いちばん最近に途切れた連続の日数（「おかえり」の一言に使う）
function streakHistory(records, today = new Date()) {
  const h = { best: 0, pastBest: 0, current: 0, reached: {}, lastRun: 0 };
  const dates = Object.keys(records).sort();
  if (dates.length === 0) return h;
  const end = startOfDay(today);
  const todayKey = ymd(end);
  let count = 0;
  for (let d = parseYmd(dates[0]); d <= end; d = addDays(d, 1)) {
    const key = ymd(d);
    const r = records[key];
    if (r && r.status === 'done') {
      count++;
      if (!h.reached[count]) h.reached[count] = key;
    } else if (d.getDay() !== 0 && key !== todayKey) {
      h.pastBest = Math.max(h.pastBest, count);
      if (count > 0) h.lastRun = count;
      count = 0;
    }
  }
  h.current = count;
  h.best = Math.max(h.pastBest, count);
  return h;
}

// スクワット・腕立て伏せ・クランチの総回数・プランクの合計秒数・実施日数
const crunchOf = (r) => (Array.isArray(r.crunch) ? r.crunch : []); // 追加する前の記録には無い
const pushOf = (r) => (Array.isArray(r.push) ? r.push : []);       // 同じく
function calcTotals(records) {
  const t = { reps: 0, push: 0, crunch: 0, plankSec: 0, days: 0 };
  for (const r of Object.values(records)) {
    t.days++;
    r.squat.forEach((s) => { t.reps += s.reps || 0; });
    pushOf(r).forEach((s) => { t.push += s.reps || 0; });
    crunchOf(r).forEach((s) => { t.crunch += s.reps || 0; });
    t.plankSec += (r.plank && r.plank.sec) || 0;
  }
  return t;
}
function fmtPlankTotal(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (PT) return h > 0 ? `${h}h ${m}min` : m > 0 ? `${m}min` : `${sec}s`;
  return h > 0 ? `${h}時間${m}分` : m > 0 ? `${m}分` : `${sec}秒`;
}
const fmtReps = (n) => tr(`${n.toLocaleString('ja-JP')}回`, nPt(n, 'rep', 'reps'));

// 累計のお祝いの節目（連続が途切れても減らない記録）
const TOTAL_GOALS = [
  { key: 'reps', name: tr('スクワット累計', 'Total de agachamentos'), noun: 'agachamentos', steps: [1000, 3000, 5000, 10000, 20000, 30000, 50000, 100000],
    msg: tr('コツコツ積み重ねて、ここまで来ました！', 'De pouquinho em pouquinho, olha onde você chegou!') },
  { key: 'push', name: '腕立て伏せ累計', steps: [500, 1000, 3000, 5000, 10000, 20000, 30000, 50000],
    msg: '腕と胸がしっかり鍛えられています！' },
  { key: 'crunch', name: 'クランチ累計', steps: [1000, 3000, 5000, 10000, 20000, 30000, 50000, 100000],
    msg: 'お腹まわりがしっかり鍛えられています！' },
  { key: 'plankSec', name: tr('プランク累計', 'Total de prancha'), noun: 'prancha', steps: [3600, 3 * 3600, 5 * 3600, 10 * 3600, 20 * 3600, 50 * 3600],
    msg: tr('体幹がしっかり鍛えられています！', 'Seu abdômen e suas costas estão cada vez mais fortes!') },
  { key: 'days', name: tr('実施日数', 'Dias de treino'), noun: 'dias de treino', steps: [50, 100, 200, 365, 500, 1000],
    msg: tr('たくさんの日を積み上げてきました！', 'Quantos dias de treino acumulados!') },
].filter((g) => !PT || g.noun); // ポルトガル語版は2種目と日数だけ
// 節目の書き方：メダルの中の数字と単位、文章での書き方
function goalLabel(key, n) {
  if (PT) {
    if (key === 'reps') return { num: n >= 10000 ? `${n / 1000} mil` : String(n), unit: 'reps', big: n.toLocaleString('pt-BR'), text: fmtReps(n), say: `${n} agachamentos` };
    if (key === 'plankSec') {
      const unit = n === 3600 ? 'hora' : 'horas';
      return { num: String(n / 3600), unit, big: String(n / 3600), text: `${n / 3600} ${unit}`, say: `${n / 3600} ${unit} de prancha` };
    }
    return { num: String(n), unit: 'dias', big: n.toLocaleString('pt-BR'), text: daysPt(n), say: `${n} dias de treino` };
  }
  if (key === 'reps' || key === 'push' || key === 'crunch') return { num: n >= 10000 ? `${n / 10000}万` : String(n), unit: '回', big: n.toLocaleString('ja-JP'), text: fmtReps(n) };
  if (key === 'plankSec') return { num: String(n / 3600), unit: '時間', big: String(n / 3600), text: `${n / 3600}時間` };
  return { num: String(n), unit: '日', big: String(n), text: `${n}日` };
}
function fmtGoalLeft(key, left) {
  if (key === 'reps' || key === 'push' || key === 'crunch') return fmtReps(left);
  if (key === 'plankSec') return fmtPlankTotal(left);
  return tr(`${left}日`, daysPt(left));
}
// 「次の節目：スクワット累計 1,000回」
const totalGoalText = (g) => tr(`次の節目：${g.name} ${goalLabel(g.key, g.n).text}`,
  `Próxima meta${g.key === 'days' ? '' : ` (${g.noun})`}: ${goalLabel(g.key, g.n).text}${g.key === 'days' ? ' de treino' : ''}`);
// before → after で新しく越えた節目
function crossedTotals(before, after) {
  const hits = [];
  for (const g of TOTAL_GOALS) {
    for (const n of g.steps) if (before[g.key] < n && after[g.key] >= n) hits.push({ ...g, n });
  }
  return hits;
}
// それぞれの次の節目と、あといくつか
function nextTotalGoals(t) {
  return TOTAL_GOALS.map((g) => {
    const n = g.steps.find((x) => x > t[g.key]);
    return n ? { ...g, n, left: n - t[g.key] } : null;
  }).filter(Boolean);
}

// パーフェクトウィーク（月〜土の6日すべて完了した週）の回数
function countPerfectWeeks(records, until = new Date()) {
  const dates = Object.keys(records).sort();
  if (dates.length === 0) return 0;
  let n = 0;
  for (let m = mondayOf(parseYmd(dates[0])); m <= until; m = addDays(m, 7)) {
    if (weekStats(records, m).done === 6) n++;
  }
  return n;
}
// 今週の一言：達成済み、または月曜から1日も落としていなければ「あと◯日」
function weekNoteHTML(records, today = new Date()) {
  const mon = mondayOf(today);
  const st = weekStats(records, mon);
  if (st.done === 6) return tr('<b>パーフェクトウィーク達成！</b> 6日すべて完了', '<b>Semana perfeita!</b> Os 6 dias completos');
  if (today.getDay() === 0) return '';
  const idx = (today.getDay() + 6) % 7; // 月=0
  for (let i = 0; i < idx; i++) {
    const r = records[ymd(addDays(mon, i))];
    if (!r || r.status !== 'done') return '';
  }
  return tr(`パーフェクトウィークまで あと<b>${6 - st.done}日</b>`, `Para a semana perfeita: mais <b>${daysPt(6 - st.done)}</b>`);
}

// ある月の集計（m は 0〜11）
function monthStats(records, y, m) {
  const s = { done: 0, partial: 0, reps: 0, push: 0, crunch: 0, plankSec: 0, perfect: 0 };
  for (const r of Object.values(records)) {
    const d = parseYmd(r.date);
    if (d.getFullYear() !== y || d.getMonth() !== m) continue;
    if (r.status === 'done') s.done++;
    else s.partial++;
    r.squat.forEach((x) => { s.reps += x.reps || 0; });
    pushOf(r).forEach((x) => { s.push += x.reps || 0; });
    crunchOf(r).forEach((x) => { s.crunch += x.reps || 0; });
    s.plankSec += (r.plank && r.plank.sec) || 0;
  }
  // 土曜がその月にある週をその月のパーフェクトウィークとして数える
  for (let sat = new Date(y, m, 1); sat.getMonth() === m; sat = addDays(sat, 1)) {
    if (sat.getDay() === 6 && weekStats(records, addDays(sat, -5)).done === 6) s.perfect++;
  }
  return s;
}

// メダルの色：日数が大きいほど豪華に
const MEDALS = [
  { min: 1000, cls: 'platinum', name: tr('レジェンド', 'Lenda'), msg: tr('1000日続けた、伝説の記録です！', '1000 dias seguidos: um recorde lendário!') },
  { min: 100, cls: 'platinum', name: tr('プラチナ', 'Platina'), msg: tr('ここまで続く人はなかなかいません！', 'Pouca gente chega tão longe!') },
  { min: 30,  cls: 'gold',     name: tr('ゴールド', 'Ouro'), msg: tr('すっかり習慣になりました。すごい！', 'Já virou hábito. Incrível!') },
  { min: 7,   cls: 'silver',   name: tr('シルバー', 'Prata'), msg: tr('習慣になってきました！この調子！', 'Está virando hábito! Continue assim!') },
  { min: 0,   cls: 'bronze',   name: tr('ブロンズ', 'Bronze'), msg: tr('いいスタートです。この調子で！', 'Ótimo começo. Continue assim!') },
];
const medalOf = (days) => MEDALS.find((m) => days >= m.min);
const medalNamePt = (m) => `Medalha ${m.min >= 1000 ? '' : 'de '}${m.name}`;

// 自己ベストの一言（ホーム・完了画面）。前の連続が短いうちは出さない
function bestLineHTML(hist) {
  if (hist.pastBest < 3) return '';
  if (hist.current > hist.pastBest) {
    return tr(`<b>自己ベスト更新中！</b>（これまでの最高 ${hist.pastBest}日）`, `<b>Novo recorde!</b> (antes: ${daysPt(hist.pastBest)})`);
  }
  return tr(`自己ベスト <b>${hist.pastBest}日</b>・あと<b>${hist.pastBest - hist.current + 1}日</b>で更新`,
    `Seu recorde: <b>${daysPt(hist.pastBest)}</b> · ${leftPt(hist.pastBest - hist.current + 1, `<b>${hist.pastBest - hist.current + 1}</b>`)} para bater`);
}
// 「◯日連続」。ポルトガル語は1日のときだけ語尾が変わる
function setStreak(el, n) {
  el.textContent = n;
  if (PT) el.nextSibling.textContent = n === 1 ? ' dia seguido' : ' dias seguidos';
}
function setBestLine(el, hist) {
  el.innerHTML = bestLineHTML(hist);
  el.hidden = !el.innerHTML;
}

// 今週の月〜土の丸（完了＝塗りつぶし、途中＝うすく、未実施＝空、今日＝太い枠）
function weekDotsHTML(records, today = new Date()) {
  const mon = mondayOf(today);
  const todayKey = ymd(today);
  let html = '';
  for (let i = 0; i < 6; i++) {
    const d = addDays(mon, i);
    const key = ymd(d);
    const r = records[key];
    const isToday = key === todayKey;
    const state = r ? (r.status === 'done' ? tr('完了', 'completo') : tr('途中', 'parcial')) : tr('未実施', 'não feito');
    html +=
      `<div class="dot-wrap${isToday ? ' today' : ''}" aria-label="${WEEK[d.getDay()]}${tr('曜日', '')} ${state}">` +
      `<span class="dot${r ? ` ${r.status}` : ''}${isToday ? ' today' : ''}"></span>` +
      `<span>${WEEK[d.getDay()]}</span></div>`;
  }
  return html;
}

/* =========================================================
   画面の切り替え
   ========================================================= */
function show(screenId) {
  document.querySelectorAll('.screen').forEach((el) => el.classList.toggle('active', el.id === screenId));
  const inSession = screenId === 'screen-training' || screenId === 'screen-done';
  $('tabbar').hidden = inSession;
  document.querySelectorAll('#tabbar button').forEach((b) => b.classList.toggle('active', b.dataset.tab === screenId));
  if (!inSession) setThemeColor(homeColor());
  window.scrollTo(0, 0);
  if (screenId === 'screen-home') renderHome();
  if (screenId === 'screen-records') {
    historyAll = false;
    renderRecords();
  }
  if (screenId === 'screen-settings') renderSettings();
}

/* ----- 今日（ホーム） ----- */
function renderHome() {
  const now = new Date();
  const isSunday = now.getDay() === 0;
  const records = loadRecords();
  const todayRec = records[ymd(now)];

  $('home-date').innerHTML = tr(`<small>${now.getFullYear()}年</small>${dayLabel(now)}`,
    `${WEEK[now.getDay()]}, ${now.getDate()} de ${MONTHS_PT[now.getMonth()]} <small>${now.getFullYear()}</small>`);
  $('home-done-badge').hidden = !(todayRec && todayRec.status === 'done');
  $('rest-day').hidden = !isSunday;
  const streak = calcStreak(records, now);
  setStreak($('home-streak'), streak);
  $('home-week').innerHTML = weekDotsHTML(records, now);
  setNextGoal($('home-next'), streak);
  const hist = streakHistory(records, now);
  setBestLine($('home-best'), hist);
  setHTML($('home-week-note'), weekNoteHTML(records, now));
  setHTML($('welcome'), welcomeHTML(records, now, streak, hist));
  renderMonthSummary(records, now);

  const s = settings;
  const items = [
    tr(`<i>スクワット</i></span><b>${s.reps}回 × ${s.sets}セット</b>`, `<i>Agachamento</i></span><b>${s.sets} × ${fmtReps(s.reps)}</b>`),
  ];
  if (!PT) items.push(`<i>腕立て伏せ</i></span><b>${s.pushReps}回 × ${s.pushSets}セット</b>`,
    `<i>クランチ</i></span><b>${s.crunchReps}回 × ${s.crunchSets}セット</b>`);
  items.push(tr(`<i>プランク</i></span><b>${s.plankSec}秒</b>`, `<i>Prancha</i></span><b>${s.plankSec} s</b>`));
  $('menu-list').innerHTML = items.map((x, i) => `<li><span><em>${CIRCLED[i]}</em>${x}</li>`).join('');

  $('btn-start').textContent = isSunday ? tr('開始（追加分）', 'Treino extra') : tr('開始', 'Começar');
}

function setHTML(el, html) {
  el.innerHTML = html;
  el.hidden = !html;
}

// 連続が途切れたあとの「おかえり」。積み上げた分は消えないことを伝える
function welcomeHTML(records, now, streak, hist) {
  const todayRec = records[ymd(now)];
  if (streak > 0 || (todayRec && todayRec.status === 'done') || !hist.lastRun) return '';
  const t = calcTotals(records);
  if (PT) {
    return '<p class="wb-title">Que bom ter você de volta!</p>' +
      `<p>Da última vez foram <b>${streakPt(hist.lastRun)}</b>. Hoje recomeça do dia 1!</p>` +
      `<p class="wb-sub">Até agora: <b>${daysPt(t.days)}</b> de treino e <b>${nPt(t.reps, 'agachamento', 'agachamentos')}</b>. O que você já fez não se perde.</p>`;
  }
  return '<p class="wb-title">おかえりなさい</p>' +
    `<p>前回は <b>${hist.lastRun}日</b> 続きました。ここからまた1日目！</p>` +
    `<p class="wb-sub">これまで合計 <b>${t.days}日</b>・スクワット <b>${fmtReps(t.reps)}</b>。積み上げた分は消えません。</p>`;
}

// 月が変わって最初に開いたとき、先月のまとめを出す（閉じるまで出る）
function renderMonthSummary(records, now) {
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const key = `${prev.getFullYear()}-${pad(prev.getMonth() + 1)}`;
  const s = monthStats(records, prev.getFullYear(), prev.getMonth());
  const box = $('month-sum');
  if (loadUi().summarySeen === key || s.done + s.partial === 0) {
    box.hidden = true;
    return;
  }
  const pp = new Date(now.getFullYear(), now.getMonth() - 2, 1);
  const ps = monthStats(records, pp.getFullYear(), pp.getMonth());
  let compare = '';
  if (ps.done + ps.partial > 0) {
    const diff = s.done - ps.done;
    if (PT) {
      const pm = MONTHS_PT[pp.getMonth()];
      compare = diff > 0 ? `<b>${daysPt(diff)}</b> a mais do que em ${pm}!`
        : diff === 0 ? `Mesmo ritmo de ${pm}`
        : `${daysPt(-diff)} a menos do que em ${pm}. Este mês dá para recuperar!`;
    } else compare = diff > 0 ? `${pp.getMonth() + 1}月より <b>${diff}日</b> 多く完了しました！`
      : diff === 0 ? `${pp.getMonth() + 1}月と同じペースです`
      : `${pp.getMonth() + 1}月より ${-diff}日少なめ。今月また取り返しましょう`;
  }
  let workdays = 0;
  for (let d = new Date(prev); d.getMonth() === prev.getMonth(); d = addDays(d, 1)) if (d.getDay() !== 0) workdays++;
  const rate = s.done / workdays;
  const word = rate >= 0.9 ? tr('ほぼ毎日！見事な1か月でした。', 'Quase todos os dias! Um mês excelente.')
    : rate >= 0.6 ? tr('しっかり続きました。この調子で！', 'Você manteve o ritmo. Continue assim!')
    : tr('今月も少しずつ積み上げていきましょう。', 'Neste mês, vamos somando aos poucos.');
  box.innerHTML =
    `<p class="sum-title">${tr(`${prev.getMonth() + 1}月のまとめ`, `Resumo de ${MONTHS_PT[prev.getMonth()]}`)}</p>` +
    '<div class="totals four">' +
    `<div><p class="t-val">${tr(`${s.done}日`, daysPt(s.done))}</p><p class="t-cap">${tr('完了', 'Completos')}</p></div>` +
    `<div><p class="t-val">${fmtReps(s.reps)}</p><p class="t-cap">${tr('スクワット', 'Agachamento')}</p></div>` +
    (PT ? '' :
      `<div><p class="t-val">${fmtReps(s.push)}</p><p class="t-cap">腕立て伏せ</p></div>` +
      `<div><p class="t-val">${fmtReps(s.crunch)}</p><p class="t-cap">クランチ</p></div>`) +
    `<div><p class="t-val">${fmtPlankTotal(s.plankSec)}</p><p class="t-cap">${tr('プランク', 'Prancha')}</p></div>` +
    '</div>' +
    (s.perfect ? `<p class="sum-line">${tr('パーフェクトウィーク', 'Semanas perfeitas:')} <b>${s.perfect}${tr('回', '')}</b></p>` : '') +
    (compare ? `<p class="sum-line">${compare}</p>` : '') +
    `<p class="sum-line">${word}</p>` +
    `<button class="sum-close" data-key="${key}">${tr('閉じる', 'Fechar')}</button>`;
  box.hidden = false;
}

/* ----- 記録 ----- */
let calMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
let selectedWeek = null; // 棒グラフでタップした週（月曜の日付）

function renderRecords() {
  const records = loadRecords();
  renderCalendar(records);
  renderWeekBars(records);
  renderTotals(records);
  renderMedalShelf(records);
  renderHistory(records);
}

function renderCalendar(records) {
  const y = calMonth.getFullYear();
  const m = calMonth.getMonth();
  $('cal-title').textContent = tr(`${y}年${m + 1}月`, `${MONTHS_PT[m]} de ${y}`);
  const today = startOfDay(new Date());
  const todayKey = ymd(today);
  const days = new Date(y, m + 1, 0).getDate();
  const lead = (calMonth.getDay() + 6) % 7;

  let html = [1, 2, 3, 4, 5, 6, 0].map((i) => WEEK[i]).map((w) => `<div class="cal-w">${w}</div>`).join('');
  for (let i = 0; i < lead; i++) html += '<div></div>';
  for (let d = 1; d <= days; d++) {
    const date = new Date(y, m, d);
    const key = ymd(date);
    const r = records[key];
    const cls = ['cal-d'];
    if (date.getDay() === 0) cls.push('sun');
    if (r) cls.push(r.status);
    if (key === todayKey) cls.push('today');
    if (date > today) cls.push('future');
    html += `<div class="${cls.join(' ')}">${d}</div>`;
  }
  const ms = monthStats(records, y, m);
  if (PT) {
    $('cal-sum').innerHTML = ms.done + ms.partial
      ? `Neste mês: <b>${nPt(ms.done, 'dia completo', 'dias completos')}</b> · agachamento <b>${fmtReps(ms.reps)}</b> · prancha <b>${fmtPlankTotal(ms.plankSec)}</b>` +
        (ms.perfect ? ` · semanas perfeitas <b>${ms.perfect}</b>` : '')
      : 'Ainda não há treinos neste mês';
  } else $('cal-sum').innerHTML = ms.done + ms.partial
    ? `この月：完了 <b>${ms.done}日</b>・スクワット <b>${fmtReps(ms.reps)}</b>・腕立て伏せ <b>${fmtReps(ms.push)}</b>・クランチ <b>${fmtReps(ms.crunch)}</b>・プランク <b>${fmtPlankTotal(ms.plankSec)}</b>` +
      (ms.perfect ? `・パーフェクトウィーク <b>${ms.perfect}回</b>` : '')
    : 'この月の記録はまだありません';
  $('cal-grid').innerHTML = html;
}

function weekStats(records, monday) {
  let done = 0;
  let partial = 0;
  for (let i = 0; i < 6; i++) {
    const r = records[ymd(addDays(monday, i))];
    if (r && r.status === 'done') done++;
    else if (r) partial++;
  }
  return { done, partial, pct: Math.round((done / 6) * 100) };
}

function renderWeekBars(records) {
  const thisMonday = mondayOf(new Date());
  if (!selectedWeek) selectedWeek = ymd(thisMonday);
  let html = '';
  for (let w = 7; w >= 0; w--) {
    const mon = addDays(thisMonday, -7 * w);
    const key = ymd(mon);
    const { pct } = weekStats(records, mon);
    const cls = ['bar-col'];
    if (w === 0) cls.push('current');
    if (key === selectedWeek) cls.push('selected');
    html +=
      `<button class="${cls.join(' ')}" data-week="${key}" aria-label="${tr(`${mon.getMonth() + 1}月${mon.getDate()}日の週`, `Semana de ${mdLabel(mon)}`)} ${pct}%">` +
      `<span class="bar-val">${w === 0 || key === selectedWeek ? `${pct}%` : ''}</span>` +
      `<span class="bar-track"><span class="bar" style="height:${pct}%"></span></span>` +
      `<span class="bar-label">${mdLabel(mon)}</span></button>`;
  }
  $('week-bars').innerHTML = html;

  const mon = parseYmd(selectedWeek);
  const st = weekStats(records, mon);
  const sat = addDays(mon, 5);
  $('bar-detail').textContent = PT
    ? `${mdLabel(mon)} a ${mdLabel(sat)}: ${st.done} de 6 dias completos (${st.pct}%)${st.partial ? ` · ${st.partial} parcial` : ''}`
    : `${mon.getMonth() + 1}/${mon.getDate()}〜${sat.getMonth() + 1}/${sat.getDate()}：6日中${st.done}日完了（${st.pct}%）` +
    (st.partial ? `・途中${st.partial}日` : '');
}

function renderTotals(records) {
  const t = calcTotals(records);
  $('total-reps').textContent = fmtReps(t.reps);
  $('total-push').textContent = fmtReps(t.push);
  $('total-crunch').textContent = fmtReps(t.crunch);
  $('total-plank').textContent = fmtPlankTotal(t.plankSec);
  $('total-days').textContent = tr(`${t.days}日`, daysPt(t.days));
  const pw = countPerfectWeeks(records);
  $('total-next').innerHTML =
    `<li><span>${tr('パーフェクトウィーク', 'Semanas perfeitas')}</span><b>${pw}${tr('回', '')}</b></li>` +
    nextTotalGoals(t).map((g) =>
      `<li><span>${totalGoalText(g)}</span><b>${tr(`あと${fmtGoalLeft(g.key, g.left)}`, leftPt(g.left, fmtGoalLeft(g.key, g.left)))}</b></li>`).join('');
}

// メダルの棚：設定したお祝いの日数ごとに、取ったメダルと取った日。まだのものは「あと◯日」
// kind はメダルの中に小さく出す種類の名前（ブロンズ・シルバーなど）
function badgeHTML(num, unit, cls, kind) {
  const wide = num.length >= 4 ? ' wide' : '';
  return `<span class="medal ${cls}${wide}"><span class="ribbon"></span>` +
    `<span class="disc"><b>${num}</b><small>${unit}</small><i class="kind">${kind}</i></span></span>`;
}
function medalHTML(days, extraCls = '') {
  const isBest = extraCls.split(' ').includes('best');
  return badgeHTML(String(days), tr('日', 'dias'), `${medalOf(days).cls} ${extraCls}`.trim(), isBest ? tr('自己ベスト', 'Recorde') : medalOf(days).name);
}
function renderMedalShelf(records) {
  const hist = streakHistory(records);
  $('best-note').innerHTML = hist.best > 0 ? tr(`自己ベスト <b>${hist.best}日</b>連続`, `Recorde: <b>${streakPt(hist.best)}</b>`) : '';
  if (settings.milestones.length === 0) {
    $('medals').innerHTML = `<p class="empty">${tr('設定で「連続日数のお祝い」の日数を入れると、ここにメダルが並びます', 'Escolha os dias em Ajustes › Medalhas por dias seguidos, e as medalhas aparecem aqui')}</p>`;
    return;
  }
  $('medals').innerHTML = settings.milestones.map((n) => {
    const on = hist.reached[n];
    const sub = on
      ? mdLabel(parseYmd(on))
      : tr(`あと${n - hist.current}日`, leftPt(n - hist.current));
    return `<div class="medal-item${on ? '' : ' locked'}" aria-label="${tr(`${n}日連続のメダル ${on ? '獲得' : '未獲得'}`, `Medalha de ${streakPt(n)}: ${on ? 'conquistada' : 'ainda não'}`)}">` +
      `${medalHTML(n, 'sm')}<span class="m-sub">${sub}</span></div>`;
  }).join('');
}

// 履歴は最初は新しい順に30日分だけ出し、「もっと見る」で全部出す。記録タブを開き直すと30日分に戻る
const HISTORY_FIRST = 30;
let historyAll = false;

function renderHistory(records) {
  const list = Object.values(records).sort((a, b) => (a.date < b.date ? 1 : -1));
  $('history-more').hidden = historyAll || list.length <= HISTORY_FIRST;
  if (list.length === 0) {
    $('history').innerHTML = '<li class="empty">' + tr('まだ記録がありません', 'Ainda não há treinos') + '</li>';
    return;
  }
  $('history').innerHTML = (historyAll ? list : list.slice(0, HISTORY_FIRST)).map((r) => {
    const dur = recordDurationSec(r);
    const time = finishedTimeLabel(r);
    return (
      `<li><span class="h-left"><span>${dayLabel(parseYmd(r.date))}</span>${time ? `<span class="h-time">${time}</span>` : ''}${r.extra ? `<span class="tag">${tr('追加分', 'extra')}</span>` : ''}</span>` +
      `<span class="h-right"><span>${dur === null ? '—' : fmtDuration(dur)}</span>` +
      `<span class="status ${r.status}">${r.status === 'done' ? tr('完了', 'Completo') : tr('途中', 'Parcial')}</span></span></li>`
    );
  }).join('');
}

/* ----- 設定 ----- */
function renderSettings() {
  document.querySelectorAll('.stepper').forEach((el) => {
    const key = el.dataset.key;
    const L = LIMITS[key];
    el.querySelector('.step-val').textContent = tr(`${settings[key]}${L.unit}`, key === 'reps' ? fmtReps(settings[key]) : key === 'sets' ? nPt(settings[key], 'série', 'séries') : `${settings[key]} s`);
    el.querySelector('[data-dir="-1"]').disabled = settings[key] <= L.min;
    el.querySelector('[data-dir="1"]').disabled = settings[key] >= L.max;
  });
  $('set-sound').checked = settings.sound;
  $('set-vibrate').checked = settings.vibrate;
  $('set-voice').checked = settings.voice;
  $('set-voice').closest('.row').hidden = !hasVoice();
  $('set-light').checked = settings.lightTheme;
  $('set-confetti').checked = settings.confetti;
  document.querySelectorAll('#set-accent [data-accent]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.accent === settings.accent)));
  document.querySelectorAll('#set-textsize [data-size]').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.size === 'big') === settings.bigText)));
  renderMilestones();
  renderSync();
}

// ポルトガル語版は2種目だけ。使わない設定と累計（腕立て伏せ・クランチ・自動保存）は出さない
function hideUnusedForPt() {
  for (const id of ['push-block', 'crunch-block', 'sync-row']) $(id).hidden = true;
  for (const id of ['total-push', 'total-crunch']) $(id).parentElement.hidden = true;
}

function renderMilestones() {
  const list = settings.milestones;
  $('ms-list').innerHTML = list.length
    ? list.map((d) => `<button class="ms-chip" data-day="${d}" aria-label="${tr(`${d}日を消す`, `Remover ${daysPt(d)}`)}">${tr(`${d}日`, daysPt(d))}<span aria-hidden="true">×</span></button>`).join('')
    : `<p class="ms-empty">${tr('お祝いする日数がありません', 'Nenhum dia escolhido')}</p>`;
}

function addMilestone() {
  const input = $('ms-input');
  const v = Math.round(Number(input.value));
  let msg = '';
  if (!input.value.trim() || !Number.isFinite(v) || v < MILESTONE_MIN || v > MILESTONE_MAX) {
    msg = tr(`${MILESTONE_MIN}〜${MILESTONE_MAX}の数を入れてください`, `Digite um número de ${MILESTONE_MIN} a ${MILESTONE_MAX}`);
  } else if (settings.milestones.includes(v)) {
    msg = tr(`${v}日はもう入っています`, `${daysPt(v)} já está na lista`);
  } else if (settings.milestones.length >= MILESTONE_COUNT_MAX) {
    msg = tr(`${MILESTONE_COUNT_MAX}個までです。先にどれかを消してください`, `O máximo é ${MILESTONE_COUNT_MAX}. Remova algum primeiro`);
  } else {
    settings.milestones = cleanMilestones([...settings.milestones, v]);
    saveSettings();
    renderMilestones();
    input.value = '';
  }
  $('ms-msg').textContent = msg;
}

// 設定の「記録の自動保存」の表示。restored … GitHub から戻った日数、settingsBack … 設定も戻ったか
function renderSync(restored = 0, settingsBack = false) {
  const s = loadSync();
  $('sync-off').hidden = !!s.token;
  $('sync-on').hidden = !s.token;
  if (!s.token) return;
  let text = '保存先：GitHub（非公開）';
  if (s.lastAt) {
    const d = new Date(s.lastAt);
    text += `\n最後に保存：${d.getMonth() + 1}月${d.getDate()}日 ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  } else {
    text += '\nまだ保存していません';
  }
  $('sync-status').textContent = text;
  $('sync-msg').textContent = s.error || '';
  const back = [restored > 0 ? `${restored}日分の記録` : '', settingsBack ? '設定' : ''].filter(Boolean).join('と');
  if (back) $('sync-info').textContent = `GitHub から ${back}を戻しました。`;
}

async function startSync() {
  const token = $('sync-token').value.trim();
  if (!token) {
    $('sync-msg').textContent = '合言葉を貼り付けてください';
    return;
  }
  $('sync-msg').textContent = '';
  $('sync-info').textContent = '確かめています…';
  $('sync-save').disabled = true;
  saveSync({ token, lastAt: '', error: '', replace: false });
  const ok = await syncNow();
  $('sync-save').disabled = false;
  if (ok) {
    $('sync-token').value = '';
    if (!$('sync-info').textContent.startsWith('GitHub から')) $('sync-info').textContent = '自動保存を始めました。';
  } else {
    const err = loadSync().error;
    localStorage.removeItem(SYNC_KEY);
    renderSync();
    $('sync-msg').textContent = err;
    $('sync-info').textContent = '';
  }
}

function exportBackup() {
  const records = Object.values(loadRecords()).sort((a, b) => (a.date < b.date ? -1 : 1));
  const data = { app: 'daily-training', version: 1, exportedAt: localISO(new Date()), settings, records };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${tr('training-backup', 'treino-backup')}-${ymd(new Date())}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function importBackup(file) {
  let data;
  try {
    data = JSON.parse(await file.text());
  } catch {
    alert(tr('ファイルを読み込めませんでした。書き出したバックアップ（.json）を選んでください。', 'Não foi possível abrir o arquivo. Escolha o backup (.json) salvo por este app.'));
    return;
  }
  const list = Array.isArray(data) ? data : data && data.records;
  if (!Array.isArray(list)) {
    alert(tr('このアプリのバックアップではないようです。', 'Este arquivo não parece ser um backup deste app.'));
    return;
  }
  const valid = list.filter(isValidRecord).map(cleanRecord);
  const hasSettings = !Array.isArray(data) && data.settings && typeof data.settings === 'object';
  if (!confirm(tr(`記録 ${valid.length}件${hasSettings ? 'と設定' : ''}を読み込みます。\n同じ日の記録は上書きされます。よろしいですか？`,
    `Restaurar ${nPt(valid.length, 'treino', 'treinos')}${hasSettings ? ' e os ajustes' : ''}?\nTreinos do mesmo dia serão substituídos.`))) return;
  const all = loadRecords();
  valid.forEach((r) => { all[r.date] = r; });
  saveRecords(all);
  syncNow();
  if (hasSettings) {
    settings = normalizeSettings(data.settings);
    saveSettings();
    applyTheme();
    setThemeColor(homeColor());
  }
  renderSettings();
  alert(tr(`${valid.length}件の記録を読み込みました。`, `Pronto: ${nPt(valid.length, 'treino restaurado', 'treinos restaurados')}.`));
}

/* =========================================================
   音・振動・画面スリープ防止
   ========================================================= */
let audioCtx = null;

// ブラウザの決まりで、音はボタンのタップで有効にしてから鳴らす
function initAudio() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  if (!audioCtx) audioCtx = new AC();
  if (audioCtx.state === 'suspended') audioCtx.resume();
}

// freq(Hz) の音を dur 秒。hold 秒までは同じ大きさで、そのあと消えていく
function beep(freq, dur, { at = 0, hold = 0.02, vol = 0.6 } = {}) {
  if (!settings.sound || !audioCtx) return;
  const t0 = audioCtx.currentTime + at;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'triangle';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
  gain.gain.setValueAtTime(vol, t0 + Math.max(hold, 0.012));
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(audioCtx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

// トレーニング中は、聞こえないほど小さい音を流し続ける。
// 無音が続くとスマホが音の出口を休ませ、次の1音（カウントダウンの最初の「ピッ」）だけ遅れて鳴るため
let keepAlive = null;
function startKeepAlive() {
  if (!settings.sound || !audioCtx || !audioCtx.createConstantSource || keepAlive) return;
  keepAlive = audioCtx.createConstantSource();
  keepAlive.offset.value = 0.0001;
  keepAlive.connect(audioCtx.destination);
  keepAlive.start();
}
function stopKeepAlive() {
  if (!keepAlive) return;
  try { keepAlive.stop(); } catch { /* すでに止まっている */ }
  keepAlive.disconnect();
  keepAlive = null;
}

// at 秒後に振動する
function buzz(pattern, at = 0) {
  if (!settings.vibrate || !navigator.vibrate) return;
  if (at > 0.005) setTimeout(() => navigator.vibrate(pattern), at * 1000);
  else navigator.vibrate(pattern);
}

// 第3章「音と振動の合図」の表。at 秒後に鳴らす
function signal(kind, at = 0) {
  switch (kind) {
    case 'start': // 各セット・プランクの開始：高い「ピーン」1回＋短く1回
      beep(1568, 0.45, { at, hold: 0.05 });
      buzz(150, at);
      break;
    case 'pip':   // 残り5秒から1秒ごと：「ピッ」＋短く1回
      beep(880, 0.12, { at, hold: 0.06 });
      buzz(60, at);
      break;
    case 'end':   // 準備・休憩が0秒になったとき：長い「ピーーー」＋長く1回
      beep(1319, 1.5, { at, hold: 1.1 });
      buzz(700, at);
      break;
    case 'done':  // 全部完了：明るい上がる3音＋2回
      beep(1047, 0.22, { at, hold: 0.12 });
      beep(1319, 0.22, { at: at + 0.16, hold: 0.12 });
      beep(1568, 0.7, { at: at + 0.32, hold: 0.3 });
      buzz([200, 120, 200], at);
      break;
    case 'milestone': // お祝い：上がる3音のあとに長い和音＋3回
      [784, 1047, 1319].forEach((f, i) => beep(f, 0.2, { at: at + i * 0.13, hold: 0.1, vol: 0.5 }));
      [1047, 1319, 1568].forEach((f) => beep(f, 1.8, { at: at + 0.42, hold: 1.0, vol: 0.28 }));
      buzz([150, 80, 150, 80, 450], at);
      break;
    case 'grand': // 大きなお祝い（30日以上）：長めのファンファーレ＋4回
      [784, 1047, 1319, 1568].forEach((f, i) => beep(f, 0.2, { at: at + i * 0.12, hold: 0.1, vol: 0.45 }));
      [1319, 1568].forEach((f, i) => beep(f, 0.24, { at: at + 0.6 + i * 0.2, hold: 0.12, vol: 0.45 }));
      [1047, 1319, 1568, 2093].forEach((f) => beep(f, 2.4, { at: at + 1.0, hold: 1.4, vol: 0.2 }));
      buzz([150, 70, 150, 70, 150, 70, 600], at);
      break;
  }
}

// 声の案内（スマホの読み上げ機能を使う。ネットは使わない）
// 声は少し遅れて出ることがあるので、秒の合図（ピッ）には使わず、案内だけに使う
const hasVoice = () => 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
function initVoice() {
  // ボタンを押したときに一度だけ無音で読ませておくと、あとで声が出やすい
  if (!hasVoice() || !settings.voice || !settings.sound) return;
  const u = new SpeechSynthesisUtterance(' ');
  u.volume = 0;
  speechSynthesis.speak(u);
}
let lastUtter = null; // 読み終わりの知らせが確実に届くよう、読んでいる声をつかんでおく（スマホで消えてしまうことがあるため）
function speak(text, at = 0, { keep = false, onstart = null, onend = null } = {}) {
  if (!hasVoice() || !settings.voice || !settings.sound) return;
  const go = () => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = tr('ja-JP', 'pt-BR');
    const voices = speechSynthesis.getVoices();
    const v = PT
      ? voices.find((x) => /^pt[-_]br/i.test(x.lang)) || voices.find((x) => /^pt/i.test(x.lang))
      : voices.find((x) => /^ja/i.test(x.lang));
    if (v) u.voice = v;
    u.rate = 1.05;
    if (onstart) u.onstart = onstart;
    if (onend) { u.onend = onend; u.onerror = onend; }
    lastUtter = u;
    if (!keep) speechSynthesis.cancel(); // 前の案内が残っていたら切り替える
    if (speechSynthesis.paused) speechSynthesis.resume();
    speechSynthesis.speak(u);
  };
  if (at > 0.005) setTimeout(go, at * 1000);
  else go();
}
// 声の一覧は後から届くので、開いたときに読み込みを始めておく。
// 最初に画面に触れたときに一度だけ無音で読ませ、読み上げの準備をしておく（開始の声の出だしを早くするため）
if (hasVoice()) {
  speechSynthesis.getVoices();
  speechSynthesis.addEventListener?.('voiceschanged', () => speechSynthesis.getVoices());
  document.addEventListener('pointerdown', () => { if (!run) initVoice(); }, { once: true, capture: true });
}
function stopVoice() {
  if (hasVoice()) speechSynthesis.cancel();
}

let wakeLock = null;
async function lockScreen() {
  try {
    if ('wakeLock' in navigator && !wakeLock) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    }
  } catch {
    // 省電力モードなどで断られたときは何もしない
  }
}
function unlockScreen() {
  if (wakeLock) wakeLock.release().catch(() => {});
  wakeLock = null;
}

/* =========================================================
   トレーニングの流れ（第2章のステップ0〜8）
   時間は「そのステップの開始時刻との差」で計算するので、
   画面ロックや他アプリへの切替でもズレない
   ========================================================= */
// say … そのステップに入ったときの声、say10 … 残り10秒の声、say5 … 残り5秒の声、sayHalf … 半分の声
function buildSteps() {
  const s = settings;
  const steps = [{ type: 'prep', dur: s.prepSec, title: tr('準備', 'Prepare-se'), sub: tr(`最初はスクワット 1/${s.sets}`, `Primeiro: agachamento 1/${s.sets}`), say5: tr(`開始まで、あと${s.prepSec}秒`, `Começa em ${s.prepSec} segundos`) }];
  for (let i = 1; i <= s.sets; i++) {
    steps.push({
      type: 'squat', reps: s.reps, title: tr(`スクワット ${i}/${s.sets}`, `Agachamento ${i}/${s.sets}`), sub: fmtReps(s.reps),
      say: tr(s.sets > 1 ? `スクワット、${i}セット目。${s.reps}回` : `スクワット、${s.reps}回`,
        s.sets > 1 ? `Agachamento, série ${i}. ${nPt(s.reps, 'repetição', 'repetições')}` : `Agachamento, ${nPt(s.reps, 'repetição', 'repetições')}`),
    });
    if (i < s.sets) {
      steps.push({
        type: 'rest', dur: restSec(), title: tr('休憩', 'Descanso'), sub: tr(`次：スクワット ${i + 1}/${s.sets}`, `A seguir: agachamento ${i + 1}/${s.sets}`),
        say: tr('休憩です', 'Descanso'), say10: tr(`あと10秒。次はスクワット、${i + 1}セット目`, `Faltam 10 segundos. Próximo: agachamento, série ${i + 1}`), say5: tr('5秒前', '5 segundos'),
      });
    }
  }
  // 腕立て伏せ（ポルトガル語版には無い）
  const ps = PT ? 0 : s.pushSets;
  if (ps > 0) steps.push({
    type: 'rest', dur: s.restBeforePushSec, title: '休憩', sub: `次：腕立て伏せ 1/${ps}`,
    say: '休憩です。次は腕立て伏せです', say10: 'あと10秒。床に手をついて、腕立て伏せの準備をしましょう', say5: '5秒前',
  });
  for (let i = 1; i <= ps; i++) {
    steps.push({
      type: 'push', reps: s.pushReps, title: `腕立て伏せ ${i}/${ps}`, sub: `${s.pushReps}回`,
      say: ps > 1 ? `腕立て伏せ、${i}セット目。${s.pushReps}回` : `腕立て伏せ、${s.pushReps}回`,
    });
    if (i < ps) {
      steps.push({
        type: 'rest', dur: s.pushRestSec, title: '休憩', sub: `次：腕立て伏せ ${i + 1}/${ps}`,
        say: '休憩です', say10: `あと10秒。次は腕立て伏せ、${i + 1}セット目`, say5: '5秒前',
      });
    }
  }
  // クランチ（床で仰向けに。ポルトガル語版には無い）
  const cs = PT ? 0 : s.crunchSets;
  if (cs > 0) steps.push({
    type: 'rest', dur: s.restBeforeCrunchSec, title: '休憩', sub: `仰向けになる（次：クランチ 1/${cs}）`,
    say: '休憩です。床で仰向けになりましょう', say10: 'あと10秒。次はクランチです', say5: '5秒前',
  });
  for (let i = 1; i <= cs; i++) {
    steps.push({
      type: 'crunch', reps: s.crunchReps, title: `クランチ ${i}/${cs}`, sub: `${s.crunchReps}回`,
      say: cs > 1 ? `クランチ、${i}セット目。${s.crunchReps}回` : `クランチ、${s.crunchReps}回`,
    });
    if (i < cs) {
      steps.push({
        type: 'rest', dur: s.crunchRestSec, title: '休憩', sub: `次：クランチ ${i + 1}/${cs}`,
        say: '休憩です', say10: `あと10秒。次はクランチ、${i + 1}セット目`, say5: '5秒前',
      });
    }
  }
  steps.push({
    type: 'rest', dur: restBeforePlankSec(), title: tr('休憩', 'Descanso'), sub: tr('プランクの姿勢を作る（次：プランク）', 'Fique em posição (a seguir: prancha)'),
    say: tr('休憩です。プランクの姿勢を作りましょう', 'Descanso. Vá para a posição de prancha'), say10: tr('あと10秒。次はプランクです', 'Faltam 10 segundos. Próximo: prancha'), say5: tr('5秒前', '5 segundos'),
  });
  steps.push({
    type: 'plank', dur: s.plankSec, title: tr('プランク', 'Prancha'), sub: tr(`${s.plankSec}秒キープ`, `Segure por ${s.plankSec} s`),
    say: tr(`プランク、${s.plankSec}秒キープ`, `Prancha. Segure por ${s.plankSec} segundos`), sayHalf: tr('半分です。その調子', 'Metade. Continue assim'), say10: tr('あと10秒', 'Faltam 10 segundos'), say5: tr('あと5秒', 'Faltam 5'),
  });
  return steps;
}
// 回数で進むステップ（スクワット・腕立て伏せ・クランチ）は「セット完了」を押して次へ
const isReps = (step) => step.type === 'squat' || step.type === 'push' || step.type === 'crunch';
const isCountdown = (step) => !isReps(step);
// 所要時間の目安と進み具合バーに使う長さ（秒）
const REPS_EST_SEC = { squat: SQUAT_EST_SEC, push: PUSH_EST_SEC, crunch: CRUNCH_EST_SEC };
const stepWeight = (st) => st.dur ?? REPS_EST_SEC[st.type];

let run = null;      // 実行中のトレーニング
let timerId = null;

function cur() { return run.steps[run.idx]; }
function stepElapsedMs() { return Math.max(0, (run.pausedAt ?? Date.now()) - run.stepStart); }

// sayDelay：ステップに入ってから声を出すまでの待ち（直前の合図の音と重ならないように）
function enterStep(idx, at, sayDelay = SAY_AFTER_END_MS) {
  run.idx = idx;
  run.stepStart = at;
  run.cueIdx = 0;
  run.sayDelay = sayDelay;
  run.enteredAt = Date.now();
}

// 開始を押したら、まず「開始まで、あと5秒」と読み、読み終わってから準備の5秒を数え始める。
// スマホの読み上げは出だしが数秒遅れることがあるので、時間ではなく「読み終わった」の知らせで始める。
// 声が出ない・知らせが来ないときも止まったままにならないよう、待つ時間に上限をつける
const PREP_VOICE_START_MAX_MS = 5000; // 押してから声が出始めるまで、これ以上は待たない
const PREP_VOICE_END_MAX_MS = 6000;   // 声が出始めてから読み終わるまで、これ以上は待たない
const PREP_AFTER_VOICE_MS = 300;      // 読み終わってから最初の「ピッ」までの間

function startTraining() {
  // 今日もう完了しているときは、ポケットの中などで押してしまっても始まらないように確かめる
  const todayRec = loadRecords()[ymd(new Date())];
  if (todayRec && todayRec.status === 'done'
    && !confirm(tr('今日はもう完了しています。\nもう一度やりますか？', 'Você já treinou hoje.\nQuer treinar de novo?'))) return;
  initAudio();
  startKeepAlive();
  const now = Date.now();
  const steps = buildSteps();
  const voiceFirst = !!(steps[0].say5 && settings.voice && settings.sound && hasVoice());
  if (!voiceFirst) initVoice();
  run = {
    steps,
    idx: 0,
    stepStart: now, // 声がないときは、押した瞬間から準備カウントを始める
    waitVoice: voiceFirst, // true の間は、声を待っていてカウントを始めていない
    cueIdx: 0,
    sayDelay: 0,
    enteredAt: now,
    pausedAt: null,
    startedAt: new Date(now),
    squat: [],
    push: [],
    crunch: [],
    extra: new Date(now).getDay() === 0,
  };
  lockScreen();
  show('screen-training');
  clearInterval(timerId);
  timerId = setInterval(tick, TICK_MS);
  if (voiceFirst) sayThenCount(steps[0].say5);
  tick();
}

// 準備の声を読み、読み終わったらカウントを始める
function sayThenCount(text) {
  const me = run;
  let timer = null;
  const begin = (delay) => {
    clearTimeout(timer);
    if (run !== me || !run.waitVoice) return; // 中止・一時停止したあとは何もしない
    run.waitVoice = false;
    run.prepAfterVoice = true;
    run.stepStart = Date.now() + delay;
    run.cueIdx = 0;
    tick();
  };
  timer = setTimeout(() => { if (run === me && run.waitVoice) { stopVoice(); begin(0); } }, PREP_VOICE_START_MAX_MS); // 声が出ないときは声なしで始める
  speak(text, 0, {
    keep: true,
    onstart: () => {
      clearTimeout(timer);
      timer = setTimeout(() => begin(0), PREP_VOICE_END_MAX_MS);
    },
    onend: () => begin(PREP_AFTER_VOICE_MS),
  });
}

// 合図の一覧（時刻の順）：
//   残り5〜1秒の「ピッ」と、準備・休憩の0秒の「ピーーー」（プランクの0秒は完了の音なので入れない）
//   声の案内：入ったとき・半分（40秒以上）・残り10秒（20秒以上）・残り5秒（10秒以上。準備は開始を押した瞬間に読む）
//   残り5秒の声を出すときは、5秒の「ピッ」は鳴らさない（声と重ならないように。4〜1秒は今までどおり）
function cuesOf(step, stepStart) {
  const cues = [];
  const voice = settings.voice && settings.sound;
  if (voice && step.say) cues.push({ at: stepStart + run.sayDelay, kind: 'say', text: step.say });
  if (isCountdown(step)) {
    const endAt = stepStart + step.dur * 1000;
    if (voice && step.sayHalf && step.dur >= 40) cues.push({ at: stepStart + step.dur * 500, kind: 'say', text: step.sayHalf });
    if (voice && step.say10 && step.dur >= 20) cues.push({ at: endAt - 10000, kind: 'say', text: step.say10 });
    const say5 = voice && step.say5 && step.dur >= 10 && step.type !== 'prep';
    if (say5) cues.push({ at: endAt - 5000 - SAY5_LEAD_MS, kind: 'say', text: step.say5 });
    for (let s = Math.min(COUNTDOWN_SEC, step.dur); s >= 1; s--) {
      if (say5 && s === 5) continue;
      // 準備：声を読み終えてから始めたときは最初から「ピッ」を鳴らす。声なしで押した瞬間に始めたときは、最初の1つは鳴らさない
      if (step.type === 'prep' && s === step.dur && !run.prepAfterVoice) continue;
      cues.push({ at: endAt - s * 1000, kind: 'pip' });
    }
    if (step.type !== 'plank') cues.push({ at: endAt, kind: 'end' });
  }
  return cues.sort((a, b) => a.at - b.at);
}

// 鳴らす時刻が近づいた合図を、その時刻ちょうどに鳴るよう予約する
function scheduleCues(now) {
  const cues = cuesOf(cur(), run.stepStart);
  while (run.cueIdx < cues.length) {
    const c = cues[run.cueIdx];
    const wait = c.at - now;
    if (wait > CUE_LOOKAHEAD_MS) break;
    run.cueIdx++;
    if (wait < -300) continue; // 画面を離れていた間に過ぎた合図は鳴らさない
    if (c.kind === 'say') speak(c.text, Math.max(0, wait) / 1000);
    else signal(c.kind, Math.max(0, wait) / 1000);
  }
}

function tick() {
  if (!run) return;
  if (run.waitVoice && !run.pausedAt) run.stepStart = Date.now(); // 声を待つ間は「5秒」のまま
  else if (run.stepStart > Date.now() && !run.pausedAt) { renderTraining(); return; } // 読み終わり直後の小さな間
  else if (!run.pausedAt) {
    const now = Date.now();
    let missedEnd = false;
    // カウントダウンが0になったら次へ。画面を離れていた間に終わった分もまとめて進める
    for (;;) {
      const step = cur();
      if (!isCountdown(step)) break;
      const endAt = run.stepStart + step.dur * 1000;
      if (now < endAt) break;
      if (run.idx === run.steps.length - 1) {
        finish(endAt);
        return;
      }
      missedEnd = run.cueIdx < cuesOf(step, run.stepStart).length; // 0秒の音をまだ予約していなかった
      enterStep(run.idx + 1, endAt);
    }
    if (missedEnd) signal('end');
    scheduleCues(now);
  }
  renderTraining();
}

function progressRatio() {
  let total = 0;
  let done = 0;
  run.steps.forEach((st, i) => {
    const w = stepWeight(st);
    total += w;
    if (i < run.idx) done += w;
    else if (i === run.idx) done += Math.min(w, stepElapsedMs() / 1000);
  });
  return done / total;
}

function renderTraining() {
  const step = cur();
  const elapsed = stepElapsedMs();
  const paused = !!run.pausedAt;

  let num;
  let label;
  let final = false;
  if (isCountdown(step)) {
    num = Math.max(0, Math.ceil((step.dur * 1000 - elapsed) / 1000));
    label = tr('残り', num === 1 ? 'Falta' : 'Faltam');
    final = num <= COUNTDOWN_SEC;
  } else {
    num = Math.floor(elapsed / 1000);
    label = tr('経過', 'Tempo');
  }

  const phase = isReps(step) || step.type === 'plank' ? 'work' : step.type;
  const screen = $('screen-training');
  if (screen.dataset.phase !== phase) {
    screen.dataset.phase = phase;
    setThemeColor(PHASE_COLORS[phase]);
  }

  $('t-title').textContent = step.title;
  $('t-sub').textContent = step.sub;
  $('t-label').textContent = paused ? tr('一時停止中', 'Em pausa') : label;
  $('t-num-val').textContent = num;
  $('t-num').classList.toggle('final', final && !paused);
  $('t-num').classList.toggle('paused', paused);
  $('t-bar').style.width = `${(progressRatio() * 100).toFixed(1)}%`;
  $('btn-pause').textContent = paused ? tr('再開', 'Continuar') : tr('一時停止', 'Pausar');

  let text;
  let style;
  let enabled = true;
  if (paused) { text = tr('再開', 'Continuar'); style = 'light'; }
  else if (isReps(step)) { text = tr('セット完了', 'Série feita'); style = 'light'; }
  else if (step.type === 'rest') { text = tr('休憩をスキップ', 'Pular descanso'); style = 'outline'; }
  else if (step.type === 'prep') { text = tr('まもなくスタート', 'Já vai começar'); style = 'ghost'; enabled = false; }
  else { text = tr('そのままキープ！', 'Segure firme!'); style = 'ghost'; enabled = false; }
  const btn = $('btn-main');
  btn.textContent = text;
  btn.className = `big-btn ${style}`;
  btn.disabled = !enabled;
}

// 大きなボタン：「セット完了」「休憩をスキップ」「再開」
function onMainButton() {
  if (!run) return;
  if (run.pausedAt) { resume(); return; }
  if (Date.now() - run.enteredAt < TAP_GUARD_MS) return;

  const step = cur();
  const now = Date.now();
  if (isReps(step)) {
    run[step.type].push({ reps: step.reps, sec: Math.round((now - run.stepStart) / 1000) });
    enterStep(run.idx + 1, now, 0);
  } else if (step.type === 'rest') {
    enterStep(run.idx + 1, now, SAY_AFTER_START_MS);
    signal('start');
  }
  tick();
}

function togglePause() {
  if (!run) return;
  if (run.pausedAt) {
    resume();
  } else {
    run.pausedAt = Date.now();
    if (run.waitVoice) { run.waitVoice = false; run.stepStart = run.pausedAt; } // 再開したら声なしで5秒から数える
    stopVoice();
    renderTraining();
  }
}
function resume() {
  run.stepStart += Date.now() - run.pausedAt; // 止めていた時間だけ開始時刻をずらす
  run.pausedAt = null;
  run.enteredAt = Date.now();
  tick();
}

function stopRun() {
  stopVoice();
  clearInterval(timerId);
  timerId = null;
  run = null;
  stopKeepAlive();
  unlockScreen();
}

function buildRecord(status, endAt) {
  const plank = run.steps[run.steps.length - 1];
  let plankSec = 0;
  if (status === 'done') plankSec = plank.dur;
  else if (cur().type === 'plank') plankSec = Math.min(plank.dur, Math.floor(stepElapsedMs() / 1000));
  return {
    date: ymd(run.startedAt),
    status,
    startedAt: localISO(run.startedAt),
    finishedAt: localISO(new Date(endAt)),
    squat: run.squat.slice(),
    push: run.push.slice(),
    crunch: run.crunch.slice(),
    plank: { sec: plankSec },
    extra: run.extra,
  };
}

function abortTraining() {
  if (!run) return;
  tick();
  if (!run) return; // 離れている間に終わっていた
  if (!confirm(tr('トレーニングを中止しますか？\nここまでの分は「途中」として記録されます。', 'Encerrar o treino?\nO que você já fez será salvo como “parcial”.'))) return;
  tick();
  if (!run) return;
  const rec = buildRecord('partial', Date.now());
  if (rec.squat.length > 0 || rec.push.length > 0 || rec.crunch.length > 0 || rec.plank.sec > 0) { // 何もしていなければ残さない
    saveRecord(rec);
    syncNow();
  }
  stopRun();
  show('screen-home');
}

function finish(endAt) {
  const record = buildRecord('done', endAt);
  const beforeAll = loadRecords();
  const before = beforeAll[record.date];
  const firstDoneToday = !(before && before.status === 'done'); // 同じ日の2回目ではお祝いしない
  const monday = mondayOf(parseYmd(record.date));
  const totalsBefore = calcTotals(beforeAll);
  const weekBefore = weekStats(beforeAll, monday).done;
  saveRecord(record);
  syncNow();
  const totalSec = Math.round((endAt - run.startedAt.getTime()) / 1000);
  stopRun();
  const hist = renderDone(record, totalSec);
  show('screen-done');
  setThemeColor(PHASE_COLORS.done);

  // その日に達成したことを集める（いちばん大きいものを主役に、残りは「さらに達成」）
  const records = loadRecords();
  const cels = [];
  const days = hist.current;
  const isMilestone = settings.milestones.includes(days);
  // 自己ベスト更新：これまでの最高（3日以上）を初めて超えた日だけ
  const isNewBest = hist.pastBest >= 3 && days === hist.pastBest + 1;
  if (firstDoneToday && (isMilestone || isNewBest)) {
    cels.push(streakCel(days, { milestone: isMilestone, newBest: isNewBest, pastBest: hist.pastBest }));
  }
  if (weekBefore < 6 && weekStats(records, monday).done === 6) cels.push(weekCel(countPerfectWeeks(records)));
  const totalsAfter = calcTotals(records);
  crossedTotals(totalsBefore, totalsAfter).forEach((g) => cels.push(totalCel(g, totalsAfter)));

  if (cels.length) {
    showCelebration(cels[0], cels.slice(1));
    speak(`${tr('おめでとうございます。', 'Parabéns! ')}${cels[0].say}`, 3);
  } else {
    signal('done');
    speak(tr(`おつかれさまでした。${days}日連続です`, `Muito bem! ${streakPt(days)}`), 1.2);
  }
  renderLevelUp(records);
}

function renderDone(record, totalSec) {
  const records = loadRecords();
  const hist = streakHistory(records);
  $('done-time').textContent = fmtDuration(totalSec);
  $('done-extra').hidden = !record.extra;
  $('done-detail').innerHTML =
    record.squat.map((x, i) => `<li><span>${tr(`スクワット ${i + 1}セット目`, `Agachamento, série ${i + 1}`)}</span><span>${tr(`${x.reps}回・${x.sec}秒`, `${fmtReps(x.reps)} · ${x.sec} s`)}</span></li>`).join('') +
    record.push.map((x, i) => `<li><span>腕立て伏せ ${i + 1}セット目</span><span>${x.reps}回・${x.sec}秒</span></li>`).join('') +
    record.crunch.map((x, i) => `<li><span>クランチ ${i + 1}セット目</span><span>${x.reps}回・${x.sec}秒</span></li>`).join('') +
    `<li><span>${tr('プランク', 'Prancha')}</span><span>${record.plank.sec}${tr('秒', ' s')}</span></li>`;
  $('done-week').innerHTML = weekDotsHTML(records);
  setStreak($('done-streak'), hist.current);
  setNextGoal($('done-next'), hist.current);
  setBestLine($('done-best'), hist);
  setHTML($('done-week-note'), weekNoteHTML(records));
  $('levelup').hidden = true;
  return hist;
}

/* ----- 少しずつ強くなる提案 -----
   2週間（日曜を除く12日）すべて完了したら、回数か秒数を少し上げるか聞く。
   答えたら（今のままでも）次は2週間後。勝手には変えない */
const LEVELUP_DAYS = 14;
// 上げられる種目。did … その日の記録でその種目をやっていたか（始めて2週間たっていない種目はまだ聞かない）
const LEVELUPS = [
  { key: 'reps', step: 1, name: tr('スクワット', 'Agachamento'), did: (r) => r.squat.length > 0 },
  { key: 'pushReps', step: 1, name: '腕立て伏せ', did: (r) => pushOf(r).length > 0, jaOnly: true },
  { key: 'crunchReps', step: 1, name: 'クランチ', did: (r) => crunchOf(r).length > 0, jaOnly: true },
  { key: 'plankSec', step: 5, name: tr('プランク', 'Prancha'), did: (r) => !!r.plank && r.plank.sec > 0 },
].filter((x) => !PT || !x.jaOnly);
// 今聞いてよい種目の一覧（まだ聞く時期でなければ空）
function levelUpOptions(records, today = new Date()) {
  const ui = loadUi();
  const t0 = startOfDay(today);
  if (ui.levelUpAt && Math.round((t0 - parseYmd(ui.levelUpAt)) / 86400000) < LEVELUP_DAYS) return [];
  const recs = [];
  for (let i = 0; i < LEVELUP_DAYS; i++) {
    const d = addDays(t0, -i);
    if (d.getDay() === 0) continue;
    const r = records[ymd(d)];
    if (!r || r.status !== 'done') return [];
    recs.push(r);
  }
  return LEVELUPS.filter((x) => settings[x.key] < LIMITS[x.key].max && recs.every(x.did));
}
function renderLevelUp(records) {
  const box = $('levelup');
  const list = levelUpOptions(records);
  if (list.length === 0) { box.hidden = true; return; }
  const unit = (x) => (x.key === 'plankSec' ? tr('秒', ' s') : tr('回', ' reps'));
  const btns = list.map((x) => `<button class="lu-btn" data-lu="${x.key}">${x.name}<br><b>${settings[x.key]}→${clampSetting(x.key, settings[x.key] + x.step)}${unit(x)}</b></button>`);
  box.innerHTML =
    `<p class="lu-title">${tr('2週間ずっと完了！', '2 semanas completas!')}</p>` +
    `<p class="lu-text">${tr('体が慣れてきました。少し上げてみませんか？', 'Seu corpo já se acostumou. Que tal aumentar um pouco?')}</p>` +
    `<div class="lu-btns${btns.length === 4 ? ' four' : ''}">${btns.join('')}</div>` +
    `<button class="lu-keep" data-lu="keep">${tr('今のままでいい', 'Deixar como está')}</button>`;
  box.hidden = false;
}
function onLevelUp(e) {
  const btn = e.target.closest('[data-lu]');
  if (!btn) return;
  const kind = btn.dataset.lu;
  saveUi({ levelUpAt: ymd(new Date()) });
  const box = $('levelup');
  if (kind === 'keep') {
    box.innerHTML = `<p class="lu-text">${tr('わかりました。今のメニューで続けましょう。また2週間後に聞きますね。', 'Combinado! Vamos manter o treino atual. Pergunto de novo daqui a 2 semanas.')}</p>`;
    return;
  }
  const up = LEVELUPS.find((x) => x.key === kind);
  settings[kind] = clampSetting(kind, settings[kind] + up.step);
  saveSettings();
  const what = PT
    ? (kind === 'reps' ? `agachamento: ${fmtReps(settings.reps)}` : `prancha: ${settings.plankSec} s`)
    : `${up.name} ${settings[kind]}${LIMITS[kind].unit}`;
  box.innerHTML = PT
    ? `<p class="lu-title">Subiu de nível!</p><p class="lu-text">A partir do próximo treino, <b>${what}</b>. Se ficar pesado, dá para voltar em Ajustes.</p>`
    : `<p class="lu-title">レベルアップ！</p><p class="lu-text">次回から <b>${what}</b> になります。きつければ設定でいつでも戻せます。</p>`;
}

/* =========================================================
   お祝い（メダル＋紙吹雪＋ファンファーレ）
   連続日数のお祝い・自己ベスト更新・パーフェクトウィーク・累計の節目に出す
   ========================================================= */
let confettiId = null;

// 連続日数のお祝い（メダル）・自己ベスト更新
function streakCel(days, { milestone = true, newBest = false, pastBest = 0 } = {}) {
  const medal = medalOf(days);
  const next = nextMilestone(days);
  return {
    cls: milestone ? medal.cls : 'best',
    kicker: milestone ? tr('おめでとう！', 'Parabéns!') : tr('自己ベスト更新！', 'Novo recorde!'),
    medal: medalHTML(days, milestone ? '' : 'best'),
    heading: `<b>${days}</b>${tr('日連続 達成！', days === 1 ? ' dia seguido!' : ' dias seguidos!')}`,
    tag: milestone ? tr(`${medal.name}メダル獲得`, medalNamePt(medal)) : tr(`これまでの最高 ${pastBest}日を超えました`, `Você superou os ${daysPt(pastBest)} de antes`),
    msg: milestone ? (newBest ? `${tr('自己ベストも更新！', 'E também é um novo recorde!')}\n${medal.msg}` : medal.msg) : tr('記録を塗り替えました。この調子で！', 'Você bateu seu recorde. Continue assim!'),
    next: next ? tr(`次のメダル：${next}日連続（あと${next - days}日）`, `Próxima medalha: ${streakPt(next)} (${leftPt(next - days)})`) : tr('設定したメダルをすべて集めました！', 'Você conquistou todas as medalhas!'),
    sound: milestone && days >= 30 ? 'grand' : 'milestone',
    confetti: milestone ? medal.cls : 'best',
    say: milestone ? tr(`${days}日連続、達成です`, streakPt(days)) : tr('自己ベスト更新です', 'Novo recorde'),
    short: milestone ? tr(`${days}日連続 ${medal.name}メダル`, `${streakPt(days)} · ${medalNamePt(medal)}`) : tr(`自己ベスト ${days}日連続`, `Recorde: ${streakPt(days)}`),
  };
}
// パーフェクトウィーク
function weekCel(count) {
  return {
    cls: 'week',
    kicker: tr('パーフェクトウィーク！', 'Semana perfeita!'),
    medal: badgeHTML(tr(String(count), `${count}ª`), tr('回目', 'vez'), 'week', tr('パーフェクト', 'Perfeita')),
    heading: tr('<b>6</b>日 すべて完了！', '<b>6</b> dias completos!'),
    tag: tr('月〜土をやり切りました', 'De segunda a sábado, sem falhar'),
    msg: PT ? `${count === 1 ? 'Sua primeira semana perfeita!' : `Sua ${count}ª semana perfeita!`}\nQue semana incrível.`
      : count === 1 ? 'はじめてのパーフェクトウィーク！\n最高の1週間です。' : `${count}回目のパーフェクトウィーク！\n最高の1週間です。`,
    next: tr('来週も6日そろえよう！', 'Semana que vem, 6 dias de novo!'),
    sound: 'milestone',
    confetti: 'week',
    say: tr('パーフェクトウィーク達成です', 'Semana perfeita'),
    short: tr(`パーフェクトウィーク（${count}回目）`, `Semana perfeita (${count}ª vez)`),
  };
}
// 累計の節目
function totalCel(g, totals) {
  const L = goalLabel(g.key, g.n);
  const nx = nextTotalGoals(totals).find((x) => x.key === g.key);
  return {
    cls: 'total',
    kicker: tr('累計達成！', 'Meta alcançada!'),
    medal: badgeHTML(L.num, L.unit, 'total', tr('累計', 'Total')),
    heading: `${g.name}<br><b>${L.big}</b>${tr(`${L.unit} 突破！`, ` ${L.unit}!`)}`,
    tag: tr('連続が途切れても減らない記録', 'Este total nunca diminui'),
    msg: g.msg,
    next: nx ? totalGoalText(nx) + tr(`（あと${fmtGoalLeft(g.key, nx.left)}）`, ` (${leftPt(nx.left, fmtGoalLeft(g.key, nx.left))})`) : tr('すべての節目を達成しました！', 'Você alcançou todas as metas!'),
    sound: 'milestone',
    confetti: 'total',
    say: tr(`${g.name}${L.text}、達成です`, L.say),
    short: tr(`${g.name} ${L.text}`, `${g.name}: ${L.text}`),
  };
}

function showCelebration(c, extras = []) {
  $('cel-card').className = `cel-card ${c.cls}`;
  $('cel-kicker').textContent = c.kicker;
  $('cel-medal').innerHTML = c.medal;
  $('cel-heading').innerHTML = c.heading;
  $('cel-tag').textContent = c.tag;
  $('cel-msg').textContent = c.msg;
  $('cel-extra').innerHTML = extras.map((x) => `<li>${x.short}</li>`).join('');
  $('cel-extra-wrap').hidden = extras.length === 0;

  const t = calcTotals(loadRecords());
  $('cel-totals').innerHTML =
    `<div><b>${fmtReps(t.reps)}</b><small>${tr('スクワット', 'Agachamento')}</small></div>` +
    (PT ? '' :
      `<div><b>${fmtReps(t.push)}</b><small>腕立て伏せ</small></div>` +
      `<div><b>${fmtReps(t.crunch)}</b><small>クランチ</small></div>`) +
    `<div><b>${fmtPlankTotal(t.plankSec)}</b><small>${tr('プランク', 'Prancha')}</small></div>` +
    `<div><b>${tr(`${t.days}日`, daysPt(t.days))}</b><small>${tr('実施日数', 'Dias de treino')}</small></div>`;
  $('cel-next').textContent = c.next;

  $('celebrate').hidden = false;
  $('celebrate').scrollTop = 0;
  signal(c.sound);
  startConfetti(c.confetti);
}

// 設定の「お祝いを見てみる」でも使う
function celebrate(days, opts) {
  showCelebration(streakCel(days, opts));
}

function closeCelebration() {
  $('celebrate').hidden = true;
  stopConfetti();
}

// メダルの色ごとの紙吹雪の量・長さ・色
const CONFETTI = {
  bronze:   { count: 130, ms: 4500, colors: ['#f76707', '#fab005', '#ffffff', '#40c057', '#339af0', '#f06595'] },
  silver:   { count: 180, ms: 5000, colors: ['#ffffff', '#ced4da', '#74c0fc', '#f76707', '#fab005', '#f06595'] },
  gold:     { count: 260, ms: 6500, colors: ['#ffd43b', '#fab005', '#fff3bf', '#ffffff', '#f76707', '#e8590c'] },
  platinum: { count: 340, ms: 8000, colors: ['#ffffff', '#c5f6fa', '#99e9f2', '#e5dbff', '#ffd43b', '#f783ac'] },
  best:     { count: 200, ms: 5500, colors: ['#ff6b6b', '#ffa94d', '#ffd43b', '#ffffff', '#f76707', '#f06595'] },
  week:     { count: 220, ms: 6000, colors: ['#51cf66', '#94d82d', '#ffffff', '#ffd43b', '#f76707', '#38d9a9'] },
  total:    { count: 200, ms: 5500, colors: ['#f76707', '#ffa94d', '#ffd43b', '#ffffff', '#74c0fc', '#f06595'] },
};

function startConfetti(kind = 'bronze') {
  stopConfetti();
  if (!settings.confetti) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const canvas = $('confetti');
  const ctx = canvas.getContext('2d');
  const dpr = window.devicePixelRatio || 1;
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const { count, ms: DURATION, colors } = CONFETTI[kind] || CONFETTI.bronze;
  const pieces = Array.from({ length: count }, () => ({
    x: Math.random() * w,
    y: -20 - Math.random() * h * 0.6,
    vx: (Math.random() - 0.5) * 2.4,
    vy: 2 + Math.random() * 3,
    size: 6 + Math.random() * 6,
    rot: Math.random() * Math.PI,
    spin: (Math.random() - 0.5) * 0.3,
    color: colors[Math.floor(Math.random() * colors.length)],
  }));
  const start = performance.now();

  const frame = (t) => {
    const elapsed = t - start;
    ctx.clearRect(0, 0, w, h);
    ctx.globalAlpha = elapsed > DURATION - 800 ? Math.max(0, (DURATION - elapsed) / 800) : 1;
    for (const p of pieces) {
      p.x += p.vx + Math.sin((elapsed / 300) + p.rot) * 0.6;
      p.y += p.vy;
      p.rot += p.spin;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    }
    if (elapsed < DURATION) confettiId = requestAnimationFrame(frame);
    else stopConfetti();
  };
  confettiId = requestAnimationFrame(frame);
}

function stopConfetti() {
  if (confettiId) cancelAnimationFrame(confettiId);
  confettiId = null;
  const canvas = $('confetti');
  canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
}

/* =========================================================
   起動
   ========================================================= */
document.querySelectorAll('#tabbar button').forEach((b) => {
  b.addEventListener('click', () => show(b.dataset.tab));
});
$('btn-start').addEventListener('click', startTraining);
$('btn-main').addEventListener('click', onMainButton);
$('btn-pause').addEventListener('click', togglePause);
$('btn-abort').addEventListener('click', abortTraining);
$('btn-home').addEventListener('click', () => show('screen-home'));
$('levelup').addEventListener('click', onLevelUp);
$('month-sum').addEventListener('click', (e) => {
  const btn = e.target.closest('.sum-close');
  if (!btn) return;
  saveUi({ summarySeen: btn.dataset.key });
  $('month-sum').hidden = true;
});

// 記録
$('history-more').addEventListener('click', () => {
  historyAll = true;
  renderHistory(loadRecords());
});
$('cal-prev').addEventListener('click', () => {
  calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1);
  renderCalendar(loadRecords());
});
$('cal-next').addEventListener('click', () => {
  calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1);
  renderCalendar(loadRecords());
});
$('week-bars').addEventListener('click', (e) => {
  const col = e.target.closest('[data-week]');
  if (!col) return;
  selectedWeek = col.dataset.week;
  renderWeekBars(loadRecords());
});

// 設定
document.querySelectorAll('.stepper').forEach((el) => {
  el.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-dir]');
    if (!btn) return;
    const key = el.dataset.key;
    settings[key] = clampSetting(key, settings[key] + Number(btn.dataset.dir) * LIMITS[key].step);
    saveSettings();
    renderSettings();
  });
});
$('set-sound').addEventListener('change', (e) => { settings.sound = e.target.checked; saveSettings(); });
$('set-vibrate').addEventListener('change', (e) => { settings.vibrate = e.target.checked; saveSettings(); });
$('set-voice').addEventListener('change', (e) => { settings.voice = e.target.checked; saveSettings(); });
$('set-light').addEventListener('change', (e) => {
  settings.lightTheme = e.target.checked;
  saveSettings();
  applyTheme();
  setThemeColor(homeColor());
});
$('set-accent').addEventListener('click', (e) => {
  const b = e.target.closest('[data-accent]');
  if (!b) return;
  settings.accent = b.dataset.accent;
  saveSettings();
  applyTheme();
  renderSettings();
});
$('set-textsize').addEventListener('click', (e) => {
  const b = e.target.closest('[data-size]');
  if (!b) return;
  settings.bigText = b.dataset.size === 'big';
  saveSettings();
  applyTheme();
  renderSettings();
});
$('set-confetti').addEventListener('change', (e) => { settings.confetti = e.target.checked; saveSettings(); });
$('btn-try-signal').addEventListener('click', () => {
  initAudio();
  signal('end');
  speak(tr('声の案内は、このように聞こえます', 'A voz do treino vai soar assim'), 1.6);
});
// お祝いの日数
$('ms-list').addEventListener('click', (e) => {
  const chip = e.target.closest('[data-day]');
  if (!chip) return;
  settings.milestones = settings.milestones.filter((d) => d !== Number(chip.dataset.day));
  saveSettings();
  renderMilestones();
  $('ms-msg').textContent = '';
});
$('ms-add-btn').addEventListener('click', addMilestone);
$('ms-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); addMilestone(); }
});
// 押すたびに次の日数のお祝いを見せる（メダルの色を順に確かめられる）
let previewIdx = 0;
$('btn-try-celebrate').addEventListener('click', () => {
  initAudio();
  // メダル → パーフェクトウィーク → 累計の節目 の順に見せる
  const list = [
    ...(settings.milestones.length ? settings.milestones : [7]).map((d) => () => streakCel(d)),
    () => weekCel(1),
    () => totalCel({ ...TOTAL_GOALS[0], n: 1000 }, { reps: 1000, plankSec: 0, days: 0 }),
  ];
  showCelebration(list[previewIdx % list.length]());
  previewIdx++;
});
$('cel-close').addEventListener('click', closeCelebration);

/* ----- 設定：見出しを押すと開く窓（記録の自動保存・データ） ----- */
// スマホの「戻る」でも閉じられるように、開いたときに履歴を1つ足す
function openSheet(id) {
  closeSheets();
  $(id).hidden = false;
  document.body.style.overflow = 'hidden';
  history.pushState({ sheet: id }, '');
}
function closeSheets() {
  document.querySelectorAll('.sheet').forEach((el) => { el.hidden = true; });
  document.body.style.overflow = '';
}
function closeSheetByUser() {
  if (history.state && history.state.sheet) history.back(); // 閉じるのは popstate で
  else closeSheets();
}
document.querySelectorAll('.sheet-open').forEach((btn) => {
  btn.addEventListener('click', () => openSheet(btn.dataset.sheet));
});
document.querySelectorAll('.sheet').forEach((sheet) => {
  sheet.addEventListener('click', (e) => {
    // 外側（暗いところ）か「閉じる」を押したら閉じる
    if (e.target === sheet || e.target.closest('.sheet-close')) closeSheetByUser();
  });
});
window.addEventListener('popstate', closeSheets);

$('btn-export').addEventListener('click', exportBackup);
$('sync-save').addEventListener('click', startSync);
$('sync-now').addEventListener('click', async () => {
  $('sync-info').textContent = '保存しています…';
  const ok = await syncNow();
  if ($('sync-info').textContent === '保存しています…') $('sync-info').textContent = ok ? '保存しました。' : '';
});
$('sync-forget').addEventListener('click', () => {
  if (!confirm('この端末から合言葉を消して、自動保存をやめます。\nGitHub に保存した記録は残ります。よろしいですか？')) return;
  localStorage.removeItem(SYNC_KEY);
  $('sync-info').textContent = '';
  renderSync();
});
$('btn-import').addEventListener('click', () => $('import-file').click());
$('import-file').addEventListener('change', (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (file) importBackup(file);
});
$('btn-clear').addEventListener('click', () => {
  const also = syncOn() ? '\nGitHub に自動保存している記録も消えます。' : '';
  if (!confirm(PT ? 'Apagar todos os treinos? Não dá para desfazer.\n(Antes, você pode salvar um backup.)'
    : `すべての記録を消します。元に戻せません。${also}\n（先に「記録を書き出す」でバックアップできます）\nよろしいですか？`)) return;
  localStorage.removeItem(RECORDS_KEY);
  if (syncOn()) {
    saveSync({ replace: true });
    syncNow();
  }
  alert(tr('記録を消しました。', 'Treinos apagados.'));
});

// 画面に戻ってきたとき：トレーニング中なら遅れを取り戻し、画面スリープ防止をかけ直す
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (run) {
    lockScreen();
    if (audioCtx && audioCtx.state !== 'running') audioCtx.resume().catch(() => {});
    tick();
  } else if ($('screen-home').classList.contains('active')) {
    renderHome();
  }
});

if (PT) hideUnusedForPt();
show('screen-home');

// 開いたときと電波が戻ったときに、GitHub と記録を合わせる（消えていた記録もここで戻る）
syncNow();
window.addEventListener('online', () => { if (loadSync().pending) syncNow(); });

// オフラインでも起動できるようにする（ステップ6）
if ('serviceWorker' in navigator) {
  const register = () => navigator.serviceWorker.register(tr('sw.js', '../sw.js')).catch(() => {});
  if (document.readyState === 'complete') register(); // ポルトガル語版は、開き終わってからここに来ることがある
  else window.addEventListener('load', register);
}
