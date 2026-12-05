/* The world's rules, checked before anything is shown. Each rule finds a kind of mistake and fixes it in the script, then the scene is built again.
   Rules are general: they never know which scene they are fixing. Afterwards the scene gets a grade, and a scene below the bar is not shown. Pure logic, no drawing. */
(function (root) {
  const K = () => root.SceneKit, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const DEPTH = { front: .1, middle: .45, back: .85 };
  // Close words for pictures the library doesn't have.
  const SAME = { virus: 'atom', bacteria: 'atom', germ: 'atom', cell: 'atom', molecule: 'atom', protein: 'atom', dna: 'atom', money: 'coin', dollar: 'coin', cash: 'moneybag', savings: 'piggybank', idea: 'lightbulb', brain: 'lightbulb', time: 'clock', watch: 'clock', letter: 'envelope', mail: 'envelope', email: 'envelope', message: 'envelope', paper: 'document', report: 'document', chart: 'barchart', graph: 'barchart', food: 'plate', meal: 'plate', lunch: 'plate', dinner: 'plate', coffee: 'cup', tea: 'cup', drink: 'can', soda: 'can', medicine: 'pill', vaccine: 'syringe', doctor: 'stethoscope', home: 'house', building: 'tower', office: 'tower', store: 'shop', factory: 'factory', energy: 'bolt', electricity: 'bolt', power: 'bolt', heat: 'flame', fire: 'flame', cold: 'snowflake', ice: 'ice', rain: 'raincloud', weather: 'cloud', sound: 'wave', music: 'speaker', internet: 'router', wifi: 'router', network: 'router', computer: 'computer', pc: 'computer', robot: 'gear', machine: 'gear', engine: 'gear', oil: 'bottle', fuel: 'gaspump', gas: 'gaspump', key: 'key', security: 'lock', protection: 'shield', immunity: 'shield', memory: 'book', knowledge: 'book', law: 'document', vote: 'document', person: 'box', car: 'car', truck: 'truck', ship: 'boat', train: 'train', plant: 'pottedplant', tree: 'tree', sun: 'sun', moon: 'moon', star: 'star' };
  const doActs = script => { const out = []; (script.beats || []).forEach((b, bi) => (b.do || []).forEach((a, ai) => { if (Array.isArray(a)) out.push({ a, b, bi, ai }); })); return out; };
  const showOf = (script, id) => doActs(script).find(x => x.a[0] === 'show' && x.a[1] === id);
  const firstPerson = script => { const e = doActs(script).find(x => x.a[0] === 'enter'); return e && e.a[1]; };
  const propsAt = (tl, t) => { const out = []; for (const id of tl.order) { const e = tl.ents[id]; if (e.type !== 'prop') continue; const s = tl.stateOf(e, t); if (!s || s.held || !(s.op > .3)) continue; const k = K(), w = root.SceneObjects.baseOf(s, .6) * s.size; out.push({ id, e, s, x: s.x, y: s.y, w, d: s.d === undefined ? .35 : s.d, floor: s.y < .05 }); } return out; };
  const RULES = [
    // Solid things can't pass through each other: someone walking doesn't step over a thing on the floor.
    { id: 'walk-through', find(tl, script) { const found = [], seen = new Set(); for (let t = .2; t < tl.end; t += .2) for (const id of tl.order) { const e = tl.ents[id]; if (e.type !== 'person') continue; const a = tl.stateOf(e, t), b = tl.stateOf(e, t - .2); if (!a || !b || Math.abs(a.pose.root[0] - b.pose.root[0]) < .03) continue; const px = a.pose.root[0], pd = a.pose.root[2]; for (const p of propsAt(tl, t)) { if (!p.floor || e.seat || p.e.seat || p.id.startsWith('stand_') || seen.has(p.id) || p.w > 1.6) continue; if (Math.abs(p.x - px) < .32 && Math.abs(p.d - pd) < .18) { seen.add(p.id); found.push({ prop: p.id, pd, msg: id + ' walked through ' + p.id }); } } } return found; },
      fix(script, f) { const s = showOf(script, f.prop); if (!s) return false; s.a[6] = f.pd < .5 ? 'back' : 'front'; return true; } },
    // Two things on the floor don't stand inside each other.
    { id: 'overlap', find(tl) { const found = [], seen = new Set(); tl.beats.forEach(b => { const ps = propsAt(tl, Math.min(tl.end, b.t1 - .05)).filter(p => p.floor && !p.e.seat && !p.id.startsWith('stand_')); for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) { const A = ps[i], B = ps[j], k = [A.id, B.id].sort().join('|'); if (seen.has(k) || Math.abs(A.d - B.d) > .2) continue; if (Math.abs(A.x - B.x) < (A.w + B.w) * .42) { seen.add(k); found.push({ move: B.id, by: Math.sign(B.x - A.x || 1) * (A.w + B.w) * .5, msg: A.id + ' and ' + B.id + ' overlapped' }); } } }); return found; },
      fix(script, f) { const s = showOf(script, f.move); if (!s) return false; s.a[3] = clamp(Math.round(+s.a[3] + f.by / K().STAGE_W * 100), 8, 92); return true; } },
    // Nothing falls off the edge of the picture or out of the top.
    { id: 'fit-stage', find(tl) { const found = []; for (const id of tl.order) { const e = tl.ents[id]; if (e.type !== 'prop' || e.seat) continue; const s = e.last; if (!s) continue; const k = K(), w = root.SceneObjects.baseOf(s, .6) * s.size; if (s.x < w * .3 || s.x > k.STAGE_W - w * .3) found.push({ prop: id, msg: id + ' was at the edge of the stage' }); if (s.y + w > k.STAGE_H) found.push({ prop: id, tall: true, msg: id + ' went above the picture' }); } return found; },
      fix(script, f) { const s = showOf(script, f.prop); if (!s) return false; if (f.tall) { s.a[5] = s.a[5] === 'large' ? 'medium' : 'small'; s.a[4] = Math.max(0, (+s.a[4] || 0) - 10); } else s.a[3] = clamp(+s.a[3], 12, 88); return true; } },
    // People don't do the same thing three times running.
    { id: 'repeat', find(tl, script) { const found = []; const byWho = {}; (script.beats || []).forEach((b, bi) => (b.do || []).forEach((a, ai) => { if (!Array.isArray(a)) return; const kind = a[0] === 'act' ? 'act:' + a[2] : a[0]; if (!['point', 'act:talk', 'act:reach', 'think', 'shrug'].includes(kind)) return; const who = a[1], h = byWho[who] = byWho[who] || []; h.push({ kind, bi, ai }); if (h.length >= 3 && h.slice(-3).every(x => x.kind === kind)) found.push({ bi, ai, kind, msg: who + ' did ' + kind.replace('act:', '') + ' three times running' }); })); return found; },
      fix(script, f) { const a = script.beats[f.bi].do[f.ai], alt = { point: ['think'], 'act:talk': ['shrug'], 'act:reach': ['act', 'talk'], think: ['act', 'talk'], shrug: ['think'] }[f.kind]; if (!alt) return false; script.beats[f.bi].do[f.ai] = alt[0] === 'act' ? ['act', a[1], alt[1]] : [alt[0], a[1]]; return true; } },
    // A beat where nothing at all happens gets a small gesture from whoever is on stage.
    { id: 'empty-beat', find(tl, script) { return (script.beats || []).map((b, bi) => ({ b, bi })).filter(x => x.bi > 0 && !x.b.world && !(x.b.do || []).length).map(x => ({ bi: x.bi, msg: 'beat ' + (x.bi + 1) + ' had nothing happening' })); },
      fix(script, f) { const p = firstPerson(script); if (!p) return false; script.beats[f.bi].do = [['act', p, 'talk']]; return true; } },
    // A picture the library doesn't have is swapped for the nearest one it does.
    { id: 'picture', find(tl, script) { const k = K(); return doActs(script).filter(x => (x.a[0] === 'show' && !k.ICONS[x.a[2]]) || (x.a[0] === 'morph' && !k.ICONS[x.a[2]])).map(x => { const want = String(x.a[2] || '').toLowerCase(), w = want.replace(/s$/, ''); return { x, to: SAME[want] || SAME[w] || (k.ICONS[w] ? w : null), msg: 'no picture called ' + want }; }).filter(f => f.to); },
      fix(script, f) { f.x.a[2] = f.to; return true; } },
    // The camera never sits still for long: a beat that would, gets its own shot.
    { id: 'still-camera', find(tl) { const cam = root.SceneCamera && root.PaperKit && root.PaperKit.proj ? root.SceneCamera.direct(tl, root.PaperKit.proj, K().scaleAt, K().ICONS) : null; if (!cam) return []; let still = 0, prev = cam.at(0); for (let t = .1; t < tl.end; t += .1) { const c = cam.at(t), d = Math.hypot(c.x - prev.x, c.y - prev.y) / c.w + Math.abs(Math.log(c.w / prev.w)); const inWorld = tl.beats.some(b => b.world && t >= b.t0 && t < b.t1); still = d < .0015 && !inWorld ? still + .1 : 0; prev = c; if (still > 5) { let bi = 0; tl.beats.forEach((b, i) => { if (t >= b.t0) bi = i; }); return [{ bi, msg: 'camera stayed still for 5 s in beat ' + (bi + 1) }]; } } return []; },
      fix(script, f) { const b = script.beats[f.bi]; if (!b || b.cut) return false; b.cut = true; b.camera = b.camera === 'wide' ? undefined : 'wide'; return true; } }
  ];
  // The automatic half of the grade. Taste is left to people; these are the things a viewer would laugh at.
  function grade(tl, found, script) {
    const marks = [], k = K(); let score = 100;
    const fails = found.filter(f => f.level === 'fail'), misses = found.filter(f => f.level === 'miss'), warns = found.filter(f => f.level === 'warn');
    if (fails.length) { score -= 20 * fails.length; marks.push(fails.length + ' broken: ' + fails.map(f => f.msg).slice(0, 2).join('; ')); }
    if (misses.length) { score -= 6 * misses.length; marks.push(misses.length + ' pictures shown as plain cards'); }
    if (warns.length) { score -= 3 * warns.length; marks.push(warns.length + ' small warnings'); }
    const left = RULES.filter(r => r.id === 'walk-through' || r.id === 'overlap').reduce((n, r) => n + r.find(tl, script).length, 0); if (left) { score -= 8 * left; marks.push(left + ' collisions left'); }
    const acts = doActs(script), total = acts.length || 1, points = acts.filter(x => x.a[0] === 'point').length; if (points / total > .3) { score -= 8; marks.push('mostly pointing'); }
    const kinds = new Set(acts.map(x => x.a[0] === 'act' ? x.a[2] : x.a[0])); if (kinds.size < 4) { score -= 8; marks.push('little variety in what happens'); }
    if (tl.end > 60) { score -= 10; marks.push('longer than a minute'); }
    // Steps that all show the same picture look like nothing is changing, whatever the narration says.
    { const pics = acts.filter(x => (x.a[0] === 'show' || x.a[0] === 'morph') && !String(x.a[1]).startsWith('stand_')).map(x => x.a[2]); const kinds = new Set(pics); if (pics.length >= 3 && kinds.size / pics.length < .5) { score -= 12; marks.push('the pictures barely change (' + kinds.size + ' kinds for ' + pics.length + ' steps)'); } }
    // Worlds say what they can show. Asking for something they can't is marked, not faked.
    const W = root.SceneWorlds; if (W) (script.beats || []).forEach(b => { if (!b.world) return; const can = W.can(b.world); if (!can) { score -= 40; marks.push(W.WORLDS[b.world] ? b.world + ' world is not approved yet' : 'no world called ' + b.world); return; } for (const n of [b.shot && b.shot.a, b.shot && b.shot.b]) if (n && !W.kindOf(b.world, n)) { score -= 5; marks.push(b.world + ' cannot show ' + n); } if (b.shot && b.shot.verb && !can.verbs.includes(String(b.shot.verb).toLowerCase())) { score -= 4; marks.push(b.world + ' cannot ' + b.shot.verb); } });
    // The same world shot twice running shows nothing new, however different the narration is.
    let same = 0; (script.beats || []).forEach((b, i) => { const p = (script.beats || [])[i - 1]; if (b.world && p && p.world === b.world && JSON.stringify(Object.assign({}, b.shot, { label: '', into: '', out: '' })) === JSON.stringify(Object.assign({}, p.shot, { label: '', into: '', out: '' }))) same++; }); if (same) { score -= 10 * same; marks.push(same + ' world shots repeat the one before'); }
    const scales = new Set((script.beats || []).map(b => b.world || 'room')); if (scales.size > 1) marks.push(scales.size + ' worlds');
    // Long dead moments are what make people look away.
    const cam = root.SceneCamera && root.PaperKit && root.PaperKit.proj ? root.SceneCamera.direct(tl, root.PaperKit.proj, k.scaleAt, k.ICONS) : null;
    if (cam) { let still = 0, longest = 0, prev = cam.at(0); for (let t = .1; t < tl.end; t += .1) { const c = cam.at(t), d = Math.hypot(c.x - prev.x, c.y - prev.y) / c.w + Math.abs(Math.log(c.w / prev.w)); const inWorld = tl.beats.some(b => b.world && t >= b.t0 && t < b.t1); still = d < .0015 && !inWorld ? still + .1 : 0; longest = Math.max(longest, still); prev = c; } if (longest > 6) { score -= 15; marks.push('camera dead still for ' + longest.toFixed(1) + ' s'); } else if (longest > 4.5) { score -= 6; marks.push('camera still for ' + longest.toFixed(1) + ' s'); } }
    // A beat with no new picture and no movement is a held breath; two in a row is a stall.
    let stall = 0, worst = 0; (script.beats || []).forEach(b => { const busy = !!b.world || (b.do || []).some(a => Array.isArray(a) && ['show', 'morph', 'walk', 'enter', 'act', 'drop', 'rise', 'move', 'grow', 'hold', 'bar', 'arrow'].includes(a[0])); stall = busy ? 0 : stall + 1; worst = Math.max(worst, stall); }); if (worst >= 2) { score -= 10; marks.push(worst + ' beats in a row with nothing new'); }
    // What the narrator says (kit_narration.js): stock phrases, units that don't fit, lines too long for a beat. Each line's note
    // goes back to the AI to fix; the grade takes off only a little, since the pictures can still be right.
    const said = root.SceneNarration ? root.SceneNarration.ofScript(script, tl) : [], count = kind => said.filter(n => n.kind === kind).length;
    if (said.length) {
      const phrases = count('phrase'), units = count('unit'), long = count('long');
      if (phrases) marks.push(phrases + ' stock phrases in the narration');
      if (units) marks.push(units + ' units in the narration that don\'t fit');
      if (long) marks.push(long + ' spoken lines too long for one beat');
      score -= Math.min(8, 2 * phrases + 3 * units + 2 * long);
    }
    score = Math.max(0, Math.round(score));
    return { score, show: score >= 70 && !fails.length, marks, notes: said.map(n => n.msg) };
  }
  function run(script0, voice) {
    let script = JSON.parse(JSON.stringify(script0)); const repairs = [];
    for (let pass = 0; pass < 4; pass++) {
      const tl = K().compile(script, voice); let fixed = 0;
      for (const rule of RULES) { for (const f of rule.find(tl, script)) if (rule.fix(script, f)) { repairs.push({ rule: rule.id, what: f.msg }); fixed++; } if (fixed) break; }
      if (!fixed) break;
    }
    const tl = K().compile(script, voice), found = K().rehearse(tl);
    return { script, tl, found, repairs, grade: grade(tl, found, script) };
  }
  root.SceneRepair = { run, RULES, SAME };
})(typeof window !== 'undefined' ? window : globalThis);
