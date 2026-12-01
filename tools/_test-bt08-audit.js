/* BT08 ไล่เช็คทั้งชุด — การ์ดที่ข้อมูลผิด/ใช้ op ที่ไม่มีในระบบ */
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


run('005 ซุนกวน / 010 เซอร์นัท ดาบแห่งแสงอรุณ / 011 ซาบะริว', () => {
  const st = fresh();
  fill(st, 'A', 3);
  const sk = put(st, 'A.avatar', 'BT08-005');
  put(st, 'A.hell', 'SD07-010'); put(st, 'A.hell', 'BT12-012');
  const tgt = vanilla(st, 'B.avatar');
  ok(!use(st, sk).deny, '005 สั่งใช้ได้');
  resolveAll(st, [tgt]);
  ok(has(st, 'B.hell', tgt) && st.zones['A.hell'].length === 0, '005 คืนง่อก๊ก/พลเดินทัพ 2 ใบใต้ Deck → ทำลายการ์ด');
  const s2 = fresh();
  fill(s2, 'A', 3);
  const nut = put(s2, 'A.hell', 'BT04-003');
  const lert = put(s2, 'A.avatar', 'BT11-033');
  const sir = put(s2, 'A.hand', 'BT08-010', { cost: 0 });
  summon0(s2, sir); resolveAll(s2, [nut]);
  ok(s2.inst[nut].attachedTo === sir, '010 จุติ สวมไอ้นัทจากนรก');
  ok(P(s2, lert) === 5, '010 เลอร์ติ๊ก +2 (' + P(s2, lert) + ')');
  const s3 = fresh();
  const sb = put(s3, 'A.hand', 'BT08-011');
  ok(BoT.effCost(s3, sb) === 7, '011 ปกติ Cost 7');
  put(s3, 'B.avatar', 'BT05-017');
  ok(BoT.effCost(s3, sb) === 0, '011 ฝ่ายตรงข้ามมีเจค → Cost 0');
});

run('014 ริกกี้ ฆาตกร / 051 หนังมนุษย์ / 054 โจมตีตัวฉัน', () => {
  const st = fresh({ phase: 'Battle' });
  fill(st, 'A', 3); fill(st, 'B', 3);
  const rk = put(st, 'A.avatar', 'BT08-014');
  const doc = put(st, 'A.deck', 'BT08-016', { faceUp: false });
  const foe = vanilla(st, 'B.avatar', { power: 1 });
  act(st, { type: 'declareAttack', atk: rk, def: foe, by: 'A' });
  fightOut(st);
  const pr = st.prompts.find(p => p.kind === 'chooseMode');
  ok(!!pr, '014 ทำลายศัตรู → เลือกใช้ความสามารถ');
  if (pr) { act(st, { type: 'chooseMode', k: pr.src, opt: 0, by: 'A' }); resolveAll(st, [doc]); }
  ok(has(st, 'A.hell', rk) && has(st, 'A.avatar', doc), '014 ส่งตัวเองลงนรก → อัญเชิญริกกี้ชื่ออื่น');
  const s2 = fresh();
  fill(s2, 'A', 3);
  const r1 = put(s2, 'A.avatar', 'BT08-016');
  const sameName = put(s2, 'A.deck', 'BT08-016', { faceUp: false });
  const other = put(s2, 'A.deck', 'BT08-014', { faceUp: false });
  act(s2, { type: 'playMagic', k: put(s2, 'A.hand', 'BT08-051'), by: 'A' });
  resolveAll(s2, [r1]);
  ok(has(s2, 'A.avatar', other) && !has(s2, 'A.avatar', sameName), '051 อัญเชิญริกกี้ชื่อต่างจากใบที่ส่งไป');
  const s3 = fresh({ phase: 'Battle', active: 'B', turn: 4, turnSeq: 4 });
  fill(s3, 'A', 3); fill(s3, 'B', 3);
  const t1 = vanilla(s3, 'A.avatar'), t2 = vanilla(s3, 'A.avatar', { power: 9 });
  const rr = put(s3, 'A.hand', 'BT08-054');
  const atk = vanilla(s3, 'B.avatar', { power: 5 });
  act(s3, { type: 'declareAttack', atk, def: t1, by: 'B' });
  if (s3.prompts[0] && (s3.prompts[0].options || []).includes(rr)) choose(s3, rr, 'A');
  resolveAll(s3, [t2], 4);
  ok(s3.pending && s3.pending.def === t2, '054 เปลี่ยนเป้าโจมตีไป Avatar ที่เลือก');
});

