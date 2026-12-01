/* BT06 ไล่เช็คทั้งชุด — การ์ดที่ข้อมูลผิด/ใช้ op ที่ไม่มีในระบบ */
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


run('007 เคย์ / 008 ยอดนักบุญ / 015 อามัส / 016 จอย / 020 บอล', () => {
  const st = fresh({ phase: 'Battle', active: 'B', turn: 4, turnSeq: 4 });
  fill(st, 'A', 3); fill(st, 'B', 3);
  const kay = put(st, 'A.avatar', 'BT06-007');
  const knight = put(st, 'A.avatar', 'BT05-003');
  const sword = put(st, 'A.magic', 'BT05-064', { attachedTo: knight });
  const atk = vanilla(st, 'B.avatar', { power: 5 });
  act(st, { type: 'declareAttack', atk, def: knight, by: 'B' });
  const pr = st.prompts.find(p => p.dest === 'kaySword');
  ok(!!pr, '007 อัศวินถูกโจมตี → เสนอส่งดาบลงนรก');
  if (pr) { choose(st, sword, 'A'); resolveAll(st, [knight]); }
  ok(has(st, 'A.hell', sword) && P(st, knight) === 5, '007 ส่งดาบ → อัศวิน POWER +2 (' + P(st, knight) + ')');
  ok(!!kay, '007');
  const s2 = fresh();
  fill(s2, 'A', 3);
  const al = vanilla(s2, 'A.avatar');
  const mods = [1, 2, 3, 4].map(() => put(s2, 'A.magic', 'PRE0-001-2', { attachedTo: al }));
  const saint = put(s2, 'A.hand', 'BT06-008', { cost: 0 });
  summon0(s2, saint); resolveAll(s2);
  ok(mods.every(m => s2.inst[m].attachedTo === saint), '008 ย้ายน้ำใจมาสวมใบนี้');
  ok(P(s2, saint) >= 10, '008 สวมน้ำใจ 4 ใบ → POWER ตั้งต้น 10 (' + P(s2, saint) + ')');
  const s3 = fresh();
  const am = put(s3, 'A.avatar', 'BT06-015');
  const sv = put(s3, 'A.magic', 'BT07-045');
  ok(P(s3, am) === 1, '015 ข้ารับใช้ใน Magic Zone +1 (' + P(s3, am) + ')');
  const joy = put(s3, 'A.avatar', 'BT06-016');
  ok(!use(s3, joy).deny, '016 สั่งใช้ได้');
  resolveAll(s3, [sv]);
  ok(has(s3, 'A.avatar', sv), '016 อัญเชิญข้ารับใช้จาก Magic Zone');
  fill(s3, 'A', 2);
  act(s3, { type: 'endTurn', by: 'A' });
  ok(has(s3, 'A.magic', sv), '016 End Phase กลับ Magic Zone');
  const s4 = fresh();
  const ball = put(s4, 'A.avatar', 'BT06-020');
  put(s4, 'A.avatar', 'SD02-001'); put(s4, 'A.avatar', 'BT05-013');
  ok(P(s4, ball) === 3, '020 บอล + กุ่ย/นาย (' + P(s4, ball) + ')');
});

run('021 ฮิฟีสตัส / 022 แบงค์ผู้พิชิต / 025 เลอติ๊ก', () => {
  const st = fresh();
  const heph = put(st, 'A.hand', 'BT06-021');
  const con = put(st, 'A.hand', 'BT06-065');
  ok(!BoT.gemPayDenyMsg(st, [heph], con, 5), '021 จ่ายก่อสร้าง Construct = GEM 5');
  const s2 = fresh();
  const bk = put(s2, 'A.avatar', 'BT06-022');
  ['SD01-008', 'SD02-007', 'SD03-009', 'SD04-001', 'SD05-012'].forEach(c => put(s2, 'A.hell', c));
  ok(P(s2, bk) === 8, '022 แบงค์ชื่อต่างกัน 5 ชื่อในนรก → +2 (' + P(s2, bk) + ')');
  const s3 = fresh();
  fill(s3, 'A', 3);
  const conq = put(s3, 'A.hell', 'BT06-022');
  const four = ['SD02-007', 'SD05-012', 'SD08-009', 'SD09-012'].map(c => put(s3, 'A.avatar', c));
  ok(!use(s3, conq).deny, '022 สั่งใช้จากนรกได้');
  resolveAll(s3);
  ok(has(s3, 'A.avatar', conq) && four.every(id => has(s3, 'A.hell', id)), '022 ส่งแบงค์ 4 ใบลงนรก → อัญเชิญจากนรก');
  const s4 = fresh({ phase: 'Battle' });
  fill(s4, 'A', 3); fill(s4, 'B', 3);
  const lt = put(s4, 'A.avatar', 'BT06-025');
  const foe = vanilla(s4, 'B.avatar', { power: 1 });
  act(s4, { type: 'declareAttack', atk: lt, def: foe, by: 'A' });
  fightOut(s4);
  ok(has(s4, 'B.deck', foe), '025 ศัตรูที่ถูกทำลายกลับเข้า Deck');
});

