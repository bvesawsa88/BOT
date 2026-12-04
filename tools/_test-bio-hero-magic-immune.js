/* focused: วีรชนชีวภาพ (BT05-042 / CC02-040) — Avatar เขียวที่จ่ายด้วยใบนี้ ไม่รับผล Magic ฝ่ายตรงข้าม
   จนจบเทิร์นต่อไปของฝ่ายตรงข้าม: รวม Magic ที่ไม่เล็งเป้า (จมน้ำ / ลุ้นเยี่ยวเหนียว) และ Land ต่อเนื่อง (หมู่บ้านเห็ด) */
const fs = require('fs');
const path = require('path');
const BoT = require('../js/engine.js');
const cards = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/cards.json'), 'utf8'));
BoT.loadEffects(JSON.parse(fs.readFileSync(path.join(__dirname, '../data/effects-all.json'), 'utf8')));

function byCode(code) { return cards.find(c => c.code === code); }
function emptyState() {
  const zones = { land: [] };
  ['A', 'B'].forEach(p => {
    ['deck', 'hand', 'avatar', 'magic', 'construct', 'hell', 'dark', 'life'].forEach(z => { zones[p + '.' + z] = []; });
  });
  return {
    inst: {}, zones,
    phase: 'Main', active: 'A', turn: 4, turnSeq: 4,
    strict: true, firstPlayer: 'A', fpDrawn: true,
    buffs: [], pending: null, prompts: [], scheduled: [], chain: [],
    magicUsed: { A: {}, B: {} }, log: [],
    mulliganDone: { A: true, B: true }, awaitBattleStart: false,
    attacksThisTurn: { A: 0, B: 0 }, skipLethalPlead: true
  };
}
function put(st, zone, c, extra) {
  if (typeof c === 'string') c = byCode(c);
  if (!c) throw new Error('missing card');
  const k = 't' + (Object.keys(st.inst).length + 1);
  st.inst[k] = {
    id: k, code: c.code, name: c.name, type: c.type, subtype: c.subtype || '',
    symbol: c.symbol || '', color: c.color || '', gemColor: c.gemColor || '',
    cost: c.cost, gem: c.gem, power: c.power, effect: c.effect || '—',
    faceUp: true, tapped: false, counters: 0, attachedTo: null
  };
  if (extra) Object.assign(st.inst[k], extra);
  st.zones[zone].push(k);
  return k;
}
function fail(msg) { console.error('FAIL', msg); process.exit(1); }
function ok(cond, msg) { if (!cond) fail(msg); console.log('ok', msg); }
function act(st, a) {
  const fx = BoT.applyAction(st, Object.assign({ seed: 1 }, a));
  if (fx && fx.deny) fail(a.type + ' deny: ' + fx.deny);
  return fx;
}
function drain(st) {
  let n = 0;
  while ((st.prompts || []).length && n++ < 12) {
    const pr = st.prompts[0];
    if (pr.kind === 'react') { act(st, { type: 'reactNo', by: pr.chooser }); continue; }
    const cands = BoT.promptCandidates(st, pr) || [];
    if (cands[0]) act(st, { type: 'chooseTarget', k: cands[0], by: pr.chooser });
    else act(st, { type: 'skipPrompt', by: pr.chooser });
  }
}

const vanillaGreen = cards.find(c => c.type === 'Avatar' && c.color === 'เขียว' && c.cost >= 1 && c.cost <= 4
  && c.power >= 4 && (!c.effect || c.effect === '-' || c.effect === '—'));
const vanillaRed = cards.find(c => c.type === 'Avatar' && c.color === 'แดง' && c.power >= 2
  && (!c.effect || c.effect === '-' || c.effect === '—'));
ok(vanillaGreen && vanillaRed, 'fixtures ' + [vanillaGreen, vanillaRed].map(c => c && c.code).join(','));

function setup() {
  const st = emptyState();
  for (let i = 0; i < 10; i++) {
    put(st, 'A.deck', 'SD01-003'); put(st, 'B.deck', 'SD01-003');
    put(st, 'A.life', 'SD01-011', { faceUp: false }); put(st, 'B.life', 'SD01-011', { faceUp: false });
  }
  const hero = put(st, 'A.hand', 'BT05-042');
  const av = put(st, 'A.hand', vanillaGreen);
  act(st, { type: 'summon', k: av, to: 'A.avatar', payIds: [hero], by: 'A' });
  drain(st);
  return { st, av };
}
function payFor(st, side, m) {
  const pay = cards.filter(c => c.type === 'Avatar' && c.gemColor === (m.color || 'ขาว')).sort((a, b) => b.gem - a.gem)[0];
  const ids = []; let g = 0;
  while (g < (+m.cost || 0)) { ids.push(put(st, side + '.hand', pay)); g += pay.gem || 1; }
  return ids;
}
function toBTurn(st) {
  act(st, { type: 'endTurn', by: 'A' }); drain(st);
  if (st.active !== 'B') fail('expected B turn, got ' + st.active);
  st.phase = 'Main';
}

{
  const { st, av } = setup();
  ok(BoT.zoneOf(st, av) === 'A.avatar', 'green Avatar summoned');
  ok(!!st.inst[av].immuneOppMagicUntil, 'paid with วีรชนชีวภาพ → immune flag set');
}

// จมน้ำ: ฝ่ายตรงข้ามเลือก Avatar ตัวเอง — แต่ A ถูกบังคับเลือกใบที่ไม่รับผลไม่ได้
{
  const { st, av } = setup();
  toBTurn(st);
  put(st, 'B.avatar', vanillaRed);
  const m = byCode('BT03-046');
  const mk = put(st, 'B.hand', m);
  act(st, { type: 'playMagic', k: mk, payIds: payFor(st, 'B', m), by: 'B' });
  drain(st);
  ok(BoT.zoneOf(st, av) === 'A.avatar', 'จมน้ำ does not return protected Avatar (now ' + BoT.zoneOf(st, av) + ')');
}

