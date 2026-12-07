'use strict';

/* =========================================================
   設定
   ========================================================= */
const DEFAULTS = {
  reps: 10,               // スクワットの回数
  sets: 3,                // スクワットのセット数
  plankSec: 60,           // プランクの秒数
  restSec: 60,            // スクワットのセット間の休憩
  restBeforePlankSec: 90, // プランク前の休憩
  prepSec: 5,             // 準備カウント
  sound: true,
  vibrate: true,
  testMode: false,        // 休憩をすべて5秒にする（動作確認用）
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
  restBeforePlankSec: { min: 30, max: 120, step: 5, unit: '秒' },
};
const TEST_REST_SEC = 5;
const SQUAT_EST_SEC = 30;   // 所要時間の目安と進み具合バーに使うスクワット1セットの目安
const TAP_GUARD_MS = 800;   // 画面が切り替わった直後の押し間違いを防ぐ
const COUNTDOWN_SEC = 5;    // 残り何秒から1秒ごとに「ピッ」を鳴らすか
// 合図の音は少し前に予約し、音の時計で正確な時刻に鳴らす（1秒の間隔がずれないように）
const CUE_LOOKAHEAD_MS = 150;
const TICK_MS = 50;
const WARMUP_MS = 700;      // 開始を押してから、スマホの音が鳴る準備ができるまで待つ
const SETTINGS_KEY = 'training.settings';
const RECORDS_KEY = 'training.records';

