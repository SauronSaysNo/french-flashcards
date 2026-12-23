const $ = s => document.querySelector(s);
const app = $('#app'), sheet = $('#sheet');
const KEY = 'cent-phrases';
const byPhrase = Object.fromEntries(PHRASES.map(w => [w.phrase, w]));
const ALL = PHRASES.map(w => w.phrase);
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

/* ---------- saved state ---------- */
const DEFAULTS = { cards: {}, perDay: 10, dir: 'mixed', sound: true, fresh: { day: 0, seen: 0, extra: 0 } };
let state = load();
function load() {
  try { return { ...structuredClone(DEFAULTS), ...JSON.parse(localStorage.getItem(KEY)) }; }
  catch { return structuredClone(DEFAULTS); }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); }
  catch { /* storage blocked: the session still works, but isn't kept */ }
}
function freshLeft() {
  const day = SRS.today();
  if (state.fresh.day !== day) state.fresh = { day, seen: 0, extra: 0 };
  const unseen = ALL.filter(w => !state.cards[w]).length;
  return Math.min(unseen, Math.max(0, state.perDay + state.fresh.extra - state.fresh.seen));
}

/* ---------- speech (uses the voices on the device, so it works offline) ---------- */
let voice = null;
function pickVoice() {
  const v = speechSynthesis.getVoices().filter(v => /^fr/i.test(v.lang));
  voice = v.find(v => /fr[-_]FR/i.test(v.lang) && v.localService) || v.find(v => /fr[-_]FR/i.test(v.lang)) || v[0] || null;
  document.body.classList.toggle('no-voice', !voice);
}
if ('speechSynthesis' in window) {
  pickVoice();
  speechSynthesis.addEventListener?.('voiceschanged', pickVoice);
} else document.body.classList.add('no-voice');
function say(text) {
  if (!voice && 'speechSynthesis' in window) pickVoice(); // iOS can list its voices late
  if (!voice) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace('…', ''));
  u.voice = voice; u.lang = voice.lang; u.rate = 0.9;
  speechSynthesis.speak(u);
}
const sayBtn = t => `<button class="say" data-say="${esc(t)}" aria-label="Hear “${esc(t)}”"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg></button>`;

/* ---------- shared markup ---------- */
function details(w) {
  const forms = w.forms ? `<ul class="forms" lang="fr">${w.forms.split(/ · |; /).map(f => `<li>${esc(f)}</li>`).join('')}</ul>` : '';
  const ex = w.examples.map(([fr, en], i) => `<li><span>${i === 2 ? '<span class="tag">You may also hear</span>' : ''}<b lang="fr">${esc(fr)}</b>${esc(en)}</span>${sayBtn(fr)}</li>`).join('');
  return `<p class="soft"><span class="ipa">/${w.ipa}/</span> ${esc(w.type)}</p>
    <p class="meaning">${esc(w.meaning)}</p>${forms}
    <p>${esc(w.grammar)}</p><ul class="examples">${ex}</ul>`;
}
function openSheet(phrase) {
  const w = byPhrase[phrase];
  sheet.innerHTML = `<div class="top"><div class="head"><h2 class="cursive" lang="fr">${esc(w.phrase)}</h2>${sayBtn(w.phrase)}</div>
    <button class="text-btn" data-act="close">Close</button></div>${details(w)}`;
  sheet.showModal();
  sheet.scrollTop = 0;
}

