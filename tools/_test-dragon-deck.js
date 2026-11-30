/* เด็คมังกร — ช่องว่างที่ _test-bt12.js ยังไม่ครอบ: ต่อสู้แล้ว -2 · การ์ดที่ "นับเป็น มังกร ด้วย" (จักรพรรดิมังกรแห่งภาคีมะม่วง) */
const fs = require('fs');
const path = require('path');
const BoT = require('../js/engine.js');
const cards = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/cards.json'), 'utf8'));
BoT.loadEffects(JSON.parse(fs.readFileSync(path.join(__dirname, '../data/effects-all.json'), 'utf8')));

const byCode = code => cards.find(c => c.code === code && c.image === code + '.png') || cards.find(c => c.code === code);
const byName = n => cards.find(c => c.name.includes(n));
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
function put(st, zone, key, extra) {
  const c = /^[A-Z]+\d*-\d/.test(key) ? byCode(key) : byName(key);
  if (!c) throw new Error('missing ' + key);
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
const vanilla = (st, zone, over) => {
  const k = put(st, zone, 'BT12-053', Object.assign({ name: 'ทดสอบ', code: 'TEST', symbol: 'สัตว์', color: 'แดง', power: 3, cost: 3, gem: 1, effect: '' }, over));
  return k;
};
const act = (st, a) => BoT.applyAction(st, Object.assign({ seed: 7 }, a));
const use = (st, k, by) => act(st, { type: 'activateAbility', k, by: by || 'A' });
const choose = (st, k, by) => act(st, { type: 'chooseTarget', k, by: by || (st.prompts[0] && st.prompts[0].chooser) });
const skip = (st, by) => act(st, { type: 'skipPrompt', by: by || (st.prompts[0] && st.prompts[0].chooser) });
/* ปล่อยหน้าต่างขัดเวทของอีกฝ่าย */
function drain(st) {
  let n = 0;
  while (st.prompts[0] && st.prompts[0].kind === 'react' && st.prompts[0].magicNegate && n++ < 4) act(st, { type: 'reactNo', by: st.prompts[0].chooser });
}
function playM(st, k, by) {
  const fx = act(st, { type: 'playMagic', k, by });
  if (!fx.deny) drain(st);
  return fx;
}
const mode = (st, opt) => act(st, { type: 'chooseMode', k: st.prompts[0] && st.prompts[0].src, opt, by: st.prompts[0] && st.prompts[0].chooser });
const P = (st, k) => BoT.effPower(st, k);
const has = (st, z, k) => (st.zones[z] || []).includes(k);
function fill(st, side, n) { for (let i = 0; i < n; i++) vanilla(st, side + '.deck', { name: 'เด็ค' + i }); }

function run(title, fn) {
  try { fn(); } catch (e) { failures.push(title + ': ' + e.message); console.error('ERROR', title, e.stack.split('\n').slice(0, 3).join(' | ')); }
}

/* 1) อัตโนมัติ เมื่อต่อสู้กับ Symbol X: POWER -2 จนจบการต่อสู้ (ทั้งโจมตีและตั้งรับ) */
[['BT12-013', 'นรก'], ['BT12-028', 'สัตว์'], ['BT12-041', 'เทพ'], ['BT12-052', 'คน']].forEach(([code, sym]) => run(code + ' ต่อสู้กับ ' + sym, () => {
  // เป็นฝ่ายโจมตี
  let st = fresh({ phase: 'Battle' });
  const d = put(st, 'A.avatar', code);
  const foe = vanilla(st, 'B.avatar', { symbol: sym, power: 5 });
  const base = P(st, d);
  const fx = act(st, { type: 'declareAttack', atk: d, def: foe, by: 'A' });
  ok(!fx.deny, code + ' โจมตีได้ ' + fx.deny);
  ok(st.log.some(x => /POWER -2 จนจบการต่อสู้ → P/.test(x.t) && x.t.includes(st.inst[d].name)) && st.log.some(x => x.t.includes('(P' + (base - 2) + ') ปะทะ')), code + ' โจมตี ' + sym + ' → ปะทะด้วย POWER ' + (base - 2));
  // ศัตรู Symbol อื่น → ไม่ลด
  st = fresh({ phase: 'Battle' });
  const d2 = put(st, 'A.avatar', code);
  const foe2 = vanilla(st, 'B.avatar', { symbol: 'ไซเบอร์', power: 5 });
  act(st, { type: 'declareAttack', atk: d2, def: foe2, by: 'A' });
  ok(!st.log.some(x => /POWER -2 จนจบการต่อสู้/.test(x.t)) && st.log.some(x => x.t.includes('(P' + base + ') ปะทะ')), code + ' ต่อสู้กับ Symbol อื่นไม่ลด');
}));

/* 2) จักรพรรดิมังกรแห่งภาคีมะม่วง: # นับเป็น Symbol มังกรด้วย */
run('CC03-021 นับเป็นมังกร', () => {
  let st = fresh();
  const emp = put(st, 'A.avatar', 'CC03-021');
  const empBase = P(st, emp);
  put(st, 'A.avatar', 'BT12-013');
  for (let n = 0; n < 4; n++) put(st, 'A.hell', 'BT12-053');
  ok(P(st, emp) === empBase + 1, 'อิกนิส +1 ให้จักรพรรดิ (นับเป็นมังกร) ' + empBase + '→' + P(st, emp));

  st = fresh();
  const emp2 = put(st, 'A.avatar', 'CC03-021');
  const b2 = P(st, emp2);
  put(st, 'land', 'BT12-072', { controller: 'A' });
  ok(P(st, emp2) === b2 + 1, 'อารยธรรมที่พังทลาย +1 (ต้นไม้/มังกร ไม่ซ้อน) ' + b2 + '→' + P(st, emp2));

  st = fresh({ phase: 'Battle', active: 'B', turn: 4, turnSeq: 4 });
  const nm = put(st, 'A.avatar', 'BT12-052');
  put(st, 'A.avatar', 'CC03-021');
  const atk = vanilla(st, 'B.avatar');
  ok(!!act(st, { type: 'declareAttack', atk, def: nm, by: 'B' }).deny, 'เนอมัส: จักรพรรดินับเป็นมังกรใบอื่น → ถูกโจมตีไม่ได้');

  st = fresh();
  const a = put(st, 'A.avatar', 'BT12-028');
  put(st, 'A.avatar', 'CC03-021');
  vanilla(st, 'B.magic');
  ok(!use(st, a).deny, 'อาดัส: จักรพรรดินับเป็นมังกรใบอื่น → สั่งใช้ได้');

  st = fresh();
  put(st, 'A.avatar', 'BT12-009');
  const inHand = put(st, 'A.hand', 'CC03-021');
  ok(BoT.effCost(st, inHand) === 7, 'ซาร์อึก: จักรพรรดิบนมือ Cost -1 (8→' + BoT.effCost(st, inHand) + ')');

  st = fresh();
  fill(st, 'A', 5); fill(st, 'B', 5);
  put(st, 'A.magic', 'BT02-036'); // ต้นมะม่วง บน Magic Zone — ไม่งั้นจักรพรรดิส่งตัวเองลงนรก
  const e3 = put(st, 'A.avatar', 'CC03-021');
  const bl = put(st, 'A.hand', 'BT12-062');
  const fx = playM(st, bl, 'A');
  ok(!fx.deny, 'สายเลือดมังกร: มีจักรพรรดิ (มังกร) ใช้ได้ ' + fx.deny);
  ok(st.prompts[0] && BoT.promptCandidates(st, st.prompts[0]).includes(e3), 'สายเลือดมังกร: เลือกจักรพรรดิได้');
});

console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) { failures.forEach(f => console.log(' - ' + f)); process.exit(1); }
