/* LIFE ห้ามลากย้ายด้วยมือในโหมดกติกา (เล่นกับเพื่อน/บอท)
   บั๊ก: ลาก/รูดการ์ด LIFE พลาดไปโดนโซนอื่น → engine ย้ายออกจากกอง LIFE → LIFE เหลือ 3-4 ใบ */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const E = require('../js/engine.js');
const cards = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/cards.json'), 'utf8'));
E.loadEffects(JSON.parse(fs.readFileSync(path.join(__dirname, '../data/effects-all.json'), 'utf8')));

let fails = 0;
function test(name, fn) { try { fn(); console.log('PASS', name); } catch (e) { fails++; console.log('FAIL', name, '—', e.message); } }
function mk(strict) {
  const st = E.buildInitialState(cards, () => 0.5, {
    A: { main: { 'SD01-006': 30 }, life: { 'SD01-021': 5 } },
    B: { main: { 'SD01-006': 30 }, life: { 'SD01-021': 5 } }
  }, { strict });
  st.mulliganDone = { A: true, B: true }; st.active = 'A'; st.phase = 'Main'; st.turn = 3; st.turnSeq = 3;
  return st;
}
const act = (st, a) => E.applyAction(st, Object.assign({ by: 'A', seed: 1 }, a)) || {};

['hand', 'hell', 'deck', 'avatar', 'magic', 'construct'].forEach(dest => {
  test(`โหมดกติกา: ลาก LIFE (คว่ำ) ไป ${dest} ไม่ได้`, () => {
    const st = mk(true);
    const k = st.zones['A.life'][0];
    act(st, { type: 'move', k, to: 'A.' + dest });
    assert.strictEqual(st.zones['A.life'].length, 5);
  });
});
test('โหมดกติกา: ลาก LIFE ที่หงายแล้วไปมือไม่ได้', () => {
  const st = mk(true);
  const k = st.zones['A.life'][0];
  st.inst[k].faceUp = true;
  act(st, { type: 'move', k, to: 'A.hand' });
  assert.strictEqual(st.zones['A.life'].length, 5);
});
test('โหมดกติกา: ลากการ์ดจากมือเข้ากอง LIFE ไม่ได้', () => {
  const st = mk(true);
  const k = st.zones['A.hand'][0];
  act(st, { type: 'move', k, to: 'A.life' });
  assert.strictEqual(st.zones['A.life'].length, 5);
});
test('โหมดกติกา: หงาย LIFE (toggleFace) ยังทำได้', () => {
  const st = mk(true);
  const k = st.zones['A.life'][0];
  act(st, { type: 'toggleFace', k });
  assert.strictEqual(st.zones['A.life'].length, 5);
});
test('โต๊ะเสรี: ยังย้าย LIFE ด้วยมือได้', () => {
  const st = mk(false);
  const k = st.zones['A.life'][0];
  act(st, { type: 'move', k, to: 'A.hand' });
  assert.strictEqual(st.zones['A.life'].length, 4);
});

console.log(fails ? `\n${fails} FAILED` : '\nALL PASS');
process.exit(fails ? 1 : 0);
