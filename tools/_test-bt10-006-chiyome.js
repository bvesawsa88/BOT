/* BT10-006 ชิโยเมะ นินจาสาว — สั่งใช้จากมือ: เด้งนินจาฝ่ายเรา 1 ใบขึ้นมือ แล้วอัญเชิญตัวเอง
 * อัตโนมัติ เมื่อถูกอัญเชิญด้วยความสามารถตัวเอง: เลือก Avatar ฝ่ายตรงข้าม 1 ใบ POWER -3 จนจบเทิร์น
 * บั๊กเดิม: prompt chooseBuff ไม่กรอง side:'enemy' → เลือก/ลด POWER Avatar ฝ่ายเราเองได้ */
const fs = require('fs');
const path = require('path');
const BoT = require('../js/engine.js');
const cards = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/cards.json'), 'utf8'));
BoT.loadEffects(JSON.parse(fs.readFileSync(path.join(__dirname, '../data/effects-all.json'), 'utf8')));

function byCode(code) { return cards.find(c => c.code === code); }
function emptyState(extra) {
  const zones = { land: [] };
  ['A', 'B'].forEach(p => {
    ['deck', 'hand', 'avatar', 'magic', 'construct', 'hell', 'dark', 'life'].forEach(z => {
      zones[p + '.' + z] = [];
    });
  });
  return Object.assign({
    inst: {}, zones,
    phase: 'Main', active: 'A', turn: 2, turnSeq: 2,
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
function fail(msg) { console.error('FAIL', msg); process.exit(1); }
function ok(cond, msg) { if (!cond) fail(msg); console.log('ok', msg); }
function buffSum(st, k) { return st.buffs.filter(b => b.k === k).reduce((s, b) => s + (b.amt || 0), 0); }

console.log('--- BT10-006 ชิโยเมะ นินจาสาว ---');

function setup(active) {
  const st = emptyState({ active });
  const ninja = put(st, 'A.avatar', 'BT05-045');     // นินจาไร้นาม
  const ally = put(st, 'A.avatar', 'BT04-036');      // Avatar ฝ่ายเรา (ไม่ใช่นินจา)
  const foe = put(st, 'B.avatar', 'BT04-036');
  const chi = put(st, 'A.hand', 'BT10-006');
  for (let i = 0; i < 5; i++) { put(st, 'A.deck', 'SD01-001', { faceUp: false }); put(st, 'B.deck', 'SD01-001', { faceUp: false }); }
  return { st, ninja, ally, foe, chi };
}

function activateAndBounce(t) {
  const { st, ninja, chi } = t;
  let fx = BoT.applyAction(st, { type: 'activateAbility', k: chi, by: 'A', seed: 1 });
  if (fx.deny) fail('activate deny: ' + fx.deny);
  const pr = st.prompts[0];
  ok(pr && pr.dest === 'ninjaBounceSummon', 'prompt เลือกนินจาเด้งขึ้นมือ');
  fx = BoT.applyAction(st, { type: 'chooseTarget', k: ninja, by: 'A', seed: 2 });
  if (fx.deny) fail('bounce deny: ' + fx.deny);
  ok(BoT.zoneOf(st, ninja) === 'A.hand', 'นินจากลับขึ้นมือ');
  ok(BoT.zoneOf(st, chi) === 'A.avatar', 'ชิโยเมะลงสนาม');
}

/* 1) เทิร์นเรา: เป้า -3 มีแต่ Avatar ฝ่ายตรงข้าม และลด POWER จริง */
{
  const t = setup('A');
  activateAndBounce(t);
  const { st, ally, foe, chi } = t;
  const pr = st.prompts[0];
  ok(pr && pr.kind === 'chooseBuff' && pr.amt === -3, 'prompt เลือกเป้า POWER -3');
  const cands = BoT.promptCandidates(st, pr);
  ok(cands.length === 1 && cands[0] === foe, 'เป้าเป็น Avatar ฝ่ายตรงข้ามเท่านั้น: ' + cands.join(','));
  ok(!cands.includes(ally) && !cands.includes(chi), 'ไม่มี Avatar ฝ่ายเราในตัวเลือก');
  const denyOwn = BoT.applyAction(st, { type: 'chooseTarget', k: ally, by: 'A', seed: 3 });
  ok(!!denyOwn.deny && buffSum(st, ally) === 0, 'เลือก Avatar ฝ่ายเราไม่ได้ — ' + denyOwn.deny);
  const fx = BoT.applyAction(st, { type: 'chooseTarget', k: foe, by: 'A', seed: 4 });
  if (fx.deny) fail('pick foe deny: ' + fx.deny);
  ok(buffSum(st, foe) === -3, 'Avatar ฝ่ายตรงข้าม POWER -3');
  ok(buffSum(st, ally) === 0 && buffSum(st, chi) === 0, 'Avatar ฝ่ายเราไม่โดนลด');
}

/* 2) เทิร์นฝ่ายตรงข้าม (ผู้เล่นใดก็ได้ใน Main Phase) ก็ทำงาน */
{
  const t = setup('B');
  activateAndBounce(t);
  const { st, foe } = t;
  const pr = st.prompts[0];
  ok(pr && pr.kind === 'chooseBuff', 'เทิร์นศัตรู: prompt เลือกเป้า');
  ok(BoT.promptCandidates(st, pr).join() === foe, 'เทิร์นศัตรู: เป้าเป็นฝ่ายตรงข้ามเท่านั้น');
  BoT.applyAction(st, { type: 'chooseTarget', k: foe, by: 'A', seed: 5 });
  ok(buffSum(st, foe) === -3, 'เทิร์นศัตรู: POWER -3');
}

/* 3) ฝ่ายตรงข้ามไม่มี Avatar → ข้าม ไม่ลด Avatar ฝ่ายเรา */
{
  const t = setup('A');
  t.st.zones['B.avatar'] = [];
  activateAndBounce(t);
  const { st, ally, chi } = t;
  ok(!st.prompts.some(p => p.kind === 'chooseBuff'), 'ไม่มีเป้าฝ่ายตรงข้าม → ไม่มี prompt');
  ok(buffSum(st, ally) === 0 && buffSum(st, chi) === 0, 'ไม่ลด POWER ฝ่ายเรา');
}

console.log('BT10-006 ชิโยเมะ: all passed');
