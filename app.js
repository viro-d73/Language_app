(function () {
'use strict';
const L = window.Lib, D = window.DATA, KEY = 'lang-es-ES', app = document.getElementById('app');

/* ---------- content ---------- */
const lessons = [], items = new Map();
D.units.forEach((u, ui) => u.l.forEach(l => {
  const i = lessons.length;
  lessons.push({ i, unit: ui, t: l.t, n: l.n, ids: l.w.map(w => w[0]) });
  l.w.forEach(w => items.set(w[0], { id: w[0], es: w[0], en: w[1], ex: w[2], tr: w[3], lesson: i }));
}));

/* ---------- saved progress ---------- */
const fresh = () => ({ v: 1, cards: {}, done: {}, log: {}, alts: {}, set: { dir: 'mixed' }, wotd: null, cw: null });
let S = fresh();
try { const raw = localStorage.getItem(KEY); if (raw) S = Object.assign(fresh(), JSON.parse(raw)); } catch (e) { /* start fresh */ }
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Progress could not be saved: storage is full or blocked.'); } }
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

const now = () => Date.now(), today = () => L.dayOf(now());
const learnt = () => Object.keys(S.cards).filter(id => items.has(id));
const due = () => learnt().filter(id => L.isDue(S.cards[id], now()));
const logOne = () => { S.log[today()] = (S.log[today()] || 0) + 1; };
function streak() { let d = today(), n = 0; if (!S.log[d]) d--; while (S.log[d]) { n++; d--; } return n; }

/* ---------- helpers ---------- */
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const bold = ex => esc(ex).replace(/\*([^*]+)\*/g, '<b>$1</b>');
const $ = (q, r) => (r || app).querySelector(q), $$ = (q, r) => [...(r || app).querySelectorAll(q)];
const on = (q, fn, ev) => $$(q).forEach(e => e.addEventListener(ev || 'click', () => fn(e)));
const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
const FIELD = 'lang="es" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="done"';
function toast(t) {
  const old = document.getElementById('toast'); if (old) old.remove();
  const d = document.createElement('div'); d.id = 'toast'; d.setAttribute('role', 'status'); d.textContent = t;
  document.body.append(d); setTimeout(() => d.remove(), 3200);
}
let keyHandler = null;
document.addEventListener('keydown', e => { if (keyHandler) keyHandler(e); });
function draw(html, session) { keyHandler = null; document.body.classList.toggle('session', !!session); app.innerHTML = html; if (!session) window.scrollTo(0, 0); }
const bar = (i, n) => `<div class="bar"><button class="link" data-x>Close</button><progress max="${n}" value="${i}" aria-label="Progress"></progress><span class="count">${Math.min(i + 1, n)} of ${n}</span></div>`;
const go = h => { if (location.hash === h) route(); else location.hash = h; };
const home = () => go('#today');

// Games help the schedule: a right answer counts as a review when the word is due,
// a wrong one brings the word back into today's flashcards.
function gameResult(id, ok) {
  logOne();
  const c = S.cards[id];
  if (c) {
    if (ok && L.isDue(c, now())) S.cards[id] = L.grade(c, 3, now(), Math.random);
    else if (!ok) { if (c.s === 'r') c.due = Math.min(c.due, today()); else c.due = Math.min(c.due, now()); }
  }
  save();
}
// Due words first, then the ones you know least well.
function pick(n) {
  const t = now(), r = new Map(learnt().map(id => { const c = S.cards[id]; return [id, (L.isDue(c, t) ? 0 : 1000) + Math.min(c.ivl, 60) + Math.random() * 25]; }));
  return L.shuffle([...r.keys()].sort((a, b) => r.get(a) - r.get(b)).slice(0, n)).map(id => items.get(id));
}

/* ---------- today ---------- */
function wordOfDay() {
  const d = today();
  if (!S.wotd || S.wotd.day !== d || !items.has(S.wotd.id)) {
    const order = L.shuffle([...items.keys()], L.rng(77));
    let i = d % order.length;
    for (let k = 0; k < order.length && S.cards[order[i]]; k++) i = (i + 1) % order.length;
    S.wotd = { day: d, id: order[i] }; save();
  }
  return items.get(S.wotd.id);
}
const nextLesson = () => lessons.find(l => !S.done[l.i]);

function viewToday() {
  const all = learnt().length, n = due().length, w = wordOfDay(), nl = nextLesson(), st = streak();
  const cw = S.cw && S.cw.day === today() ? S.cw : null;
  const cwState = !cw ? 'Not started' : cw.solved ? 'Solved' : Object.keys(cw.fill).length ? 'In progress' : 'Not started';
  const lessonRow = nl ? `<div class="rows"><a class="row" href="#lesson/${nl.i}"><span class="num">${nl.i + 1}</span><span class="grow">${esc(nl.t)}</span><span class="end">6 new entries</span></a></div>` : '<p class="soft">You have finished all the lessons.</p>';
  draw(`<h1>Today</h1>
  ${all ? `<p class="due">${n ? plural(n, 'card') + ' due.' : 'No cards due. Play a game or start a new lesson.'}${st > 1 ? ` <span class="soft">${st} days in a row.</span>` : ''}</p>
  <a class="${n ? 'primary' : 'plain'}" href="#play/cards">${n ? 'Review flashcards' : 'Flip through some cards'}</a>
  <h2>Practise what you know</h2>
  <div class="rows">
    <a class="row" href="#play/match"><span class="grow">Match words</span><span class="end">Spanish and English</span></a>
    <a class="row" href="#play/gap"><span class="grow">Fill the gap</span><span class="end">10 sentences</span></a>
    <a class="row" href="#play/type"><span class="grow">Type the sentence</span><span class="end">8 translations</span></a>
  </div>` : `<p>Start with one lesson. Its words then appear in your flashcards and games.</p>
  <a class="primary" href="#lesson/${nl.i}">Start lesson ${nl.i + 1}: ${esc(nl.t)}</a>`}
  <h2>Word of the day</h2>
  <p class="word" lang="es">${esc(w.es)}</p><p>${esc(w.en)}</p>
  <p class="ex" lang="es">${bold(w.ex)}</p><p class="soft small">${esc(w.tr)}</p>
  ${S.cards[w.id] ? '<p class="soft small">In your flashcards.</p>' : '<button class="link" data-add>Add to my flashcards</button>'}
  <h2>Daily crossword</h2>
  <div class="rows"><a class="row" href="#play/crossword"><span class="grow">Today’s puzzle</span><span class="end">${cwState}</span></a></div>
  ${all ? '<h2>Learn something new</h2>' + lessonRow : ''}`);
  on('[data-add]', () => { S.cards[w.id] = L.newCard(now()); save(); viewToday(); toast('Added. It is due now.'); });
}

/* ---------- lessons list ---------- */
function viewLessons() {
  const nl = nextLesson(), cur = nl ? nl.unit : -1, done = Object.keys(S.done).length;
  draw(`<h1>Lessons</h1><p class="soft">${done} of ${lessons.length} done. Go in order, or open any lesson you like.</p>
  <div class="rows">${D.units.map((u, ui) => {
    const ls = lessons.filter(l => l.unit === ui), k = ls.filter(l => S.done[l.i]).length;
    return `<details ${ui === cur ? 'open' : ''}><summary><span>${esc(u.t)}</span><span class="end">${k} of ${ls.length}</span></summary>${ls.map(l =>
      `<a class="row" href="#lesson/${l.i}"><span class="num">${l.i + 1}</span><span class="grow">${esc(l.t)}</span><span class="end">${S.done[l.i] ? 'Done' : ''}</span></a>`).join('')}</details>`;
  }).join('')}</div>`);
}

/* ---------- a lesson ---------- */
function runLesson(i) {
  const l = lessons[i]; if (!l) return go('#lessons');
  const ws = l.ids.map(id => items.get(id)), known = new Set(), missed = new Set();
  const note = result => (id, ok) => { if (!ok) missed.add(id); if (result) logOne(); save(); };
  const intro = () => {
    draw(`<div class="bar"><button class="link" data-x>Close</button></div>
    <p class="soft">Lesson ${i + 1}. ${esc(D.units[l.unit].t)}</p><h1>${esc(l.t)}</h1>
    ${l.n ? `<p class="note">${esc(l.n)}</p>` : ''}
    <div class="rows">${ws.map(w => `<div class="row"><span class="grow es" lang="es">${esc(w.es)}</span><span class="soft small" style="max-width:48%;text-align:right">${esc(w.en)}</span></div>`).join('')}</div>
    <br><button class="primary" data-go>${S.done[i] ? 'Repeat lesson' : 'Start'}</button>`, true);
    window.scrollTo(0, 0);
    on('[data-x]', () => go('#lessons')); on('[data-go]', () => study(0));
  };
  const study = k => {
    if (k >= ws.length) return practise();
    const w = ws[k], has = S.cards[w.id];
    draw(`<div class="fc">${bar(k, ws.length)}<div class="face"><p class="word" lang="es">${esc(w.es)}</p><p class="en">${esc(w.en)}</p>
      <p class="ex" lang="es">${bold(w.ex)}</p><p class="soft">${esc(w.tr)}</p></div>
      <div class="stack"><button class="primary" data-n>Next</button>${has ? '' : '<button class="plain" data-k>I know this already</button>'}</div></div>`, true);
    on('[data-x]', () => go('#lessons'));
    on('[data-n]', () => { known.delete(w.id); study(k + 1); });
    on('[data-k]', () => { known.add(w.id); study(k + 1); });
  };
  const practise = () => {
    const rest = ws.filter(w => !known.has(w.id));
    const back = () => go('#lessons');
    if (!rest.length) return finish();
    const type = () => playType(L.shuffle(rest).slice(0, 3), note(true), finish, back);
    const gap = () => playGap(L.shuffle(rest), note(true), type, back);
    if (rest.length >= 3) playMatch([rest], note(false), gap, back); else gap();
  };
  const finish = () => {
    const t = now(); let added = 0;
    for (const w of ws) {
      const c = S.cards[w.id];
      if (!c) { added++; S.cards[w.id] = known.has(w.id) ? L.reviewCard(t, 21) : missed.has(w.id) ? L.newCard(t) : L.reviewCard(t, 1); }
      else if (missed.has(w.id)) c.due = c.s === 'r' ? Math.min(c.due, today()) : Math.min(c.due, t);
    }
    S.done[i] = today(); logOne(); save();
    const again = ws.filter(w => missed.has(w.id)), nx = nextLesson();
    draw(`<h1>Lesson ${i + 1} done</h1><p>${added ? plural(added, 'new card') + ' added to your flashcards. You will see them again from tomorrow.' : 'These words were already in your flashcards.'}</p>
    ${again.length ? `<p>These gave you trouble, so they are due today:</p><div class="rows">${again.map(w => `<div class="row"><span class="es" lang="es">${esc(w.es)}</span><span class="soft small">${esc(w.en)}</span></div>`).join('')}</div><br>` : ''}
    <div class="stack"><button class="primary" data-h>Back to today</button>${nx ? '<button class="plain" data-n>Next lesson</button>' : ''}</div>`, true);
    on('[data-h]', home); on('[data-n]', () => go('#lesson/' + nx.i));
  };
  intro();
}

/* ---------- flashcards ---------- */
function playCards() {
  const free = !due().length;                       // nothing due: browse without changing the schedule
  let queue = free ? pick(20).map(w => w.id) : [], total = free ? queue.length : due().length, done = 0, undo = null;
  if (free && !queue.length) return home();
  const ahead = () => learnt().filter(id => S.cards[id].s === 'l' && S.cards[id].due <= now() + 20 * 60000).sort((a, b) => S.cards[a].due - S.cards[b].due);
  let last = null;
  const next = () => {
    if (free) return queue[0];
    const d = due(), learning = d.filter(id => S.cards[id].s === 'l').sort((a, b) => S.cards[a].due - S.cards[b].due);
    if (learning.length) return learning[0];
    const rev = d.filter(id => S.cards[id].s === 'r');
    if (rev.length) return rev[Math.floor(Math.random() * rev.length)];
    const a = ahead(); return a.find(id => id !== last) || a[0];
  };
  const finish = () => {
    draw(`<h1>${free ? 'That was the set' : 'Reviews done'}</h1><p>${free ? 'Browsing did not change your schedule, except for cards you marked “Again”.' : `You answered ${plural(done, 'card')}. The rest come back on their own day.`}</p><button class="primary" data-h>Back to today</button>`, true);
    on('[data-h]', home);
  };
  const show = forced => {
    const id = forced || next(); if (!id) return finish();
    last = id;
    const w = items.get(id), c = S.cards[id], dir = S.set.dir;
    const esFirst = dir === 'es' || (dir === 'mixed' && c.reps % 2 === 0);
    total = Math.max(total, done + 1);
    const es = `<p class="word" lang="es">${esc(w.es)}</p>`, en = `<p class="en">${esc(w.en)}</p>`;
    draw(`<div class="fc">${bar(done, total)}<button class="face" data-flip>${esFirst ? es : en}</button>
      <div class="stack"><button class="primary" data-flip>Show answer</button>${undo ? '<button class="link" data-undo>Undo last card</button>' : ''}</div></div>`, true);
    const flip = () => {
      const lab = g => L.label(L.grade(c, g, now()), now());
      draw(`<div class="fc">${bar(done, total)}<div class="face">${esFirst ? es + '<hr>' + en : en + '<hr>' + es}<p class="ex" lang="es">${bold(w.ex)}</p><p class="soft">${esc(w.tr)}</p></div>
        ${free ? '<div class="grades pair"><button data-g="1">Again</button><button class="main" data-g="3">Got it</button></div>'
          : `<div class="grades">${[['Again', 1], ['Hard', 2], ['Good', 3], ['Easy', 4]].map(([t, g]) => `<button data-g="${g}" class="${g === 3 ? 'main' : ''}">${t}<small>${lab(g)}</small></button>`).join('')}</div>`}</div>`, true);
      on('[data-x]', home);
      const rate = g => {
        undo = free ? null : { id, card: Object.assign({}, c) };
        if (free) { queue.shift(); if (g === 1) { gameResult(id, false); } else { logOne(); save(); } }
        else { S.cards[id] = L.grade(c, g, now(), Math.random); logOne(); save(); }
        done++; show();
      };
      on('[data-g]', b => rate(+b.dataset.g));
      keyHandler = e => { if (free ? '13'.includes(e.key) : '1234'.includes(e.key)) rate(+e.key); else if (e.key === ' ') { e.preventDefault(); rate(3); } };
    };
    on('[data-x]', home); on('[data-flip]', flip);
    on('[data-undo]', () => { S.cards[undo.id] = undo.card; S.log[today()] = Math.max(0, (S.log[today()] || 1) - 1); save(); const u = undo.id; undo = null; done--; show(u); });
    keyHandler = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); flip(); } };
  };
  show();
}

