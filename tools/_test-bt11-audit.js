/* BT11 ไล่เช็คทั้งชุด — การ์ดที่ข้อมูลผิด/ใช้ op ที่ไม่มีในระบบ (ดู git c16e174 ที่ทับข้อมูลมือปืนนคร) */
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

run('005 ชานน จุติ', () => {
  const st = fresh();
  fill(st, 'A', 3);
  put(st, 'A.construct', 'BT11-072');
  const w = put(st, 'A.deck', 'BT11-065', { faceUp: false });
  const foe = vanilla(st, 'B.avatar');
  const k = put(st, 'A.hand', 'BT11-005', { cost: 0 });
  summon0(st, k);
  resolveAll(st, [w]);
  ok(BoT.zoneOf(st, w) === 'A.dark', '005 อาวุธนครจาก Deck ไปมิติมืด');
  ok(has(st, 'B.avatar', foe), '005 ไม่ทำลาย Avatar ศัตรู (ไม่ใช่ข้อความการ์ด)');
  const st2 = fresh();
  const w2 = put(st2, 'A.deck', 'BT11-065', { faceUp: false });
  summon0(st2, put(st2, 'A.hand', 'BT11-005', { cost: 0 }));
  ok(!st2.prompts.length && has(st2, 'A.deck', w2), '005 ไม่มีนครทิเนนทอล → ไม่ทำงาน');
});

run('006 นายหัว', () => {
  const st = fresh();
  fill(st, 'A', 4);
  const city = put(st, 'A.deck', 'BT11-072', { faceUp: false });
  const k = put(st, 'A.hand', 'BT11-006', { cost: 0 });
  summon0(st, k);
  resolveAll(st, [city]);
  ok(has(st, 'A.construct', city), '006 จุติ ก่อสร้างนครทิเนนทอลจาก Deck');
  const w = put(st, 'A.hand', 'BT11-065');
  const h0 = st.zones['A.hand'].length;
  const fx = use(st, k);
  ok(!fx.deny, '006 สั่งใช้ได้ ' + fx.deny);
  resolveAll(st, [w]);
  ok(BoT.zoneOf(st, w) === 'A.dark' && st.zones['A.hand'].length === h0 - 1 + 2, '006 เนรเทศอาวุธนครจากมือ → จั่ว 2');
  ok(!!use(st, k).deny, '006 เทิร์นละครั้ง');
});

run('004 บ่าวจุ้ย', () => {
  const ab = BoT.effectOf('BT11-004').abilities[0];
  ok(ab && ab.trigger.on === 'afterAttackCombat' && ab.requireOwnConstructNameIncludes === 'นครทิเนนทอล', '004 จบการต่อสู้ที่โจมตี + ต้องมีนครทิเนนทอล');
  const st = fresh({ phase: 'Battle' });
  fill(st, 'A', 3); fill(st, 'B', 3);
  put(st, 'A.construct', 'BT11-072');
  const g = put(st, 'A.avatar', 'BT11-004');
  const w1 = put(st, 'A.magic', 'BT11-065', { attachedTo: g });
  const w2 = put(st, 'A.dark', 'BT11-066');
  const foe = vanilla(st, 'B.avatar', { power: 1 });
  act(st, { type: 'declareAttack', atk: g, def: foe, by: 'A' });
  let n = 0;
  while (st.pending && n++ < 4) {
    if (st.prompts[0] && st.prompts[0].kind === 'react') { act(st, { type: 'reactNo', by: st.prompts[0].chooser }); continue; }
    act(st, { type: 'resolveAttack', by: st.pending.target });
  }
  ok(st.prompts[0] && (st.prompts[0].ids || []).includes(w1), '004 หลังการต่อสู้ เสนอเนรเทศอาวุธที่สวม');
  resolveAll(st, [w1, w2, g]);
  ok(BoT.zoneOf(st, w1) === 'A.dark' && st.inst[w2].attachedTo === g && !st.inst[g].tapped, '004 สลับอาวุธนคร แล้วตื่น');
});

run('012 น้ากบ', () => {
  const st = fresh();
  const frog = put(st, 'A.avatar', 'BT01-007');
  const other = vanilla(st, 'A.avatar', { symbol: 'สัตว์' });
  const foeFrog = put(st, 'B.avatar', 'BT01-023');
  const k = put(st, 'A.hand', 'BT11-012', { cost: 0 });
  const p0 = P(st, frog);
  summon0(st, k);
  const c = st.prompts[0] ? BoT.promptCandidates(st, st.prompts[0]) : [];
  ok(c.includes(frog) && !c.includes(other) && !c.includes(foeFrog), '012 เลือกได้เฉพาะ "กบ" สัตว์ฝ่ายเรา');
  choose(st, frog);
  ok(P(st, frog) === p0 + 3, '012 POWER +1 สามครั้ง = +3');
  st.active = 'B'; st.turnSeq = 4; st.turn = 4;
  ok(P(st, frog) === p0 + 3, '012 ไม่หมดตอนจบเทิร์น');
});

