/* BT07 ไล่เช็คทั้งชุด — การ์ดที่ข้อมูลผิด/ใช้ op ที่ไม่มีในระบบ */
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


run('004 พรีวิวบอย / 005 ฤๅษีพระเจ้าตา / 007 สัตว์ทดลอง', () => {
  const st = fresh();
  const pb = put(st, 'A.avatar', 'BT07-004');
  const ally = vanilla(st, 'A.avatar', { power: 4 });
  ok(!use(st, pb).deny, '004 สั่งใช้ได้');
  resolveAll(st, [ally]);
  ok(P(st, pb) === 4, '004 POWER + เท่ากับพันธมิตร (' + P(st, pb) + ')');
  const s2 = fresh();
  fill(s2, 'A', 3);
  const rm = put(s2, 'A.deck', 'BT04-045', { faceUp: false });
  const rs = put(s2, 'A.hand', 'BT07-005');
  const g1 = vanilla(s2, 'A.hand', { gem: 2 });
  act(s2, { type: 'summon', k: rs, to: 'A.avatar', payIds: [g1], by: 'A' });
  ok(s2.prompts[0] && BoT.promptCandidates(s2, s2.prompts[0]).includes(rm), '005 จ่ายพอดี → ค้น Magic ฤษี');
  const s3 = fresh();
  const lab = put(s3, 'A.hand', 'BT07-007');
  const big = put(s3, 'A.hand', 'BT07-018');
  ok(!!BoT.gemPayDenyMsg(s3, [lab], big, 10), '007 ปกติ Gem 0 จ่ายไม่ได้');
  for (let i = 0; i < 10; i++) vanilla(s3, 'A.hell', { name: 'ศพ' + i });
  ok(!BoT.gemPayDenyMsg(s3, [lab], big, 10), '007 นรกชื่อไม่ซ้ำ 10 ใบ → นับเป็น Gem 8');
});

run('012 ครุฑสุบรรณ / 014 ครุฑวัสสวัส / 016 ครุฑปรเมศวร', () => {
  const st = fresh();
  fill(st, 'A', 3);
  const g = put(st, 'A.avatar', 'BT07-012');
  const h1 = put(st, 'A.hell', 'BT07-013'), h2 = put(st, 'A.hell', 'BT07-016');
  const flare = put(st, 'A.deck', 'BT07-062', { faceUp: false });
  const small = put(st, 'A.deck', 'BT07-015', { faceUp: false });
  ok(!use(st, g).deny, '012 สั่งใช้ได้');
  choose(st, h1);
  choose(st, h2);
  // 016 ถูกใช้เป็นค่า Cost → ค้นขนมณี แฟลร์ขึ้นมือ
  if (st.prompts[0] && st.prompts[0].dest === 'hand') choose(st, flare);
  ok(has(st, 'A.hand', flare), '016 ถูกใช้เป็นค่า Cost ของครุฑ → ขนมณี แฟลร์ขึ้นมือ');
  if (st.prompts[0] && st.prompts[0].dest === 'garudaRet') act(st, { type: 'skipPrompt', by: 'A' });
  resolveAll(st, [small]);
  ok(has(st, 'A.avatar', small), '012 คืน 2 ใบ → อัญเชิญครุฑ Cost ≤4');
  const s2 = fresh();
  fill(s2, 'A', 3);
  const back = put(s2, 'A.hell', 'BT07-013');
  const tgt = put(s2, 'A.deck', 'BT07-015', { faceUp: false });
  summon0(s2, put(s2, 'A.hand', 'BT07-014', { cost: 0 }));
  resolveAll(s2, [tgt]);
  ok(has(s2, 'A.deck', back) && has(s2, 'A.avatar', tgt), '014 คืนครุฑจากนรก → อัญเชิญครุฑจาก Deck');
});

