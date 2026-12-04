/* Arena: bot bundle X (side A/B alternating) vs bundle Y on the real engine.
   usage: node arena.js <dirX> <dirY> <level> <seedStart> <seedCount> [deckList]
   prints JSON lines per game */
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const E = require(ROOT + '/js/engine.js');
const cards = JSON.parse(fs.readFileSync(ROOT + '/data/cards.json', 'utf8'));
E.loadEffects(JSON.parse(fs.readFileSync(ROOT + '/data/effects-all.json', 'utf8')));
const starters = JSON.parse(fs.readFileSync(ROOT + '/data/starters.json', 'utf8'));

function loadBundle(dir) {
  const fake = { BoTEngine: E };
  const run = f => {
    const src = fs.readFileSync(path.join(dir, f), 'utf8');
    new Function('window', 'self', 'module', 'require', 'globalThis', src)(fake, fake, undefined, () => E, fake);
  };
  run('bot-universal.js'); run('bot-ai.js'); run('bot-core.js');
  return fake;
}

function whoActs(st) {
  const pr = (st.prompts || [])[0];
  if (pr) return pr.chooser;
  if (st.scout) return st.scout.p;
  if ((st.chain || []).length) return st.chainPri;
  if (st.pending && st.pending.target) return st.pending.target;
  if (st.turn === 1 && !st.fpDrawn) {
    const first = st.firstPlayer || 'A';
    const second = first === 'A' ? 'B' : 'A';
    const done = st.mulliganDone || {};
    if (!done[first]) return first;
    if (!done[second]) return second;
  }
  return st.active;
}