run('037 เบเซอร์', () => {
  const st = fresh();
  fill(st, 'A', 3);
  const app = put(st, 'A.deck', 'BT11-038', { faceUp: false });
  const k = put(st, 'A.hand', 'BT11-037', { cost: 0 });
  summon0(st, k);
  resolveAll(st, [app]);
  ok(has(st, 'A.magic', app), '037 จุติ เครื่องใช้ไฟฟ้าจาก Deck ไป Magic Zone');
  const app2 = put(st, 'A.hand', 'BT11-039');
  const h0 = st.zones['A.hand'].length;
  ok(!use(st, k).deny, '037 สั่งใช้ได้');
  resolveAll(st, [app2]);
  ok(has(st, 'A.magic', app2) && st.zones['A.hand'].length === h0, '037 วางจากมือไป Magic Zone แล้วจั่ว 1');
  ok(!!use(st, k).deny, '037 เทิร์นละครั้ง');
  const st2 = fresh();
  const b = put(st2, 'A.avatar', 'BT11-037');
  act(st2, { type: 'destroyCard', k: b, by: 'A' });
  ok(has(st2, 'A.hell', b), '037 ทำลายโดยฝ่ายเรา → อยู่นรก');
});

run('038 เฟเธอร์ จาก Magic Zone', () => {
  const st = fresh();
  fill(st, 'A', 3);
  const f = put(st, 'A.magic', 'BT11-038');
  const d1 = vanilla(st, 'A.hand'), d2 = vanilla(st, 'A.hand');
  const fx = use(st, f);
  ok(!fx.deny, '038 สั่งใช้จาก Magic Zone ' + fx.deny);
  resolveAll(st, [d1, d2]);
  ok(has(st, 'A.avatar', f) && has(st, 'A.hell', d1) && has(st, 'A.hell', d2), '038 ทิ้ง 2 → อัญเชิญลง Avatar Zone');
  ok(BoT.hasKw(st, f, 'ลูกฮึด'), '038 มีลูกฮึด');
});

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

run('001 ฤาษีอังคต', () => {
  const st = fresh();
  fill(st, 'A', 3); fill(st, 'B', 3);
  put(st, 'A.avatar', 'BT11-001');
  const ally = vanilla(st, 'A.avatar', { symbol: 'สัตว์' });
  const foe = vanilla(st, 'B.avatar', { symbol: 'สัตว์' });
  const pr = playUntil(st, put(st, 'A.hand', 'BT04-045'), 'angkhot');
  ok(pr && pr.dest === 'angkhot' && BoT.promptCandidates(st, pr).includes(foe) && BoT.promptCandidates(st, pr).includes(ally), '001 ใช้ Magic ฤษี → เลือก Avatar สัตว์ได้ทั้งสองฝั่ง');
  choose(st, foe);
  ok(has(st, 'B.hell', foe), '001 เลือกศัตรู → ทำลาย');
  const st2 = fresh();
  fill(st2, 'A', 3);
  put(st2, 'A.avatar', 'BT11-001');
  const al2 = vanilla(st2, 'A.avatar', { symbol: 'สัตว์' });
  playUntil(st2, put(st2, 'A.hand', 'BT04-045'), 'angkhot');
  choose(st2, al2);
  ok(P(st2, al2) === 5 && BoT.hasKw(st2, al2, 'สามัคคี'), '001 เลือกของเรา → +2 และสามัคคี');
});

run('009 มอนซี', () => {
  const mk = (withRobot) => {
    const st = fresh({ phase: 'Battle', active: 'B', turn: 4, turnSeq: 4 });
    fill(st, 'A', 3); fill(st, 'B', 3);
    const m = put(st, 'A.avatar', 'BT11-009');
    if (withRobot) put(st, 'A.avatar', 'BT01-022');
    const atk = vanilla(st, 'B.avatar', { power: 9 });
    act(st, { type: 'declareAttack', atk, def: m, by: 'B' });
    fightOut(st);
    return { st, m };
  };
  let { st, m } = mk(true);
  ok(has(st, 'A.avatar', m), '009 มีหุ่นยนต์ชื่ออื่น → ไม่ถูกทำลายจากการต่อสู้');
  ({ st, m } = mk(false));
  ok(has(st, 'A.hell', m), '009 ไม่มีหุ่นยนต์อื่น → ถูกทำลายปกติ');
});

