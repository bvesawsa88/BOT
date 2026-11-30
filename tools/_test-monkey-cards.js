/* เด็ควานร — การ์ดที่ยังไม่มีเทสต์ครอบ:
 * SD09-013 หนุมานถวายแหวน · SD09-016 ชีวิตเหนือหน้าที่ · SD09-017 วานรร้อนรัก · SD09-018 ตรีเพชร · SD09-020 ป่าแห่งเมืองขีดขิน
 * BT05-033 ลุงไนท์ · BT05-034 วานรช่องแชท · BT05-040 วานรแบงค์ · BT08-034 ฮากลิ้ง · BT08-042 ปีศาจวานร */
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
function drain(st) {
  let n = 0;
  while (st.prompts[0] && st.prompts[0].kind === 'react' && st.prompts[0].magicNegate && n++ < 4) act(st, { type: 'reactNo', by: st.prompts[0].chooser });
}
function playM(st, k, by) { const fx = act(st, { type: 'playMagic', k, by }); if (!fx.deny) drain(st); return fx; }
const P = (st, k) => BoT.effPower(st, k);
const has = (st, z, k) => (st.zones[z] || []).includes(k);
function fill(st, side, n) { for (let i = 0; i < n; i++) vanilla(st, side + '.deck', { name: 'เด็ค' + i }); }
function run(title, fn) {
  try { fn(); } catch (e) { failures.push(title + ': ' + e.message); console.error('ERROR', title, e.stack.split('\n').slice(0, 3).join(' | ')); }
}
const MONKEY = 'BT02-039'; // วานร ละโว้ (vanilla)
/* ตอบทุก prompt ด้วยตัวเลือกแรกที่อยู่ใน prefer ถ้ามี ไม่งั้นตัวแรก */
function resolveAll(st, prefer) {
  let g = 0;
  while (st.prompts[0] && g++ < 8) {
    const p = st.prompts[0];
    if (p.kind === 'react' && p.magicNegate) { act(st, { type: 'reactNo', by: p.chooser }); continue; }
    const c = BoT.promptCandidates(st, p);
    const k = (prefer || []).find(x => c.includes(x)) || c[0];
    if (!k) break;
    choose(st, k);
  }
}

run('SD09-013 หนุมานถวายแหวน', () => {
  const st = fresh();
  fill(st, 'A', 3); fill(st, 'B', 3);
  const cost = put(st, 'A.hand', MONKEY);
  const foe = vanilla(st, 'B.avatar');
  const m = put(st, 'A.hand', 'SD09-013');
  const fx = playM(st, m, 'A');
  ok(!fx.deny, 'ถวายแหวน: ใช้ได้ ' + fx.deny);
  resolveAll(st, [cost, foe]);
  ok(has(st, 'A.hell', cost), 'ถวายแหวน: ทิ้งวานรจากมือเป็นค่าใช้');
  ok(has(st, 'B.hell', foe), 'ถวายแหวน: ทำลาย Avatar ฝ่ายตรงข้าม 1 ใบ');
  const st2 = fresh();
  vanilla(st2, 'B.avatar');
  vanilla(st2, 'A.hand');
  const m2 = put(st2, 'A.hand', 'SD09-013');
  ok(!!act(st2, { type: 'playMagic', k: m2, by: 'A' }).deny, 'ถวายแหวน: ไม่มีวานรบนมือ ใช้ไม่ได้');
});

run('SD09-016 ชีวิตเหนือหน้าที่', () => {
  const st = fresh({ phase: 'Battle', active: 'B', turn: 4, turnSeq: 4 });
  fill(st, 'A', 3); fill(st, 'B', 3);
  const mk = put(st, 'A.avatar', MONKEY);
  const def = vanilla(st, 'A.avatar');
  const r = put(st, 'A.hand', 'SD09-016');
  const atk = vanilla(st, 'B.avatar', { power: 9 });
  act(st, { type: 'declareAttack', atk, def, by: 'B' });
  const pr = st.prompts[0];
  ok(pr && pr.kind === 'react' && (pr.options || []).includes(r), 'ชีวิตฯ: เสนอ React ตอนถูกโจมตี');
  choose(st, r, 'A');
  resolveAll(st, [mk]);
  ok(st.zones['A.deck'][st.zones['A.deck'].length - 1] === mk, 'ชีวิตฯ: วานรไปบนสุดของเด็ค');
  ok(!st.pending && has(st, 'A.avatar', def), 'ชีวิตฯ: ยกเลิกการโจมตี');
});