const PHASE_COLORS = { home: '#121417', prep: '#3a4048', work: '#d9480f', rest: '#1971c2', done: '#2b8a3e' };
const WEEK = ['日', '月', '火', '水', '木', '金', '土'];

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
function normalizeSettings(obj) {
  const s = { ...DEFAULTS, milestones: DEFAULTS.milestones.slice() };
  if (obj && typeof obj === 'object') {
    for (const k of Object.keys(LIMITS)) if (k in obj) s[k] = clampSetting(k, obj[k]);
    for (const k of ['sound', 'vibrate', 'testMode']) if (typeof obj[k] === 'boolean') s[k] = obj[k];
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
  return next ? `次のお祝い：<b>${next}日連続</b>まで あと<b>${next - streak}日</b>` : '';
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
}
let settings = loadSettings();

const restSec = () => (settings.testMode ? TEST_REST_SEC : settings.restSec);
const restBeforePlankSec = () => (settings.testMode ? TEST_REST_SEC : settings.restBeforePlankSec);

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
const dayLabel = (d) => `${d.getMonth() + 1}月${d.getDate()}日（${WEEK[d.getDay()]}）`;

function fmtDuration(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}時間${m}分`;
  return m > 0 ? `${m}分${pad(s)}秒` : `${s}秒`;
}
function recordDurationSec(r) {
  const sec = Math.round((new Date(r.finishedAt) - new Date(r.startedAt)) / 1000);
  return Number.isFinite(sec) && sec >= 0 ? sec : null;
}
function setThemeColor(color) {
  document.querySelector('meta[name="theme-color"]').setAttribute('content', color);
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
function streakHistory(records, today = new Date()) {
  const h = { best: 0, pastBest: 0, current: 0, reached: {} };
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
      count = 0;
    }
  }
  h.current = count;
  h.best = Math.max(h.pastBest, count);
  return h;
}

// スクワットの総回数・プランクの合計秒数・実施日数
function calcTotals(records) {
  const t = { reps: 0, plankSec: 0, days: 0 };
  for (const r of Object.values(records)) {
    t.days++;
    r.squat.forEach((s) => { t.reps += s.reps || 0; });
    t.plankSec += (r.plank && r.plank.sec) || 0;
  }
  return t;
}
function fmtPlankTotal(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return h > 0 ? `${h}時間${m}分` : m > 0 ? `${m}分` : `${sec}秒`;
}

// メダルの色：日数が大きいほど豪華に
const MEDALS = [
  { min: 100, cls: 'platinum', name: 'プラチナ', msg: 'ここまで続く人はなかなかいません！' },
  { min: 30,  cls: 'gold',     name: 'ゴールド', msg: 'すっかり習慣になりました。すごい！' },
  { min: 7,   cls: 'silver',   name: 'シルバー', msg: '習慣になってきました！この調子！' },
  { min: 0,   cls: 'bronze',   name: 'ブロンズ', msg: 'いいスタートです。この調子で！' },
];
const medalOf = (days) => MEDALS.find((m) => days >= m.min);

// 自己ベストの一言（ホーム・完了画面）。前の連続が短いうちは出さない
function bestLineHTML(hist) {
  if (hist.pastBest < 3) return '';
  if (hist.current > hist.pastBest) return `<b>自己ベスト更新中！</b>（これまでの最高 ${hist.pastBest}日）`;
  return `自己ベスト <b>${hist.pastBest}日</b>・あと<b>${hist.pastBest - hist.current + 1}日</b>で更新`;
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
    const state = r ? (r.status === 'done' ? '完了' : '途中') : '未実施';
    html +=
      `<div class="dot-wrap${isToday ? ' today' : ''}" aria-label="${WEEK[d.getDay()]}曜日 ${state}">` +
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
  if (!inSession) setThemeColor(PHASE_COLORS.home);
  window.scrollTo(0, 0);
  if (screenId === 'screen-home') renderHome();
  if (screenId === 'screen-records') renderRecords();
  if (screenId === 'screen-settings') renderSettings();
}

/* ----- 今日（ホーム） ----- */
function renderHome() {
  const now = new Date();
  const isSunday = now.getDay() === 0;
  const records = loadRecords();
  const todayRec = records[ymd(now)];

  $('home-date').textContent = dayLabel(now);
  $('home-done-badge').hidden = !(todayRec && todayRec.status === 'done');
  $('home-test-badge').hidden = !settings.testMode;
  $('rest-day').hidden = !isSunday;
  const streak = calcStreak(records, now);
  $('home-streak').textContent = streak;
  $('home-week').innerHTML = weekDotsHTML(records, now);
  setNextGoal($('home-next'), streak);
  setBestLine($('home-best'), streakHistory(records, now));

  const s = settings;
  $('menu-list').innerHTML =
    `<li><span>スクワット</span><b>${s.reps}回 × ${s.sets}セット</b></li>` +
    `<li><span>プランク</span><b>${s.plankSec}秒</b></li>`;
  const totalSec = s.prepSec + s.sets * SQUAT_EST_SEC + (s.sets - 1) * restSec() + restBeforePlankSec() + s.plankSec;
  const restText = s.sets > 1 ? `休憩 ${restSec()}秒（プランク前 ${restBeforePlankSec()}秒）` : `プランク前の休憩 ${restBeforePlankSec()}秒`;
  $('menu-note').textContent = `${restText}・目安 約${Math.max(1, Math.round(totalSec / 60))}分`;

  $('btn-start').textContent = isSunday ? '開始（追加分）' : '開始';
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
  $('cal-title').textContent = `${y}年${m + 1}月`;
  const today = startOfDay(new Date());
  const todayKey = ymd(today);
  const days = new Date(y, m + 1, 0).getDate();
  const lead = (calMonth.getDay() + 6) % 7;

  let html = ['月', '火', '水', '木', '金', '土', '日'].map((w) => `<div class="cal-w">${w}</div>`).join('');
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
      `<button class="${cls.join(' ')}" data-week="${key}" aria-label="${mon.getMonth() + 1}月${mon.getDate()}日の週 ${pct}%">` +
      `<span class="bar-val">${w === 0 || key === selectedWeek ? `${pct}%` : ''}</span>` +
      `<span class="bar-track"><span class="bar" style="height:${pct}%"></span></span>` +
      `<span class="bar-label">${mon.getMonth() + 1}/${mon.getDate()}</span></button>`;
  }
  $('week-bars').innerHTML = html;

  const mon = parseYmd(selectedWeek);
  const st = weekStats(records, mon);
  const sat = addDays(mon, 5);
  $('bar-detail').textContent =
    `${mon.getMonth() + 1}/${mon.getDate()}〜${sat.getMonth() + 1}/${sat.getDate()}：6日中${st.done}日完了（${st.pct}%）` +
    (st.partial ? `・途中${st.partial}日` : '');
}

function renderTotals(records) {
  const t = calcTotals(records);
  $('total-reps').textContent = `${t.reps.toLocaleString('ja-JP')}回`;
  $('total-plank').textContent = fmtPlankTotal(t.plankSec);
  $('total-days').textContent = `${t.days}日`;
}

// メダルの棚：設定したお祝いの日数ごとに、取ったメダルと取った日。まだのものは「あと◯日」
function medalHTML(days, extraCls = '') {
  const wide = String(days).length >= 4 ? 'wide' : '';
  return `<span class="medal ${medalOf(days).cls} ${wide} ${extraCls}"><span class="ribbon"></span><span class="disc"><b>${days}</b><small>日</small></span></span>`;
}
function renderMedalShelf(records) {
  const hist = streakHistory(records);
  $('best-note').innerHTML = hist.best > 0 ? `自己ベスト <b>${hist.best}日</b>連続` : '';
  if (settings.milestones.length === 0) {
    $('medals').innerHTML = '<p class="empty">設定で「連続日数のお祝い」の日数を入れると、ここにメダルが並びます</p>';
    return;
  }
  $('medals').innerHTML = settings.milestones.map((n) => {
    const on = hist.reached[n];
    const sub = on
      ? `${parseYmd(on).getMonth() + 1}/${parseYmd(on).getDate()}`
      : `あと${n - hist.current}日`;
    return `<div class="medal-item${on ? '' : ' locked'}" aria-label="${n}日連続のメダル ${on ? '獲得' : '未獲得'}">` +
      `${medalHTML(n, 'sm')}<span class="m-sub">${sub}</span></div>`;
  }).join('');
}

function renderHistory(records) {
  const list = Object.values(records).sort((a, b) => (a.date < b.date ? 1 : -1));
  if (list.length === 0) {
    $('history').innerHTML = '<li class="empty">まだ記録がありません</li>';
    return;
  }
  $('history').innerHTML = list.map((r) => {
    const dur = recordDurationSec(r);
    return (
      `<li><span>${dayLabel(parseYmd(r.date))}${r.extra ? '<span class="tag">追加分</span>' : ''}</span>` +
      `<span class="h-right"><span>${dur === null ? '—' : fmtDuration(dur)}</span>` +
      `<span class="status ${r.status}">${r.status === 'done' ? '完了' : '途中'}</span></span></li>`
    );
  }).join('');
}

/* ----- 設定 ----- */
function renderSettings() {
  document.querySelectorAll('.stepper').forEach((el) => {
    const key = el.dataset.key;
    const L = LIMITS[key];
    el.querySelector('.step-val').textContent = `${settings[key]}${L.unit}`;
    el.querySelector('[data-dir="-1"]').disabled = settings[key] <= L.min;
    el.querySelector('[data-dir="1"]').disabled = settings[key] >= L.max;
  });
  $('set-sound').checked = settings.sound;
  $('set-vibrate').checked = settings.vibrate;
  $('set-test').checked = settings.testMode;
  renderMilestones();
}

function renderMilestones() {
  const list = settings.milestones;
  $('ms-list').innerHTML = list.length
    ? list.map((d) => `<button class="ms-chip" data-day="${d}" aria-label="${d}日を消す">${d}日<span aria-hidden="true">×</span></button>`).join('')
    : '<p class="ms-empty">お祝いする日数がありません</p>';
}

function addMilestone() {
  const input = $('ms-input');
  const v = Math.round(Number(input.value));
  let msg = '';
  if (!input.value.trim() || !Number.isFinite(v) || v < MILESTONE_MIN || v > MILESTONE_MAX) {
    msg = `${MILESTONE_MIN}〜${MILESTONE_MAX}の数を入れてください`;
  } else if (settings.milestones.includes(v)) {
    msg = `${v}日はもう入っています`;
  } else if (settings.milestones.length >= MILESTONE_COUNT_MAX) {
    msg = `${MILESTONE_COUNT_MAX}個までです。先にどれかを消してください`;
  } else {
    settings.milestones = cleanMilestones([...settings.milestones, v]);
    saveSettings();
    renderMilestones();
    input.value = '';
  }
  $('ms-msg').textContent = msg;
}

function exportBackup() {
  const records = Object.values(loadRecords()).sort((a, b) => (a.date < b.date ? -1 : 1));
  const data = { app: 'daily-training', version: 1, exportedAt: localISO(new Date()), settings, records };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `training-backup-${ymd(new Date())}.json`;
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
    alert('ファイルを読み込めませんでした。書き出したバックアップ（.json）を選んでください。');
    return;
  }
  const list = Array.isArray(data) ? data : data && data.records;
  if (!Array.isArray(list)) {
    alert('このアプリのバックアップではないようです。');
    return;
  }
  const valid = list.filter(isValidRecord).map(cleanRecord);
  const hasSettings = !Array.isArray(data) && data.settings && typeof data.settings === 'object';
  if (!confirm(`記録 ${valid.length}件${hasSettings ? 'と設定' : ''}を読み込みます。\n同じ日の記録は上書きされます。よろしいですか？`)) return;
  const all = loadRecords();
  valid.forEach((r) => { all[r.date] = r; });
  saveRecords(all);
  if (hasSettings) {
    settings = normalizeSettings(data.settings);
    saveSettings();
  }
  renderSettings();
  alert(`${valid.length}件の記録を読み込みました。`);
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
function buildSteps() {
  const s = settings;
  const steps = [{ type: 'prep', dur: s.prepSec, title: '準備', sub: `最初はスクワット 1/${s.sets}` }];
  for (let i = 1; i <= s.sets; i++) {
    steps.push({ type: 'squat', reps: s.reps, title: `スクワット ${i}/${s.sets}`, sub: `${s.reps}回` });
    if (i < s.sets) {
      steps.push({ type: 'rest', dur: restSec(), title: '休憩', sub: `次：スクワット ${i + 1}/${s.sets}` });
    }
  }
  steps.push({ type: 'rest', dur: restBeforePlankSec(), title: '休憩', sub: '床に移動して姿勢を作る（次：プランク）' });
  steps.push({ type: 'plank', dur: s.plankSec, title: 'プランク', sub: `${s.plankSec}秒キープ` });
  return steps;
}
const isCountdown = (step) => step.type !== 'squat';

let run = null;      // 実行中のトレーニング
let timerId = null;

function cur() { return run.steps[run.idx]; }
function stepElapsedMs() { return Math.max(0, (run.pausedAt ?? Date.now()) - run.stepStart); }

function enterStep(idx, at) {
  run.idx = idx;
  run.stepStart = at;
  run.cueIdx = 0;
  run.enteredAt = Date.now();
}

function startTraining() {
  initAudio();
  startKeepAlive();
  const now = Date.now();
  run = {
    steps: buildSteps(),
    idx: 0,
    stepStart: now + WARMUP_MS, // 音の準備を待ってから準備カウントを始める
    cueIdx: 0,
    enteredAt: now,
    pausedAt: null,
    startedAt: new Date(now),
    squat: [],
    extra: new Date(now).getDay() === 0,
  };
  $('t-test-badge').hidden = !settings.testMode;
  lockScreen();
  show('screen-training');
  clearInterval(timerId);
  timerId = setInterval(tick, TICK_MS);
  tick();
}

// カウントダウンの合図：残り5〜1秒の「ピッ」と、準備・休憩の0秒の「ピーーー」
// （プランクの0秒は完了の音を鳴らすので、ここには入れない）
function cuesOf(step, stepStart) {
  const endAt = stepStart + step.dur * 1000;
  const cues = [];
  for (let s = Math.min(COUNTDOWN_SEC, step.dur); s >= 1; s--) cues.push({ at: endAt - s * 1000, kind: 'pip' });
  if (step.type !== 'plank') cues.push({ at: endAt, kind: 'end' });
  return cues;
}

// 鳴らす時刻が近づいた合図を、その時刻ちょうどに鳴るよう予約する
function scheduleCues(now) {
  const step = cur();
  if (!isCountdown(step)) return;
  const cues = cuesOf(step, run.stepStart);
  while (run.cueIdx < cues.length) {
    const c = cues[run.cueIdx];
    const wait = c.at - now;
    if (wait > CUE_LOOKAHEAD_MS) break;
    run.cueIdx++;
    if (wait < -300) continue; // 画面を離れていた間に過ぎた合図は鳴らさない
    signal(c.kind, Math.max(0, wait) / 1000);
  }
}

function tick() {
  if (!run) return;
  if (!run.pausedAt) {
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
    const w = st.dur ?? SQUAT_EST_SEC;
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
    label = '残り';
    final = num <= COUNTDOWN_SEC;
  } else {
    num = Math.floor(elapsed / 1000);
    label = '経過';
  }

  const phase = step.type === 'squat' || step.type === 'plank' ? 'work' : step.type;
  const screen = $('screen-training');
  if (screen.dataset.phase !== phase) {
    screen.dataset.phase = phase;
    setThemeColor(PHASE_COLORS[phase]);
  }

  $('t-title').textContent = step.title;
  $('t-sub').textContent = step.sub;
  $('t-label').textContent = paused ? '一時停止中' : label;
  $('t-num-val').textContent = num;
  $('t-num').classList.toggle('final', final && !paused);
  $('t-num').classList.toggle('paused', paused);
  $('t-bar').style.width = `${(progressRatio() * 100).toFixed(1)}%`;
  $('btn-pause').textContent = paused ? '再開' : '一時停止';

  let text;
  let style;
  let enabled = true;
  if (paused) { text = '再開'; style = 'light'; }
  else if (step.type === 'squat') { text = 'セット完了'; style = 'light'; }
  else if (step.type === 'rest') { text = '休憩をスキップ'; style = 'outline'; }
  else if (step.type === 'prep') { text = 'まもなくスタート'; style = 'ghost'; enabled = false; }
  else { text = 'そのままキープ！'; style = 'ghost'; enabled = false; }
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
  if (step.type === 'squat') {
    run.squat.push({ reps: step.reps, sec: Math.round((now - run.stepStart) / 1000) });
    enterStep(run.idx + 1, now);
  } else if (step.type === 'rest') {
    enterStep(run.idx + 1, now);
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
    plank: { sec: plankSec },
    extra: run.extra,
  };
}

function abortTraining() {
  if (!run) return;
  tick();
  if (!run) return; // 離れている間に終わっていた
  if (!confirm('トレーニングを中止しますか？\nここまでの分は「途中」として記録されます。')) return;
  tick();
  if (!run) return;
  const rec = buildRecord('partial', Date.now());
  if (rec.squat.length > 0 || rec.plank.sec > 0) saveRecord(rec); // 何もしていなければ残さない
  stopRun();
  show('screen-home');
}

function finish(endAt) {
  const record = buildRecord('done', endAt);
  const before = loadRecords()[record.date];
  const firstDoneToday = !(before && before.status === 'done'); // 同じ日の2回目ではお祝いしない
  saveRecord(record);
  const totalSec = Math.round((endAt - run.startedAt.getTime()) / 1000);
  stopRun();
  const hist = renderDone(record, totalSec);
  show('screen-done');
  setThemeColor(PHASE_COLORS.done);

  const days = hist.current;
  const isMilestone = settings.milestones.includes(days);
  // 自己ベスト更新：これまでの最高（3日以上）を初めて超えた日だけ
  const isNewBest = hist.pastBest >= 3 && days === hist.pastBest + 1;
  if (firstDoneToday && (isMilestone || isNewBest)) {
    celebrate(days, { milestone: isMilestone, newBest: isNewBest, pastBest: hist.pastBest });
  } else {
    signal('done');
  }
}

function renderDone(record, totalSec) {
  const records = loadRecords();
  const hist = streakHistory(records);
  $('done-time').textContent = fmtDuration(totalSec);
  $('done-extra').hidden = !record.extra;
  $('done-detail').innerHTML =
    record.squat.map((x, i) => `<li><span>スクワット ${i + 1}セット目</span><span>${x.reps}回・${x.sec}秒</span></li>`).join('') +
    `<li><span>プランク</span><span>${record.plank.sec}秒</span></li>`;
  $('done-week').innerHTML = weekDotsHTML(records);
  $('done-streak').textContent = hist.current;
  setNextGoal($('done-next'), hist.current);
  setBestLine($('done-best'), hist);
  return hist;
}

/* =========================================================
   お祝い（メダル＋紙吹雪＋ファンファーレ）
   連続日数のお祝いの日、または自己ベストを更新した日に出す
   ========================================================= */
let confettiId = null;

function celebrate(days, { milestone = true, newBest = false, pastBest = 0 } = {}) {
  const medal = medalOf(days);
  const big = milestone && days >= 30;
  const card = $('cel-card');
  card.className = `cel-card ${milestone ? medal.cls : 'best'}`;

  $('cel-kicker').textContent = milestone ? 'おめでとう！' : '自己ベスト更新！';
  $('cel-medal').innerHTML = medalHTML(days, milestone ? '' : 'best');
  $('cel-days').textContent = days;
  $('cel-tag').textContent = milestone ? `${medal.name}メダル獲得` : `これまでの最高 ${pastBest}日を超えました`;
  $('cel-msg').textContent = milestone
    ? (newBest ? `自己ベストも更新！\n${medal.msg}` : medal.msg)
    : '記録を塗り替えました。この調子で！';

  const t = calcTotals(loadRecords());
  $('cel-totals').innerHTML =
    `<div><b>${t.reps.toLocaleString('ja-JP')}回</b><small>スクワット</small></div>` +
    `<div><b>${fmtPlankTotal(t.plankSec)}</b><small>プランク</small></div>` +
    `<div><b>${t.days}日</b><small>実施日数</small></div>`;

  const next = nextMilestone(days);
  $('cel-next').textContent = next
    ? `次のメダル：${next}日連続（あと${next - days}日）`
    : '設定したメダルをすべて集めました！';

  $('celebrate').hidden = false;
  signal(big ? 'grand' : 'milestone');
  startConfetti(milestone ? medal.cls : 'best');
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
};

function startConfetti(kind = 'bronze') {
  stopConfetti();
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

// 記録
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
$('set-test').addEventListener('change', (e) => { settings.testMode = e.target.checked; saveSettings(); });
$('btn-try-signal').addEventListener('click', () => {
  initAudio();
  signal('end');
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
  const list = settings.milestones.length ? settings.milestones : [7];
  celebrate(list[previewIdx % list.length]);
  previewIdx++;
});
$('cel-close').addEventListener('click', closeCelebration);

$('btn-export').addEventListener('click', exportBackup);
$('btn-import').addEventListener('click', () => $('import-file').click());
$('import-file').addEventListener('change', (e) => {
  const file = e.target.files[0];
  e.target.value = '';
  if (file) importBackup(file);
});
$('btn-clear').addEventListener('click', () => {
  if (!confirm('すべての記録を消します。元に戻せません。\n（先に「記録を書き出す」でバックアップできます）\nよろしいですか？')) return;
  localStorage.removeItem(RECORDS_KEY);
  alert('記録を消しました。');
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

show('screen-home');

// オフラインでも起動できるようにする（ステップ6）
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}