run('018 ราชาหิมะ / 022 ชาช่าจัง / 028 ไอ้ดำ', () => {
  const st = fresh();
  const bing = put(st, 'A.hand', 'BT07-018');
  put(st, 'A.hell', 'BT07-020'); put(st, 'A.hell', 'BT07-020'); put(st, 'A.hell', 'BT07-020');
  ok(BoT.effCost(st, bing) === 7, '018 Cost ลดตามทหารหิมะในนรก (' + BoT.effCost(st, bing) + ')');
  const s2 = fresh({ phase: 'Battle' });
  fill(s2, 'B', 3);
  const cha = put(s2, 'A.avatar', 'BT07-022');
  const idol = put(s2, 'A.avatar', 'BT02-009');
  const ota = put(s2, 'A.magic', 'BT08-021', { attachedTo: idol });
  const foe = vanilla(s2, 'B.avatar', { power: 1 });
  ok(!!act(s2, { type: 'declareAttack', atk: cha, def: foe, by: 'A' }).deny, '022 ปกติโจมตีไม่ได้');
  s2.phase = 'Main';
  ok(!use(s2, cha).deny, '022 สั่งใช้ได้');
  s2.phase = 'Battle';
  ok(has(s2, 'A.hell', ota) && !act(s2, { type: 'declareAttack', atk: cha, def: foe, by: 'A' }).deny, '022 ทำลายโอตะ → โจมตีได้');
  const s3 = fresh({ phase: 'Battle' });
  fill(s3, 'A', 3); fill(s3, 'B', 3);
  const dam = put(s3, 'A.avatar', 'BT07-028');
  const sac = vanilla(s3, 'A.avatar');
  const f2 = vanilla(s3, 'B.avatar', { power: 1 });
  act(s3, { type: 'declareAttack', atk: dam, def: f2, by: 'A' });
  fightOut(s3);
  resolveAll(s3, [sac]);
  ok(has(s3, 'A.hell', sac) && !s3.inst[dam].tapped, '028 จบการต่อสู้ เซ่นใบอื่น → ตื่น');
});

run('031 เบล่า / 032 เอ็มตัวเต็ง / 033 เดซี่', () => {
  const st = fresh();
  fill(st, 'A', 3);
  put(st, 'A.avatar', 'BT07-029');
  const sp = put(st, 'A.hell', 'BT09-055');
  const weak = vanilla(st, 'B.avatar', { power: 3 });
  summon0(st, put(st, 'A.hand', 'BT07-031', { cost: 0 }));
  resolveAll(st, [sp, weak]);
  ok(has(st, 'B.hell', weak) && has(st, 'A.hell', sp), '031 ใช้ผลคาถาจากนรก (ทำลาย POWER รวม ≤4)');
  const s2 = fresh();
  fill(s2, 'A', 3); fill(s2, 'B', 3);
  put(s2, 'B.life', 'BT01-051', { faceUp: false });
  put(s2, 'A.avatar', 'BT07-032');
  const v = vanilla(s2, 'B.avatar');
  act(s2, { type: 'endTurn', by: 'A' });
  resolveAll(s2, [v]);
  ok(has(s2, 'B.hell', v) && s2.inst[s2.zones['B.life'][0]].faceUp, '032 End Phase ทำลาย Avatar + ทำความเสียหาย LIFE');
  const s3 = fresh();
  fill(s3, 'A', 3);
  put(s3, 'A.avatar', 'BT07-033');
  const bf = put(s3, 'A.deck', 'BT07-046', { faceUp: false });
  act(s3, { type: 'endTurn', by: 'A' });
  resolveAll(s3, [bf]);
  ok(has(s3, 'A.avatar', bf), '033 End Phase อัญเชิญผีเสื้อ');
  ok(P(s3, bf) === s3.inst[bf].power + 1 && BoT.hasKw(s3, bf, 'โล่มนุษย์'), '033 ผีเสื้อ POWER+1 + โล่มนุษย์');
});

