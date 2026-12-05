/* Story shapes: the model picks a shape and fills in the blanks. Placing, staging and timing all happen here.
   Clothes, colour and decoration are variables, so the same shape can look different with no model call. */
(function (root) {
  const say = (form, i) => String((form.say || [])[i] || '');
  const str = v => (v === undefined || v === null ? '' : String(v));
  const short = (v, n) => { const s = str(v); if (s.length <= n) return s; const cut = s.slice(0, n + 1).lastIndexOf(' '); return (cut > n * .5 ? s.slice(0, cut) : s.slice(0, n)).replace(/[\s,;:.-]+$/, ''); };
  const HOST = 'host';

  function compare(f) {
    const a = f.a || {}, b = f.b || {}, beats = [];
    // Two things side by side stand on the ground. A side that stands for an idea is a card held up beside them instead, and
    // the sky's own things are always ideas here: lightning standing on the grass at the size of a person can't be the real thing.
    const ia = ideaOf(a, true), ib = ideaOf(b, true), side = (id, p, x, idea) => idea ? ['show', id, p, x, 22, 'large', 'middle', 'idea'] : ['show', id, p, x, 0, 'large', 'middle'];
    beats.push({ say: say(f, 0), do: [['enter', HOST, 12, 'middle', f.clothes], side('a', a.picture, 36, ia), side('b', b.picture, 68, ib), ['label', 'a', short(a.name, 28)], ['label', 'b', short(b.name, 28)]] });
    beats.push({ say: say(f, 1), do: [['point', HOST, 'a'], ['shake', 'a'], ['label', 'a', short(a.note || a.name, 34)]], camera: 'a', cut: true });
    beats.push({ say: say(f, 2), do: [['act', HOST, 'talk'], ['shake', 'b'], ['label', 'b', short(b.note || b.name, 34)]], camera: 'b', cut: true });
    if (f.test === 'bars') beats.push({ say: say(f, 3), do: [['hide', 'a'], ['hide', 'b'], ['bar', 'va', 36, +f.a_value || 50, short(a.name, 16)], ['bar', 'vb', 68, +f.b_value || 50, short(b.name, 16)], ['rest', HOST]] });
    // The drop test is for things. An idea can't be dropped, so it is shaken instead.
    else beats.push({ say: say(f, 3), do: [...(ia ? [['shake', 'a']] : [['rise', 'a', 70], ['drop', 'a']]), ...(ib ? [['shake', 'b']] : [['rise', 'b', 70], ['drop', 'b']]), ['rest', HOST]] });
    beats.push({ say: say(f, 4), do: [['walk', HOST, 22, 'front'], ['think', HOST], ['text', 'end', 52, 76, short(f.conclusion, 34)]] });
    return beats;
  }
  function forces(f) {
    const list = (f.forces || []).slice(0, 4), beats = [];
    // Outdoors, a subject that flies is up in the sky, above the hills and the person's head, a little smaller for being far
    // off, with shorter arrows set around its outline. The conclusion goes below it, on the ground, out of the forces' way.
    const flying = skyThing(f.subject) && outdoorBeats(f, [{ do: [['show', 'subject', f.subject]] }])[0];
    beats.push({ say: say(f, 0), do: [['enter', HOST, 10, 'front', f.clothes], flying ? ['show', 'subject', f.subject, 54, 47, .7, 'middle', 'sky'] : ['show', 'subject', f.subject, 54, 34, 'large', 'middle'], ['point', HOST, 'subject']], camera: 'subject' });
    const SPOT = flying ? { up: [54, 81], down: [54, 34], right: [69, 56], left: [39, 56] } : { up: [54, 78], down: [54, 26], right: [78, 46], left: [30, 46] };
    list.forEach((force, i) => {
      const dir = SPOT[force.dir] ? force.dir : 'up', s = SPOT[dir];
      beats.push({ say: say(f, i + 1), do: [['arrow', 'f' + i, s[0], s[1], dir, short(force.name, 16)].concat(flying ? [.7] : [])], camera: i % 2 ? 'subject' : 'subject,f' + i, cut: i === 0 });
    });
    beats.push({ say: say(f, list.length + 1), do: [['act', HOST, 'talk'], flying ? ['text', 'end', 60, 10, short(f.conclusion, 34)] : ['text', 'end', 54, 90, short(f.conclusion, 34)]] });
    return beats;
  }
  // One thing turns into the next, close up, with cuts between shots. The last shot steps back and shows the whole chain in a row.
  // Outdoors, a step that lives in the sky (lightning, the sun, a plane) happens up in the sky, far off, and the first step on
  // the ground comes in from under it towards the person. Indoors there is no sky, so every step turns into the next in one place.
  // A step that stands for an idea (a clock for "a gap in time", a sun indoors for light) is an idea card in that same place, not a
  // thing in the world, so it never goes up into the sky or stands in the room. A thing and an idea fade across rather than morph.
  const GESTURE = [['point'], ['act', 'talk'], ['think'], ['act', 'reach'], ['shrug']];
  function chain(f) {
    const steps = (f.steps || []).slice(0, 5), n = Math.max(1, steps.length);
    const build = outdoors => {
      const beats = [], shown = {}, ideas = steps.map((st, i) => ideaOf(st, !outdoors[i]));
      let last = null;
      steps.forEach((step, i) => {
        const acts = [], id = ideas[i] ? 'i' : outdoors[i] && skyThing(step.picture) ? 'k' : 's', lastWas = last, other = { i: 's', s: 'i' }[id];
        if (i === 0) acts.push(['enter', HOST, 16, 'front', f.clothes]);
        // The sky steps back (smaller, its name gone) for the first step that comes down from it, then the story is on the ground.
        if (id !== 'k' && last !== 'k' && shown.k) { acts.push(['hide', 'k']); delete shown.k; }
        if (shown[other]) { acts.push(['hide', other]); delete shown[other]; }
        if (shown[id]) acts.push(['morph', id, step.picture]);
        else if (id === 'k') acts.push(['show', 'k', step.picture, 78, 69, 'medium', 'back', 'sky']);
        else if (id === 'i') { if (last === 'k') acts.push(['shrink', 'k'], ['move', 'k', 90, 76]); acts.push(['show', 'i', step.picture, 58, 24, 'large', 'middle', 'idea']); }
        else if (last === 'k') acts.push(['shrink', 'k'], ['move', 'k', 90, 76], ['show', 's', step.picture, 78, 24, 'large', 'middle'], ['move', 's', 56, 24]);
        else acts.push(['show', 's', step.picture, 58, 24, 'large', 'middle']);
        shown[id] = true; last = id;
        acts.push(['label', id, short(step.name, 24)]);
        const g = GESTURE[i % GESTURE.length]; acts.push(g[0] === 'act' ? ['act', HOST, g[1]] : g[0] === 'point' ? ['point', HOST, id] : [g[0], HOST]);
        // The step that comes down from the sky is framed with the sky above it, so the two read as one event.
        const from = id === 's' && shown.k && lastWas === 'k' ? 'k,' : '';
        beats.push({ say: say(f, i), do: acts, camera: from + (i % 2 === 0 ? id : id + ',' + HOST), cut: i > 0 && i % 2 === 0 });
      });
      const row = steps.map((st, i) => { const x = n === 1 ? 50 : 14 + i * (72 / (n - 1)); return [['show', 'r' + i, st.picture, Math.round(x), 30, 'small', 'back'].concat(ideas[i] ? ['idea'] : []), i ? ['arrow', 'ra' + i, Math.round(x - 36 / Math.max(1, n - 1)) - 1, 37, 'right', '', .5] : null].filter(Boolean); }).flat();
      beats.push({ say: say(f, steps.length), do: [...Object.keys(shown).map(id => ['hide', id]), ...row, ['walk', HOST, 86, 'front'], ['text', 'end', 50, 80, short(f.conclusion, 34)]], camera: 'wide', cut: true });
      return beats;
    };
    const indoors = build([]);
    if (!steps.some(st => skyThing(st.picture))) return indoors;
    return build(outdoorBeats(f, indoors));
  }
  // Which beats the film will stage outdoors, asked of the engine so the shape and the set never disagree.
  const skyThing = p => !!(root.SceneObjects && root.SceneObjects.SKY[p]);
  // Whether a step or side stands for an idea. The form can say so either way; otherwise the sky's own things are ideas
  // wherever there is no sky for them to be in.
  const ideaOf = (thing, noSky) => thing.idea === true || (thing.idea !== false && noSky && !!root.SceneObjects && root.SceneObjects.SKY[thing.picture] === 'nature');
  const outdoorBeats = (f, beats) => { const K = root.SceneKit; if (!K || !K.setsFor) return []; return K.setsFor({ set: f.set || f.place || 'room', beats }).map(s => s === 'outside' || s === 'street'); };
  // People doing things in a place. The model says who does what, in order. Where they stand, what they bring and how the camera follows are decided here.
  const SLOTS_X = { 1: [34], 2: [24, 70], 3: [18, 50, 82], 4: [14, 38, 62, 86] }, SLOT_D = ['middle', 'front', 'back', 'middle'], TO = { left: 22, center: 50, right: 78 };
  const CAN_ACT = { type: 1, give: 0, show: 0, sit: 1, chat: 1, standup: 1, talk: 1, reach: 1, pickup: 1, dance: 1, crouch: 1, fix: 1, push: 1 };
  function people(f) {
    const cast = (Array.isArray(f.cast) && f.cast.length ? f.cast : [{ id: 'a' }]).slice(0, 4), ids = cast.map((c, i) => str(c && c.id) || 'p' + i), xs = SLOTS_X[cast.length], beats = [], seen = new Set(), holding = {};
    const place = {}; ids.forEach((id, i) => { place[id] = { x: xs[i], d: SLOT_D[i] }; });
    const seated = {}, SEATED_OK = { type: 1, sit: 1, chat: 1, standup: 1 }; let shown = [];
    (Array.isArray(f.beats) ? f.beats : []).slice(0, 7).forEach((b, n) => {
      const who = ids.includes(b.who) ? b.who : ids[0], at = place[who], acts = [], thing = str(b.thing), tid = 'th' + n; let does = str(b.does).toLowerCase();
      // Yesterday's props leave the stage, so labels and objects never pile up. Anything being carried stays.
      // A new thing replaces the last one. With nothing new, what's already there stays, so the fire engine doesn't vanish.
      if (thing) { shown.forEach(id => acts.push(['hide', id])); shown = []; }
      // Seated people talk from their seat, and stand up before doing anything else.
      if (seated[who] && does === 'talk') does = 'chat';
      if (seated[who] && !SEATED_OK[does]) { acts.push(['act', who, 'standup']); seated[who] = false; }
      if (does === 'type' || does === 'sit' || does === 'chat') seated[who] = true;
      if (does === 'standup') seated[who] = false;
      const castOf = cast[ids.indexOf(who)] || {}, changes = /\b(puts? on|suits? up|gears? up|changes? into|gets? dressed|pulls? on)\b/i.test(str(b.say)) && str(castOf.role);
      if (!seen.has(who)) { seen.add(who); const c = castOf, opt = {}, later = (Array.isArray(f.beats) ? f.beats : []).some(x => x.who === who && /\b(puts? on|suits? up|gears? up|changes? into|gets? dressed|pulls? on)\b/i.test(str(x.say))); if (later) { acts.push(['enter', who, at.x, at.d, undefined, opt]); if (c.gender === 'm' || c.gender === 'f') opt.gender = c.gender; } else if (c.gender === 'm' || c.gender === 'f') opt.gender = c.gender; { acts.push(['enter', who, at.x, at.d, str(c.role) || undefined, opt]); } }
      if (changes) acts.push(['dress', who, str(castOf.role)]);
      if (does === 'walk') { const to = TO[b.to] !== undefined ? TO[b.to] : (at.x < 50 ? 68 : 30); acts.push(['walk', who, to, at.d]); at.x = to; }
      else if (does === 'hold' && thing) { if (holding[who]) acts.push(['hide', holding[who]]); acts.push(['show', tid, thing, at.x, 0, 'medium', at.d], ['hold', who, tid]); holding[who] = tid; }
      else if ((does === 'give' || does === 'show') && ids.includes(b.to) && holding[who]) { const to = b.to; if (!seen.has(to)) { seen.add(to); const c2 = cast[ids.indexOf(to)] || {}; acts.push(['enter', to, place[to].x, place[to].d, str(c2.role) || undefined, {}]); } acts.push([does === 'show' ? 'present' : 'give', who, holding[who], to]); if (does === 'give') { holding[to] = holding[who]; holding[who] = null; } }
      else if (CAN_ACT[does]) acts.push(['act', who, does]);
      else if (does === 'shrug' || does === 'think' || does === 'rest') acts.push([does, who]);
      // A thing named alongside any other action stands beside the person, and gets pointed at if they are just standing there.
      if (thing && does !== 'hold') { shown.push(tid); const side = at.x < 50 ? 1 : -1; acts.push(['show', tid, thing, Math.max(8, Math.min(92, at.x + side * 22)), 0, b.big ? 'large' : 'medium', at.d]); if (!CAN_ACT[does] && does !== 'walk' && does !== 'shrug' && does !== 'think') acts.push(['point', who, tid]); }
      if (b.label && thing) acts.push(['label', tid, short(b.label, 28)]);
      const prev = beats.length ? beats[beats.length - 1].who : who;
      beats.push({ say: str(b.say), do: acts, who, camera: thing && does !== 'hold' ? who + ',' + tid : who, cut: prev !== who });
    });
    if (f.conclusion && beats.length) beats[beats.length - 1].do.push(['text', 'end', 50, 86, short(f.conclusion, 34)]);
    return beats;
  }
  // A storyboard: shots in the room with people, and shots inside other worlds (a body, a machine), joined by dives and pull-outs.
  function explain(f) {
    const shots = (Array.isArray(f.shots) ? f.shots : []).slice(0, 9), roomShots = shots.filter(x => !x.world || x.world === 'room');
    const roomBeats = people(Object.assign({}, f, { beats: roomShots, conclusion: '' })), beats = []; let ri = 0;
    shots.forEach((sh, i) => {
      if (!sh.world || sh.world === 'room') { const b = roomBeats[ri++]; if (b) beats.push(b); return; }
      const prev = beats[beats.length - 1], spec = { verb: str(sh.verb), a: str(sh.a), b: str(sh.b), label: short(sh.label, 40), into: sh.into === 'dive' || (prev && !prev.world) ? 'dive' : '', out: '' };
      if (spec.into === 'dive' && prev && !prev.world) prev.diveTo = String(prev.camera || '').split(',').pop();
      const next = shots[i + 1]; if (!next || !next.world || next.world === 'room') spec.out = 'pull';
      beats.push({ say: str(sh.say), do: [], world: str(sh.world), shot: spec, camera: 'wide', cut: true, into: spec.into });
    });
    const last = beats[beats.length - 1]; if (f.conclusion && last && !last.world) last.do.push(['text', 'end', 50, 86, short(f.conclusion, 34)]);
    beats.forEach((b, i) => { if (i && beats[i - 1].world && !b.world) b.cut = true; });
    return beats;
  }
  // ---------- Patterns. A model first says what kind of question this is and how it should be shown; the router picks a pattern that is built and approved.
  const PATTERNS = ['inside', 'journey', 'cycle', 'defense', 'cause', 'compare', 'scale', 'growth', 'forces', 'beforeafter', 'steps', 'analogy'];
  const stepsOf = f => (Array.isArray(f.steps) ? f.steps : []).slice(0, 6).map(x => Object.assign({ picture: '', name: '', say: '' }, x));
  const sayOf = (f, steps) => steps.map(x => str(x.say));
  // The everyday moment that opens the story: someone, somewhere, with something.
  const hookBeat = f => { const h = f.hook || {}; if (!h.say) return null; return { who: 'host', does: str(h.does) || 'talk', thing: str(h.thing), say: str(h.say), role: str(h.who) }; };
  const closeBeat = f => { const c = f.close || {}; return c.say ? { who: 'host', does: str(c.does) || 'talk', thing: str(c.thing), say: str(c.say) } : null; };
  const castFor = (f, extra) => { const h = f.hook || {}; return [{ id: 'host', role: h.who && h.who !== 'none' ? str(h.who) : '' }].concat(extra || []); };
  const viaPeople = (f, beats, cast) => people(Object.assign({}, f, { cast, beats: beats.filter(Boolean) }));
  const P = {
    // How it works inside: open on the everyday thing, dive into its world, watch the mechanism, come back out.
    inside(f, steps) { const shots = []; const h = hookBeat(f); if (h) shots.push(Object.assign({ world: 'room' }, h)); steps.forEach(s => shots.push({ world: s.world, verb: s.verb, a: s.a, b: s.b, label: s.name, say: s.say })); const c = closeBeat(f); if (c) shots.push(Object.assign({ world: 'room' }, c)); return explain(Object.assign({}, f, { cast: castFor(f), shots })); },
    // Something passed from hand to hand: each person is one stop on the way.
    journey(f, steps) { const n = Math.max(2, Math.min(4, steps.length)), cast = steps.slice(0, n).map((s, i) => ({ id: 'p' + i, role: str(s.who) })), beats = []; const thing = str(f.thing) || 'envelope'; steps.slice(0, n).forEach((s, i) => { if (i === 0) beats.push({ who: 'p0', does: 'hold', thing, say: s.say, label: s.name }); else beats.push({ who: 'p' + (i - 1), does: 'give', to: 'p' + i, say: s.say, label: s.name }); }); const out = people(Object.assign({}, f, { cast, beats })); out.forEach((b, i) => { b.camera = i === 0 ? 'p0' : 'p' + (i - 1) + ',p' + i; }); return out; },
    // A loop: the steps sit in a ring, a marker travels round, and the last step leads back to the first.
    cycle(f, steps) { const n = Math.max(3, Math.min(6, steps.length)), beats = [], R = 26; const pos = i => { const a = -Math.PI / 2 + i / n * Math.PI * 2; return [Math.round(56 + Math.cos(a) * R), Math.round(46 - Math.sin(a) * 16)]; };
      const first = [['enter', HOST, 10, 'front']]; for (let i = 0; i < n; i++) { const [x, y] = pos(i); first.push(['show', 'c' + i, steps[i].picture, x, Math.max(4, y), 'medium', 'front', 'sign']); }
      steps.slice(0, n).forEach((s, i) => { const acts = i === 0 ? first.slice() : []; acts.push(['grow', 'c' + i], ['label', 'c' + i, short(s.name, 22)]); if (i) acts.push(['shrink', 'c' + (i - 1)], ['arrow', 'ca' + i, Math.round((pos(i - 1)[0] + pos(i)[0]) / 2), Math.max(4, Math.round((pos(i - 1)[1] + pos(i)[1]) / 2)), pos(i)[0] >= pos(i - 1)[0] ? 'right' : 'left', '', .45]); acts.push(i % 2 ? ['act', HOST, 'talk'] : ['point', HOST, 'c' + i]); beats.push({ say: str(s.say), do: acts, camera: 'c' + i + ',' + HOST, cut: i === 0 }); });
      beats.push({ say: str((f.close || {}).say) || '', do: [['shrink', 'c' + (n - 1)], ...Array.from({ length: n }, (_, k) => ['grow', 'c' + k, 'medium']), ['arrow', 'ca0', Math.round((pos(n - 1)[0] + pos(0)[0]) / 2), Math.max(4, Math.round((pos(n - 1)[1] + pos(0)[1]) / 2)), 'right', '', .5], ['text', 'end', 50, 88, short(f.conclusion, 34)]], camera: 'wide', cut: true });
      return beats.filter(b => b.say || b.do.length); },
    // Attack and defence: inside the body when that world is approved, otherwise people acting it out.
    defense(f, steps) { return steps.some(s => s.world) ? P.inside(f, steps) : P.analogy(f, steps); },
    cause(f, steps) { return chain(Object.assign({}, f, { steps, say: sayOf(f, steps).concat(str((f.close || {}).say)) })); },
    compare(f, steps) { const a = steps[0] || {}, b = steps[1] || {}, v = Array.isArray(f.values) ? f.values : []; return compare(Object.assign({}, f, { a: { picture: a.picture, name: a.name, note: a.note, idea: a.idea }, b: { picture: b.picture, name: b.name, note: b.note, idea: b.idea }, test: v.length >= 2 ? 'bars' : 'drop', a_value: v[0], b_value: v[1], say: [str((f.hook || {}).say) || str(a.say), str(a.say), str(b.say), str((steps[2] || {}).say) || '', str((f.close || {}).say)] })); },
    // Sizes, smallest first: each new thing arrives big, and everything before it shrinks to its true share and steps aside, so they are always seen together.
    scale(f, steps) { const n = Math.max(2, Math.min(5, steps.length)), v = Array.isArray(f.values) ? f.values.map(Number) : [], beats = [], big = 1.9;
      const rel = (k, i) => v[k] > 0 && v[i] > 0 ? Math.max(.12, Math.min(1, v[k] / v[i])) : Math.pow(.35, i - k);
      steps.slice(0, n).forEach((s, i) => { const acts = i === 0 ? [['enter', HOST, 10, 'front']] : [];
        for (let k = 0; k < i; k++) acts.push(['grow', 's' + k, +(big * rel(k, i)).toFixed(2)], ['move', 's' + k, 40 - (i - 1 - k) * 9, 18]);
        acts.push(['show', 's' + i, s.picture, 64, 18, big, 'middle', 'sign'], ['label', 's' + i, short(s.name, 22)]);
        acts.push(i % 2 ? ['act', HOST, 'talk'] : ['point', HOST, 's' + i]);
        beats.push({ say: str(s.say), do: acts, camera: i ? 's' + (i - 1) + ',s' + i : 's0,' + HOST }); });
      beats.push({ say: str((f.close || {}).say), do: [['act', HOST, 'talk'], ['text', 'end', 50, 88, short(f.conclusion, 34)]], camera: 'wide' });
      return beats.filter(b => b.say || b.do.length); },
    // Growth: a bar for each step, each one taller, so the change is something you can see.
    growth(f, steps) { const v = Array.isArray(f.values) && f.values.length ? f.values : steps.map((_, i) => 20 + i * 18), max = Math.max(...v.map(x => +x || 0), 1), n = Math.min(5, steps.length), beats = []; steps.slice(0, n).forEach((s, i) => { const acts = i === 0 ? [['enter', HOST, 10, 'front']] : []; acts.push(['bar', 'g' + i, 30 + i * 13, Math.max(4, Math.round((+v[i] || 0) / max * 92)), short(s.name, 14)]); acts.push(i % 2 ? ['act', HOST, 'talk'] : ['think', HOST]); beats.push({ say: str(s.say), do: acts, camera: i === n - 1 ? 'wide' : undefined }); }); beats.push({ say: str((f.close || {}).say), do: [['walk', HOST, 88, 'front'], ['text', 'end', 50, 88, short(f.conclusion, 34)]], camera: 'wide' }); return beats.filter(b => b.say || b.do.length); },
    forces(f, steps) { const sub = steps[0] || {}; return forces(Object.assign({}, f, { subject: sub.picture, forces: steps.slice(1, 5).map(s => ({ dir: s.dir || 'up', name: s.name })), say: [str(sub.say)].concat(steps.slice(1, 5).map(s => str(s.say)), str((f.close || {}).say)) })); },
    // Before and after: one thing, changed, with someone reacting to the difference.
    beforeafter(f, steps) { const a = steps[0] || {}, b = steps[1] || {}; return [{ say: str(a.say), do: [['enter', HOST, 18, 'front'], ['show', 'ba', a.picture, 58, 20, 'large', 'middle'], ['label', 'ba', 'Before: ' + short(a.name, 18)], ['point', HOST, 'ba']], camera: 'ba,' + HOST }, { say: str(b.say), do: [['morph', 'ba', b.picture], ['label', 'ba', 'After: ' + short(b.name, 19)], ['act', HOST, 'reach']], camera: 'ba', cut: true }, { say: str((f.close || {}).say), do: [['act', HOST, 'talk'], ['text', 'end', 50, 88, short(f.conclusion, 34)]], camera: 'wide' }].filter(x => x.say || x.do.length); },
    // Step by step: people doing each step with the right things in their hands.
    steps(f, steps) { const beats = [hookBeat(f)].concat(steps.map(s => ({ who: 'host', does: str(s.does) || 'hold', thing: s.picture, say: s.say, label: s.name })), closeBeat(f)); return viaPeople(f, beats, castFor(f)); },
    // People acting the idea out. The opening card says what stands for what.
    analogy(f, steps) { const an = f.analogy || {}, cast = Array.isArray(an.cast) && an.cast.length ? an.cast.slice(0, 4) : [{ id: 'host' }], beats = people(Object.assign({}, f, { cast, beats: (Array.isArray(an.beats) ? an.beats : steps.map(s => ({ who: cast[0].id, does: s.does || 'talk', thing: s.picture, say: s.say, label: s.name }))).slice(0, 7) })); if (an.says && beats[0]) { beats[0].do.push(['text', 'card', 50, 82, short(an.says, 44)]); if (beats[2]) beats[2].do.push(['hide', 'card']); } return beats; }
  };
  // The router. It reads how the model wants this shown and picks something that exists; anything it had to change is written down.
  function plan(f) {
    const notes = [], steps = stepsOf(f), W = root.SceneWorlds; let kind = PATTERNS.includes(f.kind) ? f.kind : 'cause';
    const worldOK = steps.filter(s => s.world).every(s => W && W.approved(s.world)) && steps.some(s => s.world);
    if ((kind === 'inside' || kind === 'defense') && !worldOK) { const has = f.analogy && Array.isArray(f.analogy.beats) && f.analogy.beats.length; const to = has && f.audience !== 'expert' ? 'analogy' : 'cause'; notes.push(`no approved world for "${kind}", shown as ${to}`); kind = to; steps.forEach(s => { delete s.world; }); }
    if (f.show === 'analogy' && f.analogy && Array.isArray(f.analogy.beats) && f.analogy.beats.length && kind !== 'analogy' && f.audience !== 'expert') { notes.push('shown as people acting it out, as asked'); kind = 'analogy'; }
    if (f.accurate && f.audience === 'expert' && kind === 'analogy') { notes.push('experts get the real mechanism, not an analogy'); kind = steps.some(s => s.world) && worldOK ? 'inside' : 'cause'; }
    const beats = P[kind](f, steps);
    const key = +f.key; if (key >= 0 && beats[key + (hookBeat(f) ? 1 : 0)]) beats[key + (hookBeat(f) ? 1 : 0)].key = true;
    return { beats, kind, notes };
  }
  const SHAPES = { compare, forces, chain, people, explain, plan: f => { const r = plan(f); plan.last = r; return r.beats; } };

  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function picker(seed) { let x = hash(String(seed)) || 1; return arr => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return arr[x % arr.length]; }; }
  const GROUNDS = ['teal', 'ochre', 'navy', 'coral', 'slate', 'plum', 'green'];
  const LOOKS = ['suit', 'dress', 'sweater', 'shirt', 'skirt', 'coat'];
  const SLOTS = ['far-left', 'left', 'center', 'right', 'far-right'];

  // The theme button: new colour, clothes and decoration, from a number. No model, no waiting.
  function vary(script, seed) {
    if (!seed) return script;
    const pick = picker(seed), out = JSON.parse(JSON.stringify(script));
    out.seed = String(seed);
    out.ground = pick(GROUNDS);
    (out.beats || []).forEach(b => (b.do || []).forEach(a => { if (a[0] === 'enter') { a[4] = undefined; a.length = 4; } }));
    (out.beats || []).forEach(b => { if (b.ground) b.ground = out.ground; });
    // New furnishings, drawn from the kind of place the scene is, not picked piece by piece.
    const O = root.SceneObjects, pictures = [];
    (out.beats || []).forEach(b => (b.do || []).forEach(a => { if (a[0] === 'show' && a[7] !== 'idea') pictures.push(a[2]); }));
    const outdoor = pictures.some(p => (O.INFO[p] || [])[2] === 'out' && p !== 'tree') || out.set === 'outside' || out.set === 'street' || (O.PLACES[out.set] && O.PLACES[out.set].base === 'street');
    const hint = O.placeFor(pictures), namedIn = O.PLACES[out.set] && out.place !== null ? out.set : null;
    const place = namedIn || (hint && O.PLACES[hint].base === (outdoor ? 'street' : 'room') ? hint : pick(outdoor ? ['street', 'park', 'city', 'farm'] : ['living', 'office', 'classroom', 'kitchen', 'bedroom', 'cafe']));
    out.set = place; out.decor = O.layout(place, pick); out.furnished = true;
    return out;
  }

  function toScript(form) {
    const shape = SHAPES[form.story], problems = [];
    if (!shape) problems.push('No story shape called ' + form.story);
    const pick = picker(str(form.title) + str(form.story));
    form = Object.assign({}, form, { clothes: undefined });
    const script = { title: str(form.title), answer: str(form.answer), set: form.set || form.place || 'room', plan: form.story === 'plan' ? { kind: form.kind, show: form.show, audience: form.audience } : undefined, ground: pick(GROUNDS), beats: shape ? shape(form).filter(b => b.say || (b.do || []).length) : [] };
    if (shape && Array.isArray(form.say)) {
      const used = script.beats.filter(b => b.say).length;
      if (form.say.length > used) problems.push(form.say.length - used + ' spoken line(s) were not used');
      const empty = script.beats.filter(b => !b.say).length;
      if (empty) problems.push(empty + ' beat(s) had no line');
    }
    if (form.story === 'plan' && SHAPES.plan && plan.last) { script.plan = Object.assign(script.plan || {}, { used: plan.last.kind, notes: plan.last.notes }); }
    script.problems = problems;
    return script;
  }
  root.SceneStory = { toScript, vary, SHAPES: Object.keys(SHAPES), SLOTS, PATTERNS };
})(typeof window !== 'undefined' ? window : globalThis);
