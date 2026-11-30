/* BT09-022 โซน่า โพลีกอน — จุติ: สอดแนม 3 เลือกไซเบอร์/ปลา Cost ≤ 5 อัญเชิญ · ที่เหลือคืนเด็คสับ · ถ้าคือ โฮคุ จั่ว 1 */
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


function sonaJuti(topCodes) {
  const st = emptyState();
  for (let i = 0; i < 6; i++) put(st, 'A.deck', 'SD01-003', { faceUp: false });
  const top = topCodes.map(c => put(st, 'A.deck', c, { faceUp: false })); // ใบท้ายอาเรย์ = บนสุด
  const sona = put(st, 'A.hand', 'BT09-022', { cost: 0 });
  act(st, { type: 'summon', k: sona, to: 'A.avatar', by: 'A', seed: 1 });
  return { st, sona, top };
}

console.log('--- BT09-022 โซน่า จุติ ---');
{
  // โฮคุอยู่ใน 3 ใบบน → อัญเชิญได้ + จั่ว 1 · ที่เหลือกลับเด็ค
  const { st, top } = sonaJuti(['SD01-003', 'BT09-007', 'SD01-003']);
  const hoku = top[1];
  const pr = st.prompts[0];
  ok(pr && pr.kind === 'pick' && pr.dest === 'avatar' && (pr.ids || []).length === 3, 'จุติ: สอดแนม 3 ใบ เลือกอัญเชิญ');
  const cands = BoT.promptCandidates(st, pr);
  ok(cands.length === 1 && cands[0] === hoku, 'จุติ: เลือกได้แค่ไซเบอร์/ปลา Cost ≤ 5 (' + cands.join(',') + ')');
  const hand0 = st.zones['A.hand'].length;
  act(st, { type: 'chooseTarget', k: hoku, by: 'A', seed: 2 });
  ok(BoT.zoneOf(st, hoku) === 'A.avatar', 'จุติ: โฮคุลงสนาม');
  ok(st.zones['A.hand'].length === hand0 + 1, 'จุติ: เป็นโฮคุ → จั่ว 1');
  ok(top.filter(k => k !== hoku).every(k => BoT.zoneOf(st, k) === 'A.deck'), 'จุติ: ที่เหลือกลับเข้าเด็ค');
  ok(st.zones['A.deck'].length === 6 + 2 - 1, 'จุติ: เด็คเหลือ 7 (จั่วไป 1)');
}
{
  // ไซเบอร์ที่ไม่ใช่โฮคุ → อัญเชิญได้แต่ไม่จั่ว
  const { st, top } = sonaJuti(['SD01-003', 'BT09-006', 'SD01-003']);
  const lucia = top[1];
  const hand0 = st.zones['A.hand'].length;
  act(st, { type: 'chooseTarget', k: lucia, by: 'A', seed: 2 });
  ok(BoT.zoneOf(st, lucia) === 'A.avatar', 'จุติ: ลูเซีย (ไซเบอร์) ลงสนาม');
  ok(st.zones['A.hand'].length === hand0, 'จุติ: ไม่ใช่โฮคุ → ไม่จั่ว');
}
{
  // อัญเชิญโซน่าด้วยผลการ์ด (ไม่จ่าย Cost) → ไม่มีจุติ: ตรวจที่ data
  const ab = BoT.effectOf('BT09-022').abilities.find(x => x.keyword === 'จุติ');
  ok(ab.trigger.if === 'paidCost', 'จุติ: ทำงานเฉพาะอัญเชิญแบบจ่าย Cost');
}
console.log('โซน่า จุติ: all passed');
