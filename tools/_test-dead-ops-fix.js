/* การ์ดที่เคยใช้ op/trigger ที่ engine ไม่รองรับ (CC01/CC02/PRMO) — ไล่แก้ทั้งชุด */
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
  if (process.env.ONLY && !title.includes(process.env.ONLY)) return;
  if (process.env.TRACE) console.error('>>', title);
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
const named = (st, zone, name, over) => vanilla(st, zone, Object.assign({ name }, over || {}));
const phase = (st, ph) => act(st, { type: 'setPhase', phase: ph, by: st.active });
const flipEnd = st => { act(st, { type: 'endTurn', by: st.active }); };

run('CC01-005 ปื๊ดเปรตกังฟู', () => {
  const st = fresh();
  const k = put(st, 'A.avatar', 'CC01-005');
  for (let i = 0; i < 4; i++) put(st, 'A.life', 'SD01-003', { faceUp: i === 0 });
  ok(P(st, k) === 6, 'CC01-005 POWER +1 ต่อ LIFE คว่ำ 3 ใบ (' + P(st, k) + ')');
  act(st, { type: 'destroyCard', k, by: 'A' });
  ok(st.zones['A.life'].filter(x => st.inst[x].faceUp).length === 2, 'CC01-005 ออกจากสนาม → หงาย LIFE 1');
});

run('CC01-006 ไตรตัน', () => {
  const st = fresh();
  const f1 = named(st, 'A.hell', 'ปลา1', { symbol: 'ปลา', cost: 3 });
  const f2 = named(st, 'A.hell', 'ปลา2', { symbol: 'ปลา', cost: 4 });
  const f3 = named(st, 'A.hell', 'ปลา3', { symbol: 'ปลา', cost: 2 });
  const k = put(st, 'A.hand', 'CC01-006', { cost: 0 });
  summon0(st, k);
  ok(st.prompts[0] && st.prompts[0].dest === 'avatar', 'CC01-006 จุติ เปิดนรกให้เลือกปลา');
  choose(st, f1); choose(st, f2);
  ok(has(st, 'A.avatar', f1) && has(st, 'A.avatar', f2), 'CC01-006 อัญเชิญปลา Cost 3+4');
  ok(!has(st, 'A.avatar', f3), 'CC01-006 Cost รวมเกิน 7 เลือกเพิ่มไม่ได้');
  if (st.prompts[0]) act(st, { type: 'skipPrompt', by: 'A' });
  ok(P(st, f1) === 4, 'CC01-006 ปลา POWER +1 (' + P(st, f1) + ')');
});

run('CC01-007 วีรบุรุษสุดซอย', () => {
  const st = fresh();
  fill(st, 'A', 3);
  const g = named(st, 'A.hell', 'กุ่ย'), h = named(st, 'A.hell', 'ฮอล'), n = named(st, 'A.hell', 'นาย');
  const hero = put(st, 'A.deck', 'SD02-005', { faceUp: false });
  const k = put(st, 'A.hand', 'CC01-007', { cost: 0 });
  summon0(st, k);
  resolveAll(st, [g, h, n]);
  ok([g, h, n].every(x => st.inst[x].attachedTo === k), 'CC01-007 จุติสวม กุ่ย/ฮอล/นาย');
  const foe = vanilla(st, 'B.avatar', { power: 1 });
  st.phase = 'Battle';
  act(st, { type: 'declareAttack', atk: k, def: foe, by: 'A' });
  fightOut(st);
  ok(st.prompts[0] && st.prompts[0].kind === 'chooseMode', 'CC01-007 หลังโจมตี เสนอส่งลงนรก');
  if (st.prompts[0] && st.prompts[0].kind === 'chooseMode') act(st, { type: 'chooseMode', k, opt: 0, by: 'A' });
  resolveAll(st, [hero]);
  ok(has(st, 'A.hell', k) && has(st, 'A.avatar', hero), 'CC01-007 ส่งลงนรก → อัญเชิญวีรบุรุษปากซอยจาก Deck');
});