run('017 มอเดรด / 021 โอตะท๊อปโดเนท / 027 กัฟแดน', () => {
  const st = fresh();
  fill(st, 'A', 3); fill(st, 'B', 3);
  const mo = put(st, 'A.avatar', 'BT08-017');
  const sac = vanilla(st, 'A.avatar');
  const blue = put(st, 'A.hell', 'BT08-017');
  const sword = put(st, 'A.hand', 'BT08-059');
  act(st, { type: 'playMagic', k: sword, by: 'A' });
  resolveAll(st, [mo]);
  if (!st.inst[sword].attachedTo) act(st, { type: 'attach', k: sword, to: mo, by: 'A' });
  resolveAll(st, [sac, blue]);
  ok(has(st, 'A.hell', sac) && has(st, 'A.avatar', blue), '017 สวมดาบศักดิ์สิทธิ์ → เซ่นใบอื่น อัญเชิญอัศวินโต๊ะกลมสีฟ้าจากนรก');
  const s2 = fresh();
  const ota = put(s2, 'A.avatar', 'BT08-021');
  const idol = put(s2, 'A.avatar', 'BT02-009');
  ok(!use(s2, ota).deny, '021 สั่งใช้ได้');
  act(s2, { type: 'chooseMode', k: ota, opt: 0, by: 'A' });
  choose(s2, idol);
  ok(s2.inst[ota].attachedTo === idol, '021 สวมใส่ให้ไอดอล');
  const s3 = fresh();
  put(s3, 'B.avatar', 'BT08-027');
  put(s3, 'land', 'BT08-064', { controller: 'B' });
  ok(!!act(s3, { type: 'playMagic', k: put(s3, 'A.hand', 'SD01-020'), by: 'A' }).deny, '027 มีโรงเรียนเวทย์มนต์ → ฝ่ายตรงข้ามใช้ Land ไม่ได้');
});

run('028 พี่ไท่ / 030 เต่า / 037 จูล่ง', () => {
  const st = fresh({ turn: 1, turnSeq: 1 });
  fill(st, 'A', 2);
  const a1 = put(st, 'A.deck', 'SD01-006', { faceUp: false }), a2 = put(st, 'A.deck', 'SD01-011', { faceUp: false }), a3 = put(st, 'A.deck', 'SD01-010', { faceUp: false });
  const d1 = vanilla(st, 'A.hand'), d2 = vanilla(st, 'A.hand');
  summon0(st, put(st, 'A.hand', 'BT08-028', { cost: 0 }));
  resolveAll(st, [d1, d2, a1, a2, a3]);
  ok(has(st, 'A.avatar', a1) && has(st, 'A.avatar', a2) && !has(st, 'A.avatar', a3), '028 อัญเชิญ Cost ≤1 Symbol ไม่ซ้ำ (เทพ+ยักษ์ ไม่เอาเทพซ้ำ)');
  const s2 = fresh();
  fill(s2, 'A', 3);
  const life = put(s2, 'A.life', 'BT08-070', { faceUp: false });
  const weak = vanilla(s2, 'B.avatar', { power: 2 });
  summon0(s2, put(s2, 'A.hand', 'BT08-030', { cost: 0 }));
  ok(s2.inst[life].faceUp, '030 ค้นแล้วหงาย อ่อ กระต่ายตาย');
  const pr = s2.prompts.find(p => p.kind === 'chooseMode');
  if (pr) { act(s2, { type: 'chooseMode', k: pr.src, opt: 0, by: 'A' }); resolveAll(s2, [weak]); }
  ok(has(s2, 'B.hell', weak), '030 ทำลาย Avatar ที่ POWER น้อยกว่า');
  const s3 = fresh({ active: 'B', turn: 4, turnSeq: 4 });
  fill(s3, 'A', 3);
  const gw = put(s3, 'A.avatar', 'SD07-001');
  const zl = put(s3, 'A.hand', 'BT08-037');
  act(s3, { type: 'destroyCard', k: gw, by: 'B' });
  ok(s3.prompts.some(p => p.kind === 'react' && (p.options || []).includes(zl)), '037 จ๊กก๊กถูกทำลาย → เสนอจูล่งจากมือ (จ่าย Cost)');
});

run('059 คาเรนต์ / 063 บิฟร็อสต์ / 066 เรือรบโบราณ', () => {
  const st = fresh({ phase: 'Battle' });
  fill(st, 'A', 3); fill(st, 'B', 3);
  const k = put(st, 'A.avatar', 'BT08-017');
  put(st, 'A.magic', 'BT08-059', { attachedTo: k });
  const bm = put(st, 'B.magic', 'BT11-068');
  const foe = vanilla(st, 'B.avatar', { power: 1 });
  act(st, { type: 'declareAttack', atk: k, def: foe, by: 'A' });
  fightOut(st);
  resolveAll(st, [bm]);
  ok(has(st, 'B.hell', bm), '059 ทำลายศัตรูจากการต่อสู้ → ทำลาย Magic ฝ่ายตรงข้าม');
  const s2 = fresh();
  fill(s2, 'A', 5);
  put(s2, 'land', 'BT08-063', { controller: 'A' });
  const me = vanilla(s2, 'A.avatar');
  const za = put(s2, 'A.avatar', 'CC03-033');
  use(s2, za); resolveAll(s2, [me]);
  ok(BoT.hasKw(s2, me, 'สามัคคี'), '063 มีการธรณีสูบ → Avatar ได้สามัคคี');
  const s3 = fresh();
  fill(s3, 'A', 4);
  const pl = put(s3, 'A.deck', 'SD07-010', { faceUp: false });
  const ship = put(s3, 'A.construct', 'BT08-066');
  ok(!use(s3, ship).deny, '066 สั่งใช้ได้');
  act(s3, { type: 'chooseMode', k: ship, opt: 0, by: 'A' });
  ok(s3.prompts[0] && BoT.promptCandidates(s3, s3.prompts[0]).includes(pl), '066 สอดแนมเลือกพลเดินทัพ');
});

console.log(`
${passed} passed, ${failures.length} failed`);
if (failures.length) { failures.forEach(f => console.log(" - " + f)); process.exit(1); }