/* ---------- match words ---------- */
function playMatch(rounds, result, done, close) {
  const n = rounds.length;
  const round = k => {
    if (k >= n) return done();
    const ws = rounds[k], left = L.shuffle(ws), right = L.shuffle(ws), missed = new Set();
    let sel = null, open = ws.length, busy = false;
    const cell = (w, s) => `<button data-s="${s}" data-id="${esc(w.id)}" ${s === 'es' ? 'class="es" lang="es"' : ''}>${esc(w[s])}</button>`;
    draw(`${bar(k, n)}<p class="soft">Tap a Spanish word and its meaning.</p><div class="match">${left.map((w, i) => cell(w, 'es') + cell(right[i], 'en')).join('')}</div>`, true);
    window.scrollTo(0, 0);
    on('[data-x]', close);
    on('.match button', b => {
      if (busy || b.classList.contains('gone')) return;
      if (!sel || sel.dataset.s === b.dataset.s) { if (sel) sel.classList.remove('sel'); sel = sel === b ? null : b; if (sel) sel.classList.add('sel'); return; }
      const a = sel; sel = null; a.classList.remove('sel');
      if (a.dataset.id === b.dataset.id) {
        [a, b].forEach(x => { x.classList.add('gone'); x.disabled = true; });
        if (!--open) { ws.forEach(w => result(w.id, !missed.has(w.id))); busy = true; setTimeout(() => { if (document.contains(b)) round(k + 1); }, 450); }
      } else {
        missed.add((a.dataset.s === 'es' ? a : b).dataset.id);
        [a, b].forEach(x => x.classList.add('no')); busy = true;
        setTimeout(() => { [a, b].forEach(x => x.classList.remove('no')); busy = false; }, 500);
      }
    });
  };
  round(0);
}

