// กติกาของเกมล้วนๆ ไม่ยุ่งกับภาพ จึงทดสอบแยกได้
(function (root) {
  const STATS = [
    ['power', 'แรงตี'], ['speed', 'ความเร็ว'], ['stamina', 'ความอึด'], ['tough', 'หนังเหนียว'], ['skill', 'ชั้นเชิง']];
  const SLOTS = ['เช้า', 'บ่าย', 'เย็น'];
  const START = {
    0: { style: 'ตีแม่น ชั้นเชิงดี', power: 20, speed: 20, stamina: 20, tough: 18, skill: 28 },
    1: { style: 'ตีหนัก หนังเหนียว', power: 28, speed: 16, stamina: 20, tough: 24, skill: 18 },
    2: { style: 'ว่องไว อึด', power: 18, speed: 28, stamina: 24, tough: 16, skill: 20 }
  };
  const TRAIN = [
    { id: 'run', name: 'วิ่งสุ่ม', gain: { stamina: 4.6, speed: 2.6 }, energy: 16, full: 10, hurt: 1 },
    { id: 'jump', name: 'บินหลุม', gain: { power: 4.6, stamina: 2.2 }, energy: 20, full: 11, hurt: 3 },
    { id: 'target', name: 'ล่อเป้า', gain: { speed: 4.4, skill: 2.6 }, energy: 16, full: 9, hurt: 2 },
    { id: 'spar', name: 'ลงนวม', gain: { skill: 4.8, power: 2.6 }, energy: 22, full: 12, hurt: 9 },
    { id: 'sun', name: 'กราดแดด', gain: { tough: 5 }, energy: 10, full: 7, hurt: 0 }
  ];
  const CARE = [
    { id: 'feed', name: 'ให้ข้าวเปลือก', cost: 10, free: true, full: 35 },
    { id: 'egg', name: 'ข้าวคลุกไข่', cost: 35, free: true, full: 30, energy: 22, daily: true },
    { id: 'forage', name: 'ปล่อยคุ้ยหากิน', full: 28, mood: 8 },
    { id: 'bath', name: 'อาบน้ำ ลงขมิ้น', hurt: -32, mood: 6 },
    { id: 'rest', name: 'เข้าสุ่มพัก', energy: 42, hurt: -10 }
  ];
  // look คือลำดับสีใน PALETTES ของ world.js
  const foe = (name, place, look, prize, style, power, speed, stamina, tough, skill) =>
    ({ name, place, look, prize, style, power, speed, stamina, tough, skill });
  const FOES = [
    foe('ไอ้แดงท้ายทุ่ง', 'ลานบ้านลุงข้างนา', 3, 50, 'ใจร้อน บุกอย่างเดียว', 24, 20, 18, 18, 16),
    foe('เจ้ามะขามเปรี้ยว', 'ซุ้มท้ายหมู่บ้าน', 1, 70, 'ตีหนักแต่ช้า', 36, 22, 28, 32, 24),
    foe('เทาเมฆฝน', 'สนามตำบล', 4, 100, 'วิ่งล่อแล้วย้อนตี', 34, 46, 40, 30, 38),
    foe('นิลลุ่มน้ำ', 'สนามอำเภอ', 5, 140, 'อึด ตีไม่หยุด', 46, 44, 58, 48, 44),
    foe('ลายพาดกลอน', 'งานวัดประจำปี', 6, 190, 'เชิงมัด เข้าวงใน', 54, 54, 54, 54, 66),
    foe('ขุนทองแดง', 'สนามจังหวัด', 7, 260, 'แข้งหนัก หนังเหนียว', 76, 56, 64, 74, 60),
    foe('พรายสายลม', 'ชิงแชมป์ภาค', 2, 340, 'ไวจนมองไม่ทัน', 68, 90, 76, 62, 80),
    foe('จ้าวสังเวียน', 'ชิงแชมป์ประเทศ', 0, 600, 'ครบเครื่องทุกเชิง', 87, 85, 86, 84, 90)
  ];
  const EVENTS = [
    { text: 'เมื่อคืนฝนตก ดินเย็น ไก่นอนหลับสบาย', energy: 12 },
    { text: 'ไก่ข้างบ้านขันแข่งทั้งคืน เจ้าของเราไม่ยอมแพ้', mood: 12, energy: -8 },
    { text: 'ลุงข้างบ้านแบ่งข้าวเปลือกมาให้', full: 20 },
    { text: 'เด็กในหมู่บ้านมามุงดูไก่ ใจสู้ขึ้นมาเลย', mood: 10 },
    { text: 'ช่วยงานวัด ได้ค่าขนมมานิดหน่อย', coins: 25 },
    { text: 'อากาศร้อนอบอ้าว ไก่หอบเล็กน้อย', energy: -10 },
    { text: 'เจอปลวกจอมใหญ่ท้ายสวน ไก่จิกเพลิน', full: 15, mood: 6 }
  ];
  const MOVES = ['จิกบ่าสาดแข้ง', 'เท้าบ่าตีตัว', 'มัดปีกตีเข้าใน', 'ขี่คอกดหัว', 'โยกหลบแล้วย้อนตี', 'กระโดดตีแข้งเปล่า'];
  const ROUNDS = 3, BEATS = 12;

  const clamp = (v, lo = 0, hi = 100) => Math.min(hi, Math.max(lo, v));

  function create(breed, name, bonus) {
    const s = { v: 1, breed, name, day: 1, slot: 0, coins: 60, full: 70, energy: 90, mood: 60, hurt: 0,
      ladder: 0, wins: 0, losses: 0, champ: false, eggDay: 0, gen: bonus ? bonus.gen + 1 : 1, stats: {} };
    for (const [k] of STATS) s.stats[k] = START[breed][k] + (bonus ? Math.min(14, Math.round(bonus.stats[k] * .14)) : 0);
    return s;
  }

  // ความพร้อมของวันนี้ คูณเข้ากับค่าพลังทุกตัวตอนลงสังเวียน
  function condition(s) {
    return (s.full < 30 ? .86 : 1) * (.76 + .24 * Math.min(1, s.energy / 70)) * (1 - .35 * s.hurt / 100) * (.9 + .18 * s.mood / 100);
  }

  function shift(s, d) {
    for (const k of ['full', 'energy', 'mood', 'hurt']) if (d[k]) s[k] = clamp(s[k] + d[k]);
    if (d.coins) s.coins = Math.max(0, s.coins + d.coins);
  }

  // หมดหนึ่งช่วงเวลา ครบสามช่วงขึ้นวันใหม่ คืนข้อความข่าวของวันใหม่ (ถ้ามี)
  function pass(s, rnd = Math.random) {
    if (++s.slot < SLOTS.length) return null;
    s.slot = 0; s.day++;
    shift(s, { energy: 34, full: -20, hurt: -7, mood: s.mood > 60 ? -4 : 4 });
    if (rnd() > .55) return null;
    const e = EVENTS[Math.floor(rnd() * EVENTS.length)];
    shift(s, e);
    return e.text;
  }

  function whyNotCare(s, c) {
    if (c.cost && s.coins < c.cost) return 'เหรียญไม่พอ ลองปล่อยคุ้ยหากินก่อน';
    if (c.free && s.full > 88) return 'อิ่มแปล้แล้ว กินไม่ลง';
    if (c.daily && s.eggDay === s.day) return 'วันนี้กินไข่ไปแล้ว';
    return '';
  }
  function care(s, c, rnd) {
    shift(s, c);
    if (c.cost) s.coins -= c.cost;
    if (c.daily) s.eggDay = s.day;
    return c.free ? null : pass(s, rnd);
  }

  function whyNotTrain(s, t) {
    if (s.energy < t.energy) return 'หมดแรงแล้ว ให้พักก่อน';
    if (s.full < 15) return 'หิวเกินไป ให้กินก่อน';
    if (s.hurt > 70) return 'บอบช้ำมาก อาบน้ำลงขมิ้นก่อน';
    return '';
  }
  // quality: 0.8 พลาดจังหวะ, 1.1 ได้จังหวะ, 1.5 เป๊ะ
  function train(s, t, quality, rnd) {
    const got = {}, ready = (.7 + .3 * s.mood / 100) * (1 - s.hurt / 260);
    for (const k in t.gain) {
      const g = t.gain[k] * quality * ready * (1 - s.stats[k] / 118);
      const now = Math.min(100, s.stats[k] + Math.max(.2, g));
      got[k] = now - s.stats[k];
      s.stats[k] = now;
    }
    shift(s, { energy: -t.energy, full: -t.full, hurt: t.hurt });
    return { got, news: pass(s, rnd) };
  }

  function whyNotFight(s) {
    if (s.hurt > 60) return 'ไก่บอบช้ำอยู่ รักษาก่อนค่อยลงสังเวียน';
    if (s.energy < 30) return 'ไก่ไม่มีแรง ให้พักก่อน';
    if (s.full < 15) return 'ไก่หิว ให้กินก่อน';
    return '';
  }

  // ไก่สู้เองทั้งหมด next() คืนเหตุการณ์ทีละจังหวะ
  function fight(s, foe, rnd = Math.random) {
    const c = condition(s), mine = {}, his = {};
    for (const [k] of STATS) { mine[k] = s.stats[k] * c; his[k] = foe[k]; }
    const F = [{ ...mine, hp: 100, air: 100, pep: 1, landed: 0 }, { ...his, hp: 100, air: 100, pep: 1, landed: 0 }];
    const f = { F, round: 1, beat: 0, over: null };
    const live = i => .6 + .4 * F[i].air / 100;
    f.next = () => {
      const lead = clamp(.5 + (F[0].speed * live(0) - F[1].speed * live(1)) / 170, .2, .8);
      const by = rnd() < lead ? 0 : 1, A = F[by], D = F[1 - by];
      const chance = clamp(.6 + (A.skill * live(by) - (D.speed + D.skill) / 2 * live(1 - by)) / 170, .28, .88);
      const hit = rnd() < chance, crit = hit && rnd() < .06 + A.skill / 700;
      let dmg = 0;
      if (hit) {
        dmg = 10.5 * (.6 + A.power * .011) / (.7 + D.tough * .009) * live(by) * A.pep * (.75 + rnd() * .5) * (crit ? 1.7 : 1);
        D.hp = Math.max(0, D.hp - dmg);
        A.landed++;
      }
      A.air = Math.max(0, A.air - (6.4 - A.stamina * .035));
      D.air = Math.max(0, D.air - (3.8 - D.stamina * .02));
      f.beat++;
      const e = { by, hit, crit, dmg, move: MOVES[Math.floor(rnd() * MOVES.length)], end: null };
      if (D.hp <= 0) { f.over = { winner: by, how: 'yield' }; e.end = 'fight'; }
      else if (f.beat >= BEATS) {
        if (f.round >= ROUNDS) {
          const score = i => F[i].hp + F[i].landed * 1.5;
          f.over = { winner: score(0) >= score(1) ? 0 : 1, how: 'points' };
          e.end = 'fight';
        } else e.end = 'round';
      }
      return e;
    };
    // พักให้น้ำระหว่างอัน
    f.rest = choice => {
      for (const x of F) { x.air = Math.min(100, x.air + 28); x.hp = Math.min(100, x.hp + 3); x.pep = 1; }
      if (choice === 'water') F[0].air = Math.min(100, F[0].air + 26);
      if (choice === 'press') F[0].hp = Math.min(100, F[0].hp + 11);
      if (choice === 'cheer') F[0].pep = 1.16;
      const h = F[1];
      if (h.air < 50) h.air += 16; else h.hp = Math.min(100, h.hp + 6);
      f.round++; f.beat = 0;
    };
    return f;
  }

  function settle(s, index, f, rnd) {
    const foe = FOES[index], won = f.over.winner === 0, first = index === s.ladder, up = {};
    const coins = won ? (first ? foe.prize : Math.round(foe.prize / 3)) : 10;
    for (const [k] of STATS) {
      const g = (won ? 1.6 : 1.1) * (first ? 1 : .5) * (1 - s.stats[k] / 118);
      up[k] = g; s.stats[k] = Math.min(100, s.stats[k] + g);
    }
    won ? s.wins++ : s.losses++;
    let crowned = false;
    if (won && first) { s.ladder++; if (s.ladder >= FOES.length && !s.champ) crowned = s.champ = true; }
    shift(s, { coins, energy: -34, full: -16, hurt: Math.round((100 - f.F[0].hp) * .32), mood: won ? 16 : -12 });
    return { won, coins, up, crowned, news: pass(s, rnd) };
  }

  // กันข้อมูลบันทึกเสีย: คืน null ถ้าใช้ไม่ได้
  function revive(d) {
    if (!d || d.v !== 1 || !START[d.breed] || !d.stats) return null;
    const s = create(d.breed, String(d.name || 'ไก่').slice(0, 16));
    for (const k of ['day', 'slot', 'coins', 'full', 'energy', 'mood', 'hurt', 'ladder', 'wins', 'losses', 'eggDay', 'gen'])
      if (Number.isFinite(d[k])) s[k] = d[k];
    s.slot = clamp(Math.floor(s.slot), 0, 2); s.ladder = clamp(Math.floor(s.ladder), 0, FOES.length);
    s.champ = !!d.champ;
    for (const [k] of STATS) if (Number.isFinite(d.stats[k])) s.stats[k] = clamp(d.stats[k]);
    return s;
  }

  root.Kai = { STATS, SLOTS, START, TRAIN, CARE, FOES, ROUNDS, create, condition, care, train, fight, settle, revive, whyNotCare, whyNotTrain, whyNotFight };
})(typeof window === 'undefined' ? module.exports : window);
