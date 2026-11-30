/* เด็คอัศวินตลิ่งชัน — เซอร์นัท / ไอ้นัท / ชาช่า / เลอร์ติ๊ก / พีแมน / บัซ / สู่โลกอันเปล่งประกาย! */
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
const vanilla = (st, zone, over) => put(st, zone, 'BT12-053', Object.assign({ name: 'ทดสอบ', code: 'TEST', symbol: 'สัตว์', color: 'แดง', power: 3, cost: 3, gem: 1, effect: '' }, over));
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
const attack = (st, atk, def) => act(st, { type: 'declareAttack', atk, def, by: 'A' });
const summonFree = (st, k) => act(st, { type: 'summon', k, to: 'A.avatar', payIds: [], by: 'A' });

run('BT11-003 เซอร์นัท จุติ + POWER', () => {
  const st = fresh();
  fill(st, 'A', 5); fill(st, 'B', 5);
  const nutH = put(st, 'A.hell', 'BT04-003');
  const sir = put(st, 'A.hand', 'BT11-003', { cost: 0 });
  summonFree(st, sir);
  ok(st.prompts[0] && BoT.promptCandidates(st, st.prompts[0]).includes(nutH), 'เซอร์นัท จุติ: เลือกไอ้นัทจากนรก');
  choose(st, nutH);
  ok(st.inst[nutH].attachedTo === sir, 'เซอร์นัท จุติ: ไอ้นัทสวมใส่เซอร์นัท (zone ' + BoT.zoneOf(st, nutH) + ')');
  ok(P(st, sir) === 4, 'เซอร์นัท: สวม 1 ใบ POWER 3+1 = ' + P(st, sir));
});

run('BT10-008 ไอ้นัท คนบ้าจั่ว', () => {
  const st = fresh({ phase: 'Battle' });
  fill(st, 'A', 5); fill(st, 'B', 5);
  const nut = put(st, 'A.avatar', 'BT10-008');
  const h0 = st.zones['A.hand'].length;
  const foe = vanilla(st, 'B.avatar', { power: 1 });
  const fx = attack(st, nut, foe);
  ok(!fx.deny, 'คนบ้าจั่ว: โจมตีได้ ' + fx.deny);
  ok(st.zones['A.hand'].length === h0 + 1, 'คนบ้าจั่ว: โจมตี → จั่ว 1 (มือ ' + h0 + '→' + st.zones['A.hand'].length + ')');
  st.inst[nut].tapped = false;
  const foe2 = vanilla(st, 'B.avatar', { power: 1 });
  attack(st, nut, foe2);
  ok(st.zones['A.hand'].length === h0 + 1, 'คนบ้าจั่ว: โจมตีครั้งที่ 2 ในเทิร์นเดียวกัน ไม่จั่วเพิ่ม');

  const st2 = fresh();
  fill(st2, 'B', 5);
  const nut2 = put(st2, 'A.hand', 'BT10-008', { cost: 0 });
  const enemy = vanilla(st2, 'B.avatar', { cost: 1 });
  summonFree(st2, nut2);
  ok(!st2.prompts.length && BoT.zoneOf(st2, enemy) === 'B.avatar', 'คนบ้าจั่ว: อัญเชิญแล้วไม่มีผลเด้ง Avatar ศัตรู');
});

run('BT11-002 ไอ้นัท คนข้ามเวลา', () => {
  const st = fresh();
  fill(st, 'A', 5);
  const tt = put(st, 'A.avatar', 'BT11-002');
  const same = put(st, 'A.hell', 'BT11-002');
  const nutH = put(st, 'A.hell', 'BT04-003');
  const fx = use(st, tt);
  ok(!fx.deny, 'คนข้ามเวลา: สั่งใช้ได้ ' + fx.deny);
  const c = st.prompts[0] ? BoT.promptCandidates(st, st.prompts[0]) : [];
  ok(c.includes(nutH) && !c.includes(same), 'คนข้ามเวลา: เลือกไอ้นัทอื่นได้ ไม่รวมชื่อตัวเอง (' + c.join(',') + ')');
  choose(st, nutH);
  ok(st.inst[nutH].attachedTo === tt, 'คนข้ามเวลา: ไอ้นัทสวมใส่การ์ดใบนี้');
  ok(!!use(st, tt).deny, 'คนข้ามเวลา: เทิร์นละครั้ง');

  const st2 = fresh();
  const tt2 = put(st2, 'A.avatar', 'BT11-002');
  put(st2, 'A.hell', 'BT11-002');
  ok(!!use(st2, tt2).deny, 'คนข้ามเวลา: ไม่มีไอ้นัทอื่นในนรก → ใช้ไม่ได้');

  const st3 = fresh();
  fill(st3, 'A', 3);
  const tt3 = put(st3, 'A.avatar', 'BT11-002');
  const h3 = st3.zones['A.hand'].length;
  act(st3, { type: 'destroyCard', k: tt3, by: 'A' });
  ok(st3.zones['A.hand'].length === h3, 'คนข้ามเวลา: ถูกทำลายไม่จั่ว');
});