/* ---------- correction display, shared by both typing games ---------- */
function diffHtml(r) {
  const clean = s => esc(s.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''));
  const line = r.ops.map(o => {
    if (o.t === 'ok') return o.was ? `<button class="fixbtn" data-k="${esc(o.key)}">${esc(o.u.d)}</button>` : esc(o.u.d);
    if (o.t === 'optional') return '';
    if (o.t === 'accent') return `<i>${clean(o.e.d)}</i>`;
    if (o.t === 'moved') return `<button class="fixbtn" data-k="${esc(o.key)}"><mark>${esc(o.u.d)}</mark></button>`;
    return `<button class="fixbtn" data-k="${esc(o.key)}">${o.u ? `<s>${esc(o.u.d)}</s>` : ''}${o.u && o.e ? ' ' : ''}${o.e ? `<ins>${clean(o.e.d)}</ins>` : ''}</button>`;
  }).filter(Boolean).join(' ');
  const order = r.order.length ? `<p class="small soft" style="margin:0">Right ${r.order.length > 1 || r.ops.filter(o => o.t === 'moved').length > 1 ? 'words' : 'word'}, different place:</p>${r.order.map(f =>
    `<p class="order" lang="es">${f.start ? '' : '… '}${f.words.map(w => w.moved ? `<mark>${esc(w.d)}</mark>` : esc(w.d)).join(' ')}${f.end ? '' : ' …'}</p>`).join('')}` : '';
  const accents = r.ops.some(o => o.t === 'accent') ? '<p class="small soft">Dotted words only needed their accent. They count as right.</p>' : '';
  const fixes = r.ops.some(o => ['wrong', 'extra', 'missing', 'moved'].includes(o.t));
  return `<p class="diff" lang="es">${line}</p>${order}${accents}${fixes ? '<p class="small soft">Was your version fine too? Tap a correction to accept it from now on.</p>' : ''}`;
}
function verdict(r) {
  if (r.perfect) return ['Correct', true];
  if (r.allRight) return ['Correct, just check the accents', true];
  if (r.ops.every(o => o.t !== 'wrong' && o.t !== 'missing' && o.t !== 'extra')) return ['All the right words. Check the order.', true];
  if (r.right === r.total) return ['Every word is there, with something extra', true];
  return [`${r.right} of ${r.total} words right`, r.right / r.total >= 0.5];
}
const accept = (id, key) => {
  const a = S.alts[id] || (S.alts[id] = []), k = a.indexOf(key);
  if (k < 0) a.push(key); else a.splice(k, 1);
  if (!a.length) delete S.alts[id];
  save();
};

