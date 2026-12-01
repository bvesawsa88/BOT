/* BT05 ไล่เช็คทั้งชุด — การ์ดที่ข้อมูลผิด/ใช้ op ที่ไม่มีในระบบ */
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


run('001 กุ่ย / 002 แมลงปอนางพญา / 012 เจนนี่', () => {
  const st = fresh();
  fill(st, 'A', 3); fill(st, 'B', 3);
  const gui = put(st, 'A.avatar', 'BT05-001', { summonPaidExact: true });
  const junk = vanilla(st, 'A.hand');
  act(st, { type: 'destroyCard', k: gui, by: 'B' });
  ok(st.prompts[0] && st.prompts[0].dest === 'surviveDiscard', '001 พอดี → เสนอทิ้งการ์ดแทนการถูกทำลาย');
  choose(st, junk, 'A');
  ok(has(st, 'A.avatar', gui) && has(st, 'A.hell', junk), '001 ทิ้งการ์ด → ไม่ถูกทำลาย');
  const s1 = fresh();
  fill(s1, 'A', 3); fill(s1, 'B', 3);
  const g2 = put(s1, 'A.avatar', 'BT05-001');
  vanilla(s1, 'A.hand');
  act(s1, { type: 'destroyCard', k: g2, by: 'B' });
  ok(has(s1, 'A.hell', g2), '001 ไม่ได้อัญเชิญแบบพอดี → ถูกทำลายปกติ');
  const s2 = fresh();
  fill(s2, 'A', 3);
  const q = put(s2, 'A.hand', 'BT05-002');
  put(s2, 'A.hell', 'BT02-032'); put(s2, 'A.hell', 'BT03-037');
  ok(BoT.effCost(s2, q) === 8, '002 Cost บนมือลดตามแมลงปอในนรก (' + BoT.effCost(s2, q) + ')');
  const qq = put(s2, 'A.avatar', 'BT05-002');
  const d1 = put(s2, 'A.avatar', 'BT01-011');
  ok(P(s2, qq) === 6, '002 POWER + แมลงปอใบอื่น (' + P(s2, qq) + ')');
  const same = put(s2, 'A.hell', 'BT01-011'), diff = put(s2, 'A.hell', 'BT02-012');
  ok(!use(s2, qq).deny, '002 สั่งใช้ได้');
  resolveAll(s2, [d1, same, diff]);
  ok(has(s2, 'A.hell', d1) && has(s2, 'A.avatar', diff) && !has(s2, 'A.avatar', same), '002 เซ่นแมลงปอ → อัญเชิญแมลงปอชื่ออื่นจากนรก');
  const s3 = fresh();
  put(s3, 'B.avatar', 'BT05-012');
  const hz = put(s3, 'A.hell', 'BT02-032');
  const r = act(s3, { type: 'summon', k: hz, to: 'A.avatar', payIds: [], by: 'A', free: true });
  ok(!!r.deny || !has(s3, 'A.avatar', hz), '012 เจนนี่บนสนาม → อัญเชิญจากนรกไม่ได้');
});

run('026 เฮล่า / 037 หมาเครื่องบิน / 038 ผู้โดยสาร / 041 จ่ายุทธ', () => {
  const st = fresh();
  fill(st, 'A', 6);
  const hela = put(st, 'A.avatar', 'BT05-026');
  ok(!use(st, hela).deny, '026 สั่งใช้ได้');
  act(st, { type: 'chooseMode', k: hela, opt: 2, by: 'A' });
  resolveAll(st, [hela]);
  ok(st.zones['A.hell'].length === 3 && P(st, hela) === 5, '026 ธรณีสูบ 3 → POWER +3 (' + P(st, hela) + ')');
  const s2 = fresh();
  const dog = put(s2, 'A.avatar', 'BT05-037');
  ok(!BoT.hasKw(s2, dog, 'เตะไข่'), '037 ไม่มีเครื่องบิน → ไม่มีเตะไข่');
  put(s2, 'A.avatar', 'BT05-035');
  ok(!BoT.hasKw(s2, dog, 'เตะไข่'), '037 Super Air อื่น (ไม่ใช่เครื่องบิน) ไม่นับ');
  const plane = vanilla(s2, 'A.avatar', { name: 'เครื่องบิน Super Air' });
  ok(BoT.hasKw(s2, dog, 'เตะไข่'), '037 มีเครื่องบิน Super Air → เตะไข่');
  ok(!!plane, '037');
  const s3 = fresh();
  fill(s3, 'A', 3); fill(s3, 'B', 3);
  const tank = put(s3, 'A.avatar', 'SD04-004');
  const sgt = put(s3, 'A.avatar', 'BT05-041');
  ok(!use(s3, sgt).deny, '041 สั่งใช้ได้');
  resolveAll(s3, [tank]);
  ok(s3.inst[sgt].attachedTo === tank, '041 สวมให้รถถัง');
  s3.phase = 'Battle';
  const foe = vanilla(s3, 'B.avatar', { symbol: 'ต่างชาติ', power: 9 });
  act(s3, { type: 'declareAttack', atk: tank, def: foe, by: 'A' });
  fightOut(s3);
  ok(s3.zones['B.deck'][0] === foe, '041 รถถังต่อสู้กับต่างชาติ → คู่ต่อสู้ไปใต้ Deck');
});

