/* Worlds at other scales. A world is a generator with its own living things and its own rules of motion, not a drawing.
   A shot names a world, the actors in it, and one relation between them ("antibodies attach to the germ"). Everything else is decided here.
   Each world lists what it can show, so a story can only ask for things that exist, and anything missing is reported instead of faked. */
(function (root) {
  const NS = 'http://www.w3.org/2000/svg';
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t), span = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
  const rng = seed => { let x = seed >>> 0 || 1; return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; }; };
  const hash = s => { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const hx = (a, b, t) => { const pa = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16)), pb = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16)); return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
  const el = (tag, attrs, parent) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); if (parent) parent.appendChild(n); return n; };
  // The visible area every world draws into, the same as the wide room shot.
  const VIEW = { x: 0, y: -306, w: 800, h: 450 }, CX = 400, CY = -81;
  const tr = (n, x, y, s, r) => n.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})${r ? ` rotate(${r.toFixed(1)})` : ''}${s !== undefined ? ` scale(${s.toFixed(3)})` : ''}`);

  // ---------- actors: built from parts, so one recipe gives many variations
  const BLOB = (r, wob, n, ph) => { let d = ''; for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI * 2, rr = r * (1 + wob * Math.sin(a * n + ph) + wob * .5 * Math.sin(a * (n + 2) - ph * 1.3)); d += (i ? 'L' : 'M') + (Math.cos(a) * rr).toFixed(1) + ' ' + (Math.sin(a) * rr).toFixed(1); } return d + 'Z'; };
  const ACTORS = {
    body: {
      redcell: { size: 26, make(g, c) { const disc = el('ellipse', { rx: 26, ry: 24, fill: c.red }, g), dip = el('ellipse', { rx: 13, ry: 11, fill: c.redD }, g); return { tick(t, ph) { const k = .3 + .7 * Math.abs(Math.cos(t * .8 + ph)); disc.setAttribute('ry', (24 * k).toFixed(1)); dip.setAttribute('ry', (11 * k).toFixed(1)); } }; } },
      germ: { size: 30, make(g, c) { const spikes = el('g', {}, g); for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2; el('line', { x1: Math.cos(a) * 22, y1: Math.sin(a) * 22, x2: Math.cos(a) * 36, y2: Math.sin(a) * 36, stroke: c.germD, 'stroke-width': 5, 'stroke-linecap': 'round' }, spikes); el('circle', { cx: Math.cos(a) * 37, cy: Math.sin(a) * 37, r: 5.5, fill: c.germ }, spikes); } const body = el('path', { d: BLOB(25, .05, 5, 0), fill: c.germ }, g); el('circle', { cx: -7, cy: -6, r: 6, fill: c.germD }, g); el('circle', { cx: 8, cy: 6, r: 4, fill: c.germD }, g); return { tick(t, ph) { spikes.setAttribute('transform', `rotate(${((t * 18 + ph * 60) % 360).toFixed(1)})`); body.setAttribute('d', BLOB(25, .06, 5, t * 2 + ph)); } }; } },
      // The harmless piece a vaccine carries: the germ's shape, with nothing inside.
      piece: { size: 30, make(g, c) { const spikes = el('g', {}, g); for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2; el('circle', { cx: Math.cos(a) * 33, cy: Math.sin(a) * 33, r: 5.5, fill: c.germ }, spikes); } el('circle', { r: 24, fill: 'none', stroke: c.germ, 'stroke-width': 4, 'stroke-dasharray': '7 6' }, g); return { tick(t, ph) { spikes.setAttribute('transform', `rotate(${((t * 12 + ph * 60) % 360).toFixed(1)})`); } }; } },
      antibody: { size: 18, make(g, c) { el('path', { d: 'M0 16V0L-12 -14M0 0L12 -14', stroke: c.pale, 'stroke-width': 6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', fill: 'none' }, g); return { tick() {} }; } },
      whitecell: { size: 56, make(g, c) { const body = el('path', { d: BLOB(52, .08, 3, 0), fill: c.white }, g), nuc = el('path', { d: 'M-18 -6C-26 -22 -6 -26 -2 -14C2 -26 22 -22 16 -6C26 6 8 18 0 8C-8 18 -26 6 -18 -6Z', fill: c.whiteD }, g); return { tick(t, ph) { body.setAttribute('d', BLOB(52, .09, 3, t * 1.4 + ph)); nuc.setAttribute('transform', `rotate(${(Math.sin(t + ph) * 8).toFixed(1)})`); } }; } },
      // A cell that has learned the germ wears its shape, so you can see what it remembers.
      memorycell: { size: 48, make(g, c) { const halo = el('circle', { r: 58, fill: c.glow, opacity: .25 }, g), body = el('path', { d: BLOB(44, .07, 3, 1), fill: c.white }, g), badge = el('g', { transform: 'scale(.42)' }, g); for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2; el('circle', { cx: Math.cos(a) * 34, cy: Math.sin(a) * 34, r: 6, fill: c.germ }, badge); } el('circle', { r: 22, fill: c.germ }, badge); return { tick(t, ph) { body.setAttribute('d', BLOB(44, .07, 3, t * 1.2 + ph)); halo.setAttribute('r', (56 + Math.sin(t * 3 + ph) * 5).toFixed(1)); } }; } },
      platelet: { size: 10, make(g, c) { el('path', { d: BLOB(9, .2, 2, 0), fill: c.redD }, g); return { tick() {} }; } }
    },
    machine: {
      oil: { size: 10, make(g, c) { el('path', { d: 'M0 -12C6 -4 9 1 9 5A9 9 0 0 1 -9 5C-9 1 -6 -4 0 -12Z', fill: c.oil }, g); return { tick() {} }; } },
      spark: { size: 10, make(g, c) { const p = el('path', { d: 'M0 -14L3 -3L14 0L3 3L0 14L-3 3L-14 0L-3 -3Z', fill: c.spark }, g); return { tick(t, ph) { p.setAttribute('transform', `scale(${(.5 + .5 * Math.abs(Math.sin(t * 22 + ph))).toFixed(2)})`); } }; } },
      heat: { size: 20, make(g, c) { el('path', { d: 'M4 -26C12 -14 18 -8 16 2C15 10 8 14 0 14C-9 14 -16 8 -16 0C-16 -9 -9 -12 -6 -20C-4 -16 -3 -13 -1 -11C2 -16 3 -21 4 -26Z', fill: c.heat }, g); return { tick() {} }; } },
      shaving: { size: 8, make(g, c) { el('path', { d: 'M-8 2Q0 -8 8 2L6 4Q0 -4 -6 4Z', fill: c.metalL }, g); return { tick() {} }; } }
    }
  };

  // ---------- worlds
  const WORLDS = {
    // Inside a blood vessel: the walls flow past, red cells tumble along, and whatever the story is about happens in the middle.
    // approved: shown only after a person has looked at it and said yes. Tests can't judge taste, so a person does.
    body: {
      approved: '2026-11-07',
      can: { actors: ['germ', 'piece', 'antibody', 'whitecell', 'memorycell', 'redcell', 'platelet'], verbs: ['flow', 'arrive', 'attach', 'engulf', 'split', 'learn', 'block', 'leave'] },
      colors: p => ({ wall: hx(p.wall, '#8c2d3b', .8), wallD: hx(p.wall, '#5c1a26', .82), plasma: hx(p.wall, '#efb2a6', .82), plasmaD: hx(p.wall, '#d98d80', .8), red: '#c8392f', redD: '#9c2a24', germ: '#79b34f', germD: '#4d7c31', white: '#f2ece0', whiteD: '#c9b9a6', pale: '#f6f1e6', glow: '#ffe7a3', ink: '#10151f' }),
      build(g, c, r, wear) {
        el('rect', { x: -400, y: -700, width: 1600, height: 1200, fill: c.plasma }, g);
        const far = el('g', {}, g); for (let i = 0; i < 5; i++) el('path', { d: `M${-200 + i * 260} -240C${-120 + i * 260} -160 ${-40 + i * 260} 0 ${40 + i * 260} 60`, stroke: c.plasmaD, 'stroke-width': 46, fill: 'none', 'stroke-linecap': 'round', opacity: .55 }, far);
        const walls = el('g', {}, g), wallPath = (top, ph) => { let d = top ? `M-200 -700L-200 -236` : `M-200 500L-200 64`; for (let x = -200; x <= 1200; x += 20) d += `L${x} ${(top ? -236 : 64) + Math.sin(x * .012 + ph) * 14 * (top ? 1 : -1)}`; return d + (top ? 'L1200 -700Z' : 'L1200 500Z'); };
        const wt = el('path', { fill: c.wall }, walls), wb = el('path', { fill: c.wall }, walls), wt2 = el('path', { fill: c.wallD }, walls), wb2 = el('path', { fill: c.wallD }, walls);
        const crowd = el('g', {}, g), cells = []; for (let i = 0; i < 16; i++) { const k = i % 5 === 4 ? 'platelet' : 'redcell', gg = el('g', {}, crowd); cells.push({ g: gg, a: wear(gg, k, c), x0: r() * 1100, y: -200 + r() * 240, v: 55 + r() * 40, ph: r() * 6, s: .7 + r() * .45 }); }
        return { far, tick(t) { const ph = t * .8; wt.setAttribute('d', wallPath(true, ph)); wb.setAttribute('d', wallPath(false, ph + 1)); wt2.setAttribute('d', wallPath(true, ph + .6).replace(/-236/g, '-262')); wb2.setAttribute('d', wallPath(false, ph + 1.7).replace(/ 64/g, ' 92')); far.setAttribute('transform', `translate(${(-(t * 14) % 260).toFixed(1)} 0)`); cells.forEach(o => { const x = ((o.x0 + t * o.v) % 1100) - 150; tr(o.g, x, o.y + Math.sin(t + o.ph) * 8, o.s, (t * 30 + o.ph * 50) % 360); o.a.tick(t, o.ph); }); } };
      }
    },
    // Inside an engine: a piston pumps, the crank turns, gears mesh, and oil runs through a channel to the moving parts.
    machine: {
      approved: false, // not yet approved: not a clear piston engine; a mechanic would not find it helpful
      can: { actors: ['oil', 'spark', 'heat', 'shaving'], verbs: ['run', 'flow', 'coat', 'grind', 'heat', 'cool', 'stop'] },
      colors: p => ({ back: hx(p.wall, '#22262c', .45), block: hx(p.pm, '#6d737b', .35), blockD: hx(p.pd, '#3c4148', .3), bore: hx(p.pd, '#14171b', .5), metal: '#c7ccd2', metalD: '#8e959d', metalL: '#e4e7ea', oil: '#d29a2e', oilD: '#a8741c', spark: '#ffd24a', heat: '#e4603a', ink: '#10151f', pale: '#f6f1e6' }),
      build(g0, c) {
        el('rect', { x: -400, y: -700, width: 1600, height: 1200, fill: c.back }, g0);
        const g = el('g', { transform: 'translate(46 -34) scale(.86)' }, g0);
        for (let i = 0; i < 9; i++) el('rect', { x: -60 + i * 110, y: -320, width: 6, height: 480, fill: c.blockD, opacity: .5 }, g);
        el('path', { d: 'M110 -250H470Q490 -250 490 -230V40Q490 60 470 60H110Q90 60 90 40V-230Q90 -250 110 -250Z', fill: c.block }, g);
        const bores = [190, 330].map(x => el('rect', { x: x - 48, y: -230, width: 96, height: 200, fill: c.bore }, g));
        const coat = [190, 330].map(x => [el('rect', { x: x - 48, y: -230, width: 8, height: 0, fill: c.oil }, g), el('rect', { x: x + 40, y: -230, width: 8, height: 0, fill: c.oil }, g)]);
        const glow = [190, 330].map(x => el('rect', { x: x - 48, y: -230, width: 96, height: 40, fill: c.heat, opacity: 0 }, g));
        const parts = [190, 330].map((x, i) => { const rod = el('line', { stroke: c.metalD, 'stroke-width': 16, 'stroke-linecap': 'round' }, g), pis = el('g', {}, g); el('rect', { x: -42, y: -30, width: 84, height: 60, rx: 4, fill: c.metal }, pis); el('rect', { x: -42, y: -22, width: 84, height: 5, fill: c.metalD }, pis); el('rect', { x: -42, y: -12, width: 84, height: 5, fill: c.metalD }, pis); return { x, rod, pis, ph: i * Math.PI }; });
        const crank = el('g', {}, g); el('circle', { r: 58, fill: c.blockD }, crank); el('circle', { r: 46, fill: c.metalD }, crank); for (let i = 0; i < 6; i++) el('rect', { x: -4, y: -44, width: 8, height: 40, fill: c.blockD, transform: `rotate(${i * 60})` }, crank); el('circle', { r: 12, fill: c.metal }, crank);
        const gear = (r, n) => { let d = ''; for (let i = 0; i < n * 2; i++) { const a0 = i / (n * 2) * Math.PI * 2, a1 = (i + 1) / (n * 2) * Math.PI * 2, rr = i % 2 ? r : r + 10; d += (i ? 'L' : 'M') + (Math.cos(a0) * rr).toFixed(1) + ' ' + (Math.sin(a0) * rr).toFixed(1) + 'L' + (Math.cos(a1) * rr).toFixed(1) + ' ' + (Math.sin(a1) * rr).toFixed(1); } return d + 'Z'; };
        const g1 = el('g', {}, g), g2 = el('g', {}, g); el('path', { d: gear(46, 12), fill: c.metal }, g1); el('circle', { r: 14, fill: c.blockD }, g1); el('path', { d: gear(30, 8), fill: c.metalD }, g2); el('circle', { r: 10, fill: c.blockD }, g2);
        // The oil channel runs from a sump at the bottom up to both cylinders and the gears.
        const channel = 'M80 110H560V-60M560 -60H640M300 110V60M190 110V60', chan = el('path', { d: 'M40 132H600V30Q600 -40 640 -40', stroke: c.blockD, 'stroke-width': 18, fill: 'none', 'stroke-linejoin': 'round' }, g);
        el('rect', { x: 20, y: 110, width: 600, height: 34, rx: 6, fill: c.blockD }, g); const sump = el('rect', { x: 26, y: 122, width: 588, height: 18, rx: 4, fill: c.oil }, g);
        let speed = 1;
        return {
          coat, glow, setSpeed(s) { speed = s; }, sump,
          tick(t, run) { const a = run * Math.PI * 2; crank.setAttribute('transform', `translate(260 120) rotate(${(a * 57.3).toFixed(1)})`); g1.setAttribute('transform', `translate(600 -150) rotate(${(a * 57.3 * .7).toFixed(1)})`); g2.setAttribute('transform', `translate(676 -96) rotate(${(-a * 57.3 * 1.05 + 10).toFixed(1)})`);
            parts.forEach(p => { const py = -150 + Math.sin(a + p.ph) * 60; tr(p.pis, p.x, py); const cx = 260 + Math.cos(a + p.ph) * 34, cy = 120 + Math.sin(a + p.ph) * 34; p.rod.setAttribute('x1', p.x); p.rod.setAttribute('y1', py + 20); p.rod.setAttribute('x2', cx.toFixed(1)); p.rod.setAttribute('y2', cy.toFixed(1)); }); }
        };
      }
    }
  };
  const ALIAS = { virus: 'germ', bacteria: 'germ', bacterium: 'germ', pathogen: 'germ', antigen: 'piece', vaccine: 'piece', antibodies: 'antibody', 'white cell': 'whitecell', 'white blood cell': 'whitecell', tcell: 'whitecell', 'b cell': 'whitecell', bcell: 'whitecell', 'memory cell': 'memorycell', 'red cell': 'redcell', 'red blood cell': 'redcell', blood: 'redcell', friction: 'spark', sparks: 'spark', metal: 'shaving', wear: 'shaving', lubricant: 'oil', grease: 'oil', fire: 'heat', hot: 'heat' };
  const kindOf = (world, name) => { const n = String(name || '').toLowerCase().trim().replace(/s$/, ''), k = ALIAS[n] || ALIAS[String(name || '').toLowerCase()] || n; return WORLDS[world] && WORLDS[world].can.actors.includes(k) ? k : null; };

  /* ---------- one shot: a world, a few actors, and one thing happening between them
     look (optional): the film's style. { style: the slots (SceneStyle), piece: the drawing's cut or rough edge filter,
     dots: its halftone or hatch pattern }. Colours go through the palette; under a spot palette only the actors the
     shot names keep theirs, so the eye goes to them. Every actor gets the shadow band, and the drawing's ink rule
     outlines the shapes (class sk-wd), but not the label (sk-no). */
  let shots = 0;
  function shot(parent, worldName, spec, palette, seed, look) {
    const W = WORLDS[worldName]; if (!W) return null;
    const SS = root.SceneStyle, S = look && look.style && SS && !SS.plain(look.style) ? look.style : null, raw = W.colors(palette);
    const paint = keep => { if (!S) return raw; const o = {}; for (const k in raw) o[k] = SS.colour(raw[k], S, keep); return o; };
    const c = paint('grey'), cKeep = S && S.palette === 'spot' ? paint(true) : c;
    const g = el('g', S ? { display: 'none', class: 'sk-wd' } : { display: 'none' }, parent), inner = el('g', {}, g), r = rng(hash(seed + worldName + JSON.stringify(spec)));
    // The shadow band: a silhouette of each actor (a white copy of it, as a mask) filled with ink or dots, kept to the
    // far side of the actor's own box, so it follows the actor as it moves and changes shape.
    const sid = 'skw' + (++shots), shaded = S && S.shading !== 'flat', defs = shaded ? el('defs', {}, g) : null;
    let made = 0;
    if (shaded) {
      const hard = S.shading !== 'soft', grad = el('linearGradient', { id: sid + '-g', x1: 0, y1: 0, x2: 1, y2: 1 }, defs);
      (hard ? [[0, '#000'], [.52, '#000'], [.52, '#fff'], [1, '#fff']] : [[0, '#000'], [.3, '#000'], [1, '#fff']]).forEach(([o, k]) => el('stop', { offset: o, 'stop-color': k }, grad));
      el('rect', { x: 0, y: 0, width: 1, height: 1, fill: `url(#${sid}-g)` }, el('mask', { id: sid + '-b', maskContentUnits: 'objectBoundingBox' }, defs));
      el('feColorMatrix', { values: '0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 1 0' }, el('filter', { id: sid + '-w' }, defs));
    }
    const wear = (gg, kind, cc) => {
      if (!S) return ACTORS[worldName][kind].make(gg, cc);
      const body = el('g', { id: sid + '-' + (++made) }, gg), a = ACTORS[worldName][kind].make(body, cc);
      if (shaded) {
        const z = ACTORS[worldName][kind].size * 1.5, box = { x: -z, y: -z, width: 2 * z, height: 2 * z }, half = S.shading === 'halftone' || S.shading === 'hatch';
        el('use', { href: '#' + body.id, filter: `url(#${sid}-w)` }, el('mask', Object.assign({ id: body.id + '-m', maskUnits: 'userSpaceOnUse' }, box), defs));
        const sh = el('g', { class: 'sk-sh', mask: `url(#${sid}-b)`, style: half ? 'opacity:.55' : S.shading === 'soft' ? 'opacity:.2' : 'opacity:.3' }, gg);
        el('rect', Object.assign({ mask: `url(#${body.id}-m)`, style: half && look.dots ? `fill:${look.dots}` : 'fill:var(--skInk)' }, box), sh);
      }
      if (look.piece) gg.setAttribute('filter', look.piece);
      return a;
    };
    const base = W.build(inner, c, r, wear), stage = el('g', {}, inner), labelG = el('g', S ? { class: 'sk-no' } : {}, g);
    const verb = (spec.verb || (worldName === 'machine' ? 'run' : 'flow')).toLowerCase(), aK = kindOf(worldName, spec.a), bK = kindOf(worldName, spec.b);
    const make = (kind, s) => { const gg = el('g', {}, stage), a = wear(gg, kind, cKeep); return { g: gg, a, s: s || 1, ph: r() * 6 }; };
    const actors = { a: [], b: [] }, missing = [];
    if (spec.a && !aK) missing.push(spec.a); if (spec.b && !bK) missing.push(spec.b);
    if (worldName === 'body') {
      if (bK) actors.b.push(make(bK, 1.15));
      const n = aK === 'antibody' ? 7 : verb === 'split' ? 8 : aK ? (verb === 'learn' || verb === 'engulf' ? 1 : 3) : 0;
      for (let i = 0; i < n; i++) actors.a.push(make(aK, aK === 'antibody' ? 1 : 1));
    } else {
      if (aK) for (let i = 0; i < (aK === 'oil' ? 14 : aK === 'spark' ? 10 : aK === 'shaving' ? 8 : 3); i++) actors.a.push(make(aK, 1));
    }
    let label = null; if (spec.label) { label = el('g', { opacity: 0 }, labelG); const tw = Math.min(380, 18 + String(spec.label).length * 9.2); el('rect', { x: -tw / 2, y: -17, width: tw, height: 30, fill: '#14192a', opacity: .86 }, label); const tx = el('text', { x: 0, y: 4, 'text-anchor': 'middle', fill: '#fff6dc', 'font-size': 16, 'font-style': 'italic', 'font-family': 'Georgia,serif' }, label); tx.textContent = String(spec.label).slice(0, 40); }
    // A world opens by zooming out from the point the camera dived into, and can close by zooming back into it.
    const intro = spec.into === 'dive', outro = spec.out === 'pull';
    return {
      g, missing,
      update(t, dur) {
        g.setAttribute('display', '');
        const u = clamp(t / Math.max(.5, dur), 0, 1), zin = intro ? ease(span(t, 0, .9)) : 1, zout = outro ? 1 - ease(span(t, dur - .8, dur)) : 1, zoom = Math.min(zin, zout);
        const s = mix(14, 1, zoom), sc = s * (1 + .05 * u);
        inner.setAttribute('transform', `translate(${CX} ${CY}) scale(${sc.toFixed(3)}) translate(${-CX - u * 18} ${-CY})`);
        g.setAttribute('opacity', Math.min(1, zoom * 3).toFixed(2));
        if (worldName === 'body') {
          base.tick(t);
          const bx = CX + 40, by = CY + Math.sin(t * .9) * 10;
          actors.b.forEach(o => { let x = bx, y = by, sc2 = o.s, op = 1; if (verb === 'arrive' || verb === 'flow') x = mix(-80, bx, ease(span(t, .2, 2.4))); if (verb === 'leave') x = mix(bx, 900, ease(span(t, dur * .4, dur))); if (verb === 'engulf') { const k = ease(span(t, dur * .3, dur * .75)); sc2 = o.s * (1 - .75 * k); op = 1 - k * .9; } if (verb === 'attach') { const stop = ease(span(t, dur * .25, dur * .7)); x = mix(bx - 40 + Math.sin(t * 2) * 30, bx, stop); } if (verb === 'block') x = mix(900, bx + 120, ease(span(t, 0, dur * .4))) + Math.sin(span(t, dur * .4, dur * .6) * Math.PI) * 30; tr(o.g, x, y, sc2, Math.sin(t * 1.3 + o.ph) * 10); o.g.setAttribute('opacity', op.toFixed(2)); o.a.tick(t, o.ph); });
          actors.a.forEach((o, i) => { const n = actors.a.length; let x, y, rot = 0, sc2 = o.s;
            if (verb === 'attach') { const k = ease(span(t, .3 + i * .18, 1.6 + i * .22)), ang = -Math.PI / 2 + (i - (n - 1) / 2) * (Math.PI * 2 / n), sx = -60 - i * 40, sy = -200 + (i % 3) * 120, tx = bx + Math.cos(ang) * 58, ty = by + Math.sin(ang) * 58; x = mix(sx, tx, k); y = mix(sy, ty, k) + (1 - k) * Math.sin(t * 3 + i) * 12; rot = mix(t * 90 + i * 40, ang * 57.3 + 90, k); }
            else if (verb === 'engulf') { const k = ease(span(t, .2, dur * .55)); x = mix(-90, bx, k); y = mix(by + 30, by, k); sc2 = 1.25; }
            else if (verb === 'split') { const gen = Math.min(3, Math.floor(span(t, .6, dur * .85) * 4)), cnt = 1 << gen, show = i < cnt, ang = i / Math.max(1, cnt) * Math.PI * 2 + t * .3, rad = gen ? 40 + gen * 30 : 0; x = bx - 60 + Math.cos(ang) * rad; y = by + Math.sin(ang) * rad * .7; sc2 = show ? 1 : .001; }
            else if (verb === 'learn') { x = mix(-90, bx - 140, ease(span(t, .1, 1.6))); y = by; sc2 = 1 + .1 * Math.sin(t * 3); }
            else if (verb === 'block') { x = bx; y = by - 80 + i * 80; }
            else if (verb === 'leave') { x = mix(bx - 140 - i * 70, 950, ease(span(t, dur * .3, dur))); y = by - 60 + i * 60; }
            else { x = ((-120 - i * 260 + t * 110) % 1100 + 1100) % 1100 - 150; y = by - 90 + (i % 3) * 90 + Math.sin(t + i) * 15; rot = t * 40; }
            tr(o.g, x, y, sc2, rot); o.a.tick(t, o.ph); });
        } else {
          // Speed of the engine follows the story: oil keeps it running, without oil it grinds to a stop.
          const run = verb === 'stop' ? 1 - Math.pow(1 - span(t, 0, dur), 2) * .0 : 1, spd = verb === 'stop' ? Math.max(0, 1 - span(t, .5, dur * .8)) : verb === 'grind' ? .55 + .1 * Math.sin(t * 9) : 1;
          const phase = t * 1.6 * (verb === 'stop' ? (1 - span(t, .5, dur * .8) * .5) : 1) * (verb === 'grind' ? .65 : 1);
          base.tick(t, verb === 'stop' ? phase * spd : phase);
          const coatK = verb === 'coat' || verb === 'flow' || verb === 'cool' ? ease(span(t, .4, dur * .7)) : 0; base.coat.forEach(p => p.forEach(rc => rc.setAttribute('height', (200 * coatK).toFixed(1))));
          const heatK = verb === 'heat' || verb === 'grind' ? ease(span(t, .3, dur * .7)) : verb === 'cool' ? 1 - ease(span(t, .3, dur * .8)) : 0; base.glow.forEach(gl => { gl.setAttribute('opacity', (heatK * .75 * (.85 + .15 * Math.sin(t * 7))).toFixed(2)); gl.setAttribute('height', (40 + heatK * 120).toFixed(1)); });
          const path = [[40, 124], [600, 124], [600, 30], [600, -40], [640, -40]], plen = 560 + 94 + 70 + 40, along = s => { let d = s; for (let i = 1; i < path.length; i++) { const a = path[i - 1], b = path[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d <= L) return [mix(a[0], b[0], d / L), mix(a[1], b[1], d / L)]; d -= L; } return path[path.length - 1]; };
          actors.a.forEach((o, i) => { let x, y, rot = 0, sc2 = 1;
            if (aK === 'oil') { const s = ((t * 140 + i * plen / actors.a.length) % plen); [x, y] = along(s); if (verb === 'coat') { const k = span(t, .2 + i * .1, 1.6 + i * .1), side = i % 2 ? 1 : -1, bx2 = i % 4 < 2 ? 190 : 330; x = mix(x, bx2 + side * 44, k); y = mix(y, -200 + (i * 37) % 180, k); } }
            else if (aK === 'spark') { const at = i % 2 ? [638, -124] : [i % 4 < 2 ? 142 : 378, -150 + Math.sin(t * 3 + i) * 60], k = (t * 2.5 + i * .37) % 1; x = at[0] + Math.cos(i * 2.1) * k * 50; y = at[1] + Math.sin(i * 2.1) * k * 50 - k * 20; sc2 = verb === 'grind' || verb === 'heat' ? 1 - k : 0.0001; }
            else if (aK === 'heat') { x = [190, 330, 600][i % 3]; y = -250 - ((t * 40 + i * 30) % 60); sc2 = verb === 'cool' ? Math.max(.01, 1 - span(t, .3, dur * .8)) : .8 + .2 * Math.sin(t * 5 + i); }
            else { x = 600 + Math.cos(i * 1.7) * 60 * span(t, 0, dur); y = -80 + ((t * 60 + i * 30) % 200); rot = t * 200 + i * 40; sc2 = verb === 'grind' ? 1 : .0001; }
            tr(o.g, x, y, sc2, rot); o.a.tick(t, o.ph); });
          const shake = verb === 'grind' ? Math.sin(t * 60) * 2 : 0; stage.setAttribute('transform', `translate(${shake.toFixed(1)} 0)`);
        }
        if (label) { label.setAttribute('opacity', ease(span(t, .9, 1.4)).toFixed(2)); tr(label, worldName === 'body' ? CX + 40 : CX, worldName === 'body' ? -210 : -262); }
      },
      hide() { g.setAttribute('display', 'none'); }
    };
  }
  // What each world can show, written out for a model to choose from.
  const describe = () => Object.entries(WORLDS).filter(([, w]) => w.approved).map(([k, w]) => `${k}: actors ${w.can.actors.join(' ')}; verbs ${w.can.verbs.join(' ')}`).join('\n');
  root.SceneWorlds = { WORLDS, ACTORS, shot, describe, kindOf, VIEW, can: name => WORLDS[name] && WORLDS[name].approved ? WORLDS[name].can : null, approved: name => !!(WORLDS[name] && WORLDS[name].approved) };
})(typeof window !== 'undefined' ? window : globalThis);
