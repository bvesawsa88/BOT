/* การ์ด BT08-BT10 ที่เคยค้าง partial */
const fs = require('fs');
const path = require('path');
const BoT = require('../js/engine.js');
const cards = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/cards.json'), 'utf8'));
BoT.loadEffects(JSON.parse(fs.readFileSync(path.join(__dirname, '../data/effects-all.json'), 'utf8')));

const byCode = code => cards.find(c => c.code === code && c.image === code + '.png') || cards.find(c => c.code === code);
let passed = 0;
const failures = [];
function ok(cond, msg) { if (cond) passed++; else { failures.push(msg); console.error('FAIL', msg); } }
function fresh(extra) {
  const zones = { land: [] };
  ['A', 'B'].forEach(p => ['deck', 'hand', 'avatar', 'magic', 'construct', 'hell', 'dark', 'life'].forEach(z => { zones[p + '.' + z] = []; }));
  return Object.assign({
    inst: {}, zones, phase: 'Main', active: 'A', turn: 3, turnSeq: 3, strict: true, firstPlayer: 'A', fpDrawn: true,
    buffs: [], pending: null, prompts: [], scheduled: [], chain: [], magicUsed: { A: {}, B: {} }, log: [],
    mulliganDone: { A: true, B: true }, awaitBattleStart: false, _tokSeq: 0, _mainPhaseSeq: 3, mainCount: { A: 2, B: 2 }
  }, extra || {});
}
function put(st, zone, code, extra) {
  const c = byCode(code);
  if (!c) throw new Error('missing ' + code);
  const k = 't' + (Object.keys(st.inst).length + 1);
  st.inst[k] = {
    id: k, code: c.code, name: c.name, type: c.type, subtype: c.subtype || '', symbol: c.symbol || '', color: c.color || '',
    gemColor: c.gemColor || '', cost: c.cost, gem: c.gem, power: c.power, effect: c.effect || '', ex: c.ex || '',
    img: '', faceUp: true, tapped: false, counters: 0, attachedTo: null
  };
  if (extra) Object.assign(st.inst[k], extra);
  st.zones[zone].push(k);
  return k;
}
const vanilla = (st, zone, over) => put(st, zone, 'BT12-053', Object.assign({ name: 'ทดสอบ', code: 'TEST', symbol: 'คน', color: 'แดง', power: 3, cost: 3, gem: 1, effect: '' }, over));
const act = (st, a) => BoT.applyAction(st, Object.assign({ seed: 7 }, a));
const use = (st, k, by) => act(st, { type: 'activateAbility', k, by: by || 'A' });
const choose = (st, k, by) => act(st, { type: 'chooseTarget', k, by: by || (st.prompts[0] && st.prompts[0].chooser) });
const P = (st, k) => BoT.effPower(st, k);
const has = (st, z, k) => (st.zones[z] || []).includes(k);
function fill(st, side, n) { for (let i = 0; i < n; i++) vanilla(st, side + '.deck', { name: 'เด็ค' + i }); }
function run(title, fn) {
  try { fn(); } catch (e) { failures.push(title + ': ' + e.message); console.error('ERROR', title, e.stack.split('\n').slice(0, 3).join(' | ')); }
}
const top = (st, side) => st.zones[side + '.deck'][st.zones[side + '.deck'].length - 1];
function resolveAll(st, prefer, max) {
  let g = 0;
  while (st.prompts[0] && g++ < (max || 8)) {
    const p = st.prompts[0];
    if (p.kind === 'react' && (p.magicNegate || p.optional)) { act(st, { type: 'reactNo', by: p.chooser }); continue; }
    if (p.kind === 'chooseMode') { act(st, { type: 'chooseMode', k: p.src, opt: 0, by: p.chooser }); continue; }
    const c = BoT.promptCandidates(st, p);
    const k = (prefer || []).find(x => c.includes(x)) || c[0];
    if (!k) break;
    choose(st, k);
  }
}
const summon0 = (st, k, by) => act(st, { type: 'summon', k, to: (by || 'A') + '.avatar', payIds: [], by: by || 'A' });