run('036 ตั๊กแตนหยิน / 037 ตั๊กแตนหยาง / 038 วาฬทมิฬ', () => {
  const st = fresh();
  fill(st, 'A', 3);
  const l1 = put(st, 'A.life', 'BT01-051', { faceUp: false }), l2 = put(st, 'A.life', 'BT01-052', { faceUp: true });
  const yin = put(st, 'A.hand', 'BT07-036', { cost: 0 });
  summon0(st, yin);
  ok(st.inst[l1].faceUp, '036 หงาย LIFE บนสุด');
  resolveAll(st, [l2]);
  ok(!st.inst[l2].faceUp, '036 เลือกคว่ำ LIFE 1 ใบ');
  put(st, 'A.construct', 'BT07-073');
  vanilla(st, 'A.hand');
  ok(!use(st, yin).deny, '036 มีบัลลังก์ → สั่งใช้ได้');
  const yang = put(st, 'A.avatar', 'BT07-037');
  ok(P(st, yang) === 3 + 1, '037 POWER + LIFE หงาย (' + P(st, yang) + ')');
  st.zones['A.life'].forEach(id => { st.inst[id].faceUp = true; });
  ok(BoT.hasKw(st, yang, 'โล่มนุษย์') && BoT.hasKw(st, yang, 'ลูกฮึด'), '037 สาหัส → ลูกฮึด + โล่มนุษย์');
  const s2 = fresh();
  fill(s2, 'A', 3);
  put(s2, 'A.avatar', 'BT07-037');
  put(s2, 'A.life', 'BT01-051', { faceUp: true }); put(s2, 'A.life', 'BT01-052', { faceUp: true }); put(s2, 'A.life', 'BT01-053', { faceUp: false });
  const hy = put(s2, 'A.hell', 'BT07-039');
  summon0(s2, put(s2, 'A.hand', 'BT07-038', { cost: 0 }));
  resolveAll(s2, [hy]);
  ok(has(s2, 'A.hand', hy), '038 LIFE หงาย 2 + มีตั๊กแตน → ตั๊กแตนจากนรกขึ้นมือ');
});

run('040 หมอเลิฟ / 043 แมรี่ / 048 หยุด!! นี่ตำรวจ / 049 เพ้อเจ้อ', () => {
  const st = fresh();
  fill(st, 'A', 4);
  const want = put(st, 'A.deck', 'BT07-018', { faceUp: false });
  summon0(st, put(st, 'A.hand', 'BT07-040', { cost: 0 }));
  resolveAll(st, [want]);
  ok(has(st, 'A.hell', want) && st.inst[want].hellLocked, '040 ส่งลงนรกแบบล็อก');
  ok(BoT.promptCandidates(st, { kind: 'pick', from: 'hell', chooser: 'A', filter: {}, dest: 'hand' }).indexOf(want) < 0, '040 นำออกจากนรกไม่ได้');
  const s2 = fresh();
  fill(s2, 'A', 8);
  const av = put(s2, 'A.deck', 'BT07-018', { faceUp: false });
  put(s2, 'A.avatar', 'BT07-043');
  act(s2, { type: 'endTurn', by: 'A' });
  const pr = s2.prompts[0];
  ok(pr && pr.dest === 'scoutHandRestBottom' && BoT.promptCandidates(s2, pr).includes(av), '043 ทอยเต๋าแล้วสอดแนม เลือก Avatar ขึ้นมือ');
  const s3 = fresh();
  fill(s3, 'B', 2);
  put(s3, 'A.avatar', 'SD02-009');
  put(s3, 'A.hand', 'SD02-009');
  const foe = vanilla(s3, 'B.avatar');
  act(s3, { type: 'playMagic', k: put(s3, 'A.hand', 'BT07-048'), by: 'A' });
  resolveAll(s3, [foe]);
  ok(top(s3, 'B') === foe, '048 Avatar ฝ่ายตรงข้ามไปบนสุดของ Deck');
  const s4 = fresh({ active: 'B', turn: 4, turnSeq: 4 });
  put(s4, 'A.avatar', 'SD02-009');
  const buffed = vanilla(s4, 'B.avatar', { power: 3 });
  s4.buffs.push({ k: buffed, amt: 4, until: 'endOfTurn' });
  const r = act(s4, { type: 'playMagic', k: put(s4, 'A.hand', 'BT07-049'), by: 'A' });
  ok(!r.deny, '049 มีตำรวจ → ใช้ในเทิร์นฝ่ายตรงข้ามได้ ' + (r.deny || ''));
  resolveAll(s4, [buffed]);
  ok(P(s4, buffed) === 3, '049 POWER กลับเป็นค่าตั้งต้น');
});

