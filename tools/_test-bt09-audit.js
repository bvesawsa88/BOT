/* BT09 ไล่เช็คทั้งชุด — การ์ดที่ข้อมูลผิด/ใช้ op ที่ไม่มีในระบบ */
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


run('002 เนอร์เกิ้ล / 017 พี่โปจิ / 034 ปอนด์', () => {
  const st = fresh();
  fill(st, 'A', 3);
  const n = put(st, 'A.avatar', 'BT09-002');
  ok(P(st, n) === 2, '002 ไม่บวกตัวเอง (' + P(st, n) + ')');
  const pound = put(st, 'A.avatar', 'BT09-034');
  ok(P(st, pound) === 4, '002 แห่หัวใบอื่น +1');
  const s2 = fresh();
  fill(s2, 'A', 3);
  const poji = put(s2, 'A.avatar', 'BT09-017');
  const banish = put(s2, 'A.deck', 'SD01-007', { faceUp: false });
  const ner = put(s2, 'A.deck', 'BT09-002', { faceUp: false });
  ok(!use(s2, poji).deny, '017 สั่งใช้ได้');
  act(s2, { type: 'chooseMode', k: poji, opt: 0, by: 'A' });
  choose(s2, banish); choose(s2, ner);
  ok(has(s2, 'A.dark', banish) && has(s2, 'A.avatar', ner), '017 เนรเทศ Avatar จาก Deck → อัญเชิญเนอร์เกิ้ล');
  ok(P(s2, poji) === 4 + 2, '002 อัญเชิญด้วยพี่โปจิ → +2 แทน (' + P(s2, poji) + ')');
  const s3 = fresh();
  vanilla(s3, 'A.hell');
  const pd = put(s3, 'A.avatar', 'BT09-034');
  ok(!use(s3, pd).deny, '034 สั่งใช้ได้');
  resolveAll(s3, [pd]);
  ok(BoT.hasKw(s3, pd, 'ลูกฮึด') && BoT.hasKw(s3, pd, 'โล่มนุษย์'), '034 ได้ลูกฮึด + โล่มนุษย์');
});

run('015 เพนกวินหิมะ / 018 ตัวอะไรสักอย่างที่เป็นมิตร', () => {
  const st = fresh();
  fill(st, 'A', 3);
  const pg = put(st, 'A.avatar', 'BT09-015');
  const t1 = put(st, 'A.deck', 'BT07-020', { faceUp: false }), t2 = put(st, 'A.deck', 'BT07-020', { faceUp: false });
  ok(!use(st, pg).deny, '015 สั่งใช้ได้');
  act(st, { type: 'chooseMode', k: pg, opt: 0, by: 'A' });
  resolveAll(st, [t1, t2]);
  ok(has(st, 'A.hell', pg) && has(st, 'A.avatar', t1) && has(st, 'A.avatar', t2), '015 เซ่นตัวเอง → อัญเชิญทหารหิมะ 2 ใบ');
  const s2 = fresh();
  const fr = put(s2, 'A.avatar', 'BT09-018');
  const big = put(s2, 'A.hand', 'BT09-046');
  act(s2, { type: 'destroyCard', k: fr, by: 'A' });
  resolveAll(s2, []);
  ok(BoT.effCost(s2, big) === 4, '018 คำสั่งเสีย: Cost บนมือของ "ตัวอะไรสักอย่าง" -2 (' + BoT.effCost(s2, big) + ')');
  s2.turnSeq = 9; s2.turn = 9;
  ok(BoT.effCost(s2, big) === 4, '018 ทั้งเกม');
  const other = put(s2, 'A.hand', 'SD01-007', { cost: 0 });
  ok(!!act(s2, { type: 'summon', k: other, to: 'A.avatar', payIds: [], by: 'A' }).deny, '018 อัญเชิญได้แค่เอเลี่ยนฟ้า');
});

run('020 กัล / 021 คราเค่น', () => {
  const st = fresh();
  fill(st, 'A', 3);
  const foe = vanilla(st, 'B.avatar', { power: 0 });
  summon0(st, put(st, 'A.hand', 'BT09-020', { cost: 0 }));
  resolveAll(st, [foe]);
  ok(has(st, 'A.magic', foe) && st.inst[foe].name === 'ข้ารับใช้ของ มนุษย์ดาว R18', '020 จุติ ยึดศัตรู POWER น้อยกว่าเป็นข้ารับใช้');
  const s2 = fresh();
  fill(s2, 'A', 3);
  const sv = put(s2, 'A.magic', 'SD01-007', { name: 'ข้ารับใช้ของ มนุษย์ดาว R18' });
  const gal = put(s2, 'A.hand', 'BT09-020');
  ok(!use(s2, gal).deny, '020 สั่งใช้จากมือ');
  choose(s2, sv); resolveAll(s2, []);
  ok(has(s2, 'A.avatar', gal) && P(s2, gal) === 1 + 3, '020 ส่งข้ารับใช้ 1 ใบ → POWER ตั้งต้น +3 (' + P(s2, gal) + ')');
  const s3 = fresh();
  const kr = put(s3, 'A.avatar', 'BT09-021');
  const big = vanilla(s3, 'B.avatar', { power: 9 });
  const d = vanilla(s3, 'A.hand');
  ok(!use(s3, kr).deny, '021 สั่งใช้ได้');
  resolveAll(s3, [d, big]);
  ok(has(s3, 'B.magic', big), '021 ส่ง Avatar POWER ≥8 ไป Magic Zone ฝ่ายตรงข้าม');
});

