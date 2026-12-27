// หน้าจอเกม: วันต่อวันที่บ้าน จนถึงสังเวียน
(function () {
const K = window.Kai, W = window.World, $ = id => document.getElementById(id);
const panel = $('panel'), KEY = 'kaichon-save-v1';
let s = null, tab = 'care', news = '', busy = false, view = 'boot', draft = { breed: 0, name: '' }, bonus = null;

const wait = ms => new Promise(r => setTimeout(r, ms));
// สร้างชิ้นหน้าจอ ข้อความทั้งหมดใส่ผ่าน textContent
function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const k in props) k in e ? e[k] = props[k] : e.setAttribute(k, props[k]);
  e.append(...kids.filter(x => x !== null && x !== undefined && x !== false));
  return e;
}
const btn = (id, text, note, onclick, className = '') => el('button', { id, type: 'button', onclick, className }, text, note ? el('small', {}, note) : null);
const bar = (value, color) => { const u = el('u'); u.style.width = value + '%'; if (color) u.style.background = color; return el('i', { className: 'bar' }, u); };
const show = (...kids) => { panel.replaceChildren(...kids.filter(Boolean)); panel.scrollTop = 0; };
function pop(text) {
  const p = $('pop');
  p.textContent = text; p.classList.remove('on'); void p.offsetWidth; p.classList.add('on');
  clearTimeout(pop.t); pop.t = setTimeout(() => p.classList.remove('on'), 900);
}

// ---------- บันทึก: เก็บในเครื่องทันที และเก็บในบัญชีเมื่อเปิดผ่าน Claude ----------
const Save = {
  doc: null, ready: false, writing: false, again: false,
  local() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } },
  put() {
    if (!s) return;
    s.rev = (s.rev || 0) + 1;
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* บางเครื่องปิดไว้ */ }
    this.push();
  },
  async push() {
    if (!this.doc || !this.ready || !s) return;
    if (this.writing) { this.again = true; return; }
    this.writing = true;
    try { await this.doc.set(JSON.parse(JSON.stringify(s))); } catch (e) { /* รอบหน้าค่อยลองใหม่ */ }
    this.writing = false;
    if (this.again) { this.again = false; this.push(); }
  },
  async connect() {
    try {
      const claude = window.claude;
      if (!claude?.use) return;
      const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
      const id = db && user && await user.id();
      if (!id) return;
      this.doc = db.doc('data/users/' + id + '/save');
      const snap = await this.doc.get();
      if (!snap.exists && snap.metadata?.fromCache) return;
      const far = snap.exists ? snap.data() : null;
      // ใช้อันที่เล่นไปไกลกว่า และไม่สลับข้อมูลกลางไฟต์หรือกลางซ้อม
      while (busy) await wait(400);
      this.ready = true;
      const good = K.revive(far);
      if (good && (far.rev || 0) > (s?.rev || 0)) { s = good; s.rev = far.rev; news = 'โหลดไก่ที่เลี้ยงไว้แล้ว'; home(); }
      else this.push();
    } catch (e) { /* ใช้ข้อมูลในเครื่องต่อไป */ }
  }
};

// ---------- เลือกไก่ ----------
function choose() {
  view = 'choose'; $('top').hidden = true; $('duel').hidden = true;
  W.place('home'); W.light(0); W.dress(draft.breed);
  const list = el('div', { className: 'three', role: 'group', ariaLabel: 'เลือกไก่' });
  const about = el('p', { className: 'say' });
  const tell = () => { const b = K.START[draft.breed]; about.textContent = W.palettes[draft.breed].about + ' นิสัย' + b.style; };
  for (let k = 0; k < 3; k++) {
    const b = btn('breed-' + k, W.palettes[k].name, '', () => {
      draft.breed = k; W.dress(k); tell();
      [...list.children].forEach((e, j) => e.setAttribute('aria-pressed', j === k));
    });
    b.setAttribute('aria-pressed', k === draft.breed);
    list.append(b);
  }
  tell();
  const name = el('input', { id: 'name', maxLength: 16, placeholder: 'เช่น เจ้าทองคำ', autocomplete: 'off', value: draft.name });
  name.oninput = () => { draft.name = name.value; };
  const form = el('form', { onsubmit: e => {
    e.preventDefault();
    const rev = s?.rev || 0;
    s = K.create(draft.breed, draft.name.trim() || 'เจ้าทองคำ', bonus);
    s.rev = rev; bonus = null; draft.name = ''; tab = 'care';
    news = 'รับไก่เข้าซุ้มแล้ว ให้ข้าวให้อิ่ม แล้วเริ่มซ้อมได้เลย';
    Save.put(); home();
  } }, el('label', { htmlFor: 'name' }, 'ตั้งชื่อไก่'), name, el('div', { className: 'row' }, el('button', { id: 'begin', className: 'main' }, 'รับไก่ตัวนี้เข้าซุ้ม')));
  show(el('h2', {}, bonus ? 'เลือกลูกไก่รุ่นที่ ' + (bonus.gen + 1) : 'เลือกไก่คู่ใจ'), about, list, form);
}