run('033 เสาซินแสมงคล / 034 เสามงคล ทรงญี่ปุ่น / 036 เสนาธิการ / 038 แมมมอธ', () => {
  const st = fresh();
  fill(st, 'A', 3);
  const p1 = put(st, 'A.hell', 'BT02-024'), p2 = put(st, 'A.hell', 'CC01-018');
  fill(st, 'B', 3);
  const sx = put(st, 'A.avatar', 'BT02-025'), sp = put(st, 'A.avatar', 'BT02-024');
  const big = put(st, 'A.hand', 'BT06-033', { cost: 0 });
  ok(!use(st, big).deny, '033 สั่งใช้จากมือได้');
  resolveAll(st, [p1, p2], 10);
  ok(has(st, 'A.hell', sx) && !has(st, 'A.avatar', sp) && has(st, 'A.avatar', big), '033 ส่งซินแส+เสามงคลลงนรก → อัญเชิญ');
  ok(has(st, 'A.magic', p1) && has(st, 'A.magic', p2), '033 จุติ เสามงคลจากนรกไป Magic Zone หลายใบ');
  act(st, { type: 'destroyCard', k: big, by: 'B' });
  ok(has(st, 'A.avatar', big) && (has(st, 'A.hell', p1) || has(st, 'A.hell', p2)), '033 จะออกจากสนาม → ส่งเสามงคลใบอื่นแทน');
  const s2 = fresh();
  fill(s2, 'A', 3);
  const jp = put(s2, 'A.avatar', 'BT06-034');
  const pr = put(s2, 'A.hand', 'BT04-037');
  ok(!use(s2, jp).deny, '034 สั่งใช้ได้');
  resolveAll(s2, [pr]);
  ok(has(s2, 'A.avatar', pr) && P(s2, pr) === 4, '034 อัญเชิญผู้เจริญจากมือ POWER +1');
  act(s2, { type: 'endTurn', by: 'A' });
  ok(has(s2, 'A.hell', pr), '034 End Phase ส่งลงนรก');
  const s3 = fresh();
  fill(s3, 'A', 3);
  put(s3, 'A.avatar', 'BT03-028');
  const lo = vanilla(s3, 'B.avatar', { cost: 3 }), hi = vanilla(s3, 'B.avatar', { cost: 4 });
  summon0(s3, put(s3, 'A.hand', 'BT06-036', { cost: 0 }));
  const c3 = s3.prompts[0] ? BoT.promptCandidates(s3, s3.prompts[0]) : [];
  ok(c3.includes(lo) && !c3.includes(hi), '036 ทำลายได้เฉพาะ Cost น้อยกว่านิโคไล');
  const s4 = fresh();
  const mm = put(s4, 'A.avatar', 'BT06-038');
  const nm = put(s4, 'A.magic', 'PRE0-001-2');
  ok(!!act(s4, { type: 'attach', k: nm, to: mm, by: 'A' }).deny || !s4.inst[nm].attachedTo, '038 สวม Modification ไม่ได้');
});

