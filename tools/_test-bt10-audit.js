/* BT10 ไล่เช็คทั้งชุด — การ์ดที่ข้อมูลผิด/ใช้ op ที่ไม่มีในระบบ */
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


run('001 พระพิฆเนศ', () => {
  const st = fresh({ active: 'B', turn: 4, turnSeq: 4 });
  fill(st, 'A', 3); fill(st, 'B', 5);
  const g = put(st, 'A.avatar', 'BT10-001');
  const sac = put(st, 'A.avatar', 'SD01-007');
  const lucia = put(st, 'B.avatar', 'BT09-006');
  put(st, 'B.deck', 'BT09-007', { faceUp: false });
  act(st, { type: 'activateAbility', k: lucia, by: 'B' });
  const pr = st.prompts[0];
  ok(pr && pr.kind === 'react' && (pr.options || []).includes(g), '001 เสนอยกเลิกความสามารถจากสนาม');
  choose(st, g, 'A');
  choose(st, sac, 'A');
  ok(has(st, 'A.hell', sac) && !st.prompts.some(p => p.chooser === 'B'), '001 เซ่นเทพใบอื่น → ยกเลิกความสามารถ');
});

run('010 ซัลลี่วอดก้า', () => {
  const st = fresh();
  const v = put(st, 'A.avatar', 'BT10-010'); const w = put(st, 'A.avatar', 'BT10-023');
  st.inst[v].pairWith = w; st.inst[w].pairWith = v;
  const tgt = vanilla(st, 'A.avatar');
  ok(BoT.hasKw(st, w, 'สามัคคี'), '010 ไมค์วิสกี้มีสามัคคี');
  act(st, { type: 'unity', k: w, to: tgt, by: 'A' });
  ok(!st.inst[w].tapped, '010 Avatar ใน Link ใช้สามัคคี → ตื่น');
});

run('011 ซุนฮูหยิน', () => {
  const st = fresh();
  fill(st, 'A', 3);
  const red = put(st, 'A.deck', 'BT12-011', { faceUp: false });
  const blue = put(st, 'A.deck', 'SD07-003', { faceUp: false });
  summon0(st, put(st, 'A.hand', 'BT10-011', { cost: 0 }));
  const c = st.prompts[0] ? BoT.promptCandidates(st, st.prompts[0]) : [];
  ok(c.includes(red) && !c.includes(blue), '011 สอดแนมเลือกขุนพลต่างชาติสีเดียวกัน (แดง/เขียว)');
});

run('012 บ่าวแสม', () => {
  const st = fresh({ phase: 'Battle' });
  fill(st, 'A', 5); fill(st, 'B', 3);
  vanilla(st, 'A.dark'); vanilla(st, 'A.dark');
  const k = put(st, 'A.avatar', 'BT10-012', { tapped: false });
  const foe = vanilla(st, 'B.avatar', { power: 9 });
  act(st, { type: 'declareAttack', atk: k, def: foe, by: 'A' });
  const pr = st.prompts.find(p => p.kind === 'chooseMode');
  ok(st.zones['A.dark'].length === 3, '012 เนรเทศการ์ดบนสุด Deck');
  ok(pr, '012 เลือกผลตามจำนวนมิติมืด');
  if (pr) { while (st.prompts[0] !== pr) act(st, { type: 'reactNo', by: st.prompts[0].chooser }); act(st, { type: 'chooseMode', k: pr.src, opt: 1, by: 'A' }); }
  ok(!st.inst[k].tapped, '012 มิติมืด ≥2 → ตื่น');
});

run('015 ริกกี้ / 016 กระรอก', () => {
  const st = fresh({ phase: 'Battle' });
  fill(st, 'A', 3); fill(st, 'B', 3);
  const r = put(st, 'A.avatar', 'BT10-015');
  const foe = vanilla(st, 'B.avatar', { power: 1 });
  act(st, { type: 'declareAttack', atk: r, def: foe, by: 'A' });
  fightOut(st);
  ok(has(st, 'B.dark', foe), '015 Avatar ที่ถูกทำลายจากการต่อสู้ถูกเนรเทศแทน');
  const st2 = fresh();
  fill(st2, 'A', 3);
  const sq = put(st2, 'A.hand', 'BT10-016');
  ok(!!use(st2, sq).deny, '016 ยังไม่ได้อัญเชิญเอเลี่ยนฟ้า Cost 5+ → ใช้ไม่ได้');
  const gal = put(st2, 'A.hand', 'BT09-020', { cost: 0 });
  summon0(st2, gal); st2.inst[gal].cost = 6;
  st2.prompts = [];
  ok(!use(st2, sq).deny && has(st2, 'A.avatar', sq), '016 อัญเชิญเอเลี่ยนฟ้า Cost 6 แล้ว → อัญเชิญจากมือ');
});

