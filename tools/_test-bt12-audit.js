/* BT12 ไล่เช็คทั้งชุด — จุดที่ _test-bt12.js ยังไม่ครอบ
 * 027 ซุนฮก / 035 หัวหน้าชนเผ่า: ที่เหลือจากสอดแนม "เรียงไว้บนหรือใต้ Deck" (เลือกเอง)
 * 019 มามิ: บน Magic Zone → Avatar ฝ่ายเราที่มี ≥2 Symbol +1
 * 043 แอมเฟสต้า: Avatar ฝ่ายเราที่ไม่ใช่ Overdose ใช้ความสามารถไม่ได้ (ตลอด ไม่ต้อง Overdose)
 * 008 ร่างอวตารพระราม: เสนอจากมือเฉพาะเมื่อ "พระนารายณ์" ทำลายศัตรูจากการต่อสู้ */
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

run('035 ที่เหลือเลือกไว้บน/ใต้ Deck', () => {
  const mk = () => {
    const st = fresh();
    fill(st, 'A', 3);
    const t = vanilla(st, 'A.deck', { name: 'ผู้รู้ความจริง ทดสอบ' });
    const r1 = vanilla(st, 'A.deck', { name: 'เหลือ1' });
    const r2 = vanilla(st, 'A.deck', { name: 'เหลือ2' });
    const r3 = vanilla(st, 'A.deck', { name: 'เหลือ3' });
    const h = put(st, 'A.hand', 'BT12-035', { cost: 0 });
    act(st, { type: 'summon', k: h, to: 'A.avatar', payIds: [], by: 'A' });
    return { st, t, rest: [r1, r2, r3] };
  };
  let { st, t, rest } = mk();
  choose(st, t);
  ok(has(st, 'A.hand', t), '035 ขึ้นมือ');
  ok(st.scout && st.scout.noTake && st.scout.ids.length === 3 && rest.every(r => st.scout.ids.includes(r)), '035 เปิดให้เรียงที่เหลือ 3 ใบ');
  ok(!!act(st, { type: 'endTurn', by: 'A' }).deny, '035 ยังจัดกองไม่เสร็จ จบเทิร์นไม่ได้');
  act(st, { type: 'scoutEnd', where: 'top', by: 'A' });
  ok(!st.scout && rest.includes(top(st, 'A')) && st.zones['A.deck'].slice(-3).every(x => rest.includes(x)), '035 เลือกไว้บนกอง → 3 ใบอยู่บนสุด');

  ({ st, t, rest } = mk());
  choose(st, t);
  act(st, { type: 'scoutEnd', where: 'bottom', by: 'A' });
  ok(st.zones['A.deck'].slice(0, 3).every(x => rest.includes(x)), '035 เลือกไว้ใต้กอง → 3 ใบอยู่ล่างสุด');
});

run('027 ซุนฮก ที่เหลือเลือกไว้บน/ใต้ Deck', () => {
  const st = fresh();
  const pay = put(st, 'A.hand', 'BT12-027');
  const gen = put(st, 'A.hand', 'BT12-026', { cost: 1 });
  fill(st, 'A', 3);
  const other = vanilla(st, 'A.deck', { name: 'ไม่ใช่' });
  const g = vanilla(st, 'A.deck', { name: 'ขุนพลทดสอบ', color: 'ฟ้า', symbol: 'ต่างชาติ' });
  act(st, { type: 'summon', k: gen, to: 'A.avatar', payIds: [pay], by: 'A' });
  let guard = 0;
  while (st.prompts[0] && !(st.prompts[0].ids || []).includes(g) && guard++ < 4) act(st, { type: 'skipPrompt', by: st.prompts[0].chooser });
  ok(st.prompts[0] && (st.prompts[0].ids || []).includes(g), '027 จ่ายเป็น Cost แล้วสอดแนม 2');
  choose(st, g);
  ok(has(st, 'A.hand', g), '027 ขุนพลฟ้าต่างชาติขึ้นมือ');
  ok(st.scout && st.scout.ids.length === 1 && st.scout.ids[0] === other, '027 เปิดให้เลือกที่เหลือไว้บน/ใต้');
  act(st, { type: 'scoutEnd', where: 'top', by: 'A' });
  ok(top(st, 'A') === other, '027 ไว้บนกองได้');
});

run('019 มามิ บน Magic Zone', () => {
  const st = fresh();
  const mami = put(st, 'A.magic', 'BT12-019');
  const two = put(st, 'A.avatar', 'BT12-006'); // ไซเบอร์ + เทพ
  const one = vanilla(st, 'A.avatar');
  const foe2 = put(st, 'B.avatar', 'BT12-006');
  const withMami = [P(st, two), P(st, one), P(st, foe2)];
  st.zones['A.magic'] = st.zones['A.magic'].filter(x => x !== mami);
  st.zones['A.hell'].push(mami);
  const without = [P(st, two), P(st, one), P(st, foe2)];
  ok(withMami[0] === without[0] + 1, '019 Avatar 2 Symbol ฝ่ายเรา +1 (' + without[0] + '→' + withMami[0] + ')');
  ok(withMami[1] === without[1], '019 Avatar Symbol เดียวไม่บวก');
  ok(withMami[2] === without[2], '019 ฝ่ายตรงข้ามไม่บวก');
});

run('043 แอมเฟสต้า ล็อกความสามารถ', () => {
  const st = fresh();
  fill(st, 'A', 3);
  put(st, 'A.avatar', 'BT12-043');
  const one = put(st, 'A.avatar', 'BT12-036');
  ok(!!use(st, one).deny, '043 Avatar ไม่ใช่ Overdose ใช้ความสามารถไม่ได้ (ไม่ต้อง Overdose)');
  const st2 = fresh();
  fill(st2, 'A', 3);
  const one2 = put(st2, 'A.avatar', 'BT12-036');
  ok(!use(st2, one2).deny, '043 ไม่มีแอมเฟสต้า ใช้ได้ปกติ');
});

run('008 ร่างอวตารพระราม', () => {
  const setup = (atkCode) => {
    const st = fresh({ phase: 'Battle' });
    fill(st, 'A', 3); fill(st, 'B', 3);
    const atk = put(st, 'A.avatar', atkCode);
    const rama = put(st, 'A.hand', 'BT12-008');
    const foe = vanilla(st, 'B.avatar', { power: 1 });
    act(st, { type: 'declareAttack', atk, def: foe, by: 'A' });
    let g = 0;
    while (st.pending && g++ < 4) {
      if (st.prompts[0] && st.prompts[0].kind === 'react') { act(st, { type: 'reactNo', by: st.prompts[0].chooser }); continue; }
      act(st, { type: 'resolveAttack', by: st.pending.target });
    }
    return { st, atk, rama, foe };
  };
  let { st, rama, foe } = setup('SD01-002'); // พระนารายณ์
  ok(has(st, 'B.hell', foe), '008 พระนารายณ์ชนะการต่อสู้');
  ok(st.prompts.some(p => p.kind === 'naraiHandForm' && p.options.some(o => o.k === rama)), '008 เสนอสั่งใช้จากมือ');
  ({ st, rama, foe } = setup('SD01-003')); // พระอินทร์ (ไม่ใช่นารายณ์)
  ok(has(st, 'B.hell', foe) && !st.prompts.some(p => p.kind === 'naraiHandForm'), '008 ผู้ชนะไม่ใช่พระนารายณ์ → ไม่เสนอ');
});

console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) { failures.forEach(f => console.log(' - ' + f)); process.exit(1); }
