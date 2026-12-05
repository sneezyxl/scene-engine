/* Checks what the narrator says. Three kinds of weak line, each with a short note that goes back to the AI:
   stock phrases that read as machine-written, units that don't fit what they measure, and lines too long for one beat.
   The rules are data: add a phrase or a unit mistake to the lists below. Each rule only flags what is clearly wrong;
   a line it can't be sure about is left alone. Pure logic, no drawing. Works in a page and in Node.
   SceneNarration.ofScript(script, tl) checks a staged script's spoken lines (the grade uses it);
   SceneNarration.ofForm(form) checks every spoken field of any form, follow and journey films included. */
(function () {
  const root = typeof window !== 'undefined' ? window : globalThis;
  // Longest a line should take to say, in seconds, at the engine's own speaking rate (SceneKit.sayTime).
  const LONG_S = 11;
  const sayTime = s => (root.SceneKit && root.SceneKit.sayTime ? root.SceneKit.sayTime(s) : Math.max(1.2, String(s || '').length / 14.5));

  // Stock phrases. re finds it; fix says what to do instead; eg is how the AI is warned about it up front.
  const PHRASES = [
    { re: /\bin a nutshell\b/i, eg: 'in a nutshell', fix: 'is a stock phrase; just say the point' },
    { re: /\bthe magic (of|happens|is)\b/i, eg: 'the magic of', fix: 'is a stock phrase; say what happens' },
    { re: /\bnot (just|merely|simply) [^.;:!?]{1,60}?,? but\b/i, eg: 'not just X but Y', fix: 'is a stock pattern; say what it does in one plain clause' },
    { re: /(?:^|[.!?;:]\s+)(?:the )?(?:same|one|a single) [a-z'-]+(?: [a-z'-]+)?, (?:two|three|different|opposite) [a-z]+(?=\s*(?:[.!?]|$))/i, eg: 'same X, two outcomes', fix: 'is a stock pattern; say what differs in a full sentence' },
    { re: /\bactually\b/i, eg: 'actually', fix: 'is filler; cut it' },
    { re: /\bbasically\b/i, eg: 'basically', fix: 'is filler; cut it' },
    { re: /\bthe real (magic|secret|trick|hero|star|key)\b/i, eg: 'the real secret', fix: 'uses "real" as filler; name the thing' },
    { re: /\bhere'?s the (thing|kicker|catch|twist|secret)\b/i, eg: "here's the thing", fix: 'is a stock phrase; cut it' },
    { re: /\b(let'?s (dive|delve)|delves?)\b/i, eg: "let's dive in", fix: 'is a stock phrase; cut it' },
    { re: /\bgame[- ]changer\b/i, eg: 'game-changer', fix: 'is a stock phrase; say what changes' }
  ];

  // Units. re finds the words; ok(rest), when given, sees the text right after the match and says it's fine after all.
  const NUM = String.raw`-?\d+(?:,\d{3})*(?:\.\d+)?`, ABOUT = String.raw`(?:about |around |roughly |nearly |almost |over |under |up to |some )?`;
  const POWER = String.raw`(?:(?:${NUM})\s*[kMG]?W|(?:(?:${NUM})\s*)?(?:kilo|mega|giga)?watts?)(?![\w-])(?!\s+hours?\b)`;
  const ENERGY = String.raw`(?:[kMG]?Wh|(?:kilo|mega|giga)?watt[- ]hours?)\b`;
  const r = (s, f = 'i') => new RegExp(s, f);
  const startsWith = (rest, s) => r('^\\s*(?:' + s + ')').test(rest);
  const SPEED_UNIT = String.raw`mph\b|kph\b|km\/h\b|m\/s\b|knots?\b|(?:kilomet(?:re|er)s?|miles?|met(?:re|er)s?|feet)\s+(?:per|an?|each|every)\s+(?:hour|second|minute)\b|percent\b|%|times\b`;
  const UNITS = [
    // Power is already a rate (energy each second), so a power "per hour" or "a day" is a mix-up for energy.
    { re: r(String.raw`\b${POWER}\s*(?:\/\s*h\b|(?:per|an?|each|every)\s+(?:hour|day|week|month|year|second|minute)\b)`),
      fix: 'mixes units: a watt is already energy per second; use kilowatt-hours (kWh) for energy used, or kilowatts (kW) alone for power' },
    // A store of energy is energy, not power.
    { re: r(String.raw`\b(?:stor(?:e|es|ed|ing)|holds?|capacity of|charge of)\s+${ABOUT}${POWER}`),
      fix: 'mixes units: stored energy is in kilowatt-hours (kWh); kilowatts (kW) are power' },
    // Power written as energy.
    { re: r(String.raw`\b(?:power of|rated at|draws?|drawing|output of|runs at)\s+${ABOUT}${NUM}\s*${ENERGY}`),
      fix: 'mixes units: power is in kilowatts (kW); kilowatt-hours (kWh) are energy' },
    { re: r(String.raw`\b${ENERGY}\s+(?:per|an?|each|every)\s+hour\b`),
      fix: 'mixes units: a kilowatt-hour per hour is just a kilowatt; say kilowatts (kW)' },
    // A speed with no time in it, or with "per hour" twice.
    { re: r(String.raw`\b(?:speeds? of|velocity of|top speed of|travel(?:s|ling|ing)? at|mov(?:es|ing) at|going at|races? at)\s+${ABOUT}${NUM}(?!\d|[.,]\d)`),
      ok: rest => startsWith(rest, SPEED_UNIT),
      fix: 'is a speed without a whole unit; say "kilometres per hour" or "metres per second"' },
    { re: r(String.raw`\b(?:mph|kph|km\/h|(?:miles|kilomet(?:re|er)s) per hour)\s+(?:per|an?|each|every)\s+hour\b`),
      fix: 'says "per hour" twice; drop the second one' },
    // A temperature or a weight given as a bare number.
    { re: r(String.raw`\b(?:temperatures? of|heats? (?:up )?to|warms? (?:up )?to|cools? (?:down )?to|boils? at|freezes? at|melts? at)\s+${ABOUT}${NUM}(?!\d|[.,]\d)`),
      ok: rest => /^\s*(?:°|º|degrees?\b|kelvin\b|K\b|C\b|F\b|percent\b|%|times\b)/.test(rest),
      fix: 'is a temperature with no unit; say degrees Celsius or Fahrenheit' },
    { re: r(String.raw`\bweighs?\s+${ABOUT}${NUM}(?!\d|[.,]\d)`),
      ok: rest => startsWith(rest, String.raw`kg\b|kilo(?:gram)?s?\b|grams?\b|g\b|mg\b|milligrams?\b|tonnes?\b|tons?\b|pounds?\b|lbs?\b|ounces?\b|oz\b|stone\b|times\b|percent\b|%`),
      fix: 'is a weight with no unit; say kilograms, grams or pounds' }
  ];

  const short = (s, n = 5) => { const w = String(s).trim().split(/\s+/); return w.slice(0, n).join(' ') + (w.length > n ? '…' : ''); };
  // One line's problems: [{ kind, msg }]. where names the line ("spoken line 3", "steps[1].say"); seconds is how long
  // it takes to say, or null for text that is shown rather than spoken.
  function line(text, where, seconds) {
    const t = String(text || ''), out = [];
    for (const p of PHRASES) { const m = p.re.exec(t); if (m) out.push({ kind: 'phrase', where, msg: `${where}: "${m[0].replace(/^[.!?;:]\s+/, '').trim()}" ${p.fix}` }); }
    for (const u of UNITS) {
      const g = new RegExp(u.re.source, u.re.flags.includes('g') ? u.re.flags : u.re.flags + 'g'); let m;
      while ((m = g.exec(t))) { if (!u.ok || !u.ok(t.slice(m.index + m[0].length))) { out.push({ kind: 'unit', where, msg: `${where}: "${m[0].trim()}" ${u.fix}` }); break; } if (!m[0].length) g.lastIndex++; }
    }
    if (seconds != null && seconds > LONG_S) out.push({ kind: 'long', where, msg: `${where} ("${short(t)}") takes about ${Math.round(seconds)} s to say; keep each line under ${LONG_S} s, one or two short sentences` });
    return out;
  }

  // A staged script: every beat's spoken line, timed as the engine times it (the recorded voice when there is one),
  // and the answer, which is shown rather than spoken. Lines are counted from 1, as tone_changes and style_changes count them.
  function ofScript(script, tl) {
    const out = [], beats = tl && tl.beats ? tl.beats : ((script && script.beats) || []).map(b => ({ say: String(b.say || ''), vd: sayTime(b.say) }));
    let n = 0;
    for (const b of beats) { if (!b.say) continue; n++; out.push(...line(b.say, 'spoken line ' + n, b.vd)); }
    if (script && script.answer) out.push(...line(script.answer, 'the answer', null));
    return out;
  }
  // Any form, by field: every "say" (one line or a list), "closing" and "answer", wherever it sits.
  function ofForm(form) {
    const out = [];
    const walk = (v, path) => {
      if (Array.isArray(v)) return v.forEach((x, i) => walk(x, `${path}[${i}]`));
      if (!v || typeof v !== 'object') return;
      for (const [k, x] of Object.entries(v)) {
        const at = path ? `${path}.${k}` : k;
        if ((k === 'say' || k === 'closing') && typeof x === 'string') out.push(...line(x, at, sayTime(x)));
        else if (k === 'say' && Array.isArray(x)) x.forEach((s, i) => { if (typeof s === 'string') out.push(...line(s, `${at}[${i}]`, sayTime(s))); });
        else if (k === 'answer' && typeof x === 'string') out.push(...line(x, at, null));
        else walk(x, at);
      }
    };
    walk(form, '');
    return out;
  }

  root.SceneNarration = { ofScript, ofForm, line, PHRASES, UNITS, LONG_S };
})();