run('032 วินดิโก้ / 033 สกินวอคเกอร์ / 035 เนฟิล', () => {
  const st = fresh();
  fill(st, 'A', 3); fill(st, 'B', 3);
  const w = put(st, 'B.hand', 'BT09-032');
  const foes = [0, 1, 2].map(() => put(st, 'A.hand', 'SD01-006', { cost: 0 }));
  summon0(st, foes[0]); summon0(st, foes[1]); summon0(st, foes[2]);
  const pr = st.prompts.find(p => p.reactTrigger === 'enemySummonCountMinThisTurn');
  ok(pr && pr.options.includes(w), '032 ฝ่ายตรงข้ามอัญเชิญใบที่ 3 → เสนอวินดิโก้');
  while (st.prompts[0] && st.prompts[0] !== pr) act(st, { type: 'reactNo', by: st.prompts[0].chooser });
  choose(st, w, 'B');
  choose(st, foes[1], 'A');
  ok(has(st, 'B.avatar', w) && has(st, 'A.avatar', foes[1]) && has(st, 'A.hell', foes[0]) && has(st, 'A.hell', foes[2]), '032 อัญเชิญ → ฝ่ายตรงข้ามเลือกเก็บ 1 ที่เหลือลงนรก');
  const s2 = fresh();
  const sk = put(s2, 'A.avatar', 'BT09-033', { summonPaidExact: true });
  const tg = vanilla(s2, 'B.avatar', { power: 7, cost: 5 });
  ok(!use(s2, sk).deny, '033 พอดี → สั่งใช้ได้'); choose(s2, tg);
  ok(P(s2, sk) === 7 && s2.inst[sk].name === 'ทดสอบ', '033 คัดลอกชื่อ/POWER');
  act(s2, { type: 'endTurn', by: 'A' });
  ok(s2.inst[sk].name === 'สกินวอคเกอร์' && P(s2, sk) === 1, '033 จบเทิร์นกลับค่าเดิม');
  const s3 = fresh({ phase: 'Battle' });
  fill(s3, 'A', 3); fill(s3, 'B', 3);
  const nf = put(s3, 'A.avatar', 'BT09-035');
  const foe = vanilla(s3, 'B.avatar', { power: 6 });
  act(s3, { type: 'declareAttack', atk: nf, def: foe, by: 'A' });
  fightOut(s3);
  ok(P(s3, nf) === 14, '035 จบการต่อสู้ POWER -6 (' + P(s3, nf) + ')');
});

run('051 ไม้กวาด / 055 เสกควาย / 069 ด่านตรวจ / 072 โพเดียม / 073 ภฤคุ / 075 ห้างโรงเกลือ', () => {
  const st = fresh();
  fill(st, 'A', 4);
  const m1 = put(st, 'B.magic', 'BT11-068'), m2 = put(st, 'B.magic', 'BT11-068');
  act(st, { type: 'playMagic', k: put(st, 'A.hand', 'BT09-051'), by: 'A' });
  resolveAll(st, []);
  ok(has(st, 'B.hell', m1) && has(st, 'B.hell', m2) && st.zones['A.hand'].length === 1, '051 ทำลาย Magic Zone ฝ่ายตรงข้าม 2 ใบ → จั่ว 1');
  const s2 = fresh();
  put(s2, 'A.avatar', 'BT10-026');
  const a = vanilla(s2, 'B.avatar', { power: 1 }), b = vanilla(s2, 'B.avatar', { power: 3 }), c = vanilla(s2, 'B.avatar', { power: 2 });
  act(s2, { type: 'playMagic', k: put(s2, 'A.hand', 'BT09-055'), by: 'A' });
  resolveAll(s2, [b, a, c]);
  ok(has(s2, 'B.hell', a) && has(s2, 'B.hell', b) && has(s2, 'B.avatar', c), '055 ทำลาย POWER รวม ≤4');
  const s3 = fresh();
  put(s3, 'land', 'BT09-069', { controller: 'A' });
  summon0(s3, put(s3, 'A.hand', 'SD01-006', { cost: 0 }));
  summon0(s3, put(s3, 'A.hand', 'SD01-006', { cost: 0 }));
  ok(!!summon0(s3, put(s3, 'A.hand', 'SD01-006', { cost: 0 })).deny, '069 อัญเชิญได้ 2 ครั้ง/เทิร์น');
  const s4 = fresh();
  fill(s4, 'A', 3);
  put(s4, 'A.avatar', 'BT12-036');
  const pod = put(s4, 'A.construct', 'BT09-072');
  const h = vanilla(s4, 'A.hand');
  const topBefore = top(s4, 'A');
  ok(!use(s4, pod).deny, '072 สั่งใช้ได้'); choose(s4, h);
  ok(top(s4, 'A') === h && has(s4, 'A.hand', topBefore), '072 สลับการ์ดบนมือกับบนสุด Deck');
  const s5 = fresh();
  fill(s5, 'A', 3);
  put(s5, 'A.construct', 'BT09-073');
  fill(s5, 'B', 3);
  const fh0 = s5.zones['A.hand'].length;
  act(s5, { type: 'playMagic', k: put(s5, 'A.hand', 'BT04-045'), by: 'A' });
  resolveAll(s5, []);
  ok(s5.log.some(x => /สำนักภฤคุ/.test(x.t || '') && /จั่ว/.test(x.t || '')) || s5.zones['A.hand'].length > fh0, '073 ใช้ Magic ฤษี → จั่ว 1');
  const s6 = fresh();
  put(s6, 'B.construct', 'BT09-075');
  const av = vanilla(s6, 'A.avatar', { cost: 3 });
  ok(BoT.effCost(s6, av) === 2, '075 Avatar ฝ่ายตรงข้าม Cost -1');
});

