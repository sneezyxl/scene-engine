/* Draws the README diagrams into docs/. Run: node tools/draw_docs.cjs
   Uses the engine's own palette and its own mug drawing (ART.cup in kit_paper.js), so the pictures stay honest. */
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..', 'docs');
const C = { night: '#10151f', navy: '#151c33', navy2: '#293350', ink: '#141a2e', cream: '#f3e7cc', sand: '#c9b998', teal: '#3b7470', tealL: '#73a79e', tealM: '#5b918a', ochre: '#e7ad34', ochreD: '#c77a33', coral: '#e4603a', slate: '#2d4f73', slateL: '#5f83a6', plum: '#785580', plumL: '#927098', green: '#638c66', mug: '#f2c04c', tea: '#7a4a2e', muted: '#a29c91' };
const FONT = `font-family="Avenir Next, Futura, Helvetica Neue, Helvetica, Arial, sans-serif"`;
const MONO = `font-family="SF Mono, Menlo, Consolas, monospace"`;
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" ${FONT}>
<defs><marker id="ar" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill="${C.cream}"/></marker>
<marker id="arO" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill="${C.ochre}"/></marker></defs>
<rect width="${w}" height="${h}" rx="18" fill="${C.night}"/>
${body}
</svg>\n`;
const text = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-size="${o.size || 16}" font-weight="${o.weight || 400}" fill="${o.fill || C.cream}" text-anchor="${o.anchor || 'start'}"${o.ls ? ` letter-spacing="${o.ls}"` : ''}${o.mono ? ' ' + MONO : ''}${o.op ? ` opacity="${o.op}"` : ''}>${esc(s)}</text>`;
const lines = (x, y, arr, o = {}) => arr.map((s, i) => text(x, y + i * (o.lh || 20), s, o)).join('');
const box = (x, y, w, h, fill, o = {}) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${o.r || 12}" fill="${fill}"${o.stroke ? ` stroke="${o.stroke}" stroke-width="${o.sw || 2}"` : ''}${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}/>`;
const header = (title, sub) => text(36, 52, title, { size: 28, weight: 700 }) + (sub ? text(36, 80, sub, { size: 16, fill: C.muted }) : '');

