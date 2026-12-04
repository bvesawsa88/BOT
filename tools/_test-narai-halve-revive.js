// พระนารายณ์ เทพผู้พิทักษ์ (KD01-005): ลดครึ่งแทนตาย แล้วตาย → ชุบจากนรก (พระพรหม) ต้องกลับมา POWER 8
const fs = require('fs');
const path = require('path');
const Module = require('module');
const srcPath = path.join(__dirname, '../js/engine.js');
let src = fs.readFileSync(srcPath, 'utf8');
src = src.replace(/return \{ hellGemAvailable,/, 'return { __destroyCard: destroyCard, hellGemAvailable,');
const m = new Module(srcPath); m.filename = srcPath; m.paths = Module._nodeModulePaths(path.dirname(srcPath));
m._compile(src, srcPath);
const BoT = m.exports;
const cards = JSON.parse(fs.readFileSync(path.join(__dirname, '../data/cards.json'), 'utf8'));
BoT.loadEffects(JSON.parse(fs.readFileSync(path.join(__dirname, '../data/effects-all.json'), 'utf8')));
const byCode = code => cards.find(c => c.code === code);
function emptyState() {
  const zones = { land: [] };
  ['A', 'B'].forEach(p => ['deck', 'hand', 'avatar', 'magic', 'construct', 'hell', 'dark', 'life'].forEach(z => { zones[p + '.' + z] = []; }));
  return { inst: {}, zones, phase: 'Main', active: 'A', turn: 2, turnSeq: 2, strict: true, firstPlayer: 'A', fpDrawn: true,
    buffs: [], pending: null, prompts: [], scheduled: [], chain: [], magicUsed: { A: {}, B: {} }, log: [],
    mulliganDone: { A: true, B: true }, awaitBattleStart: false, gems: { A: 10, B: 10 } };
}
function put(st, zone, code) {
  const c = byCode(code); const k = 't' + (Object.keys(st.inst).length + 1);
  st.inst[k] = { id: k, code: c.code, name: c.name, type: c.type, subtype: '', symbol: c.symbol, color: c.color, gemColor: c.gemColor,
    cost: c.cost, gem: c.gem, power: c.power, effect: c.effect, faceUp: true, tapped: false, counters: 0, attachedTo: null };
  st.zones[zone].push(k); return k;
}
function ok(cond, msg) { if (!cond) { console.error('FAIL', msg); process.exit(1); } console.log('ok', msg); }

const st = emptyState();
const narai = put(st, 'A.avatar', 'KD01-005');
const fx = {};
ok(BoT.effPower(st, narai) === 8, 'starts at 8');
BoT.__destroyCard(st, fx, narai);
ok(BoT.zoneOf(st, narai) === 'A.avatar', 'survives first destroy');
ok(BoT.effPower(st, narai) === 4, 'halved to 4');
ok(st.inst[narai].power === 8, 'printed power untouched');
BoT.__destroyCard(st, fx, narai);
ok(BoT.zoneOf(st, narai) === 'A.hell', 'second destroy sends to hell');
BoT.doMove(st, narai, 'A.avatar', null, fx);
ok(BoT.effPower(st, narai) === 8, 'revived from hell back at 8');
BoT.__destroyCard(st, fx, narai);
ok(BoT.zoneOf(st, narai) === 'A.avatar' && BoT.effPower(st, narai) === 4, 'new summon: halve ability works again');
console.log('ALL PASS');