run('017 018 019 สิ่งปฏิกูล', () => {
  const st = fresh();
  fill(st, 'A', 3);
  const poo = put(st, 'A.avatar', 'BT10-017');
  const king = put(st, 'A.deck', 'BT10-019', { faceUp: false });
  for (let i = 0; i < 5; i++) put(st, 'A.hell', 'BT10-018');
  const foe = vanilla(st, 'B.avatar', { power: 7 });
  act(st, { type: 'destroyCard', k: poo, by: 'A' });
  resolveAll(st, [king, foe]);
  ok(has(st, 'A.avatar', king), '017 เทิร์นเรา → อัญเชิญสิ่งปฏิกูลแทนขึ้นมือ');
  ok(st.inst[foe].name === 'สิ่งปฏิกูล' && P(st, foe) === 1 && st.inst[foe].symbol === 'สัตว์วิเศษ', '019 ถูกอัญเชิญด้วยสิ่งปฏิกูล → แปลงศัตรูเป็นสิ่งปฏิกูล POWER 1');
  vanilla(st, 'B.hand');
  ok(!use(st, king).deny, '019 สั่งใช้ทำลายสิ่งปฏิกูล');
  choose(st, foe);
  ok(has(st, 'B.hell', foe) && st.zones['B.hand'].length === 0, '019 ทำลายสำเร็จ → สุ่มทิ้งมือฝ่ายตรงข้าม 1');
  ok(st.inst[foe].name !== 'สิ่งปฏิกูล', '019 ออกจากสนามแล้วชื่อกลับเป็นเดิม');
  const st2 = fresh({ active: 'B', turn: 4, turnSeq: 4 });
  const silver = put(st2, 'A.avatar', 'BT10-018');
  const f2 = vanilla(st2, 'B.avatar', { power: 5 });
  act(st2, { type: 'destroyCard', k: silver, by: 'B' });
  resolveAll(st2, [f2]);
  ok(P(st2, f2) === 4, '018 เทิร์นฝ่ายตรงข้าม → -1 (' + P(st2, f2) + ')');
});

run('020 เตียวคับ', () => {
  const st = fresh({ phase: 'Battle', active: 'B', turn: 4, turnSeq: 4 });
  put(st, 'A.avatar', 'BT10-020');
  const w = put(st, 'A.avatar', 'SD07-003');
  const other = vanilla(st, 'A.avatar');
  const atk = vanilla(st, 'B.avatar');
  ok(!!act(st, { type: 'declareAttack', atk, def: w, by: 'B' }).deny, '020 เลือกโจมตีวุยก๊กใบอื่นไม่ได้');
  ok(!act(st, { type: 'declareAttack', atk, def: other, by: 'B' }).deny, '020 Avatar ที่ไม่ใช่วุยก๊กโจมตีได้');
});

run('021 แบงค์ ชาวดาวพฤหัส / 023 ไมค์วิสกี้', () => {
  const st = fresh();
  fill(st, 'A', 3);
  const bk = put(st, 'A.deck', 'SD02-007', { faceUp: false });
  const j = put(st, 'A.avatar', 'BT10-021');
  const dd = vanilla(st, 'A.hand');
  ok(!use(st, j).deny, '021 สั่งใช้ได้');
  choose(st, dd);
  act(st, { type: 'chooseMode', k: j, opt: 1, by: 'A' });
  resolveAll(st, [bk]);
  ok(has(st, 'A.hell', bk), '021 ส่งแบงค์จาก Deck ลงนรก');
  const st2 = fresh();
  fill(st2, 'A', 3);
  const sv = put(st2, 'A.hand', 'BT10-010');
  summon0(st2, put(st2, 'A.hand', 'BT10-023', { cost: 0 }));
  const h0 = st2.zones['A.hand'].length;
  choose(st2, sv);
  ok(has(st2, 'A.avatar', sv) && st2.zones['A.hand'].length === h0, '023 อัญเชิญ Link Cost ≤4 จากมือ — เป็นซัลลี่วอดก้า → จั่ว 1');
});

