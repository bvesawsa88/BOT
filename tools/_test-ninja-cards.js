/* เด็คนินจา — ทุกใบที่ชื่อ/ข้อความมี "นินจา" ที่ยังไม่มีเทสต์ครอบ:
 * BT09-016 รัททาทุย นินจา · BT10-004 โกเอมอน (สั่งใช้) · BT10-005 ฮันโซ (จุติ + เตะไข่) · BT11-010 ฟูมะ */
const fs = require('fs');
const path = require('path');
const BoT = require('../js/engine.js');
const cards = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/cards.json'), 'utf8'));
BoT.loadEffects(JSON.parse(fs.readFileSync(path.join(__dirname, '../data/effects-all.json'), 'utf8')));

function byCode(code) { return cards.find(c => c.code === code); }
function emptyState(extra) {
  const zones = { land: [] };
  ['A', 'B'].forEach(p => ['deck', 'hand', 'avatar', 'magic', 'construct', 'hell', 'dark', 'life'].forEach(z => { zones[p + '.' + z] = []; }));
  return Object.assign({
    inst: {}, zones, phase: 'Main', active: 'A', turn: 2, turnSeq: 2,
    strict: true, firstPlayer: 'A', fpDrawn: true,
    buffs: [], pending: null, prompts: [], scheduled: [], chain: [],
    magicUsed: { A: {}, B: {} }, log: [],
    mulliganDone: { A: true, B: true }, awaitBattleStart: false
  }, extra || {});
}
function put(st, zone, code, extra) {
  const c = byCode(code);
  if (!c) throw new Error('missing ' + code);
  const k = 't' + (Object.keys(st.inst).length + 1);
  st.inst[k] = {
    id: k, code: c.code, name: c.name, type: c.type, subtype: c.subtype || '',
    symbol: c.symbol || '', color: c.color || '', gemColor: c.gemColor || '',
    cost: c.cost, gem: c.gem, power: c.power, effect: c.effect || '—',
    img: c.imageUrl || '', faceUp: true, tapped: false, counters: 0, attachedTo: null
  };
  if (extra) Object.assign(st.inst[k], extra);
  st.zones[zone].push(k);
  return k;
}
function fillDecks(st) { for (let i = 0; i < 8; i++) { put(st, 'A.deck', 'SD01-003', { faceUp: false }); put(st, 'B.deck', 'SD01-003', { faceUp: false }); } }
function fail(msg) { console.error('FAIL', msg); process.exit(1); }
function ok(cond, msg) { if (!cond) fail(msg); console.log('ok', msg); }
function act(st, a) { const fx = BoT.applyAction(st, a); if (fx.deny) fail(a.type + ' deny: ' + fx.deny); return fx; }
const logText = st => (st.log || []).map(x => (x && x.t) || '').join('\n');

/* ---------- ฮันโซ ---------- */
{
  // จุติ (จ่าย Cost): วิชานินจา จากเด็คขึ้นมือ
  const st = emptyState({ gems: { A: 10, B: 10 } });
  fillDecks(st);
  const skill = put(st, 'A.deck', 'BT10-064', { faceUp: false });
  const ab = BoT.effectOf('BT10-005').abilities.find(x => x.keyword === 'จุติ');
  ok(ab && ab.actions[0].op === 'deckPick' && ab.actions[0].filter.nameIncludes[0] === 'วิชานินจา', 'ฮันโซ: จุติ = หาวิชานินจาจากเด็ค');
  void skill;
}
{
  // สั่งใช้จากมือ → เด้งนินจา → อัญเชิญ → เลือกนินจาได้เตะไข่
  const st = emptyState();
  fillDecks(st);
  const ninja = put(st, 'A.avatar', 'BT05-045');
  const other = put(st, 'A.avatar', 'BT05-045');
  const hanso = put(st, 'A.hand', 'BT10-005');
  act(st, { type: 'activateAbility', k: hanso, by: 'A', seed: 1 });
  act(st, { type: 'chooseTarget', k: ninja, by: 'A', seed: 2 });
  ok(BoT.zoneOf(st, hanso) === 'A.avatar', 'ฮันโซ: ลงสนามด้วยความสามารถตัวเอง');
  ok(!st.prompts.some(p => p.dest === 'deckPick' || p.kind === 'deckPick'), 'ฮันโซ: ไม่จ่าย Cost → จุติไม่ทำงาน');
  const pr = st.prompts[0];
  ok(pr && pr.dest === 'grantKeyword' && pr.keyword === 'เตะไข่', 'ฮันโซ: prompt เลือกนินจารับเตะไข่');
  const cands = BoT.promptCandidates(st, pr);
  ok(cands.includes(other) && cands.includes(hanso), 'ฮันโซ: เลือกนินจาบนสนามได้ (รวมตัวเอง)');
  act(st, { type: 'chooseTarget', k: other, by: 'A', seed: 3 });
  ok(BoT.hasKw(st, other, 'เตะไข่'), 'ฮันโซ: นินจาที่เลือกได้เตะไข่');
  const fx = BoT.applyAction(st, { type: 'activateAbility', k: put(st, 'A.hand', 'BT10-005'), by: 'A', seed: 4 });
  ok(!!fx.deny, 'ฮันโซ: ชื่อนี้ 1 ครั้ง/เทิร์น — ' + fx.deny);
}