run('CC01-011 พญายม', () => {
  const st = fresh();
  const k = put(st, 'A.avatar', 'CC01-011');
  const d = named(st, 'A.hell', 'ปีศาจ', { symbol: 'นรก' });
  ok(!use(st, k).deny, 'CC01-011 สั่งใช้ได้');
  resolveAll(st, [d]);
  ok(has(st, 'A.avatar', d), 'CC01-011 Symbol นรก ในนรกนับเป็นนายนิรยบาล → อัญเชิญได้');
});

run('CC01-013 เจนนี่', () => {
  let moved = 0, died = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const st = fresh();
    fill(st, 'A', 5); fill(st, 'B', 5);
    for (let i = 0; i < 3; i++) put(st, 'A.life', 'SD01-003', { faceUp: false });
    const k = put(st, 'A.avatar', 'CC01-013');
    BoT.applyAction(st, { type: 'endTurn', by: 'A', seed });
    if (has(st, 'B.avatar', k)) moved++;
    if (has(st, 'A.hell', k)) { died++; ok(st.zones['A.life'].some(x => st.inst[x].faceUp), 'CC01-013 ออก 4 → หงาย LIFE ผู้ควบคุม'); }
  }
  ok(moved > 0, 'CC01-013 ไม่ออก 4 → เปลี่ยนการควบคุม (' + moved + ')');
  ok(moved + died === 12, 'CC01-013 ทอยครั้งเดียวต่อ End Phase (' + moved + '+' + died + ')');
});

run('CC01-016 แมวนิค', () => {
  const st = fresh();
  fill(st, 'A', 5);
  const k = put(st, 'A.avatar', 'CC01-016');
  const h0 = st.zones['A.hand'].length;
  summon0(st, vanilla(st, 'A.hand', { cost: 0 }));
  ok(has(st, 'B.avatar', k), 'CC01-016 มีการอัญเชิญ → ย้ายไปฝั่งตรงข้าม');
  summon0(st, vanilla(st, 'A.hand', { cost: 0 }));
  ok(has(st, 'B.avatar', k), 'CC01-016 เทิร์นละครั้ง');
  const st2 = fresh();
  fill(st2, 'A', 5); fill(st2, 'B', 5);
  put(st2, 'A.avatar', 'CC01-016');
  const before = st2.zones['A.hand'].length;
  const m = put(st2, 'A.hand', 'BT01-038');
  act(st2, { type: 'playMagic', k: m, by: 'A' });
  resolveAll(st2);
  ok(st2.zones['A.hand'].length === before && has(st2, 'A.hell', m), 'CC01-016 ผู้ควบคุมจั่วด้วย Magic ไม่ได้ (' + (st2.zones['A.hand'].length - before) + ')');
});

run('CC01-044 ซ่อมบำรุงประจำปี', () => {
  const st = fresh();
  fill(st, 'A', 3); fill(st, 'B', 3);
  const m = put(st, 'A.hand', 'CC01-044');
  ok(!!act(st, { type: 'playMagic', k: m, by: 'A' }).deny, 'CC01-044 ฝ่ายตรงข้ามไม่มี Avatar → ใช้ไม่ได้');
  vanilla(st, 'B.avatar');
  const tank = named(st, 'A.hell', 'รถถัง X', { cost: 3 });
  const rng = named(st, 'A.hell', 'แดง Tank Ranger', { cost: 3 });
  act(st, { type: 'playMagic', k: m, by: 'A' });
  resolveAll(st, [tank, rng]);
  ok(has(st, 'A.avatar', tank) && st.inst[rng].attachedTo === tank, 'CC01-044 อัญเชิญรถถัง + สวม Tank Ranger');
});