// ---------- ที่บ้าน ----------
const NAMES = Object.fromEntries(K.STATS);
const COND = [['full', 'อิ่ม', 'var(--rice)'], ['energy', 'แรง', 'var(--gold)'], ['mood', 'ใจสู้', 'var(--sky)'], ['hurt', 'บอบช้ำ', 'var(--red)']];
const TABS = [['care', 'ดูแล'], ['train', 'ซ้อม'], ['stats', 'ค่าพลัง'], ['ring', 'สังเวียน']];

function heading() {
  $('top').hidden = false; $('duel').hidden = true;
  $('who').textContent = s.name;
  $('when').textContent = 'วันที่ ' + s.day + ' ช่วง' + K.SLOTS[s.slot];
  $('coins').textContent = Math.round(s.coins) + ' เหรียญ';
}
function home() {
  view = 'home'; busy = false;
  W.dress(s.breed); W.place('home'); W.light(s.slot);
  draw();
}
function draw() {
  heading();
  const meters = el('div', { className: 'meters' }, ...COND.map(([k, label, color]) => el('div', {}, label + ' ' + Math.round(s[k]), bar(s[k], color))));
  const tabs = el('div', { className: 'tabs', role: 'tablist' }, ...TABS.map(([id, label]) => {
    const b = btn('tab-' + id, label, '', () => { tab = id; news = ''; draw(); $('tab-' + id).focus({ preventScroll: true }); });
    b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', id === tab);
    return b;
  }));
  const say = el('p', { className: 'say', id: 'say', role: 'status' }, news || hint());
  show(meters, tabs, say, { care: careTab, train: trainTab, stats: statsTab, ring: ringTab }[tab]());
}
function hint() {
  if (tab === 'care') return s.full < 30 ? 'ไก่เริ่มหิวแล้ว' : s.hurt > 45 ? 'ไก่บอบช้ำ อาบน้ำลงขมิ้นช่วยได้' : s.energy < 30 ? 'ไก่เพลีย เข้าสุ่มพักสักหน่อย' : 'ให้อาหารไม่เสียเวลา อย่างอื่นใช้หนึ่งช่วงเวลา';
  if (tab === 'train') return 'กดให้เข็มอยู่กลางแถบทอง ยิ่งแม่นยิ่งเก่งเร็ว';
  if (tab === 'ring') return s.champ ? 'แชมป์ประเทศแล้ว ท้าใครซ้ำก็ได้' : 'ไก่จะสู้เองตามค่าพลังและความพร้อมวันนี้';
  return 'ชนะ ' + s.wins + ' แพ้ ' + s.losses + (s.gen > 1 ? ' ไก่รุ่นที่ ' + s.gen : '');
}
const refuse = why => { news = why; draw(); };

function careNote(c) {
  const out = [];
  for (const [k, label] of COND) if (c[k]) out.push(label + (c[k] > 0 ? ' +' : ' −') + Math.abs(c[k]));
  return out.join(' ') + (c.cost ? ' (' + c.cost + ' เหรียญ)' : '');
}
function careTab() {
  return el('div', { className: 'grid' }, ...K.CARE.map(c => {
    const why = K.whyNotCare(s, c);
    return btn('care-' + c.id, c.name, careNote(c), () => why ? refuse(why) : doCare(c), why ? 'off' : '');
  }));
}
async function doCare(c) {
  if (busy) return;
  busy = true; lock();
  $('say').textContent = { feed: 'กินใหญ่เลย', egg: 'ข้าวคลุกไข่ ของโปรด', forage: 'คุ้ยดินหาแมลงเพลิน', bath: 'สะบัดน้ำกระจาย', rest: 'หลับปุ๋ยอยู่ในสุ่ม' }[c.id];
  W.act(c.id); await wait(2500); W.act(null);
  news = K.care(s, c) || c.name + 'เรียบร้อย';
  Save.put(); W.light(s.slot); busy = false; draw();
}
const lock = () => panel.querySelectorAll('button').forEach(b => { b.disabled = true; b.classList.add('off'); });