run('เซอร์นัท ได้รับความสามารถไอ้นัทที่สวมอยู่', () => {
  const st = fresh();
  fill(st, 'A', 5); fill(st, 'B', 5);
  const draw = put(st, 'A.hell', 'BT10-008');
  const sir = put(st, 'A.hand', 'BT11-003', { cost: 0 });
  summonFree(st, sir);
  choose(st, draw);
  ok(st.inst[draw].attachedTo === sir, 'เซอร์นัท: สวม ไอ้นัท คนบ้าจั่ว');
  st.phase = 'Battle'; st.turn = 4; st.turnSeq = 4;
  Object.keys(st.inst[sir]).filter(k => /summon/i.test(k)).forEach(k => { delete st.inst[sir][k]; });
  const h0 = st.zones['A.hand'].length;
  const foe = vanilla(st, 'B.avatar', { power: 1 });
  const fx = attack(st, sir, foe);
  ok(!fx.deny, 'เซอร์นัท: โจมตีได้ ' + fx.deny);
  ok(st.zones['A.hand'].length === h0 + 1, 'เซอร์นัท: โจมตี → จั่ว 1 จากความสามารถไอ้นัทที่สวม');
});

run('BT11-018 ชาช่า', () => {
  const st = fresh({ phase: 'Battle' });
  fill(st, 'A', 5); fill(st, 'B', 5);
  const ch = put(st, 'A.avatar', 'BT11-018');
  put(st, 'A.avatar', 'BT04-003'); put(st, 'A.avatar', 'BT11-003');
  const foe = vanilla(st, 'B.avatar', { power: 9 });
  attack(st, ch, foe);
  ok(st.log.some(x => (x.t || '').includes('(P6)')), 'ชาช่า: 4 + 2 (ไอ้นัท+เซอร์นัท) = 6 ตอนโจมตี');
});

run('BT11-033 เลอร์ติ๊ก', () => {
  const st = fresh();
  fill(st, 'A', 3);
  const n = put(st, 'A.deck', 'BT04-003', { faceUp: false });
  const ch = put(st, 'A.deck', 'BT11-018', { faceUp: false });
  const l = put(st, 'A.hand', 'BT11-033', { cost: 0 });
  summonFree(st, l);
  const pr = st.prompts[0];
  ok(pr && (pr.ids || []).length === 5, 'เลอร์ติ๊ก: สอดแนม 5');
  const c = pr ? BoT.promptCandidates(st, pr) : [];
  ok(c.includes(n) && c.includes(ch) && c.length === 2, 'เลอร์ติ๊ก: เลือกไอ้นัท/อัศวินตลิ่งชันได้ (' + c.length + ')');
  choose(st, n);
  ok(has(st, 'A.hand', n) && st.zones['A.deck'].length === 4, 'เลอร์ติ๊ก: ขึ้นมือ ที่เหลือกลับเด็ค');
  ok(BoT.nameMatches(st.inst[l], 'เลอร์ติ๊ก เด็กไม่ชอบแดรคคูลา'), 'เลอร์ติ๊ก: นับชื่อ เด็กไม่ชอบแดรคคูลา');
});

run('BT11-057 สู่โลกอันเปล่งประกาย!', () => {
  const st = fresh();
  fill(st, 'A', 5); fill(st, 'B', 3);
  const sir = put(st, 'A.avatar', 'BT11-003');
  const knight = put(st, 'A.hell', 'BT11-018');
  const big = put(st, 'A.hell', 'BT12-037', { cost: 6 });
  const mag = put(st, 'A.hand', 'BT11-057');
  const fx = playM(st, mag, 'A');
  ok(!fx.deny, 'สู่โลกฯ: ใช้ได้ ' + fx.deny);
  let guard = 0;
  while (st.prompts[0] && guard++ < 4) {
    const c = BoT.promptCandidates(st, st.prompts[0]);
    if (c.includes(sir)) { choose(st, sir); continue; }
    ok(!c.includes(big), 'สู่โลกฯ: Cost มากกว่า Avatar ที่เลือก เลือกไม่ได้');
    if (c.includes(knight)) { choose(st, knight); continue; }
    break;
  }
  ok(has(st, 'A.avatar', knight), 'สู่โลกฯ: อัญเชิญอัศวินตลิ่งชันจากนรก');
  ok(st.zones['A.hand'].length === 1, 'สู่โลกฯ: มีชาช่าบนสนาม → จั่ว 1');

  const st2 = fresh();
  fill(st2, 'A', 3); fill(st2, 'B', 3);
  put(st2, 'A.avatar', 'BT04-003');
  const k2 = put(st2, 'A.hell', 'BT12-037');
  const m2 = put(st2, 'A.hand', 'BT11-057');
  playM(st2, m2, 'A');
  let g2 = 0;
  while (st2.prompts[0] && g2++ < 4) {
    const c = BoT.promptCandidates(st2, st2.prompts[0]);
    if (c.length) choose(st2, c.includes(k2) ? k2 : c[0]); else break;
  }
  ok(!has(st2, 'A.avatar', k2), 'สู่โลกฯ: ไอ้นัท Cost 1 → อัญเชิญบัซ Cost 5 ไม่ได้');
  ok(st2.zones['A.hand'].length === 0, 'สู่โลกฯ: ไม่มีชาช่า/มีมมิ → ไม่จั่ว');

  const st3 = fresh();
  put(st3, 'A.avatar', 'BT11-018');
  const m3 = put(st3, 'A.hand', 'BT11-057');
  ok(!!act(st3, { type: 'playMagic', k: m3, by: 'A' }).deny && has(st3, 'A.hand', m3), 'สู่โลกฯ: ไม่มีไอ้นัท/เซอร์นัท → ใช้ไม่ได้ การ์ดอยู่ในมือ');
});

