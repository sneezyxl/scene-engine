/* The style: how the picture is drawn, chosen one slot at a time, the way the wardrobe dresses people. The tone
   (kit_tone.js) grades the finished frame; a style changes the drawing itself, so labels and text stay as they are.
   Slots, each a short list of choices:
     palette  ground: the ground's own tints; pastel: lifted and softened; bold: stronger colour, deeper darks;
              spot: everything grey but one red, which the lead person wears and the strong reds keep
     line     none; ink: a dark line round every part; fine: a thinner one; cut: a pale cut edge and a drop shadow, like paper;
              pale: a thin light line, like a blueprint's white
     shading  flat: flat objects (people keep their one soft band, as always); cel: a hard shadow band;
              soft: a gentle fall-off; halftone: printed dots in the shadow; hatch: lines in the shadow, drawn by hand
     texture  none; paper: a paper grain over the picture; rough: that grain, and edges that wobble a little, cut by hand
     timing   smooth; twos: the picture changes 12 times a second; threes: 8 times, like stop motion
   A preset is one choice per slot, and may bring a tone (kit_tone.js) that the film uses unless its form names its own.
   A form names a preset, never the slots, and the numbers stay the engine's, so nothing a form says becomes markup.
   A film can change style part-way: form.style_changes, such as [{ "from": 3, "style": "noir" }], changes to that style
   where the third spoken line's part begins. "via" says how: "cut" (the default), "fade" (the new style dissolves in
   over 0.8 s) or "wipe" (it sweeps in from the left over 0.6 s). During a fade or wipe both styles are drawn: one
   drawing can't be half in two styles, but two drawings can be shown at once.
   SceneStyle.pick(form, pin)       the slots for a film: the form's style, or ?style= in the address (which may add
                                    slot:choice pairs to try one slot, such as ?style=comic,line:fine)
   SceneStyle.plan(form, lineAt, pin)  every style the film uses: .list (the slots of each, the first being pick's),
                                    .at(t) (which of them plays at that time), .mix(t) (the same, with .from and .u, how far
                                    in, while a fade or wipe is under way), .tones(form) (the tone changes the styles bring).
                                    lineAt(n) is when the part holding spoken line n starts. ?style= pins one for the film
   SceneStyle.films(nodes, make, first)  the film's drawings, one per style it uses or a viewer picks (see below)
   SceneStyle.label(name)           a preset's name as a viewer reads it
   SceneStyle.colour(hex, slots, keep)  a colour through the palette slot; keep: true, a spot palette leaves it as it
                                    is; 'grey', it goes grey even if red (a ground, which is never the one colour)
   SceneStyle.time(t, slots)        the time the picture is drawn at, through the timing slot
   SceneStyle.paper()               the paper grain, as an image URL, made from a fixed seed
   SceneStyle.ink(ground, slots)    the line's colour on a ground; SceneStyle.sheet(ground) the cut edge's
   SceneStyle.toned(form, slots)    the form with the preset's tone, for SceneTone.plan, when the form names none
   SceneStyle.dress(svg, slots, o)  what a drawing needs to take the style: a colour mapper, the ink rule, the cut or rough
                                    filter and the shadow band (used by the follow and journey films)
   SceneStyle.KEEP                  the red a spot palette dresses the lead person in
   SceneStyle.layer({ over, before, canvas }, slots)  the parts that sit on the page: the grain, and the edge round people;
                                    .set(slots) changes them to another style's */