run('SD09-017 วานรร้อนรัก', () => {
  const st = fresh({ phase: 'Battle' });
  fill(st, 'A', 3); fill(st, 'B', 3);
  const fighter = put(st, 'A.avatar', MONKEY);
  const sac = put(st, 'A.avatar', MONKEY);
  const r = put(st, 'A.hand', 'SD09-017');
  const foe = vanilla(st, 'B.avatar', { power: 3 });
  act(st, { type: 'declareAttack', atk: fighter, def: foe, by: 'A' });
  let g = 0;
  while (st.prompts[0] && !(st.prompts[0].options || []).includes(r) && g++ < 3) act(st, { type: 'reactNo', by: st.prompts[0].chooser });
  const pr = st.prompts[0];
  ok(pr && (pr.options || []).includes(r), 'ร้อนรัก: เสนอ React เมื่อวานรต่อสู้');
  if (!pr) return;
  choose(st, r, 'A');
  resolveAll(st, [sac, fighter]);
  ok(has(st, 'A.hell', sac), 'ร้อนรัก: เซ่นวานรใบอื่น');
  ok(st.log.some(x => /POWER \+2/.test(x.t || '') && (x.t || '').includes(st.inst[fighter].name)) || P(st, fighter) === 4, 'ร้อนรัก: วานรที่ต่อสู้ POWER +2');
  if (st.pending) act(st, { type: 'resolveAttack', by: st.pending.target });
  ok(has(st, 'B.hell', foe), 'ร้อนรัก: ชนะการต่อสู้ด้วย POWER 4 vs 3');
});

run('SD09-018 ตรีเพชร', () => {
  const st = fresh();
  fill(st, 'A', 3);
  const host = put(st, 'A.avatar', MONKEY);
  const tri = put(st, 'A.magic', 'SD09-018', { attachedTo: host });
  const hanu = put(st, 'A.hell', 'SD09-001');
  const fx = use(st, tri);
  ok(!fx.deny, 'ตรีเพชร: สั่งใช้ได้ ' + fx.deny);
  resolveAll(st, [hanu]);
  ok(has(st, 'A.hell', host), 'ตรีเพชร: ทำลาย Avatar ที่สวม');
  ok(has(st, 'A.avatar', hanu), 'ตรีเพชร: อัญเชิญหนุมานจากนรก');
});

run('SD09-020 ป่าแห่งเมืองขีดขิน', () => {
  const st = fresh();
  fill(st, 'A', 3);
  const mk = put(st, 'A.avatar', MONKEY);
  const land = put(st, 'land', 'SD09-020', { controller: 'A' });
  const fx = use(st, land);
  ok(!fx.deny, 'ป่าฯ: สั่งใช้ได้ ' + fx.deny);
  resolveAll(st, [mk]);
  ok(has(st, 'A.hell', mk) && st.zones['A.hand'].length === 1, 'ป่าฯ: เซ่นวานร → จั่ว 1');
  put(st, 'A.avatar', MONKEY);
  ok(!!use(st, land).deny, 'ป่าฯ: เทิร์นละครั้ง');
});

run('BT05-033 ลุงไนท์', () => {
  const st = fresh();
  fill(st, 'A', 3);
  const low = put(st, 'A.deck', 'BT05-034', { faceUp: false });
  const magic = put(st, 'A.deck', 'SD09-017', { faceUp: false });
  const high = put(st, 'A.deck', 'SD09-004', { faceUp: false });
  const n = put(st, 'A.hand', 'BT05-033', { cost: 0 });
  act(st, { type: 'summon', k: n, to: 'A.avatar', payIds: [], by: 'A' });
  const c = st.prompts[0] ? BoT.promptCandidates(st, st.prompts[0]) : [];
  ok(c.includes(low), 'ลุงไนท์ จุติ: เลือกวานร Cost ≤4 ได้');
  ok(!c.includes(magic), 'ลุงไนท์ จุติ: Magic ชื่อวานร (วานรร้อนรัก) เลือกอัญเชิญไม่ได้');
  ok(!c.includes(high), 'ลุงไนท์ จุติ: วานร Cost 7 เลือกไม่ได้');
  choose(st, low);
  ok(has(st, 'A.avatar', low), 'ลุงไนท์ จุติ: อัญเชิญลงสนาม');

  const st2 = fresh();
  const lh = put(st2, 'A.hell', 'BT05-033');
  put(st2, 'A.avatar', MONKEY); put(st2, 'A.avatar', MONKEY);
  const disc = vanilla(st2, 'A.hand');
  ok(!!use(st2, lh).deny, 'ลุงไนท์ นรก: วานร 2 ใบ ใช้ไม่ได้');
  put(st2, 'A.avatar', MONKEY);
  const fx = use(st2, lh);
  ok(!fx.deny, 'ลุงไนท์ นรก: วานร 3 ใบ ใช้ได้ ' + fx.deny);
  resolveAll(st2, [disc]);
  ok(has(st2, 'A.hell', disc) && has(st2, 'A.avatar', lh), 'ลุงไนท์ นรก: ทิ้งมือ 1 → อัญเชิญจากนรก');
});