run('050 / 052 / 053 / 054 / 056', () => {
  const st = fresh();
  fill(st, 'A', 2);
  const a1 = put(st, 'A.deck', 'BT07-020', { faceUp: false }), a2 = put(st, 'A.deck', 'BT07-020', { faceUp: false });
  for (let i = 0; i < 8; i++) put(st, 'A.hell', 'BT07-020');
  const hand0 = st.zones['A.hand'].length;
  act(st, { type: 'playMagic', k: put(st, 'A.hand', 'BT07-050'), by: 'A' });
  resolveAll(st, [a1, a2]);
  ok(has(st, 'A.hell', a1) && has(st, 'A.hell', a2) && st.zones['A.hand'].length === hand0 + 1, '050 ส่งทหารหิมะ 2 ใบ → นรกหิมะ ≥10 จั่ว 1');
  const s2 = fresh();
  put(s2, 'A.avatar', 'BT07-029'); put(s2, 'A.avatar', 'BT07-030');
  const strong = vanilla(s2, 'B.avatar', { power: 6 });
  vanilla(s2, 'B.avatar', { power: 2 });
  act(s2, { type: 'playMagic', k: put(s2, 'A.hand', 'BT07-052'), by: 'A' });
  resolveAll(s2, [strong]);
  ok(has(s2, 'B.magic', strong), '052 Avatar POWER ≥5 ไป Magic Zone ฝ่ายตรงข้าม');
  const s3 = fresh();
  const yin = put(s3, 'A.hell', 'BT07-036');
  ok(!!act(s3, { type: 'playMagic', k: put(s3, 'A.hand', 'BT07-053'), by: 'A' }).deny, '053 ไม่สาหัส → ใช้ไม่ได้');
  put(s3, 'A.life', 'BT01-051', { faceUp: true });
  act(s3, { type: 'playMagic', k: s3.zones['A.hand'][0], by: 'A' });
  resolveAll(s3, [yin]);
  ok(has(s3, 'A.avatar', yin), '053 สาหัส → อัญเชิญตั๊กแตนหยินจากนรก');
  const s4 = fresh();
  put(s4, 'A.avatar', 'BT06-033');
  for (let i = 0; i < 7; i++) vanilla(s4, 'A.hand');
  const pole = put(s4, 'A.hell', 'BT02-024');
  act(s4, { type: 'playMagic', k: put(s4, 'A.hand', 'BT07-054'), by: 'A' });
  resolveAll(s4, s4.zones['A.hand'].concat([pole]), 12);
  ok(has(s4, 'A.magic', pole), '054 ทิ้ง 7 → เสามงคลจากนรกไป Magic Zone');
  const s5 = fresh();
  const fromHell = put(s5, 'B.hell', 'BT07-013');
  BoT.applyAction(s5, { type: 'move', k: fromHell, to: 'B.avatar', by: 'B' });
  const normal = vanilla(s5, 'B.avatar');
  fill(s5, 'A', 3);
  act(s5, { type: 'playMagic', k: put(s5, 'A.hand', 'BT07-056'), by: 'A' });
  resolveAll(s5);
  ok(has(s5, 'B.hell', fromHell) && has(s5, 'B.avatar', normal), '056 ทำลายเฉพาะ Avatar ที่มาจากนรก');
});