run('CC01-045 กฎร้าน', () => {
  const st = fresh({ active: 'B' });
  fill(st, 'A', 3); fill(st, 'B', 3);
  const mine = vanilla(st, 'A.avatar');
  const foe = vanilla(st, 'B.avatar', { power: 5 });
  st.zones['A.deck'].unshift(vanilla(st, 'A.hand', { cost: 6 }));
  st.zones['A.hand'] = st.zones['A.hand'].filter(x => !st.zones['A.deck'].includes(x));
  const m = put(st, 'A.hand', 'CC01-045');
  st.phase = 'Battle';
  act(st, { type: 'declareAttack', atk: foe, def: mine, by: 'B' });
  const r = act(st, { type: 'playMagic', k: m, by: 'A' });
  ok(!r.deny, 'CC01-045 ใช้ได้ตอนถูกโจมตี ' + (r.deny || ''));
  { let g = 0; while (st.prompts[0] && st.prompts[0].kind === 'react' && g++ < 6) act(st, { type: 'reactNo', by: st.prompts[0].chooser }); }
  ok(st.prompts.some(p => p.kind === 'chooseMode' && p.chooser === 'A'), 'CC01-045 Cost ฝ่ายเราสูงกว่า → เราเลือก');
  const pm = st.prompts.find(p => p.kind === 'chooseMode');
  let gg = 0; while (pm && st.prompts[0] && st.prompts[0] !== pm && gg++ < 6) act(st, { type: 'reactNo', by: st.prompts[0].chooser });
  act(st, { type: 'chooseMode', k: m, opt: 0, by: 'A' });
  resolveAll(st, [foe]);
  ok(has(st, 'B.hell', foe), 'CC01-045 ส่ง Avatar ฝ่ายตรงข้ามลงนรก');
});

run('CC01-046 ขอให้ทั้งตัวมีแต่---', () => {
  const st = fresh({ active: 'B' });
  fill(st, 'A', 3); fill(st, 'B', 3);
  const mine = vanilla(st, 'A.avatar', { power: 2 });
  const foe = vanilla(st, 'B.avatar', { power: 5 });
  const m = put(st, 'A.hand', 'CC01-046');
  st.phase = 'Battle';
  act(st, { type: 'declareAttack', atk: foe, def: mine, by: 'B' });
  const r = act(st, { type: 'playMagic', k: m, by: 'A' });
  ok(!r.deny, 'CC01-046 ใช้ได้ตอนต่อสู้ ' + (r.deny || ''));
  resolveAll(st, [foe]);
  ok(P(st, foe) === 0, 'CC01-046 POWER ตั้งต้นศัตรูเป็น 0 (' + P(st, foe) + ')');
  fightOut(st);
  ok(has(st, 'A.avatar', mine), 'CC01-046 ฝ่ายเรารอดจากการต่อสู้');
});

run('CC01-051 สมชายห้องเช่าพันล้าน', () => {
  const st = fresh();
  fill(st, 'A', 4); fill(st, 'B', 4);
  const pole = named(st, 'A.deck', 'เสามงคล', { faceUp: false });
  const land = put(st, 'land', 'CC01-051');
  vanilla(st, 'A.hand');
  ok(!use(st, land).deny, 'CC01-051 สั่งใช้ได้');
  resolveAll(st, [pole]);
  ok(has(st, 'A.avatar', pole), 'CC01-051 ทิ้งมือ → อัญเชิญเสามงคลจาก Deck');
  act(st, { type: 'endTurn', by: 'A' }); act(st, { type: 'endTurn', by: 'B' });
  if (st.phase !== 'Main') act(st, { type: 'setPhase', phase: 'Main', by: 'A' });
  ok(st.log.some(l => /สมชายห้องเช่าพันล้าน/.test(l.t) && /จั่ว 1/.test(l.t)), 'CC01-051 ก่อน Main Phase จั่วตามเสามงคล');
});

run('CC02-001 มหาราชาสีนิล', () => {
  const st = fresh();
  fill(st, 'A', 3); fill(st, 'B', 3);
  const k = put(st, 'A.avatar', 'CC02-001');
  const mod = vanilla(st, 'A.magic', { type: 'Magic', subtype: 'Modification', name: 'อาวุธ' });
  st.inst[mod].attachedTo = k;
  const foe = vanilla(st, 'B.avatar', { power: 20 });
  st.phase = 'Battle';
  act(st, { type: 'declareAttack', atk: k, def: foe, by: 'A' });
  fightOut(st);
  ok(st.log.some(l => /มหาราชาสีนิล POWER .2 จนจบการต่อสู้/.test(l.t)), 'CC02-001 ต่อสู้ POWER +2');
  const pr = st.prompts.find(p => p.dest === 'modsToHellSurvive');
  ok(!!pr, 'CC02-001 จะถูกทำลาย → เสนอส่ง Modification ลงนรก');
  if (pr) choose(st, k, 'A');
  ok(has(st, 'A.avatar', k) && has(st, 'A.hell', mod), 'CC02-001 ส่ง Mod ลงนรก → ไม่ถูกทำลาย');
});

