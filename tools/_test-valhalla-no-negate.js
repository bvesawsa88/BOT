/* focused: เสียงเรียกแห่งวัลฮัลลา (BT06-052) ยกเลิกได้แค่การประกาศโจมตี — ห้ามโผล่ในหน้าต่างขัด ชายจากอนาคต / อย่าให้มีครั้งที่ 2 */
const fs = require('fs');
const path = require('path');
const BoT = require('../js/engine.js');
const cards = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/cards.json'), 'utf8'));
BoT.loadEffects(JSON.parse(fs.readFileSync(path.join(__dirname, '../data/effects-all.json'), 'utf8')));
function byCode(code) { return cards.find(c => c.code === code); }
function emptyState() {
  const zones = { land: [] };
  ['A', 'B'].forEach(p => ['deck', 'hand', 'avatar', 'magic', 'construct', 'hell', 'dark', 'life'].forEach(z => { zones[p + '.' + z] = []; }));
  return { inst: {}, zones, phase: 'Main', active: 'A', turn: 2, turnSeq: 2, strict: true, firstPlayer: 'A', fpDrawn: true,
    buffs: [], pending: null, prompts: [], scheduled: [], chain: [], magicUsed: { A: {}, B: {} }, log: [],
    mulliganDone: { A: true, B: true }, awaitBattleStart: false };
}
function put(st, zone, code) {
  const c = byCode(code); const k = 't' + (Object.keys(st.inst).length + 1);
  st.inst[k] = { id: k, code: c.code, name: c.name, type: c.type, subtype: c.subtype || '', symbol: c.symbol || '', color: c.color || '',
    gemColor: c.gemColor || '', cost: c.cost, gem: c.gem, power: c.power, effect: c.effect || '—', img: '', faceUp: true, tapped: false, counters: 0, attachedTo: null };
  st.zones[zone].push(k); return k;
}
function fail(m) { console.error('FAIL', m); process.exit(1); }
function ok(c, m) { if (!c) fail(m); console.log('ok', m); }
{
  const st = emptyState();
  for (let i = 0; i < 6; i++) { put(st, 'A.deck', 'SD01-010'); put(st, 'B.deck', 'SD01-010'); }
  const mag = put(st, 'A.hand', 'BT01-038');      // ความเจริญ
  const twice = put(st, 'A.hand', 'BT05-058');    // อย่าให้มีครั้งที่ 2
  const valA = put(st, 'A.hand', 'BT06-052');
  const future = put(st, 'B.hand', 'BT01-041');   // ชายจากอนาคต
  const valB = put(st, 'B.hand', 'BT06-052');
  const names = p => (p.options || []).map(k => st.inst[k].name).join('|');
  let fx = BoT.applyAction(st, { type: 'playMagic', k: mag, by: 'A', seed: 1 });
  if (fx.deny) fail('play deny ' + fx.deny);
  let p = st.prompts[0];
  ok(p && p.mode === 'negateMagic' && p.chooser === 'B' && p.options.includes(future), 'B window has ชายจากอนาคต: ' + names(p));
  ok(!p.options.includes(valB), 'Valhalla not offered vs Normal magic');
  fx = BoT.applyAction(st, { type: 'chooseTarget', k: future, by: 'B', seed: 2 });
  if (fx.deny) fail('future deny ' + fx.deny);
  p = st.prompts[0];
  ok(p && p.mode === 'negateMagic' && p.chooser === 'A', 'A window vs ชายจากอนาคต: ' + names(p));
  ok(!p.options.includes(valA), 'A cannot cancel ชายจากอนาคต with Valhalla');
  if (p.options.includes(twice)) {
    fx = BoT.applyAction(st, { type: 'chooseTarget', k: twice, by: 'A', seed: 3 });
    if (fx.deny) fail('twice deny ' + fx.deny);
    p = st.prompts[0];
    ok(!p || p.mode !== 'negateMagic' || !p.options.includes(valB), 'B cannot cancel อย่าให้มีครั้งที่ 2 with Valhalla' + (p ? ': ' + names(p) : ''));
  } else console.log('  (อย่าให้มีครั้งที่ 2 not legal vs ชายจากอนาคต here)');
}
console.log('ALL OK');