/* ---------- type the sentence ---------- */
function playType(ws, result, done, close) {
  const round = k => {
    if (k >= ws.length) return done();
    const w = ws[k]; let hints = 0;
    draw(`${bar(k, ws.length)}<p class="soft small" style="margin-bottom:4px">Type this in Spanish</p><p class="prompt">${esc(w.tr)}</p>
      <form><textarea class="field" rows="2" aria-label="Your translation" ${FIELD}></textarea>
      <div id="hint"></div><br><button class="primary">Check</button></form>
      <button class="link" data-hint>Hint</button><p class="soft small">Capitals, punctuation and missing accents never count against you.</p>`, true);
    window.scrollTo(0, 0);
    const f = $('textarea'), form = $('form'); f.focus({ preventScroll: true });
    on('[data-x]', close);
    on('[data-hint]', b => {
      hints++;
      $('#hint').innerHTML = hints === 1 ? `<p style="margin:12px 0 0">Use: <b class="es" lang="es">${esc(w.es)}</b></p>`
        : `<p style="margin:12px 0 0" class="es" lang="es">${L.shuffle(L.tokens(w.ex)).map(t => esc(t.n)).join(', ')}</p>`;
      if (hints === 1) b.textContent = 'Show all the words, shuffled'; else b.hidden = true;
      f.focus({ preventScroll: true });
    });
    const check = () => {
      if (!f.value.trim()) return;
      const answer = f.value;
      const show = () => {
        const r = L.compare(answer, w.ex, S.alts[w.id]), v = verdict(r);
        draw(`${bar(k, ws.length)}<p class="prompt">${esc(w.tr)}</p><p class="verdict ${v[1] ? 'good' : ''}" role="status">${v[0]}</p>${diffHtml(r)}
          ${r.targetOk ? '' : `<p class="small">Worth another look: <b class="es" lang="es">${esc(w.es)}</b>, ${esc(w.en)}</p>`}
          <button class="primary" data-n>Next</button>`, true);
        window.scrollTo(0, 0);
        const next = () => { result(w.id, r.targetOk); round(k + 1); };
        on('[data-x]', close); on('[data-n]', next);
        on('[data-k]', b => { accept(w.id, b.dataset.k); show(); });
        setTimeout(() => { if ($('[data-n]')) keyHandler = e => { if (e.key === 'Enter' && !e.repeat && document.activeElement.tagName !== 'BUTTON') { e.preventDefault(); next(); } }; }, 50);
      };
      show();
    };
    form.addEventListener('submit', e => { e.preventDefault(); check(); });
    f.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); check(); } });
  };
  round(0);
}

