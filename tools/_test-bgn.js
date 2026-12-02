/* focused: พี่วัฒน์ BGN (BT07-027) — พอดี จุติ: มือ 5 ใบ → เปิดมือรอกดตกลง → GEM น้อยกว่าเลือกปฏิบัติ
   + จุติยังทำงานแม้โดนอุบัติเหตุ · ยกเลิกได้ด้วยเชาว์ปัญญาลิง */
const fs = require('fs');
const path = require('path');
const BoT = require('../js/engine.js');
const cards = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/cards.json'), 'utf8'));
BoT.loadEffects(JSON.parse(fs.readFileSync(path.join(__dirname, '../data/effects-all.json'), 'utf8')));

function byCode(code) { return cards.find(c => c.code === code); }
function emptyState() {
  const zones = { land: [] };
  ['A', 'B'].forEach(p => ['deck', 'hand', 'avatar', 'magic', 'construct', 'hell', 'dark', 'life'].forEach(z => { zones[p + '.' + z] = []; }));
  return {
    inst: {}, zones, phase: 'Main', active: 'A', turn: 2, turnSeq: 2,
    strict: true, firstPlayer: 'A', fpDrawn: true,
    buffs: [], pending: null, prompts: [], scheduled: [], chain: [],
    magicUsed: { A: {}, B: {} }, log: [], mulliganDone: { A: true, B: true }, awaitBattleStart: false
  };
}
function put(st, zone, code, extra) {
  const c = byCode(code); if (!c) throw new Error('missing ' + code);
  const k = 't' + (Object.keys(st.inst).length + 1);
  st.inst[k] = {
    id: k, code: c.code, name: c.name, type: c.type, subtype: c.subtype || '',
    symbol: c.symbol || '', color: c.color || '', gemColor: c.gemColor || '',
    cost: c.cost, gem: c.gem, power: c.power, effect: c.effect || '—',
    img: '', faceUp: true, tapped: false, counters: 0, attachedTo: null
  };
  if (extra) Object.assign(st.inst[k], extra);
  st.zones[zone].push(k);
  return k;
}
function fail(msg) { console.error('FAIL', msg); process.exit(1); }
function ok(cond, msg) { if (!cond) fail(msg); console.log('ok', msg); }
function act(st, a, seed) {
  const fx = BoT.applyAction(st, Object.assign({ seed: seed || 1 }, a));
  if (fx && fx.deny) fail(JSON.stringify(a) + ' deny: ' + fx.deny);
  return fx;
}
function top(st) { return (st.prompts || [])[0]; }
const FILL = 'SD01-017'; // อุบัติเหตุ!!! GEM 1 ขาว (ใช้เป็นตัวจ่าย/เติมมือ)
const HIGH = 'SD01-006'; // GEM 4
const ZERO = 'SD01-010'; // GEM 0

/* setup: A มือ BGN + จ่าย 5 GEM พอดี + เหลือในมือ 2 ใบ ; B มือ 7 ใบ GEM สูง */
function setup(opts) {
  opts = opts || {};
  const st = emptyState();
  for (let i = 0; i < 10; i++) { put(st, 'A.deck', ZERO); put(st, 'B.deck', ZERO); }
  const bottomA = st.zones['A.deck'].slice(0, 2);
  const bgn = put(st, 'A.hand', 'BT07-027');
  const pay = []; for (let i = 0; i < 5; i++) pay.push(put(st, 'A.hand', FILL));
  put(st, 'A.hand', ZERO); put(st, 'A.hand', ZERO);
  (opts.bHand || [HIGH, HIGH, HIGH, HIGH, HIGH, HIGH, HIGH]).forEach(c => put(st, 'B.hand', c));
  const bAv = put(st, 'B.avatar', 'SD01-008');
  return { st, bgn, pay, bAv, bottomA };
}

