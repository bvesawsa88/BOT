/* BT01-BT03 ไล่เช็คทั้งชุด — การ์ดที่ข้อมูลผิด/ใช้ op ที่ไม่มีในระบบ */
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


run('BT02 016 โคบุตร / 018 ธอร์ / 023 40ดีกรีแมน / 027 พยาบาล / 029 B66', () => {
  const st = fresh();
  fill(st, 'A', 3);
  put(st, 'A.avatar', 'BT02-016');
  const ally = vanilla(st, 'A.avatar');
  act(st, { type: 'playMagic', k: put(st, 'A.hand', 'BT04-045'), by: 'A' });
  let g = 0;
  while (st.prompts[0] && g++ < 6) {
    const p = st.prompts[0];
    if (p.kind === 'react') { act(st, { type: 'reactNo', by: p.chooser }); continue; }
    if (p.kind === 'chooseBuff') { choose(st, ally, 'A'); continue; }
    act(st, { type: 'skipPrompt', by: p.chooser });
  }
  ok(P(st, ally) === 4, '016 ใช้ Magic ฤษี → Avatar POWER +1 (' + P(st, ally) + ')');
  const s2 = fresh({ phase: 'Battle' });
  fill(s2, 'A', 3); fill(s2, 'B', 3);
  const thor = put(s2, 'A.avatar', 'BT02-018');
  const victim = vanilla(s2, 'B.avatar', { power: 1 });
  const p3 = vanilla(s2, 'B.avatar', { power: 3 }), p2 = vanilla(s2, 'B.avatar', { power: 2 });
  act(s2, { type: 'declareAttack', atk: thor, def: victim, by: 'A' });
  fightOut(s2);
  const c = s2.prompts[0] ? BoT.promptCandidates(s2, s2.prompts[0]) : [];
  ok(c.includes(p3) && !c.includes(p2), '018 ทำลายได้เฉพาะ POWER = ผลต่าง (4-1=3)');
  const s3 = fresh({ phase: 'Battle' });
  fill(s3, 'A', 3); fill(s3, 'B', 3);
  const deg = put(s3, 'A.avatar', 'BT02-023');
  const t1 = vanilla(s3, 'B.avatar'), t2 = vanilla(s3, 'B.avatar');
  act(s3, { type: 'declareAttack', atk: deg, def: t1, by: 'A' });
  ok(s3.prompts.some(p => p.dest === 'retargetAttack' && p.chooser === 'B'), '023 ฝ่ายตรงข้ามเป็นผู้เลือกเป้าหมาย');
  ok(!!t2, '023');
  const s4 = fresh({ phase: 'Battle', active: 'B', turn: 4, turnSeq: 4 });
  fill(s4, 'A', 3); fill(s4, 'B', 3);
  const nurse = put(s4, 'A.avatar', 'BT02-027');
  const l1 = put(s4, 'A.life', 'BT01-051', { faceUp: true });
  const atk = vanilla(s4, 'B.avatar', { power: 2 });
  act(s4, { type: 'declareAttack', atk, def: nurse, by: 'B' });
  fightOut(s4);
  ok(!s4.inst[l1].faceUp, '027 ไม่ถูกทำลายจากการถูกโจมตี → คว่ำ LIFE 1 ใบ');
  const s5 = fresh({ phase: 'Battle' });
  fill(s5, 'B', 3);
  const tank = put(s5, 'A.avatar', 'BT02-029');
  const f5 = vanilla(s5, 'B.avatar');
  ok(!!act(s5, { type: 'declareAttack', atk: tank, def: f5, by: 'A' }).deny, '029 ไม่มีการ์ดสวม → โจมตีไม่ได้');
});