run('CC02-003 คุณโดม', () => {
  const st = fresh();
  fill(st, 'A', 3);
  const k = put(st, 'A.avatar', 'CC02-003');
  use(st, k);
  ok(P(st, k) >= 4 && P(st, k) <= 9, 'CC02-003 POWER + ผลลูกเต๋า (' + P(st, k) + ')');
  act(st, { type: 'destroyCard', k, by: 'A' });
  ok(has(st, 'A.deck', k), 'CC02-003 คำสั่งเสีย กลับเข้า Deck');
});

run('CC02-004 นักดาบตะวันแดง', () => {
  const st = fresh({ active: 'B' });
  fill(st, 'A', 3); fill(st, 'B', 3);
  const k = put(st, 'A.avatar', 'CC02-004');
  const atk = vanilla(st, 'B.avatar', { power: 5 });
  const other2 = vanilla(st, 'B.avatar', { power: 1 });
  st.phase = 'Battle';
  act(st, { type: 'declareAttack', atk, def: k, by: 'B' });
  fightOut(st);
  resolveAll(st, [other2]);
  ok(has(st, 'B.hell', other2) || has(st, 'B.hell', atk), 'CC02-004 รอดจากถูกโจมตี → ทำลาย Avatar ศัตรู 1');
  ok(BoT.cardSymbols(st, k).includes('หุ่นยนต์'), 'CC02-004 นับเป็นหุ่นยนต์');
});

run('CC02-005/010/015/020 หมี', () => {
  let st = fresh();
  fill(st, 'A', 5);
  let k = put(st, 'A.hand', 'CC02-005', { cost: 0 });
  summon0(st, k);
  ok(!st.prompts.some(p => p.kind === 'chooseMode'), 'CC02-005 ไม่มี Avatar แดงในมือ → ไม่เกิดผล');
  st = fresh();
  fill(st, 'A', 5);
  vanilla(st, 'A.hand', { color: 'แดง' });
  k = put(st, 'A.hand', 'CC02-005', { cost: 0 });
  summon0(st, k);
  ok(st.prompts[0] && st.prompts[0].kind === 'chooseMode', 'CC02-005 มี Avatar แดง → เลือกปฏิบัติ');
  act(st, { type: 'chooseMode', k, opt: 0, by: 'A' });
  resolveAll(st, [k]);
  ok(P(st, k) === 4, 'CC02-005 ข้อ 1 POWER +2 (' + P(st, k) + ')');

  st = fresh();
  fill(st, 'A', 5);
  vanilla(st, 'A.hand', { color: 'ฟ้า' });
  const cheap = vanilla(st, 'A.deck', { cost: 2, name: 'ถูก' });
  k = put(st, 'A.hand', 'CC02-010', { cost: 0 });
  summon0(st, k);
  act(st, { type: 'chooseMode', k, opt: 0, by: 'A' });
  resolveAll(st, [cheap]);
  ok(has(st, 'A.avatar', cheap), 'CC02-010 ข้อ 1 สอดแนม → อัญเชิญ Cost ≤ 3');

  st = fresh();
  fill(st, 'A', 5);
  vanilla(st, 'A.hand', { color: 'ม่วง' });
  const weak = vanilla(st, 'A.hell', { power: 2, name: 'อ่อน' });
  k = put(st, 'A.hand', 'CC02-015', { cost: 0 });
  summon0(st, k);
  act(st, { type: 'chooseMode', k, opt: 0, by: 'A' });
  resolveAll(st, [weak]);
  ok(has(st, 'A.avatar', weak) && st.zones['A.deck'].length === 3, 'CC02-015 ข้อ 1 ธรณีสูบ 2 → อัญเชิญ POWER ≤ 2 จากนรก');

  st = fresh();
  fill(st, 'A', 5);
  vanilla(st, 'A.hand', { color: 'เขียว' });
  k = put(st, 'A.hand', 'CC02-020', { cost: 0 });
  const ally = vanilla(st, 'A.avatar');
  summon0(st, k);
  act(st, { type: 'chooseMode', k, opt: 0, by: 'A' });
  resolveAll(st, [ally]);
  ok(st.inst[ally].combatImmuneUntilOpp === 'B', 'CC02-020 ข้อ 1 ไม่ถูกทำลายจากการต่อสู้จนจบเทิร์นถัดไปของศัตรู');
});