run('040 / 046 / 049 / 051', () => {
  const st = fresh();
  fill(st, 'A', 3);
  const mc = put(st, 'A.hell', 'BT04-039');
  summon0(st, put(st, 'A.hand', 'BT06-040', { cost: 0 }));
  resolveAll(st, [mc]);
  ok(has(st, 'A.avatar', mc), '040 อัญเชิญแมวมัทฉะจากนรก');
  const s2 = fresh();
  fill(s2, 'A', 3);
  put(s2, 'A.avatar', 'SD01-001');
  const ea = vanilla(s2, 'B.avatar', { power: 4 });
  const ec = put(s2, 'B.construct', 'BT06-068');
  act(s2, { type: 'playMagic', k: put(s2, 'A.hand', 'BT06-046'), by: 'A' });
  let g = 0;
  while (s2.prompts[0] && g++ < 6) {
    const p = s2.prompts[0];
    if (p.kind === 'react') { act(s2, { type: 'reactNo', by: p.chooser }); continue; }
    if (p.kind === 'chooseMode') { act(s2, { type: 'chooseMode', k: p.src, opt: 2, by: 'A' }); continue; }
    choose(s2, BoT.promptCandidates(s2, p).includes(ec) ? ec : ea);
  }
  ok(P(s2, ea) === 2 && P(s2, ec) === s2.inst[ec].power - 2, '046 มีพระอิศวร → ลดทั้ง Avatar และ Construct');
  const s3 = fresh();
  fill(s3, 'A', 2);
  ['SD04-006', 'BT06-043', 'BT06-044'].forEach(c => put(s3, 'A.avatar', c));
  const t1 = put(s3, 'A.deck', 'SD04-010', { faceUp: false }), t2 = put(s3, 'A.deck', 'BT04-031', { faceUp: false }), t3 = put(s3, 'A.deck', 'SD04-010', { faceUp: false });
  const eh = vanilla(s3, 'B.hand'), ef = vanilla(s3, 'B.avatar');
  act(s3, { type: 'playMagic', k: put(s3, 'A.hand', 'BT06-049'), by: 'A' });
  resolveAll(s3, [t1, t2, t3]);
  ok(has(s3, 'B.hell', eh) && has(s3, 'B.hell', ef), '049 ส่งการ์ดฝ่ายตรงข้ามบนสนาม/มือลงนรก');
  ok(has(s3, 'A.avatar', t1) && has(s3, 'A.avatar', t2) && !has(s3, 'A.avatar', t3), '049 อัญเชิญทหารชื่อไม่ซ้ำ');
});

run('054 / 055 / 056 / 058 / 059', () => {
  const st = fresh();
  const naga = vanilla(st, 'A.avatar', { name: 'นาคทดสอบ', symbol: 'สัตว์วิเศษ', power: 3 });
  const orb = put(st, 'A.magic', 'BT06-054');
  act(st, { type: 'attach', k: orb, to: naga, by: 'A' });
  ok(st.inst[orb].attachedTo === naga && P(st, naga) === 5, '054 สวมนาค POWER +2');
  const other = vanilla(st, 'A.avatar');
  const orb2 = put(st, 'A.magic', 'BT06-054');
  act(st, { type: 'attach', k: orb2, to: other, by: 'A' });
  ok(st.inst[orb2].attachedTo !== other, '054 สวมใบที่ไม่ใช่นาคไม่ได้');
  const s2 = fresh({ phase: 'Battle' });
  fill(s2, 'B', 3);
  for (let i = 0; i < 4; i++) put(s2, 'A.deck', 'BT07-050', { faceUp: false });
  const sol = put(s2, 'A.avatar', 'SD04-010');
  put(s2, 'A.magic', 'BT06-055', { attachedTo: sol });
  const foe = vanilla(s2, 'B.avatar', { power: 0 });
  act(s2, { type: 'declareAttack', atk: sol, def: foe, by: 'A' });
  ok(!s2.inst[sol].tapped, '055 โจมตี → ธรณีสูบเจอ Magic → ตื่น');
  const s3 = fresh({ phase: 'Battle' });
  fill(s3, 'A', 3); fill(s3, 'B', 3);
  const so = put(s3, 'A.avatar', 'SD04-010');
  put(s3, 'A.magic', 'BT06-056', { attachedTo: so });
  const f3 = vanilla(s3, 'B.avatar', { power: 4 });
  act(s3, { type: 'declareAttack', atk: so, def: f3, by: 'A' });
  fightOut(s3);
  ok(has(s3, 'B.hell', f3) && has(s3, 'A.hell', so), '056 ชนะแล้วทำลายโฮสต์หลังการต่อสู้');
  const s4 = fresh();
  const kn = put(s4, 'A.avatar', 'BT05-003');
  put(s4, 'A.magic', 'BT06-058', { attachedTo: kn });
  s4.active = 'B'; s4.turn = 4; s4.turnSeq = 4;
  fill(s4, 'A', 3); fill(s4, 'B', 3);
  put(s4, 'B.avatar', 'BT07-029');
  act(s4, { type: 'playMagic', k: put(s4, 'B.hand', 'BT09-055'), by: 'B' });
  resolveAll(s4, [kn]);
  ok(has(s4, 'A.avatar', kn), '058 โฮสต์ตื่นอยู่ ไม่ถูกทำลายด้วย Magic');
  const s5 = fresh();
  fill(s5, 'A', 3); fill(s5, 'B', 3);
  [1, 2, 3, 4].forEach(() => vanilla(s5, 'B.avatar'));
  act(s5, { type: 'playMagic', k: put(s5, 'A.hand', 'BT06-059'), by: 'A' });
  resolveAll(s5);
  ok(s5.zones['B.avatar'].length === 3, '059 ส่ง Avatar เกิน 3 ใบลงนรก');
  ok(!!act(s5, { type: 'summon', k: vanilla(s5, 'B.hand', { cost: 0 }), to: 'B.avatar', payIds: [], by: 'B' }).deny || s5.zones['B.avatar'].length === 3, '059 อัญเชิญเกิน 3 ไม่ได้');
});