const fightOut = (st) => { let n = 0; while (st.pending && n++ < 6) { if (st.prompts[0] && st.prompts[0].kind === 'react') { act(st, { type: 'reactNo', by: st.prompts[0].chooser }); continue; } act(st, { type: 'resolveAttack', by: st.pending.target }); } };
/* เล่นเวท แล้วผ่าน prompt ที่ไม่เกี่ยวจนถึง dest ที่ต้องการ */
function playUntil(st, k, dest) {
  act(st, { type: 'playMagic', k, by: 'A' });
  let g = 0;
  while (st.prompts[0] && st.prompts[0].dest !== dest && g++ < 6) {
    const p = st.prompts[0];
    if (p.kind === 'react') { act(st, { type: 'reactNo', by: p.chooser }); continue; }
    const c = BoT.promptCandidates(st, p);
    if (!c.length) { act(st, { type: 'skipPrompt', by: p.chooser }); continue; }
    choose(st, c[0]);
  }
  return st.prompts[0];
}


run('BT08-002 ไอ้ชิด / 040 จ่าอเวจี / 059 คาเรนต์', () => {
  const st = fresh();
  fill(st, 'A', 3);
  put(st, 'A.avatar', 'BT08-002');
  put(st, 'A.construct', 'BT08-066');
  const camp = put(st, 'A.avatar', 'BT08-003');
  const h = vanilla(st, 'A.hand');
  use(st, camp);
  ok(!st.prompts.some(p => p.kind === 'chooseDiscard') && has(st, 'A.hand', h), '002 ไม่ต้องทิ้งมือเพื่อใช้ความสามารถการ์ด "ค่ายบางระจัน"');
  const s2 = fresh();
  put(s2, 'A.avatar', 'BT08-040');
  const g = vanilla(s2, 'A.avatar', { symbol: 'คน', color: 'เขียว' });
  const r = vanilla(s2, 'A.avatar', { symbol: 'คน', color: 'แดง' });
  act(s2, { type: 'setStrict', on: true, by: 'S' });
  ok(BoT.nameMatches(s2.inst[g], 'ทหาร') && !BoT.nameMatches(s2.inst[r], 'ทหาร'), '040 คนสีเขียวได้รับชื่อ "ทหาร"');
  const s3 = fresh();
  const mo = put(s3, 'A.avatar', 'BT08-017');
  put(s3, 'A.magic', 'BT08-059', { attachedTo: mo });
  const kn = put(s3, 'A.avatar', 'BT05-003');
  put(s3, 'A.magic', 'BT08-059', { attachedTo: kn });
  ok(BoT.hasKw(s3, mo, 'เตะไข่') && !BoT.hasKw(s3, kn, 'เตะไข่'), '059 สวมมอเดรด → เตะไข่ (อัศวินอื่นไม่ได้)');
});

