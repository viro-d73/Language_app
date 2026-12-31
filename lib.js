// Pure logic: answer checking, spaced repetition, crossword building.
(function (root) {
  'use strict';

  /* ---------- text ---------- */
  const norm = s => s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const fold = s => norm(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const plain = s => s.replace(/\*/g, '');

  // Split into words. Words inside *stars* are flagged as the lesson target.
  function tokens(s) {
    const out = [];
    let star = false, cur = '', hit = false;
    const push = () => {
      if (norm(cur)) out.push({ d: cur, n: norm(cur), f: fold(cur), target: hit });
      cur = ''; hit = false;
    };
    for (const ch of s.normalize('NFC')) {
      if (ch === '*') { star = !star; continue; }
      if (/\s/.test(ch)) { push(); continue; }
      cur += ch;
      if (star) hit = true;
    }
    push();
    return out;
  }

  function lev(a, b) {
    let p = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const q = [i];
      for (let j = 1; j <= b.length; j++)
        q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      p = q;
    }
    return p[b.length];
  }

  // hablara and hablase are interchangeable
  const raToSe = w => /(ra|ras|ramos|rais|ran)$/.test(w) ? w.replace(/r(a|as|amos|ais|an)$/, (_, e) => 's' + e.replace('a', 'e')) : null;

  // 2 = same, 1 = same apart from accents, 0 = different
  function same(u, e) {
    if (u.n === e.n) return 2;
    if (u.f === e.f) return 1;
    if (raToSe(e.f) === u.f && u.f.length > 4) return 2;
    return 0;
  }

  const PRON = new Set(['yo', 'tú', 'él', 'ella', 'usted', 'nosotros', 'nosotras', 'vosotros', 'vosotras', 'ellos', 'ellas', 'ustedes']);

  /* Compare word by word.
     ops, in the order the learner wrote them:
       ok | accent | moved | wrong (u -> e) | extra (u) | missing (e)          */
  function compare(answer, expected, accepted) {
    const acc = new Set(accepted || []);
    const U = tokens(answer), E = tokens(expected), n = U.length, m = E.length;

    // 1. longest run of matching words in the right order
    const S = Array.from({ length: n + 1 }, () => new Float64Array(m + 1));
    const w = (i, j) => { const s = same(U[i], E[j]); return s ? 1 + Math.min(E[j].f.length, 10) * 0.01 - (s === 1 ? 0.005 : 0) : 0; };
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) {
      const x = w(i, j);
      S[i][j] = Math.max(S[i + 1][j], S[i][j + 1], x ? x + S[i + 1][j + 1] : 0);
    }
    const anchors = [], uDone = new Array(n), eDone = new Array(m);
    for (let i = 0, j = 0; i < n && j < m;) {
      const x = w(i, j);
      if (x && Math.abs(S[i][j] - x - S[i + 1][j + 1]) < 1e-9) { anchors.push([i, j]); uDone[i] = eDone[j] = true; i++; j++; }
      else if (S[i + 1][j] >= S[i][j + 1]) i++; else j++;
    }

    // 2. right word, wrong place
    const moved = new Map();
    const move = (i, j) => { moved.set(i, j); eDone[j] = true; };
    const place = short => {
      for (let i = 0; i < n; i++) {
        if (uDone[i] || moved.has(i) || (U[i].f.length <= 3) !== short) continue;
        let best = -1;
        for (let j = 0; j < m; j++)
          if (!eDone[j] && same(U[i], E[j]) && (best < 0 || Math.abs(i - j) < Math.abs(i - best))) best = j;
        // a tiny word far away is more likely a different mistake
        if (best >= 0 && (!short || Math.abs(i - best) <= 2)) move(i, best);
      }
    };
    place(false);
    // short words that travelled with a neighbour: "en junio"
    for (let again = true; again;) {
      again = false;
      for (const [i, j] of [...moved]) for (const k of [-1, 1]) {
        const x = i + k, y = j + k;
        if (x >= 0 && x < n && y >= 0 && y < m && !uDone[x] && !moved.has(x) && !eDone[y] && same(U[x], E[y])) { move(x, y); again = true; }
      }
    }
    place(true);

    // 3. pair what is left between the anchors
    const ops = [];
    const segment = (i0, i1, j0, j1) => {
      let us = [], es = [];
      for (let i = i0; i < i1; i++) if (!moved.has(i)) us.push(i);
      for (let j = j0; j < j1; j++) if (!eDone[j]) es.push(j);
      const local = [];
      if (!es.some(j => PRON.has(E[j].n))) {
        us = us.filter(i => { if (PRON.has(U[i].n)) { local.push({ t: 'ok', u: U[i], i }); return false; } return true; });
      }
      const a = us.length, b = es.length;
      const C = Array.from({ length: a + 1 }, () => new Array(b + 1).fill(0));
      const sub = (x, y) => { const p = U[us[x]].f, q = E[es[y]].f; return 0.2 + lev(p, q) / Math.max(p.length, q.length); };
      for (let x = a; x >= 0; x--) for (let y = b; y >= 0; y--) {
        if (x === a && y === b) continue;
        C[x][y] = Math.min(x < a ? 0.7 + C[x + 1][y] : Infinity, y < b ? 0.7 + C[x][y + 1] : Infinity, x < a && y < b ? sub(x, y) + C[x + 1][y + 1] : Infinity);
      }
      let pos = i0 - 0.5;
      for (let x = 0, y = 0; x < a || y < b;) {
        if (x < a && y < b && Math.abs(C[x][y] - sub(x, y) - C[x + 1][y + 1]) < 1e-9) { pos = us[x]; local.push({ t: 'wrong', u: U[us[x]], e: E[es[y]], j: es[y], i: pos }); x++; y++; }
        else if (y < b && Math.abs(C[x][y] - 0.7 - C[x][y + 1]) < 1e-9) { pos += 0.001; local.push({ t: E[es[y]].n === 'yo' || E[es[y]].n === 'tú' ? 'optional' : 'missing', e: E[es[y]], j: es[y], i: pos }); y++; }
        else { pos = us[x]; local.push({ t: 'extra', u: U[pos], i: pos }); x++; }
      }
      for (let i = i0; i < i1; i++) if (moved.has(i)) local.push({ t: 'moved', u: U[i], e: E[moved.get(i)], j: moved.get(i), i });
      local.sort((p, q) => p.i - q.i);
      ops.push(...local);
    };
    let pi = 0, pj = 0;
    for (const [i, j] of anchors) {
      segment(pi, i, pj, j);
      ops.push({ t: same(U[i], E[j]) === 1 ? 'accent' : 'ok', u: U[i], e: E[j], j });
      pi = i + 1; pj = j + 1;
    }
    segment(pi, n, pj, m);

    // 4. corrections the learner has already overruled
    for (const o of ops) {
      o.key = o.t + ':' + (o.u ? o.u.n : '') + '>' + (o.e ? o.e.n : '');
      if (o.t !== 'ok' && acc.has(o.key)) { o.was = o.t; o.t = o.t === 'missing' ? 'optional' : 'ok'; }
    }

    // 5. summary
    const good = new Set(['ok', 'accent', 'moved', 'optional']);
    const right = ops.filter(o => o.e && good.has(o.t)).length;
    const targetOps = ops.filter(o => o.e && o.e.target);
    const mv = ops.filter(o => o.t === 'moved').map(o => o.j).sort((a, b) => a - b);
    const order = [];
    for (const j of mv) {
      const from = Math.max(0, j - 2), to = Math.min(m - 1, j + 2), last = order[order.length - 1];
      if (last && from <= last.to + 1) last.to = to; else order.push({ from, to });
    }
    return {
      ops, right, total: m,
      perfect: ops.every(o => o.t === 'ok' || o.t === 'optional'),
      allRight: ops.every(o => o.t === 'ok' || o.t === 'optional' || o.t === 'accent'),
      targetOk: targetOps.every(o => good.has(o.t)),
      order: order.map(r => ({ start: r.from === 0, end: r.to === m - 1, words: E.slice(r.from, r.to + 1).map((e, k) => ({ d: e.d, moved: mv.includes(r.from + k) })) }))
    };
  }

  /* ---------- spaced repetition (Anki style, SM-2) ---------- */
  const MIN = 60000, STEPS = [1, 10];
  // The study day changes at 4 am local time.
  const dayOf = ms => { const d = new Date(ms - 4 * 3600000); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000); };
  const newCard = now => ({ s: 'l', step: 0, ivl: 0, ease: 2.5, due: now, reps: 0, lapses: 0 });
  const reviewCard = (now, ivl) => ({ s: 'r', step: 0, ivl, ease: 2.5, due: dayOf(now) + ivl, reps: 1, lapses: 0 });
  const isDue = (c, now) => c.s === 'l' ? c.due <= now : c.due <= dayOf(now);

  // g: 1 again, 2 hard, 3 good, 4 easy
  function grade(card, g, now, fuzz) {
    const c = Object.assign({}, card), today = dayOf(now);
    c.reps++;
    const toReview = ivl => {
      if (fuzz && ivl >= 4) ivl = Math.max(2, Math.round(ivl * (0.95 + fuzz() * 0.1)));
      c.s = 'r'; c.ivl = Math.min(ivl, 3650); c.due = today + c.ivl; c.step = 0;
    };
    if (c.s === 'l') {
      if (g === 1) { c.step = 0; c.due = now + STEPS[0] * MIN; }
      else if (g === 2) { c.due = now + (c.step ? STEPS[1] : 6) * MIN; }
      else if (g === 3) {
        c.step++;
        if (c.step >= STEPS.length) toReview(Math.max(1, c.ivl)); else c.due = now + STEPS[c.step] * MIN;
      } else toReview(Math.max(4, Math.round(c.ivl * 1.3)));
      return c;
    }
    const late = Math.max(0, today - c.due);
    if (g === 1) {
      c.lapses++; c.ease = Math.max(1.3, c.ease - 0.2);
      c.ivl = Math.max(1, Math.round(c.ivl * 0.5)); c.s = 'l'; c.step = 1; c.due = now + STEPS[1] * MIN;
      return c;
    }
    const hard = Math.max(c.ivl + 1, Math.round(c.ivl * 1.2));
    const good = Math.max(hard + 1, Math.round((c.ivl + late / 2) * c.ease));
    const easy = Math.max(good + 1, Math.round((c.ivl + late) * c.ease * 1.3));
    if (g === 2) { c.ease = Math.max(1.3, c.ease - 0.15); toReview(hard); }
    else if (g === 3) toReview(good);
    else { c.ease += 0.15; toReview(easy); }
    return c;
  }
  function label(c, now) {
    if (c.s === 'l') return Math.max(1, Math.round((c.due - now) / MIN)) + ' min';
    const d = c.due - dayOf(now);
    return d < 31 ? d + (d === 1 ? ' day' : ' days') : d < 365 ? Math.round(d / 30.4 * 10) / 10 + ' mo' : Math.round(d / 365 * 10) / 10 + ' yr';
  }

  /* ---------- random ---------- */
  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function shuffle(arr, r) { const a = arr.slice(); r = r || Math.random; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  /* ---------- crossword ---------- */
  // "el desarrollo" -> "DESARROLLO"; null when it does not fit in a grid
  function gridWord(es) {
    const s = es.replace(/^(el|la|los|las) /, '').toLowerCase().replace(/ñ/g, '\u0001').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\u0001/g, 'ñ');
    return /^[a-zñ]{3,10}$/.test(s) ? s.toUpperCase() : null;
  }
  // words: [{a, c, w}] where w is a preference weight
  function crossword(words, r, size, want) {
    let best = null;
    for (let t = 0; t < 60; t++) {
      const cells = new Map(), placed = [], K = (x, y) => x * 100 + y;
      let r0 = 50, r1 = 50, c0 = 50, c1 = 50;
      const list = words.map(w => ({ w, k: w.a.length + (w.w || 0) * 2 + r() * 5 })).sort((a, b) => b.k - a.k).map(x => x.w);
      const put = (w, x, y, d) => {
        [...w.a].forEach((ch, i) => cells.set(K(x + (d ? i : 0), y + (d ? 0 : i)), ch));
        placed.push({ a: w.a, c: w.c, e: w.e, w: w.w || 0, r: x, col: y, d });
        r0 = Math.min(r0, x); c0 = Math.min(c0, y); r1 = Math.max(r1, x + (d ? w.a.length - 1 : 0)); c1 = Math.max(c1, y + (d ? 0 : w.a.length - 1));
      };
      const fit = (w, x, y, d) => {
        const L = w.a.length, x2 = x + (d ? L - 1 : 0), y2 = y + (d ? 0 : L - 1);
        if (Math.max(r1, x2) - Math.min(r0, x) >= size || Math.max(c1, y2) - Math.min(c0, y) >= size) return -1;
        const dx = d ? 1 : 0, dy = d ? 0 : 1;
        if (cells.has(K(x - dx, y - dy)) || cells.has(K(x2 + dx, y2 + dy))) return -1;
        let cross = 0;
        for (let i = 0; i < L; i++) {
          const a = x + dx * i, b = y + dy * i, ch = cells.get(K(a, b));
          if (ch) { if (ch !== w.a[i]) return -1; cross++; }
          else if (cells.has(K(a + dy, b + dx)) || cells.has(K(a - dy, b - dx))) return -1;
        }
        return cross === L ? -1 : cross;
      };
      put(list[0], 50, 50, 0);
      const used = new Set([list[0].a]);
      for (let pass = 0; pass < 2; pass++) for (const w of list) {
        if (placed.length >= want) break;
        if (used.has(w.a)) continue;
        let top = null;
        for (const [k, ch] of cells) for (let i = 0; i < w.a.length; i++) if (w.a[i] === ch) for (const d of [0, 1]) {
          const x = Math.floor(k / 100) - (d ? i : 0), y = k % 100 - (d ? 0 : i), s = fit(w, x, y, d);
          if (s > 0) { const v = s * 3 + r(); if (!top || v > top.v) top = { v, x, y, d }; }
        }
        if (top) { put(w, top.x, top.y, top.d); used.add(w.a); }
      }
      const letters = placed.reduce((s, p) => s + p.a.length, 0);
      const score = placed.length * 4 + (letters - cells.size) * 2 + placed.reduce((s, p) => s + p.w, 0) * 2;
      if (!best || score > best.score) best = { score, placed, r0, c0, rows: r1 - r0 + 1, cols: c1 - c0 + 1 };
    }
    const ws = best.placed.map(p => ({ a: p.a, c: p.c, e: p.e, r: p.r - best.r0, col: p.col - best.c0, d: p.d })).sort((a, b) => a.r - b.r || a.col - b.col || a.d - b.d);
    let num = 0; const at = {};
    for (const w of ws) { const k = w.r + ',' + w.col; if (!at[k]) at[k] = ++num; w.n = at[k]; }
    return { rows: best.rows, cols: best.cols, words: ws };
  }

  const api = { norm, fold, plain, tokens, compare, dayOf, newCard, reviewCard, isDue, grade, label, rng, shuffle, gridWord, crossword };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Lib = api;
})(typeof window !== 'undefined' ? window : globalThis);