/* ---------- 1. One item, many styles ---------- */
const CUP = { body: 'M-32 -72H32L25 0H-25Z', tea: 'M-29 -48H29L25 -4H-25Z', handle: 'M30 -60C52 -62 52 -26 28 -24L29 -32C42 -34 42 -52 30 -51Z', shade: 'M10 -72H32L25 0H6Z', rim: 'M-32 -72H32V-66H-32Z' };
function cupAt(cx, by, s, look) {
  const g = (inner, extra = '') => `<g transform="translate(${cx} ${by}) scale(${s})"${extra}>${inner}</g>`;
  const P = (d, fill, o = '') => `<path d="${d}" fill="${fill}"${o}/>`;
  const line = w => ` stroke="${C.ink}" stroke-width="${w}" stroke-linejoin="round" vector-effect="non-scaling-stroke"`;
  if (look === 'flat') return g(P(CUP.handle, C.mug) + P(CUP.body, C.mug) + P(CUP.tea, C.tea) + P(CUP.rim, '#f6d27a'));
  if (look === 'cel') return g(P(CUP.handle, C.mug, line(5)) + P(CUP.body, C.mug, line(5)) + `<clipPath id="cb${cx}"><path d="${CUP.body}"/></clipPath>` + `<g clip-path="url(#cb${cx})">${P(CUP.shade, C.ochreD)}${P(CUP.tea, C.tea)}<path d="M-29 -48H29L28 -38H-28Z" fill="#a0653c"/></g>` + P('M-24 -64L-19 -64L-16 -14L-20 -14Z', '#fff5d6') + P(CUP.body, 'none', line(5)));
  if (look === 'sketch') {
    const j = (d, dx, dy, w, op) => `<path d="${d}" transform="translate(${dx} ${dy})" fill="none" stroke="${C.ink}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" opacity="${op}" vector-effect="non-scaling-stroke"/>`;
    let hatch = ''; for (let i = -4; i < 14; i++) hatch += `M${6 + i * 3.2} 0L${18 + i * 3.2} -72`;
    return g(`<clipPath id="cs${cx}"><path d="${CUP.shade}"/></clipPath><path d="${CUP.body}" fill="#efe2c2"/><path d="${CUP.tea}" fill="#d9c49a"/>` + `<g clip-path="url(#cs${cx})">${j(hatch, 0, 0, 1.2, .55)}</g>` + j(CUP.body, 0, 0, 2.2, .9) + j(CUP.body, 1.1, -.8, 1.2, .5) + j(CUP.handle, 0, 0, 2.2, .9) + j(CUP.handle, -.8, .9, 1.2, .5) + j('M-29 -48H29', 0, 0, 1.6, .8));
  }
  return '';
}
// Character grid for the ASCII look, sampled from the same mug shape.
function asciiCup(x0, y0) {
  const cols = 24, rows = 15, cw = 8.6, rh = 13.2, X0 = -38, X1 = 52, Y0 = -80, Y1 = 0, out = [];
  const inTrap = (x, y, top, bot, hw0, hw1) => y >= top && y <= bot && Math.abs(x) <= hw0 + (hw1 - hw0) * (y - top) / (bot - top);
  const handle = (x, y) => { const o = ((x - 30) / 18) ** 2 + ((y + 42) / 18) ** 2, i = ((x - 30) / 9.5) ** 2 + ((y + 42) / 10) ** 2; return x > 31 && o <= 1 && i > 1; };
  for (let r = 0; r < rows; r++) {
    let s = '', kinds = '';
    for (let c = 0; c < cols; c++) {
      const x = X0 + (c + .5) * (X1 - X0) / cols, y = Y0 + (r + .5) * (Y1 - Y0) / rows;
      const body = inTrap(x, y, -72, 0, 32, 25), tea = inTrap(x, y, -48, -4, 29, 25);
      if (tea) { s += '~'; kinds += 't'; } else if (body) { s += y < -68 ? '=' : '#'; kinds += 'b'; } else if (handle(x, y)) { s += '@'; kinds += 'b'; } else { s += ' '; kinds += ' '; }
    }
    out.push([s, kinds]);
  }
  const steam = ['   (   )  ', '    ) (   '];
  let t = steam.map((s, i) => text(x0 + 7 * cw, y0 - 30 + i * rh, s, { mono: true, size: 14, fill: C.tealL, op: .7 })).join('');
  out.forEach(([s, k], r) => {
    // Colour runs: tea in ochre, the cup in teal-green.
    let c = 0; while (c < s.length) { let e = c; while (e < s.length && k[e] === k[c]) e++; if (k[c] !== ' ') t += text(x0 + c * cw, y0 + r * rh, s.slice(c, e), { mono: true, size: 14, fill: k[c] === 't' ? C.ochre : C.tealL }); c = e; }
  });
  return t;
}
function styles() {
  const W = 1200, H = 470, pw = 214, gap = 12, x0 = (W - (5 * pw + 4 * gap)) / 2, py = 108, ph = 250;
  const panels = [
    ['Flat', 'the look today', 'flat'], ['Cel / anime', 'outline + two-tone shade', 'cel'], ['Sketch', 'loose lines + hatching', 'sketch'], ['ASCII', 'characters on a grid', 'ascii'], ['Hybrid', 'every layer its own style', 'mix']
  ];
  let b = header('One item, many styles', 'The same mug data from kit_paper.js, drawn five ways. The form never changes; only the style file does.');
  panels.forEach(([name, sub, look], i) => {
    const x = x0 + i * (pw + gap), cx = x + pw / 2 - 12, by = py + ph - 44;
    let bg = '';
    if (look === 'flat') bg = box(x, py, pw, ph, C.teal) + `<rect x="${x}" y="${by}" width="${pw}" height="${py + ph - by}" fill="#2f5f5b"/>`;
    if (look === 'cel') bg = `<linearGradient id="gc" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9cc7e0"/><stop offset="1" stop-color="#f4e6cf"/></linearGradient>` + box(x, py, pw, ph, 'url(#gc)') + `<rect x="${x}" y="${by}" width="${pw}" height="${py + ph - by}" fill="#d9b48a"/>` + `<path d="M${x + 20} ${py + 40}l18 0M${x + 26} ${py + 56}l26 0M${x + pw - 50} ${py + 34}l28 0" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/>`;
    if (look === 'sketch') bg = box(x, py, pw, ph, C.cream) + `<path d="M${x + 14} ${by + 1}Q${x + pw / 2} ${by - 3} ${x + pw - 14} ${by + 2}" stroke="${C.ink}" stroke-width="1.6" fill="none" opacity=".7"/>`;
    if (look === 'ascii') bg = box(x, py, pw, ph, '#0b0f17', { stroke: '#22303a', sw: 1.5 });
    if (look === 'mix') bg = `<linearGradient id="gm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e9a774"/><stop offset=".6" stop-color="#c77a5a"/><stop offset="1" stop-color="#785580"/></linearGradient>` + box(x, py, pw, ph, 'url(#gm)') + `<rect x="${x}" y="${by}" width="${pw}" height="${py + ph - by}" fill="#5c3a46" opacity=".55"/>`;
    b += `<clipPath id="pc${i}"><rect x="${x}" y="${py}" width="${pw}" height="${ph}" rx="12"/></clipPath><g clip-path="url(#pc${i})">` + bg;
    if (look === 'ascii') b += asciiCup(x + 6, py + 64);
    else if (look === 'mix') {
      b += cupAt(cx - 10, by, 1.85, 'cel');
      // Sketchy steam, a flat label, and an ASCII readout, all in one shot.
      b += `<path d="M${cx - 22} ${by - 150}c-8 -14 8 -22 0 -36M${cx - 6} ${by - 150}c-8 -14 8 -22 0 -36M${cx + 10} ${by - 150}c-8 -14 8 -22 0 -36" stroke="${C.cream}" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".9"/>`;
      b += box(x + pw - 98, py + 26, 86, 28, C.ink, { r: 14 }) + text(x + pw - 55, py + 45, 'Heat out', { size: 13, weight: 700, anchor: 'middle' }) + `<path d="M${x + pw - 70} ${py + 56}L${cx + 16} ${by - 150}" stroke="${C.cream}" stroke-width="1.6"/>`;
      b += text(x + 14, py + ph - 14, 'TEMP 78°C ▼', { mono: true, size: 13, fill: C.cream });
    } else b += cupAt(cx, by, 2.15, look);
    b += '</g>';
    b += text(x + pw / 2, py + ph + 34, name, { size: 19, weight: 700, anchor: 'middle' }) + text(x + pw / 2, py + ph + 58, sub, { size: 14, fill: C.muted, anchor: 'middle' });
  });
  return svg(W, H, b);
}