/* ---------- โกเอมอน ---------- */
{
  const st = emptyState();
  fillDecks(st);
  const n1 = put(st, 'A.avatar', 'BT05-045');
  const goe = put(st, 'A.hand', 'BT10-004');
  let fx = BoT.applyAction(st, { type: 'activateAbility', k: goe, by: 'A', seed: 1 });
  ok(!!fx.deny || !st.prompts.length, 'โกเอมอน: นินจาไม่ครบ 2 ใบ ใช้ไม่ได้');
  st.prompts = [];
  const n2 = put(st, 'A.avatar', 'BT10-006');
  act(st, { type: 'activateAbility', k: goe, by: 'A', seed: 2 });
  act(st, { type: 'chooseTarget', k: n1, by: 'A', seed: 3 });
  ok(st.prompts[0] && st.prompts[0].dest === 'ninjaBounceSummon', 'โกเอมอน: เลือกใบที่ 2');
  act(st, { type: 'chooseTarget', k: n2, by: 'A', seed: 4 });
  ok(BoT.zoneOf(st, n1) === 'A.hand' && BoT.zoneOf(st, n2) === 'A.hand', 'โกเอมอน: นินจา 2 ใบขึ้นมือ');
  ok(BoT.zoneOf(st, goe) === 'A.avatar', 'โกเอมอน: ลงสนาม');
  ok((st.inst[goe].granted || []).some(g => g.trigger && g.trigger.on === 'lifeRevealedByAttack'), 'โกเอมอน: ได้รับความสามารถตี LIFE');
}
{
  // Battle Phase: ใช้ได้เมื่อ LIFE หงาย ≥ 3 เท่านั้น
  const st = emptyState({ phase: 'Battle' });
  fillDecks(st);
  put(st, 'A.avatar', 'BT05-045'); put(st, 'A.avatar', 'BT05-045');
  const lifes = [0, 1, 2, 3].map(() => put(st, 'A.life', 'SD01-003', { faceUp: false }));
  const goe = put(st, 'A.hand', 'BT10-004');
  let fx = BoT.applyAction(st, { type: 'activateAbility', k: goe, by: 'A', seed: 1 });
  ok(!!fx.deny, 'โกเอมอน: Battle Phase + LIFE หงาย < 3 ใช้ไม่ได้');
  lifes.slice(0, 3).forEach(k => { st.inst[k].faceUp = true; });
  fx = BoT.applyAction(st, { type: 'activateAbility', k: goe, by: 'A', seed: 2 });
  ok(!fx.deny, 'โกเอมอน: Battle Phase + LIFE หงาย ≥ 3 ใช้ได้');
  st.prompts = [];
  const st2 = emptyState({ active: 'B' });
  put(st2, 'A.avatar', 'BT05-045'); put(st2, 'A.avatar', 'BT05-045');
  fx = BoT.applyAction(st2, { type: 'activateAbility', k: put(st2, 'A.hand', 'BT10-004'), by: 'A', seed: 3 });
  ok(!!fx.deny, 'โกเอมอน: เทิร์นศัตรูใช้ไม่ได้ (ไม่ใช่ "ผู้เล่นใดก็ได้")');
}