run('BT08-007 จิวท่าย / 018 โจโฉ / 019 สุมาอี้', () => {
  const st = fresh({ active: 'B', turn: 4, turnSeq: 4 });
  fill(st, 'A', 3); fill(st, 'B', 3);
  const sk = put(st, 'A.avatar', 'SD07-006');
  const jiu = put(st, 'A.hand', 'BT08-007');
  put(st, 'B.avatar', 'BT07-029');
  act(st, { type: 'playMagic', k: put(st, 'B.hand', 'BT09-055'), by: 'B' });
  let g = 0;
  while (st.prompts[0] && g++ < 8) {
    const p = st.prompts[0];
    if (p.dest === 'jiuSave') { choose(st, jiu, 'A'); continue; }
    if (p.kind === 'react') { act(st, { type: 'reactNo', by: p.chooser }); continue; }
    const c = BoT.promptCandidates(st, p);
    if (c.includes(sk)) choose(st, sk, p.chooser); else if (c[0]) choose(st, c[0], p.chooser); else act(st, { type: 'skipPrompt', by: p.chooser });
  }
  ok(has(st, 'A.avatar', sk) && has(st, 'A.hell', jiu), '007 ทิ้งจิวท่าย → ขุนพลแดงไม่ถูกนำออกจากสนาม');
  const s2 = fresh({ phase: 'Battle', active: 'B', turn: 4, turnSeq: 4 });
  fill(s2, 'A', 5); fill(s2, 'B', 3);
  put(s2, 'A.avatar', 'BT08-018');
  const gen = put(s2, 'A.avatar', 'SD07-003');
  const l1 = put(s2, 'A.life', 'BT01-051', { faceUp: false }), l2 = put(s2, 'A.life', 'BT01-052', { faceUp: true });
  const wei = put(s2, 'A.deck', 'BT08-020', { faceUp: false });
  const atk = vanilla(s2, 'B.avatar', { power: 9 });
  act(s2, { type: 'declareAttack', atk, def: gen, by: 'B' });
  const pr = s2.prompts.find(p => p.dest === 'caoCancel');
  ok(!!pr, '018 ขุนพลฟ้าถูกโจมตี → เสนอหงาย LIFE ยกเลิกการโจมตี');
  if (pr) { s2.prompts = [pr].concat(s2.prompts.filter(p => p !== pr)); choose(s2, pr.ids[0], 'A'); }
  ok(!s2.pending && s2.inst[l1].faceUp, '018 หงาย LIFE → ยกเลิกการโจมตี');
  const sp = s2.prompts.find(p => p.dest === 'scoutSummonShuffle');
  ok(sp && BoT.promptCandidates(s2, sp).includes(wei), '018 LIFE ถูกหงาย → สอดแนมเลือก "วุยก๊ก" อัญเชิญ');
  ok(!!l2, '018');
  const s3 = fresh({ phase: 'Battle', active: 'B', turn: 4, turnSeq: 4 });
  fill(s3, 'A', 3); fill(s3, 'B', 3);
  put(s3, 'A.avatar', 'BT08-019'); put(s3, 'A.avatar', 'BT08-018'); put(s3, 'A.avatar', 'SD07-003');
  vanilla(s3, 'B.avatar');
  const r = act(s3, { type: 'endTurn', by: 'B' });
  ok(!!r.deny && /ต้องสั่ง/.test(r.deny), '019 ฝ่ายตรงข้ามต้องโจมตีก่อนจบเทิร์น ' + (r.deny || ''));
});