run('061 ทะลุบ้าน / 063 ลงกา / 068 กระบองตำรวจ / 074 ตู้เสื้อผ้า', () => {
  const st = fresh({ phase: 'Battle' });
  fill(st, 'A', 3); fill(st, 'B', 3);
  const big = vanilla(st, 'A.avatar', { power: 9 });
  const r = put(st, 'A.hand', 'BT09-061');
  const lf = put(st, 'B.life', 'SD01-003', { faceUp: false });
  const foe = vanilla(st, 'B.avatar', { power: 2 });
  act(st, { type: 'declareAttack', atk: big, def: foe, by: 'A' });
  let g = 0;
  while (st.prompts[0] && !(st.prompts[0].options || []).includes(r) && g++ < 3) act(st, { type: 'reactNo', by: st.prompts[0].chooser });
  if (st.prompts[0]) choose(st, r, 'A');
  resolveAll(st, []);
  fightOut(st);
  ok(st.inst[lf].faceUp, '061 POWER ≥8 ทำลายศัตรูจากการต่อสู้ → หงาย LIFE ศัตรู');
  const s2 = fresh({ phase: 'Battle' });
  fill(s2, 'A', 3); fill(s2, 'B', 3);
  const y1 = vanilla(s2, 'A.avatar', { symbol: 'ยักษ์', power: 3 }), y2 = vanilla(s2, 'A.avatar', { symbol: 'ยักษ์', power: 4 });
  const r2 = put(s2, 'A.hand', 'BT09-063');
  const f2 = vanilla(s2, 'B.avatar', { power: 6 });
  act(s2, { type: 'declareAttack', atk: y1, def: f2, by: 'A' });
  let g2 = 0;
  while (s2.prompts[0] && !(s2.prompts[0].options || []).includes(r2) && g2++ < 3) act(s2, { type: 'reactNo', by: s2.prompts[0].chooser });
  ok(s2.prompts[0] && (s2.prompts[0].options || []).includes(r2), '063 เสนอ React เมื่อยักษ์ต่อสู้');
  if (s2.prompts[0]) choose(s2, r2, 'A');
  resolveAll(s2, [y2]);
  ok(s2.inst[y2].tapped && P(s2, y1) === 7, '063 ยักษ์อีกใบนอน → POWER ไปเพิ่ม (' + P(s2, y1) + ')');
  const s3 = fresh({ phase: 'Battle' });
  fill(s3, 'A', 3); fill(s3, 'B', 3);
  const cop = vanilla(s3, 'A.avatar', { name: 'ตำรวจ ทดสอบ', power: 5 });
  put(s3, 'A.magic', 'BT09-068', { attachedTo: cop });
  const hcard = vanilla(s3, 'B.hell');
  const fz = vanilla(s3, 'B.avatar', { power: 1 });
  put(s3, 'A.construct', 'BT09-074');
  act(s3, { type: 'declareAttack', atk: cop, def: fz, by: 'A' });
  fightOut(s3);
  resolveAll(s3, [hcard]);
  ok(top(s3, 'B') === hcard, '068 ทำลายจากการต่อสู้ → การ์ดในนรกศัตรูไปบนสุด Deck ศัตรู');
});

console.log(`
${passed} passed, ${failures.length} failed`);
if (failures.length) { failures.forEach(f => console.log(" - " + f)); process.exit(1); }