run('CC02-009 คุณปลาชด', () => {
  const st = fresh();
  put(st, 'land', 'SD05-014');
  put(st, 'A.avatar', 'CC02-009');
  vanilla(st, 'A.avatar');
  const r = summon0(st, vanilla(st, 'A.hand', { cost: 0 }));
  ok(!!r.deny, 'CC02-009 มีบึงทมิฬ → Avatar ไม่ใช่ปลาได้แค่ 1 ใบ');
  const r2 = summon0(st, vanilla(st, 'A.hand', { cost: 0, symbol: 'ปลา' }));
  ok(!r2.deny, 'CC02-009 Avatar ปลาลงได้ ' + (r2.deny || ''));
});

run('CC02-017 มอร์ฟีน Overdose', () => {
  const st = fresh();
  fill(st, 'A', 3); fill(st, 'B', 3);
  const k = put(st, 'A.avatar', 'CC02-017');
  ['Overdose 1', 'Overdose 2', 'Overdose 3'].forEach(n => named(st, 'A.avatar', n));
  st.active = 'B';
  const m = put(st, 'B.hand', 'BT01-038');
  ok(!!act(st, { type: 'playMagic', k: m, by: 'B' }).deny, 'CC02-017 Overdose 4 ชื่อ → ศัตรูใช้ Normal Magic ไม่ได้');
  st.active = 'A';
  for (let i = 0; i < 3; i++) put(st, 'A.life', 'SD01-003', { faceUp: false });
  const enemyDead = vanilla(st, 'B.hell', { name: 'ศพ' });
  st.zones['A.avatar'].splice(1, 2);
  ok(!use(st, k).deny, 'CC02-017 สั่งใช้ได้');
  resolveAll(st, [enemyDead]);
  ok(has(st, 'B.avatar', enemyDead) && st.zones['A.life'].some(x => st.inst[x].faceUp), 'CC02-017 หงาย LIFE → อัญเชิญจากนรกศัตรูลงฝั่งเจ้าของ');
  st.active = 'B';
  ok(!!act(st, { type: 'activateAbility', k: enemyDead, by: 'B' }).deny, 'CC02-017 ใบของศัตรูสั่งใช้ไม่ได้');
});

run('CC02-046 กาจอก', () => {
  const st = fresh({ active: 'B' });
  fill(st, 'A', 3); fill(st, 'B', 3);
  const mine = vanilla(st, 'A.avatar', { power: 1 });
  const foe = vanilla(st, 'B.avatar', { power: 5 });
  const m = put(st, 'A.hand', 'CC02-046');
  st.phase = 'Battle';
  act(st, { type: 'declareAttack', atk: foe, def: mine, by: 'B' });
  st.inst[foe].tapped = false;
  const r = act(st, { type: 'playMagic', k: m, by: 'A' });
  resolveAll(st);
  ok(!r.deny && has(st, 'B.hell', foe), 'CC02-046 คู่ต่อสู้ตื่น → ทำลาย ' + (r.deny || ''));
});