/* ---------- screens ---------- */
let screen = 'home';
function go(name) {
  if (!voice && 'speechSynthesis' in window) pickVoice();
  screen = name;
  session = null;
  document.body.classList.remove('studying');
  app.className = '';
  ({ home, phrases, settings })[name]();
  document.querySelectorAll('#nav button').forEach(b =>
    b.dataset.go === name ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  scrollTo(0, 0);
}

const LEVELS = ['Not started', 'Learning', 'Known for days', 'Known for a week', 'Known for 3 weeks'];
function home() {
  const day = SRS.today();
  const due = SRS.duePhrases(ALL, state.cards, day).length, fresh = freshLeft();
  const unseen = ALL.filter(w => !state.cards[w]).length;
  const known = ALL.filter(w => SRS.strength(state.cards[w]) > 1).length;
  let line, button;
  if (due || fresh) {
    line = [fresh && plural(fresh, 'new phrase'), due && plural(due, 'review')].filter(Boolean).join(' and ');
    button = `<button class="btn main wide" data-act="study">Start</button>`;
  } else if (unseen) {
    line = 'All done for today';
    button = `<button class="btn wide" data-act="more">Learn ${plural(Math.min(10, unseen), 'more phrase')}</button>`;
  } else {
    const next = Math.min(...ALL.map(w => state.cards[w].due)) - day;
    line = `Next review ${next === 1 ? 'tomorrow' : `in ${next} days`}`;
    button = '';
  }
  app.innerHTML = `<header class="ruled title"><h1 class="cursive" lang="fr">Cent phrases</h1></header>
    <div class="pad"><div class="today"><strong>${line}</strong><span class="soft">${known} of 100 phrases known</span></div>${button}
    <section><h2>Your 100 phrases</h2>
    <div class="grid">${PHRASES.map((w, i) => {
      const s = SRS.strength(state.cards[w.phrase]);
      return `<button class="s${s}" data-phrase="${esc(w.phrase)}" aria-label="${i + 1}, ${esc(w.phrase)}, ${LEVELS[s].toLowerCase()}">${i + 1}</button>`;
    }).join('')}</div>
    <div class="key">${LEVELS.map((l, i) => `<span><i style="background:var(--s${i})"></i>${l}</span>`).join('')}</div></section></div>`;
}

const fold = s => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function phrases() {
  app.innerHTML = `<div class="pad"><input class="search" type="search" placeholder="Search French or English" aria-label="Search phrases" autocomplete="off" autocapitalize="off" spellcheck="false"><ul class="list"></ul></div>`;
  const draw = q => {
    const hits = PHRASES.map((w, i) => [w, i + 1]).filter(([w]) => fold(`${w.phrase} ${w.forms} ${w.meaning}`).includes(fold(q.trim())));
    $('.list').innerHTML = hits.map(([w, n]) => `<li><button data-phrase="${esc(w.phrase)}"><span>${n}</span><span><b lang="fr">${esc(w.phrase)}</b>${esc(w.meaning)}</span></button></li>`).join('')
      || `<li class="soft">No phrase matches “${esc(q)}”.</li>`;
  };
  $('.search').addEventListener('input', e => draw(e.target.value));
  draw('');
}

function settings() {
  const opt = (v, label, cur) => `<option value="${v}"${String(v) === String(cur) ? ' selected' : ''}>${label}</option>`;
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  app.innerHTML = `<div class="pad">
    <label class="set">Card direction<select data-set="dir">${opt('mixed', 'Mixed', state.dir)}${opt('fr', 'French to English', state.dir)}${opt('en', 'English to French', state.dir)}</select></label>
    <label class="set">New phrases per day<select data-set="perDay">${[5, 10, 15, 20, 30].map(n => opt(n, n, state.perDay)).join('')}</select></label>
    <label class="set">Say phrases aloud<input type="checkbox" data-set="sound"${state.sound ? ' checked' : ''}></label>
    ${voice ? '' : '<p class="soft">No French voice was found on this device, so audio is off. You can add one in your device’s speech settings.</p>'}
    ${installed ? '' : `<section><h2>Add to your Home Screen</h2><p><b>iPhone or iPad:</b> open this page in Safari, tap Share, then Add to Home Screen.<br><b>Android:</b> open the Chrome menu, then tap Add to Home screen.</p><p class="soft">Do this before you start. On iPhone, the installed app keeps its own progress.</p></section>`}
    <section><h2>Anki deck</h2><p>The same phrases, for the Anki app. Use the deck if you can: the text list has simpler cards.</p>
    <div class="pair"><a class="btn" href="anki/french-100-phrases.apkg" download>Deck (.apkg)</a><a class="btn" href="anki/french-100-phrases.txt" download>List (.txt)</a></div></section>
    <section><h2>Progress</h2><p>Saved on this device only.</p><button class="btn bad" data-act="reset">Erase progress</button></section></div>`;
}

/* ---------- study session ---------- */
let session = null, shown = false;
function start() {
  const queue = SRS.buildQueue(ALL, state.cards, SRS.today(), freshLeft());
  session = { queue, done: 0, undo: null };
  document.body.classList.add('studying');
  app.className = 'study';
  showCard();
}
function direction(phrase) {
  if (state.dir !== 'mixed') return state.dir;
  const c = state.cards[phrase];
  return !c || c.reps % 2 === 0 ? 'fr' : 'en';
}
function showCard() {
  shown = false;
  if (!session.queue.length) return finish();
  const w = byPhrase[session.queue[0]], c = state.cards[w.phrase], dir = direction(w.phrase);
  app.innerHTML = `<div class="bar"><button class="text-btn" data-act="quit">Close</button>
      <span class="soft">${session.queue.length} left</span>
      <button class="text-btn" data-act="undo"${session.undo ? '' : ' style="visibility:hidden"'}>Undo</button></div>
    <div class="ruled front"><p class="label">${!c ? 'New phrase' : dir === 'en' ? 'Say it in French' : 'What does it mean?'}</p>
      ${dir === 'fr' ? `<h1 class="cursive phrase" lang="fr">${esc(w.phrase)}</h1>${sayBtn(w.phrase)}` : `<h1 class="prompt">${esc(w.meaning)}</h1>`}</div>
    <div class="back" aria-live="polite"></div>
    <div class="controls"><button class="btn main" data-act="show">Show answer</button></div>`;
  scrollTo(0, 0);
  if (dir === 'fr' && state.sound) say(w.phrase);
}
function reveal() {
  shown = true;
  const w = byPhrase[session.queue[0]];
  if (direction(w.phrase) === 'en') {
    $('.front').innerHTML = `<p class="label">Answer</p><h1 class="cursive phrase" lang="fr">${esc(w.phrase)}</h1>${sayBtn(w.phrase)}`;
    if (state.sound) say(w.phrase);
  }
  $('.back').innerHTML = details(w);
  const when = g => {
    const r = SRS.grade(state.cards[w.phrase], g, SRS.today());
    return r.gap ? 'again soon' : `in ${plural(r.card.int, 'day')}`;
  };
  $('.controls').innerHTML = [['again', 'Forgot', 'bad'], ['good', 'Got it', 'main'], ['easy', 'Easy', '']]
    .map(([g, label, cls]) => `<button class="btn ${cls}" data-grade="${g}">${label}<small>${when(g)}</small></button>`).join('');
}
function answer(g) {
  const phrase = session.queue[0], prev = state.cards[phrase];
  const undo = { queue: [...session.queue], done: session.done, phrase, prev, fresh: { ...state.fresh } };
  const { card, gap } = SRS.grade(prev, g, SRS.today());
  freshLeft(); // rolls the daily counter over at midnight
  if (!prev) state.fresh.seen++;
  state.cards[phrase] = card;
  session.queue.shift();
  if (gap) session.queue.splice(gap, 0, phrase); else session.done++;
  session.undo = undo;
  save();
  showCard();
}
function undo() {
  const u = session.undo;
  if (!u) return;
  if (u.prev) state.cards[u.phrase] = u.prev; else delete state.cards[u.phrase];
  state.fresh = u.fresh;
  session = { queue: u.queue, done: u.done, undo: null };
  save();
  showCard();
}
function finish() {
  const day = SRS.today(), tomorrow = SRS.duePhrases(ALL, state.cards, day + 1).length;
  app.innerHTML = `<div class="ruled front"><p class="label">Session finished</p><h1 class="cursive phrase" lang="fr">Bravo !</h1></div>
    <div class="back"><p class="meaning">${plural(session.done, 'phrase')} done</p>
    <p>${tomorrow ? `${plural(tomorrow, 'review')} waiting tomorrow.` : 'No reviews due tomorrow.'}</p></div>
    <div class="controls"><button class="btn main" data-act="quit">Done</button></div>`;
}

/* ---------- events ---------- */
const actions = {
  study: start,
  more() { state.fresh.extra += 10; if (!freshLeft()) state.fresh.extra = 10 + state.fresh.seen; save(); start(); },
  quit: () => go('home'), show: reveal, undo, close: () => sheet.close(),
  reset() {
    if (!confirm('Erase all progress? This can’t be undone.')) return;
    state.cards = {}; state.fresh = { day: 0, seen: 0, extra: 0 }; save(); go('home');
  },
};
document.addEventListener('click', e => {
  if (e.target === sheet) return sheet.close();
  const b = e.target.closest('button');
  if (!b) { if (session?.queue.length && !shown && e.target.closest('.front, .back')) reveal(); return; }
  const d = b.dataset;
  if (d.say) say(d.say);
  else if (d.go) go(d.go);
  else if (d.phrase) openSheet(d.phrase);
  else if (d.grade) answer(d.grade);
  else if (d.act) actions[d.act]();
});
document.addEventListener('change', e => {
  const k = e.target.dataset.set;
  if (!k) return;
  state[k] = k === 'sound' ? e.target.checked : k === 'perDay' ? +e.target.value : e.target.value;
  save();
});
document.addEventListener('keydown', e => {
  if (!session?.queue.length || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
  if (!shown && (e.key === ' ' || e.key === 'Enter') && !e.target.closest('button')) { e.preventDefault(); reveal(); }
  else if (shown && '123'.includes(e.key)) answer(['again', 'good', 'easy'][e.key - 1]);
});
// Refresh the counts when the app is reopened on a new day.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && screen === 'home' && !session && !sheet.open) home();
});

go('home');
navigator.storage?.persist?.();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