run('049 / 056 / 061 / 067 / 068 / 069', () => {
  const st = fresh();
  fill(st, 'A', 3);
  const loot = vanilla(st, 'B.hand', { type: 'Avatar', cost: 1, gem: 2 });
  act(st, { type: 'playMagic', k: put(st, 'A.hand', 'BT05-049'), by: 'A' });
  resolveAll(st);
  ok(has(st, 'A.hand', loot), '049 สุ่มหยิบการ์ดจากมือฝ่ายตรงข้าม');
  ok(!!act(st, { type: 'summon', k: loot, to: 'A.avatar', payIds: [], by: 'A' }).deny, '049 การ์ดที่หยิบมา ใช้อัญเชิญไม่ได้ (ใช้ได้แค่เป็น Cost)');
  fill(st, 'B', 3);
  act(st, { type: 'endTurn', by: 'A' });
  ok(has(st, 'B.hand', loot), '049 จบเทิร์นคืนการ์ด');
  const s2 = fresh();
  fill(s2, 'A', 3);
  const ghost = vanilla(s2, 'A.avatar', { symbol: 'เปรต' });
  const f1 = put(s2, 'A.deck', 'BT01-046', { faceUp: false }), f2 = put(s2, 'A.deck', 'BT01-045', { faceUp: false });
  act(s2, { type: 'playMagic', k: put(s2, 'A.hand', 'BT05-056'), by: 'A' });
  let g = 0;
  while (s2.prompts[0] && g++ < 6) {
    const p = s2.prompts[0];
    if (p.kind === 'react') { act(s2, { type: 'reactNo', by: p.chooser }); continue; }
    if (p.kind === 'chooseMode') { act(s2, { type: 'chooseMode', k: p.src, opt: 0, by: 'A' }); continue; }
    choose(s2, ghost);
  }
  ok(s2.inst[f1].attachedTo === ghost && s2.inst[f2].attachedTo === ghost, '056 สวมตีพ่อ+ตีแม่จาก Deck ให้เปรต');
  const s3 = fresh();
  fill(s3, 'A', 3);
  const tank = put(s3, 'A.avatar', 'SD04-004');
  const ranger = put(s3, 'A.hand', 'SD04-002');
  put(s3, 'land', 'BT05-067', { controller: 'A' });
  ok(!use(s3, s3.zones['land'][0]).deny, '067 สั่งใช้ได้');
  resolveAll(s3, [ranger, tank]);
  ok(s3.inst[ranger].attachedTo === tank, '067 นำ Tank Ranger จากมือสวมให้รถถัง');
  const s4 = fresh();
  fill(s4, 'A', 3); fill(s4, 'B', 3);
  const zero = vanilla(s4, 'B.avatar', { power: 0 });
  act(s4, { type: 'playMagic', k: put(s4, 'A.hand', 'BT05-068'), by: 'A' });
  resolveAll(s4);
  ok(has(s4, 'B.hell', zero), '068 ทรายดูด: Avatar POWER 0 ถูกทำลาย');
  const s5 = fresh();
  put(s5, 'land', 'BT05-069', { controller: 'A' });
  const giant = vanilla(s5, 'A.hand', { symbol: 'ยักษ์', power: 4, gem: 0 });
  const tgt = vanilla(s5, 'A.hand', { symbol: 'ยักษ์', cost: 4 });
  ok(!BoT.gemPayDenyMsg(s5, [giant], tgt, 4), '069 กรุงลงกา: ใช้ POWER ยักษ์บนมือแทน GEM');
});

console.log(`
${passed} passed, ${failures.length} failed`);
if (failures.length) { failures.forEach(f => console.log(" - " + f)); process.exit(1); }