/* ---------- fill the gap ---------- */
function playGap(ws, result, done, close) {
  const gapsOf = w => [...w.ex.matchAll(/\*([^*]+)\*/g)].map(m => m[1].replace(/^[^\p{L}]+|[^\p{L}]+$/gu, ''));
  const round = k => {
    if (k >= ws.length) return done();
    const w = ws[k], gaps = gapsOf(w); let gi = 0;
    // each gap becomes a box; punctuation inside the stars stays visible
    const line = esc(w.ex).replace(/\*([^*]+)\*/g, (_, g) => {
      const pre = g.match(/^[^\p{L}]*/u)[0], post = g.match(/[^\p{L}]*$/u)[0], n = gi++;
      return `${pre}<input data-gap="${n}" aria-label="Missing words" style="width:${Math.max(4, gaps[n].length + 2)}ch" ${FIELD}>${post}`;
    });
    draw(`${bar(k, ws.length)}<p class="soft">${esc(w.tr)}</p><form><p class="gapline" lang="es">${line}</p><div id="opts"></div><button class="primary">Check</button></form>
      <button class="link" data-hint>Show choices</button>`, true);
    window.scrollTo(0, 0);
    const ins = $$('[data-gap]'); ins[0].focus({ preventScroll: true });
    on('[data-x]', close);
    const check = () => {
      if (ins.every(i => !i.value.trim())) return;
      const ans = ins.map(i => i.value);
      const show = () => {
        const rs = gaps.map((g, i) => L.compare(ans[i], '*' + g + '*', S.alts[w.id]));
        const ok = rs.every(r => r.targetOk && !r.ops.some(o => o.t === 'extra'));
        const right = rs.reduce((s, r) => s + r.right, 0), tot = rs.reduce((s, r) => s + r.total, 0);
        const v = rs.every(r => r.perfect) ? 'Correct' : rs.length === 1 ? verdict(rs[0])[0] : ok ? 'Correct, with a small note' : `${right} of ${tot} words right`;
        draw(`${bar(k, ws.length)}<p class="soft">${esc(w.tr)}</p><p class="ex" lang="es" style="margin-bottom:18px">${bold(w.ex)}</p>
          <p class="verdict ${ok ? 'good' : ''}" role="status">${tot === 1 && !ok ? 'Not quite' : v}</p>
          ${rs.filter(r => !r.perfect).map(diffHtml).join('')}
          <p class="small soft"><span class="es" lang="es">${esc(w.es)}</span>: ${esc(w.en)}</p><button class="primary" data-n>Next</button>`, true);
        window.scrollTo(0, 0);
        const next = () => { result(w.id, ok); round(k + 1); };
        on('[data-x]', close); on('[data-n]', next);
        on('[data-k]', b => { accept(w.id, b.dataset.k); show(); });
        setTimeout(() => { if ($('[data-n]')) keyHandler = e => { if (e.key === 'Enter' && !e.repeat && document.activeElement.tagName !== 'BUTTON') { e.preventDefault(); next(); } }; }, 50);
      };
      show();
    };
    on('[data-hint]', b => {
      b.hidden = true;
      const me = gaps.join(' … '), others = L.shuffle([...lessons[w.lesson].ids, ...pick(12).map(x => x.id)]).map(id => gapsOf(items.get(id)).join(' … '));
      const opts = L.shuffle([me, ...[...new Set(others)].filter(o => L.norm(o) !== L.norm(me)).slice(0, 3)]);
      $('#opts').innerHTML = `<div class="chips">${opts.map(o => `<button type="button" lang="es" data-o="${esc(o.toLowerCase())}">${esc(o.toLowerCase())}</button>`).join('')}</div>`;
      on('[data-o]', o => { const p = o.dataset.o.split(' … '); ins.forEach((el, i) => { el.value = p[i] || ''; }); if (p.length !== ins.length) ins[0].value = o.dataset.o; check(); });
    });
    $('form').addEventListener('submit', e => { e.preventDefault(); check(); });
    ins.forEach((el, i) => el.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); if (ins[i + 1] && !ins[i + 1].value) ins[i + 1].focus(); else check(); } }));
  };
  round(0);
}