/* ---------- ฟูมะ ---------- */
{
  const st = emptyState();
  fillDecks(st);
  const ninja = put(st, 'A.avatar', 'BT05-045');
  const fuma = put(st, 'A.hand', 'BT11-010');
  act(st, { type: 'activateAbility', k: fuma, by: 'A', seed: 1 });
  act(st, { type: 'chooseTarget', k: ninja, by: 'A', seed: 2 });
  ok(BoT.zoneOf(st, fuma) === 'A.avatar', 'ฟูมะ: ลงสนาม');
  ok(BoT.effPower(st, fuma) === 6, 'ฟูมะ: POWER 3 + 3 = ' + BoT.effPower(st, fuma));
  act(st, { type: 'endTurn', by: 'A', seed: 3 });
  ok(BoT.zoneOf(st, fuma) === 'A.dark', 'ฟูมะ: End Phase เรา → เนรเทศลงมิติมืด (' + BoT.zoneOf(st, fuma) + ')');
  ok(st.active === 'B', 'เทิร์น B');
  act(st, { type: 'endTurn', by: 'B', seed: 4 });
  // เข้า Main Phase ของ A
  if (st.phase !== 'Main') act(st, { type: 'setPhase', phase: 'Main', by: 'A', seed: 5 });
  ok(BoT.zoneOf(st, fuma) === 'A.avatar', 'ฟูมะ: เริ่ม Main Phase ถัดไปของเรา → กลับ Avatar Zone (' + BoT.zoneOf(st, fuma) + ')');
  ok(BoT.effPower(st, fuma) === 3, 'ฟูมะ: กลับมาเป็นการ์ดใหม่ POWER 3 = ' + BoT.effPower(st, fuma));
  ok(!st.scheduled.some(s => s.src === fuma), 'ฟูมะ: ไม่มีนัดค้าง (ไม่วนเนรเทศซ้ำ)');
}
{
  // ฟูมะออกจากสนามก่อน End Phase → ไม่ควรเนรเทศจากที่อื่น
  const st = emptyState();
  fillDecks(st);
  const ninja = put(st, 'A.avatar', 'BT05-045');
  const fuma = put(st, 'A.hand', 'BT11-010');
  act(st, { type: 'activateAbility', k: fuma, by: 'A', seed: 1 });
  act(st, { type: 'chooseTarget', k: ninja, by: 'A', seed: 2 });
  BoT.doMove(st, fuma, 'A.hand', null, {});
  act(st, { type: 'endTurn', by: 'A', seed: 3 });
  ok(BoT.zoneOf(st, fuma) === 'A.hand', 'ฟูมะ: ถ้าออกจากสนามไปแล้ว End Phase ไม่ดึงจากมือไปเนรเทศ (' + BoT.zoneOf(st, fuma) + ')');
}

/* ---------- รัททาทุย นินจา ---------- */
{
  // นินจาฝ่ายเราออกจากสนาม → สั่งใช้จากมือ ทิ้งการ์ด GEM รวม 3 → อัญเชิญ
  const st = emptyState({ active: 'B' });
  fillDecks(st);
  const ninja = put(st, 'A.avatar', 'BT05-045');
  const ratt = put(st, 'A.hand', 'BT09-016');
  const g3 = put(st, 'A.hand', 'SD01-001'); // GEM 2
  const g1 = put(st, 'A.hand', 'SD01-004'); // GEM 2
  void g1;
  const foeAtk = put(st, 'B.avatar', 'SD01-001');
  void foeAtk;
  // ทำลายนินจาด้วยการย้ายลงนรกผ่านเอฟเฟกต์ทั่วไป
  BoT.doMove(st, ninja, 'A.hell', null, {});
  const pr = st.prompts[0];
  ok(pr && pr.kind === 'react' && (pr.options || []).includes(ratt), 'รัททาทุย: นินจาออกจากสนาม → เสนอสั่งใช้จากมือ');
  void g3;
}
{
  // เต็มขั้น: ตอบรับ → ทิ้ง GEM รวมพอดี 3 → อัญเชิญ (ไม่ใช่ "ด้วยความสามารถตัวเอง" ไม่มีจุติ)
  const st = emptyState({ active: 'B' });
  fillDecks(st);
  const ninja = put(st, 'A.avatar', 'BT05-045');
  const ratt = put(st, 'A.hand', 'BT09-016');
  const gem2 = put(st, 'A.hand', 'SD01-001'); // GEM 2
  const gem1 = put(st, 'A.hand', 'SD01-002'); // GEM 1
  ok(+st.inst[gem2].gem === 2 && +st.inst[gem1].gem === 1, 'รัททาทุย: เตรียมการ์ด GEM 2 + 1');
  BoT.doMove(st, ninja, 'A.hell', null, {});
  act(st, { type: 'chooseTarget', k: ratt, by: 'A', seed: 1 });
  let guard = 0;
  while (st.prompts[0] && st.prompts[0].kind === 'chooseDiscard' && guard++ < 4) {
    const pick = BoT.promptCandidates(st, st.prompts[0]).find(k => k === gem2 || k === gem1);
    if (!pick) break;
    act(st, { type: 'chooseTarget', k: pick, by: 'A', seed: 2 + guard });
  }
  ok(BoT.zoneOf(st, gem2) === 'A.hell' && BoT.zoneOf(st, gem1) === 'A.hell', 'รัททาทุย: ทิ้งการ์ด GEM รวม 3');
  ok(BoT.zoneOf(st, ratt) === 'A.avatar', 'รัททาทุย: อัญเชิญลงสนาม (' + BoT.zoneOf(st, ratt) + ')');
}
{
  // Avatar ที่ไม่ใช่นินจา/รัททาทุย ออกจากสนาม → ไม่เสนอ
  const st = emptyState();
  fillDecks(st);
  const plain = put(st, 'A.avatar', 'SD01-003');
  const ratt = put(st, 'A.hand', 'BT09-016');
  BoT.doMove(st, plain, 'A.hell', null, {});
  ok(!st.prompts.some(p => (p.options || []).includes(ratt)), 'รัททาทุย: Avatar อื่นออกจากสนาม ไม่เสนอ');
}

console.log('ninja cards: all passed');
void logText;