function play(bundles, decks, seed0, levels) {
  let seed = seed0;
  const rng = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const st = E.buildInitialState(cards, rng, decks, { strict: true });
  st.skipLethalPlead = true;
  for (const side of ['A', 'B']) {
    bundles[side].BotUniversal.useSide(side);
    bundles[side].BotUniversal.beginMatch(st, { botSide: side });
  }
  let actionSeed = 7 + seed0, progressed = false, stalls = 0;
  let lastEnt = null;
  const flush = () => { if (!process.env.TRACE) return; const L = st.log || []; let i = lastEnt ? L.lastIndexOf(lastEnt) + 1 : 0; for (; i < L.length; i++) console.log('   [' + L[i].p + '] ' + L[i].t); lastEnt = L[L.length - 1]; };
  const apply = a => {
    if (process.env.MISS && a.type === 'setPhase' && a.phase === 'Battle' && st.phase === 'Main') {
      const me = st.active;
      const av = (st.zones[me + '.avatar'] || []).filter(k => st.inst[k] && st.inst[k].type === 'Avatar').length;
      const hav = (st.zones[me + '.hand'] || []).filter(k => st.inst[k] && st.inst[k].type === 'Avatar').length;
      console.log('BOARD av=' + av + ' cap=' + E.avatarCap(st, me) + ' handAv=' + Math.min(hav, 3) + ' hand=' + Math.min(8, (st.zones[me + '.hand'] || []).length));
    }
    if (process.env.MISS && a.type === 'endTurn' && st.phase === 'Battle' && st.turn > 1) {
      const me = st.active, foe = me === 'A' ? 'B' : 'A';
      { const h = (st.zones[me + '.hand'] || []).map(k => st.inst[k]); if (h.length >= 3 && (st.zones[me + '.avatar'] || []).length <= 1) console.log('HOLD T' + st.turn + ' ' + me + ' ' + h.map(c => c.name.slice(0, 14) + '(' + c.type[0] + ' ' + (c.color || '') + ' c' + (c.cost || 0) + ' g' + (c.gem || 0) + (c.gemColor ? c.gemColor : '') + ' p' + (c.power || 0) + ')').join(', ') + ' || board ' + (st.zones[me + '.avatar'] || []).map(k => st.inst[k].name.slice(0, 12)).join(',')); console.log('END hand=' + Math.min(h.length, 6) + ' av=' + (st.zones[me + '.avatar'] || []).length + ' kinds=' + h.map(c => c.type[0] + (c.subtype ? c.subtype[0] : '')).sort().join('')); }
      const en = (st.zones[foe + '.avatar'] || []).filter(k => st.inst[k] && st.inst[k].type === 'Avatar');
      const mine = (st.zones[me + '.avatar'] || []).filter(k => { const c = st.inst[k]; return c && c.type === 'Avatar' && !c.tapped && c.faceUp !== false && E.effPower(st, k) > 0; });
      for (const k of mine) {
        const ap = E.effPower(st, k);
        const kills = en.filter(e => ap > E.effPower(st, e));
        const lives = (st.zones[foe + '.life'] || []).filter(l => !st.inst[l].faceUp).length;
        if (!en.length) console.log('MISS life T' + st.turn + ' ' + me + ' ' + st.inst[k].name + ' P' + ap + ' oppDown=' + lives + ' oppHand=' + (st.zones[foe + '.hand'] || []).length);
        else if (kills.length) console.log('MISS kill T' + st.turn + ' ' + me + ' ' + st.inst[k].name + ' P' + ap + ' -> ' + kills.map(e => st.inst[e].name + ' P' + E.effPower(st, e)).join(','));
      }
    }
    if (process.env.TRACE && st._lastTr !== st.turn + st.active) {
      st._lastTr = st.turn + st.active;
      const me = st.active, foe = me === 'A' ? 'B' : 'A';
      const bd = sd => (st.zones[sd + '.avatar'] || []).map(k => st.inst[k].name.slice(0, 18) + ' P' + E.effPower(st, k) + (st.inst[k].tapped ? 't' : '')).join(' | ');
      const hd = sd => (st.zones[sd + '.hand'] || []).map(k => { const c = st.inst[k]; return c.name.slice(0, 16) + '(' + c.type[0] + (c.subtype ? c.subtype[0] : '') + ' c' + (c.cost || 0) + ' g' + (c.gem || 0) + ' p' + (c.power || 0) + ')'; }).join(', ');
      const lf = sd => (st.zones[sd + '.life'] || []).filter(k => !st.inst[k].faceUp).length;
      console.log('==== T' + st.turn + ' ' + me + ' life ' + me + ':' + lf(me) + ' ' + foe + ':' + lf(foe));
      console.log('  MY  : ' + bd(me)); console.log('  FOE : ' + bd(foe) + '  foeHand=' + (st.zones[foe + '.hand'] || []).length);
      console.log('  HAND: ' + hd(me));
    }
    if (process.env.TRACE && !/chainPass|resolveAttack|setPhase/.test(a.type)) console.log('T' + st.turn + ' ' + st.active + ' ' + st.phase + ' >> ' + JSON.stringify(a).slice(0, 160));
    const fx = E.applyAction(st, Object.assign({ seed: actionSeed++ }, a));
    flush();
    if (!(fx && fx.deny)) progressed = true;
    return fx;
  };
  const players = {};
  for (const side of ['A', 'B']) players[side] = bundles[side].BotCore.createPlayer({ side, level: () => levels[side], state: () => st, send: apply, schedule() { } });
  let steps = 0, idle = 0;
  while (!st.over && steps < 1500 && (st.turn || 1) <= 40) {
    steps++; progressed = false;
    if (st.awaitBattleStart) apply({ type: 'beginDuel', by: st.firstPlayer || 'A' });
    else { const s = whoActs(st); players[s].tick(); }
    if (progressed) { idle = 0; continue; }
    if (++idle < 3) continue;
    stalls++; idle = 0;
    const side = whoActs(st);
    if ((st.prompts || [])[0]) apply({ type: 'skipPrompt', by: side });
    if (!progressed && st.phase === 'Main') apply({ type: 'setPhase', phase: 'Battle', by: st.active });
    if (!progressed) apply({ type: 'endTurn', by: st.active });
    if (!progressed) break;
    players.A.reset(); players.B.reset();
  }
  const winner = (st.over && st.over.winner) || (typeof st.over === 'string' ? st.over : null);
  return { winner, turns: st.turn, steps, stalls, first: st.firstPlayer };
}

const [dirX, dirY, level, s0, n, deckArg] = process.argv.slice(2);
const X = loadBundle(dirX), Y = loadBundle(dirY);
const deckNames = deckArg ? deckArg.split(',') : Object.keys(starters);
const start = +s0, count = +n;
for (let i = 0; i < count; i++) {
  const seed = start + i;
  const r = (seed * 7919) % (deckNames.length * deckNames.length);
  const dA = deckNames[Math.floor(r / deckNames.length)], dB = deckNames[r % deckNames.length];
  // play both side assignments with same decks+seed: X as A then X as B (mirror for fairness)
  for (const xSide of ['A', 'B']) {
    const bundles = xSide === 'A' ? { A: X, B: Y } : { A: Y, B: X };
    let res;
    try { const [lx, ly] = level.includes(':') ? level.split(':') : [level, level];
    const levels = xSide === 'A' ? { A: lx, B: ly } : { A: ly, B: lx };
    res = play(bundles, { A: starters[dA], B: starters[dB] }, seed, levels); }
    catch (e) { res = { error: String(e && e.message || e).slice(0, 200) }; }
    const xWin = res.winner ? (res.winner === xSide ? 1 : 0) : null;
    console.log(JSON.stringify(Object.assign({ seed, dA, dB, xSide, xWin }, res)));
  }
}