run('023 นักดาบ', () => {
  const st = fresh();
  const k = put(st, 'A.avatar', 'BT11-023');
  const big = put(st, 'A.avatar', 'BT09-046');
  ok(!use(st, k).deny, '023 สั่งใช้ได้');
  choose(st, big);
  ok(P(st, k) === 4 + 3, '023 +ครึ่งหนึ่งของ POWER ตั้งต้น 6 = +3 (' + P(st, k) + ')');
});

run('026 ลุกซุเรีย', () => {
  const st = fresh();
  fill(st, 'A', 3);
  const o1 = put(st, 'A.avatar', 'BT02-010'), o2 = put(st, 'B.avatar', 'BT03-014');
  const L = put(st, 'A.hand', 'BT11-026');
  ok(!use(st, L).deny, '026 สั่งใช้จากมือได้');
  choose(st, o1); choose(st, o2);
  ok(has(st, 'A.avatar', L) && has(st, 'A.hell', o1) && has(st, 'B.hell', o2), '026 ส่งโอตะ 2 ใบ (สองฝั่ง) แล้วอัญเชิญ');
  ok(P(st, L) === 3 + 2, '026 POWER +1 ต่อโอตะ (' + P(st, L) + ')');
  const st2 = fresh();
  const o3 = put(st2, 'A.avatar', 'BT04-013');
  const L2 = put(st2, 'A.hand', 'BT11-026');
  use(st2, L2); choose(st2, o3);
  ok(has(st2, 'A.avatar', L2) && P(st2, L2) === 4, '026 โอตะใบเดียว → อัญเชิญ +1');
  const o4 = put(st2, 'B.avatar', 'BT08-021');
  ok(!use(st2, L2).deny, '026 บนสนาม สั่งใช้ส่งโอตะ');
  choose(st2, o4);
  ok(P(st2, L2) === 6, '026 +2 จนจบเทิร์น (' + P(st2, L2) + ')');
});

run('027 เจ้าแห่งความมืด', () => {
  const st = fresh();
  fill(st, 'A', 3); fill(st, 'B', 3);
  const foes = [0, 1, 2].map(() => vanilla(st, 'B.avatar'));
  const k = put(st, 'A.hand', 'BT11-027');
  ok(!!use(st, k).deny, '027 ศัตรู 3 ใบ ใช้ไม่ได้');
  foes.push(vanilla(st, 'B.avatar'));
  ok(!use(st, k).deny, '027 ศัตรู 4 ใบ ใช้ได้');
  choose(st, foes[0]);
  ok(has(st, 'B.hell', foes[0]) && has(st, 'A.avatar', k), '027 ส่งศัตรูลงนรก แล้วอัญเชิญ');
  act(st, { type: 'endTurn', by: 'A' });
  ok(P(st, k) === 5, '027 End Phase เรา POWER ตั้งต้น 10 → 5 (' + P(st, k) + ')');
});

run('028 YaiMakMak', () => {
  const st = fresh();
  const y = put(st, 'A.avatar', 'BT11-028');
  put(st, 'A.avatar', 'BT11-029'); put(st, 'A.avatar', 'BT11-030');
  const f4 = vanilla(st, 'B.avatar', { cost: 4 }), f3 = vanilla(st, 'B.avatar', { cost: 3 }), f5 = vanilla(st, 'B.avatar', { cost: 5 });
  ok(!use(st, y).deny, '028 สมาชม ≥2 ใช้ได้');
  ok(st.prompts[0] && !BoT.promptCandidates(st, st.prompts[0]).includes(f5), '028 Cost 5 ทำลายไม่ได้');
  choose(st, f4);
  const c2 = st.prompts[0] ? BoT.promptCandidates(st, st.prompts[0]) : [];
  ok(c2.includes(f3) && !c2.includes(f4), '028 ใบที่ 2 Cost ≤ 3');
  choose(st, f3);
  ok(has(st, 'B.hell', f4) && has(st, 'B.hell', f3) && has(st, 'B.avatar', f5), '028 ทำลาย 2 ใบ (สมาชมใบอื่น 2 ใบ)');
});

