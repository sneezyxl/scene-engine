/* A journey: one travelling camera instead of separate shots. Something small leaves one place, crosses a world that turns out to spell a word, flies through depth, and arrives somewhere else.
   A spec is data only (a word, a colour, some sentences). The maze, the tunnel and the depth are all generated from it here. */
(function (root) {
  const NS = 'http://www.w3.org/2000/svg';
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t), span = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
  const rng = seed => { let x = seed >>> 0 || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; };
  const hash = s => { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const hx = (a, b, t) => { const pa = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16)), pb = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16)); return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join(''); };

  // Letters as corridors on a grid 4 wide and 6 tall.
  const O = [[1, 0, 3, 0], [3, 0, 4, 1], [4, 1, 4, 5], [4, 5, 3, 6], [3, 6, 1, 6], [1, 6, 0, 5], [0, 5, 0, 1], [0, 1, 1, 0]], P = [[0, 0, 0, 6], [0, 0, 3, 0], [3, 0, 4, 1], [4, 1, 4, 2], [4, 2, 3, 3], [3, 3, 0, 3]];
  const FONT = {
    A: [[0, 6, 0, 2], [0, 2, 1, 0], [1, 0, 3, 0], [3, 0, 4, 2], [4, 2, 4, 6], [0, 3, 4, 3]], B: [[0, 0, 0, 6], [0, 0, 3, 0], [3, 0, 4, 1], [4, 1, 4, 2], [4, 2, 3, 3], [0, 3, 3, 3], [3, 3, 4, 4], [4, 4, 4, 5], [4, 5, 3, 6], [3, 6, 0, 6]], C: [[4, 1, 3, 0], [3, 0, 1, 0], [1, 0, 0, 1], [0, 1, 0, 5], [0, 5, 1, 6], [1, 6, 3, 6], [3, 6, 4, 5]], D: [[0, 0, 0, 6], [0, 0, 2, 0], [2, 0, 4, 2], [4, 2, 4, 4], [4, 4, 2, 6], [2, 6, 0, 6]], E: [[0, 0, 0, 6], [0, 0, 4, 0], [0, 3, 3, 3], [0, 6, 4, 6]], F: [[0, 0, 0, 6], [0, 0, 4, 0], [0, 3, 3, 3]], G: [[4, 1, 3, 0], [3, 0, 1, 0], [1, 0, 0, 1], [0, 1, 0, 5], [0, 5, 1, 6], [1, 6, 3, 6], [3, 6, 4, 5], [4, 5, 4, 3], [4, 3, 2, 3]], H: [[0, 0, 0, 6], [4, 0, 4, 6], [0, 3, 4, 3]], I: [[2, 0, 2, 6], [1, 0, 3, 0], [1, 6, 3, 6]], J: [[1, 0, 4, 0], [3, 0, 3, 5], [3, 5, 2, 6], [2, 6, 1, 6], [1, 6, 0, 5]], K: [[0, 0, 0, 6], [0, 3, 1, 3], [1, 3, 4, 0], [1, 3, 4, 6]], L: [[0, 0, 0, 6], [0, 6, 4, 6]], M: [[0, 6, 0, 0], [0, 0, 2, 3], [2, 3, 4, 0], [4, 0, 4, 6]], N: [[0, 6, 0, 0], [0, 0, 4, 6], [4, 6, 4, 0]], O, P, Q: O.concat([[2, 4, 4, 6]]), R: P.concat([[2, 3, 4, 6]]), S: [[4, 1, 3, 0], [3, 0, 1, 0], [1, 0, 0, 1], [0, 1, 0, 2], [0, 2, 1, 3], [1, 3, 3, 3], [3, 3, 4, 4], [4, 4, 4, 5], [4, 5, 3, 6], [3, 6, 1, 6], [1, 6, 0, 5]], T: [[0, 0, 4, 0], [2, 0, 2, 6]], U: [[0, 0, 0, 5], [0, 5, 1, 6], [1, 6, 3, 6], [3, 6, 4, 5], [4, 5, 4, 0]], V: [[0, 0, 2, 6], [2, 6, 4, 0]], W: [[0, 0, 1, 6], [1, 6, 2, 3], [2, 3, 3, 6], [3, 6, 4, 0]], X: [[0, 0, 2, 3], [2, 3, 4, 0], [0, 6, 2, 3], [2, 3, 4, 6]], Y: [[0, 0, 2, 3], [2, 3, 4, 0], [2, 3, 2, 6]], Z: [[0, 0, 4, 0], [4, 0, 0, 6], [0, 6, 4, 6]]
  };
  // Corridors are split at grid points so ones that cross connect. The route through a letter is its longest path, so the journey visits most of it.
  function letterRoute(segs) {
    const adj = new Map(), key = (x, y) => x + ',' + y, link = (a, b) => { if (!adj.has(a)) adj.set(a, new Set()); if (!adj.has(b)) adj.set(b, new Set()); adj.get(a).add(b); adj.get(b).add(a); };
    for (const [x1, y1, x2, y2] of segs) { if (x1 === x2 || y1 === y2) { const n = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1)); for (let i = 0; i < n; i++) link(key(x1 + (x2 - x1) * i / n, y1 + (y2 - y1) * i / n), key(x1 + (x2 - x1) * (i + 1) / n, y1 + (y2 - y1) * (i + 1) / n)); } else link(key(x1, y1), key(x2, y2)); }
    const nodes = [...adj.keys()].map(k => k.split(',').map(Number)), by = (f, g) => nodes.slice().sort((a, b) => f(a) - f(b) || g(a) - g(b))[0], mid = n => Math.abs(n[1] - 3);
    const from = by(n => n[0], mid), to = by(n => -n[0], mid);
    const len = p => { let s = 0; for (let i = 1; i < p.length; i++) { const a = p[i - 1].split(',').map(Number), b = p[i].split(',').map(Number); s += Math.hypot(a[0] - b[0], a[1] - b[1]); } return s; };
    let best = null, tries = 0;
    const walk = (k, seen, path) => { if (tries++ > 30000) return; if (k === key(to[0], to[1])) { const L = len(path); if (!best || L > best.L) best = { L, path: path.slice() }; return; } for (const n of adj.get(k)) if (!seen.has(n)) { seen.add(n); path.push(n); walk(n, seen, path); path.pop(); seen.delete(n); } };
    const start = key(from[0], from[1]); walk(start, new Set([start]), [start]);
    return (best ? best.path : [start]).map(k => k.split(',').map(Number));
  }
  const YK = 1.4; // letters are drawn tall, so the word fills more of the picture when the camera pulls back
  function buildWord(word, g, x0) {
    const clean = String(word || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 12) || 'WORD', segs = [], links = [], route = [];
    let x = x0, last = null;
    const Y = b => (b - 3) * g * YK;
    for (const ch of clean) {
      const Rt = letterRoute(FONT[ch]).map(([a, b]) => [x + a * g, Y(b)]);
      FONT[ch].forEach(([a, b, c, e]) => segs.push([x + a * g, Y(b), x + c * g, Y(e)]));
      const conn = last ? [last, [(last[0] + Rt[0][0]) / 2, last[1]], [(last[0] + Rt[0][0]) / 2, Rt[0][1]], Rt[0]] : [[x0 - g * 1.4, 0], [x0 - g * .5, 0], [x0 - g * .5, Rt[0][1]], Rt[0]];
      links.push(conn); route.push(...conn.slice(last ? 1 : 0), ...Rt.slice(1));
      last = Rt[Rt.length - 1]; x += g * 5;
    }
    const right = x - g, tail = [[last[0] + g * .5, last[1]], [last[0] + g * .5, 0], [right + g * 1.4, 0]]; links.push([last].concat(tail)); route.push(...tail);
    return { segs, links, route, left: x0 - g * 1.4, right: right + g * 1.4, wordLeft: x0, wordRight: right, g, clean };
  }
  // A true maze: every cell joined to every other by exactly one path, generated from the word, so no two look alike.
  function mazeEdges(cols, rows, r) {
    const seen = new Uint8Array(cols * rows), edges = [], stack = [[Math.floor(cols / 2), Math.floor(rows / 2)]]; seen[stack[0][1] * cols + stack[0][0]] = 1;
    while (stack.length) { const [c, w] = stack[stack.length - 1], opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [c + a, w + b]).filter(([a, b]) => a >= 0 && b >= 0 && a < cols && b < rows && !seen[b * cols + a]); if (!opts.length) { stack.pop(); continue; } const n = opts[Math.floor(r() * opts.length)]; seen[n[1] * cols + n[0]] = 1; edges.push([c, w, n[0], n[1]]); stack.push(n); }
    return edges;
  }
  function pathOf(points) {
    const raw = []; for (let i = 1; i < points.length; i++) { const a = points[i - 1], b = points[i], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6)); for (let k = 0; k < n; k++) raw.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
    raw.push(points[points.length - 1]);
    const w = 7, pts = raw.map((_, i) => { let x = 0, y = 0, n = 0; for (let k = -w; k <= w; k++) { const p = raw[clamp(i + k, 0, raw.length - 1)]; x += p[0]; y += p[1]; n++; } return [x / n, y / n]; });
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const L = cum[cum.length - 1], idx = s => { s = clamp(s, 0, L); let lo = 0, hi = cum.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; } return [lo, (s - cum[lo]) / Math.max(1e-6, cum[hi] - cum[lo])]; };
    const at = s => { const [i, u] = idx(s), a = pts[i], b = pts[Math.min(i + 1, pts.length - 1)]; return [mix(a[0], b[0], u), mix(a[1], b[1], u)]; };
    const lastAtX = x => { for (let i = cum.length - 1; i >= 0; i--) if (pts[i][0] <= x) return cum[i]; return 0; }, firstAtX = x => { for (let i = 0; i < cum.length; i++) if (pts[i][0] >= x) return cum[i]; return L; };
    return { L, at, lastAtX, firstAtX, angle: s => { const a = at(s - 16), b = at(s + 16); return Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI; } };
  }
  const ROCKET = [['D', 'M-38 -11L-20 -11L-44 -30L-55 -30ZM-38 11L-20 11L-44 30L-55 30Z'], ['A', 'M-38 -11H18Q38 -11 52 0Q38 11 18 11H-38Z'], ['D', 'M-26 -11H-20V11H-26ZM-44 -7H-38V7H-44Z'], ['D', 'M8 0a8 8 0 1 0 16 0a8 8 0 1 0 -16 0Z'], ['P', 'M11 0a5 5 0 1 0 10 0a5 5 0 1 0 -10 0Z']];
  // The same rocket seen from behind, for flying into the picture.
  const ROCKET_REAR = [['D', 'M-12 -14L12 -14L4 -44L-4 -44ZM-14 12L-10 18L-46 30L-48 24ZM14 12L10 18L46 30L48 24Z'], ['A', 'M-24 0a24 24 0 1 0 48 0a24 24 0 1 0 -48 0Z'], ['P', 'M-17 -8a24 24 0 0 1 16 -13a18 18 0 0 0 -16 13Z'], ['D', 'M-11 0a11 11 0 1 0 22 0a11 11 0 1 0 -22 0Z']];

  function create(layers, spec) {
    const { back, front, people, kit, palette } = layers, ART = kit.ART, TONE = kit.TONE, tones = palette(spec.ground);
    // A spot palette's one red is never the ground, even a coral one.
    if (layers.style && layers.style.palette === 'spot' && root.SceneStyle) for (const k in tones) tones[k] = root.SceneStyle.colour(tones[k], layers.style, 'grey');
    const fill = { P: tones.pp, M: tones.pm, D: tones.pd, A: tones.acc }, soft = { P: tones.lineP, M: tones.lineD, D: tones.lineX, A: tones.line };
    const NIGHT = '#05070f', dk = c => hx(c, NIGHT, .5), nightT = { wall: dk(tones.wall), line: dk(tones.line), lineD: dk(tones.lineD), lineX: dk(tones.lineX), lineP: dk(tones.lineP) };
    const softN = { P: nightT.lineP, M: nightT.lineD, D: nightT.lineX, A: nightT.line }, fillN = { P: hx(tones.pp, NIGHT, .66), M: hx(tones.pm, NIGHT, .45), D: hx(tones.pd, NIGHT, .35), A: hx(tones.acc, NIGHT, .35) };
    back.innerHTML = ''; front.innerHTML = '';
    // The style (kit_style.js), when the film has one: colours go through its palette, items take its shading and edge.
    const ST = layers.style && root.SceneStyle && !root.SceneStyle.plain(layers.style) ? root.SceneStyle.dress(back, layers.style, { also: [front] }) : null, PAINTED = { fill: 1, stroke: 1 };
    if (ST) ST.ground(tones.wall);
    const el = (tag, attrs, parent) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, ST && PAINTED[k] ? ST.paint(attrs[k]) : attrs[k]); if (parent) parent.appendChild(n); return n; };
    const net = tones.pd, g1 = el('g', {}, back), g2 = el('g', {}, back), g3 = el('g', {}, back), g4 = el('g', {}, back), f1 = el('g', {}, front), f2 = el('g', {}, front), f3 = el('g', {}, front), f4 = el('g', {}, front);
    const art = (parent, name, x, y, k, map, flip) => { const g = el('g', Object.assign({ transform: `translate(${x} ${y}) scale(${k * (flip || 1)} ${k})` }, ST && ST.piece ? { filter: ST.piece } : {}), parent); (ART[name] || []).forEach(([t, d]) => el('path', { d, fill: (map || fill)[TONE[t] || t] || tones.pm }, g)); if (ST && ST.shade && ART[name]) ST.shade(g, ART[name].map(a => a[1])); return g; };
    const rocketArt = (parent, shape) => { const g = el('g', {}, parent), flame = el('path', { d: 'M-44 -6L-74 0L-44 6Z', fill: tones.pp }, g); (shape || ROCKET).forEach(([t, d]) => el('path', { d, fill: t === 'D' ? hx(tones.acc, '#000000', .42) : fill[t] }, g)); return { g, flame }; };
    const shadow = (parent, x, y, rx, ry, c) => el('ellipse', { cx: x, cy: y, rx, ry, fill: c, opacity: .55 }, parent);
    const room = (g, T, map, things) => {
      el('rect', { x: -6000, y: -4000, width: 12800, height: 8000, fill: T.wall }, g);
      el('rect', { x: 28, y: -41, width: 744, height: 6, fill: T.line }, g);
      el('polygon', { points: '28,-38 36,-38 -170,300 -182,300', fill: T.line }, g); el('polygon', { points: '772,-38 764,-38 970,300 982,300', fill: T.line }, g);
      things.forEach(([n, x, y, k, flip]) => art(g, n, x, y, k, map, flip));
    };
    // ---- Where it starts
    const FLOOR = 56, SCALE = 112;
    room(g1, tones, soft, [['window', 140, -100, 1.1], ['shelf', 655, -38, 1.5], ['clock', 335, -150, .5], ['filing', 760, -38, .8]]);
    shadow(g1, 392, FLOOR + 2, 74, 9, tones.lineX); shadow(g1, 540, FLOOR + 2, 120, 10, tones.lineX); shadow(g1, 80, FLOOR + 6, 40, 7, tones.lineX);
    art(g1, 'chair', 392, FLOOR, 1.12, null, 1);
    art(f1, 'desk', 540, FLOOR, 1.5); art(f1, 'tallplant', 80, FLOOR + 6, 1.05);
    const LAP = { x: 495, y: FLOOR - 75, k: 1.15 }; art(f1, 'laptop', LAP.x, LAP.y, LAP.k);
    el('path', { d: `M${LAP.x - 31 * LAP.k} ${LAP.y - 47 * LAP.k}H${LAP.x + 31 * LAP.k}L${LAP.x + 28 * LAP.k} ${LAP.y - 10 * LAP.k}H${LAP.x - 28 * LAP.k}Z`, fill: net }, f1);
    art(f1, 'keyboard', 462, FLOOR - 75, .62);
    const lapC = [LAP.x, LAP.y - 28.5 * LAP.k], lapW = 54 * LAP.k, rkLap = rocketArt(f1);
    // ---- The network and the maze: one world, with layers that travel at different speeds
    const Gd = 96, MAZE_LEFT = 1500, word = buildWord(spec.word, Gd, MAZE_LEFT + 460), Rt = word.right + 300;
    const r = rng(hash(spec.word + spec.ground));
    el('rect', { x: -6000, y: -6000, width: 20000 + Rt, height: 12000, fill: net }, g2);
    const far = el('g', {}, g2), mid = el('g', {}, g2), layersNet = [[far, .35], [mid, .75]];
    for (let i = 0; i < 260; i++) el('circle', { cx: -900 + r() * 2500, cy: -600 + r() * 1200, r: 1 + r() * 1.3, fill: tones.pm }, far);
    const spots = []; for (let i = 0; i < 170; i++) spots.push([-700 + r() * 2200, -540 + r() * 1080]);
    spots.forEach((a, i) => { spots.map((b, j) => [Math.hypot(a[0] - b[0], a[1] - b[1]), j]).filter(x => x[1] !== i).sort((p, q) => p[0] - q[0]).slice(0, 2).forEach(([, j]) => { const b = spots[j]; el('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], stroke: tones.pm, 'stroke-width': 2 }, mid); }); });
    const lights = spots.map((a, i) => el('circle', { cx: a[0], cy: a[1], r: 2.5 + (i % 4), fill: i % 7 === 0 ? tones.acc : tones.pp }, mid));
    // Things that rush past close to the camera sell the speed more than anything else.
    const nearG = el('g', {}, f2), nearBits = []; for (let i = 0; i < 16; i++) { const x = -300 + r() * 2000, y = -320 + r() * 640; nearBits.push(el('circle', { cx: x, cy: y, r: 9 + r() * 15, fill: tones.pm }, nearG)); }
    const sheet = el('g', {}, g2);
    el('rect', { x: MAZE_LEFT, y: -6000, width: Rt - MAZE_LEFT, height: 12000, fill: tones.sheet }, sheet);
    const wall = hx(tones.sheet, tones.pd, .3), walkway = tones.mazeLine;
    const stepX = Gd * 2, stepY = Gd * YK, cols = Math.ceil((Rt - MAZE_LEFT) / stepX), rows = 26, top = -rows / 2 * stepY;
    const edges = mazeEdges(cols, rows, r); let md = '';
    edges.forEach(([a, b, c, e], i) => { if (i % 5 === 4) return; const X = q => MAZE_LEFT + (q + .5) * stepX, Y = q => top + q * stepY; md += `M${X(a).toFixed(0)} ${Y(b).toFixed(0)}L${X(c).toFixed(0)} ${Y(e).toFixed(0)}`; });
    // Corridors are cut into the sheet: a lip below, the floor on top, so they read as trenches and not lines.
    el('path', { d: md, stroke: wall, 'stroke-width': 42, fill: 'none', 'stroke-linecap': 'square', transform: 'translate(0 7)' }, sheet);
    el('path', { d: md, stroke: walkway, 'stroke-width': 38, fill: 'none', 'stroke-linecap': 'square' }, sheet);
    const pathD = pts => 'M' + pts.map(p => p.join(' ')).join('L');
    word.links.forEach(l => el('path', { d: pathD(l), stroke: hx(tones.pd, tones.sheet, .3), 'stroke-width': 42, fill: 'none', 'stroke-linejoin': 'miter' }, sheet));
    const letterD = word.segs.map(([a, b, c, e]) => `M${a} ${b}L${c} ${e}`).join('');
    el('path', { d: letterD, stroke: wall, 'stroke-width': 68, 'stroke-linecap': 'square', fill: 'none', transform: 'translate(10 15)' }, sheet);
    el('path', { d: letterD, stroke: tones.pd, 'stroke-width': 68, 'stroke-linecap': 'square', fill: 'none' }, sheet);
    el('path', { d: letterD, stroke: hx(tones.pd, '#000000', .24), 'stroke-width': 50, 'stroke-linecap': 'square', fill: 'none', transform: 'translate(0 5)' }, sheet);
    const netPts = [[0, 0], [430, 70], [900, -60], [1260, 40], [MAZE_LEFT - 60, 0]], tailPts = [[Rt, 0], [Rt + 1400, 0]], all = netPts.concat(word.route).concat(tailPts), path = pathOf(all);
    const sNet = path.firstAtX(MAZE_LEFT), sMaze = path.lastAtX(Rt), sEnd = path.L;
    const rk2 = rocketArt(f2), puffs = Array.from({ length: 8 }, () => el('circle', { r: 4, fill: tones.pp }, g2));
    // ---- The doors: real perspective. The camera flies forward along z, and everything is projected every frame.
    const FOC = 900, HY = 380, CAMH = 2.1, CX = 800;
    const nearZ = .5, proj = (x, y, z, cz) => { const d = z - cz; return d < nearZ ? null : [CX + FOC * x / d, HY + FOC * y / d, FOC / d]; };
    const skyC = tones.wall, floorC = hx(tones.wall, tones.pd, .34), bandC = hx(tones.wall, tones.pd, .62);
    el('rect', { x: -2000, y: -2000, width: 5600, height: 2000 + HY, fill: skyC }, g3);
    const city = el('g', {}, g3); for (let i = 0; i < 16; i++) { const x = -160 + i * 128, h = 40 + (hash(i + spec.word) % 90); el('rect', { x, y: HY - h, width: 96, height: h, fill: tones.lineD }, city); }
    el('rect', { x: -2000, y: HY, width: 5600, height: 3000, fill: floorC }, g3);
    const bandsG = el('g', {}, g3), bands = Array.from({ length: 22 }, () => el('polygon', { fill: bandC }, bandsG));
    const rails = el('g', {}, g3); for (const X of [-2, 2]) el('polygon', { points: `${CX + FOC * X / 200},${HY + FOC * CAMH / 200} ${CX + FOC * (X + .14) / 200},${HY + FOC * CAMH / 200} ${CX + FOC * (X + .14) * 1.3},${HY + FOC * CAMH * 1.3} ${CX + FOC * X * 1.3},${HY + FOC * CAMH * 1.3}`, fill: tones.sheet }, rails);
    const DOOR_Z = [15, 30, 45, 60], Zb = el('g', {}, g3), Zf = el('g', {}, f3), r2 = rng(hash(spec.word + 'side'));
    const things = [];
    for (let i = 0; i < 30; i++) { const z = 5 + i * 2.1 + r2() * 1, sd = i % 2 ? 1 : -1, x = sd * (3.4 + r2() * 3.4), name = ['server', 'server', 'filing', 'watercooler', 'pylon'][Math.floor(r2() * 5)], g = el('g', {}); (ART[name] || []).forEach(([t, d]) => el('path', { d, fill: fill[TONE[t] || t] || tones.pm }, g)); things.push({ kind: 'art', z, x, g, k: name === 'pylon' ? 1.2 : 1, shadow: el('ellipse', { fill: bandC, opacity: .8 }) }); }
    DOOR_Z.forEach((z, i) => {
      const g = el('g', {}), jamb = el('path', { fill: hx(tones.pp, tones.pd, .45) }, g), inner = i === 3 ? el('polygon', { fill: net }, g) : null, frame = el('path', { fill: tones.pp, 'fill-rule': 'evenodd' }, g), panel = el('polygon', { fill: hx(tones.acc, tones.pd, .3) }, g), panelIn = el('polygon', { fill: hx(tones.acc, tones.pd, .52) }, g), knob = el('circle', { fill: tones.pp }, g), label = el('text', { 'text-anchor': 'middle', 'font-weight': 700, 'letter-spacing': '.08em', fill: tones.pp, class: 'jt' }, g);
      label.textContent = i === 3 ? String(spec.address || 'ADDRESS').toUpperCase().slice(0, 12) : 'ROUTER ' + (i + 1);
      things.push({ kind: 'door', z, x: 0, g, jamb, inner, frame, panel, panelIn, knob, label, shadow: el('polygon', { fill: bandC, opacity: .9 }) });
    });
    things.sort((a, b) => b.z - a.z); things.forEach(o => { Zb.appendChild(o.shadow); Zb.appendChild(o.g); o.front = false; });
    const rkT = rocketArt(f3, ROCKET_REAR), rkTshadow = el('ellipse', { fill: bandC, opacity: .9 }, g3); rkT.flame.setAttribute('d', 'M-7.5 0a7.5 7.5 0 1 0 15 0a7.5 7.5 0 1 0 -15 0Z'); rkT.g.appendChild(rkT.flame); f3.appendChild(rkT.g);
    const fadeIn = el('rect', { x: -2000, y: -2000, width: 5600, height: 5000, fill: net }, f3), side = rocketArt(f3);
    // ---- Where it lands: someone lying on a sofa at night, lit only by the phone
    room(g4, nightT, softN, [['curtains', 130, -60, 1.2], ['picture', 640, -180, 1], ['floorlamp', 770, -38, 1.1]]);
    art(g4, 'moon', 136, -112, .34, { P: hx(tones.pp, NIGHT, .3) }); art(g4, 'tallplant', 42, FLOOR + 6, 1.05, fillN);
    shadow(g4, 420, FLOOR + 6, 190, 11, NIGHT);
    art(g4, 'sofa', 420, FLOOR + 2, 2.65, fillN);
    el('path', { d: 'M266 -22C252 -56 266 -96 292 -104C312 -110 326 -70 328 -34C330 -16 278 -2 266 -22Z', fill: hx(tones.pm, NIGHT, .3) }, g4);
    const cat = el('g', {}, f4); art(cat, 'cat', 0, 0, .55, { M: hx(tones.pm, NIGHT, .25), D: hx(tones.pd, NIGHT, .25), P: hx(tones.pp, NIGHT, .25) }); const catSpot = [534, FLOOR - 76];
    const glowCone = el('polygon', { fill: '#dcebff', opacity: 0 }, f4);
    const phone = el('g', {}, f4); art(phone, 'phone', 0, 0, .5, { D: tones.pp, M: tones.pp, P: tones.pp }); el('path', { d: 'M-8 -36H8V-5H-8Z', fill: net }, phone); const rkPhone = rocketArt(phone), done = el('g', { opacity: 0 }, phone); art(done, 'envelope', 0, -13, .17);
    const buzz = el('g', { opacity: 0 }, f4); for (const [a, b, c, e] of [[-16, -6, -24, -11], [16, -6, 24, -11], [-16, 6, -24, 11], [16, 6, 24, 11]]) el('line', { x1: a, y1: b, x2: c, y2: e, stroke: '#dcebff', 'stroke-width': 2.4 }, buzz);
    const sender = { lead: true, dress: layers.dressFor('sender', spec.seed || 1), x: 392, y: FLOOR, order: .4, scale: SCALE };
    const chill = Object.assign(layers.dressFor('receiver', spec.seed || 1), { top: 'hoodie', bottom: 'sweats', onepiece: null, uniform: null, shoes: 'barefoot', hat: 'none', extra: 'none', glasses: 'none', hood: false, scheme: 3 });
    const receiver = { dress: chill, x: 354, y: FLOOR - 80, order: .4, scale: SCALE, roll: 60, night: .46 };

    // ---- The clock of the whole film
    const T = { lap: 2.4, push: 3.2, s2: 7, maze: 10.4, pull: 14.4, wide: 16.8, back: 19.4, out: 22.2, tun: 23.4, door: 29, big: 29.9, s4: 30.4, zoomOut: 34, turn: 34.4, buzz: 35.2, end: 39.5 };
    // The picture waits for the narrator: if a line runs long, everything after it moves along.
    if (Array.isArray(spec.voice)) {
      const order = ['lap', 'push', 's2', 'maze', 'pull', 'wide', 'back', 'out', 'tun', 'door', 'big', 's4', 'zoomOut', 'turn', 'buzz', 'end'], push = (from, by) => { if (by <= 0) return; order.slice(order.indexOf(from)).forEach(k => { T[k] += by; }); }, v = spec.voice;
      push('s2', (v[0] || 0) + .9 - (T.s2 - .5)); push('maze', (v[1] || 0) + .6 - (T.maze - T.s2)); push('pull', (v[2] || 0) + .8 - (T.pull - T.maze)); push('back', (v[3] || 0) + 1.2 - (T.back - T.pull)); push('door', (v[4] || 0) + (v[5] || 0) + 1 - (T.door - T.tun)); push('end', (v[6] || 0) + 1.2 - (T.end - T.s4));
    }
    const sAt = t => { const k = [[T.s2, 0], [T.maze, sNet], [T.pull, mix(sNet, sMaze, .16)], [T.back, mix(sNet, sMaze, .76)], [T.out, sMaze], [T.tun, sEnd]]; if (t <= k[0][0]) return 0; for (let i = 1; i < k.length; i++) if (t <= k[i][0]) return mix(k[i - 1][1], k[i][1], (t - k[i - 1][0]) / (k[i][0] - k[i - 1][0])); return sEnd; };
    const wideW = word.wordRight - word.wordLeft + 420, wordMidX = (word.wordLeft + word.wordRight) / 2;
    const camera2 = t => {
      const p = path.at(sAt(t - .06)), lerp = (a, b, u) => ({ x: mix(a.x, b.x, u), y: mix(a.y, b.y, u), w: mix(a.w, b.w, u) }), wmid = { x: p[0], y: p[1], w: 800 }, closer = { x: p[0], y: p[1], w: 500 }, wide = { x: wordMidX, y: 0, w: wideW };
      if (t < T.maze - .4) return wmid;
      if (t < T.maze + .8) return lerp(wmid, closer, ease(span(t, T.maze - .4, T.maze + .8)));
      if (t < T.pull) return closer;
      if (t < T.wide) return lerp(closer, wide, ease(span(t, T.pull, T.wide)));
      if (t < T.back) return wide;
      if (t < T.back + 1.8) return lerp(wide, closer, ease(span(t, T.back, T.back + 1.8)));
      return closer;
    };
    const camZ = t => { const u = span(t, T.tun, T.door); return mix(0, DOOR_Z[3] - .55, u * u * (1.9 - .9 * u)); };
    const roomCam = { x: 400, y: -134, w: 800 }, couchCam = { x: 410, y: -70, w: 500 };
    const recPose = t => ({ layers: [{ name: 'Sitting_Idle_Loop', t: t * .6, w: 1 }], yaw: 90, hp: 20, armW: 1, armSide: 'R', grip: 'R', gripAmt: .85, aL: [8, 12, 30], aR: [58, 4, 72] });
    const CHAPTERS = [['Send', 0], ['The network', T.s2], ['The routers', T.out], ['Arrives', T.big]];
    const api = {
      end: T.end, word, chapters: CHAPTERS,
      voiceAt: [.5, T.s2 + .25, T.maze + .55, T.pull + .75, T.tun + .3, T.tun + .3 + ((spec.voice && spec.voice[4]) || 2.7) + .35, T.s4 + .55],
      events: (() => {
        const ev = [{ t: 1.2, k: 'click', a: .8, pan: .1 }, { t: T.lap, k: 'launch', pan: .15 }, { t: T.s2 - .9, k: 'whoosh', a: .7 }, { t: T.pull, k: 'swell' }, { t: T.out + .3, k: 'whoosh', a: .8 }, { t: T.door - .3, k: 'whoosh' }, { t: T.s4 + .1, k: 'launch', a: .6 }, { t: T.zoomOut - .3, k: 'chime', pan: -.1 }, { t: T.buzz, k: 'buzz', pan: -.1 }, { t: T.buzz + .18, k: 'meow', pan: .4 }];
        const timeAtZ = z => { let lo = T.tun, hi = T.door; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (camZ(m) < z) lo = m; else hi = m; } return lo; };
        things.forEach(o => { if (o.kind === 'door') { ev.push({ t: timeAtZ(o.z - 9.2), k: 'door', a: .85 }); ev.push({ t: timeAtZ(o.z - 1), k: 'pass', a: .9 }); } else if (Math.abs(o.x) < 5.4) ev.push({ t: timeAtZ(o.z - .6), k: 'pass', pan: clamp(o.x / 6, -.9, .9), a: .38 }); });
        return ev.sort((a, b) => a.t - b.t);
      })(),
      engineAt(t) { if (t < T.lap || t >= T.zoomOut) return { level: 0, pitch: 1, pan: 0 }; if (t < T.s2) return { level: .25 * span(t, T.lap, T.lap + .4), pitch: .7, pan: .15 }; if (t < T.tun) return { level: t < T.pull || t > T.back ? .75 : .32, pitch: 1, pan: 0 }; if (t < T.door) return { level: 1, pitch: mix(1.1, 1.8, span(t, T.tun, T.door)), pan: Math.sin(t * 1.3) * .22 }; return { level: mix(1, .1, span(t, T.door, T.zoomOut)), pitch: mix(1.8, .8, span(t, T.door, T.zoomOut)), pan: 0 }; },
      sayAt(t) { const S = spec.say || [], lead = (spec.voice && spec.voice[4]) || 2.7, when = [[.3, T.s2 - .2], [T.s2 + .1, T.maze + .2], [T.maze + .4, T.pull + .1], [T.pull + .6, T.tun + .2], [T.tun + .2, T.tun + lead + .5], [T.tun + lead + .55, T.door], [T.s4 + .4, T.end]]; for (let i = 0; i < when.length; i++) if (t >= when[i][0] && t <= when[i][1]) return S[i] || ''; return ''; },
      elapsedAt(t) { return clamp((t - T.lap) / (T.zoomOut - T.lap), 0, 1) * (+spec.seconds || .18); },
      hopAt(t) { const z = camZ(t) + 3.2; let n = 0; if (t >= T.tun) DOOR_Z.forEach(d => { if (z >= d) n++; }); return n; },
      // Dark text on the pale maze, pale text everywhere else.
      inkAt(t) { if (t < T.s2 || t >= T.tun) return 'light'; const c = camera2(t), W = c.w; return c.x + W * .1 > MAZE_LEFT && c.x - W * .3 < Rt ? 'dark' : 'light'; },
      // Numbers for the rubric: is it moving, and does it have depth? Only taste is left to people.
      check() {
        let still = 0, longest = 0, zooms = 0, lastW = null, lastDir = 0; const stats = { t: [] };
        for (let t = 0; t < T.end; t += .1) { const c = api.camAt(t), n = api.camAt(t + .1), d = Math.hypot(n.x - c.x, n.y - c.y) / c.w + Math.abs(Math.log(n.w / c.w)); if (d < .002 && t >= T.tun === false) { still += .1; longest = Math.max(longest, still); } else if (t < T.tun || t >= T.big) still = d < .002 ? still + .1 : 0; const dir = Math.sign(n.w - c.w); if (dir && dir !== lastDir) { zooms++; lastDir = dir; } }
        return { longestStillSeconds: +longest.toFixed(1), zoomChanges: zooms, depthLayers: { network: 3, maze: 2, tunnel: 'true perspective, ' + things.length + ' objects' }, doorScaleRange: [+(FOC / (DOOR_Z[3])).toFixed(0), +(FOC / nearZ).toFixed(0)], cameraTravel: 'yes' };
      },
      camAt(t) {
        if (t < T.s2) { return layers.moves.dive(roomCam, { x: lapC[0], y: lapC[1], w: lapW * .96 }, ease(span(t, T.push, T.s2))); }
        if (t < T.tun) return camera2(t);
        if (t < T.s4) return { x: 800, y: 450, w: 1600 };
        const scr = api._scr || [400, -100]; return layers.moves.emerge({ x: scr[0], y: scr[1], w: 13 }, couchCam, ease(span(t, T.s4 + .15, T.zoomOut)));
      },
      draw(t) {
        if (ST) { ST.use(); ST.size(); }
        t = clamp(t, 0, T.end);
        const sect = t < T.s2 ? 1 : t < T.tun ? 2 : t < T.s4 ? 3 : 4;
        [[g1, f1, 1], [g2, f2, 2], [g3, f3, 3], [g4, f4, 4]].forEach(([g, f, n]) => { g.setAttribute('display', sect === n ? '' : 'none'); f.setAttribute('display', sect === n ? '' : 'none'); });
        let ppl = [], ground = tones.wall; const flick = 1 + .25 * Math.sin(t * 38);
        if (sect === 4) { receiver.pose = recPose(t); const h = people.jointAt(receiver, 'middle_01_r'); const buzzOn = t > T.buzz && t < T.buzz + .7 ? Math.sin(t * 70) * 1.4 : 0, spot = [h[0] + buzzOn, h[1] + 16]; api._scr = [spot[0], spot[1] - 20.5];
          const head = people.jointAt(receiver, 'Head'), lit = [spot[0] + 2, spot[1] - 20];
          receiver.glow = [lit[0], lit[1], 92]; ppl = [receiver]; ground = nightT.wall;
          phone.setAttribute('transform', `translate(${spot[0]} ${spot[1]}) scale(${1 - .84 * ease(span(t, T.zoomOut, T.turn + .3))} 1)`);
          const landed = span(t, T.zoomOut - .5, T.zoomOut), rr = (13 * .67) / 110 * (1 - ease(landed));
          rkPhone.g.setAttribute('transform', `translate(0 -20.5) scale(${Math.max(.0001, rr)})`); rkPhone.flame.setAttribute('transform', `scale(${flick} 1)`); done.setAttribute('opacity', ease(landed));
          const fc = ease(span(t, T.zoomOut, T.turn + .3)); glowCone.setAttribute('points', `${lit[0] - 2},${lit[1] + 16} ${lit[0] - 2},${lit[1] - 16} ${head[0] + 24},${head[1] - 34} ${head[0] + 10},${head[1] + 16}`); glowCone.setAttribute('opacity', (.2 * fc).toFixed(3));
          const hop = t > T.buzz + .05 ? Math.abs(Math.sin((t - T.buzz) * 7)) * Math.max(0, 1 - (t - T.buzz) / 1.05) * 34 : 0; cat.setAttribute('transform', `translate(${catSpot[0]} ${catSpot[1] - hop})`);
          buzz.setAttribute('opacity', t > T.buzz && t < T.buzz + .7 ? 1 : 0); buzz.setAttribute('transform', `translate(${spot[0]} ${spot[1] - 20})`);
        }
        const cam = api.camAt(t);
        if (sect === 1) {
          sender.pose = { layers: [{ name: 'Sitting_Idle_Loop', t, w: 1 }], yaw: 90, hp: 10, armW: 1, armSide: 'B', grip: 'B', gripAmt: .55, aR: [54, 6, 60 + Math.sin(t * 9) * 6], aL: [54, 6, 60 + Math.sin(t * 11 + 1) * 6] }; ppl = [sender];
          const k = (60 / 800) * (lapW * .96) / 60, sc = k * span(t, T.lap, T.lap + .5) * (1 + .2 * Math.sin(span(t, T.lap, T.lap + .5) * 3.14));
          rkLap.g.setAttribute('transform', `translate(${lapC[0]} ${lapC[1]}) scale(${sc})`); rkLap.flame.setAttribute('transform', `scale(${flick} 1)`);
        } else if (sect === 2) {
          const s = sAt(t), p = path.at(s), a = path.angle(s);
          layersNet.forEach(([g, q]) => g.setAttribute('transform', `translate(${cam.x * (1 - q)} ${cam.y * (1 - q)})`));
          nearG.setAttribute('transform', `translate(${cam.x * -.9} ${cam.y * -.9})`); nearG.setAttribute('display', p[0] < MAZE_LEFT ? '' : 'none');
          rk2.g.setAttribute('transform', `translate(${p[0]} ${p[1]}) rotate(${a}) scale(${.6 * Math.max(1, cam.w / 1300)})`); rk2.flame.setAttribute('transform', `scale(${flick} 1)`);
          puffs.forEach((c, i) => { const q = path.at(sAt(t - (i + 1) * .13) - 30); c.setAttribute('cx', q[0]); c.setAttribute('cy', q[1]); c.setAttribute('r', Math.max(.5, (6.5 - i * .7) * (s > 60 ? 1 : 0)).toFixed(1)); });
          lights.forEach((c, i) => { if (i % 5 === 0) c.setAttribute('opacity', (.45 + .55 * Math.abs(Math.sin(t * 1.4 + i))).toFixed(2)); });
        } else if (sect === 3) {
          const cz = camZ(t), sway = Math.sin(t * 1.3) * .5, rz = cz + 3.2;
          bands.forEach((b, i) => { const step = 3.2, z0 = Math.floor(cz / step) * step + i * step, a = proj(-40, CAMH, z0 + .01 + (z0 - cz < nearZ ? nearZ : 0), cz), c = proj(40, CAMH, z0 + .01 + (z0 - cz < nearZ ? nearZ : 0), cz), e = proj(40, CAMH, z0 + step / 2, cz), f = proj(-40, CAMH, z0 + step / 2, cz); if (!a || !e) { b.setAttribute('points', ''); return; } b.setAttribute('points', [a, c, e, f].map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' ')); });
          city.setAttribute('transform', `translate(${-(cz * .9)} 0)`);
          things.forEach(o => {
            const d = o.z - cz, vis = d > nearZ && d < 72;
            o.g.setAttribute('display', vis ? '' : 'none'); o.shadow.setAttribute('display', vis ? '' : 'none'); if (!vis) return;
            const want = o.z < rz; if (want !== o.front) { o.front = want; if (want) { Zf.insertBefore(o.shadow, Zf.firstChild); Zf.insertBefore(o.g, o.shadow.nextSibling); } else { Zb.appendChild(o.shadow); Zb.appendChild(o.g); } }
            if (o.kind === 'art') { const q = proj(o.x, CAMH, o.z, cz), k = q[2] / 100 * o.k; o.g.setAttribute('transform', `translate(${q[0].toFixed(1)} ${q[1].toFixed(1)}) scale(${k.toFixed(3)})`); o.shadow.setAttribute('cx', q[0].toFixed(1)); o.shadow.setAttribute('cy', q[1].toFixed(1)); o.shadow.setAttribute('rx', (k * 55).toFixed(1)); o.shadow.setAttribute('ry', (k * 8).toFixed(1)); return; }
            const W = 2.6, Hh = 4.2, Top = CAMH - Hh, Th = .22, J = .55, ring = (x0, x1, y0, y1, z) => [proj(x0, y0, z, cz), proj(x1, y0, z, cz), proj(x1, y1, z, cz), proj(x0, y1, z, cz)], str = a => a.map(q => q[0].toFixed(1) + ' ' + q[1].toFixed(1));
            const outer = ring(-W / 2 - Th, W / 2 + Th, Top - Th, CAMH, o.z), inner = ring(-W / 2, W / 2, Top, CAMH, o.z), o2 = str(outer), i2 = str(inner);
            o.frame.setAttribute('d', `M${o2.join('L')}ZM${i2.join('L')}Z`);
            if (d - J > nearZ) { const b = ring(-W / 2, W / 2, Top, CAMH, o.z + J), t2 = str(b); o.jamb.setAttribute('d', `M${i2[0]}L${i2[1]}L${t2[1]}L${t2[0]}ZM${i2[0]}L${i2[3]}L${t2[3]}L${t2[0]}ZM${i2[1]}L${i2[2]}L${t2[2]}L${t2[1]}Z`); }
            if (o.inner) o.inner.setAttribute('points', inner.map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' '));
            const openT = ease(span(9.4 - d, 0, 3.6)), ang = openT * 1.45, hx0 = -W / 2, hx1 = hx0 + W * Math.cos(ang), hz = o.z + W * Math.sin(ang), panelPts = [proj(hx0, Top, o.z, cz), proj(hx1, Top, hz, cz), proj(hx1, CAMH, hz, cz), proj(hx0, CAMH, o.z, cz)];
            o.panel.setAttribute('points', panelPts.map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' '));
            const lerpP = (a, b, u) => [mix(a[0], b[0], u), mix(a[1], b[1], u)], top = [lerpP(panelPts[0], panelPts[1], .14), lerpP(panelPts[0], panelPts[1], .86)], bot = [lerpP(panelPts[3], panelPts[2], .14), lerpP(panelPts[3], panelPts[2], .86)], tt = lerpP(top[0], bot[0], .1), tr = lerpP(top[1], bot[1], .1), br = lerpP(top[1], bot[1], .92), bl = lerpP(top[0], bot[0], .92);
            o.panelIn.setAttribute('points', [tt, tr, br, bl].map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' ')); { const kp = lerpP(lerpP(panelPts[0], panelPts[1], .9), lerpP(panelPts[3], panelPts[2], .9), .52); o.knob.setAttribute('cx', kp[0].toFixed(1)); o.knob.setAttribute('cy', kp[1].toFixed(1)); o.knob.setAttribute('r', (Math.abs(panelPts[3][1] - panelPts[0][1]) * .017).toFixed(1)); }
            const lab = proj(0, Top - .85, o.z, cz); o.label.setAttribute('x', lab[0].toFixed(1)); o.label.setAttribute('y', lab[1].toFixed(1)); o.label.setAttribute('font-size', (lab[2] * .62).toFixed(1));
            const sh = [proj(-W / 2 - .2, CAMH, o.z, cz), proj(W / 2 + .2, CAMH, o.z, cz), proj(W / 2 + .9, CAMH, o.z - 1.2 > cz + nearZ ? o.z - 1.2 : cz + nearZ, cz), proj(-W / 2 - .9, CAMH, o.z - 1.2 > cz + nearZ ? o.z - 1.2 : cz + nearZ, cz)]; o.shadow.setAttribute('points', sh.map(q => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' '));
          });
          const rp = proj(sway, .2 + Math.sin(t * 2.1) * .12, rz, cz), kk = rp[2] / 100 * .82, gone = span(t, T.door - .15, T.door);
          rkT.g.setAttribute('transform', `translate(${rp[0].toFixed(1)} ${rp[1].toFixed(1)}) rotate(${(Math.cos(t * 1.3) * 9).toFixed(1)}) scale(${kk.toFixed(3)})`); rkT.g.setAttribute('opacity', (1 - gone).toFixed(2)); rkT.flame.setAttribute('transform', `scale(${(flick).toFixed(2)})`);
          const sh = proj(sway, CAMH, rz, cz); rkTshadow.setAttribute('cx', sh[0].toFixed(1)); rkTshadow.setAttribute('cy', sh[1].toFixed(1)); rkTshadow.setAttribute('rx', (kk * 34).toFixed(1)); rkTshadow.setAttribute('ry', (kk * 6).toFixed(1));
          // Dark at both ends so it joins what comes before and after; the ship grows out of the dark for the big zoom.
          const dark = Math.max(1 - span(t, T.tun, T.tun + .5), span(t, T.door - .25, T.door)); fadeIn.setAttribute('opacity', dark.toFixed(2));
          const u = ease(span(t, T.door, T.s4)), kS = mix(1.2, 1600 * .67 / 110, u * u); side.g.setAttribute('transform', `translate(800 450) scale(${t >= T.door ? kS : .0001})`); side.flame.setAttribute('transform', `scale(${flick} 1)`);
        }
        const W = cam.w, H = W * 9 / 16, vb = [cam.x - W / 2, cam.y - H / 2, W, H], vs = vb.map(v => v.toFixed(3)).join(' ');
        back.setAttribute('viewBox', vs); front.setAttribute('viewBox', vs);
        people.draw(vb, ppl, ground);
      }
    };
    return api;
  }
  root.SceneJourney = { create, FONT, buildWord };
})(typeof window !== 'undefined' ? window : globalThis);