run('055 เปลี่ยนเมน / 058 แบงค์ Portal / 062 ขนมณี / 063 / 064 / 069 / 070', () => {
  const st = fresh();
  fill(st, 'A', 2);
  const idol = put(st, 'A.avatar', 'BT02-009');
  const ota = put(st, 'A.magic', 'BT08-021', { attachedTo: idol });
  const other = put(st, 'A.deck', 'BT03-026', { faceUp: false });
  put(st, 'A.deck', 'BT02-009', { faceUp: false });
  act(st, { type: 'playMagic', k: put(st, 'A.hand', 'BT07-055'), by: 'A' });
  resolveAll(st, [idol, other]);
  ok(has(st, 'A.avatar', other) && st.inst[ota].attachedTo === other, '055 สลับไอดอล + ย้ายโอตะ');
  const s2 = fresh();
  fill(s2, 'A', 2);
  put(s2, 'A.avatar', 'SD02-007');
  const b1 = put(s2, 'A.deck', 'BT07-021', { faceUp: false }), b2 = put(s2, 'A.deck', 'BT06-022', { faceUp: false });
  act(s2, { type: 'playMagic', k: put(s2, 'A.hand', 'BT07-058'), by: 'A' });
  resolveAll(s2, [b1, b2]);
  ok(has(s2, 'A.hell', b1) && has(s2, 'A.hand', b2), '058 แบงค์ 1 ใบลงนรก 1 ใบขึ้นมือ');
  const s3 = fresh();
  const gar = put(s3, 'A.avatar', 'BT07-013');
  const fl = put(s3, 'A.magic', 'BT07-062', { attachedTo: gar });
  act(s3, { type: 'destroyCard', k: gar, by: 'B' });
  ok(has(s3, 'A.avatar', gar) && has(s3, 'A.hell', fl), '062 ขนมณีลงนรกแทน ครุฑไม่ออกจากสนาม');
  const s4 = fresh();
  put(s4, 'A.avatar', 'BT07-029');
  const mage = put(s4, 'A.avatar', 'BT07-030');
  put(s4, 'A.magic', 'BT07-063', { attachedTo: mage });
  const p0 = P(s4, mage);
  vanilla(s4, 'B.avatar', { power: 2 });
  act(s4, { type: 'playMagic', k: put(s4, 'A.hand', 'BT09-055'), by: 'A' });
  resolveAll(s4);
  ok(P(s4, mage) === p0 + 1, '063 ใช้คาถา → โฮสต์ POWER +1 (' + p0 + '→' + P(s4, mage) + ')');
  const s5 = fresh();
  const host = vanilla(s5, 'A.avatar');
  const chair = put(s5, 'A.hand', 'BT07-064');
  fill(s5, 'A', 3);
  act(s5, { type: 'playMagic', k: chair, by: 'A' });
  resolveAll(s5, [host]);
  if (!s5.inst[chair].attachedTo) act(s5, { type: 'attach', k: chair, to: host, by: 'A' });
  ok((s5.inst[host].extraNames || []).includes('Super Air'), '064 โฮสต์ได้รับชื่อ Super Air');
  const s6 = fresh();
  put(s6, 'land', 'BT07-069', { controller: 'A' });
  const cop = put(s6, 'A.avatar', 'SD02-009');
  const robo = put(s6, 'A.avatar', 'BT07-008');
  const ghost = put(s6, 'A.avatar', 'SD03-014');
  ok(P(s6, cop) === 4 && BoT.hasKw(s6, robo, 'สามัคคี') && BoT.hasKw(s6, ghost, 'โล่มนุษย์'), '069 ตำรวจได้ความสามารถตาม Symbol');
  const s7 = fresh();
  put(s7, 'land', 'BT07-070', { controller: 'A' });
  const hit = put(s7, 'A.avatar', 'BT02-023');
  const miss = vanilla(s7, 'A.avatar');
  ok(P(s7, hit) === 7 && P(s7, miss) === 3, '070 เฉพาะการ์ดโดนใจ POWER +1');
});

console.log(`
${passed} passed, ${failures.length} failed`);
if (failures.length) { failures.forEach(f => console.log(" - " + f)); process.exit(1); }