function trainTab() {
  return el('div', { className: 'grid' }, ...K.TRAIN.map(t => {
    const why = K.whyNotTrain(s, t);
    return btn('train-' + t.id, t.name, Object.keys(t.gain).map(k => NAMES[k]).join(' ') + ' ใช้แรง ' + t.energy, () => why ? refuse(why) : doTrain(t), why ? 'off' : '');
  }));
}
function doTrain(t) {
  if (busy) return;
  busy = true; W.act(t.id);
  const needle = el('div', { id: 'needle' }), t0 = performance.now(), period = 1500;
  let at = 0, done = false;
  const hit = btn('hit', 'จังหวะนี้!', '', () => finish(), 'main wide');
  show(el('h2', {}, t.name), el('p', { className: 'say', id: 'say', role: 'status' }, 'กดตอนเข็มอยู่กลางแถบทอง'), el('div', { id: 'meter', ariaHidden: 'true' }, needle), hit);
  hit.focus({ preventScroll: true });
  (function tick(now) {
    if (done) return;
    const p = Math.max(0, now - t0) / period % 2;
    at = p < 1 ? p : 2 - p;
    needle.style.left = at * 100 + '%';
    if (now - t0 > 9000) finish(true); else requestAnimationFrame(tick);
  })(t0);
  async function finish(late) {
    if (done) return;
    done = true; hit.disabled = true;
    const off = Math.abs(at - .5), q = late || off > .22 ? .8 : off > .09 ? 1.1 : 1.5;
    pop(q > 1.4 ? 'เป๊ะ!' : q > 1 ? 'ได้จังหวะ' : 'หลุดจังหวะ');
    await wait(1300);
    W.act(null);
    const r = K.train(s, t, q);
    news = Object.entries(r.got).map(([k, g]) => NAMES[k] + ' +' + g.toFixed(1)).join('  ') + (r.news ? '  ' + r.news : '');
    Save.put(); W.light(s.slot); busy = false; draw();
  }
}

function statRows(mark) {
  return K.STATS.map(([k, label]) => {
    const b = bar(s.stats[k]);
    if (mark) { const m = el('s'); m.style.left = 'calc(' + mark[k] + '% - 1px)'; b.append(m); }
    return el('div', { className: 'stat' }, el('span', {}, label), b, el('span', {}, String(Math.round(s.stats[k]))));
  });
}
function statsTab() {
  const out = el('div', {}, ...statRows(), el('p', { className: 'soft' }, 'ความพร้อมวันนี้ ' + Math.min(100, Math.round(K.condition(s) * 100)) + '% ถ้าอิ่ม มีแรง และไม่บอบช้ำ ค่าพลังจะออกเต็มที่'));
  let sure = false;
  const again = btn('again', s.champ ? 'ปลดเป็นพ่อพันธุ์ เริ่มรุ่นลูก' : 'เริ่มไก่ตัวใหม่', s.champ ? 'ลูกไก่ได้ค่าพลังติดตัวจากพ่อ' : 'ไก่ตัวนี้จะหายไป', () => {
    if (!sure) { sure = true; again.firstChild.textContent = 'แน่ใจนะ แตะอีกครั้งเพื่อยืนยัน'; return; }
    bonus = s.champ ? { gen: s.gen, stats: { ...s.stats } } : null;
    draft = { breed: s.breed, name: '' };
    choose();
  }, 'wide');
  out.append(again);
  return out;
}

function ringTab() {
  const out = el('div'), why = K.whyNotFight(s), next = K.FOES[s.ladder];
  if (next) {
    out.append(el('h2', {}, next.name), el('p', { className: 'soft' }, next.place + ' ' + next.style + ' รางวัล ' + next.prize + ' เหรียญ'),
      ...statRows(next), el('p', { className: 'soft' }, 'ขีดขาวคือค่าพลังของคู่ต่อสู้'),
      btn('fight', 'ลงสังเวียน', why || 'ความพร้อมวันนี้ ' + Math.min(100, Math.round(K.condition(s) * 100)) + '%', () => why ? refuse(why) : fight(s.ladder), 'main wide' + (why ? ' off' : '')));
  }
  K.FOES.slice(0, s.ladder).map((f, i) => [f, i]).reverse().forEach(([f, i]) => out.append(el('div', { className: 'rung' },
    el('span', {}, f.name, el('small', { className: 'soft' }, ' ชนะแล้ว รางวัลซ้ำ ' + Math.round(f.prize / 3))),
    btn('re-' + i, 'ท้าซ้ำ', '', () => why ? refuse(why) : fight(i), why ? 'off' : ''))));
  return out;
}