run('BT08-029 เนียจัง / 036 ขงเบ้ง / 055 ตอกฝาโลง / 064 โรงเรียนเวทย์มนต์', () => {
  const st = fresh();
  fill(st, 'A', 3);
  const nia = put(st, 'A.avatar', 'BT08-029');
  const i1 = put(st, 'A.avatar', 'BT02-009'), i2 = put(st, 'A.avatar', 'BT03-026');
  put(st, 'A.magic', 'BT08-021', { attachedTo: i1 }); put(st, 'A.magic', 'BT08-021', { attachedTo: i2 });
  const foe = vanilla(st, 'B.avatar');
  ok(!use(st, nia).deny, '029 สั่งใช้ได้');
  resolveAll(st, [foe]);
  ok(st.inst[foe].attachedTo === nia && st.inst[foe].name === 'โอตะ', '029 ขโมย Avatar ฝ่ายตรงข้ามเป็น "โอตะ" สวมใส่');
  const s2 = fresh({ active: 'B', turn: 4, turnSeq: 4 });
  fill(s2, 'A', 3); fill(s2, 'B', 3);
  const km = put(s2, 'A.avatar', 'BT08-036');
  put(s2, 'A.avatar', 'BT08-035'); put(s2, 'A.avatar', 'SD07-001');
  const junk = vanilla(s2, 'A.hand');
  const spell = put(s2, 'B.hand', 'BT07-050');
  act(s2, { type: 'playMagic', k: spell, by: 'B' });
  const np = s2.prompts.find(p => p.dest === 'fieldNegateMagicPick');
  ok(!!np, '036 ฝ่ายตรงข้ามใช้ Magic → ขงเบ้งเสนอขัด');
  if (np) { s2.prompts = [np].concat(s2.prompts.filter(p => p !== np)); choose(s2, km, 'A'); }
  if (s2.prompts[0] && s2.prompts[0].kind === 'chooseDiscard') choose(s2, junk, 'A');
  ok(has(s2, 'B.hell', spell) && has(s2, 'A.hell', junk) && !s2._pendingMagic, '036 ทิ้งมือ 1 → ยกเลิก Magic');
  const s3 = fresh();
  fill(s3, 'A', 3); fill(s3, 'B', 3);
  const hall = put(s3, 'B.avatar', 'BT05-023');
  const coffin = put(s3, 'A.hand', 'BT08-055');
  const bh = s3.zones['B.hand'].length;
  act(s3, { type: 'destroyCard', k: hall, by: 'A' });
  const rp = s3.prompts.find(p => p.reactTrigger === 'enemyLastWill');
  ok(!!rp, '055 ฝ่ายตรงข้ามใช้คำสั่งเสีย → เสนอตอกฝาโลง');
  if (rp) { act(s3, { type: 'reactYes', k: coffin, by: 'A' }); resolveAll(s3); }
  ok(s3.zones['B.hand'].length === bh, '055 คำสั่งเสีย (จั่ว 1) ถูกยกเลิก');
  const s3b = fresh();
  fill(s3b, 'A', 3); fill(s3b, 'B', 3);
  const hall2 = put(s3b, 'B.avatar', 'BT05-023');
  put(s3b, 'A.hand', 'BT08-055');
  act(s3b, { type: 'destroyCard', k: hall2, by: 'A' });
  act(s3b, { type: 'reactNo', by: 'A' });
  ok(s3b.zones['B.hand'].length === 1, '055 ไม่ใช้ → คำสั่งเสียทำงานตามปกติ');
  const s4 = fresh();
  fill(s4, 'A', 3); fill(s4, 'B', 3);
  put(s4, 'land', 'BT08-064', { controller: 'A' });
  put(s4, 'A.avatar', 'BT07-029'); put(s4, 'A.avatar', 'BT07-030');
  const old = put(s4, 'A.hell', 'BT07-050');
  vanilla(s4, 'B.avatar', { power: 2 });
  act(s4, { type: 'playMagic', k: put(s4, 'A.hand', 'BT09-055'), by: 'A' });
  g4(s4, old);
  ok(has(s4, 'A.magic', old) && !s4.inst[old].faceUp, '064 ใช้คาถา → Magic จากนรกมาคว่ำบน Magic Zone');
  const mage = put(s4, 'A.hand', 'BT10-026');
  ok(!use(s4, s4.zones['land'][0]).deny, '064 สั่งใช้ได้');
  resolveAll(s4, [mage]);
  ok(has(s4, 'A.avatar', mage) && has(s4, 'A.hell', old), '064 อัญเชิญจอมเวทย์โดยใช้ Magic คว่ำเป็น GEM');
});
function g4(st, prefer) {
  let g = 0;
  while (st.prompts[0] && g++ < 8) {
    const p = st.prompts[0];
    if (p.kind === 'react') { act(st, { type: 'reactNo', by: p.chooser }); continue; }
    if (p.dest === 'facedownMagic') { choose(st, prefer, p.chooser); continue; }
    const c = BoT.promptCandidates(st, p);
    if (c[0]) choose(st, c[0], p.chooser); else act(st, { type: 'skipPrompt', by: p.chooser });
  }
}