/* ---------- crossword ---------- */
function newCrossword(salt) {
  const r = L.rng(today() * 31 + salt), seen = new Set();
  const make = (id, clue, w) => { const a = L.gridWord(id); if (!a || seen.has(a)) return null; seen.add(a); return { a, c: clue, e: id, w }; };
  const mine = L.shuffle(learnt(), r).map(id => make(id, items.get(id).en, 1)).filter(Boolean).slice(0, 16);
  const easy = L.shuffle(D.cross, r).map(x => make(x[0], x[1], 0)).filter(Boolean).slice(0, 26 - mine.length);
  S.cw = { day: today(), salt, p: L.crossword(mine.concat(easy), r, 11, 12), fill: {}, solved: false }; save();
}
function playCrossword() {
  if (!S.cw || S.cw.day !== today()) newCrossword(0);
  const cw = S.cw, P = cw.p, sol = {}, nums = {}, cellsOf = w => [...w.a].map((_, i) => (w.r + (w.d ? i : 0)) + ',' + (w.col + (w.d ? 0 : i)));
  P.words.forEach(w => { cellsOf(w).forEach((k, i) => { sol[k] = w.a[i]; }); nums[w.r + ',' + w.col] = w.n; });
  const list = P.words.filter(w => !w.d).concat(P.words.filter(w => w.d));
  let cur = list[0], at = cellsOf(cur)[0], bad = new Set();
  const cells = []; for (let r = 0; r < P.rows; r++) for (let c = 0; c < P.cols; c++) cells.push(r + ',' + c);
  draw(`<div class="cw"><div class="bar"><button class="link" data-x>Close</button><span class="soft small">Accents aren’t needed</span><button class="link" data-list>All clues</button></div>
    <div class="grid" style="grid-template-columns:repeat(${P.cols},1fr);max-width:${P.cols * 46}px">${cells.map(k => sol[k] ? `<button data-c="${k}">${nums[k] ? `<small>${nums[k]}</small>` : ''}<span></span></button>` : '<i></i>').join('')}</div>
    <div id="done"></div>
    <div id="pad"><div class="clue"><button data-w="-1" aria-label="Previous clue">‹</button><p aria-live="polite"></p><button data-w="1" aria-label="Next clue">›</button></div>
    <div class="tools"><button class="link" data-check>Check</button><button class="link" data-letter>Show letter</button><button class="link" data-word>Show word</button></div>
    <div class="keys">${['QWERTYUIOP', 'ASDFGHJKLÑ', 'ZXCVBNM'].map((row, i) => `<div>${[...row].map(c => `<button data-key="${c}">${c}</button>`).join('')}${i === 2 ? '<button class="wide" data-key="<">Delete</button>' : ''}</div>`).join('')}</div></div>
    <div id="clues" hidden></div></div>`, true);
  window.scrollTo(0, 0);
  const paint = () => {
    const inw = new Set(cellsOf(cur));
    $$('[data-c]').forEach(b => {
      const k = b.dataset.c; b.lastElementChild.textContent = cw.fill[k] || '';
      b.className = cw.solved ? '' : (k === at ? 'at ' : inw.has(k) ? 'in ' : '') + (bad.has(k) ? 'bad' : '');
      b.setAttribute('aria-label', `Row ${+k.split(',')[0] + 1}, column ${+k.split(',')[1] + 1}, ${cw.fill[k] || 'empty'}`);
    });
    $('.clue p').textContent = `${cur.n} ${cur.d ? 'down' : 'across'}: ${cur.c} (${cur.a.length})`;
    if (cw.solved) {
      $('#pad').hidden = true;
      $('#done').innerHTML = `<br><p class="verdict good">Solved</p><div class="rows">${list.map(w => `<div class="row"><span class="es" lang="es">${esc(w.e)}</span><span class="soft small">${esc(w.c)}</span></div>`).join('')}</div><br><button class="plain" data-more>Make another puzzle</button>`;
      on('[data-more]', () => { newCrossword(cw.salt + 1); playCrossword(); });
    }
  };
  const step = d => { const cs = cellsOf(cur), i = cs.indexOf(at) + d; if (cs[i]) at = cs[i]; };
  const word = d => { cur = list[(list.indexOf(cur) + d + list.length) % list.length]; at = cellsOf(cur).find(k => !cw.fill[k]) || cellsOf(cur)[0]; paint(); };
  const after = () => {
    if (!cw.solved && Object.keys(sol).every(k => cw.fill[k] === sol[k])) { cw.solved = true; logOne(); }
    save(); paint();
    if (!cw.solved && Object.keys(sol).every(k => cw.fill[k])) toast('The grid is full, but something is off. Tap Check.');
  };
  const key = c => {
    if (cw.solved) return;
    if (c === '<') { if (cw.fill[at]) delete cw.fill[at]; else { step(-1); delete cw.fill[at]; } bad.delete(at); }
    else { cw.fill[at] = c; bad.delete(at); step(1); }
    after();
  };
  on('[data-x]', home); on('[data-key]', b => key(b.dataset.key)); on('[data-w]', b => word(+b.dataset.w));
  on('[data-c]', b => {
    const k = b.dataset.c, here = P.words.filter(w => cellsOf(w).includes(k));
    if (k === at && here.length > 1) cur = here.find(w => w !== cur); else if (!here.includes(cur)) cur = here[0];
    at = k; paint();
  });
  on('[data-check]', () => { bad = new Set(Object.keys(cw.fill).filter(k => cw.fill[k] !== sol[k])); paint(); toast(bad.size ? plural(bad.size, 'letter') + ' to fix' : 'All good so far'); });
  on('[data-letter]', () => { cw.fill[at] = sol[at]; bad.delete(at); step(1); after(); });
  on('[data-word]', () => { cellsOf(cur).forEach(k => { cw.fill[k] = sol[k]; bad.delete(k); }); after(); });
  on('[data-list]', b => {
    const c = $('#clues'), open = c.hidden; c.hidden = !open; $('.grid').hidden = open; $('#pad').hidden = open || cw.solved; $('#done').hidden = open; b.textContent = open ? 'Grid' : 'All clues';
    if (open) {
      c.innerHTML = [0, 1].map(d => `<h2>${d ? 'Down' : 'Across'}</h2><div class="rows">${P.words.filter(w => w.d === d).map(w => `<button class="row" data-q="${P.words.indexOf(w)}"><span class="num">${w.n}</span><span class="grow">${esc(w.c)} (${w.a.length})</span></button>`).join('')}</div>`).join('');
      on('[data-q]', q => { cur = P.words[+q.dataset.q]; at = cellsOf(cur).find(k => !cw.fill[k]) || cellsOf(cur)[0]; paint(); b.click(); });
    }
  });
  keyHandler = e => {
    if (e.metaKey || e.ctrlKey) return;
    const c = e.key.toUpperCase();
    if (/^[A-ZÑ]$/.test(c)) key(c); else if (e.key === 'Backspace') key('<');
  };
  paint();
}

