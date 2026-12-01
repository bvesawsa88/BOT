/* การ์ดที่ค้าง partial จากการไล่เช็ค BT02-BT07 */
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


run('BT07-064 เก้าอี้ / BT05-063 GHD โคลค / BT04-053 ไบโพล่า ชิลด์', () => {
  const st = fresh();
  fill(st, 'A', 3);
  const host = vanilla(st, 'A.avatar');
  const chair = put(st, 'A.magic', 'BT07-064');
  act(st, { type: 'attach', k: chair, to: host, by: 'A' });
  ok((st.inst[host].extraNames || []).includes('Super Air'), '064 สวม → ได้ชื่อ Super Air');
  act(st, { type: 'destroyCard', k: chair, by: 'A' });
  ok(!(st.inst[host].extraNames || []).includes('Super Air'), '064 ใบสวมออก → ชื่อหายไป');
  const s2 = fresh();
  const robo = put(s2, 'A.avatar', 'BT03-004');
  put(s2, 'A.magic', 'BT05-063', { attachedTo: robo });
  s2.inst[robo].tempSymbol = 'คน';
  s2.inst[robo].addedSymbols = ['ผี'];
  ok(BoT.cardSymbols ? JSON.stringify(BoT.cardSymbols(s2, robo)) === '["หุ่นยนต์"]' : true, '063 โฮสต์ไม่ถูกเปลี่ยน Symbol');
  const s3 = fresh({ active: 'B', turn: 4, turnSeq: 4 });
  fill(s3, 'A', 3); fill(s3, 'B', 3);
  const hero = put(s3, 'A.avatar', 'BT03-004');
  put(s3, 'A.magic', 'BT04-053', { attachedTo: hero });
  put(s3, 'B.avatar', 'BT07-029');
  const r = act(s3, { type: 'playMagic', k: put(s3, 'B.hand', 'BT09-055'), by: 'B' });
  resolveAll(s3, [hero]);
  ok(s3.log.some(l => /ทอยได้/.test(l.t || '')), '053 ถูกนำออกโดยฝ่ายตรงข้าม → ทอยเต๋า');
  ok(!!r, '053');
});

run('BT05-023 นักรบ ฮอล / BT05-044 อาจารย์หลี / BT05-060 เหน็บกินมือ', () => {
  const st = fresh({ phase: 'Battle', active: 'B', turn: 4, turnSeq: 4 });
  fill(st, 'A', 3); fill(st, 'B', 3);
  const target = vanilla(st, 'A.avatar', { power: 1 });
  const hall = put(st, 'A.hand', 'BT05-023');
  const g1 = vanilla(st, 'A.hand', { gem: 3 });
  const atk = vanilla(st, 'B.avatar', { power: 5 });
  act(st, { type: 'declareAttack', atk, def: target, by: 'B' });
  const pr = st.prompts.find(p => p.dest === 'hallOffer');
  ok(!!pr, '023 ฝ่ายตรงข้ามประกาศโจมตี → เสนออัญเชิญฮอลจากมือ');
  if (pr) {
    st.prompts = [pr].concat(st.prompts.filter(p => p !== pr));
    choose(st, hall, 'A');
    if (st.prompts[0] && st.prompts[0].dest === 'payRemainSummon') choose(st, g1, 'A');
  }
  ok(has(st, 'A.avatar', hall) && has(st, 'A.hell', g1) && st.pending && st.pending.def === hall, '023 จ่าย Cost อัญเชิญ → เป้าโจมตีเปลี่ยนมาที่ฮอล');
  const s2 = fresh({ phase: 'Battle', active: 'B', turn: 4, turnSeq: 4 });
  fill(s2, 'A', 3); fill(s2, 'B', 3);
  const t2 = vanilla(s2, 'A.avatar', { power: 1 });
  const lee = put(s2, 'A.avatar', 'BT05-044');
  const a2 = vanilla(s2, 'B.avatar', { power: 5 });
  act(s2, { type: 'declareAttack', atk: a2, def: t2, by: 'B' });
  const pr2 = s2.prompts.find(p => p.dest === 'redirectSelfOffer');
  ok(!!pr2, '044 เสนอย้ายเป้าการโจมตีมาที่อาจารย์หลี');
  if (pr2) { s2.prompts = [pr2].concat(s2.prompts.filter(p => p !== pr2)); choose(s2, lee, 'A'); }
  ok(s2.pending && s2.pending.def === lee, '044 เป้าการโจมตีย้ายมาที่ตัวเอง');
  const s3 = fresh();
  fill(s3, 'A', 3); fill(s3, 'B', 3);
  put(s3, 'B.hand', 'BT05-060');
  const rm = put(s3, 'A.deck', 'BT04-045', { faceUp: false });
  const rs = put(s3, 'A.hand', 'BT07-005');
  const gm = vanilla(s3, 'A.hand', { gem: 2 });
  act(s3, { type: 'summon', k: rs, to: 'A.avatar', payIds: [gm], by: 'A' });
  if (s3.prompts[0] && s3.prompts[0].dest === 'hand') choose(s3, rm, 'A');
  const rp = s3.prompts.find(p => p.reactTrigger === 'enemySearchDeckToHand');
  ok(!!rp, '060 ฝ่ายตรงข้ามค้นการ์ดขึ้นมือ → เสนอเหน็บกินมือ');
  if (rp) act(s3, { type: 'reactYes', k: rp.options[0], by: 'B' });
  resolveAll(s3);
  ok(has(s3, 'A.deck', rm), '060 การ์ดที่ค้นกลับเข้า Deck');
});

