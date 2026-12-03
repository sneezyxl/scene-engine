/* The style: how the picture is drawn, chosen one slot at a time, the way the wardrobe dresses people. The tone
   (kit_tone.js) grades the finished frame; a style changes the drawing itself, so labels and text stay as they are.
   Slots, each a short list of choices:
     palette  ground: the ground's own tints; pastel: lifted and softened; bold: stronger colour, deeper darks
     line     none; ink: a dark line round every part; fine: a thinner one; cut: a pale cut edge and a drop shadow, like paper
     shading  flat: flat objects (people keep their one soft band, as always); cel: a hard shadow band;
              soft: a gentle fall-off; halftone: printed dots in the shadow
     texture  none; paper: a paper grain over the picture; rough: that grain, and edges that wobble a little, cut by hand
     timing   smooth; twos: the picture changes 12 times a second; threes: 8 times, like stop motion
   A preset is one choice per slot. A form names a preset, never the slots, and the numbers stay the engine's, so nothing
   a form says becomes markup.
   SceneStyle.pick(form, pin)       the slots for a film: the form's style, or ?style= in the address (which may add
                                    slot:choice pairs to try one slot, such as ?style=comic,line:fine)
   SceneStyle.colour(hex, slots)    a colour through the palette slot
   SceneStyle.time(t, slots)        the time the picture is drawn at, through the timing slot
   SceneStyle.paper()               the paper grain, as an image URL, made from a fixed seed
   SceneStyle.layer({ over, before, canvas }, slots)  the parts that sit on the page: the grain, and the edge round people */
(function (root) {
  const SLOTS = {
    palette: ['ground', 'pastel', 'bold'],
    line: ['none', 'ink', 'fine', 'cut'],
    shading: ['flat', 'cel', 'soft', 'halftone'],
    texture: ['none', 'paper', 'rough'],
    timing: ['smooth', 'twos', 'threes']
  };
  // Generic looks, named for what they are. "plain" is the usual look and changes nothing.
  const PRESETS = {
    plain: {},
    picture_book: { palette: 'pastel', shading: 'soft', texture: 'paper' },
    comic: { palette: 'bold', line: 'ink', shading: 'halftone', timing: 'twos' },
    cutout: { line: 'cut', texture: 'rough', timing: 'threes' },
    cel: { palette: 'bold', line: 'fine', shading: 'cel' }
  };
  const NAMES = Object.keys(PRESETS);
  const base = () => { const o = {}; for (const k in SLOTS) o[k] = SLOTS[k][0]; return o; };

  function pick(form, pin) {
    const s = base(), want = form && typeof form.style === 'string' && PRESETS[form.style] ? form.style : 'plain';
    const parts = typeof pin === 'string' ? pin.split(',').map(x => x.trim()).filter(Boolean) : [];
    const name = parts.length && PRESETS[parts[0]] ? parts.shift() : want;
    Object.assign(s, PRESETS[name]);
    for (const p of parts) { const [k, v] = p.split(':'); if (SLOTS[k] && SLOTS[k].includes(v)) s[k] = v; }
    s.name = name;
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
  function colour(h, s) {
    if (!s || s.palette === 'ground' || typeof h !== 'string' || !/^#[0-9a-f]{6}$/i.test(h)) return h;
    const [H, S, L] = hsl(h);
    // Pastel also leans a little towards warm paper, the way printed colour sits on a page.
    if (s.palette === 'pastel') return mixHex(hex(H, clamp(S * .82), clamp(L + (1 - L) * .24)), '#f3e2bf', .16);
    if (s.palette === 'bold') return hex(H, clamp(S * 1.45 + .06), clamp(.5 + (L - .5) * 1.14));
    return h;
  }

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
    const out = { s };
    if (!s || plain(s) || !o.over) return out;
    const doc = o.over.ownerDocument, id = 'scene-style-' + (++made), NS = 'http://www.w3.org/2000/svg';
    if (s.texture !== 'none') {
      const g = doc.createElement('div'); g.className = 'style-paper';
      g.style.cssText = `position:absolute;inset:0;pointer-events:none;mix-blend-mode:multiply;opacity:.75;background:url(${paper(doc)}) 0 0/256px 256px repeat`;
      o.over.insertBefore(g, o.before || null);
    }
    if (o.canvas) {
      const f = [];
      if (s.texture === 'rough') {
        // The same wobble as the drawing's, measured in the page's pixels.
        const svg = doc.createElementNS(NS, 'svg'); svg.setAttribute('aria-hidden', 'true'); svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
        svg.innerHTML = `<filter id="${id}-rough" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="2" seed="7" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="4" xChannelSelector="R" yChannelSelector="G"/></filter>`;
        o.over.appendChild(svg); f.push(`url(#${id}-rough)`);
      }
      if (s.line === 'ink' || s.line === 'fine') { const w = s.line === 'ink' ? 1.6 : .9; f.push(`drop-shadow(${w}px 0 0 var(--skInk))`, `drop-shadow(-${w}px 0 0 var(--skInk))`, `drop-shadow(0 ${w}px 0 var(--skInk))`, `drop-shadow(0 -${w}px 0 var(--skInk))`); }
      if (s.line === 'cut') { const w = 2.2; f.push(`drop-shadow(${w}px 0 0 var(--skSheet))`, `drop-shadow(-${w}px 0 0 var(--skSheet))`, `drop-shadow(0 ${w}px 0 var(--skSheet))`, `drop-shadow(0 -${w}px 0 var(--skSheet))`, 'drop-shadow(3px 4px 0 rgba(10,14,24,.3))'); }
      if (f.length) o.canvas.style.filter = f.join(' ');
    }
    return out;
  }

  root.SceneStyle = { SLOTS, PRESETS, NAMES, pick, plain, colour, time, paper, layer };
})(typeof window !== 'undefined' ? window : globalThis);