/* ---------- words ---------- */
function viewWords() {
  const all = learnt().map(id => items.get(id)).sort((a, b) => a.lesson - b.lesson);
  draw(`<h1>Words</h1>${all.length ? `<p class="soft">${plural(all.length, 'word')} in your flashcards.</p><input class="field" type="search" aria-label="Search your words" placeholder="Search Spanish or English" autocomplete="off" autocorrect="off" autocapitalize="off"><br><br><div id="list"></div>` : '<p>Words you learn appear here, with the day each one is due next.</p><a class="primary" href="#lessons">Choose a lesson</a>'}`);
  if (!all.length) return;
  let limit = 60;
  const fill = () => {
    const q = L.fold($('input').value), hit = all.filter(w => !q || L.fold(w.es).includes(q) || L.fold(w.en).includes(q));
    $('#list').innerHTML = hit.length ? `<div class="rows">${hit.slice(0, limit).map(w => {
      const c = S.cards[w.id];
      return `<details><summary><span class="es" lang="es">${esc(w.es)}</span><span class="end">${L.isDue(c, now()) ? 'Due' : 'in ' + L.label(c, now())}</span></summary>
      <div style="padding:12px 0"><p>${esc(w.en)}</p><p class="ex" lang="es">${bold(w.ex)}</p><p class="soft small">${esc(w.tr)}</p>
      <div class="two"><button class="plain" data-now="${esc(w.id)}">Review today</button><button class="plain" data-rm="${esc(w.id)}">Remove</button></div></div></details>`;
    }).join('')}</div>${hit.length > limit ? '<br><button class="plain" data-more>Show more</button>' : ''}` : '<p class="soft">No match among the words you have learnt.</p>';
    on('[data-more]', () => { limit += 100; fill(); });
    on('[data-now]', b => { const c = S.cards[b.dataset.now]; c.due = c.s === 'r' ? today() : now(); save(); fill(); toast('Due now'); });
    on('[data-rm]', b => { if (confirm(`Remove “${b.dataset.rm}” from your flashcards? Its schedule is deleted.`)) { delete S.cards[b.dataset.rm]; save(); viewWords(); } });
  };
  on('input', () => { limit = 60; fill(); }, 'input'); fill();
}