/* ---------- 2. Pipeline ---------- */
function pipeline() {
  const W = 1200, H = 420, nw = 148, gap = 22, x0 = 16, y = 112, nh = 112;
  const nodes = [
    ['Question', ['"how does a', 'kettle work?"'], C.slate], ['Any AI', ['Claude, GPT,', 'Gemini, local'], C.slate], ['The form', ['data only,', 'never code'], C.teal], ['Check + repair', ['fix it or refuse,', 'grade 70+'], C.teal],
    ['Build the scene', ['places, people,', 'physics, motion'], C.plum], ['Draw in styles', ['per item,', 'per shot'], C.plum], ['Film', ['browser, MP4,', 'stills'], C.ochreD]
  ];
  let b = header('From a question to a film', 'Every step after the AI is plain, checkable data. Nothing the model writes ever runs.');
  nodes.forEach(([t, sub, col], i) => {
    const x = x0 + i * (nw + gap);
    b += box(x, y, nw, nh, col) + text(x + nw / 2, y + 40, t, { size: 17, weight: 700, anchor: 'middle' }) + lines(x + nw / 2, y + 68, sub, { size: 14, anchor: 'middle', fill: '#eadfca', lh: 19 });
    if (i < nodes.length - 1) b += `<path d="M${x + nw + 3} ${y + nh / 2}H${x + nw + gap - 3}" stroke="${C.cream}" stroke-width="2.5" marker-end="url(#ar)"/>`;
  });
  const by = 278, bh = 118, bw = 2 * nw + gap;
  const lower = [
    [0, 'Never a broken film', ['missing item → stand-in, logged', 'bad form → repaired or refused'], 2],
    [3, 'Item library', ['name → synonym → closest → stand-in', 'millions on a server, ~30 per film'], 4],
    [5, 'Style library', ['flat · cel · sketch · ASCII · paper', 'mixed per item and per shot'], 5]
  ];
  lower.forEach(([i, t, sub, link]) => {
    const x = x0 + i * (nw + gap), w = i === 0 ? 3 * nw + 2 * gap : bw;
    b += box(x, by, w, bh, C.navy, { stroke: C.navy2 }) + text(x + 20, by + 34, t, { size: 17, weight: 700, fill: C.ochre }) + lines(x + 20, by + 64, sub, { size: 14, fill: C.cream, lh: 22 });
    if (i) { const lx = x0 + link * (nw + gap) + nw / 2; b += `<path d="M${lx} ${by - 2}V${y + nh + 4}" stroke="${C.ochre}" stroke-width="2" stroke-dasharray="5 5" marker-end="url(#arO)"/>`; }
  });
  return svg(W, H, b);
}

