/* BT04 ไล่เช็คทั้งชุด — การ์ดที่ข้อมูลผิด/ใช้ op ที่ไม่มีในระบบ */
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


run('005 ยายกบ / 018 รัททาทุย 2 หัว / 032 พลปืน / 054 ของขวัญจากโอตะ', () => {
  const st = fresh();
  fill(st, 'A', 3);
  const weak = vanilla(st, 'A.avatar', { name: 'กบน้อย', power: 2 });
  const strong = vanilla(st, 'A.avatar', { name: 'กบใหญ่', power: 4, powerBuffCount: 3 });
  const nan = put(st, 'A.hand', 'BT04-005');
  act(st, { type: 'summon', k: nan, to: 'A.avatar', payIds: [], by: 'A' });
  const c = st.prompts[0] ? BoT.promptCandidates(st, st.prompts[0]) : [];
  ok(c.includes(strong) && !c.includes(weak), '005 เลือกได้เฉพาะกบที่ได้รับ +POWER 3 ครั้งขึ้นไป');
  choose(st, strong, 'A');
  ok(has(st, 'A.avatar', nan) && P(st, nan) === 2 + 4, '005 POWER เพิ่มตามกบที่ส่งลงนรก (' + P(st, nan) + ')');
  const s2 = fresh({ phase: 'Battle', active: 'B', turn: 4, turnSeq: 4 });
  fill(s2, 'A', 3); fill(s2, 'B', 3);
  const rat = put(s2, 'A.avatar', 'BT04-018');
  const atk = vanilla(s2, 'B.avatar', { power: 5 });
  act(s2, { type: 'declareAttack', atk, def: rat, by: 'B' });
  let g = 0;
  while (g++ < 6) {
    const p = s2.prompts[0];
    if (p && p.kind === 'combatSurvive') { act(s2, { type: 'combatSurviveYes', by: 'A' }); continue; }
    if (p && p.kind === 'react') { act(s2, { type: 'reactNo', by: p.chooser }); continue; }
    if (s2.pending) { act(s2, { type: 'resolveAttack', by: s2.pending.target }); continue; }
    break;
  }
  ok(has(s2, 'A.avatar', rat) && P(s2, rat) === 1, '018 จะถูกทำลายจากการต่อสู้ → POWER -1 แทน (' + P(s2, rat) + ')');
  const s3 = fresh();
  const gun = put(s3, 'A.avatar', 'BT04-032');
  ok(!BoT.hasKw(s3, gun, 'เตะไข่'), '032 ไม่มีนิโคไล → ไม่มีเตะไข่');
  put(s3, 'A.avatar', 'BT03-028');
  ok(BoT.hasKw(s3, gun, 'เตะไข่'), '032 มีนิโคไล → เตะไข่');
  const s4 = fresh();
  fill(s4, 'A', 3);
  const idol = put(s4, 'A.avatar', 'BT02-009');
  const gift = put(s4, 'A.magic', 'BT04-054');
  const h0 = s4.zones['A.hand'].length;
  act(s4, { type: 'attach', k: gift, to: idol, by: 'A' });
  ok(s4.inst[gift].attachedTo === idol && s4.zones['A.hand'].length === h0 + 1, '054 สวมไอดอล → จั่ว 1');
});

console.log(`
${passed} passed, ${failures.length} failed`);
if (failures.length) { failures.forEach(f => console.log(" - " + f)); process.exit(1); }
