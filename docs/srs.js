// Spaced-repetition logic. No DOM here, so it can be tested in Node.
(function (root) {
  const DAY = 864e5;
  const today = (now = new Date()) =>
    Math.floor((now.getTime() - now.getTimezoneOffset() * 6e4) / DAY);

  // card: { step, int, ease, due, reps }
  // step 0/1 = still learning; step 2 = scheduled in days.
  // Returns the new card, plus `gap`: how many cards later to show it again
  // in this session (0 = finished for today).
  function grade(card, g, day) {
    const c = card ? { ...card } : { step: 0, int: 0, ease: 2.3, due: day, reps: 0 };
    c.reps++;
    if (g === 'again') {
      if (c.step === 2) {
        c.ease = Math.max(1.3, c.ease - 0.2);
        c.int = Math.max(1, Math.round(c.int * 0.3));
      }
      c.step = 0;
      c.due = day;
      return { card: c, gap: 3 };
    }
    if (c.step === 2) {
      const k = g === 'easy' ? c.ease * 1.3 : c.ease;
      if (g === 'easy') c.ease = Math.min(3, c.ease + 0.1);
      c.int = Math.min(365, Math.max(c.int + 1, Math.round(c.int * k)));
    } else if (g === 'good' && c.step === 0) {
      c.step = 1;
      c.due = day;
      return { card: c, gap: 7 };
    } else {
      // Graduating. A lapsed card keeps its shortened interval.
      c.int = g === 'easy' ? Math.max(4, c.int) : Math.max(1, c.int);
      c.step = 2;
    }
    c.due = day + c.int;
    return { card: c, gap: 0 };
  }

  // 0 unseen, 1 learning, 2 a few days, 3 a week or more, 4 three weeks or more
  const strength = c =>
    !c ? 0 : c.step < 2 ? 1 : c.int < 7 ? 2 : c.int < 21 ? 3 : 4;

  function duePhrases(phrases, cards, day) {
    return phrases.filter(w => cards[w] && cards[w].due <= day)
      .sort((a, b) => cards[a].due - cards[b].due);
  }

  // Reviews first, with new phrases spread evenly between them.
  function buildQueue(phrases, cards, day, newCount) {
    const due = duePhrases(phrases, cards, day);
    const fresh = phrases.filter(w => !cards[w]).slice(0, Math.max(0, newCount));
    if (!fresh.length) return due;
    const every = Math.floor(due.length / fresh.length);
    const out = [];
    let d = 0;
    for (const w of fresh) {
      out.push(...due.slice(d, d + every), w);
      d += every;
    }
    return out.concat(due.slice(d));
  }

  root.SRS = { today, grade, strength, duePhrases, buildQueue };
  if (typeof module !== 'undefined') module.exports = root.SRS;
})(globalThis);