/* 1) flow ปกติ: A จั่วเป็น 5 · B ทิ้ง 2 → เปิดมือทีละฝ่ายรอตกลง → A GEM น้อยกว่า → เลือกควบคุม */
{
  const { st, bgn, pay, bAv } = setup();
  act(st, { type: 'summon', k: bgn, to: 'A.avatar', by: 'A', payIds: pay });
  ok(BoT.zoneOf(st, bgn) === 'A.avatar', 'BGN summoned (พอดี)');
  ok(st.zones['A.hand'].length === 5, 'A drew up to 5: ' + st.zones['A.hand'].length);
  let p = top(st);
  ok(p && p.kind === 'chooseDiscard' && p.chooser === 'B' && p.discardNeed === 2, 'B must discard 2');
  act(st, { type: 'chooseTarget', k: st.zones['B.hand'][0], by: 'B' });
  act(st, { type: 'chooseTarget', k: st.zones['B.hand'][0], by: 'B' });
  ok(st.zones['B.hand'].length === 5, 'B hand = 5');
  p = top(st);
  ok(p && p.dest === 'bgnRevealAck' && p.chooser === 'B' && p.revealOwner === 'A', 'B views A hand, waits for OK');
  ok(!st.prompts.some(x => x.kind === 'chooseMode'), 'no choice before both OK');
  act(st, { type: 'skipPrompt', by: 'B' });
  p = top(st);
  ok(p && p.dest === 'bgnRevealAck' && p.chooser === 'A' && p.revealOwner === 'B', 'A views B hand, waits for OK');
  act(st, { type: 'chooseTarget', k: p.ids[0], by: 'A' }); // แตะการ์ดก็ถือว่าตกลง
  p = top(st);
  ok(p && p.kind === 'chooseMode' && p.chooser === 'A' && p.options.length === 3, 'A (lower GEM) chooses 1 of 3');
  act(st, { type: 'chooseMode', k: bgn, opt: 2, by: 'A' });
  p = top(st);
  ok(p && p.dest === 'takeControl', 'pick enemy avatar to control');
  act(st, { type: 'chooseTarget', k: bAv, by: 'A' });
  ok(BoT.zoneOf(st, bAv) === 'A.avatar', 'took control');
  ok(st.scheduled.some(s => s.op === 'returnControl' && s.player === 'B' && s.when === 'nextOwnMainPhase'), 'return scheduled at B next main');
}

/* 2) B มี GEM น้อยกว่า → B (ไม่ใช่เจ้าของการ์ด) เลือก ข้อ 1 ใต้ Deck 2 ใบ */
{
  const { st, bgn, pay } = setup({ bHand: [ZERO, ZERO, ZERO, ZERO, ZERO] });
  st.zones['A.hand'].filter(k => k !== bgn && !pay.includes(k)).forEach(k => { st.inst[k].gem = 4; });
  act(st, { type: 'summon', k: bgn, to: 'A.avatar', by: 'A', payIds: pay });
  act(st, { type: 'skipPrompt', by: 'B' });
  act(st, { type: 'skipPrompt', by: 'A' });
  const p = top(st);
  ok(p && p.kind === 'chooseMode' && p.chooser === 'B', 'B (lower GEM) gets the choice');
  const bottomB = st.zones['B.deck'].slice(0, 2);
  act(st, { type: 'chooseMode', k: bgn, opt: 0, by: 'B' });
  ok(bottomB.every(k => st.zones['B.hand'].includes(k)) && st.zones['B.hand'].length === 7, 'B took 2 from bottom of deck');
}

/* 3) อุบัติเหตุทำลาย BGN → จุติยังทำงาน */
{
  const { st, bgn, pay } = setup();
  const acc = put(st, 'B.hand', FILL);
  act(st, { type: 'summon', k: bgn, to: 'A.avatar', by: 'A', payIds: pay });
  let p = top(st);
  ok(p && p.kind === 'react' && p.reactTrigger === 'avatarSummoned' && p.options.includes(acc), 'accident window');
  act(st, { type: 'chooseTarget', k: acc, by: 'B' });
  let n = 0;
  while (top(st) && top(st).kind === 'react' && n++ < 6) act(st, { type: 'reactNo', by: top(st).chooser });
  ok(!(BoT.zoneOf(st, bgn) || '').endsWith('.avatar'), 'BGN destroyed by accident: ' + BoT.zoneOf(st, bgn));
  p = top(st);
  ok(p && p.kind === 'chooseDiscard' && p.chooser === 'B', 'จุติ still runs after accident (B discards to 5)');
}

/* 4) เชาว์ปัญญาลิง → จุติไม่ทำงาน */
{
  const { st, bgn, pay } = setup();
  const monkey = put(st, 'B.hand', 'BT04-050');
  act(st, { type: 'summon', k: bgn, to: 'A.avatar', by: 'A', payIds: pay });
  let p = top(st);
  ok(p && p.kind === 'react' && p.options.includes(monkey), 'เชาว์ปัญญาลิง window: ' + (p && p.reactTrigger));
  const handA = st.zones['A.hand'].length;
  act(st, { type: 'chooseTarget', k: monkey, by: 'B' });
  let n = 0;
  while (top(st) && top(st).kind === 'react' && n++ < 6) act(st, { type: 'reactNo', by: top(st).chooser });
  ok(!st.prompts.some(x => x.kind === 'chooseDiscard' || x.dest === 'bgnRevealAck' || x.kind === 'chooseMode'), 'จุติ cancelled');
  ok(st.zones['A.hand'].length === handA, 'A did not draw');
}
console.log('ALL OK');