/* ---------- 3. The improvement loop ---------- */
function loop() {
  const W = 1200, H = 660, cx = 600, cy = 362, rx = 410, ry = 200, bw = 250, bh = 92;
  const steps = [
    ['1  Ask', ['fixed test questions,', 'plus new ones from people'], C.slate], ['2  Make films', ['many AIs, many seeds,', 'every style'], C.teal], ['3  Judge', ['grade, vision check,', 'human taste review'], C.teal],
    ['4  Find the gap', ['missing item, stiff pose,', 'wrong physics, weak rule'], C.plum], ['5  Fix it as data', ['new item, repair rule,', 'style tweak, example'], C.plum], ['6  Prove it', ['snapshot tests and', 'held-out questions'], C.ochreD]
  ];
  const ang = i => (-90 + i * 60) * Math.PI / 180, pt = a => [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
  let b = header('The improvement loop', 'How the engine keeps getting better without anyone redrawing it by hand.');
  // Arrows along the ellipse, between the boxes.
  for (let i = 0; i < 6; i++) {
    const a0 = ang(i) + .36, a1 = ang(i + 1) - .36, pts = [];
    for (let k = 0; k <= 24; k++) pts.push(pt(a0 + (a1 - a0) * k / 24).map(v => v.toFixed(1)).join(' '));
    b += `<path d="M${pts.join('L')}" fill="none" stroke="${C.cream}" stroke-width="2.5" opacity=".75" marker-end="url(#ar)"/>`;
  }
  steps.forEach(([t, sub, col], i) => {
    const [x, y] = pt(ang(i));
    b += box(x - bw / 2, y - bh / 2, bw, bh, col) + text(x, y - 12, t, { size: 18, weight: 700, anchor: 'middle' }) + lines(x, y + 14, sub, { size: 14, anchor: 'middle', fill: '#eadfca', lh: 19 });
  });
  b += `<ellipse cx="${cx}" cy="${cy}" rx="190" ry="78" fill="${C.navy}" stroke="${C.ochre}" stroke-width="2"/>` + text(cx, cy - 22, 'Scoreboard', { size: 24, weight: 700, anchor: 'middle', fill: C.ochre }) + lines(cx, cy + 6, ['a change lands only if the', 'score goes up and nothing', 'else breaks'], { size: 14, anchor: 'middle', lh: 19 });
  b += text(W / 2, H - 22, 'The loop changes data: items, rules, styles, examples. Changes to the engine’s code still go through review.', { size: 14, fill: C.muted, anchor: 'middle' });
  return svg(W, H, b);
}

/* ---------- 4. Roadmap ---------- */
function roadmap() {
  const W = 1200, H = 680, ly = 350, xs = 170, xe = 1030, cw = 272, ch = 218;
  const P = [
    ['Foundation', ['types and a schema for forms', 'snapshot tests in GitHub Actions', 'download down to ~250 KB'], 'every run renders the same', C.slate],
    ['Test bench', ['same questions to many AIs', 'repair, grade, render, score', 'contact sheet per model'], 'one command, one scoreboard', C.slateL],
    ['Style wardrobe', ['line, shade, palette, texture, timing', 'ten presets, mixed per shot', 'film-craft rules, cutaways'], 'one form in ten looks, a mix', C.teal],
    ['Endless items', ['objects as trees of parts', 'resolver with stand-ins', 'AI-drafted items, reviewed'], '10,000 nouns all resolve', C.tealM],
    ['New explainers', ['charts, calendars, notes, steps', 'physics with live sliders', 'arrows, trails, slow motion'], 'a machine you can tweak', C.plum],
    ['Skills in motion', ['more motion, IK, contacts', 'props held by the body', 'kickflip as the flagship'], 'a kickflip you can scrub', C.ochreD],
    ['The website', ['type a question, get a film', 'share links, MP4, embed', 'word-timed narration'], 'anyone can make one', C.coral]
  ];
  let b = header('Roadmap', 'Each phase ends in something you can show. The loop starts at Phase 1 and never stops.');
  b += `<path d="M${xs - 40} ${ly}H${xe + 40}" stroke="${C.navy2}" stroke-width="6" stroke-linecap="round"/>`;
  P.forEach(([t, bul, done, col], i) => {
    const x = xs + i * (xe - xs) / 6, up = i % 2 === 0, cy = up ? ly - 34 - ch : ly + 34, X = x - cw / 2;
    b += `<path d="M${x} ${ly}V${up ? cy + ch : cy}" stroke="${col}" stroke-width="2"/>`;
    b += box(X, cy, cw, ch, C.navy, { stroke: col, sw: 2 });
    b += text(X + 18, cy + 30, 'PHASE ' + i, { size: 12, weight: 700, fill: col === C.slate ? C.slateL : col, ls: '.14em' }) + text(X + 18, cy + 56, t, { size: 20, weight: 700 });
    b += bul.map((s, k) => `<circle cx="${X + 23}" cy="${cy + 82 + k * 25}" r="3" fill="${col === C.slate ? C.slateL : col}"/>` + text(X + 34, cy + 87 + k * 25, s, { size: 14, fill: '#eadfca' })).join('');
    b += `<path d="M${X + 18} ${cy + 166}H${X + cw - 18}" stroke="${C.navy2}"/>` + text(X + 18, cy + 190, 'Done when', { size: 12, weight: 700, fill: C.ochre, ls: '.08em' }) + text(X + 18, cy + 208, done, { size: 14 });
    b += `<circle cx="${x}" cy="${ly}" r="17" fill="${col}" stroke="${C.night}" stroke-width="4"/>` + text(x, ly + 6, i, { size: 16, weight: 700, anchor: 'middle' });
  });
  const lx = xs + (xe - xs) / 6 - 20;
  b += box(lx, H - 56, xe + 40 - lx, 34, '#1d2a2c', { r: 17, stroke: C.tealM, sw: 1.5 }) + text(lx + 20, H - 33, '↻  Improvement loop: ask, make, judge, find the gap, fix it as data, prove it', { size: 14, fill: C.tealL, weight: 600 });
  return svg(W, H, b);
}

fs.mkdirSync(OUT, { recursive: true });
for (const [name, f] of [['styles', styles], ['pipeline', pipeline], ['loop', loop], ['roadmap', roadmap]]) { fs.writeFileSync(path.join(OUT, name + '.svg'), f()); console.log('docs/' + name + '.svg'); }