run('029 แอชลีย์', () => {
  const st = fresh();
  fill(st, 'A', 3); fill(st, 'B', 3);
  const a = put(st, 'A.avatar', 'BT11-029'); put(st, 'A.avatar', 'BT11-030');
  const dead = put(st, 'B.hell', 'BT11-027');
  vanilla(st, 'A.hand');
  ok(!use(st, a).deny, '029 ใช้ได้');
  resolveAll(st, [dead]);
  ok(has(st, 'A.avatar', dead), '029 ฝ่ายตรงข้ามเลือกจากนรกตัวเอง → ลงฝั่งเรา');
  act(st, { type: 'endTurn', by: 'A' });
  ok(has(st, 'B.hell', dead), '029 End Phase ส่งลงนรก (เจ้าของเดิม)');
});

run('030 น้าแมน', () => {
  const st = fresh();
  const n = put(st, 'A.avatar', 'BT11-030'); put(st, 'A.avatar', 'BT11-029');
  const mine = vanilla(st, 'A.avatar', { tapped: true }), foe = vanilla(st, 'B.avatar');
  ok(!use(st, n).deny, '030 ใช้ได้');
  choose(st, mine); choose(st, foe);
  ok(!st.inst[mine].tapped && st.inst[foe].tapped, '030 เปลี่ยนสภาพทั้งสองใบ');
});

run('031 คุณคำดี', () => {
  const st = fresh({ phase: 'Battle' });
  fill(st, 'A', 3); fill(st, 'B', 3);
  const k = put(st, 'A.avatar', 'BT11-031'); put(st, 'A.avatar', 'BT11-030');
  [0, 1, 2, 3].forEach(() => vanilla(st, 'A.hell'));
  const foe = vanilla(st, 'B.avatar', { power: 9 });
  const p0 = P(st, k);
  act(st, { type: 'declareAttack', atk: k, def: foe, by: 'A' });
  ok(st.log.some(x => (x.t || '').includes('(P' + (p0 + 2) + ')')), '031 โจมตี +1 ต่อ Avatar ในนรกทุก 2 ใบ (4 → +2)');
});

run('032 ไมค์ตี้ทอยแมน', () => {
  const st = fresh();
  const host = vanilla(st, 'B.avatar');
  const mod = put(st, 'B.magic', 'BT11-068', { attachedTo: host });
  const k = put(st, 'A.hand', 'BT11-032', { cost: 0 });
  summon0(st, k);
  ok(st.prompts[0] && st.prompts[0].kind === 'chooseMode', '032 จุติ เลือกปฏิบัติ');
  act(st, { type: 'chooseMode', k: st.prompts[0].src, opt: 0, by: 'A' });
  choose(st, mod);
  ok(!has(st, 'B.magic', mod) || !st.inst[mod].attachedTo || st.inst[mod].attachedTo !== host, '032 ทำลายการ์ดที่สวมใส่');
});

run('040 เบเซอร์ โหมด เฟเธอร์', () => {
  const st = fresh({ phase: 'Main' });
  fill(st, 'A', 4); fill(st, 'B', 3);
  const b = put(st, 'A.magic', 'BT11-037'), f = put(st, 'A.magic', 'BT11-038');
  const k = put(st, 'A.hand', 'BT11-040');
  act(st, { type: 'setPhase', phase: 'Battle', by: 'A' });
  const pr = st.prompts.find(p => p.reactTrigger === 'ownBattlePhaseStartFromHand');
  ok(pr && pr.options.includes(k), '040 เริ่ม Battle Phase เรา → เสนอสั่งใช้จากมือ');
  let g = 0;
  while (st.prompts[0] && st.prompts[0] !== pr && g++ < 4) act(st, { type: 'reactNo', by: st.prompts[0].chooser });
  choose(st, k, 'A');
  ok(has(st, 'A.avatar', k) && has(st, 'A.deck', b) && has(st, 'A.deck', f), '040 คืนเบเซอร์+เฟเธอร์เข้า Deck แล้วอัญเชิญ');
  ok(BoT.hasKw(st, k, 'ลูกฮึด'), '040 ได้ลูกฮึด');
  const big = vanilla(st, 'B.avatar', { power: 9 });
  act(st, { type: 'declareAttack', atk: k, def: big, by: 'A' });
  ok(st.log.some(x => (x.t || '').includes('POWER +5')), '040 โจมตีเป้าที่แรงกว่า ≥3 → +5');
});