// หมู่บ้านเห็ด (Land ของฝ่ายตรงข้าม): ไม่ลดครึ่ง POWER ของใบที่ไม่รับผล
{
  const { st, av } = setup();
  toBTurn(st);
  const foe = put(st, 'B.avatar', vanillaRed);
  const before = BoT.effPower(st, av);
  const m = byCode('BT07-067');
  const mk = put(st, 'B.hand', m);
  act(st, { type: 'playMagic', k: mk, payIds: payFor(st, 'B', m), by: 'B' });
  drain(st);
  ok(BoT.zoneOf(st, mk) === 'land', 'หมู่บ้านเห็ด on Land');
  ok(BoT.effPower(st, av) === before, 'protected Avatar keeps POWER ' + before + ' (now ' + BoT.effPower(st, av) + ')');
  ok(BoT.effPower(st, foe) === Math.floor(vanillaRed.power / 2), 'other Avatars still halved');
}

// ลุ้นเยี่ยวเหนียว (React ตอนประกาศโจมตี): ใบที่ไม่รับผลไม่กลับเด็คแม้ทอยแพ้
{
  const { st, av } = setup();
  const def = put(st, 'B.avatar', vanillaRed, { power: 1 });
  st.phase = 'Battle';
  const m = byCode('BT08-056');
  const mk = put(st, 'B.hand', m);
  const pay = payFor(st, 'B', m);
  act(st, { type: 'declareAttack', atk: av, def, by: 'A' });
  act(st, { type: 'playMagic', k: mk, payIds: pay, by: 'B', seed: 3 });
  drain(st);
  ok(BoT.zoneOf(st, av) !== 'A.deck', 'ลุ้นเยี่ยวเหนียว does not send protected Avatar to deck (now ' + BoT.zoneOf(st, av) + ')');
}

// เชาว์ปัญญาลิง (Magic React ของฝ่ายตรงข้าม): ใช้กับ Avatar ที่ไม่รับผลไม่ได้ — ความสามารถตอนอัญเชิญยังทำงาน
{
  const greenWithSummonAb = cards.filter(c => c.type === 'Avatar' && c.color === 'เขียว' && +c.cost >= 1 && +c.cost <= 4);
  let tested = 0;
  for (const g of greenWithSummonAb) {
    const run = withHero => {
      const st = emptyState();
      for (let i = 0; i < 10; i++) {
        put(st, 'A.deck', 'SD01-003'); put(st, 'B.deck', 'SD01-003');
        put(st, 'A.life', 'SD01-011', { faceUp: false }); put(st, 'B.life', 'SD01-011', { faceUp: false });
      }
      const pay = put(st, 'A.hand', withHero ? 'BT05-042' : cards.find(c => c.type === 'Avatar' && c.gemColor === 'เขียว' && c.gem >= 4 && !/วีรชนชีวภาพ/.test(c.name)));
      const av = put(st, 'A.hand', g);
      const monkey = put(st, 'B.hand', 'BT04-050');
      const fx = BoT.applyAction(st, { type: 'summon', k: av, to: 'A.avatar', payIds: [pay], by: 'A', seed: 1 });
      if (fx && fx.deny) return null;
      let offered = false, n = 0;
      while ((st.prompts || []).length && n++ < 12) {
        const pr = st.prompts[0];
        if (pr.kind === 'react' && pr.chooser === 'B' && (pr.options || []).includes(monkey)) { offered = true; break; }
        if (pr.kind === 'react') { BoT.applyAction(st, { type: 'reactNo', by: pr.chooser }); continue; }
        break;
      }
      return { st, av, monkey, offered };
    };
    const ctrl = run(false);
    if (!ctrl || !ctrl.offered) continue; // ใบนี้ไม่เปิดหน้าต่างเชาว์ปัญญาลิง
    const prot = run(true);
    ok(prot && !prot.offered, `${g.code} ${g.name}: เชาว์ปัญญาลิง not offered vs protected Avatar`);
    ok(!prot.st.inst[prot.av].nullifyUntilEOT, `${g.code}: protected Avatar keeps its abilities`);
    // ตรงไปที่ op: ถ้าหลุดเข้ามาก็ต้องไม่มีผล
    act(ctrl.st, { type: 'chooseTarget', k: ctrl.monkey, by: 'B' });
    { let n = 0; while ((ctrl.st.prompts || []).length && ctrl.st.prompts[0].kind === 'react' && n++ < 6) act(ctrl.st, { type: 'reactNo', by: ctrl.st.prompts[0].chooser }); }
    const ctrlLog = (ctrl.st.log || []).map(x => x.t).join('\n');
    ok(!!ctrl.st.inst[ctrl.av].nullifyUntilEOT || /สูญเสียความสามารถ/.test(ctrlLog), `${g.code}: control (no hero) still nullified by เชาว์ปัญญาลิง`);
    if (++tested >= 2) break;
  }
  ok(tested > 0, 'found green Avatar that opens เชาว์ปัญญาลิง window');
}

// หมดเวลาหลังจบเทิร์นต่อไปของฝ่ายตรงข้าม
{
  const { st, av } = setup();
  toBTurn(st);
  ok(!!st.inst[av].immuneOppMagicUntil, 'still immune during opponent next turn');
  act(st, { type: 'endTurn', by: 'B' }); drain(st);
  ok(!st.inst[av].immuneOppMagicUntil, 'immunity ends after opponent next turn');
}

console.log('all bio-hero magic-immune tests passed');