run('061 / 065 / 066 / 067 / 068 / 069', () => {
  const st = fresh();
  put(st, 'land', 'BT06-061', { controller: 'A' });
  const bank = put(st, 'A.hand', 'SD03-009');
  ok(BoT.effCost(st, bank) === 2, '061 แบงค์บนมือ Cost -1');
  const target = put(st, 'A.hand', 'BT07-021');
  ok(!BoT.gemPayDenyMsg(st, [bank], target, 6), '061 Gem แบงค์บนมือเป็นไร้สี (จ่ายได้)');
  const s2 = fresh({ active: 'B', turn: 4, turnSeq: 4 });
  fill(s2, 'A', 3); fill(s2, 'B', 3);
  put(s2, 'A.construct', 'BT06-065');
  [1, 2, 3].forEach(() => vanilla(s2, 'A.hand'));
  const god = put(s2, 'A.deck', 'BT05-005', { faceUp: false });
  const other2 = put(s2, 'A.deck', 'SD02-007', { faceUp: false });
  act(s2, { type: 'endTurn', by: 'B' });
  let g2 = 0; while (s2.prompts[0] && s2.prompts[0].dest !== 'scoutHandRestBottom' && g2++ < 4) act(s2, { type: 'skipPrompt', by: s2.prompts[0].chooser });
  if (s2.prompts[0] && s2.prompts[0].dest === 'scoutHandRestBottom') choose(s2, god, 'A');
  ok(has(s2, 'A.hand', god) && s2.zones['A.deck'][0] === other2, '065 Draw Phase สอดแนม 2 เอาเทพขึ้นมือแทนจั่ว ที่เหลือใต้ Deck');
  const s3 = fresh();
  put(s3, 'A.avatar', 'BT06-014');
  const ship = put(s3, 'A.construct', 'BT06-066');
  const h5 = put(s3, 'B.hell', 'BT06-022'), h2 = put(s3, 'B.hell', 'SD02-007');
  ok(!use(s3, ship).deny, '066 สั่งใช้ได้');
  const c = s3.prompts[0] ? BoT.promptCandidates(s3, s3.prompts[0]) : [];
  ok(c.includes(h5) && !c.includes(h2), '066 เลือกได้เฉพาะ Cost ≥5');
  resolveAll(s3, [h5]);
  ok(has(s3, 'A.magic', h5) && s3.inst[h5].name === 'ข้ารับใช้ของ มนุษย์ดาว R18', '066 เป็นข้ารับใช้ใน Magic Zone เรา');
  const s4 = fresh();
  put(s4, 'A.construct', 'BT06-067');
  const cheap = vanilla(s4, 'A.avatar', { cost: 2 }), pricey = vanilla(s4, 'A.avatar', { cost: 3 });
  ok(BoT.hasKw(s4, cheap, 'สามัคคี') && !BoT.hasKw(s4, pricey, 'สามัคคี'), '067 Cost ≤2 ได้สามัคคี');
  const s5 = fresh({ phase: 'Battle' });
  fill(s5, 'A', 3); fill(s5, 'B', 3);
  put(s5, 'B.construct', 'BT06-068');
  put(s5, 'B.life', 'BT01-051', { faceUp: false });
  const at = vanilla(s5, 'A.avatar');
  ok(!!act(s5, { type: 'declareAttack', atk: at, life: s5.zones['B.life'][0], by: 'A' }).deny, '068 โจมตี LIFE ไม่ได้');
  const s6 = fresh();
  fill(s6, 'A', 4);
  put(s6, 'A.construct', 'BT06-069');
  act(s6, { type: 'playMagic', k: put(s6, 'A.hand', 'SD04-016'), by: 'A' });
  resolveAll(s6);
  const r2 = act(s6, { type: 'playMagic', k: put(s6, 'A.hand', 'SD04-016'), by: 'A' });
  ok(!r2.deny, '069 ใช้ใบดำใบแดงได้หลายใบต่อเทิร์น ' + (r2.deny || ''));
});

console.log(`
${passed} passed, ${failures.length} failed`);
if (failures.length) { failures.forEach(f => console.log(" - " + f)); process.exit(1); }