run('CC02-047 เราจะตายแล้วท่านหยุดเถอะ', () => {
  const mk = dead => {
    const st = fresh({ active: 'B' });
    fill(st, 'A', 3); fill(st, 'B', 3);
    for (let i = 0; i < 3; i++) put(st, 'A.life', 'SD01-003', { faceUp: false });
    const foe = vanilla(st, 'B.avatar', { power: 5 });
    const m = put(st, 'A.hand', 'CC02-047');
    if (dead) st._combatDeathSeq = { A: st.turnSeq };
    st.phase = 'Battle';
    act(st, { type: 'declareAttack', atk: foe, life: st.zones['A.life'][0], by: 'B' });
    return { st, m };
  };
  let { st } = mk(false);
  ok(st.zones['A.life'].some(x => st.inst[x].faceUp), 'CC02-047 ไม่มี Avatar เราตายจากการต่อสู้ → ไม่เปิดให้ใช้');
  ({ st } = mk(true));
  const m = st.zones['A.hand'].find(x => st.inst[x].code === 'CC02-047');
  ok(!!st.pending, 'CC02-047 มี Avatar เราตายจากการต่อสู้ → รอ React');
  const r = act(st, { type: 'playMagic', k: m, by: 'A' });
  resolveAll(st);
  fightOut(st);
  ok(!r.deny && st.zones['A.life'].every(x => !st.inst[x].faceUp), 'CC02-047 การโจมตีไม่ทำความเสียหาย LIFE ' + (r.deny || ''));
});

run('CC02-050 วิหารเจ้าสมุทร', () => {
  const st = fresh();
  fill(st, 'A', 3);
  const fish = vanilla(st, 'A.avatar', { symbol: 'ปลา' });
  const top = vanilla(st, 'A.deck', { symbol: 'ปลา', name: 'ปลาบน' });
  const land = put(st, 'land', 'CC02-050');
  ok(!use(st, land).deny, 'CC02-050 สั่งใช้ได้');
  resolveAll(st, [fish, top]);
  ok(st.inst[fish].tapped && has(st, 'A.hand', top) && st.zones['A.hell'].length === 2, 'CC02-050 นอนปลา → สอดแนม 3 ปลาขึ้นมือ ที่เหลือลงนรก');
  ok(BoT.nameMatches(st.inst[land], 'บึงทมิฬ'), 'CC02-050 นับเป็นบึงทมิฬ');
});

run('PRMO-039 หมู่บ้านพอดี', () => {
  const st = fresh();
  put(st, 'land', 'PRMO-039');
  const k = vanilla(st, 'A.hand', { cost: 2 });
  const g1 = vanilla(st, 'A.hand', { gem: 2 }), g2 = vanilla(st, 'A.hand', { gem: 1 });
  const r = act(st, { type: 'summon', k, to: 'A.avatar', payIds: [g1, g2], by: 'A' });
  ok(!!r.deny, 'PRMO-039 จ่าย GEM เกิน Cost ไม่ได้');
});

run('PRMO-052 แม่นาค', () => {
  const st = fresh();
  fill(st, 'A', 3); fill(st, 'B', 3);
  const dead = vanilla(st, 'B.hell');
  const foe = vanilla(st, 'B.avatar', { power: 5 });
  summon0(st, put(st, 'A.hand', 'PRMO-052', { cost: 0 }));
  resolveAll(st, [dead, foe]);
  ok(st.zones['B.deck'][0] === dead && P(st, foe) === 3, 'PRMO-052 นรกศัตรูลงใต้ Deck → ศัตรู POWER -2');
});

run('PRMO-058 คุณดีไมส์', () => {
  const st = fresh();
  fill(st, 'A', 3); fill(st, 'B', 3);
  put(st, 'land', 'SD05-014');
  const k = put(st, 'A.avatar', 'PRMO-058');
  const foe = vanilla(st, 'B.avatar', { power: 1 });
  vanilla(st, 'A.hand');
  st.phase = 'Battle';
  act(st, { type: 'declareAttack', atk: k, def: foe, by: 'A' });
  fightOut(st);
  ok(st.prompts[0] && st.prompts[0].kind === 'chooseMode', 'PRMO-058 ทำลายศัตรู → เสนอทิ้งมือเพื่อตื่น');
  if (st.prompts[0]) { act(st, { type: 'chooseMode', k, opt: 0, by: 'A' }); resolveAll(st); }
  ok(!st.inst[k].tapped, 'PRMO-058 กลับมาตื่น');
});