run('041 เบเซอร์ โหมด ฟรีซเซอร์', () => {
  const st = fresh({ phase: 'Main', active: 'B', turn: 4, turnSeq: 4 });
  fill(st, 'A', 4); fill(st, 'B', 3);
  put(st, 'A.magic', 'BT11-037'); put(st, 'A.magic', 'BT11-039');
  const other = vanilla(st, 'A.avatar');
  const k = put(st, 'A.hand', 'BT11-041');
  act(st, { type: 'setPhase', phase: 'Battle', by: 'B' });
  const pr = st.prompts.find(p => p.reactTrigger === 'oppBattlePhaseStartFromHand');
  ok(pr && pr.options.includes(k), '041 เริ่ม Battle Phase ฝ่ายตรงข้าม → เสนอสั่งใช้จากมือ');
  let g = 0;
  while (st.prompts[0] && st.prompts[0] !== pr && g++ < 4) act(st, { type: 'reactNo', by: st.prompts[0].chooser });
  choose(st, k, 'A');
  ok(has(st, 'A.avatar', k) && BoT.hasKw(st, k, 'โล่มนุษย์'), '041 อัญเชิญ + โล่มนุษย์');
  st.inst[k].tapped = true;
  const atk = vanilla(st, 'B.avatar');
  ok(!!act(st, { type: 'declareAttack', atk, def: other, by: 'B' }).deny, '041 ขณะนอน เลือกโจมตีใบอื่นไม่ได้');
});

run('054 แยกกันไปแตก / 058 ระเบิดความเกลียดชัง', () => {
  const st = fresh();
  fill(st, 'A', 3);
  ['BT11-028', 'BT11-029', 'BT11-030', 'BT11-031'].forEach(c => put(st, 'A.avatar', c));
  ['BT11-028', 'BT11-029', 'BT11-030', 'BT11-031'].forEach(c => put(st, 'A.hell', c));
  const oh = [0, 1].map(() => vanilla(st, 'B.hand'));
  const m = put(st, 'A.hand', 'BT11-054');
  ok(!act(st, { type: 'playMagic', k: m, by: 'A' }).deny, '054 ใช้ได้');
  resolveAll(st, []);
  ok(oh.every(x => has(st, 'B.hell', x)) && st.zones['A.dark'].length === 4, '054 เนรเทศ 4 ชื่อ → อีกฝ่ายทิ้งมือทั้งหมด');
  const st2 = fresh();
  for (let i = 0; i < 9; i++) vanilla(st2, i % 2 ? 'A.avatar' : 'B.avatar');
  const bomb = put(st2, 'A.hand', 'BT11-058');
  ok(!!act(st2, { type: 'playMagic', k: bomb, by: 'A' }).deny, '058 Avatar 9 ใบ ใช้ไม่ได้');
  vanilla(st2, 'B.avatar');
  const mz = put(st2, 'B.magic', 'BT11-068');
  ok(!act(st2, { type: 'playMagic', k: bomb, by: 'A' }).deny, '058 10 ใบ ใช้ได้');
  resolveAll(st2, []);
  ok(!st2.zones['A.avatar'].length && !st2.zones['B.avatar'].length && has(st2, 'B.hell', mz), '058 ส่งการ์ดทุกใบบนสนามลงนรก');
});

run('063 ทำไมถึงเอาแต่ดูละครับ / 074 แป้นสกุล', () => {
  const st = fresh({ phase: 'Battle', active: 'B', turn: 4, turnSeq: 4 });
  fill(st, 'A', 3); fill(st, 'B', 3);
  const h = put(st, 'A.avatar', 'SD09-001'); const n = put(st, 'A.avatar', 'SD09-002');
  st.inst[h].pairWith = n; st.inst[n].pairWith = h;
  const tgt = vanilla(st, 'A.avatar');
  const r = put(st, 'A.hand', 'BT11-063');
  const atk = vanilla(st, 'B.avatar', { power: 1 });
  act(st, { type: 'declareAttack', atk, def: tgt, by: 'B' });
  const pr = st.prompts[0];
  ok(pr && pr.kind === 'react' && (pr.options || []).includes(r), '063 เสนอ React');
  choose(st, r, 'A');
  resolveAll(st, [h], 4);
  ok(st.log.some(x => /เปลี่ยนเป้าโจมตีเป็น/.test(x.t || '')), '063 เปลี่ยนเป้าไป Avatar ที่อยู่ใน Link');
  const st2 = fresh({ phase: 'Battle', active: 'B', turn: 4, turnSeq: 4 });
  const pan = put(st2, 'A.construct', 'BT11-074');
  put(st2, 'A.life', 'SD01-003', { faceUp: true });
  const atk2 = vanilla(st2, 'B.avatar');
  ok(!!act(st2, { type: 'declareAttack', atk: atk2, def: pan, by: 'B' }).deny, '074 LIFE เราหงายมากกว่า → ถูกโจมตีไม่ได้');
});

console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) { failures.forEach(f => console.log(' - ' + f)); process.exit(1); }
