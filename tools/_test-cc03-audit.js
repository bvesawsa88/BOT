/* CC03 ไล่เช็คทั้งชุด — การ์ดที่ข้อมูลผิด/ใช้ op ที่ไม่มีในระบบ */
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


run('027 จิวยี่', () => {
  const st = fresh();
  fill(st, 'A', 3);
  const ship = put(st, 'A.deck', 'BT12-074', { faceUp: false });
  summon0(st, put(st, 'A.hand', 'CC03-027', { cost: 0 }));
  choose(st, ship);
  ok(has(st, 'A.construct', ship), '027 สอดแนมแล้วก่อสร้างเรือรบโบราณ');
});

run('030 จ่ามะนาวแขนเหล็ก', () => {
  const st = fresh({ active: 'B', turn: 4, turnSeq: 4 });
  fill(st, 'A', 3);
  const lemon = put(st, 'A.avatar', 'BT01-014');
  const arm = put(st, 'A.hand', 'CC03-030');
  for (let i = 0; i < 4; i++) put(st, 'A.life', 'SD01-003', { faceUp: true });
  act(st, { type: 'destroyCard', k: lemon, by: 'B' });
  const pr = st.prompts.find(p => p.kind === 'react' && (p.options || []).includes(arm));
  ok(!!pr, '030 จ่ามะนาวถูกทำลาย → เสนอสั่งใช้จากมือ');
  if (pr) { while (st.prompts[0] !== pr) act(st, { type: 'reactNo', by: st.prompts[0].chooser }); choose(st, arm, 'A'); }
  ok(has(st, 'A.avatar', arm), '030 สาหัส → อัญเชิญได้โดยไม่จ่าย Cost');
});

run('031 หลินอัน', () => {
  const st = fresh();
  put(st, 'A.avatar', 'CC03-031');
  const snow = put(st, 'A.avatar', 'BT07-020');
  const foeAv = vanilla(st, 'B.avatar');
  st.buffs.push({ k: snow, amt: -2, until: 'endOfTurn', from: foeAv });
  ok(P(st, snow) === 4, '031 ผลลด POWER จาก Avatar ฝ่ายตรงข้ามต่อ "หิมะ" กลายเป็นเพิ่ม (' + P(st, snow) + ')');
  const st2 = fresh();
  const h = put(st2, 'A.hand', 'CC03-031');
  for (let i = 0; i < 10; i++) put(st2, 'A.hell', 'BT07-020');
  ok(BoT.effCost(st2, h) === 2, '031 นรกมีทหารหิมะ 10 ใบ → Cost -2');
});

run('032 พี่หน่วง', () => {
  const st = fresh();
  fill(st, 'A', 3);
  const n = put(st, 'A.avatar', 'CC03-032');
  const foe = vanilla(st, 'B.avatar');
  vanilla(st, 'A.hand'); vanilla(st, 'A.hand');
  ok(!use(st, n).deny, '032 สั่งใช้ได้');
  resolveAll(st, [foe]);
  ok(has(st, 'A.magic', foe) && has(st, 'A.magic', n), '032 ยึดศัตรู + ย้ายตัวเองไป Magic Zone');
  act(st, { type: 'endTurn', by: 'A' }); act(st, { type: 'endTurn', by: 'B' });
  if (st.phase !== 'Main') act(st, { type: 'setPhase', phase: 'Main', by: 'A' });
  ok(has(st, 'A.avatar', n), '032 Main Phase ถัดไป อัญเชิญตัวเองกลับ');
});

run('034 กาลู / 035 อะปัด / 055 ปลดอาวุสสิวะ / 056 เฮือกสุดท้าย', () => {
  const st = fresh();
  fill(st, 'A', 5); fill(st, 'B', 3);
  put(st, 'A.avatar', 'CC03-034');
  const ap = put(st, 'A.avatar', 'CC03-035');
  const foe = vanilla(st, 'B.avatar', { power: 3 });
  use(st, ap);
  const h0 = st.zones['A.hand'].length;
  const k1 = put(st, 'A.hand', 'CC03-055');
  act(st, { type: 'playMagic', k: k1, by: 'A' });
  resolveAll(st, [foe]);
  ok(has(st, 'B.hell', foe), '055 POWER -3 เหลือ 0 → ทำลาย');
  ok(st.zones['A.hand'].length === h0 + 1, '034 ใช้ "คาถา" → จั่ว 1');
  const k2 = put(st, 'A.hand', 'BT07-051');
  const fx = act(st, { type: 'playMagic', k: k2, by: 'A' });
  ok(!fx.deny || !/ครบ 1 ครั้ง/.test(fx.deny), '035 ใช้คาถาเพิ่มได้ 1 ใบ ' + (fx.deny || ''));
  const s2 = fresh();
  fill(s2, 'A', 6);
  const last = put(s2, 'A.hand', 'CC03-056');
  ok(!!act(s2, { type: 'playMagic', k: last, by: 'A' }).deny, '056 ไม่สาหัส → ใช้ไม่ได้');
});

run('039 ราชา รด. / 040 รถถังเฟืองเหล็ก', () => {
  const st = fresh();
  const king = put(st, 'A.avatar', 'CC03-039');
  summon0(st, put(st, 'A.hand', 'SD04-009', { cost: 0 }));
  ok(P(st, king) === 2, '039 ทหารเข้ามาใน Avatar Zone → +1 (' + P(st, king) + ')');
  const s2 = fresh({ phase: 'Battle' });
  const tank = put(s2, 'A.avatar', 'CC03-040');
  const foe = vanilla(s2, 'B.avatar');
  ok(!!act(s2, { type: 'declareAttack', atk: tank, def: foe, by: 'A' }).deny, '040 สวมไม่ถึง 2 ใบ → โจมตีไม่ได้');
});

run('054 เครื่องบิน Super Air / 059 มนุษย์ดัดแปลง', () => {
  const st = fresh();
  summon0(st, put(st, 'A.hand', 'SD01-007', { cost: 0 }));
  const plane = put(st, 'A.hand', 'CC03-054');
  ok(!!act(st, { type: 'playMagic', k: plane, by: 'A' }).deny, '054 อัญเชิญ Avatar อื่นไปแล้ว → ใช้ไม่ได้');
  const s2 = fresh();
  summon0(s2, put(s2, 'A.hand', 'BT05-035', { cost: 0 }));
  ok(!act(s2, { type: 'playMagic', k: put(s2, 'A.hand', 'CC03-054'), by: 'A' }).deny, '054 อัญเชิญแค่ Super Air → ใช้ได้');
  ok(BoT.effectOf('CC03-059').hostSymbolReplace === 'หุ่นยนต์', '059 เปลี่ยน Symbol ผู้สวมเป็นหุ่นยนต์ตามข้อความ');
});

console.log(`
${passed} passed, ${failures.length} failed`);
if (failures.length) { failures.forEach(f => console.log(" - " + f)); process.exit(1); }