run('BT05-034 วานรช่องแชท', () => {
  const st = fresh();
  const chat = put(st, 'A.avatar', 'BT05-034');
  const mk = put(st, 'A.avatar', MONKEY);
  const other = vanilla(st, 'A.avatar');
  ok(P(st, mk) === 3 && P(st, other) === 3 && P(st, chat) === 2, 'ช่องแชท: วานรใบอื่น +1 ไม่บวกตัวเอง/ใบอื่น');
});

run('BT05-040 วานรแบงค์ ลูกฮึด', () => {
  const st = fresh({ phase: 'Battle' });
  fill(st, 'A', 3); fill(st, 'B', 3);
  const bank = put(st, 'A.avatar', 'BT05-040');
  ok(BoT.hasKw(st, bank, 'ลูกฮึด'), 'วานรแบงค์: มีลูกฮึด');
  const foe = vanilla(st, 'B.avatar', { power: 3 });
  act(st, { type: 'declareAttack', atk: bank, def: foe, by: 'A' });
  resolveAll(st, []);
  ok(has(st, 'B.hell', foe) && has(st, 'A.avatar', bank), 'วานรแบงค์: POWER เท่ากัน ชนะ');
});

run('BT08-034 ฮากลิ้ง', () => {
  const st = fresh();
  fill(st, 'A', 4);
  const hit = put(st, 'A.deck', 'BT08-034', { name: 'โดนใจ ทดสอบ', faceUp: false });
  const h = put(st, 'A.hand', 'BT08-034', { cost: 0 });
  act(st, { type: 'summon', k: h, to: 'A.avatar', payIds: [], by: 'A' });
  const c = st.prompts[0] ? BoT.promptCandidates(st, st.prompts[0]) : [];
  ok(c.length === 1 && c[0] === hit, 'ฮากลิ้ง: เลือกได้แค่การ์ดโดนใจ');
});

run('BT08-042 ปีศาจวานร', () => {
  const st = fresh({ phase: 'Battle' });
  fill(st, 'A', 3); fill(st, 'B', 3);
  const dm = put(st, 'A.avatar', 'BT08-042');
  put(st, 'A.avatar', MONKEY);
  const disc = vanilla(st, 'A.hand');
  const foe = vanilla(st, 'B.avatar', { power: 1 });
  act(st, { type: 'declareAttack', atk: dm, def: foe, by: 'A' });
  resolveAll(st, []);
  ok(has(st, 'B.hell', foe) && st.inst[dm].tapped, 'ปีศาจวานร: ชนะการต่อสู้ (นอนอยู่)');
  const fx = use(st, dm);
  ok(!fx.deny, 'ปีศาจวานร: หลังทำลายศัตรูจากการต่อสู้ สั่งใช้ได้ ' + fx.deny);
  resolveAll(st, [disc]);
  ok(has(st, 'A.hell', disc) && !st.inst[dm].tapped, 'ปีศาจวานร: ทิ้งมือ 1 → ตื่น');
  ok(!!use(st, dm).deny, 'ปีศาจวานร: เทิร์นละครั้ง');

  const st2 = fresh({ phase: 'Battle' });
  fill(st2, 'A', 3); fill(st2, 'B', 3);
  const dm2 = put(st2, 'A.avatar', 'BT08-042');
  vanilla(st2, 'A.hand');
  const foe2 = vanilla(st2, 'B.avatar', { power: 1 });
  act(st2, { type: 'declareAttack', atk: dm2, def: foe2, by: 'A' });
  resolveAll(st2, []);
  ok(!!use(st2, dm2).deny, 'ปีศาจวานร: ไม่มีวานรใบอื่น ใช้ไม่ได้');
  const st3 = fresh();
  const dm3 = put(st3, 'A.avatar', 'BT08-042', { tapped: true });
  put(st3, 'A.avatar', MONKEY);
  vanilla(st3, 'A.hand');
  ok(!!use(st3, dm3).deny, 'ปีศาจวานร: ยังไม่ได้ทำลายศัตรูจากการต่อสู้ ใช้ไม่ได้');
});

console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) { failures.forEach(f => console.log(' - ' + f)); process.exit(1); }