run('035 แก๊ง Super Card / 057 1-2-2', () => {
  const st = fresh({ active: 'B', turn: 4, turnSeq: 4 });
  fill(st, 'A', 6); fill(st, 'B', 3);
  put(st, 'A.avatar', 'BT10-035');
  [0, 1, 2].forEach(() => vanilla(st, 'A.hand'));
  act(st, { type: 'endTurn', by: 'B' });
  ok(st.zones['A.hand'].length === 5, '035 มือ 3 ใบ → Draw Phase จั่ว 2 (' + st.zones['A.hand'].length + ')');
  const s2 = fresh({ mainCount: { A: 1, B: 1 } });
  fill(s2, 'A', 6); fill(s2, 'B', 3);
  const m = put(s2, 'A.hand', 'BT10-057');
  summon0(s2, put(s2, 'A.hand', 'SD01-006', { cost: 0 }));
  ok(!!act(s2, { type: 'playMagic', k: m, by: 'A' }).deny, '057 ไม่ใช่การกระทำแรกของ Main Phase → ใช้ไม่ได้');
  const s3 = fresh({ mainCount: { A: 1, B: 1 } });
  fill(s3, 'A', 8); fill(s3, 'B', 3);
  const m3 = put(s3, 'A.hand', 'BT10-057');
  ok(!act(s3, { type: 'playMagic', k: m3, by: 'A' }).deny, '057 ใบแรก ใช้ได้');
  resolveAll(s3, []);
  ok(s3.zones['A.hand'].length === 3, '057 จั่ว 3');
  act(s3, { type: 'endTurn', by: 'A' }); act(s3, { type: 'endTurn', by: 'B' });
  ok(s3.zones['A.hand'].length === 3, '057 Draw Phase ถัดไปไม่ได้จั่ว (' + s3.zones['A.hand'].length + ')');
});

run('036 เนโกะเมะ / 054 เหนือฟ้าใต้หล้า', () => {
  const st = fresh();
  fill(st, 'A', 5); fill(st, 'B', 3);
  const n = put(st, 'A.avatar', 'BT10-036');
  use(st, n);
  act(st, { type: 'chooseMode', k: n, opt: 0, by: 'A' });
  const h0 = st.zones['A.hand'].length;
  const land = put(st, 'A.hand', 'SD01-020');
  act(st, { type: 'playMagic', k: land, by: 'A' });
  resolveAll(st, []);
  ok(st.zones['A.hand'].length === h0 + 1, '036 ใช้ Land → จั่ว 1 (' + (st.zones['A.hand'].length - h0) + ')');
  const s2 = fresh();
  fill(s2, 'A', 5);
  put(s2, 'A.deck', 'BT07-051', { faceUp: false });
  put(s2, 'A.avatar', 'BT10-026');
  const m = put(s2, 'A.hand', 'BT10-054'); vanilla(s2, 'A.hand');
  act(s2, { type: 'playMagic', k: m, by: 'A' });
  resolveAll(s2, []);
  const k2 = s2.zones['A.hand'].find(id => s2.inst[id].code === 'BT07-051');
  ok(!!k2, '054 คาถาขึ้นมือ');
  const fx = act(s2, { type: 'playMagic', k: k2, by: 'A' });
  ok(!fx.deny || !/ครบ 1 ครั้ง/.test(fx.deny), '054 มีจอมเวทย์ → ใช้ Normal Magic เพิ่มได้ ' + (fx.deny || ''));
});

run('046 คามุ / 049 ม้าเฉียว / 050 ชิบาตะ', () => {
  const ab = BoT.effectOf('BT10-046').abilities[0];
  ok(ab.trigger.on === 'afterAttackCombat' && ab.actions[0].op === 'guessOppTopType', '046 จบการต่อสู้ที่โจมตี → ทายประเภท');
  const st = fresh();
  fill(st, 'A', 3);
  const m = put(st, 'A.avatar', 'BT10-049');
  act(st, { type: 'endTurn', by: 'A' });
  ok(has(st, 'A.hand', m), '049 ไม่มีขุนพลเขียวต่างชาติใบอื่น → กลับขึ้นมือ');
  const s2 = fresh();
  const sb = put(s2, 'A.hand', 'BT10-050', { cost: 0 });
  summon0(s2, sb);
  const foe = vanilla(s2, 'B.avatar', { cost: 6, power: 2 });
  s2.inst[sb].summonPaidExact = true;
  ok(!use(s2, sb).deny, '050 พอดี → สั่งใช้ได้');
  choose(s2, foe);
  ok(P(s2, foe) === 6 && BoT.effCost(s2, foe) === 2, '050 สลับ Cost 6 ↔ POWER 2');
  s2.inst[sb].summonPaidExact = false;
});

