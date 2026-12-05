/* The general kit: a small simulated world. A script names what happens; walking, falling and timing are solved here.
   No drawing in this file, so a script can be rehearsed and checked in milliseconds with nobody watching. */
(function (root) {
  const Rig = root.SceneRig;
  const STAGE_W = 8, STAGE_H = 3.2;
  const X = x => x / 100 * STAGE_W, Y = y => y / 100 * STAGE_H;
  const ease = t => t * t * (3 - 2 * t), c01 = x => Math.max(0, Math.min(1, x)), mix = (a, b, t) => a + (b - a) * t;
  // Arms going from one pose to another: each arm eases on its own (armWL, armWR), so one arm can come off the clip
  // while the other is already aiming, and an arm only takes a new aim as its weight comes up.
  const armOf = Rig.armOf;
  function blendArms(a, b, t) {
    const wL = mix(armOf(a, 'L'), armOf(b, 'L'), t), wR = mix(armOf(a, 'R'), armOf(b, 'R'), t);
    // Fingers close as soon as a hand starts to hold, and open halfway through letting go.
    const grip = b.grip && b.grip === a.grip ? b.grip : b.grip && !a.grip ? b.grip : t > .5 ? b.grip : a.grip;
    const aim = (k, s) => { const x = a[k] || [4, 9, 12], y = b[k] || [4, 9, 12]; return armOf(a, s) && armOf(b, s) ? x.map((v, i) => mix(v, y[i], t)) : armOf(b, s) ? y : x; };
    return wL || wR ? { armW: Math.max(wL, wR), armSide: 'B', armWL: wL, armWR: wR, aL: aim('aL', 'L'), aR: aim('aR', 'R'), grip } : { armW: 0, armWL: undefined, armWR: undefined, grip };
  }
  const easeIO = u => u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2, wrapDeg = d => ((d % 360) + 540) % 360 - 180;
  // size in metres, and how much air slows it: 0 = not at all
  const ICONS = {
    chair: [1, 0], computer: [.75, 0], laptop: [.5, 0], tv: [1, 0], sofa: [1.5, 0], table: [1.3, 0], desk: [1.4, 0], fridge: [1.1, 0], stove: [1, 0], radiator: [.75, 0], floorlamp: [1, 0], bike: [1.3, 0], bus: [2.1, 0], truck: [2, 0], window: [1, 0], picture: [.6, 0], shelf: [1.2, 0], coatstand: [1, 0], bin: [.5, 0], rug: [1.2, 0], plant: [1.2, 0], ball: [.36, 0], box: [.44, 0], feather: [.5, 1], book: [.5, .1], cup: [.5, 0], flask: [.7, 0], ice: [.5, 0], water: [.5, 0], lamp: [1, 0], plane: [1.3, 0], tree: [1.8, 0], sun: [.9, 1], cloud: [1, 1],
    bolt: [1, 0], coin: [.4, 0], heart: [.5, .1], car: [1.3, 0], phone: [.5, 0], headphones: [.6, 0], wave: [.9, 1], house: [1.5, 0], magnet: [.6, 0], rocket: [1.1, 0], clock: [.6, 0], speaker: [.7, 0], battery: [.6, 0], gear: [.6, 0], ear: [.5, 0], leaf: [.4, 1], moon: [.7, 1], star: [.3, 1], key: [.4, 0], door: [1.9, 0]
  };
  const O = root.SceneObjects;
  Object.keys(O.INFO).forEach(n => { ICONS[n] = O.INFO[n].slice(0, 2); });
  const SETS = ['room', 'lab', 'outside', 'street', 'cabin', 'theater', 'blank'];
  const GROUNDS = ['teal', 'ochre', 'navy', 'coral', 'slate', 'plum', 'green'];
  const MOVES = ['give', 'present', 'shrink', 'dress', 'show', 'hide', 'enter', 'walk', 'exit', 'point', 'rest', 'think', 'shrug', 'hold', 'put', 'drop', 'rise', 'move', 'grow', 'morph', 'label', 'arrow', 'bar', 'text', 'shake', 'act'];
  // Real human movement a script can ask for by name. [clip to play once, clip to stay in afterwards]
  const ACTS = { type: ['Sitting_Enter', 'Sitting_Idle_Loop'], talk: [null, 'Idle_Talking_Loop'], reach: ['Interact', null], pickup: ['PickUp_Table', null], sit: ['Sitting_Enter', 'Sitting_Idle_Loop'], chat: ['Sitting_Enter', 'Sitting_Talking_Loop'], standup: ['Sitting_Exit', null], dance: [null, 'Dance_Loop'], crouch: [null, 'Crouch_Idle_Loop'], fix: [null, 'Fixing_Kneeling'], push: [null, 'Push_Loop'] };
  const clips = () => root.SceneKit && root.SceneKit.useMotion !== false ? (root.SceneMotion || null) : null;
  const clipLen = name => { const m = root.SceneMotion && root.SceneMotion[name]; return m ? m.n / m.fps : 1; };
  const SIZE_WORDS = { small: .7, medium: 1.1, large: 1.7 };
  // A size is a word. Anything else is pulled back into range, so one bad number can't fill the screen.
  // Bodies have weight and attention. After a scene is built, every person's facing follows where the script wants it
  // at human speed (no faster than about 300 degrees a second, easing in and out, a touch of overshoot), the feet step
  // whenever the body turns quickly, and the head turns towards whatever matters: the person acting, someone who just
  // came in, or the thing being pointed at or handed over.
  function attend(tl, script) {
    const DT = 1 / 30, n = Math.ceil(tl.end / DT) + 2, raw = tl.stateOf, people = Object.values(tl.ents).filter(e => e.type === 'person'), ZS = 3.2; // depth grows away from the camera, while a body facing +z faces the camera
    const wrap = d => ((d % 360) + 540) % 360 - 180, follow = (target, max, acc, gain) => { const out = new Float32Array(target.length); let y = null, v = 0; for (let i = 0; i < target.length; i++) { const r = target[i]; if (Number.isNaN(r)) { out[i] = y === null ? 0 : y; continue; } if (y === null) { y = r; v = 0; } const want = Math.max(-max, Math.min(max, wrap(r - y) * gain)); v += Math.max(-acc * DT, Math.min(acc * DT, want - v)); y += v * DT; out[i] = y; } return out; };
    const firstAt = {}; people.forEach(e => { firstAt[e.id] = e.segs.length ? e.segs[0].t0 : 0; });
    const beatAt = t => { let b = null; for (const x of tl.beats || []) if (t >= x.t0) b = x; return b; };
    const posOf = (id, t) => { const e = tl.ents[id]; if (!e) return null; const s = raw(e, t); if (!s) return null; if (s.pose) return [s.pose.root[0], s.pose.root[2]]; if (s.op !== undefined && s.op < .3) return null; return [s.x, s.d === undefined ? .35 : s.d]; };
    const ids = new Set(people.map(e => e.id));
    // Who matters in each beat: the first person it moves, and what they point at, hold out or hand over.
    const focus = (tl.beats || []).map(b => { const acts = ((script.beats || [])[b.idx] || {}).do || []; let doer = null, thing = null, to = null, talk = false; for (const a of acts) { if (!Array.isArray(a) || !ids.has(a[1])) continue; if (!doer) doer = a[1]; if (a[1] !== doer) continue; if (a[0] === 'point' && a[2]) thing = a[2]; if ((a[0] === 'give' || a[0] === 'present') && a[3]) { to = a[3]; thing = a[2]; } if (a[0] === 'hold' && a[2] && !thing) thing = a[2]; if (a[0] === 'act' && /talk|chat|shrug/.test(a[2])) talk = true; } return { doer, thing, to, talk }; });
    tl.look = {};
    people.forEach(e => {
      const yawT = new Float32Array(n), lookT = new Float32Array(n), turning = new Float32Array(n);
      for (let i = 0; i < n; i++) { const s = raw(e, i * DT); yawT[i] = s && s.pose ? s.pose.yaw : NaN; }
      const yaw = follow(yawT, 300, 1500, 7.5);
      for (let i = 0; i < n; i++) {
        const t = i * DT, s = raw(e, t); lookT[i] = 0; turning[i] = i ? Math.abs(wrap(yaw[i] - yaw[i - 1])) / DT : 0; if (!s || !s.pose) continue;
        const b = beatAt(t), f = b ? focus[b.idx] : null, me = [s.pose.root[0], s.pose.root[2]];
        let tgt = null;
        // Someone just walked in: everyone else glances at them.
        for (const q of people) if (q !== e && t - firstAt[q.id] > .2 && t - firstAt[q.id] < 1.8) tgt = q.id;
        if (!tgt && f) { if (f.doer === e.id) tgt = f.to || f.thing || (f.talk ? (people.find(q => q !== e && posOf(q.id, t)) || {}).id : null); else if (f.doer) tgt = f.doer; }
        const p = tgt ? posOf(tgt, t) : null; if (!p) continue;
        const want = Math.atan2(p[0] - me[0], (me[1] - p[1]) * ZS) * 180 / Math.PI, rel = wrap(want - yaw[i]);
        lookT[i] = Math.abs(rel) > 110 ? 0 : Math.max(-70, Math.min(70, rel));
      }
      const look = follow(lookT, 420, 2600, 9);
      // How much the feet step while turning: grows from nothing as the turn speeds up, and eases in and out (at most
      // 3 a second, speeding up and slowing down gently), even when a walk underneath starts or ends.
      const step = new Float32Array(n); let sv = 0;
      for (let i = 1; i < n; i++) { const s = raw(e, i * DT), L = s && s.pose ? s.pose.layers || [] : [], want = !s || !s.pose || e.dress?.roll || L.some(l => /Walk|Jog|Sitting|Crouch|Kneel/.test(l.name)) ? 0 : Math.max(0, Math.min(.7, (turning[i] - 70) / 250));
        sv += Math.max(-40 * DT, Math.min(40 * DT, Math.max(-3, Math.min(3, (want - step[i - 1]) * 12)) - sv)); step[i] = Math.max(0, step[i - 1] + sv * DT); if (!step[i]) sv = Math.max(0, sv); }
      tl.look[e.id] = { yaw, look, turning, step };
    });
    tl.stateOf = (e, t) => {
      const s = raw(e, t); if (!s || !s.pose || e.type !== 'person' || !tl.look[e.id]) return s;
      const T = tl.look[e.id], f = Math.max(0, Math.min(n - 2, t / DT)), i = Math.floor(f), u = f - i, y = T.yaw[i] + wrap(T.yaw[i + 1] - T.yaw[i]) * u, lk = T.look[i] + (T.look[i + 1] - T.look[i]) * u, st = T.step[i] + (T.step[i + 1] - T.step[i]) * u;
      const p = Object.assign({}, s.pose, { yaw: y, hy: (s.pose.hy || 0) + lk }), L = p.layers || [];
      // Turning on the spot steps the feet; walking, sitting and lying already move them.
      if (st > .002) { p.layers = L.map(l => Object.assign({}, l, { w: l.w * (1 - st) })).concat([{ name: 'Walk_Loop', t: t * 1.3 + (e.personIndex || 0) * .3, w: st }]); }
      return Object.assign({}, s, { pose: p });
    };
  }
  function sizeOf(v, note, bi) {
    if (SIZE_WORDS[v]) return SIZE_WORDS[v];
    if (v === undefined || v === null) return 1;
    const n = +v;
    if (n > 0 && n <= 2.2) return n;
    note('warn', bi, 'Size “' + v + '” is not small, medium or large, used medium');
    return 1.1;
  }
  const clampPan = x => Math.max(-.75, Math.min(.75, ((+x || 4) / STAGE_W) * 2 - 1));
  const scaleAt = d => 1.2 - .58 * d, spreadAt = d => 1 - .28 * d;
  const DEPTH = { front: .1, middle: .45, back: .85 };
  const depthOf = (v, fallback) => DEPTH[v] !== undefined ? DEPTH[v] : (typeof v === 'number' ? c01(v / 100) : fallback);
  const W = root.Wardrobe, LOOKS = W.names(), EVERYDAY = ['suit', 'dress', 'sweater', 'shirt', 'skirt', 'coat'];
  const HEIGHTS = { short: .92, average: 1, tall: 1.08 }, BUILDS = { slim: .9, average: 1, broad: 1.14 };
  const HAIR = W.HAIR, FACES = W.FACES;
  const hashOf = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  // Every person gets a look from a number, so a scene's cast varies without anyone choosing. A script can still ask for any of it.
  // Every body a film's cast uses, noted as each person is dressed, so the page downloads only those bodies.
  const bodies = new Set();
  function dressFor(id, seed, clothes, want) {
    let x = hashOf(id + '|' + seed) || 1; const pick = a => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return a[x % a.length]; };
    const rand = () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
    const gender = want.gender || (clothes === 'cowgirl' || clothes === 'skirt' ? 'f' : null) || ((W.BOTTOMS[clothes] || W.ONEPIECE[clothes] || W.TOPS[clothes] || {}).for) || pick(['m', 'f', 'm', 'f']);
    bodies.add(gender === 'f' ? 'f' : 'm');
    const fit = W.cast(rand, gender, clothes, want);
    return Object.assign(fit, { gender, height: HEIGHTS[want.height] || pick([.95, 1, 1, 1.05, 1.08, .92]), build: BUILDS[want.build] || pick([.92, 1, 1, 1.07, 1.14]), hair: want.hair || pick(HAIR[gender === 'f' ? 'f' : 'm']), face: gender === 'f' ? 'none' : (want.face || pick(FACES)) });
  }
  // People stand turned towards the middle of the room, each with their own way of standing.
  const IDLE = [{ aL: [4, 8, 16], aR: [8, 7, 24], lL: [7, 14, 0], lR: [-3, 2, 0], ht: 2, twist: 4 }, { aL: [28, 10, 116], aR: [3, 8, 12], lL: [-2, 2, 0], lR: [9, 18, 0], ht: -3, twist: -5 }, { aL: [3, 13, 36], aR: [34, 8, 96], lL: [6, 12, 0], lR: [-2, 2, 0], ht: 3, twist: 6 }];
  const restYaw = x => x < STAGE_W / 2 ? 48 : -48;
  const STAND = (x, z, yaw, extra) => Rig.pose(Object.assign({ root: [x, 0.935, z], yaw }, extra || {}));

  function wordAt(say, word, dur) { const i = String(say).toLowerCase().indexOf(String(word).toLowerCase()); return i < 0 ? null : dur * ((i + String(word).length * .5) / say.length); }

  // Parts know where they belong: a tree indoors becomes a pot plant, and vehicles move the whole scene outside.
  const INDOOR_SETS = { room: 1, lab: 1, cabin: 1, theater: 1 };
  const whereOf = p => (O.INFO[p] || [])[2] || 'any', placeOf = p => (O.INFO[p] || [])[3] || 'floor', setOf = n => O.PLACES[n] ? O.PLACES[n].base : n;
  const pct = m => m / STAGE_H * 100;
  // Which set the film is in: the one its form names, unless what it shows says otherwise. Changes out; returns the place.
  function chooseSet(out, pictures) {
    // Words like kitchen or office name a place. A place is a base set plus a way of furnishing it.
    let place = O.PLACES[out.set] ? out.set : null;
    out.set = setOf(out.set);
    (out.beats || []).forEach(b => { if (b.set) b.set = setOf(b.set); });
    // Furniture needs a room; a wall clock or a speaker can be shown anywhere. A door can be a front door.
    const hasOut = pictures.some(p => whereOf(p) === 'out' && p !== 'tree'), hasFurniture = pictures.some(p => whereOf(p) === 'in' && placeOf(p) === 'floor' && p !== 'plant' && p !== 'door');
    const firstOut = (out.beats || []).findIndex(b => (b.do || []).some(a => Array.isArray(a) && a[0] === 'show' && a[7] !== 'idea' && whereOf(a[2]) === 'out' && a[2] !== 'tree'));
    // A story can start inside and finish outside: the set changes at the beat where the outdoor thing appears.
    if (INDOOR_SETS[out.set] && hasOut && firstOut > 0) { (out.beats || []).forEach((b, i) => { if (i >= firstOut) b.set = 'street'; }); out.leavesFor = 'street'; }
    else if (INDOOR_SETS[out.set] && hasOut) { out.set = 'street'; if (place && O.PLACES[place].base !== 'street') place = null; }
    // An outdoor set stays outdoors unless the film shows furniture and nothing that belongs outside.
    if ((out.set === 'outside' || out.set === 'street') && hasFurniture && !hasOut) { out.set = 'room'; if (place && O.PLACES[place].base !== 'room') place = null; }
    return place;
  }
  // The pictures that are things in the place. An idea is on a card, not in the place, so it never decides where the film is:
  // a moon standing for sleep doesn't take a bedroom outdoors.
  const picturesOf = script => { const pictures = [], ideas = new Set(); (script.beats || []).forEach(b => (b.do || []).forEach(a => { if (!Array.isArray(a)) return; if (a[0] === 'show') { if (a[7] === 'idea') ideas.add(a[1]); else ideas.delete(a[1]); } if ((a[0] === 'show' || a[0] === 'morph') && !ideas.has(a[1])) pictures.push(a[2]); })); return pictures; };
  // The set of each beat, decided the way the film will decide it, so a story shape can stage outdoor beats differently.
  function setsFor(script) {
    const out = JSON.parse(JSON.stringify(script)); chooseSet(out, picturesOf(out));
    let set = out.set; return (out.beats || []).map(b => (set = b.set || set));
  }
  function settle(script) {
    const out = JSON.parse(JSON.stringify(script)), pictures = picturesOf(out);
    let place = chooseSet(out, pictures);
    if (!out.furnished) {
      let x = hashOf(String(out.seed || out.title || 'scene')) || 1;
      const pick = a => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return a[x % a.length]; };
      const fromPictures = O.placeFor(pictures), fits = n => n && O.PLACES[n].base === out.set;
      if (!place) place = fits(fromPictures) ? fromPictures : out.set === 'room' ? pick(['living', 'office', 'classroom', 'kitchen']) : out.set === 'street' ? pick(['street', 'park']) : null;
      out.decor = place ? O.layout(place, pick) : [];
      if (out.leavesFor) out.decorOut = O.layout('street', pick);
    }
    out.place = place;
    // Things that start in someone's hand (held in the beat they're shown in) aren't set down anywhere first.
    const heldIds = new Set(); (out.beats || []).forEach(b => { const shown = new Set((b.do || []).filter(a => Array.isArray(a) && a[0] === 'show').map(a => a[1])); (b.do || []).forEach(a => { if (Array.isArray(a) && a[0] === 'hold' && shown.has(a[2])) heldIds.add(a[2]); }); });
    const added = [], hideFor = {};
    let set = out.set;
    (out.beats || []).forEach(b => {
      if (b.set) set = b.set;
      const extra = [];
      (b.do || []).forEach(a => {
        if (!Array.isArray(a)) return;
        if (a[0] === 'show' && a[2] === 'tree' && INDOOR_SETS[set]) a[2] = 'plant';
        if (a[0] === 'show' && a[2] === 'plant' && (set === 'outside' || set === 'street')) a[2] = 'tree';
        if (a[0] !== 'show' || +a[4] > 0 || heldIds.has(a[1])) return;
        // Nothing small sits on the floor, and nothing that hangs stands on it. Large things are the subject, so they float like a sign.
        const how = placeOf(a[2]), large = a[5] === 'large';
        if (how === 'wall' || how === 'up') { a[4] = 40; if (how === 'wall' && !large) a[6] = 'back'; }
        else if (how === 'top' && large) a[4] = 22;
        else if (how === 'top') {
          const scripted = pictures.includes('table') || pictures.includes('desk');
          a[5] = O.HOLDS[a[2]] || O.INFO[a[2]][0] >= .75 ? 'medium' : 'small';
          if (!scripted) { const stand = 'stand_' + a[1], what = set === 'room' && out.place === 'office' ? 'desk' : 'table'; extra.push(['show', stand, what, a[3], 0, 'medium', a[6]]); hideFor[a[1]] = stand; }
          a[4] = pct(.5 * 1.3 * 1.1);
        }
      });
      if (extra.length) b.do = extra.concat(b.do);
    });
    (out.beats || []).forEach(b => { (b.do || []).slice().forEach(a => { if (Array.isArray(a) && a[0] === 'hide' && hideFor[a[1]]) b.do.push(['hide', hideFor[a[1]]]); }); });
    return out;
  }
  // How long a line takes to say when no recorded voice says otherwise: about 14.5 characters a second.
  const sayTime = say => Math.max(1.2, String(say || '').length / 14.5);
  function compile(script0, voice) {
    const script = settle(script0);
    const issues = [], tl = { beats: [], ents: {}, events: [], order: [], end: 0, title: script.title || '', decor: Array.isArray(script.decor) ? script.decor : null, decorOut: script.decorOut || null, place: script.place };
    const note = (level, beat, msg) => issues.push({ level, beat, msg });
    const ent = (id, type) => { let e = tl.ents[id]; if (!e) { e = tl.ents[id] = { id, type, segs: [], free: 0, last: null, firstBeat: null, labels: [] }; tl.order.push(id); } return e; };
    const fit = st => { if (!st || st.icon === undefined || st.held || st.sky) return st; const base = O.baseOf(st, .6), size = Math.min(st.size, 3 / base), sz = base * size; return size !== st.size || st.y + sz > STAGE_H ? Object.assign({}, st, { size, y: Math.max(0, STAGE_H - sz < st.y ? STAGE_H - sz : st.y) }) : st; };
    // The world keeps things in the picture, so a script can't push one out of the frame. The sky sits above the stage, so
    // things put in the sky are left where they are; the camera tilts up to them.
    // Nobody snaps. When a person's next move starts somewhere else, facing another way, with the arms elsewhere or
    // in another clip, the body eases there (the old clip keeps playing as it fades), and a big turn is taken in small
    // steps, the way people turn on the spot.
    const armsOf = p => { const w = p.armW || 0, out = [w * 90, (p.hp || 0)]; ['aR', 'aL'].forEach(k => (p[k] || [4, 9, 12]).forEach(v => out.push(w > .01 ? v : 0))); return out; };
    // How long an arm needs to swing from one pose to another so the hand never moves faster than a calm hand does.
    const armTime = (a, b, least) => { const x = armsOf(a), y = armsOf(b); return Math.max(least, Math.min(.8, Math.max(...x.map((v, i) => Math.abs(v - y[i]))) / 160)); };
    const clipsOf = p => (p.layers || []).filter(l => l.w > .01).map(l => l.name).sort().join('+');
    const addSeg = (e, t0, t1, f0, loop) => {
      let f = e.type === 'prop' ? t => fit(f0(t)) : f0;
      if (e.type === 'person' && e.segs.length) {
        const prev = stateOf(e, t0), first = f0(t0);
        if (prev && prev.pose && first && first.pose) {
          const P0 = prev.pose, dy = Math.abs(wrapDeg(first.pose.yaw - P0.yaw)), dr = Math.hypot(first.pose.root[0] - P0.root[0], first.pose.root[2] - P0.root[2]);
          const a0 = armsOf(P0), a1 = armsOf(first.pose), armDeg = Math.max(...a0.map((v, i) => Math.abs(v - a1[i]))), clip = clipsOf(P0) !== clipsOf(first.pose);
          if (dy > 6 || dr > .03 || armDeg > 4 || clip) {
            const T = Math.max(.22, .3 + .55 * Math.min(1, dy / 180)), Ta = armTime(P0, first.pose, .3), g = f, playing = tt => P0.layers ? Object.assign({}, P0, { layers: P0.layers.map(l => Object.assign({}, l, { t: l.t + (tt - t0) })) }) : P0;
            f = tt => { const s = g(tt), u = (tt - t0) / T; if (!s || !s.pose || (u >= 1 && tt - t0 >= Ta)) return s; const k = easeIO(c01(u)), p = Object.assign({}, s.pose, Rig.lerpPose(playing(tt), s.pose, k), blendArms(P0, s.pose, ease(c01((tt - t0) / Ta)))); p.yaw = P0.yaw + wrapDeg(s.pose.yaw - P0.yaw) * ease(c01(u));
              if (dy > 40 && clips() && clips().Walk_Loop) { const st = Math.pow(Math.sin(Math.PI * c01(u)), 2) * .7; p.layers = (p.layers || []).map(l => Object.assign({}, l, { w: l.w * (1 - st) })).concat([{ name: 'Walk_Loop', t: (tt - t0) * 1.15 + e.personIndex * .3, w: st }]); }
              return Object.assign({}, s, { pose: p }); };
          }
        }
      }
      e.segs.push({ t0, t1, f, loop: !!loop }); e.last = f(t1); e.free = t1; return t1;
    };
    const stateOf = (e, t) => { let s = null, seg = null; for (const g of e.segs) { if (t >= g.t0) seg = g; else break; } if (seg) s = seg.f(seg.loop ? t : Math.min(t, seg.t1)); return s; };
    tl.stateOf = stateOf;
    const handOf = (who, t) => { const p = stateOf(who, t); if (!p) return null; const sol = Rig.solve(p.pose), side = p.holdSide === 'R' ? 9 : 6, d = p.holdSide === 'R' ? sol.hdR : sol.hdL; return { x: sol.J[side][0] + d[0] * .14, y: sol.J[side][1] + d[1] * .14 }; };
    tl.handOf = handOf;

    // Standing still is real motion too: breathing, weight shifts, small gestures, each person slightly out of step.
    // How far above a thing's base the hand closes on it: its own grip point (HOLDS grip, in drawing units) at its size.
    const gripUp = s => -O.holdOf(s.icon).grip[1] / 100 * (ICONS[s.icon] ? ICONS[s.icon][0] : .5) * s.size;
    const idlePose = (e, x, z, yaw, tt) => {
      const M = clips(), idle = IDLE[e.personIndex % IDLE.length];
      if (M && M.Idle_Loop) { const name = e.personIndex % 3 === 0 ? 'Idle_Talking_Loop' : 'Idle_Loop'; return Rig.pose({ root: [x, .935, z], yaw, layers: [{ name, t: tt + e.personIndex * .9, w: 1 }], aL: [4, 9, 12], aR: [4, 9, 12] }); }
      return STAND(x, z, yaw, Object.assign({ hp: 2 }, idle));
    };
    const settleIdle = (e, x, z, t0) => { const yaw = restYaw(x); addSeg(e, t0, t0 + .01, tt => ({ pose: idlePose(e, x, z, yaw, tt), holdSide: null }), true); };
    let clearing = false, t = .4, cursorSet = 'room', ground = GROUNDS.includes(script.ground) ? script.ground : 'teal';
    const beats = Array.isArray(script.beats) ? script.beats : [];
    if (SETS.includes(script.set)) cursorSet = script.set; else if (script.set) note('warn', 0, 'No set called ' + script.set + ', used an empty stage'), cursorSet = 'blank';
    beats.forEach((b, bi) => {
      const say = String(b.say || ''), vd = (voice && voice[bi]) || sayTime(say);
      if (b.set && b.set !== cursorSet && bi > 0) clearing = true;
      if (b.set) { if (SETS.includes(b.set)) cursorSet = b.set; else { note('warn', bi, 'No set called ' + b.set); cursorSet = 'blank'; } }
      if (b.ground && GROUNDS.includes(b.ground)) ground = b.ground;
      const t0 = t, voiceAt = t0 + .2;
      let latest = voiceAt + vd + .35;
      const acts = Array.isArray(b.do) ? b.do : [];
      if (!say) note('warn', bi, 'No narration');
      if (say.split(/\s+/).length > 34) note('warn', bi, 'Line is long for one beat');
      if (!acts.length && !b.world) note('warn', bi, 'Nothing happens in this beat');
      const runMove = (a, ai) => {
        if (!Array.isArray(a) || !a.length) return note('fail', bi, 'A move was not a list');
        const opt = a[a.length - 1] && typeof a[a.length - 1] === 'object' && !Array.isArray(a[a.length - 1]) ? a[a.length - 1] : {};
        const args = opt === a[a.length - 1] ? a.slice(1, -1) : a.slice(1);
        const mv = a[0];
        if (!MOVES.includes(mv)) return note('warn', bi, 'No move called ' + mv + ', skipped');
        const wt = opt.on ? wordAt(say, opt.on, vd) : null;
        if (opt.on && wt === null) note('warn', bi, 'Timed to “' + opt.on + '”, which is not in the line');
        const at = wt !== null ? voiceAt + wt : voiceAt + ai * .25;
        const id = args[0];
        const needProp = () => { const e = tl.ents[id]; if (!e) note('fail', bi, mv + ' uses “' + id + '” before it appears'); return e; };
        const start = e => Math.max(at, e.free);
        const end = te => { latest = Math.max(latest, te + .25); };
        // ---- things
        if (mv === 'show') {
          const icon = String(args[1]), e = ent(id, 'prop'), x = +args[2], y = +args[3] || 0, size = sizeOf(args[4], note, bi);
          if (!ICONS[icon]) { note('miss', bi, 'No picture for “' + icon + '”, showed a labelled card'); (tl.misses = tl.misses || []).push(icon); }
          if (!(x >= 0 && x <= 100) || y < 0 || y > 100) note('fail', bi, id + ' is placed off stage');
          const s0 = start(e), base = { icon, x: X(x), y: Y(y), size, op: 0, angle: 0, d: depthOf(args[5], .35), sign: args[6] === 'sign', sky: args[6] === 'sky', idea: args[6] === 'idea' };
          addSeg(e, s0, s0 + .4, tt => { const u = ease(c01((tt - s0) / .4)); return Object.assign({}, base, { op: u, pop: 1 + (1 - u) * .25 }); });
          if (e.firstBeat === null) e.firstBeat = bi;
          { const snd = O.SOUND[icon]; if (snd) tl.events.push({ t: s0 + .05, k: snd, pan: (x / 100 * 2 - 1) * .75, a: (args[5] === 'back' ? .55 : 1) }); }
          end(s0 + .4);
        } else if (mv === 'text' || mv === 'arrow' || mv === 'bar') {
          const e = ent(id, mv), s0 = start(e);
          let base;
          if (mv === 'text') base = { text: String(args[3] || ''), x: X(+args[1]), y: Y(+args[2]), op: 0, size: 1 };
          if (mv === 'arrow') base = { dir: String(args[3] || 'down'), label: String(args[4] || ''), x: X(+args[1]), y: Y(+args[2]), op: 0, size: +args[5] || 1 };
          if (mv === 'bar') { const prev = e.last, v = +args[2]; base = { x: X(+args[1]), label: String(args[3] || ''), value: v, op: 1, from: prev ? prev.value : 0, size: 1 }; }
          if (mv === 'bar' && !(base.value >= 0 && base.value <= 100)) note('fail', bi, 'Bar ' + id + ' is outside 0 to 100');
          addSeg(e, s0, s0 + (mv === 'bar' ? .9 : .4), tt => { const u = ease(c01((tt - s0) / (mv === 'bar' ? .9 : .4))); return mv === 'bar' ? Object.assign({}, base, { value: mix(base.from, base.value, u) }) : Object.assign({}, base, { op: u }); });
          if (e.firstBeat === null) e.firstBeat = bi;
          end(s0 + .9);
        } else if (mv === 'give' || mv === 'present') {
          // Handing something over: both turn to each other, the giver reaches out, and it moves into the other person's hand. Showing keeps it, held out.
          {
            const e = needProp(), thing = tl.ents[args[1]], to = tl.ents[args[2]]; if (!e || !thing || !to || e.type !== 'person' || to.type !== 'person') { note('warn', bi, mv + ' needs a person, a thing they hold and another person'); return; }
            const s0 = Math.max(start(e), to.free), a0 = stateOf(e, s0).pose, b0 = stateOf(to, s0).pose, ax = a0.root[0], bx = b0.root[0], faceA = bx >= ax ? 72 : -72, faceB = -faceA, sideA = faceA > 0 ? 'R' : 'L';
            addSeg(e, s0, s0 + 1.1, tt => { const p = idlePose(e, ax, a0.root[2], faceA, tt), u = ease(c01((tt - s0) / .4)) * (1 - ease(c01((tt - s0 - .8) / .3))); if (mv === 'give') { p.armW = u; p.armSide = sideA; p[sideA === 'R' ? 'aR' : 'aL'] = [76, 6, 14]; } p.showing = mv === 'present' ? 1 : 0; return { pose: p, holdSide: sideA }; });
            addSeg(to, s0, s0 + 1.1, tt => { const p = idlePose(to, bx, b0.root[2], faceB, tt); p.hp = 10; if (mv === 'give') { const u = ease(c01((tt - s0 - .3) / .4)); p.armW = u; p.armSide = faceB > 0 ? 'R' : 'L'; p[faceB > 0 ? 'aR' : 'aL'] = [70, 6, 20]; } return { pose: p, holdSide: faceB > 0 ? 'R' : 'L' }; });
            if (mv === 'give') { const snap = stateOf(thing, s0 + .6) || thing.last; addSeg(thing, s0 + .6, s0 + .61, () => Object.assign({}, snap, { held: args[2] })); }
            settleIdle(e, ax, a0.root[2], s0 + 1.1); settleIdle(to, bx, b0.root[2], s0 + 1.1);
            end(s0 + 1.2); return;
          }
        } else if (mv === 'shrink') {
          const e = needProp(); if (!e) return; const s0 = start(e), from = stateOf(e, s0) || e.last, k = .62;
          // A thing that steps back from the story also lets go of its name, so only the current step is labelled.
          if (e.labels) e.labels.forEach(l => { if (l.t1 === Infinity) l.t1 = s0; });
          addSeg(e, s0, s0 + .4, tt => Object.assign({}, from, { size: from.size * mix(1, k, ease(c01((tt - s0) / .4))) })); end(s0 + .4);
        } else if (mv === 'dress') {
          const e = needProp(); if (!e || e.type !== 'person') return;
          const s0 = start(e), want = String(args[1] || ''), next = dressFor(id, (script.seed || script.title || '') + '+', LOOKS.includes(want) ? want : null, { gender: e.dress.gender });
          Object.assign(next, { hair: e.dress.hair, face: e.dress.face, height: e.dress.height, build: e.dress.build });
          (e.dresses = e.dresses || [{ t: 0, dress: e.dress }]).push({ t: s0 + .25, dress: next });
          const from = stateOf(e, s0).pose, yaw0 = from.yaw || 0;
          addSeg(e, s0, s0 + .5, tt => { const p = Object.assign({}, from), u = ease(c01((tt - s0) / .5)); p.yaw = yaw0 + 360 * u; return { pose: p, holdSide: null }; });
          settleIdle(e, from.root[0], from.root[2], s0 + .5); end(s0 + .6);
        } else if (mv === 'hide') {
          const e = needProp(); if (!e) return;
          if (e.type === 'person') return note('warn', bi, 'Use exit for a person');
          const s0 = start(e), from = stateOf(e, s0) || e.last, s1 = s0 + .3;
          addSeg(e, s0, s1, tt => Object.assign({}, from, { held: null, going: true, op: (from.op === undefined ? 1 : from.op) * (1 - c01((tt - s0) / .3)) }));
          end(s1);
        } else if (mv === 'move' || mv === 'rise') {
          const e = needProp(); if (!e) return;
          const s0 = start(e), from = stateOf(e, s0) || e.last;
          if (e.type === 'person') return note('warn', bi, 'Use walk for a person');
          const tx = mv === 'move' ? X(+args[1]) : from.x, ty = mv === 'move' ? Y(+args[2]) : Y(+args[1]);
          const dur = Math.max(.45, Math.min(2.6, Math.hypot(tx - from.x, ty - from.y) / 1.5));
          addSeg(e, s0, s0 + dur, tt => { const u = ease(c01((tt - s0) / dur)); return Object.assign({}, from, { x: mix(from.x, tx, u), y: mix(from.y, ty, u), held: null }); });
          end(s0 + dur);
        } else if (mv === 'grow') {
          const e = needProp(); if (!e) return;
          const s0 = start(e), from = stateOf(e, s0) || e.last, to = sizeOf(args[1], note, bi);
          addSeg(e, s0, s0 + .7, tt => Object.assign({}, from, { size: mix(from.size, to, ease(c01((tt - s0) / .7))) }));
          end(s0 + .7);
        } else if (mv === 'shake') {
          const e = needProp(); if (!e) return;
          const s0 = start(e), from = stateOf(e, s0) || e.last;
          if (e.type === 'person') return;
          addSeg(e, s0, s0 + .7, tt => Object.assign({}, from, { x: from.x + .05 * Math.sin((tt - s0) * 34) * (1 - (tt - s0) / .7) }));
          end(s0 + .7);
        } else if (mv === 'morph') {
          const e = needProp(); if (!e) return;
          const icon = String(args[1]), s0 = start(e), from = stateOf(e, s0) || e.last;
          if (!ICONS[icon]) { note('miss', bi, 'No picture for “' + icon + '”'); (tl.misses = tl.misses || []).push(icon); }
          addSeg(e, s0, s0 + .8, tt => Object.assign({}, from, { icon, fromIcon: from.icon, morph: c01((tt - s0) / .8) }));
          end(s0 + .8);
        } else if (mv === 'label') {
          const e = needProp(); if (!e) return;
          e.labels.forEach(l => { if (l.t1 === Infinity) l.t1 = at; });
          e.labels.push({ t0: at, t1: Infinity, text: String(args[1] || ''), beat: bi });
          end(at + .5);
        } else if (mv === 'drop') {
          const e = needProp(); if (!e) return;
          const s0 = start(e), cur = stateOf(e, s0) || e.last;
          if (e.type === 'person') return note('warn', bi, 'A person cannot be dropped');
          let from = cur;
          if (cur && cur.held) { const h = handOf(tl.ents[cur.held], s0), up = -O.holdOf(cur.icon).grip[1] / 100 * (ICONS[cur.icon] ? ICONS[cur.icon][0] : .7) * (cur.size || 1); from = Object.assign({}, cur, { x: h ? h.x : cur.x, y: h ? h.y - up : cur.y, held: null }); }
          const drag = ICONS[cur.icon] ? ICONS[cur.icon][1] : 0;
          const inAir = opt.vacuum !== true;
          const y0 = from.y, slow = .42;
          const lightFall = inAir && drag > .5;
          const fall = lightFall ? Math.max(2.5, y0 / .34) : Math.sqrt(2 * Math.max(y0, .01) / 9.8) / slow;
          addSeg(e, s0, s0 + fall + (lightFall ? 0 : .5), tt => {
            const tau = tt - s0;
            if (lightFall) { const u = c01(tau / fall); return Object.assign({}, from, { y: mix(y0, 0, u), x: from.x + .17 * Math.sin(tau * 1.8), angle: 18 * Math.sin(tau * 1.8) }); }
            if (tau < fall) return Object.assign({}, from, { y: y0 - .5 * 9.8 * Math.pow(tau * slow, 2) });
            const b = tau - fall, hop = Math.max(0, .1 * Math.sin(b * 9) * Math.exp(-b * 7));
            return Object.assign({}, from, { y: hop });
          });
          if (!lightFall && ICONS[cur.icon]) tl.events.push({ t: s0 + fall, k: 'thud' });
          end(s0 + fall + .5);
        } else if (mv === 'enter' || mv === 'walk' || mv === 'exit') {
          // ---- people: footsteps are solved, never scripted
          let e = tl.ents[id];
          if (mv === 'enter' && !e) { e = ent(id, 'person'); e.firstBeat = bi; tl.people = (tl.people || 0) + 1; e.personIndex = tl.people - 1; const asked = LOOKS.includes(args[3]) ? args[3] : null; e.look = asked || EVERYDAY[hashOf(id + '|' + (script.seed || script.title || '')) % EVERYDAY.length]; if (args[3] && !asked) note('warn', bi, 'No look called ' + args[3]); e.dress = dressFor(id, script.seed || script.title || '', asked, opt); }
          else if (!e) return note('fail', bi, mv + ' uses “' + id + '” before it appears');
          if (e.type !== 'person') return note('fail', bi, id + ' is not a person');
          const target = mv === 'exit' ? (args[1] === 'left' ? -10 : 110) : +args[1];
          if (mv !== 'exit' && !(target >= 0 && target <= 100)) note('fail', bi, id + ' walks off stage');
          const s0 = start(e), cur = e.segs.length ? stateOf(e, s0).pose : null;
          const fromX = cur ? cur.root[0] : X(+args[1] < 50 ? -10 : 110);
          const fromZ = cur ? cur.root[2] : depthOf(args[2], .35);
          const toZ = mv === 'exit' ? fromZ : depthOf(args[2], fromZ);
          if (mv === 'enter' && cur) note('warn', bi, id + ' is already here');
          const toX = X(target), dir = toX >= fromX ? 1 : -1, yaw = dir * 90, dist = Math.abs(toX - fromX);
          const zAt = u => mix(fromZ, toZ, ease(c01(u)));
          if (dist < .08) {
            if (Math.abs(toZ - fromZ) < .02 || !cur) return;
            addSeg(e, s0, s0 + .9, tt => ({ pose: Rig.lerpPose(cur, idlePose(e, toX, toZ, restYaw(toX), tt), ease(c01((tt - s0) / .9))), holdSide: null }));
            settleIdle(e, toX, toZ, s0 + .9);
            return end(s0 + .9);
          }
          const holds = e.last && e.last.holdSide;
          const M = clips();
          let dur, walkStart = s0;
          if (M && M.Walk_Loop) {
            // Facing the wrong way? Turn first, stepping round, then set off. Starting to walk while still turning is what makes feet slide.
            const turnBy = cur ? wrapDeg(yaw - cur.yaw) : 0;
            if (Math.abs(turnBy) > 35) { const Td = .32 + .5 * Math.abs(turnBy) / 180, y0 = cur.yaw, rx = cur.root[0], rz = cur.root[2]; addSeg(e, s0, s0 + Td, tt => { const u = c01((tt - s0) / Td), p = idlePose(e, rx, rz, y0 + turnBy * ease(u), tt), st = Math.pow(Math.sin(Math.PI * u), 2) * .75; p.layers = (p.layers || []).map(l => Object.assign({}, l, { w: l.w * (1 - st) })).concat([{ name: 'Walk_Loop', t: (tt - s0) * 1.3 + e.personIndex * .3, w: st }]); p.root = [rx, p.root[1] - .01 * st, rz]; if (holds) { p.armW = 1; p.armSide = holds; p[holds === 'R' ? 'aR' : 'aL'] = [18, 8, 62]; } return { pose: p, holdSide: holds }; }); walkStart = s0 + Td; }
          }
          if (M && M.Walk_Loop) { const s0 = walkStart, cur = e.segs.length ? stateOf(e, walkStart).pose : null;
            // Real walk: the body travels at the speed the planted foot moves, so feet don't slide. A quarter second to start and stop.
            const clip = M[e.personIndex % 2 ? 'Walk_Formal_Loop' : 'Walk_Loop'] || M.Walk_Loop, name = e.personIndex % 2 ? 'Walk_Formal_Loop' : 'Walk_Loop';
            const RATE = 1.25, sp = clip.speed * RATE, a = .42;
            // On screen a body shrinks with distance faster than the floor does, so the step rate follows depth to keep feet planted.
            const midD = (fromZ + toZ) / 2, stepRate = RATE * (clip.speed / .95) * (spreadAt(midD) / scaleAt(midD)) / ((e.dress && e.dress.height) || 1);
            dur = dist / sp + a;
            const travelled = tau => { const v = sp; if (tau < a) return v * tau * tau / (2 * a); if (tau < dur - a) return v * (tau - a / 2); const left = dur - tau; return dist - v * left * left / (2 * a); };
            const phase0 = 0.05 + (e.personIndex * .37) % 1;
            addSeg(e, s0, s0 + dur, tt => {
              const tau = tt - s0, x = fromX + dir * Math.min(dist, Math.max(0, travelled(tau))), u = tau / dur;
              const walk = Rig.pose({ root: [x, .935, zAt(u)], yaw, layers: [{ name, t: phase0 * clip.n / clip.fps + tau * stepRate, w: 1 }], aL: [6, 8, 14], aR: [6, 8, 14] });
              if (holds) { walk.armW = 1; walk.armSide = holds; walk[holds === 'R' ? 'aR' : 'aL'] = [18, 8, 62]; }
              if (!cur) return { pose: walk, holdSide: holds };
              // The body turns first and quickly, then the walk takes over.
              const blended = Rig.lerpPose(cur, walk, ease(c01(tau / .3)));
              blended.yaw = cur.yaw + (yaw - cur.yaw) * ease(c01(tau / .34));
              return { pose: blended, holdSide: holds };
            });
            const loopT = clip.n / clip.fps / stepRate;
            clip.steps.forEach(s => { for (let tt = ((s - phase0 % 1 + 1) % 1) * loopT; tt < dur; tt += loopT) tl.events.push({ t: s0 + tt, k: 'step', a: .55, pan: clampPan(fromX) }); });
            tl.events.sort((x, y) => x.t - y.t);
          } else {
            const n = Math.max(2, Math.round(dist / .58)), plants = [];
            plants.push([fromX - dir * .05, 0]);
            for (let i = 0; i <= n; i++) plants.push([fromX + dir * (dist * i / n) + dir * .02, 0]);
            plants.push([toX + dir * .08, 0]);
            const steps = plants.length - 2, stepT = .42, blend = cur;
            dur = steps * stepT;
            addSeg(e, s0, s0 + dur, tt => {
              const u = (tt - s0) / stepT, w = Rig.walkPose(u, plants, yaw, zAt, { hp: 3 }), tu = tt - s0;
              const pose = blend ? Rig.lerpPose(blend, w, ease(c01((tu - .08) / .26))) : w;
              if (blend && tu < .34) { const lead = Math.sin(Math.PI * c01(tu / .34)); pose.hy = (pose.hy || 0) + lead * dir * 22; pose.root = [pose.root[0], pose.root[1] - lead * .022, pose.root[2]]; }
              if (holds) pose[holds === 'R' ? 'aR' : 'aL'] = [18, 8, 62];
              return { pose, holdSide: holds };
            });
            for (let i = 1; i <= steps; i++) tl.events.push({ t: s0 + i * stepT, k: 'step', a: .55, pan: clampPan(fromX) });
          }
          const end1 = walkStart + dur;
          if (mv !== 'exit') {
            const from = e.last.pose;
            addSeg(e, end1, end1 + .7, tt => ({ pose: Rig.lerpPose(from, idlePose(e, toX, toZ, restYaw(toX), tt), easeIO(c01((tt - end1) / .7))), holdSide: holds }), true);
            end(end1 + .7);
          } else end(end1);
        } else if (mv === 'act') {
          const e = needProp(); if (!e) return;
          if (e.type !== 'person') return note('fail', bi, 'act needs a person');
          const act = ACTS[args[1]];
          if (!act) return note('warn', bi, 'No act called ' + args[1] + ', skipped');
          const M = clips();
          if (!M) return;
          const sits = args[1] === 'sit' || args[1] === 'chat' || args[1] === 'type', typing = args[1] === 'type';
          const s0 = start(e), from = stateOf(e, s0).pose, x = from.root[0], z = from.root[2], yaw = opt.face !== undefined ? +opt.face : (sits ? (restYaw(x) > 0 ? 78 : -78) : restYaw(x));
          let tEnd = s0;
          // A rule of the world: nobody sits on nothing. Sitting brings a chair unless the script already placed one.
          if (sits && !tl.ents['seat_' + id]) {
            const seat = ent('seat_' + id, 'prop'), h = (e.dress && e.dress.height) || 1, seatIcon = typing ? 'officechair' : 'chair', M2 = root.SceneMotion && root.SceneMotion.Sitting_Idle_Loop, pf = M2 ? M2.f[0][2] : -.1, dirX = Math.sin(yaw * Math.PI / 180), cx = x + dirX * .07 * h;
            seat.seat = true;
            const base = { icon: seatIcon, x: cx, y: 0, size: h * (typing ? .8 : .9), op: 0, angle: 0, d: z + .02, flip: dirX >= 0 ? 1 : -1 };
            addSeg(seat, s0, s0 + .35, tt => { const u = ease(c01((tt - s0) / .35)); return Object.assign({}, base, { op: u }); });
            // Typing brings the whole workplace: a desk in front of them, with a screen and keyboard on it.
            if (typing && !tl.ents['desk_' + id]) { const dx = x + dirX * .92, deskH = .5 * 1.4 * 1.1, put = (nm, icon, px, py, size) => { const pe = ent(nm + '_' + id, 'prop'); pe.seat = true; const b2 = { icon, x: px, y: py, size, op: 0, angle: 0, d: z + .01 }; addSeg(pe, s0, s0 + .35, tt => { const u = ease(c01((tt - s0) / .35)); return Object.assign({}, b2, { op: u }); }); }; put('desk', 'desk', dx, 0, 1.1); put('screen', 'computer', dx + dirX * .18, deskH, .95); put('keys', 'keyboard', x + dirX * .52, deskH, .9); tl.events.push({ t: s0 + 1.4, k: 'click', pan: (x / STAGE_W * 2 - 1) * .7 }); }
          }
          const clipPose = (name, tt) => Rig.pose({ root: [x, .935, z], yaw, layers: [{ name, t: tt, w: 1 }] });
          if (act[0]) {
            const len = clipLen(act[0]), once = act[0];
            const Tin = armTime(from, clipPose(once, 0), .22); addSeg(e, s0, s0 + len, tt => ({ pose: Rig.lerpPose(from, clipPose(once, tt - s0), ease(c01((tt - s0) / Tin))), holdSide: null }));
            tEnd = s0 + len;
          }
          // Standing up clears the workplace away.
          if (args[1] === 'standup') for (const nm of ['seat_', 'desk_', 'screen_', 'keys_']) { const pe = tl.ents[nm + id]; if (pe && pe.last) { const fromP = pe.last, s9 = Math.max(s0 + .4, pe.free); addSeg(pe, s9, s9 + .35, tt => Object.assign({}, fromP, { op: (fromP.op === undefined ? 1 : fromP.op) * (1 - c01((tt - s9) / .35)) })); } }
          const stay = act[1], last = e.last ? e.last.pose : from;
          if (stay) addSeg(e, tEnd, tEnd + .3, tt => { const p = clipPose(stay, tt - tEnd); if (typing) { p.armW = 1; p.armSide = 'B'; p.grip = 'B'; p.gripAmt = .55; p.aR = [52, 8, 58 + Math.sin((tt - tEnd) * 9) * 5]; p.aL = [52, 8, 58 + Math.sin((tt - tEnd) * 11 + 1) * 5]; p.hp = 8; } return { pose: Rig.lerpPose(act[0] ? last : from, p, ease(c01((tt - tEnd) / .3))), holdSide: null }; }, true);
          else { const Tout = armTime(last, idlePose(e, x, z, yaw, tEnd), .4); addSeg(e, tEnd, tEnd + .4, tt => ({ pose: Rig.lerpPose(last, idlePose(e, x, z, yaw, tt), ease(c01((tt - tEnd) / Tout))), holdSide: null }), true); }
          end(tEnd + .4);
        } else if (['point', 'rest', 'think', 'shrug'].includes(mv)) {
          const e = needProp(); if (!e) return;
          if (e.type !== 'person') return note('fail', bi, mv + ' needs a person');
          const s0 = start(e), from = stateOf(e, s0).pose, x = from.root[0], z = from.root[2], idle = IDLE[e.personIndex % IDLE.length];
          let target;
          if (mv === 'point') {
            const tg = args[1];
            let tx, ty;
            if (tl.ents[tg]) { const st = stateOf(tl.ents[tg], s0) || tl.ents[tg].last; tx = st.pose ? st.pose.root[0] : st.x; ty = st.pose ? 1.3 : st.y + .2; }
            else if (typeof tg === 'number') { tx = X(tg); ty = 1.3; }
            else { note('warn', bi, 'Point at what? “' + tg + '” is not here'); tx = x + 1; ty = 1.3; }
            const dx = tx - x, yaw = dx >= 0 ? 72 : -72;
            const pitch = Math.min(135, Math.max(48, 90 + Math.atan2(ty - 1.35, Math.max(.4, Math.abs(dx))) * 180 / Math.PI)), side = yaw > 0 ? 'R' : 'L';
            target = tt => { const p = idlePose(e, x, z, yaw, tt); p.armW = 1; p.armSide = side; p[side === 'R' ? 'aR' : 'aL'] = [pitch, 4, 5]; return p; };
          } else if (mv === 'think') target = tt => { const p = idlePose(e, x, z, restYaw(x) * .6, tt); p.armW = 1; p.armSide = 'R'; p.aR = [66, 8, 138]; p.hp = 16; return p; };
          else if (mv === 'shrug') target = tt => { const p = idlePose(e, x, z, restYaw(x) * .45, tt); p.armW = 1; p.armSide = 'B'; p.aL = [22, 32, 112]; p.aR = [22, 32, 112]; return p; };
          else target = tt => idlePose(e, x, z, restYaw(x), tt);
          const Ta = armTime(from, target(s0), .5); addSeg(e, s0, s0 + .5, tt => ({ pose: Rig.lerpPose(from, target(tt), ease(c01((tt - s0) / Ta))), holdSide: null }), true);
          end(s0 + .5);
        } else if (mv === 'hold') {
          const e = needProp(); if (!e) return;
          const thing = tl.ents[args[1]];
          if (!thing) return note('fail', bi, 'hold uses “' + args[1] + '” before it appears');
          if (e.type !== 'person') return note('fail', bi, 'hold needs a person');
          // Something already standing in the scene is fetched: walk over if it's out of reach, reach to where it really is,
          // close the hand on it, and only then does it leave its place. (Something that appears in this beat starts in the hand.)
          const there = stateOf(thing, start(e)) || thing.last;
          if (thing.firstBeat !== bi && there && !there.held && !there.idea && !there.sky && e.segs.length) {
            const gx = there.x, gy = Math.max(.72, (there.y || 0) + gripUp(there)), gz = there.d;
            const here = stateOf(e, start(e)).pose, off = gx - here.root[0], dir = off >= 0 ? 1 : -1;
            if (Math.abs(off) > .55 || Math.abs(off) < .25 || Math.abs(gz - here.root[2]) > .06) runMove(['walk', id, c01((gx - dir * .38) / STAGE_W) * 100, gz * 100], ai);
            const s0 = start(e), from = stateOf(e, s0).pose, x = from.root[0], z = from.root[2], face = gx >= x ? 1 : -1, side = face > 0 ? 'R' : 'L', arm = side === 'R' ? 'aR' : 'aL';
            // Lean in for anything lower than the hand hangs, as people do over a table.
            const R1 = .65, tc = s0 + R1, look = p => { p.hp = 18; p.pitch = Math.max(0, Math.min(40, (1.1 - gy) * 115)); return p; };
            const reachAt = tt => { const p = look(idlePose(e, x, z, face * 80, tt)); p.armW = 1; p.armSide = side; p[arm] = Rig.armIK(p, face, [gx, gy, z]); p.grip = side; p.gripAmt = .3 * c01((tt - s0 - .4) / .25); return p; };
            addSeg(e, s0, tc, tt => ({ pose: Rig.lerpPose(from, reachAt(tt), ease(c01((tt - s0) / R1))), holdSide: null }));
            // In the hand: turn back to a comfortable stance; the arm stays where it closed, and the drawing brings it in to
            // the thing's own way of being held over the next half second (heldAt), so nothing jumps.
            const atGrab = reachAt(tc), armAt = atGrab[arm];
            addSeg(e, tc, tc + .5, tt => { const p = idlePose(e, x, z, face * 62, tt); p.armW = 1; p.armSide = side; p[arm] = armAt; p.grip = side; const q = Rig.lerpPose(atGrab, p, ease(c01((tt - tc) / .5))); q[arm] = armAt; return { pose: q, holdSide: side }; }, true);
            const ts = Math.max(tc, thing.free), snap = stateOf(thing, ts) || thing.last;
            addSeg(thing, ts, ts + .01, () => Object.assign({}, snap, { held: id, heldAt: ts }));
            return end(tc + .5);
          }
          const s0 = start(e), from = stateOf(e, s0).pose, x = from.root[0], z = from.root[2];
          const thingS = stateOf(thing, s0) || thing.last, yaw = thingS.x >= x ? 62 : -62, side = yaw > 0 ? 'R' : 'L';
          const target = tt => { const p = idlePose(e, x, z, yaw, tt); p.armW = 1; p.armSide = side; p[side === 'R' ? 'aR' : 'aL'] = [58, 6, 22]; return p; };
          addSeg(e, s0, s0 + .5, tt => ({ pose: Rig.lerpPose(from, target(tt), ease(c01((tt - s0) / .5))), holdSide: side }), true);
          const ts = Math.max(s0 + .5, thing.free), snap = stateOf(thing, ts) || thing.last;
          // Something that only just appeared starts in the hand, instead of on the floor under their feet.
          if (thing.firstBeat === bi) { thing.segs.forEach(g => { const f0 = g.f; g.f = tt => Object.assign({}, f0(tt), { held: id }); }); thing.last = Object.assign({}, thing.last, { held: id }); }
          addSeg(thing, ts, ts + .01, () => Object.assign({}, snap, { held: id }));
          end(s0 + .6);
        } else if (mv === 'put') {
          // Put a held thing down at a spot (x, and y for a table or shelf, both 0 to 100): walk over if needed, reach the
          // hand to the spot, let go, and leave it standing there.
          const e = needProp(); if (!e) return;
          const thing = tl.ents[args[1]];
          if (!thing) return note('fail', bi, 'put uses “' + args[1] + '” before it appears');
          if (e.type !== 'person') return note('fail', bi, 'put needs a person');
          const held = stateOf(thing, start(e)) || thing.last;
          if (!held || held.held !== id) return note('fail', bi, id + ' is not holding ' + args[1]);
          // On something (a table, a counter): its near end, at the height of its top. Or at a spot: x, and y up from the floor.
          const on = typeof args[2] === 'string' ? tl.ents[args[2]] : null, onS = on && (stateOf(on, start(e)) || on.last), here = stateOf(e, start(e)).pose;
          let gx, baseY;
          if (on) {
            const top = onS && O.SURFACE[onS.icon];
            if (top === undefined) return note('fail', bi, 'Nothing can be put on ' + args[2]);
            const k = (ICONS[onS.icon] ? ICONS[onS.icon][0] : 1) * onS.size, side = here.root[0] <= onS.x ? -1 : 1;
            gx = onS.x + side * Math.min(.35, .4 * k); baseY = (onS.y || 0) + top / 100 * k;
          } else {
            const px = +args[2], py = +args[3] || 0;
            if (!(px >= 0 && px <= 100) || py < 0 || py > 100) return note('fail', bi, args[1] + ' is put off stage');
            gx = X(px); baseY = Y(py);
          }
          const gy = Math.max(.72, baseY + gripUp(held)), off = gx - here.root[0], dir = off >= 0 ? 1 : -1;
          if (Math.abs(off) > .55 || Math.abs(off) < .25) runMove(['walk', id, c01((gx - dir * .38) / STAGE_W) * 100], ai);
          const s0 = start(e), from = stateOf(e, s0).pose, x = from.root[0], z = from.root[2], face = gx >= x ? 1 : -1, side = face > 0 ? 'R' : 'L', arm = side === 'R' ? 'aR' : 'aL';
          const R1 = .65, tc = s0 + R1;
          const reachAt = tt => { const p = idlePose(e, x, z, face * 80, tt); p.hp = 18; p.pitch = Math.max(0, Math.min(40, (1.1 - gy) * 115)); p.armW = 1; p.armSide = side; p[arm] = Rig.armIK(p, face, [gx, gy, z]); p.grip = side; return p; };
          // While it's still held, the drawing moves the arm from the thing's own hold to this reach (putAt), so nothing jumps.
          addSeg(e, s0, tc, tt => ({ pose: Rig.lerpPose(from, reachAt(tt), ease(c01((tt - s0) / R1))), holdSide: side }));
          const atPut = reachAt(tc);
          addSeg(e, tc, tc + .55, tt => { const p = Rig.lerpPose(atPut, idlePose(e, x, z, restYaw(x), tt), ease(c01((tt - tc - .1) / .45))); p.gripAmt = .3 * (1 - c01((tt - tc) / .2)); return { pose: p, holdSide: null }; }, true);
          const ts = Math.max(s0, thing.free), snap = stateOf(thing, ts) || thing.last;
          addSeg(thing, ts, tc, () => Object.assign({}, snap, { held: id, heldAt: undefined, putAt: tc, putFrom: s0 }));
          addSeg(thing, tc, tc + .01, () => Object.assign({}, snap, { held: null, heldAt: undefined, putAt: undefined, putFrom: undefined, x: gx, y: baseY, d: z, op: 1 }));
          return end(tc + .55);
        }
      };
      acts.forEach(runMove);
      const t1 = latest;
      if (clearing) { clearing = false; for (const id of tl.order) { const pe = tl.ents[id]; if (pe.type === 'prop' && pe.seat && pe.last && pe.free <= t0 + .01) { const fromP = pe.last; addSeg(pe, t0, t0 + .3, tt => Object.assign({}, fromP, { op: (fromP.op === undefined ? 1 : fromP.op) * (1 - c01((tt - t0) / .3)) })); } } }
      tl.beats.push({ t0, t1, voiceAt, vd, say, set: cursorSet, ground, idx: bi, camera: b.camera, cut: !!b.cut, world: b.world || null, shot: b.shot || null, into: b.into || '', diveTo: b.diveTo || '' }); if (b.world && b.into === 'dive') tl.events.push({ t: t0, k: 'whoosh', a: .8 });
      t = t1;
    });
    if (beats.length < 2) note('fail', 0, 'A scene needs at least 2 beats');
    if (beats.length > 8) note('warn', 0, beats.length + ' beats is a long watch');
    tl.end = t + .4;
    tl.issues = issues;
    attend(tl, script);
    return tl;
  }

  // Rehearsal: play the whole thing, ten frames a second, with nobody watching.
  function rehearse(tl) {
    const found = tl.issues.slice();
    const once = new Set();
    const add = (lv, bi, m) => { if (!once.has(m)) { once.add(m); found.push({ level: lv, beat: bi, msg: m }); } };
    for (let t = 0; t < tl.end; t += .1) {
      let bi = 0; tl.beats.forEach((b, k) => { if (t >= b.t0) bi = k; });
      const live = [];
      for (const id of tl.order) {
        const e = tl.ents[id], s = tl.stateOf(e, t);
        if (!s) continue;
        if (e.type === 'person') { const x = s.pose.root[0]; live.push({ id, x, y: .9, r: .28, person: true }); continue; }
        if (s.op === 0 || s.op === undefined && e.type !== 'bar') continue;
        // Something fading out can share its place with what replaces it.
        if (s.held || e.seat || s.going) continue;
        if (e.type === 'text' || e.type === 'arrow') continue;
        if (e.type === 'prop' || e.type === 'bar') {
          const sz = O.baseOf(s, .6) * s.size;
          live.push({ id, x: s.x, y: s.y + sz * .5, r: sz * .42 });
          if (s.y + sz > STAGE_H * 1.05) add('fail', bi, id + ' goes out of the top of the picture');
          if (sz > 3.1) add('fail', bi, id + ' is too big for the stage');
          if (s.x < -.2 || s.x > STAGE_W + .2) add('fail', bi, id + ' leaves the stage');
        }
      }
      for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
        const a = live[i], b = live[j], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < Math.min(a.r, b.r) * .75 && !(a.person && b.person)) add('warn', bi, a.id + ' and ' + b.id + ' sit on top of each other');
      }
    }
    return found;
  }
  // Where things are on the page: the floor runs from FRONT_Y (nearest) up to BACK_Y (farthest), and a metre is U units at the front of the stage.
  const FLOOR = { BACK_Y: -46, FRONT_Y: 72, MID_X: STAGE_W * 50, U: 100 };
  const floorY = d => FLOOR.FRONT_Y + (FLOOR.BACK_Y - FLOOR.FRONT_Y) * d;
  const proj = (x, y, d) => [FLOOR.MID_X + (x * FLOOR.U - FLOOR.MID_X) * spreadAt(d), floorY(d) - y * FLOOR.U * scaleAt(d)];
  // A held thing sets the arm and closes the fingers, whatever the rest of the body is doing, so people can walk with a drink.
  // Objects know how they're used: a drink gets a sip now and then, a phone gets looked at, and anything being shown is held out.
  // moment says when it was just picked up (heldAt) or is being put down (putAt: [start, end]), so the arm blends in and out.
  function heldPose(icon, who, pose, side, t, moment) {
    // The holding arm(s) aim fully; the other arm keeps whatever it was doing.
    const h = root.SceneObjects.holdOf(icon), sd = h.both ? 'B' : side || 'R', wL = sd === 'R' ? armOf(pose, 'L') : 1, wR = sd === 'L' ? armOf(pose, 'R') : 1;
    const out = Object.assign({}, pose, { armW: 1, armSide: sd, grip: sd }, wL !== (sd === 'R' ? 0 : 1) || wR !== (sd === 'L' ? 0 : 1) ? { armSide: 'B', armWL: wL, armWR: wR } : { armWL: undefined, armWR: undefined }); let arm = h.arm;
    if (pose.showing) arm = [64, 6, 24];
    else if (h.style === 'drink') { const k = (t + who.length * .7) % 4.2, sip = k < 1.1 ? Math.sin(k / 1.1 * Math.PI) : 0; arm = [arm[0] + 34 * sip, arm[1], arm[2] + 40 * sip]; out.hp = (out.hp || 0) - 9 * sip; }
    else if (icon === 'phone' || icon === 'laptop' || icon === 'book' || icon === 'document') out.hp = (out.hp || 0) + 16;
    if (h.both) { out.aR = h.armR || arm; out.aL = h.armL || arm; } else if (sd === 'R') out.aR = arm; else out.aL = arm;
    const m = moment || {}, mixA = u => (a, b) => a.map((x, i) => x + ((b[i] || 0) - x) * u);
    // Just picked up: the arm comes in from where the hand closed on it, and the fingers finish closing.
    // An arm that wasn't aiming yet (the second hand on a box) comes up over the same time, rather than at once.
    const weigh = u => { const L = mix(armOf(pose, 'L'), armOf(out, 'L'), u), R = mix(armOf(pose, 'R'), armOf(out, 'R'), u); Object.assign(out, { armW: Math.max(L, R), armSide: 'B', armWL: L, armWR: R }); };
    if (m.heldAt !== undefined && t - m.heldAt < .5) { const u0 = Math.max(0, (t - m.heldAt) / .5), u = u0 * u0 * (3 - 2 * u0); out.aR = mixA(u)(pose.aR, out.aR); out.aL = mixA(u)(pose.aL, out.aL); out.gripAmt = .3 + .7 * u; weigh(u); }
    // Being put down: the arm leaves the thing's own hold for the reach to the spot, and the fingers start to open.
    if (m.putAt) { const [a0, a1] = m.putAt, u0 = Math.max(0, Math.min(1, (t - a0) / (a1 - a0))), u = u0 * u0 * (3 - 2 * u0); out.aR = mixA(u)(out.aR, pose.aR); out.aL = mixA(u)(out.aL, pose.aL); out.gripAmt = 1 - .7 * u; weigh(1 - u); }
    return out;
  }
  // What each person holds, and in which hand, from each moment it changes: read once per film from the segments (a
  // thing's held state and a person's holding hand only change where a new segment starts). No hand given is the right.
  const HOLD_TIME = .45, holdsOf = new WeakMap();
  function holdChanges(tl) {
    let out = holdsOf.get(tl); if (out) return out;
    const at = {}; out = {};
    const mark = (who, t) => { (at[who] = at[who] || new Set()).add(t); };
    tl.order.forEach(id => { const e = tl.ents[id]; let was = null;
      if (e.type === 'prop') e.segs.forEach(g => { const s = g.f(g.t0), now = s && s.held ? s.held : null; if (now !== was) { if (was) mark(was, g.t0); if (now) mark(now, g.t0); } was = now; });
      if (e.type === 'person') e.segs.forEach(g => { const s = g.f(g.t0), sd = s ? s.holdSide || 'R' : was; if (was && sd !== was) mark(id, g.t0); was = sd; }); });
    for (const [who, ts] of Object.entries(at)) {
      let icon = null, side = 'R', heldId = null; out[who] = [];
      [...ts].sort((a, b) => a - b).forEach(t => {
        const s = tl.stateOf(tl.ents[who], t + 1e-6); let now = null, nowId = null;
        tl.order.forEach(id => { const e = tl.ents[id]; if (e.type !== 'prop') return; const q = tl.stateOf(e, t + 1e-6); if (q && q.held === who) { now = q.icon; nowId = id; } });
        const sd = (s && s.holdSide) || 'R', before = heldId && tl.stateOf(tl.ents[heldId], t - 1e-6), after = nowId && tl.stateOf(tl.ents[nowId], t + 1e-6);
        // Picking a thing up and putting it down ease the arm themselves, from where the hand closed on it and on the way
        // to where it goes (heldPose's moment), so they need no ease of their own here.
        const eased = (!now && !!before && before.putAt !== undefined) || (now !== icon && !!after && after.heldAt !== undefined);
        if (now !== icon || (now && sd !== side)) out[who].push({ t, icon: now, side: sd, eased }); icon = now; side = sd; heldId = nowId;
      });
    }
    holdsOf.set(tl, out); return out;
  }
  // The arms as drawn after the i-th change in what someone holds: the new hold's pose, eased in over HOLD_TIME from
  // wherever the arms were, even if that was itself halfway through an earlier change.
  function armsAfter(list, i, id, s, t, now) {
    const c = list[i], to = now || (c.icon ? heldPose(c.icon, id, s.pose, c.side, t) : s.pose), k = (t - c.t) / HOLD_TIME;
    if (k >= 1 || c.eased) return to;
    const from = i > 0 ? armsAfter(list, i - 1, id, s, t) : s.pose, w = ease(Math.max(0, k));
    return Object.assign({}, to, blendArms(from, to, w), { hp: mix(from.hp || 0, to.hp || 0, w) });
  }
  // Everyone on stage at time t, posed and placed exactly as they are drawn: the drawing and the referee both read this.
  // x and y are the feet on the page, scale is page units per metre where they stand. The arm takes a held thing's pose
  // over half a second, and lets it go just as slowly, so nothing snaps into the hand.
  function peopleAt(tl, t) {
    const holding = {}, moment = {}, out = [], changes = holdChanges(tl);
    tl.order.forEach(id => { const e = tl.ents[id]; if (e.type !== 'prop') return; const s = tl.stateOf(e, t); if (s && s.held) { holding[s.held] = s.icon; moment[s.held] = { heldAt: s.heldAt, putAt: s.putAt !== undefined ? [s.putFrom, s.putAt] : undefined }; } });
    tl.order.forEach(id => {
      const e = tl.ents[id]; if (e.type !== 'person') return;
      const s = tl.stateOf(e, t); if (!s) return;
      const d = s.pose.root[2], fp = proj(s.pose.root[0], 0, d), sPrev = tl.stateOf(e, Math.max(0, t - .1)), vel = sPrev ? (s.pose.root[0] - sPrev.pose.root[0]) * 10 : 0;
      let pose = holding[id] ? heldPose(holding[id], id, s.pose, s.holdSide, t, moment[id]) : s.pose;
      const list = changes[id] || []; let i = list.length - 1; while (i >= 0 && list[i].t > t + 1e-9) i--;
      if (i >= 0 && t - list[i].t < HOLD_TIME) pose = armsAfter(list, i, id, s, t, pose);
      out.push({ id, dress: dressAt(e, t), pose, x: fp[0], y: fp[1], order: d, scale: scaleAt(d) * FLOOR.U, vel, holding: holding[id] || null });
    });
    return out;
  }
  const dressAt = (e, t) => { if (!e.dresses) return e.dress; let d = e.dress; for (const x of e.dresses) if (t >= x.t) d = x.dress; return d; };
  root.SceneKit = { setsFor, dressAt, FLOOR, floorY, proj, heldPose, peopleAt, settle, dressFor, bodies: () => [...bodies], HAIR, EVERYDAY, HEIGHTS, BUILDS, scaleAt, spreadAt, useMotion: true, ACTS, compile, sayTime, rehearse, ICONS, SETS, GROUNDS, MOVES, LOOKS, DEPTH, STAGE_W, STAGE_H, X, Y };
})(typeof window !== 'undefined' ? window : globalThis);