(function (root) {
  const SLOTS = {
    palette: ['ground', 'pastel', 'bold', 'spot'],
    line: ['none', 'ink', 'fine', 'cut', 'pale'],
    shading: ['flat', 'cel', 'soft', 'halftone', 'hatch'],
    texture: ['none', 'paper', 'rough'],
    timing: ['smooth', 'twos', 'threes']
  };
  // Generic looks, named for what they are. "plain" is the usual look and changes nothing.
  const PRESETS = {
    plain: {},
    picture_book: { palette: 'pastel', shading: 'soft', texture: 'paper' },
    comic: { palette: 'bold', line: 'ink', shading: 'halftone', timing: 'twos' },
    cutout: { line: 'cut', texture: 'rough', timing: 'threes' },
    cel: { palette: 'bold', line: 'fine', shading: 'cel' },
    // These five lean on a tone as well: the tone does the colour of the whole frame, the slots the drawing.
    noir: { line: 'ink', shading: 'cel', texture: 'paper', tone: 'noir' },
    blueprint: { line: 'pale', tone: 'blueprint' },
    zine: { palette: 'bold', line: 'ink', shading: 'halftone', texture: 'paper', timing: 'twos', tone: 'print' },
    vintage: { palette: 'pastel', line: 'fine', shading: 'halftone', texture: 'paper', tone: 'faded' },
    glow: { palette: 'bold', line: 'fine', shading: 'soft', tone: 'dream' },
    // A grey world with one red in it, which the lead person wears: the eye goes where the colour is.
    noir_red: { palette: 'spot', line: 'ink', shading: 'cel', texture: 'paper', tone: 'stark' },
    sketch: { palette: 'pastel', line: 'fine', shading: 'hatch', texture: 'paper' },
    woodcut: { palette: 'bold', line: 'ink', shading: 'hatch', texture: 'rough', tone: 'warm' }
  };
  const NAMES = Object.keys(PRESETS);
  const base = () => { const o = {}; for (const k in SLOTS) o[k] = SLOTS[k][0]; return o; };

  function pick(form, pin) {
    const s = base(), want = form && typeof form.style === 'string' && PRESETS[form.style] ? form.style : 'plain';
    const parts = typeof pin === 'string' ? pin.split(',').map(x => x.trim()).filter(Boolean) : [];
    const name = parts.length && PRESETS[parts[0]] ? parts.shift() : want;
    Object.assign(s, PRESETS[name]);
    for (const p of parts) { const [k, v] = p.split(':'); if (SLOTS[k] && SLOTS[k].includes(v)) s[k] = v; }
    s.name = name; s.tone = PRESETS[name].tone || null;
    return s;
  }
  const plain = s => !s || Object.keys(SLOTS).every(k => s[k] === SLOTS[k][0]);

  // Colours move in hue, saturation and lightness, so a ground keeps its own hue in every palette.
  const hsl = h => {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    if (!d) return [0, 0, l];
    const s = d / (1 - Math.abs(2 * l - 1)), hh = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return [hh * 60, s, l];
  };
  const hex = (h, s, l) => {
    const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2, k = Math.floor(h / 60) % 6;
    const [r, g, b] = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][k];
    return '#' + [r, g, b].map(v => Math.round(Math.max(0, Math.min(1, v + m)) * 255).toString(16).padStart(2, '0')).join('');
  };
  const clamp = v => Math.max(0, Math.min(1, v));
  const mixHex = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
  // A spot palette greys everything but strong reds and what it is told to keep, which stay as they are. KEEP is the
  // red the lead person wears.
  const KEEP = '#c0392b';
  function colour(h, s, keep) {
    if (!s || s.palette === 'ground' || typeof h !== 'string' || !/^#[0-9a-f]{6}$/i.test(h)) return h;
    const [H, S, L] = hsl(h);
    if (s.palette === 'spot') {
      if (keep === true || (keep !== 'grey' && S > .55 && (H < 12 || H > 345) && L > .18 && L < .82)) return h;
      const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255), y = .2126 * r + .7152 * g + .0722 * b;
      return hex(0, 0, y);
    }
    // Pastel also leans a little towards warm paper, the way printed colour sits on a page.
    if (s.palette === 'pastel') return mixHex(hex(H, clamp(S * .82), clamp(L + (1 - L) * .24)), '#f3e2bf', .16);
    if (s.palette === 'bold') return hex(H, clamp(S * 1.45 + .06), clamp(.5 + (L - .5) * 1.14));
    return h;
  }
  // The ink and the cut edge, from the ground. The mix is rounded the way the drawing's own mixes are.
  const mixR = (a, b, t) => { const pa = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16)), pb = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16)); return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const ink = (g, s) => (s && s.line === 'pale' ? mixR(g, '#f4f1e6', .84) : mixR(g, '#05080e', .8));
  const sheet = g => mixR(g, '#f3e7cc', .82);
  // A preset's tone, unless the form names one.
  const toned = (form, s) => (s && s.tone && !(form && form.tone) ? Object.assign({}, form, { tone: s.tone }) : form);

  // How a change arrives, and how long it takes: a cut is instant.
  const VIA = { cut: 0, fade: .8, wipe: .6 };
  // Every style a film uses, and when each plays. At most four, since each is a drawing of its own.
  function plan(form, lineAt, pin) {
    const list = [pick(form, pin)], steps = [];
    if (!pin && form && Array.isArray(form.style_changes)) for (const c of form.style_changes.slice(0, 6)) {
      if (!c || !PRESETS[c.style] || !Number.isInteger(c.from)) continue;
      const t = lineAt(c.from);
      if (t === null || t === undefined || !isFinite(t)) continue;
      let k = list.findIndex(x => x.name === c.style);
      if (k < 0) { if (list.length >= 4) continue; list.push(pick({ style: c.style })); k = list.length - 1; }
      const via = VIA[c.via] ? c.via : 'cut';
      steps.push({ t: +t, k, via, d: VIA[via] });
    }
    steps.sort((a, b) => a.t - b.t);
    // mix(t): the style playing, and while a fade or wipe is under way the one it is leaving (.from) and how far in (.u).
    const mix = t => {
      let k = 0, from = 0, x = null;
      for (const s of steps) { if (t < s.t) break; from = k; k = s.k; x = s; }
      if (!x || !x.d || from === k || t >= x.t + x.d) return { k };
      const u = (t - x.t) / x.d;
      return { k, from, u: u * u * (3 - 2 * u), via: x.via };
    };
    const at = t => mix(t).k;
    // A style's tone comes in with it, the same way, unless the form grades the film itself.
    const own = f => f && (f.tone || (Array.isArray(f.tone_changes) && f.tone_changes.length));
    const tones = f => (own(f) || !list.some(x => x.tone) ? [] : steps.map(x => (x.d ? { t: x.t, name: list[x.k].tone || 'plain', fade: x.d } : { t: x.t, name: list[x.k].tone || 'plain', cut: true })));
    return { list, steps, at, mix, tones };
  }
  /* The film's drawings, one per style, each in its own copy of the drawing layers. nodes: the layers (taken as they are
     now, before anything is drawn in them); make(slots, layers): draws the film in that style, once. first: the slots
     of the film's first style. Returns:
       film(k)          the drawing for style k, made the first time it is asked for
       plan(looks)      takes the film's own style changes (SceneStyle.plan) and makes their drawings now, so a cut
                        costs nothing while the film plays
       pin(name)        a viewer's choice: that style for the whole film, made when first chosen; no name goes back
                        to the film's own. .pinned() is the chosen name, or null
       at(t)            shows the drawing whose turn it is and returns { look, film, layers }. While a fade or wipe is
                        under way it shows both and adds .under, the other one ({ look, film, layers }), which the page
                        draws too; look is whichever is more than half in, and the shared people take it */
  function films(nodes, make, first) {
    const blank = nodes.map(nd => { const c = nd.cloneNode(false); c.removeAttribute('id'); c.removeAttribute('role'); c.removeAttribute('aria-label'); c.setAttribute('aria-hidden', 'true'); return c; });
    const sets = [nodes], made = [], list = [first];
    let looks = null, pinned = null, on = -1;
    const setOf = k => {
      while (sets.length <= k) { const prev = sets[sets.length - 1]; sets.push(blank.map((b, i) => { const c = b.cloneNode(false); prev[i].parentNode.insertBefore(c, prev[i].nextSibling); return c; })); }
      return sets[k];
    };
    const film = k => made[k] || (made[k] = make(list[k], setOf(k)));
    const out = {
      list, film,
      plan(l) { looks = l; for (let k = 1; k < l.list.length; k++) { list[k] = l.list[k]; film(k); } },
      pin(name) {
        if (!name || !PRESETS[name]) { pinned = null; return; }
        let k = list.findIndex(x => x.name === name);
        if (k < 0) { k = list.length; list.push(pick({ style: name })); }
        pinned = k; film(k);
      },
      pinned: () => (pinned === null ? null : list[pinned].name),
      at(t) {
        const m = pinned !== null ? { k: pinned } : looks ? looks.mix(t) : { k: 0 }, k = m.k, j = m.u === undefined ? -1 : m.from;
        const key = j < 0 ? String(k) : k + '/' + j;
        if (key !== on) { on = key; if (j >= 0) film(j); sets.forEach((set, i) => set.forEach(nd => { nd.style.display = i === k || i === j ? '' : 'none'; nd.style.opacity = ''; nd.style.clipPath = ''; })); }
        if (j < 0) return { look: list[k], film: film(k), layers: sets[k] };
        // A fade: the later layers in the page sit on top, so the bottom one's back layer stays whole and the rest fade.
        // A wipe: the new style shows left of a line moving right, the old one right of it.
        const u = m.u;
        if (m.via === 'wipe') {
          sets[k].forEach(nd => { nd.style.clipPath = `inset(0 ${((1 - u) * 100).toFixed(2)}% 0 0)`; });
          sets[j].forEach(nd => { nd.style.clipPath = `inset(0 0 0 ${(u * 100).toFixed(2)}%)`; });
        } else {
          sets[k].forEach((nd, i) => { nd.style.opacity = i === 0 && k < j ? '' : u.toFixed(3); });
          sets[j].forEach((nd, i) => { nd.style.opacity = i === 0 && j < k ? '' : (1 - u).toFixed(3); });
        }
        const [a, b] = u >= .5 ? [k, j] : [j, k];
        return { look: list[a], film: film(a), layers: sets[a], under: { look: list[b], film: film(b), layers: sets[b] } };
      }
    };
    return out;
  }
  // The names a viewer picks from, as words.
  const label = name => (name === 'plain' ? 'usual' : name.replace(/_/g, ' '));

  // Held drawings: the picture keeps one drawing for a twelfth or an eighth of a second, then jumps to the next.
  const FPS = { twos: 12, threes: 8 };
  const time = (t, s) => (s && FPS[s.timing] ? Math.floor(t * FPS[s.timing] + 1e-6) / FPS[s.timing] : t);

  // Paper grain from a fixed seed, so every load draws the same frame and snapshot tests can compare them.
  let paperURL = null;
  function paper(doc) {
    if (paperURL) return paperURL;
    doc = doc || root.document;
    let seed = 0x2545f491; const rand = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; };
    const N = 256, c = doc.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), d = g.createImageData(N, N);
    // Soft blotches at two sizes, fibres running one way, and a fine speckle on top: what paper looks like close up.
    const grid = n => { const a = []; for (let i = 0; i < n * n; i++) a.push(rand()); return (x, y) => { const fx = x * n / N, fy = y * n / N, x0 = Math.floor(fx), y0 = Math.floor(fy), u = fx - x0, v = fy - y0, at = (i, j) => a[((j % n) + n) % n * n + ((i % n) + n) % n], s = w => w * w * (3 - 2 * w); return at(x0, y0) * (1 - s(u)) * (1 - s(v)) + at(x0 + 1, y0) * s(u) * (1 - s(v)) + at(x0, y0 + 1) * (1 - s(u)) * s(v) + at(x0 + 1, y0 + 1) * s(u) * s(v); }; };
    const big = grid(4), mid = grid(16), fibre = grid(64);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const v = .5 * big(x, y) + .3 * mid(x, y) + .2 * fibre(x, (y * 5) % N), speck = rand() < .012 ? .5 : 0, k = Math.min(1, .55 * v + speck);
      const i = (y * N + x) * 4; d.data[i] = 255 - k * 34; d.data[i + 1] = 255 - k * 38; d.data[i + 2] = 255 - k * 46; d.data[i + 3] = 255;
    }
    g.putImageData(d, 0, 0); return (paperURL = c.toDataURL());
  }

  /* The parts on the page. over: the film's box, where the grain sits above the picture; before: what it goes under
     (a play button). canvas: the people, who get the same cut edge or rough edge as everything else. The edge colours are
     --skSheet and --skInk, which the drawing sets for each ground. */
  let made = 0;
  function layer(o, s) {
    const doc = o.over && o.over.ownerDocument, id = 'scene-style-' + (++made), NS = 'http://www.w3.org/2000/svg';
    let grain = null, rough = false, cur;
    // set(slots) changes the parts to another style's, for a film that changes style part-way.
    const out = {
      s,
      set(n) {
        if (n === cur) return; cur = n; out.s = n;
        if (!doc) return;
        const on = n && !plain(n), paperOn = on && n.texture !== 'none';
        if (paperOn && !grain) {
          grain = doc.createElement('div'); grain.className = 'style-paper';
          grain.style.cssText = `position:absolute;inset:0;pointer-events:none;mix-blend-mode:multiply;opacity:.75;background:url(${paper(doc)}) 0 0/256px 256px repeat`;
          o.over.insertBefore(grain, o.before || null);
        }
        if (grain) grain.style.display = paperOn ? '' : 'none';
        if (!o.canvas) return;
        const f = [];
        if (on && n.texture === 'rough') {
          // The same wobble as the drawing's, measured in the page's pixels.
          if (!rough) {
            const svg = doc.createElementNS(NS, 'svg'); svg.setAttribute('aria-hidden', 'true'); svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
            svg.innerHTML = `<filter id="${id}-rough" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="4" xChannelSelector="R" yChannelSelector="G"/></filter>`;
            o.over.appendChild(svg); rough = true;
          }
          f.push(`url(#${id}-rough)`);
        }
        if (on && (n.line === 'ink' || n.line === 'fine' || n.line === 'pale')) { const w = n.line === 'ink' ? 1.6 : .9; f.push(`drop-shadow(${w}px 0 0 var(--skInk))`, `drop-shadow(-${w}px 0 0 var(--skInk))`, `drop-shadow(0 ${w}px 0 var(--skInk))`, `drop-shadow(0 -${w}px 0 var(--skInk))`); }
        if (on && n.line === 'cut') { const w = 2.2; f.push(`drop-shadow(${w}px 0 0 var(--skSheet))`, `drop-shadow(-${w}px 0 0 var(--skSheet))`, `drop-shadow(0 ${w}px 0 var(--skSheet))`, `drop-shadow(0 -${w}px 0 var(--skSheet))`, 'drop-shadow(3px 4px 0 rgba(10,14,24,.3))'); }
        if (f.length || o.canvas.style.filter) o.canvas.style.filter = f.join(' ');
      }
    };
    out.set(s);
    return out;
  }

  /* For drawings built from plain shapes (the follow and journey films): one call sets up the style on an svg.
     o.also: other svgs that share it (the front layer). Returns:
       paint(colour, keep)  the colour through the palette (short #rgb too), for every fill and stroke the drawing sets;
                         keep: the film's subject, which a spot palette leaves in its own colour
       piece             a filter for a group, cut edge or rough edge, or null
       shade(g, paths)   adds the shadow band to a drawing made in the item shapes' own units (feet at 0, about 95 tall)
       ground(colour)    sets the ink and the cut edge from the colour behind the drawing
       size()            keeps the line the same width on screen; call it before each frame
     Every shape with a fill and no stroke of its own takes the ink line, except inside a group of class sk-no (labels). */
  let dressed = 0, inUse = null;
  function dress(svg, s, o) {
    o = o || {};
    const out = { s, paint: h => h, piece: null, shade: null, ground() {}, use() {}, size() {} };
    if (!s || plain(s) || !svg) return out;
    const doc = svg.ownerDocument, NS = 'http://www.w3.org/2000/svg', id = 'skd' + (++dressed), all = [svg].concat(o.also || []).filter(Boolean);
    const mk = (tag, a, p) => { const n = doc.createElementNS(NS, tag); for (const k in a) n.setAttribute(k, a[k]); p.appendChild(n); return n; };
    const inked = s.line === 'ink' || s.line === 'fine' || s.line === 'pale', defs = mk('defs', {}, svg);
    out.paint = (h, keep) => (typeof h === 'string' && /^#[0-9a-f]{3}$/i.test(h) ? colour('#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3], s, keep) : colour(h, s, keep));
    if (s.shading !== 'flat') {
      const hard = s.shading !== 'soft', g = mk('linearGradient', { id: id + '-g', gradientUnits: 'userSpaceOnUse', x1: -30, y1: -95, x2: 45, y2: -5 }, defs);
      (hard ? [[0, '#000'], [.52, '#000'], [.52, '#fff'], [1, '#fff']] : [[0, '#000'], [.3, '#000'], [1, '#fff']]).forEach(([f, c]) => mk('stop', { offset: f, 'stop-color': c }, g));
      const m = mk('mask', { id: id + '-m', maskUnits: 'userSpaceOnUse', maskContentUnits: 'userSpaceOnUse', x: -600, y: -700, width: 1200, height: 1000 }, defs);
      mk('rect', { x: -600, y: -700, width: 1200, height: 1000, fill: `url(#${id}-g)` }, m);
      if (s.shading === 'halftone') { const pt = mk('pattern', { id: id + '-dots', patternUnits: 'userSpaceOnUse', width: 4.5, height: 4.5, patternTransform: 'rotate(45)' }, defs); mk('circle', { cx: 2.25, cy: 2.25, r: 1.25, style: 'fill:var(--skInk)' }, pt); }
      if (s.shading === 'hatch') { const pt = mk('pattern', { id: id + '-dots', patternUnits: 'userSpaceOnUse', width: 4, height: 4, patternTransform: 'rotate(-40)' }, defs); mk('rect', { x: 0, y: 0, width: 1.1, height: 4, style: 'fill:var(--skInk)' }, pt); }
      const half = s.shading === 'halftone' || s.shading === 'hatch';
      out.shade = (g, ds) => { const sh = mk('g', { class: 'sk-sh', mask: `url(#${id}-m)`, style: half ? 'opacity:.55' : s.shading === 'soft' ? 'opacity:.2' : 'opacity:.3' }, g); ds.forEach(d => mk('path', { d, style: half ? `fill:url(#${id}-dots)` : 'fill:var(--skInk)' }, sh)); };
    }
    if (s.line === 'cut' || s.texture === 'rough') {
      const f = mk('filter', { id: id + '-p', x: '-25%', y: '-25%', width: '150%', height: '150%' }, defs);
      let src = 'SourceGraphic';
      if (s.texture === 'rough') { mk('feTurbulence', { type: 'fractalNoise', baseFrequency: .05, numOctaves: 2, seed: 7, result: 'n' }, f); mk('feDisplacementMap', { in: 'SourceGraphic', in2: 'n', scale: 3, xChannelSelector: 'R', yChannelSelector: 'G', result: 'r' }, f); src = 'r'; }
      if (s.line === 'cut') {
        mk('feMorphology', { in: src, operator: 'dilate', radius: 1.7, result: 'e' }, f);
        mk('feFlood', { style: 'flood-color:var(--skSheet)', result: 's' }, f); mk('feComposite', { in: 's', in2: 'e', operator: 'in', result: 'b' }, f);
        mk('feOffset', { in: 'e', dx: 2.2, dy: 2.8, result: 'o' }, f); mk('feFlood', { 'flood-color': '#0a0e18', 'flood-opacity': .3, result: 'k' }, f); mk('feComposite', { in: 'k', in2: 'o', operator: 'in', result: 'd' }, f);
        const mg = mk('feMerge', {}, f); ['d', 'b', src].forEach(n => mk('feMergeNode', { in: n }, mg));
      }
      out.piece = `url(#${id}-p)`;
    }
    if (inked) {
      const css = mk('style', {}, defs), shapes = ':is(path,rect,circle,ellipse,polygon)[fill]:not([fill="none"]):not([stroke])';
      css.textContent = `.${id} ${shapes}:not(.sk-no *){stroke:var(--skInk);stroke-width:var(--skW);stroke-linejoin:round;stroke-linecap:round;paint-order:stroke;vector-effect:non-scaling-stroke}.${id} .sk-sh *{stroke:none}`;
      all.forEach(n => n.classList.add(id));
    }
    // The box round the drawing is shared when a film changes style, so use() puts this style's edge colours back on it.
    let gnd = null;
    out.ground = g => { if (typeof g !== 'string') return; gnd = g; inUse = null; out.use(); };
    out.use = () => { if (inUse === out || !gnd) return; inUse = out; all.concat(svg.parentNode || []).forEach(n => { n.style.setProperty('--skInk', ink(gnd, s)); n.style.setProperty('--skSheet', sheet(gnd)); }); };
    let lastW = '';
    out.size = () => { if (!inked) return; const k = ((svg.clientWidth || 1000) / (s.line === 'ink' ? 270 : 420)).toFixed(2) + 'px'; if (k !== lastW) { lastW = k; all.forEach(n => n.style.setProperty('--skW', k)); } };
    return out;
  }

  root.SceneStyle = { SLOTS, PRESETS, NAMES, KEEP, pick, plan, films, label, plain, colour, time, paper, layer, ink, sheet, toned, dress };
})(typeof window !== 'undefined' ? window : globalThis);