run('058 พายุหิมะ / 060 ผู้มาเยือน / 071 Podcast', () => {
  const st = fresh();
  fill(st, 'A', 2);
  put(st, 'A.avatar', 'BT07-019');
  for (let i = 0; i < 8; i++) put(st, 'A.hell', 'BT07-020');
  const t1 = put(st, 'A.deck', 'BT07-020', { faceUp: false }), t2 = put(st, 'A.deck', 'BT08-022', { faceUp: false }), t3 = put(st, 'A.deck', 'BT07-020', { faceUp: false });
  const king = put(st, 'A.deck', 'BT07-018', { faceUp: false });
  const m = put(st, 'A.hand', 'BT10-058');
  ok(!act(st, { type: 'playMagic', k: m, by: 'A' }).deny, '058 ใช้ได้');
  resolveAll(st, [t2, t1]);
  ok(has(st, 'A.avatar', t2) && has(st, 'A.avatar', t1) && !has(st, 'A.avatar', t3), '058 อัญเชิญทหารหิมะ Cost รวม ≤6');
  act(st, { type: 'endTurn', by: 'A' });
  resolveAll(st, [king]);
  ok(has(st, 'A.hell', t1) && has(st, 'A.hell', t2) && has(st, 'A.avatar', king), '058 End Phase ส่งลงนรก แล้วอัญเชิญราชาหิมะ');
  const s2 = fresh();
  fill(s2, 'A', 3);
  const al = put(s2, 'A.deck', 'BT09-018', { faceUp: false });
  const v = put(s2, 'A.hand', 'BT10-060'); const d = put(s2, 'A.hand', 'BT08-046');
  act(s2, { type: 'playMagic', k: v, by: 'A' });
  resolveAll(s2, [d, al]);
  ok(has(s2, 'A.avatar', al) && s2.inst[v].attachedTo === al, '060 อัญเชิญเอเลี่ยน แล้วสวมการ์ดนี้');
  const s3 = fresh();
  const pod = put(s3, 'land', 'BT10-071', { controller: 'A' });
  const ref = put(s3, 'A.hand', 'SD01-007');
  const a1 = vanilla(s3, 'A.avatar', { power: 3 }), a2 = vanilla(s3, 'A.avatar', { power: 4 });
  ok(!use(s3, pod).deny, '071 สั่งใช้ได้');
  choose(s3, ref);
  act(s3, { type: 'chooseMode', k: s3.prompts[0].src, opt: 0, by: 'A' });
  const c = s3.prompts[0] ? BoT.promptCandidates(s3, s3.prompts[0]) : [];
  ok(c.includes(a1) && !c.includes(a2), '071 เลือกข้อมูล POWER 3 → เลือกได้เฉพาะ POWER 3');
  choose(s3, a1); resolveAll(s3, []);
  ok(P(s3, a1) === 5 && has(s3, 'A.dark', ref), '071 +2 แล้วเนรเทศใบที่แสดง');
});

run('073 ดวงจันทร์วันเพ็ญ / 038 Miner', () => {
  const st = fresh();
  put(st, 'A.construct', 'BT10-073');
  const jan = put(st, 'A.avatar', 'SD06-002');
  ok(BoT.hasKw(st, jan, 'โล่มนุษย์'), '073 Avatar ค่ายบางระจัน ได้โล่มนุษย์');
  const s2 = fresh({ phase: 'Battle' });
  fill(s2, 'A', 3); fill(s2, 'B', 5);
  ['SD01-008', 'SD02-007', 'SD03-009', 'SD04-001'].forEach(c => put(s2, 'A.hell', c));
  const mi = put(s2, 'A.avatar', 'BT10-038');
  const foe = vanilla(s2, 'B.avatar', { power: 9 });
  act(s2, { type: 'declareAttack', atk: mi, def: foe, by: 'A' });
  ok(s2.zones['B.dark'].length === 2, '038 แบงค์ 4 ชื่อในนรก → โจมตีเนรเทศ Deck ศัตรู 2');
});

console.log(`
${passed} passed, ${failures.length} failed`);
if (failures.length) { failures.forEach(f => console.log(" - " + f)); process.exit(1); }