// ---------- สังเวียน ----------
let pace = 1, hurry = false;
async function fight(index) {
  if (busy) return;
  busy = true; view = 'fight'; hurry = false;
  const foe = K.FOES[index], f = K.fight(s, foe);
  W.enterRing(foe.look);
  $('top').hidden = true; $('duel').hidden = false;
  $('nameA').textContent = s.name; $('nameB').textContent = foe.name;
  const bars = () => ['A', 'B'].forEach((k, i) => { $('hp' + k).style.width = f.F[i].hp + '%'; $('air' + k).style.width = f.F[i].air + '%'; });
  bars();
  const names = [s.name, foe.name];
  let log;
  const controls = () => {
    log = el('p', { id: 'log' }, 'แถบแดงคือใจสู้ แถบฟ้าคือแรง');
    const quick = btn('pace', pace > 1 ? 'ความเร็ว 2 เท่า' : 'ความเร็วปกติ', '', () => { pace = pace > 1 ? 1 : 2; quick.firstChild.textContent = pace > 1 ? 'ความเร็ว 2 เท่า' : 'ความเร็วปกติ'; });
    show(el('h2', {}, foe.place), log, el('div', { className: 'row' }, quick, btn('skip', 'ข้ามไปจบอัน', '', () => { hurry = true; W.cut(); })));
  };
  controls();
  $('round').textContent = 'อัน 1'; pop('อันที่ 1');
  await wait(1100);
  for (;;) {
    const e = f.next();
    if (!hurry) await W.beat(e, 1.15 / pace, () => {
      bars();
      if (e.crit) pop('เข้าจังๆ!'); else if (e.hit) pop('−' + Math.round(e.dmg));
      log.textContent = names[e.by] + ' ' + e.move + (e.crit ? ' เข้าเต็มแข้ง!' : e.hit ? ' เข้าเป้า' : ' แต่' + names[1 - e.by] + 'หลบทัน');
    });
    if (e.end === 'round') {
      hurry = false; bars();
      await breather(f, foe);
      bars(); controls();
      $('round').textContent = 'อัน ' + f.round; pop('อันที่ ' + f.round);
      await wait(900);
    }
    if (e.end === 'fight') break;
  }
  bars();
  W.finish(f.over.winner);
  pop(f.over.winner === 0 ? 'ชนะ!' : 'แพ้');
  const r = K.settle(s, index, f);
  Save.put();
  result(r, f, foe);
}
const breather = (f, foe) => new Promise(done => {
  const pick = c => () => { f.rest(c); done(); };
  const mine = f.F[0], his = f.F[1];
  show(el('h2', {}, 'พักให้น้ำ'), el('p', {}, s.name + ' ใจสู้ ' + Math.round(mine.hp) + ' แรง ' + Math.round(mine.air) + '  ส่วน' + foe.name + ' ใจสู้ ' + Math.round(his.hp) + ' แรง ' + Math.round(his.air)),
    el('div', { className: 'three' }, btn('water', 'ให้น้ำ', 'คืนแรงมากขึ้น', pick('water')), btn('press', 'ประคบ', 'คืนใจสู้', pick('press')), btn('cheer', 'ปลุกใจ', 'อันหน้าตีหนักขึ้น', pick('cheer'))));
});
function result(r, f, foe) {
  const how = f.over.how === 'yield' ? (r.won ? foe.name + 'ถอยหนีก่อน' : s.name + 'ถอยออกมาก่อน') : 'ครบสามอัน กรรมการตัดสินคะแนน';
  show(el('h2', {}, r.crowned ? 'แชมป์ประเทศ!' : r.won ? s.name + 'ชนะ' : s.name + 'แพ้'),
    el('p', {}, r.crowned ? how + ' ' + s.name + 'ขึ้นเป็นจ้าวสังเวียนตัวใหม่ ปลดเป็นพ่อพันธุ์เพื่อเริ่มรุ่นลูกได้ในหน้าค่าพลัง' : how + (r.won ? '' : ' พักให้หาย ซ้อมเพิ่ม แล้วกลับมาแก้มือ')),
    el('p', { className: 'soft' }, 'ได้ ' + r.coins + ' เหรียญ และประสบการณ์เพิ่มค่าพลังทุกด้านเล็กน้อย'),
    btn('back', 'พาไก่กลับบ้าน', '', () => { news = r.news || (s.hurt > 35 ? 'กลับถึงบ้านแล้ว อาบน้ำลงขมิ้นให้ไก่หน่อย' : 'กลับถึงบ้านแล้ว'); tab = 'care'; home(); }, 'main wide'));
}

// ---------- เริ่ม ----------
function start(kept) {
  if (!window.THREE || !W.start($('stage'), $('view'))) { $('fail').hidden = false; show(); return; }
  if (kept?.draft) draft = kept.draft;
  const d = Save.local(); s = K.revive(d);
  if (s) { s.rev = d.rev || 0; news = 'กลับมาแล้ว ' + s.name + 'รออยู่'; home(); } else choose();
  Save.connect();
}
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ draft }));
hot?.ready ? hot.ready(start) : start(hot?.data);
})();