run('BT02 026 ชุ่ย / 041 / 042 / 044 / 048 / 055 / 057', () => {
  const st = fresh();
  fill(st, 'A', 3); fill(st, 'B', 3);
  const bh = put(st, 'B.hell', 'BT02-001'), ah = put(st, 'A.hell', 'BT01-002');
  summon0(st, put(st, 'A.hand', 'BT02-026', { cost: 0 }));
  let g = 0;
  while (st.prompts[0] && g++ < 8) {
    const p = st.prompts[0];
    if (p.kind === 'react') { act(st, { type: 'reactNo', by: p.chooser }); continue; }
    const c = BoT.promptCandidates(st, p);
    if (c.length) choose(st, c[0], p.chooser); else act(st, { type: 'skipPrompt', by: p.chooser });
  }
  ok(has(st, 'B.deck', bh) && has(st, 'A.deck', ah), '026 ทั้งสองฝ่ายเลือกการ์ดนรกอีกฝ่ายกลับเข้า Deck เจ้าของ');
  const s2 = fresh();
  fill(s2, 'A', 3); fill(s2, 'B', 3);
  put(s2, 'A.life', 'BT01-051', { faceUp: false });
  act(s2, { type: 'playMagic', k: put(s2, 'A.hand', 'BT02-041'), by: 'A' });
  resolveAll(s2);
  const ghost = put(s2, 'A.hand', 'BT02-001', { cost: 0 });
  summon0(s2, ghost);
  ok(s2.inst[s2.zones['A.life'][0]].faceUp && BoT.hasKw(s2, ghost, 'เตะไข่'), '041 หงาย LIFE ทั้งหมด → เปรตที่อัญเชิญได้เตะไข่');
  const s3 = fresh();
  fill(s3, 'A', 3); fill(s3, 'B', 3);
  vanilla(s3, 'A.avatar', { power: 2 }); vanilla(s3, 'A.avatar', { power: 3 });
  const lo = vanilla(s3, 'B.avatar', { power: 4 }), hi = vanilla(s3, 'B.avatar', { power: 5 });
  act(s3, { type: 'playMagic', k: put(s3, 'A.hand', 'BT02-042'), by: 'A' });
  g = 0; while (s3.prompts[0] && s3.prompts[0].kind === 'react' && g++ < 3) act(s3, { type: 'reactNo', by: s3.prompts[0].chooser });
  const c3 = s3.prompts[0] ? BoT.promptCandidates(s3, s3.prompts[0]) : [];
  ok(c3.includes(lo) && !c3.includes(hi), '042 ทำลายได้เฉพาะ POWER < ผลรวมที่นอน (5)');
  const s4 = fresh();
  fill(s4, 'A', 3); fill(s4, 'B', 3);
  const only = vanilla(s4, 'B.hand', { cost: 3 });
  act(s4, { type: 'playMagic', k: put(s4, 'A.hand', 'BT02-044'), by: 'A' });
  g = 0;
  while (s4.prompts[0] && g++ < 4) {
    const p = s4.prompts[0];
    if (p.kind === 'react') { act(s4, { type: 'reactNo', by: p.chooser }); continue; }
    if (p.kind === 'chooseMode') { act(s4, { type: 'chooseMode', k: p.src, opt: 3, by: 'A' }); continue; }
    break;
  }
  ok(has(s4, 'B.hell', only), '044 ทาย Cost 3 ตรง → ลงนรก');
  const s5 = fresh();
  fill(s5, 'A', 3); fill(s5, 'B', 3);
  const e1 = put(s5, 'B.avatar', 'BT02-018'), a1 = put(s5, 'A.avatar', 'BT02-016');
  act(s5, { type: 'playMagic', k: put(s5, 'A.hand', 'BT02-048'), by: 'A' });
  resolveAll(s5);
  ok(!!s5.inst[e1].nullifyUntilEOT && !s5.inst[a1].nullifyUntilEOT, '048 เฉพาะ Avatar ฝ่ายตรงข้ามไร้ความสามารถ');
  const s6 = fresh();
  fill(s6, 'A', 3); fill(s6, 'B', 3);
  const hostA = vanilla(s6, 'A.avatar', { power: 1 });
  put(s6, 'A.magic', 'BT02-055', { attachedTo: hostA });
  act(s6, { type: 'destroyCard', k: hostA, by: 'B' });
  ok(has(s6, 'A.hell', hostA), '055 ถูกทำลายด้วยความสามารถ (ไม่ใช่การต่อสู้) → ประกันไม่ทำงาน');
  const s7 = fresh({ phase: 'Battle' });
  fill(s7, 'A', 3); fill(s7, 'B', 3);
  const gunner = vanilla(s7, 'A.avatar', { power: 5 });
  put(s7, 'A.magic', 'BT02-057', { attachedTo: gunner });
  const bl = put(s7, 'B.life', 'BT01-051', { faceUp: false });
  const v7 = vanilla(s7, 'B.avatar', { power: 1 });
  act(s7, { type: 'declareAttack', atk: gunner, def: v7, by: 'A' });
  fightOut(s7);
  ok(s7.inst[bl].faceUp, '057 โฮสต์ทำลายศัตรูจากการต่อสู้ → หงาย LIFE ฝ่ายตรงข้าม');
});

run('BT03 029 ทหาร · BT01 020 ศาลพระภูมิ', () => {
  const s2 = fresh();
  const sol = put(s2, 'A.avatar', 'BT03-029');
  ok(P(s2, sol) === 0, '029 ไม่มีนิโคไล P0');
  put(s2, 'A.avatar', 'BT03-028');
  ok(P(s2, sol) === 2, '029 มีนิโคไล P2');
  const s3 = fresh({ phase: 'Battle' });
  fill(s3, 'A', 3); fill(s3, 'B', 3);
  const shrine = put(s3, 'B.avatar', 'BT01-020');
  put(s3, 'B.avatar', 'SD03-014');
  const at = vanilla(s3, 'A.avatar');
  ok(!!act(s3, { type: 'declareAttack', atk: at, def: shrine, by: 'A' }).deny, '020 มีผีใบอื่น → เลือกศาลพระภูมิเป็นเป้าไม่ได้');
});

console.log(`
${passed} passed, ${failures.length} failed`);
if (failures.length) { failures.forEach(f => console.log(" - " + f)); process.exit(1); }