run('BT09-004/049 DJ ปีโป้ / 031 ลูเซเน่ / 064 ค้อนโยเนียร์ / BT10-001 พระพิฆเนศ', () => {
  const st = fresh({ phase: 'Battle' });
  fill(st, 'A', 3); fill(st, 'B', 3);
  put(st, 'A.avatar', 'BT09-004');
  st.phase = 'Main';
  act(st, { type: 'playMagic', k: put(st, 'A.hand', 'BT09-049'), by: 'A' });
  resolveAll(st);
  st.phase = 'Battle';
  const atk = vanilla(st, 'A.avatar', { power: 5 });
  const life = put(st, 'B.life', 'BT01-051', { faceUp: false });
  put(st, 'B.life', 'BT01-052', { faceUp: false });
  const bh = st.zones['B.hand'].length;
  act(st, { type: 'declareAttack', atk, life, by: 'A' });
  fightOut(st);
  ok(st.inst[life].faceUp && st.log.some(l => /ยกโทษ/.test(l.t || '')), '004/049 ขอโทษ → ได้รับการยกโทษ (ความสามารถ LIFE ไม่ทำงาน)');
  ok(st.zones['B.hand'].length === bh, '049 LIFE ไม่จั่ว');
  const s2 = fresh();
  fill(s2, 'A', 3);
  const lu = put(s2, 'A.avatar', 'BT09-031');
  put(s2, 'A.avatar', 'BT02-016');
  const ally = vanilla(s2, 'A.avatar');
  const mag = put(s2, 'A.hell', 'BT04-045');
  vanilla(s2, 'A.hand');
  use(s2, lu);
  let g = 0;
  while (s2.prompts[0] && g++ < 8) {
    const p = s2.prompts[0];
    if (p.kind === 'react') { act(s2, { type: 'reactNo', by: p.chooser }); continue; }
    if (p.kind === 'chooseBuff') { choose(s2, ally, 'A'); continue; }
    const c = BoT.promptCandidates(s2, p);
    if (c.includes(mag)) choose(s2, mag, 'A'); else if (c[0]) choose(s2, c[0], p.chooser); else act(s2, { type: 'skipPrompt', by: p.chooser });
  }
  ok(P(s2, ally) === 4, '031 นับเป็นการใช้ Magic ฤษี → โคบุตร +1 (' + P(s2, ally) + ')');
  const s3 = fresh();
  fill(s3, 'A', 3); fill(s3, 'B', 3);
  const ham = put(s3, 'A.hell', 'BT09-064');
  const lo = vanilla(s3, 'B.avatar', { cost: 3 }), hi = vanilla(s3, 'B.avatar', { cost: 4 });
  s3.prompts = [];
  const thor = put(s3, 'A.avatar', 'BT09-024');
  const loki = put(s3, 'A.avatar', 'BT09-025');
  s3.inst[thor].pairWith = loki; s3.inst[loki].pairWith = thor;
  act(s3, { type: 'chat', text: 'x', by: 'A' });
  const hp = s3.prompts.find(p => p.dest === 'hammerUse');
  ok(!!hp, '064 ธอร์/โลกิเข้าสู่ Link → เสนอใช้ค้อนจากนรก');
  if (hp) {
    s3.prompts = [hp].concat(s3.prompts.filter(p => p !== hp)); choose(s3, ham, 'A');
    const c = s3.prompts[0] ? BoT.promptCandidates(s3, s3.prompts[0]) : [];
    ok(s3.zones['A.deck'][0] === ham && c.includes(lo) && !c.includes(hi), '064 ค้อนใต้ Deck → ทำลาย Cost ≤3');
  }
  const s4 = fresh({ active: 'B', turn: 4, turnSeq: 4 });
  fill(s4, 'A', 3); fill(s4, 'B', 3);
  const gan = put(s4, 'A.avatar', 'BT10-001');
  const god = put(s4, 'A.avatar', 'BT03-023');
  const spell = put(s4, 'B.hand', 'BT07-050');
  act(s4, { type: 'playMagic', k: spell, by: 'B' });
  const np = s4.prompts.find(p => p.dest === 'fieldNegateMagicPick');
  ok(!!np, 'BT10-001 เสนอขัด Magic');
  if (np) { s4.prompts = [np].concat(s4.prompts.filter(p => p !== np)); choose(s4, gan, 'A'); choose(s4, god, 'A'); }
  ok(has(s4, 'A.hell', god) && has(s4, 'B.hell', spell), 'BT10-001 เซ่นเทพใบอื่น → ยกเลิก Magic');
});

console.log(`
${passed} passed, ${failures.length} failed`);
if (failures.length) { failures.forEach(f => console.log(" - " + f)); process.exit(1); }