run('PRMO-063 นางลักษมี', () => {
  const st = fresh();
  const lak = put(st, 'A.hand', 'PRMO-063');
  const nar = vanilla(st, 'A.hand', { name: 'พระนารายณ์ ทดสอบ', symbol: 'เทพ', cost: 1 });
  act(st, { type: 'summon', k: nar, to: 'A.avatar', payIds: [lak], by: 'A' });
  ok(has(st, 'A.avatar', nar) && P(st, nar) === 6, 'PRMO-063 จ่ายเป็น Cost พระนารายณ์ → POWER +3 (' + P(st, nar) + ')');
});

run('PRMO-075 แมลงปอแจ๊ค / PRMO-078 ไมเกรน', () => {
  const st = fresh();
  fill(st, 'A', 3);
  const oldLand = put(st, 'land', 'SD05-014');
  const newLand = put(st, 'A.deck', 'PRMO-039', { faceUp: false });
  summon0(st, put(st, 'A.hand', 'PRMO-075', { cost: 0 }));
  resolveAll(st, [oldLand, newLand]);
  ok(has(st, 'land', newLand) && !has(st, 'land', oldLand), 'PRMO-075 ทำลาย Land → เล่น Land จาก Deck');
  const st2 = fresh();
  fill(st2, 'A', 3);
  const w = vanilla(st2, 'A.deck', { name: 'อาวุธหุ่นนักรบผู้กล้า ดาบ', type: 'Magic', subtype: 'Modification' });
  summon0(st2, put(st2, 'A.hand', 'PRMO-078', { cost: 0 }));
  resolveAll(st2, [w]);
  ok(has(st2, 'A.hand', w), 'PRMO-078 จุติ สอดแนมอาวุธขึ้นมือ');
});

/* ── การ์ดสถานะ partial ── */
run('SD06 ค่ายบางระจัน', () => {
  let st = fresh();
  fill(st, 'A', 3); fill(st, 'B', 3);
  const camp = put(st, 'A.construct', 'SD06-018');
  const jan = put(st, 'A.avatar', 'SD06-001');
  ok(BoT.hasKw(st, jan, 'ลูกฮึด') && BoT.hasKw(st, jan, 'โล่มนุษย์') && BoT.hasKw(st, jan, 'สามัคคี'), 'SD06-018 ค่ายให้โล่มนุษย์+สามัคคี / จัน มีลูกฮึด');
  act(st, { type: 'destroyCard', k: jan, by: 'B' });
  resolveAll(st);
  ok(has(st, 'A.deck', jan) && st.zones['A.hand'].length === 1, 'SD06-001 ถูกทำลายขณะมีค่าย → กลับ Deck แล้วจั่ว 1');

  st = fresh();
  fill(st, 'A', 3); fill(st, 'B', 3);
  const tong = put(st, 'A.avatar', 'SD06-003');
  for (let i = 0; i < 3; i++) put(st, 'B.life', 'SD01-003', { faceUp: false });
  st.phase = 'Battle';
  ok(!!act(st, { type: 'declareAttack', atk: tong, life: st.zones['B.life'][0], by: 'A' }).deny, 'SD06-003 ไม่มีค่าย → ตี LIFE ไม่ได้');
  put(st, 'A.construct', 'SD06-018');
  ok(!act(st, { type: 'declareAttack', atk: tong, life: st.zones['B.life'][0], by: 'A' }).deny, 'SD06-003 มีค่าย → ตี LIFE ได้');

  st = fresh();
  fill(st, 'A', 3); fill(st, 'B', 3);
  const inn = put(st, 'A.avatar', 'SD06-002');
  const buddy = vanilla(st, 'A.avatar');
  vanilla(st, 'B.avatar');
  for (let i = 0; i < 3; i++) put(st, 'B.life', 'SD01-003', { faceUp: false });
  st.phase = 'Battle';
  act(st, { type: 'declareAttack', atk: inn, life: st.zones['B.life'][0], by: 'A' });
  const pk = st.prompts.find(p => p.dest === 'eggKickDestroyOwn');
  ok(!!pk, 'SD06-002 ใช้เตะไข่ → ต้องทำลาย Avatar ฝ่ายเรา 1 ใบ');
  if (pk) { while (st.prompts[0] !== pk && st.prompts[0] && st.prompts[0].kind === 'react') act(st, { type: 'reactNo', by: st.prompts[0].chooser }); choose(st, buddy, 'A'); }
  ok(has(st, 'A.hell', buddy), 'SD06-002 ทำลาย Avatar ที่เลือก');

  st = fresh();
  fill(st, 'A', 3); fill(st, 'B', 3);
  put(st, 'A.construct', 'SD06-018');
  const pan = put(st, 'A.avatar', 'SD06-005');
  const ally = put(st, 'A.avatar', 'SD06-004');
  act(st, { type: 'destroyCard', k: ally, by: 'B' });
  const pr = st.prompts.find(p => p.dest === 'protectReplaceSelf');
  ok(!!pr, 'SD06-005 เสนอทำลายพันเรืองแทน');
  if (pr) choose(st, pan, 'A');
  ok(has(st, 'A.avatar', ally) && has(st, 'A.hell', pan), 'SD06-005 พันเรืองตายแทน');
});