run('CC03-014 พีแมน', () => {
  const st = fresh();
  fill(st, 'A', 3);
  const sw = put(st, 'A.deck', 'BT11-064', { faceUp: false });
  put(st, 'A.deck', 'BT12-062', { faceUp: false });
  const pm = put(st, 'A.hand', 'CC03-014', { cost: 0 });
  summonFree(st, pm);
  const c = st.prompts[0] ? BoT.promptCandidates(st, st.prompts[0]) : [];
  ok(c.length === 1 && c[0] === sw, 'พีแมน: เลือกได้แค่ Magic ที่มีไอ้นัท/เซอร์นัทในข้อความ');
});

run('BT11-003 เซอร์นัท ยกเลิกความสามารถฝ่ายตรงข้าม', () => {
  const setup = (attachN, extraAlly) => {
    const st = fresh({ active: 'B', turn: 4, turnSeq: 4 });
    fill(st, 'A', 3); fill(st, 'B', 5);
    put(st, 'B.deck', 'BT09-007', { faceUp: false });
    const sir = put(st, 'A.avatar', 'BT11-003');
    const att = [];
    for (let i = 0; i < attachN; i++) att.push(put(st, 'A.magic', 'BT04-003', { attachedTo: sir }));
    put(st, 'A.avatar', 'BT11-018');
    if (extraAlly) put(st, 'A.avatar', 'SD01-003');
    const lucia = put(st, 'B.avatar', 'BT09-006');
    const fx = act(st, { type: 'activateAbility', k: lucia, by: 'B' });
    return { st, sir, att, lucia, fx };
  };
  let { st, sir, att, fx } = setup(2);
  ok(!fx.deny, 'เซอร์นัท: ศัตรูสั่งใช้ลูเซีย ' + fx.deny);
  const pr = st.prompts[0];
  ok(pr && pr.kind === 'react' && pr.chooser === 'A' && (pr.options || []).includes(sir), 'เซอร์นัท: เสนอให้ยกเลิกความสามารถ');
  choose(st, sir, 'A');
  ok(att.every(id => BoT.zoneOf(st, id) === 'A.dark'), 'เซอร์นัท: เนรเทศการ์ดที่สวม 2 ใบ');
  ok(!st.prompts.some(p => p.chooser === 'B'), 'เซอร์นัท: ความสามารถลูเซียถูกยกเลิก (ไม่มีให้เลือกจากเด็ค)');

  ({ st, sir, att } = setup(3));
  choose(st, sir, 'A');
  ok(st.prompts[0] && st.prompts[0].dest === 'exileAttachedNegate', 'เซอร์นัท: สวม 3 ใบ → เลือก 2 ใบที่จะเนรเทศ');
  choose(st, att[0], 'A'); choose(st, att[2], 'A');
  ok(BoT.zoneOf(st, att[0]) === 'A.dark' && BoT.zoneOf(st, att[2]) === 'A.dark' && st.inst[att[1]].attachedTo === sir, 'เซอร์นัท: เนรเทศเฉพาะ 2 ใบที่เลือก');
  ok(!st.prompts.some(p => p.chooser === 'B'), 'เซอร์นัท: ยกเลิกแล้ว');

  ({ st, sir } = setup(1));
  ok(!st.prompts.some(p => (p.options || []).includes(sir)), 'เซอร์นัท: สวมไม่ถึง 2 ใบ → ไม่เสนอ');
  ({ st, sir } = setup(2, true));
  ok(!st.prompts.some(p => (p.options || []).includes(sir)), 'เซอร์นัท: มี Avatar ที่ไม่ใช่อัศวินตลิ่งชัน → ไม่เสนอ');

  ({ st, sir } = setup(2));
  act(st, { type: 'reactNo', by: 'A' });
  ok(st.prompts.some(p => p.chooser === 'B'), 'เซอร์นัท: ไม่ใช้ → ความสามารถลูเซียทำงานต่อ');
});

run('BT12-037 บัซ', () => {
  const st = fresh();
  const b = put(st, 'A.avatar', 'BT12-037');
  ok(P(st, b) === 4, 'บัซ: ไม่มีอัศวินชื่ออื่น POWER 4');
  put(st, 'A.avatar', 'BT11-018');
  ok(P(st, b) === 6, 'บัซ: มีอัศวินชื่ออื่น เทิร์นเรา +2');
  st.active = 'B';
  ok(P(st, b) === 4, 'บัซ: เทิร์นศัตรูไม่บวก');
});

console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) { failures.forEach(f => console.log(' - ' + f)); process.exit(1); }