/* ---------- settings ---------- */
function viewSettings() {
  const opt = (v, t) => `<label class="choice"><input type="radio" name="dir" value="${v}" ${S.set.dir === v ? 'checked' : ''}>${t}</label>`;
  draw(`<h1>Settings</h1><h2>Flashcards show first</h2><div class="rows">${opt('mixed', 'Spanish and English in turn')}${opt('es', 'Spanish')}${opt('en', 'English')}</div>
  <h2>Backup</h2><p class="soft">Your progress is stored only on this device. Save a backup now and then, and before changing phone.</p>
  <div class="stack"><button class="plain" data-out>Save a backup</button><button class="plain" data-in>Restore a backup</button></div><input type="file" accept=".json,application/json" hidden>
  <h2>How games affect flashcards</h2><p class="soft">A right answer in Fill the gap or Type the sentence counts as a review if the word was due. A wrong answer in any game brings the word back today. In Type the sentence, only the word being practised decides this. Other slips are corrected but don’t affect your schedule.</p>
  <h2>Start over</h2><button class="link" data-reset style="color:var(--bad)">Delete all progress</button>`);
  on('[name=dir]', r => { S.set.dir = r.value; save(); }, 'change');
  on('[data-out]', async () => {
    const name = `espanol-backup-${new Date().toISOString().slice(0, 10)}.json`, file = new File([JSON.stringify(S)], name, { type: 'application/json' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });
  on('[data-in]', () => $('input[type=file]').click());
  on('input[type=file]', async f => {
    try {
      const d = JSON.parse(await f.files[0].text());
      if (d.v !== 1 || typeof d.cards !== 'object' || typeof d.done !== 'object') throw 0;
      if (confirm(`Replace your current progress with this backup of ${plural(Object.keys(d.cards).length, 'word')}?`)) { S = Object.assign(fresh(), d); save(); viewSettings(); toast('Backup restored'); }
    } catch (e) { toast('That file is not a backup from this app.'); }
    f.value = '';
  }, 'change');
  on('[data-reset]', () => { if (confirm('Delete all progress on this device? This cannot be undone.')) { S = fresh(); save(); home(); } });
}

/* ---------- navigation ---------- */
function endGame(kind, right, total) {
  draw(`<h1>Round finished</h1><p>${right} of ${total} right the first time.${right < total ? ' The others are due in your flashcards today.' : ''}</p><div class="stack"><button class="primary" data-a>Play again</button><button class="plain" data-h>Back to today</button></div>`, true);
  on('[data-h]', home); on('[data-a]', () => play(kind));
}
function play(kind) {
  if (kind === 'crossword') return playCrossword();
  if (!learnt().length) return home();
  if (kind === 'cards') return playCards();
  let right = 0, total = 0;
  const res = (id, ok) => { total++; if (ok) right++; if (kind === 'match' && ok) { logOne(); save(); } else gameResult(id, ok); };
  const fin = () => endGame(kind, right, total);
  if (kind === 'match') {
    // no two pairs in a round may share a meaning
    const ws = pick(18), rounds = [];
    for (const w of ws) { const r = rounds.find(x => x.length < 6 && !x.some(y => y.en === w.en)); if (r) r.push(w); else rounds.push([w]); }
    const ok = rounds.filter(r => r.length > 2);
    return playMatch(ok.length ? ok : rounds, res, fin, home);
  }
  if (kind === 'gap') return playGap(pick(10), res, fin, home);
  if (kind === 'type') return playType(pick(8), res, fin, home);
  home();
}
function route() {
  const [v, a] = (location.hash.slice(1) || 'today').split('/');
  document.querySelectorAll('nav a').forEach(x => { if (x.hash === '#' + v) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current'); });
  if (v === 'lessons') viewLessons(); else if (v === 'words') viewWords(); else if (v === 'settings') viewSettings();
  else if (v === 'lesson') runLesson(+a); else if (v === 'play') play(a); else viewToday();
}
window.addEventListener('hashchange', route);
// Coming back to the app on a new day refreshes the start page.
document.addEventListener('visibilitychange', () => { if (!document.hidden && !document.body.classList.contains('session') && (location.hash || '#today') === '#today') viewToday(); });
route();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