run('BT08-004 น้าเอี๊ยด', () => {
  const st = fresh();
  put(st, 'A.avatar', 'BT08-004');
  const camp = put(st, 'A.construct', 'SD06-018');
  const ally = put(st, 'A.avatar', 'SD06-004');
  const sword = put(st, 'A.magic', 'SD06-017');
  st.inst[sword].attachedTo = ally;
  const base = +st.inst[ally].power;
  ok(P(st, camp) === 8, 'BT08-004 ค่ายบางระจัน POWER +2 (' + P(st, camp) + ')');
  ok(P(st, ally) >= base + 3, 'BT08-004 Avatar ค่าย +1 (ค่าย +1) + Mod ค่าย +1 (' + P(st, ally) + ' จาก ' + base + ')');
});

run('BT08-013 เปรตรัททาทุย', () => {
  const st = fresh();
  fill(st, 'A', 3); fill(st, 'B', 3);
  const queen = named(st, 'A.avatar', 'รัททาทุย นางพญา', { symbol: 'รัททาทุย' });
  const rat = named(st, 'A.hell', 'รัททาทุย ลูก', { symbol: 'รัททาทุย' });
  const k = put(st, 'A.hand', 'BT08-013', { cost: 0 });
  summon0(st, k);
  act(st, { type: 'chooseMode', k, opt: 0, by: 'A' });
  resolveAll(st, [queen, rat]);
  ok(has(st, 'A.hell', queen) && has(st, 'A.avatar', rat), 'BT08-013 เซ่นนางพญา → อัญเชิญรัททาทุยจากนรก');
});

run('SD07-020 ด่านเฮาโลก๋วน / BT07-024 คุณเก่งพลังช้าง', () => {
  const st = fresh();
  put(st, 'B.construct', 'SD07-020');
  const a1 = vanilla(st, 'A.avatar'), a2 = vanilla(st, 'A.avatar');
  st.inst[a1].grantedKeywords = [{ kw: 'สามัคคี', until: 'permanent' }];
  const u = act(st, { type: 'unity', k: a1, to: a2, by: 'A' });
  ok(!!u.deny, 'SD07-020 ฝ่ายตรงข้ามใช้สามัคคีไม่ได้ ' + (u.deny || ''));
  const st2 = fresh();
  const stolen = vanilla(st2, 'A.magic', { cardOwner: 'B' });
  const k = put(st2, 'A.hand', 'BT07-024', { cost: 0 });
  summon0(st2, k);
  resolveAll(st2, [stolen]);
  ok(has(st2, 'B.hell', stolen) && P(st2, k) === 7, 'BT07-024 ทำลาย Avatar ศัตรูใน Magic Zone → POWER +3 (' + P(st2, k) + ')');
});

console.log(`
${passed} passed, ${failures.length} failed`);
if (failures.length) { failures.forEach(f => console.log(" - " + f)); process.exit(1); }
