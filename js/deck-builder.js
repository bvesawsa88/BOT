/* BoT — Deck Builder (จัดเด็ค)
   ใช้ CardDB จาก js/carddb.js · BotUtil จาก js/util.js · เซฟเด็ค localStorage + บัญชีถ้าล็อกอิน */
(function () {
  'use strict';
  const { byId, esc, asset } = BotUtil;

/* ═══════════════ DECK BUILDER ═══════════════ */
  const DB = { db: null, q: '', type: '', color: '', cost: '', gem: '', power: '', gemColor: '', symbol: '', series: [], subtype: '', keyword: '', rarity: '', shown: 60, sort: 'code', dir: 1, deck: { main: {}, life: {} } };
  const DK = { sel: null };
  const RARITY_ORDER = { C: 0, R: 1, SR: 2, UR: 3, SEC: 4, SCR: 4, USEC: 5, PR: 6, CBR: 7 };
  const COLOR_HEX = { 'แดง': '#c0392b', 'ฟ้า': '#3a7abf', 'ม่วง': '#8e5aa8', 'เขียว': '#3f8f5a' };
  const TYPE_ORDER = { Avatar: 0, Magic: 1, Construct: 2 };
  const MAGIC_ORDER = { Normal: 0, React: 1, Land: 2, Modification: 3 };
  const STARTER_KEYS = ['SD01', 'SD02', 'SD03', 'SD04', 'SD05', 'SD06', 'SD07', 'SD08', 'SD09', 'KD01', 'KD02', 'KD03', 'KD04'];

  function cardOf(code) {
    if (!DB.db) return null;
    if (DB.db.lookup) return DB.db.lookup(code);
    return (DB.db.byPrint && DB.db.byPrint[code]) || (DB.db.byUid && DB.db.byUid[code]) || DB.db.byCode[code] || null;
  }
  function nCards(obj) { return Object.values(obj || {}).reduce((a, b) => a + b, 0); }
  function specCounts(spec) {
    const types = { Avatar: 0, Magic: 0, Construct: 0 };
    const magics = { Normal: 0, React: 0, Land: 0, Modification: 0 };
    const colorCounts = {};
    let gemSum = 0, cardSum = 0;
    Object.entries((spec && spec.main) || {}).forEach(([k, n]) => {
      const c = cardOf(k); if (!c) return;
      cardSum += n;
      if (types[c.type] != null) types[c.type] += n;
      if (c.type === 'Magic') {
        const st = c.subtype || 'อื่นๆ';
        magics[st] = (magics[st] || 0) + n;
      }
      const col = c.color || 'ไร้สี';
      colorCounts[col] = (colorCounts[col] || 0) + n;
      gemSum += (+c.gem || 0) * n;
    });
    const extraMagic = Object.entries(magics).filter(([k]) => !['Normal', 'React', 'Land', 'Modification'].includes(k));
    return { types, magics, extraMagic, colorCounts, gemSum, cardSum };
  }
  function htmlComp(s) {
    const stat = (label, n) =>
      `<div class="db-stat${n ? '' : ' zero'}"><b>${n}</b><span>${esc(label)}</span></div>`;
    return `<div class="db-comp-grid three">
         ${stat('Avatar', s.types.Avatar)}${stat('Magic', s.types.Magic)}${stat('Construct', s.types.Construct)}
       </div>
       <div class="db-comp-grid four">
         ${stat('Normal', s.magics.Normal)}${stat('React', s.magics.React)}${stat('Land', s.magics.Land)}${stat('Mod', s.magics.Modification || 0)}
       </div>` + (s.extraMagic.length
        ? `<div class="db-legend">${s.extraMagic.map(([k, n]) => `<span>${esc(k)} ${n}</span>`).join('')}</div>`
        : '');
  }
  function htmlColors(s) {
    if (!s.cardSum) return '';
    const bars = Object.entries(s.colorCounts).map(([col, n]) =>
      `<div style="width:${n / s.cardSum * 100}%;background:${COLOR_HEX[col] || '#8a7f72'}"></div>`).join('');
    const legend = Object.entries(s.colorCounts).map(([col, n]) =>
      `<span class="db-dot"><i style="background:${COLOR_HEX[col] || '#8a7f72'}"></i>${esc(col)} ${n}</span>`).join('');
    const avg = s.gemSum / s.cardSum;
    return `<div class="db-comp-label">สีในเด็ค</div><div class="db-colorbar">${bars}</div><div class="db-legend">${legend}</div>
        <div class="db-gem">GEM รวมในเด็ค ${s.gemSum} · เฉลี่ย ${avg.toFixed(2)}/ใบ${avg < 1 ? ' — ค่อนข้างต่ำ ระวังจ่าย Cost ไม่ทัน' : ''}</div>`;
  }
  function groupOf(c) {
    if (!c) return { order: 99, label: 'อื่นๆ' };
    if (c.type === 'Magic') {
      const st = c.subtype || 'อื่นๆ';
      const short = st === 'Modification' ? 'Mod' : st;
      return { order: 10 + (MAGIC_ORDER[st] ?? 9), label: `Magic · ${short}` };
    }
    return { order: TYPE_ORDER[c.type] ?? 50, label: c.type };
  }
  function groupedSpec(map) {
    const grouped = {};
    Object.entries(map || {}).forEach(([k, n]) => {
      const g = groupOf(cardOf(k));
      const bucket = grouped[g.order] || (grouped[g.order] = { label: g.label, items: [] });
      bucket.items.push([k, n]);
    });
    const sortEntry = (a, b) => {
      const ca = cardOf(a[0]) || {}, cb = cardOf(b[0]) || {};
      return ((+ca.cost || 0) - (+cb.cost || 0)) || ((ca.name || '') < (cb.name || '') ? -1 : 1);
    };
    return Object.keys(grouped).sort((a, b) => a - b).map(ord => {
      const g = grouped[ord];
      g.items.sort(sortEntry);
      g.total = g.items.reduce((s, [, n]) => s + n, 0);
      return g;
    });
  }
  function colorSummary(spec) {
    const s = specCounts(spec);
    return Object.entries(s.colorCounts).sort((a, b) => b[1] - a[1]).slice(0, 3)
      .map(([col, n]) => `${col} ${n}`).join(' · ') || '—';
  }

  function dbSideEl() { return document.querySelector('#deckbuilder .db-side'); }
  function dbDeckEl() { return document.querySelector('#deckbuilder .db-deck'); }
  function closeDbDrawers() {
    const side = dbSideEl(), deck = dbDeckEl(), mask = byId('dbDrawerMask');
    if (side) side.classList.remove('open');
    if (deck) deck.classList.remove('open');
    if (mask) { mask.classList.remove('open'); mask.setAttribute('aria-hidden', 'true'); }
  }
  function toggleDbDrawer(which) {
    const side = dbSideEl(), deck = dbDeckEl(), mask = byId('dbDrawerMask');
    if (!side || !deck) return;
    if (which === 'side') {
      deck.classList.remove('open');
      side.classList.toggle('open');
      if (side.classList.contains('open')) applyDbFilterFold(false);
    } else {
      side.classList.remove('open');
      deck.classList.toggle('open');
    }
    const any = side.classList.contains('open') || deck.classList.contains('open');
    if (mask) { mask.classList.toggle('open', any); mask.setAttribute('aria-hidden', any ? 'false' : 'true'); }
  }

  window.openDeckBuilder = function (opts) {
    opts = opts || {};
    closeDbDrawers();
    CardDB.load().then(db => {
      DB.db = db;
      const printCount = (db.prints && db.prints.length) || (db.all && db.all.length) || db.cards.length;
      byId('dbCount').textContent = `${db.cards.length} รหัสการ์ด (${printCount} ภาพ/Art) · Rule Book 3.2`;
      if (opts.empty) {
        DB.deck = { main: {}, life: {} };
        byId('dbName').value = '';
        msg('');
      } else if (opts.deck) {
        DB.deck = { main: Object.assign({}, opts.deck.main || {}), life: Object.assign({}, opts.deck.life || {}) };
        byId('dbName').value = opts.name || '';
        msg(opts.note || '');
      }
      renderDB();
    });
  };
  function seriesList() {
    if (!DB.db) return [];
    return [...new Set(DB.db.cards.map(c => c.series).filter(Boolean))].sort();
  }
  function renderSeriesChips() {
    const el = byId('dbSeriesChips');
    if (!el) return;
    const sel = DB.series || [];
    el.innerHTML = `<button type="button" class="db-chip${!sel.length ? ' on' : ''}" data-all="1">ทั้งหมด</button>` +
      seriesList().map(v => `<button type="button" class="db-chip${sel.includes(v) ? ' on' : ''}" data-v="${esc(v)}">${esc(v)}</button>`).join('');
  }
  function toggleSeries(v) {
    const cur = DB.series || [];
    DB.series = cur.includes(v) ? cur.filter(x => x !== v) : cur.concat(v).sort();
    DB.shown = 60;
    renderDB();
  }
  function renderSymbolChips() {
    const el = byId('dbSymbolChips');
    if (!el || !DB.db) return;
    const vals = [...new Set(DB.db.cards.map(c => c.symbol).filter(Boolean))].sort();
    el.innerHTML = `<button type="button" class="db-chip${!DB.symbol ? ' on' : ''}" data-v="">ทั้งหมด</button>` +
      vals.map(v => `<button type="button" class="db-chip db-sym-chip${DB.symbol === v ? ' on' : ''}" data-v="${esc(v)}" title="${esc(v)}">${BotUtil.symHtml(v, 'meta')}</button>`).join('');
  }
  function magicSubtypeOf(c) {
    if (!c || c.type !== 'Magic') return '';
    return c.subtype || 'Normal';
  }
  function renderSubtypeChips() {
    const el = byId('dbSubtypeChips');
    if (!el) return;
    const vals = ['Normal', 'React', 'Modification', 'Land'];
    el.innerHTML = `<button type="button" class="db-chip${!DB.subtype ? ' on' : ''}" data-v="">ทั้งหมด</button>` +
      vals.map(v => `<button type="button" class="db-chip db-sym-chip${DB.subtype === v ? ' on' : ''}" data-v="${esc(v)}" title="${esc(v)}">${BotUtil.magicHtml(v, 'meta')}</button>`).join('');
  }
  function keywordList() {
    const known = BotUtil.KW_FILE || {};
    const order = BotUtil.KW_FILTER_ORDER || Object.keys(known);
    const extra = Object.keys(known).filter(k => !order.includes(k) && k !== 'Link' && k !== 'link');
    return order.filter(k => known[k]).concat(extra);
  }
  function renderKeywordChips() {
    const el = byId('dbKeywordChips');
    if (!el) return;
    el.innerHTML = `<button type="button" class="db-chip${!DB.keyword ? ' on' : ''}" data-v="">ทั้งหมด</button>` +
      keywordList().map(v => `<button type="button" class="db-chip db-kw-chip${DB.keyword === v ? ' on' : ''}" data-v="${esc(v)}" title="${esc(v)}">${BotUtil.kwHtml(v)}</button>`).join('');
  }
  function chipRow(id, vals, cur, onPick) {
    byId(id).innerHTML = vals.map(v => `<button class="db-chip${cur === v ? ' on' : ''}" data-v="${esc(v)}">${v === '' ? 'ทั้งหมด' : esc(v)}</button>`).join('');
    byId(id).onclick = e => { const b = e.target.closest('.db-chip'); if (b) { onPick(b.dataset.v); } };
  }
  function limitOf(c) { return CardDB.limitOf(DB.db, c); }
  function isOnly(c) { return CardDB.isOnly(c); }
  /* ★ ลิมิตนับต่อ "ชื่อการ์ด" ไม่ใช่ต่อ "รหัส"
     การ์ดชื่อเดียวกันมีหลายรหัส (ต่างซีรีส์/ความหายาก) เช่น "ชายจากอนาคต" มี 8 รหัส
     ถ้านับต่อรหัสจะใส่ได้ 8×4 = 32 ใบ และทะลุ banlist ด้วย (limit2 กลายเป็น 16 ใบ) */
  function nameCountInDeck(cOrName) {
    let n = 0;
    const c = typeof cOrName === 'string' ? cardOf(cOrName) : cOrName;
    const name = typeof cOrName === 'string' ? cOrName : (c ? c.name : '');
    const code = c ? c.code : '';
    ['main', 'life'].forEach(sec => Object.entries(DB.deck[sec] || {}).forEach(([k, ct]) => {
      const cd = cardOf(k);
      if (cd && ((name && cd.name === name) || (code && cd.code === code))) n += ct;
    }));
    return n;
  }
  /* Only #1 ในเด็ค — รายชื่อ Only ที่ใส่แล้ว (ปกติต้องมีพอดี 1 ชื่อ · ยกเว้นกรณีพิเศษลิมิต 3) */
  function onlyNamesInDeck(deck) {
    const names = new Set();
    const seenCodes = new Set();
    ['main', 'life'].forEach(sec => Object.keys(deck[sec] || {}).forEach(k => {
      const cd = cardOf(k);
      if (cd && isOnly(cd) && !seenCodes.has(cd.code)) {
        seenCodes.add(cd.code);
        names.add(cd.name);
      }
    }));
    return [...names];
  }
  // รวมจำนวนต่อชื่อทั้งเด็ค → { ชื่อ: {n, lim} } ใช้ทั้งตอนตรวจและตอน import
  function perNameCounts(deck) {
    const out = {};
    ['main', 'life'].forEach(sec => Object.entries(deck[sec] || {}).forEach(([k, ct]) => {
      const cd = cardOf(k); if (!cd) return;
      const key = cd.name;
      const e = out[key] = out[key] || { n: 0, lim: 0, code: cd.code };
      e.n += ct;
      e.lim = Math.max(e.lim, limitOf(cd));   // ชื่อเดียวกันต่างรหัส: CardDB รวม Only/customLimit ทุกพิมพ์แล้ว ค่าจึงเท่ากัน
    }));
    return out;
  }
  function counts() {
    const m = Object.values(DB.deck.main).reduce((a, b) => a + b, 0);
    const l = Object.values(DB.deck.life).reduce((a, b) => a + b, 0);
    return { m, l };
  }
  function addCode(code) {
    const c = cardOf(code); if (!c) return;
    const sec = c.type === 'Life' ? 'life' : 'main';
    const lim = limitOf(c);
    const key = c.uid || (c.rarity ? `${c.code}-${c.rarity}` : c.code);
    const cur = DB.deck[sec][key] || 0;
    if (lim === 0) { msg(`"${c.name}" อยู่ในลิสต์ห้ามใส่ (การ์ดบาป)`); return; }
    // ★ Only #1: เด็คมีได้แค่ 1 ชื่อ — ห้ามผสม Only คนละใบ (ยกเว้นชื่อเดียวกันตามลิมิต)
    if (isOnly(c)) {
      const others = onlyNamesInDeck(DB.deck).filter(nm => {
        const otherCard = DB.db && DB.db.cards && DB.db.cards.find(x => x.name === nm && isOnly(x));
        return nm !== c.name && (!otherCard || otherCard.code !== c.code);
      });
      if (others.length) {
        msg(`Only #1 ใส่ได้ชื่อเดียวต่อเด็ค — มี "${others[0]}" อยู่แล้ว เอาออกก่อนถึงจะใส่ "${c.name}" ได้`);
        return;
      }
    }
    // ★ เทียบกับจำนวน "ชื่อนี้/รหัสนี้" ทั้งเด็ค (รวมทุกรหัส/ความหายาก) ไม่ใช่แค่รหัสนี้
    const byName = nameCountInDeck(c);
    if (byName >= lim) {
      const why = isOnly(c) ? (lim === 1 ? ' (Only #1)' : ` (Only #1 กรณีพิเศษ ลิมิต ${lim})`) : (lim === 1 ? ' (banlist)' : '');
      msg(`"${c.name}" ใส่ได้สูงสุด ${lim} ใบ${why} — ตอนนี้มี ${byName} ใบแล้ว (นับรวมทุกรหัส/ความหายากของชื่อนี้)`);
      return;
    }
    DB.deck[sec][key] = cur + 1; msg(''); renderDB();
  }
  function subCode(code) {
    const c = cardOf(code); if (!c) return;
    const sec = c.type === 'Life' ? 'life' : 'main';
    const key = c.uid || (c.rarity ? `${c.code}-${c.rarity}` : c.code);
    let targetKey = key;
    if (!(DB.deck[sec][targetKey] > 0)) {
      targetKey = Object.keys(DB.deck[sec] || {}).find(k => {
        const cd = cardOf(k); return cd && (cd.code === c.code || cd.name === c.name);
      }) || key;
    }
    const cur = DB.deck[sec][targetKey] || 0;
    if (cur <= 1) delete DB.deck[sec][targetKey]; else DB.deck[sec][targetKey] = cur - 1;
    renderDB();
  }
  function msg(t) {
    const el = byId('dbMsg');
    if (el) el.textContent = t;
    if (t) {
      if (typeof window.toast === 'function') window.toast(t, 2800);
      else if (typeof root !== 'undefined' && typeof root.toast === 'function') root.toast(t, 2800);
    }
  }

  function filteredCards() {
    const q = DB.q.trim().toLowerCase();
    const pool = (DB.rarity ? DB.db.prints : DB.db.cards) || [];
    const out = pool.filter(c => {
      const eff = c.effect || '';
      const kwMatch = !DB.keyword || (
        DB.keyword === 'คู่หู'
          ? (eff.includes('คู่หู') || /\[\s*(?:Link|คู่หู)\b/i.test(eff) || /(?:^|\n)\s*(?:Link|คู่หู)\s*[-–—]/i.test(eff))
          : eff.includes(DB.keyword)
      );
      const textMatch = !q || (
        (c.name + ' ' + eff + ' ' + c.code + ' ' + (c.rarity || '')).toLowerCase().includes(q) ||
        (q === 'คู่หู' && /\[\s*Link\b/i.test(eff)) ||
        (q === 'link' && eff.includes('คู่หู'))
      );
      return textMatch &&
        (!DB.type || c.type === DB.type) && (!DB.color || c.color === DB.color) &&
        (!DB.symbol || c.symbol === DB.symbol) && (!(DB.series && DB.series.length) || DB.series.includes(c.series)) &&
        (!DB.subtype || magicSubtypeOf(c) === DB.subtype) &&
        (!DB.rarity || c.rarity === DB.rarity) &&
        kwMatch &&
        (DB.cost === '' || (DB.cost === '8+' ? +c.cost >= 8 : String(c.cost) === DB.cost)) &&
        (DB.gem === '' || (c.gem !== '' && c.gem != null && String(+c.gem) === DB.gem)) &&
        (DB.power === '' || (c.power !== '' && c.power != null && (DB.power === '8+' ? +c.power >= 8 : String(+c.power) === DB.power))) &&
        (!DB.gemColor || (c.gem !== '' && c.gem != null && BotUtil.gemPrintColor(c) === DB.gemColor));
    });
    const key = {
      code: c => c.code, name: c => c.name,
      cost: c => +c.cost || 0, power: c => +c.power || 0, gem: c => +c.gem || 0,
      rarity: c => RARITY_ORDER[c.rarity] ?? 99,
    }[DB.sort] || (c => c.code);
    out.sort((a, b) => {
      const ka = key(a), kb = key(b);
      const r = typeof ka === 'string' ? ka.localeCompare(kb, 'th') : ka - kb;
      return (r || a.code.localeCompare(b.code)) * DB.dir;
    });
    return out;
  }

  /* modal ดูการ์ดใหญ่ + ปรับจำนวน + เลือกภาพ (Art/Rarity) */
  function openCardModal(code) {
    const c = cardOf(code); if (!c) return;
    const baseCode = c.code;
    const sec = c.type === 'Life' ? 'life' : 'main';

    let currentInDeckKey = null;
    let n = 0;
    ['main', 'life'].forEach(s => {
      Object.entries(DB.deck[s] || {}).forEach(([k, ct]) => {
        const cd = cardOf(k);
        if (cd && (cd.code === baseCode || cd.name === c.name)) {
          currentInDeckKey = k;
          n += ct;
        }
      });
    });
    const currentPrint = (currentInDeckKey && cardOf(currentInDeckKey)) || c;
    const lim = limitOf(c);
    const prints = (DB.db && DB.db.printsOf ? DB.db.printsOf(baseCode) : [c]);

    const artPickerHtml = prints.length > 1 ? `
      <div class="db-art-picker">
        <span class="db-art-label">🎨 เลือกเวอร์ชันภาพ (${prints.length} แบบ):</span>
        <div class="db-art-chips">
          ${prints.map(p => {
            const isAct = currentPrint.uid ? (p.uid === currentPrint.uid) : (p.image === currentPrint.image || p.rarity === currentPrint.rarity);
            const isHot = ['SEC', 'USEC', 'PR', 'CBR', 'UR'].includes(p.rarity);
            const pKey = p.uid || (p.code + '-' + p.rarity);
            return `<button type="button" class="db-art-chip${isAct ? ' active' : ''}${isHot ? ' hot' : ''}" data-pick-art="${esc(pKey)}" data-code="${esc(baseCode)}">
              <span>${esc(p.rarity || 'Normal')}</span>
              ${p.dropRate ? `<small>(${esc(p.dropRate)})</small>` : ''}
            </button>`;
          }).join('')}
        </div>
      </div>` : '';

    byId('dbZoom').innerHTML = `
      <div class="gl-zoom-img" style="background-image:url('${esc(currentPrint.imageUrl)}')"></div>
      <div class="gl-zoom-info" data-stop="1">
        <div class="gl-zoom-name">${esc(currentPrint.name)}</div>
        <div class="gl-zoom-meta">${BotUtil.cardMetaHtml(currentPrint)}</div>
        <div class="gl-zoom-effect">${BotUtil.formatEffect((currentPrint.effect || '—') + (currentPrint.favorText ? '\n\n"' + currentPrint.favorText + '"' : ''))}</div>
        ${artPickerHtml}
        <div class="db-zoom-actions">
          <button class="db-pm big" data-q="sub" data-code="${esc(currentPrint.uid || currentPrint.code)}">−</button>
          <div class="db-zoom-count">ในเด็ค ×${n}${lim < 4 ? ` <span>(ลิมิต ${lim})</span>` : ''}</div>
          <button class="db-pm big" data-q="add" data-code="${esc(currentPrint.uid || currentPrint.code)}">+</button>
          <button class="btn-dark small" data-close="1">ปิด</button>
        </div>
      </div>`;
    byId('dbZoom').classList.remove('hidden');
  }

  function renderDB() {
    if (!DB.db) return;
    chipRow('dbTypeChips', ['', 'Avatar', 'Magic', 'Construct', 'Life'], DB.type, v => { DB.type = v; DB.shown = 60; renderDB(); });
    chipRow('dbColorChips', ['', 'แดง', 'ฟ้า', 'ม่วง', 'เขียว'], DB.color, v => { DB.color = v; DB.shown = 60; renderDB(); });
    chipRow('dbCostChips', ['', '0', '1', '2', '3', '4', '5', '6', '7', '8+'], DB.cost, v => { DB.cost = v; DB.shown = 60; renderDB(); });
    chipRow('dbGemChips', ['', '0', '1', '2', '3', '4'], DB.gem, v => { DB.gem = v; DB.shown = 60; renderDB(); });
    chipRow('dbPowerChips', ['', '0', '1', '2', '3', '4', '5', '6', '7', '8+'], DB.power, v => { DB.power = v; DB.shown = 60; renderDB(); });
    chipRow('dbGemColorChips', ['', 'ใส', 'แดง', 'ฟ้า', 'ม่วง', 'เขียว'], DB.gemColor, v => { DB.gemColor = v; DB.shown = 60; renderDB(); });
    chipRow('dbRarityChips', ['', 'C', 'R', 'SR', 'UR', 'SEC', 'USEC', 'PR', 'CBR'], DB.rarity, v => { DB.rarity = v; DB.shown = 60; renderDB(); });
    renderSeriesChips();
    renderSymbolChips();
    renderSubtypeChips();
    renderKeywordChips();

    const filtered = filteredCards();
    byId('dbResult').textContent = `พบ ${filtered.length} ใบ · แสดง ${Math.min(DB.shown, filtered.length)}`;
    const scrollEl = byId('dbGrid') ? byId('dbGrid').parentElement : null;
    const prevScroll = scrollEl ? scrollEl.scrollTop : 0;
    byId('dbGrid').innerHTML = filtered.slice(0, DB.shown).map(c => {
      const cardKey = c.uid || (c.rarity ? `${c.code}-${c.rarity}` : c.code);
      const n = nameCountInDeck(c);
      const lim = limitOf(c);
      const isMax = n >= lim || lim === 0;
      const isZero = n <= 0;
      return `<div class="db-card${n ? ' in-deck' : ''}" data-code="${esc(cardKey)}">
        <div class="db-card-fb">
          <div class="db-fb-top"><span class="db-fb-code">${esc(c.code || cardKey)}</span><span class="db-fb-type">${esc(c.type || '')}</span></div>
          <div class="db-fb-name">${esc(c.name || cardKey)}</div>
          <div class="db-fb-stats">
            ${c.cost !== '' && c.cost != null ? `<span>C${c.cost}</span>` : ''}
            ${c.gem !== '' && c.gem != null ? `<span>G${c.gem}</span>` : ''}
            ${c.power !== '' && c.power != null ? `<span>P${c.power}</span>` : ''}
          </div>
        </div>
        <img src="${esc(c.imageUrl)}" loading="lazy" alt="${esc(c.name || '')}" onerror="this.onerror=null;this.classList.add('img-err')">
        ${c.rarity ? `<div class="db-rar">${esc(c.rarity)}</div>` : ''}
        ${n ? `<div class="db-badge">×${n}</div>` : ''}
        <div class="db-qty">
          <button type="button" class="db-pm db-pm-sub" data-q="sub" title="ลด 1 ใบ"${isZero ? ' disabled' : ''}>−</button>
          <span class="db-qty-count${n ? ' has-qty' : ''}" title="ในเด็ค ${n}/${lim} ใบ">${n ? '×' + n : '0'}</span>
          <button type="button" class="db-pm db-pm-add" data-q="add" title="${isMax ? (lim === 0 ? 'การ์ดบาป ห้ามใช้' : `ครบลิมิต ${lim} ใบแล้ว`) : 'เพิ่มลงเด็ค'}"${isMax ? ' disabled' : ''}>+</button>
        </div>
      </div>`;
    }).join('');
    if (scrollEl && prevScroll) scrollEl.scrollTop = prevScroll;
    byId('dbMore').classList.toggle('hidden', filtered.length <= DB.shown);
    // ถ้า modal เปิดอยู่ ให้รีเฟรชจำนวนตาม
    if (!byId('dbZoom').classList.contains('hidden')) {
      const cur = byId('dbZoom').querySelector('[data-code]');
      if (cur) openCardModal(cur.dataset.code);
    }

    // แผงเด็คขวา
    const { m: mainCount, l: lifeCount } = counts();
    byId('dbMainCount').textContent = mainCount; byId('dbLifeCount').textContent = lifeCount;
    byId('dbDeckBtn').textContent = `เด็ค ${mainCount}/50 · ${lifeCount}/5`;
    // ★ ตรวจลิมิตต่อชื่อ ครอบคลุมทั้ง Main และ LIFE (เดิมสแกนแค่ main + นับต่อรหัส)
    const overNames = Object.entries(perNameCounts(DB.deck)).filter(([, v]) => v.n > v.lim);
    const allCodes = Object.keys({ ...DB.deck.main, ...DB.deck.life });
    const nameOf = k => { const cd = cardOf(k); return cd ? cd.name : ''; };
    const onlyNames = onlyNamesInDeck(DB.deck);
    const onlyOk = onlyNames.length === 1;
    const onlyLabel = onlyNames.length === 0
      ? 'ต้องมี Only #1 ใน Main Deck (ยังไม่มี)'
      : onlyNames.length === 1
        ? `มี Only #1: ${onlyNames[0]}${(() => { const cd = DB.db.cards.find(x => x.name === onlyNames[0] && isOnly(x)); const lim = cd ? limitOf(cd) : 1; const n = nameCountInDeck(onlyNames[0]); return lim > 1 ? ` ×${n}/${lim}` : ''; })()}`
        : `Only #1 ใส่ได้ชื่อเดียว — ตอนนี้มี ${onlyNames.length} ชื่อ: ${onlyNames.slice(0, 3).join(' · ')}${onlyNames.length > 3 ? ' …' : ''}`;
    const checks = [
      [mainCount === 50, `Main Deck 50 ใบพอดี (ตอนนี้ ${mainCount})`],
      [lifeCount === 5, `LIFE Card 5 ใบพอดี (ตอนนี้ ${lifeCount})`],
      [onlyOk, onlyLabel],
      [overNames.length === 0, overNames.length
        ? `เกินลิมิต ${overNames.length} ชื่อ: ` + overNames.slice(0, 3).map(([nm, v]) => `${nm} ${v.n}/${v.lim}`).join(' · ') + (overNames.length > 3 ? ' …' : '')
        : 'ไม่เกินลิมิตต่อชื่อ (≤4 / Only #1 / banlist · นับรวมทุกรหัส)'],
    ];
    const prCount = allCodes.filter(k => { const cd = cardOf(k); return cd && cd.rarity === 'PR'; }).length;
    if (prCount) checks.push([false, `มีการ์ด PR "ลำเอียง" ${prCount} ใบ — ห้ามใช้ในโหมดแข่ง`, true]);
    const bannedIn = allCodes.filter(k => DB.db.ban.banned.includes(nameOf(k)));
    if (bannedIn.length) checks.push([false, `มีการ์ดห้ามใส่ (การ์ดบาป) ${bannedIn.length} รายการ`]);
    DB.db.ban.chooseOne.forEach(pair => {
      const have = pair.filter(nm => Object.keys(DB.deck.main).some(k => nameOf(k) === nm)
        || Object.keys(DB.deck.life).some(k => nameOf(k) === nm));
      if (have.length > 1) checks.push([false, `เลือกใส่ได้อย่างเดียว: ${pair.join(' หรือ ')}`]);
    });
    // การ์ดบาป "เงื่อนไขพิเศษ" (เช่น ใส่ ปิ๊ก → Avatar ทุกใบต้องเป็น อีสานสลิงเกอร์)
    if (window.Campaign && window.Campaign.specialViolations) {
      const mainCards = Object.keys(DB.deck.main).map(cardOf).filter(Boolean);
      window.Campaign.specialViolations(DB.db.ban.special, mainCards).forEach(v => checks.push([false,
        `${v.rule.label} — ไม่ผ่าน ${v.bad.length} ชื่อ: ${v.bad.slice(0, 3).join(' · ')}${v.bad.length > 3 ? ' …' : ''}`]));
    }
    const checkHtml = ([ok, label, warn]) =>
      `<div class="db-check ${ok ? 'ok' : warn ? 'warn' : 'bad'}">${ok ? '✓' : warn ? '!' : '✗'} ${esc(label)}</div>`;
    byId('dbChecks').innerHTML = checks.map(checkHtml).join('');
    // แท็บรายการการ์ด: โชว์เฉพาะข้อที่ยังไม่ผ่าน (ไม่ต้องสลับแท็บก็เห็นปัญหา)
    const badChecks = checks.filter(([ok]) => !ok);
    const errCount = badChecks.filter(([, , warn]) => !warn).length;
    byId('dbChecksBad').innerHTML = badChecks.length && (mainCount || lifeCount)
      ? `<div class="db-checks-bad">${badChecks.map(checkHtml).join('')}</div>` : '';
    const st = byId('dbStatus');
    if (!mainCount && !lifeCount) { st.className = 'db-status'; st.textContent = 'เริ่มเพิ่มการ์ดจากซ้าย'; }
    else if (!errCount) { st.className = 'db-status ok'; st.textContent = badChecks.length ? '✓ ถูกกติกา (มีคำเตือน)' : '✓ พร้อมเล่น'; }
    else { st.className = 'db-status bad'; st.textContent = `✗ ยังไม่ครบ ${errCount} ข้อ`; }
    byId('dbTabBad').textContent = errCount || '';
    byId('dbTabBad').classList.toggle('hidden', !errCount);
    byId('dbMainCount').parentElement.classList.toggle('done', mainCount === 50);
    byId('dbLifeCount').parentElement.classList.toggle('done', lifeCount === 5);
    byId('dbMainCount').parentElement.classList.toggle('over', mainCount > 50);
    byId('dbLifeCount').parentElement.classList.toggle('over', lifeCount > 5);
    renderFilterCounts();

    // cost curve
    const curve = [0, 1, 2, 3, 4, 5, 6, 7, '8+'].map(v => {
      let n = 0;
      Object.entries(DB.deck.main).forEach(([k, ct]) => {
        const cd = cardOf(k); if (!cd || cd.cost === '' || cd.cost == null) return;
        const co = +cd.cost;
        if (v === '8+' ? co >= 8 : co === v) n += ct;
      });
      return { label: String(v), n };
    });
    byId('dbCurve').innerHTML = curve.map(b =>
      `<div class="db-bar"><div class="db-bar-n">${b.n}</div><div class="db-bar-fill" style="height:${Math.min(b.n * 5, 38)}px"></div><div class="db-bar-l">${b.label}</div></div>`).join('');

    const stats = specCounts(DB.deck);
    byId('dbComp').innerHTML = htmlComp(stats);
    byId('dbColors').innerHTML = htmlColors(stats);

    const entry = (k, n) => {
      const c = cardOf(k) || {};
      const lim = limitOf(c);
      const totalInDeck = nameCountInDeck(c);
      const isMax = totalInDeck >= lim || lim === 0;
      return `<div class="db-deck-card" data-code="${esc(k)}" title="${esc(c.name || k)}">
        <div class="db-card-fb mini">
          <div class="db-fb-name">${esc(c.name || k)}</div>
        </div>
        <img src="${esc(c.imageUrl || '')}" loading="lazy" alt="" onerror="this.onerror=null;this.classList.add('img-err')">
        ${n > 1 ? `<span class="db-deck-n">×${n}</span>` : ''}
        <div class="db-qty">
          <button type="button" class="db-pm db-pm-sub" data-act="sub" title="ลด 1 ใบ">−</button>
          <span class="db-qty-count has-qty" title="ในเด็ค ${totalInDeck}/${lim} ใบ">×${n}</span>
          <button type="button" class="db-pm db-pm-add" data-act="add" title="${isMax ? `ครบลิมิต ${lim} ใบแล้ว` : 'เพิ่ม 1 ใบ'}"${isMax ? ' disabled' : ''}>+</button>
        </div>
      </div>`;
    };
    byId('dbMainList').innerHTML = groupedSpec(DB.deck.main).map(g =>
      `<div class="db-group-h">${esc(g.label)} · ${g.total}</div><div class="db-deck-cards">` + g.items.map(([k, n]) => entry(k, n)).join('') + `</div>`
    ).join('') || `<div class="db-empty-hint">ยังไม่มีการ์ด — กด <b>+</b> ที่การ์ดด้านซ้าย หรือ Import โค้ดเด็ค</div>`;
    byId('dbLifeList').innerHTML = lifeCount
      ? `<div class="db-deck-cards">` + Object.entries(DB.deck.life).map(([k, n]) => entry(k, n)).join('') + `</div>`
      : `<div class="db-empty-hint">ยังไม่มี LIFE Card — กรองประเภท “Life” แล้วเพิ่ม 5 ใบ</div>`;
  }

  /* จำนวนตัวกรองที่เปิดอยู่ — โชว์ที่หัวตัวกรอง / ปุ่มมือถือ / หัวตัวกรองเพิ่มเติม */
  function renderFilterCounts() {
    const main = [DB.q.trim(), DB.type, DB.color, DB.cost].filter(Boolean).length;
    const adv = [DB.gem, DB.power, DB.gemColor, DB.symbol, DB.subtype, DB.keyword, DB.rarity].filter(Boolean).length + (DB.series && DB.series.length ? 1 : 0);
    const set = (id, n) => { const el = byId(id); if (!el) return; el.textContent = n || ''; el.classList.toggle('hidden', !n); };
    set('dbFilterCount', main + adv);
    set('dbAdvCount', adv);
    byId('dbFiltersBtn').textContent = main + adv ? `ฟิลเตอร์ (${main + adv})` : 'ฟิลเตอร์';
    byId('dbClear').disabled = !(main + adv);
  }

  /* แท็บแผงเด็ค: การ์ดในเด็ค / สถิติ & กติกา */
  function setDeckTab(tab) {
    document.querySelectorAll('#deckbuilder .db-tab').forEach(b => {
      const on = b.dataset.tab === tab;
      b.classList.toggle('on', on); b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    document.querySelectorAll('#deckbuilder .db-pane').forEach(p => p.classList.toggle('hidden', p.dataset.pane !== tab));
    try { localStorage.setItem('bot_db_tab', tab); } catch (err) { }
  }
  document.querySelector('#deckbuilder .db-tabs').addEventListener('click', e => {
    const b = e.target.closest('.db-tab'); if (b) setDeckTab(b.dataset.tab);
  });
  try { const t = localStorage.getItem('bot_db_tab'); if (t === 'stats') setDeckTab('stats'); } catch (err) { }

  /* ตัวกรองเพิ่มเติม — พับ/กาง (จำค่าไว้) · กางอัตโนมัติถ้ามีตัวกรองขั้นสูงเปิดอยู่ */
  function applyAdvFold(open) {
    byId('dbAdvBody').classList.toggle('hidden', !open);
    byId('dbAdvToggle').classList.toggle('open', open);
    byId('dbAdvToggle').setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  (function initAdvFold() {
    let open = false;
    try { open = localStorage.getItem('bot_db_adv_open') === '1'; } catch (err) { }
    applyAdvFold(open);
  })();
  byId('dbAdvToggle').onclick = () => {
    const open = byId('dbAdvBody').classList.contains('hidden');
    applyAdvFold(open);
    try { localStorage.setItem('bot_db_adv_open', open ? '1' : '0'); } catch (err) { }
  };

  /* events — deck builder */
  byId('dbBack').onclick = () => { closeDbDrawers(); BOT.showScreen('decks'); window.openDeckList(); };
  // ลิ้นชักบนมือถือ: ฟิลเตอร์ซ้าย / เด็คขวา — หุบแล้วตัด pointer-events ที่ CSS
  byId('dbFiltersBtn').onclick = () => toggleDbDrawer('side');
  byId('dbDeckBtn').onclick = () => toggleDbDrawer('deck');
  const dbFiltersClose = byId('dbFiltersClose');
  if (dbFiltersClose) dbFiltersClose.onclick = closeDbDrawers;
  function applyDbFilterFold(collapsed) {
    const side = dbSideEl();
    const btn = byId('dbFilterToggle');
    if (side) side.classList.toggle('collapsed', collapsed);
    if (btn) btn.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
  }
  (function initDbFilterFold() {
    // จอใหญ่เริ่มแบบพับ (แถบค้นหา + ประเภท) ให้คลังการ์ดได้พื้นที่เต็ม · มือถือเป็นลิ้นชักอยู่แล้วจึงกางไว้
    let collapsed = !(window.matchMedia && window.matchMedia('(max-width:920px)').matches);
    try { const v = localStorage.getItem('bot_db_filters_open'); if (v != null) collapsed = v === '0'; } catch (err) { }
    applyDbFilterFold(collapsed);
  })();
  const dbFilterToggle = byId('dbFilterToggle');
  if (dbFilterToggle) dbFilterToggle.onclick = () => {
    const side = dbSideEl();
    const collapsed = !(side && side.classList.contains('collapsed'));
    applyDbFilterFold(collapsed);
    try { localStorage.setItem('bot_db_filters_open', collapsed ? '0' : '1'); } catch (err) { }
  };
  const dbDeckClose = byId('dbDeckClose');
  if (dbDeckClose) dbDeckClose.onclick = closeDbDrawers;
  const dbMask = byId('dbDrawerMask');
  if (dbMask) dbMask.addEventListener('pointerdown', closeDbDrawers);
  byId('dbGrid').addEventListener('pointerdown', closeDbDrawers);
  byId('dbQ').addEventListener('input', e => { DB.q = e.target.value; DB.shown = 60; renderDB(); });
  byId('dbSymbolChips').addEventListener('click', e => {
    const b = e.target.closest('[data-v]');
    if (!b) return;
    DB.symbol = b.dataset.v || '';
    DB.shown = 60;
    renderDB();
  });
  byId('dbSubtypeChips').addEventListener('click', e => {
    const b = e.target.closest('[data-v]');
    if (!b) return;
    DB.subtype = b.dataset.v || '';
    DB.shown = 60;
    renderDB();
  });
  byId('dbKeywordChips').addEventListener('click', e => {
    const b = e.target.closest('[data-v]');
    if (!b) return;
    DB.keyword = b.dataset.v || '';
    DB.shown = 60;
    renderDB();
  });
  byId('dbSeriesChips').addEventListener('click', e => {
    if (e.target.closest('[data-all]')) {
      DB.series = [];
      DB.shown = 60;
      renderDB();
      return;
    }
    const b = e.target.closest('[data-v]');
    if (b) toggleSeries(b.dataset.v);
  });
  byId('dbRarityChips').addEventListener('click', e => {
    const b = e.target.closest('[data-v]');
    if (!b) return;
    DB.rarity = b.dataset.v || '';
    DB.shown = 60;
    renderDB();
  });
  byId('dbClear').onclick = () => {
    Object.assign(DB, { q: '', type: '', color: '', cost: '', gem: '', power: '', gemColor: '', symbol: '', series: [], subtype: '', keyword: '', rarity: '', shown: 60 });
    byId('dbQ').value = '';
    renderDB();
  };
  byId('dbMore').onclick = () => { DB.shown += 60; renderDB(); };
  byId('dbSort').onchange = e => { DB.sort = e.target.value; renderDB(); };
  byId('dbDir').onclick = () => { DB.dir = -DB.dir; byId('dbDir').textContent = DB.dir === 1 ? '▲' : '▼'; renderDB(); };
  byId('dbGrid').addEventListener('click', e => {
    const el = e.target.closest('[data-code]'); if (!el) return;
    const q = e.target.closest('[data-q]');
    if (q) {
      e.stopPropagation();
      (q.dataset.q === 'add' ? addCode : subCode)(el.dataset.code);
      return;
    }
    if (e.target.closest('.db-qty')) return;
    openCardModal(el.dataset.code);
  });
  byId('dbZoom').addEventListener('click', e => {
    const artBtn = e.target.closest('[data-pick-art]');
    if (artBtn) {
      const pKey = artBtn.dataset.pickArt;
      const baseCode = artBtn.dataset.code;
      const newCard = cardOf(pKey);
      if (newCard) {
        // เปลี่ยนภาพการ์ดใบนี้ในเด็คให้เป็นเวอร์ชันที่เลือก
        let changed = false;
        ['main', 'life'].forEach(sec => {
          let totalCount = 0;
          Object.keys(DB.deck[sec] || {}).forEach(k => {
            const cd = cardOf(k);
            if (cd && (cd.code === baseCode || cd.name === newCard.name)) {
              totalCount += DB.deck[sec][k];
              delete DB.deck[sec][k];
            }
          });
          if (totalCount > 0) {
            const targetKey = newCard.uid || (newCard.rarity ? `${newCard.code}-${newCard.rarity}` : newCard.code);
            DB.deck[sec][targetKey] = totalCount;
            changed = true;
          }
        });
        openCardModal(pKey);
        renderDB();
      }
      return;
    }
    const q = e.target.closest('[data-q]');
    if (q) { (q.dataset.q === 'add' ? addCode : subCode)(q.dataset.code); return; }
    if (e.target.closest('[data-close]') || !e.target.closest('[data-stop]')) byId('dbZoom').classList.add('hidden');
  });
  ['dbMainList', 'dbLifeList'].forEach(id => {
    byId(id).addEventListener('click', e => {
      const row = e.target.closest('[data-code]'); if (!row) return;
      const act = e.target.closest('[data-act]');
      if (act) {
        e.stopPropagation();
        (act.dataset.act === 'add' ? addCode : subCode)(row.dataset.code);
        return;
      }
      if (e.target.closest('.db-qty')) return;
      openCardModal(row.dataset.code);
    });
  });
  byId('dbSave').onclick = () => {
    const name = (byId('dbName').value.trim() || 'เด็คไม่มีชื่อ');
    const sv = CardDB.savedDecks();
    const isNew = !sv[name];
    const max = CardDB.getMaxDecks ? CardDB.getMaxDecks() : 5;
    if (isNew && Object.keys(sv).length >= max) {
      if (!(CardDB.isLoggedIn && CardDB.isLoggedIn())) {
        msg(`⚠️ โหมดไม่ล็อกอินเก็บได้สูงสุด ${max} เด็ค — กรุณาล็อกอินเพื่อจัดเด็คเพิ่ม`);
        toastMsg(`⚠️ ไม่ล็อกอินเก็บได้สูงสุด ${max} เด็ค — ล็อกอินเพื่อจัดเด็คเพิ่ม`);
        if (typeof window.openAuth === 'function') window.openAuth('login');
        return;
      }
      msg(`⚠️ บันทึกครบโควตา ${max} เด็คแล้ว (ติดต่อแอดมินเพื่อปลดล็อก 40 เด็ค)`);
      toastMsg(`⚠️ จำกัด ${max} เด็ค — ติดต่อแอดมินเพื่อปลดล็อก 40 เด็ค`);
      return;
    }
    sv[name] = { main: DB.deck.main, life: DB.deck.life };
    CardDB.saveDecks(sv);
    if (window.BotAnalytics) window.BotAnalytics.trackEvent('save_deck', 'บันทึกเด็ค');
    if (typeof window.fillDeckSelect === 'function') window.fillDeckSelect();
    if (typeof window.fillMenuDeckSelects === 'function') window.fillMenuDeckSelects();
    try { localStorage.setItem('bot_active_deck', name); } catch (e) { }
    byId('dbName').value = name;
    DK.sel = { kind: 'saved', id: name };
    // แจ้งบันทึกสำเร็จ แล้วกลับหน้าเด็คทั้งหมด (กดตกลง / คลิกนอกกล่อง / Esc)
    closeDbDrawers();
    showDeckSaved(name);
  };
  function toastMsg(t) {
    if (typeof window.toast === 'function') window.toast(t, 2800);
  }
  function goDeckList() {
    BOT.showScreen('decks');
    window.openDeckList();
  }
  function showDeckSaved(name) {
    const modal = byId('deckSavedModal');
    if (!modal) { toastMsg(`✓ บันทึกเด็ค "${name}" แล้ว`); goDeckList(); return; }
    byId('dsSub').textContent = `เด็ค "${name}"`;
    modal.classList.remove('hidden');
    byId('dsOk').focus();
  }
  function closeDeckSaved() {
    const modal = byId('deckSavedModal');
    if (!modal || modal.classList.contains('hidden')) return;
    modal.classList.add('hidden');
    goDeckList();
  }
  if (byId('deckSavedModal')) {
    byId('dsOk').onclick = closeDeckSaved;
    byId('deckSavedModal').addEventListener('click', e => { if (e.target.id === 'deckSavedModal') closeDeckSaved(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closeDeckSaved(); });
  }
  byId('dbClearDeck').onclick = () => {
    const { m, l } = counts();
    if (!m && !l) { msg('เด็คว่างอยู่แล้ว'); return; }
    if (!confirm(`ล้างการ์ดทั้งหมดในเด็ค (${m} + ${l} ใบ)?`)) return;
    DB.deck = { main: {}, life: {} }; msg('ล้างเด็คแล้ว'); renderDB();
  };
  let STARTERS_DB = null, startersP = null;
  function fillStarterSelect(db) {
    const sel = byId('dbFillStarter');
    if (!sel || !db) return;
    const cur = sel.value;
    const keys = Object.keys(db).filter(k => STARTER_KEYS.indexOf(k) < 0);
    sel.innerHTML = keys.map(k => {
      const p = db[k];
      const label = (p && (p.label || p.name)) || k;
      return `<option value="${esc(k)}">${esc(label)}</option>`;
    }).join('');
    if (keys.includes(cur)) sel.value = cur;
    else if (keys[0]) sel.value = keys[0];
  }
  function loadStarters() {
    if (STARTERS_DB) return Promise.resolve(STARTERS_DB);
    if (startersP) return startersP;
    startersP = Promise.all([
      fetch(asset('data/starters.json')).then(r => r.json()).catch(() => null),
      fetch(asset('data/custom-decks.json')).then(r => r.json()).catch(() => null),
    ]).then(([starters, custom]) => {
      STARTERS_DB = Object.assign({}, starters || {}, custom || {});
      fillStarterSelect(STARTERS_DB);
      return STARTERS_DB;
    });
    return startersP;
  }
  loadStarters();
  byId('dbFillSD01').onclick = () => {
    const ser = (byId('dbFillStarter') && byId('dbFillStarter').value) || 'SD01';
    const preset = STARTERS_DB && STARTERS_DB[ser];
    if (preset) {
      DB.deck = { main: Object.assign({}, preset.main), life: Object.assign({}, preset.life) };
      if (!byId('dbName').value.trim()) byId('dbName').value = preset.name || (ser + ' Starter');
      const mn = Object.values(DB.deck.main).reduce((a, b) => a + b, 0);
      const lf = Object.values(DB.deck.life).reduce((a, b) => a + b, 0);
      msg(`ใส่เด็คตัวอย่าง ${ser} แล้ว (${mn}+${lf})`); renderDB();
      return;
    }
    // fallback เดิมถ้ายังโหลด starters ไม่ได้ — ใช้ dropRate / กล่องถ้ามี
    const sd = DB.db.cards.filter(c => c.series === ser);
    const main = {}, life = {};
    const seen = new Set();
    sd.forEach(c => {
      if (seen.has(c.code)) return;
      seen.add(c.code);
      const m = String(c.dropRate || '').match(/(\d+)\s*\//);
      const n = m ? +m[1] : (c.type === 'Life' ? 1 : 2);
      if (c.type === 'Life') life[c.code] = n;
      else main[c.code] = Math.min(n, limitOf(c));
    });
    DB.deck = { main, life };
    if (!byId('dbName').value.trim()) byId('dbName').value = ser + ' Starter';
    msg(`ใส่เด็คตัวอย่าง ${ser} แล้ว`); renderDB();
  };
  /* ── รหัสเด็ครูปแบบข้อความ (เข้ากันได้กับ bottcg.com) ── */
  const stripRarity = code => code.replace(/-[A-Z]{1,5}$/, ''); // "BT02-045-C" → "BT02-045"
  function buildDeckCode(deck, name) {
    const line = (code, n) => { const c = cardOf(code); return `${n}x ${code}${c && c.rarity ? '-' + c.rarity : ''}`; };
    const mains = Object.entries(deck.main).sort((a, b) => a[0] < b[0] ? -1 : 1);
    const lifes = Object.entries(deck.life).sort((a, b) => a[0] < b[0] ? -1 : 1);
    let s = `# ${name || 'เด็คไม่มีชื่อ'}\n\n# Main Deck\n`;
    mains.forEach(([k, n]) => s += line(k, n) + '\n');
    s += `\n# Life Deck\n`;
    lifes.forEach(([k, n]) => s += line(k, n) + '\n');
    return s.trim();
  }
  function parseDeckCode(text) {
    const tr = (text || '').trim();
    if (tr[0] === '{') { try { const d = JSON.parse(tr); return { name: d.name || '', main: d.main || {}, life: d.life || {}, unknown: [], side: 0 }; } catch (e) { } }
    const main = {}, life = {}, unknown = []; let name = '', side = 0, section = 'main', firstComment = true;
    tr.split(/\r?\n/).forEach(raw => {
      const ln = raw.trim(); if (!ln) return;
      // หัวข้อส่วน — รับทั้งแบบมี # และไม่มี (bottcg/Discord ก๊อปมามักไม่มี #)
      const bare = ln.replace(/^#+\s*/, '');
      if (ln[0] === '#' || /^(main|life|side)\s*(deck|cards?)?$/i.test(bare) || /^(ไลฟ์|การ์ดหลัก)/.test(bare)) {
        if (/side/i.test(bare)) section = 'side';
        else if (/life|ไลฟ์/i.test(bare)) section = 'life';
        else if (/main|การ์ดหลัก/i.test(bare)) section = 'main';
        else if (firstComment && !name) name = bare;
        firstComment = false; return;
      }
      // ★ รับหลายใบในบรรทัดเดียว: "1x BT01-042-UR 2x BT03-024-R 40x BT08-009-C"
      //   (เดิม match ทั้งบรรทัดเป็นรหัสเดียว → ก๊อปจากแชท/เว็บที่ตัดบรรทัดต่างกันแล้วพังทั้งก้อน)
      const hits = ln.match(/(\d+)\s*x?\s*([A-Za-z]{2,5}\d{0,2}-\d{1,3}(?:-[A-Za-z]{1,4})?)/gi) || [];
      if (!hits.length) { if (firstComment && !name) { name = ln; firstComment = false; } return; }
      firstComment = false;
      hits.forEach(hit => {
        const mm = hit.match(/(\d+)\s*x?\s*(.+)/i); if (!mm) return;
        addEntry(+mm[1], stripRarity(mm[2].trim()));
      });
    });
    function addEntry(n, base) {
      const c = cardOf(base);
      if (!c) { unknown.push(base); return; }
      if (section === 'side') { side += n; return; }
      const dest = c.type === 'Life' ? life : main;
      dest[base] = (dest[base] || 0) + n;
    }
    return { name, main, life, unknown, side };
  }

  let dcMode = 'import';
  function dcOpen(mode) {
    dcMode = mode;
    const { m, l } = counts();
    if (mode === 'export') {
      byId('dcText').value = buildDeckCode(DB.deck, byId('dbName').value.trim());
      byId('dcText').readOnly = true;
      byId('dcLabel').textContent = 'คัดลอกรหัสนี้แล้วแชร์ให้เพื่อน (เปิดในเว็บ bottcg.com ได้ด้วย)';
      byId('dcSub').textContent = `${m} การ์ดหลัก + ${l} ไลฟ์การ์ด`;
      byId('dcAction').textContent = '📋 คัดลอกรหัส';
    } else {
      byId('dcText').value = ''; byId('dcText').readOnly = false;
      byId('dcLabel').textContent = 'วางรหัสเด็คจาก bottcg.com หรือที่ export ไว้ แล้วกด "ใช้รหัสเด็ค"';
      byId('dcSub').textContent = 'รองรับรูปแบบ 2x BT02-045-C ทีละบรรทัด';
      byId('dcAction').textContent = 'ใช้รหัสเด็ค';
    }
    byId('dcMsg').textContent = '';
    byId('deckCodeModal').classList.remove('hidden');
    if (mode === 'import') setTimeout(() => byId('dcText').focus(), 60);
  }
  const dcClose = () => byId('deckCodeModal').classList.add('hidden');
  byId('dbExport').onclick = () => dcOpen('export');
  byId('dbImport').onclick = () => dcOpen('import');
  byId('dcClose').onclick = dcClose;
  byId('dcCancel').onclick = dcClose;
  byId('dcAction').onclick = () => {
    if (dcMode === 'export') {
      const t = byId('dcText'); t.select();
      (navigator.clipboard ? navigator.clipboard.writeText(t.value) : Promise.reject())
        .then(() => byId('dcMsg').textContent = '✓ คัดลอกแล้ว', () => byId('dcMsg').textContent = 'กด Ctrl+C เพื่อคัดลอก');
      return;
    }
    const r = parseDeckCode(byId('dcText').value);
    let m = 0, l = 0;
    Object.values(r.main).forEach(n => m += n); Object.values(r.life).forEach(n => l += n);
    if (!m && !l) { byId('dcMsg').textContent = '✗ ไม่พบการ์ดในโค้ด — ตรวจรูปแบบอีกครั้ง'; return; }
    // ★ import ต้องผ่านลิมิตเหมือนกดเพิ่มทีละใบ (เดิมทะลุได้หมด — วาง "10x ขวานเงิน" ก็เข้า)
    //   ตัดส่วนเกินทิ้ง นับรวมต่อชื่อทุกรหัส แล้วรายงานว่าถูกตัดอะไรไปบ้าง
    //   Only #1: เก็บได้แค่ 1 ชื่อ — ชื่อ Only อื่นตัดทิ้ง
    const used = {}, asked = {}, lims = {};
    let keptOnlyName = null, keptOnlyCode = null;
    const droppedOnly = [];
    ['main', 'life'].forEach(sec => Object.keys(r[sec]).forEach(code => {
      const cd = cardOf(code); if (!cd) return;
      if (isOnly(cd)) {
        if (keptOnlyName == null) { keptOnlyName = cd.name; keptOnlyCode = cd.code; }
        else if (cd.name !== keptOnlyName && cd.code !== keptOnlyCode) {
          droppedOnly.push(cd.name);
          delete r[sec][code];
          return;
        }
      }
      const lim = limitOf(cd); lims[cd.name] = lim;
      const cardKey = cd.code || cd.name;
      asked[cd.name] = (asked[cd.name] || 0) + r[sec][code];
      const keep = Math.min(r[sec][code], Math.max(0, lim - (used[cardKey] || 0)));
      used[cardKey] = (used[cardKey] || 0) + keep;
      if (keep) r[sec][code] = keep; else delete r[sec][code];
    }));
    // รายงานเป็น "ชื่อ" ไม่ใช่ต่อรหัส (ชื่อเดียวมีได้หลายรหัส เดี๋ยวนับซ้ำ)
    const trimmed = Object.keys(asked).filter(nm => asked[nm] > (used[nm] || 0))
      .map(nm => `${nm} ${asked[nm]}→${used[nm] || 0}${lims[nm] === 0 ? ' (ห้ามใส่)' : ''}`);
    const uniqDropOnly = [...new Set(droppedOnly)];
    m = 0; l = 0;
    Object.values(r.main).forEach(n => m += n); Object.values(r.life).forEach(n => l += n);
    DB.deck = { main: r.main, life: r.life };
    if (r.name) byId('dbName').value = r.name;
    renderDB();
    dcClose();
    let txt = `นำเข้าเด็คแล้ว: ${m} การ์ดหลัก + ${l} ไลฟ์`;
    if (trimmed.length) txt += ` · ⚠️ ตัดส่วนเกินลิมิต ${trimmed.length} ชื่อ (${trimmed.slice(0, 3).join(', ')}${trimmed.length > 3 ? ' …' : ''})`;
    if (uniqDropOnly.length) txt += ` · ⚠️ ตัด Only #1 ซ้ำชื่อ (${uniqDropOnly.slice(0, 3).join(', ')}${uniqDropOnly.length > 3 ? ' …' : ''}) — เหลือแค่ "${keptOnlyName}"`;
    if (r.unknown.length) txt += ` · ข้ามรหัสไม่รู้จัก ${r.unknown.length} (${r.unknown.slice(0, 4).join(', ')}${r.unknown.length > 4 ? ' …' : ''})`;
    // ★ นำเข้าแล้วยังไม่ได้บันทึก = เกมยังใช้เด็คหลักตัวเก่า (สาเหตุอันดับหนึ่งของ "เข้าไปแล้วเด็คไม่ครบ")
    txt += ' — ⚠️ ยังไม่ได้บันทึก! กดปุ่ม "บันทึก" ก่อนไปเล่น ไม่งั้นเกมจะใช้เด็คเดิม';
    if (r.side) txt += ` · ข้าม Side Deck ${r.side}`;
    msg(txt);
  };
  byId('deckCodeModal').addEventListener('click', e => { if (e.target.id === 'deckCodeModal') dcClose(); });

  /* ═══════════════ หน้าดูเด็ค (read-only) ═══════════════ */
  function activeDeckKey() {
    try { return localStorage.getItem('bot_active_deck') || ''; } catch (e) { return ''; }
  }
  function isActiveItem(kind, id) {
    const act = activeDeckKey();
    if (kind === 'saved') return act === id;
    return act === 'starter:' + id;
  }
  function resolveListItem(kind, id) {
    if (kind === 'saved') {
      const sv = CardDB.savedDecks()[id];
      if (!sv) return null;
      return { kind, id, name: id, spec: { main: sv.main || {}, life: sv.life || {} }, editable: true };
    }
    const p = STARTERS_DB && STARTERS_DB[id];
    if (!p) return null;
    return {
      kind, id,
      name: p.name || p.label || id,
      spec: { main: Object.assign({}, p.main || {}), life: Object.assign({}, p.life || {}) },
      editable: false
    };
  }
  function itemBtn(kind, id, label, spec) {
    const on = DK.sel && DK.sel.kind === kind && DK.sel.id === id;
    const star = isActiveItem(kind, id) ? '<i class="dk-star" title="เด็คหลัก">★</i>' : '';
    const m = nCards(spec && spec.main), l = nCards(spec && spec.life);
    return `<button type="button" class="dk-item${on ? ' on' : ''}" data-kind="${esc(kind)}" data-id="${esc(id)}">
      <div class="dk-item-name">${star}<span>${esc(label)}</span></div>
      <div class="dk-item-meta">${m}+${l} · ${esc(colorSummary(spec || {}))}</div>
    </button>`;
  }
  function htmlCardGrid(map) {
    return groupedSpec(map).map(g =>
      `<div class="dk-group">
        <div class="db-group-h">${esc(g.label)} · ${g.total}</div>
        <div class="dk-grid">${g.items.map(([k, n]) => {
          const c = cardOf(k) || {};
          return `<div class="dk-card" data-code="${esc(k)}" title="${esc(c.name || k)} ×${n}">
            <img src="${esc(c.imageUrl || '')}" loading="lazy" alt="">
            <div class="db-badge">×${n}</div>
          </div>`;
        }).join('')}</div>
      </div>`
    ).join('');
  }
  function renderDeckView() {
    const it = DK.sel && resolveListItem(DK.sel.kind, DK.sel.id);
    if (!it) {
      byId('dkView').innerHTML = '<div class="dk-empty">เลือกเด็คจากรายการซ้าย เพื่อดูการ์ดในเด็ค</div>';
      return;
    }
    const stats = specCounts(it.spec);
    const m = nCards(it.spec.main), l = nCards(it.spec.life);
    const active = isActiveItem(it.kind, it.id);
    const delBtn = it.editable ? `<button type="button" class="btn-dark small" data-dk="del">ลบเด็ค</button>` : '';
    const useLabel = active ? '★ เด็คหลักอยู่แล้ว' : 'ใช้เป็นเด็คหลัก';
    byId('dkView').innerHTML = `
      <div class="dk-head">
        <div>
          <div class="dk-title">${esc(it.name)}${active ? ' ★' : ''}</div>
          <div class="dk-sub">Main ${m}/50 · LIFE ${l}/5${it.editable ? '' : ' · เด็คตัวอย่าง'}</div>
        </div>
        <div class="dk-actions">
          <button type="button" class="btn-primary small" data-dk="use"${active ? ' disabled' : ''}>${useLabel}</button>
          <button type="button" class="btn-dark small" data-dk="edit">จัดเด็คนี้</button>
          ${delBtn}
        </div>
      </div>
      <div class="dk-stats db-comp">${htmlComp(stats)}${htmlColors(stats)}</div>
      ${htmlCardGrid(it.spec.main)}
      <div class="dk-group">
        <div class="db-group-h">LIFE CARD · ${l}</div>
        <div class="dk-grid">${Object.entries(it.spec.life).map(([k, n]) => {
          const c = cardOf(k) || {};
          return `<div class="dk-card" data-code="${esc(k)}" title="${esc(c.name || k)}">
            <img src="${esc(c.imageUrl || '')}" loading="lazy" alt="">
            ${n > 1 ? `<div class="db-badge">×${n}</div>` : ''}
          </div>`;
        }).join('')}</div>
      </div>`;
  }
  function renderDeckList() {
    if (!DB.db) return;
    const saved = CardDB.savedDecks();
    const savedNames = Object.keys(saved);
    const maxDecks = CardDB.getMaxDecks ? CardDB.getMaxDecks() : (CardDB.isLoggedIn && CardDB.isLoggedIn() ? 20 : 10);
    const isSupp = CardDB.getIsSupporter ? CardDB.getIsSupporter() : false;
    let html = `<div class="dk-sec">เด็คที่บันทึก (${savedNames.length}/${maxDecks}${isSupp ? ' · ☕' : ''})</div>`;
    if (!(CardDB.isLoggedIn && CardDB.isLoggedIn())) {
      html += `<div class="dk-empty-mini">ยังไม่ล็อกอิน (เก็บได้สูงสุด ${maxDecks} เด็คบนเครื่องนี้) — <button type="button" class="btn-dark mini" style="display:inline-block;padding:2px 8px;font-size:11.5px;margin-left:4px" onclick="if(window.openAuth)window.openAuth('login')">เข้าสู่ระบบ</button> เพื่อจัดเด็คเพิ่มและซิงค์ข้ามเครื่อง</div>`;
    } else if (!isSupp && savedNames.length >= maxDecks) {
      html += `<div class="dk-empty-mini" style="color:#d49d2b">🔓 ติดต่อแอดมินเพื่อปลดล็อก 40 เด็ค และคัสตอมสนาม/การ์ด</div>`;
    }
    if (!savedNames.length) html += `<div class="dk-empty-mini">ยังไม่มีเด็คที่บันทึก — กด «จัดเด็คใหม่» มุมบนขวา</div>`;
    else html += savedNames.map(n => itemBtn('saved', n, n, saved[n])).join('');
    byId('dkList').innerHTML = html;
    renderDeckView();
  }
  function pickDefaultSel() {
    const act = activeDeckKey();
    const saved = CardDB.savedDecks();
    if (act && saved[act]) return { kind: 'saved', id: act };
    if (act && act.indexOf('starter:') === 0) {
      const id = act.slice(8);
      if (STARTERS_DB && STARTERS_DB[id]) return { kind: 'preset', id };
    }
    const names = Object.keys(saved);
    if (names.length) return { kind: 'saved', id: names[0] };
    return { kind: 'preset', id: 'SD01' };
  }
  function goBuilder(opts) {
    BOT.showScreen('deckbuilder');
    window.openDeckBuilder(opts);
  }
  window.openDeckList = function () {
    Promise.all([CardDB.load(), loadStarters()]).then(([db]) => {
      DB.db = db;
      if (!DK.sel || !resolveListItem(DK.sel.kind, DK.sel.id)) DK.sel = pickDefaultSel();
      renderDeckList();
    });
  };
  byId('dkBack').onclick = () => BOT.showScreen('menu');
  byId('dkNew').onclick = () => {
    const sv = CardDB.savedDecks();
    const max = CardDB.getMaxDecks ? CardDB.getMaxDecks() : 5;
    if (!(CardDB.isLoggedIn && CardDB.isLoggedIn()) && Object.keys(sv).length >= max) {
      if (typeof root.toast === 'function') root.toast(`⚠️ ไม่ล็อกอินเก็บได้สูงสุด ${max} เด็ค — ล็อกอินเพื่อจัดเด็คเพิ่ม`);
      if (typeof window.openAuth === 'function') window.openAuth('login');
      return;
    }
    goBuilder({ empty: true });
  };
  byId('dkList').addEventListener('click', e => {
    const b = e.target.closest('[data-kind]'); if (!b) return;
    DK.sel = { kind: b.dataset.kind, id: b.dataset.id };
    renderDeckList();
  });
  byId('dkView').addEventListener('click', e => {
    const act = e.target.closest('[data-dk]');
    if (act) {
      const it = DK.sel && resolveListItem(DK.sel.kind, DK.sel.id);
      if (!it) return;
      if (act.dataset.dk === 'edit') {
        goBuilder({
          deck: it.spec,
          name: it.editable ? it.id : it.name,
          note: it.editable ? `โหลด "${it.id}" แล้ว` : `คัดลอกเด็คตัวอย่างมาแล้ว — กดบันทึกถ้าจะเก็บเป็นเด็คตัวเอง`
        });
        return;
      }
      if (act.dataset.dk === 'use') {
        let key = it.kind === 'saved' ? it.id : 'starter:' + it.id;
        if (it.kind === 'preset' && !STARTER_KEYS.includes(it.id)) {
          const sv = CardDB.savedDecks();
          if (!sv[it.name]) {
            sv[it.name] = { main: it.spec.main, life: it.spec.life };
            CardDB.saveDecks(sv);
          }
          key = it.name;
          DK.sel = { kind: 'saved', id: it.name };
        }
        try { localStorage.setItem('bot_active_deck', key); } catch (err) { }
        if (typeof window.fillDeckSelect === 'function') window.fillDeckSelect();
        if (typeof window.fillMenuDeckSelects === 'function') window.fillMenuDeckSelects();
        renderDeckList();
        return;
      }
      if (act.dataset.dk === 'del' && it.editable) {
        if (!confirm('ลบเด็ค "' + it.id + '" ?')) return;
        const sv = CardDB.savedDecks();
        delete sv[it.id];
        CardDB.saveDecks(sv);
        try { if (localStorage.getItem('bot_active_deck') === it.id) localStorage.removeItem('bot_active_deck'); } catch (err) { }
        if (typeof window.fillDeckSelect === 'function') window.fillDeckSelect();
        if (typeof window.fillMenuDeckSelects === 'function') window.fillMenuDeckSelects();
        DK.sel = pickDefaultSel();
        renderDeckList();
      }
      return;
    }
    const card = e.target.closest('[data-code]');
    if (!card) return;
    const c = cardOf(card.dataset.code);
    if (!c) return;
    byId('dkZoom').innerHTML = `<div class="gl-zoom-img" style="background-image:url('${esc(c.imageUrl)}')"></div>
      <div class="gl-zoom-info">
        <div class="gl-zoom-name">${esc(c.name)}</div>
        <div class="gl-zoom-meta">${BotUtil.cardMetaHtml(c)}</div>
        <div class="gl-zoom-effect">${BotUtil.formatEffect((c.effect || '—') + (c.favorText ? '\n\n"' + c.favorText + '"' : ''))}</div>
      </div>`;
    byId('dkZoom').classList.remove('hidden');
  });
  byId('dkZoom').addEventListener('click', () => byId('dkZoom').classList.add('hidden'));
})();