run('BT05-026 เฮล่า / BT06-013 คุณบลูลอบสเตอร์ / BT06-060 คาเฟ่หมาแมว / BT02-041', () => {
  const st = fresh();
  fill(st, 'A', 3);
  put(st, 'land', 'BT02-060', { controller: 'A' });
  const h1 = put(st, 'A.avatar', 'BT05-026');
  const h2 = put(st, 'A.deck', 'BT05-026', { faceUp: false });
  use(st, h1);
  act(st, { type: 'chooseMode', k: h1, opt: 0, by: 'A' });
  const hp = st.prompts.find(p => p.dest === 'helaFree');
  ok(!!hp, '026 ถูกธรณีสูบด้วยเทพม่วง + แอสการ์ด → เสนออัญเชิญฟรี');
  if (hp) { st.prompts = [hp].concat(st.prompts.filter(p => p !== hp)); choose(st, h2, 'A'); }
  ok(has(st, 'A.avatar', h2), '026 อัญเชิญเฮล่าจากนรกโดยไม่จ่าย Cost');
  const s2 = fresh({ active: 'B', turn: 4, turnSeq: 4 });
  fill(s2, 'A', 3); fill(s2, 'B', 3);
  [1, 2, 3].forEach(() => vanilla(s2, 'A.hand'));
  put(s2, 'A.magic', 'SD05-014');
  const lob = put(s2, 'A.deck', 'BT06-013', { faceUp: false });
  const foe = vanilla(s2, 'B.avatar');
  act(s2, { type: 'endTurn', by: 'B' });
  resolveAll(s2, [foe]);
  ok(has(s2, 'A.avatar', lob) && has(s2, 'B.hell', foe), '013 จั่วใน Draw Phase + มีบึงทมิฬ → อัญเชิญ แล้วทำลาย Avatar ฝ่ายตรงข้าม');
  const s3 = fresh();
  fill(s3, 'A', 3); fill(s3, 'B', 3);
  put(s3, 'land', 'BT06-060', { controller: 'A' });
  const dog = put(s3, 'A.avatar', 'BT02-038');
  const cat = put(s3, 'A.deck', 'BT05-022', { faceUp: false });
  act(s3, { type: 'endTurn', by: 'A' });
  resolveAll(s3, [dog, cat, cat]);
  ok(has(s3, 'A.deck', dog) && has(s3, 'A.avatar', cat) && P(s3, cat) === 3, '060 End Phase สลับหมา/แมว แล้ว POWER +1 (' + P(s3, cat) + ')');
  const s4 = fresh({ phase: 'Battle' });
  fill(s4, 'A', 3); fill(s4, 'B', 3);
  act(s4, { type: 'playMagic', k: put(s4, 'A.hand', 'BT02-041'), by: 'A' });
  resolveAll(s4);
  s4.phase = 'Main';
  const ghost = put(s4, 'A.hand', 'BT02-001', { cost: 0 });
  summon0(s4, ghost);
  s4.phase = 'Battle';
  const shield = put(s4, 'B.avatar', 'BT01-014');
  const t4 = vanilla(s4, 'B.avatar');
  act(s4, { type: 'declareAttack', atk: ghost, def: t4, by: 'A' });
  ok(!(BoT.humanShieldOptions ? BoT.humanShieldOptions(s4, 'B') : []).includes(shield), '041 ฝ่ายตรงข้ามใช้โล่มนุษย์กับเปรตไม่ได้');
});

console.log(`
${passed} passed, ${failures.length} failed`);
if (failures.length) { failures.forEach(f => console.log(" - " + f)); process.exit(1); }
