/* The tone: one colour pass over the whole finished picture, the way a colourist grades a film. It's the cheapest way to
   make a film feel like one piece, and the first piece of the style wardrobe.
   A tone is a few numbers: exposure, saturation, contrast, a white balance, lifted or crushed shadows, a duotone, glow on
   bright things, a dark edge round the frame and grain. Every tone is the same filter with different numbers, so one tone
   cross-fades into the next by mixing the numbers, and a film can change tone from any spoken line on.
   A form names tones only from the list below: the numbers are the engine's, so nothing a form says becomes markup.
   SceneTone.plan(form, lineAt, pin)  a function of time giving the tone's numbers at that time
   SceneTone.layer({ picture, over, before, house })  puts the pass on a page; .set(numbers) applies them */
(function (root) {
  const DEF = { bright: 1, sat: 1, contrast: 1, tint: [1, 1, 1], lift: 0, crush: 0, duo: null, duoAmt: 0, glow: 0, glowAt: .7, glowSize: .012, vignette: 0 };
  // Generic looks, named for what they do. "plain" changes nothing.
  const PRESETS = {
    plain: {},
    warm: { tint: [1.08, 1, .86], duo: ['#4a2a12', '#ffdcae'], duoAmt: .38, sat: 1.1, lift: .02, glow: .22, vignette: .25 },
    cool: { tint: [.92, .98, 1.08], duo: ['#0d1a2e', '#e3f0ff'], duoAmt: .15, sat: .92, contrast: 1.03, vignette: .2 },
    dusk: { tint: [1.08, .92, .96], duo: ['#2a1b3d', '#ffc47a'], duoAmt: .3, glow: .32, vignette: .4 },
    night: { bright: .78, tint: [.8, .88, 1.12], sat: .7, contrast: 1.08, crush: .05, glow: .5, glowAt: .6, vignette: .55 },
    faded: { tint: [1.04, 1, .93], sat: .72, contrast: .9, lift: .1, vignette: .3, grain: .4 },
    vivid: { sat: 1.3, contrast: 1.1, glow: .15 },
    dream: { tint: [1.03, .98, 1.05], sat: .85, lift: .08, glow: .65, glowAt: .55, glowSize: .02, vignette: .15 },
    print: { duo: ['#1d2a44', '#f4ead2'], duoAmt: 1, contrast: 1.4, crush: .04, grain: .3 },
    blueprint: { duo: ['#0f2f63', '#dbe9ff'], duoAmt: 1, contrast: 1.1, vignette: .3 },
    noir: { sat: 0, contrast: 1.35, crush: .05, vignette: .6, grain: .35 },
    // Noir's contrast and dark edge, keeping colour: for a drawing that has already gone grey but for one red.
    stark: { contrast: 1.3, crush: .05, vignette: .6, grain: .35 }
  };
  const NAMES = Object.keys(PRESETS), FADE = .8;
  const mix = (a, b, u) => a + (b - a) * u, ease = u => u * u * (3 - 2 * u);
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
  const toHex = c => '#' + c.map(v => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('');

  // A tone's full numbers: the page's own (its grain, say), then the preset's.
  const full = (name, house) => Object.assign({}, DEF, house, PRESETS[name] || {});
  function blend(a, b, u) {
    if (u <= 0) return a; if (u >= 1) return b;
    const o = {};
    for (const k of Object.keys(a)) {
      if (k === 'duo') continue;
      o[k] = Array.isArray(a[k]) ? a[k].map((v, i) => mix(v, b[k][i], u)) : mix(+a[k] || 0, +b[k] || 0, u);
    }
    // A duotone fades in or out by its amount, keeping the inks of whichever side has one.
    const da = a.duo || b.duo, db = b.duo || a.duo;
    o.duo = da ? [0, 1].map(i => toHex(hex(da[i]).map((v, j) => mix(v, hex(db[i])[j], u)))) : null;
    return o;
  }

  /* When each tone plays. form.tone is the tone from the start; form.tone_changes switch it from a spoken line on
     ({ from: 3, tone: "night" } means from the third spoken line). lineAt(n) is when line n starts, or null if the film
     has no such line. pin, from ?tone= in the address, overrides the form for the whole film. cuts: tones that switch
     at a time, [{ t, name }], brought by a change of style (kit_style.js): with no fade, or over fade seconds if
     given ({ t, name, fade }), when the style itself fades or wipes in. */
  function plan(form, lineAt, pin, house, cuts) {
    form = form || {};
    const first = PRESETS[pin] ? pin : PRESETS[form.tone] ? form.tone : null, steps = [];
    if (!PRESETS[pin]) for (const c of Array.isArray(form.tone_changes) ? form.tone_changes.slice(0, 6) : []) {
      const t = c && PRESETS[c.tone] && Number.isInteger(c.from) ? lineAt(c.from) : null;
      if (t !== null && t !== undefined && isFinite(t)) steps.push({ t: +t, name: c.tone });
    }
    if (!PRESETS[pin]) for (const c of Array.isArray(cuts) ? cuts : []) if (c && PRESETS[c.name] && isFinite(c.t)) steps.push(c.fade > 0 ? { t: +c.t, name: c.name, d: +c.fade } : { t: +c.t, name: c.name, cut: true });
    steps.sort((a, b) => a.t - b.t);
    const base = full(first || 'plain', house), tones = steps.map(s => full(s.name, house));
    return t => {
      let cur = base;
      for (let i = 0; i < steps.length; i++) { if (t < steps[i].t) break; cur = steps[i].cut ? tones[i] : blend(cur, tones[i], ease(Math.min(1, (t - steps[i].t) / (steps[i].d || FADE)))); }
      return cur;
    };
  }

  // The colour pass as one affine map on sRGB: [3 rows][r, g, b, offset].
  const ID = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0]], LUMA = [.2126, .7152, .0722];
  const then = (A, B) => A.map(row => [0, 1, 2, 3].map(j => row[0] * B[0][j] + row[1] * B[1][j] + row[2] * B[2][j] + (j === 3 ? row[3] : 0)));
  const scale = (k, off) => ID.map((r, i) => r.map((v, j) => (j === 3 ? off[i] : v * k[i])));
  function matrix(p) {
    let M = scale([p.bright, p.bright, p.bright], [0, 0, 0]);
    M = then(ID.map((r, i) => [0, 1, 2].map(j => (1 - p.sat) * LUMA[j] + p.sat * r[j]).concat(0)), M);
    M = then(scale([p.contrast, p.contrast, p.contrast], [0, 1, 2].map(() => .5 * (1 - p.contrast))), M);
    M = then(scale(p.tint, [0, 0, 0]), M);
    const c = Math.min(.5, p.crush), k = (1 - p.lift) / (1 - c);
    M = then(scale([k, k, k], [0, 1, 2].map(() => p.lift - c * k)), M);
    if (p.duo && p.duoAmt > 0) {
      const d = hex(p.duo[0]), l = hex(p.duo[1]), D = then([0, 1, 2].map(i => LUMA.map(w => w * (l[i] - d[i])).concat(d[i])), M);
      M = M.map((row, i) => row.map((v, j) => mix(v, D[i][j], p.duoAmt)));
    }
    return M;
  }
  const plainish = p => Math.abs(p.bright - 1) + Math.abs(p.sat - 1) + Math.abs(p.contrast - 1) + p.tint.reduce((s, v) => s + Math.abs(v - 1), 0) + p.lift + p.crush + (p.duo ? p.duoAmt : 0) + p.glow < 1e-4;

  // Film grain from a fixed seed, so every load draws the same frame and snapshot tests can compare them.
  let grainURL = null;
  function grainImage(doc) {
    if (grainURL) return grainURL;
    let seed = 0x9e3779b9; const rand = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; };
    const c = doc.createElement('canvas'); c.width = c.height = 220; const g = c.getContext('2d'), d = g.createImageData(220, 220);
    for (let i = 0; i < d.data.length; i += 4) { const v = 128 + (rand() - .5) * 60; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
    g.putImageData(d, 0, 0); return (grainURL = c.toDataURL());
  }

  /* The pass on a page. picture: the element holding every layer of the film (sets, people, labels), filtered as one.
     over: the film's box, where the dark edge and the grain sit above the picture; before: what they go under (a play
     button). house: the page's own numbers, such as kit.html's grain. A plain tone takes the filter off entirely. */
  let made = 0;
  function layer(o) {
    const doc = o.picture.ownerDocument, NS = 'http://www.w3.org/2000/svg', id = 'scene-tone-' + (++made);
    const box = (cls, css) => { const e = doc.createElement('div'); e.className = cls; e.style.cssText = 'position:absolute;inset:0;pointer-events:none;' + css; o.over.insertBefore(e, o.before || null); return e; };
    const vig = box('tone-edge', 'display:none'), grain = box('tone-grain', 'mix-blend-mode:overlay;display:none');
    const svg = doc.createElementNS(NS, 'svg'); svg.setAttribute('aria-hidden', 'true'); svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
    const filter = doc.createElementNS(NS, 'filter'); filter.setAttribute('id', id); filter.setAttribute('color-interpolation-filters', 'sRGB');
    for (const [k, v] of [['x', 0], ['y', 0], ['width', 1], ['height', 1]]) filter.setAttribute(k, v);
    svg.appendChild(filter); o.over.appendChild(svg);
    const el = (name, attrs, kids = []) => { const e = doc.createElementNS(NS, name); for (const k in attrs) e.setAttribute(k, attrs[k]); kids.forEach(c => e.appendChild(c)); return e; };
    const f4 = v => (Math.abs(v) < 5e-5 ? 0 : +v.toFixed(4));
    let shape = '', last = '';
    return {
      set(p) {
        const w = o.picture.clientWidth || 1000, key = JSON.stringify(p) + w;
        if (key === last) return; last = key;
        if (plainish(p)) { o.picture.style.filter = ''; shape = ''; }
        else {
          const M = matrix(p), values = M.map(r => [f4(r[0]), f4(r[1]), f4(r[2]), 0, f4(r[3])].join(' ')).join(' ') + ' 0 0 0 1 0';
          const glow = p.glow > .001, want = glow ? 'glow' : 'flat';
          if (want !== shape) {
            while (filter.firstChild) filter.removeChild(filter.firstChild);
            filter.appendChild(el('feColorMatrix', { in: 'SourceGraphic', type: 'matrix', result: 'c' }));
            if (glow) {
              // Only what is brighter than glowAt glows: lift it out, blur it, and lay it back over the picture as light.
              const fn = n => el(n, { type: 'linear' });
              filter.appendChild(el('feComponentTransfer', { in: 'c', result: 'hi' }, [fn('feFuncR'), fn('feFuncG'), fn('feFuncB')]));
              filter.appendChild(el('feGaussianBlur', { in: 'hi', result: 'b' }));
              filter.appendChild(el('feBlend', { in: 'c', in2: 'b', mode: 'screen' }));
            }
            shape = want; o.picture.style.filter = `url(#${id})`;
          }
          filter.firstChild.setAttribute('values', values);
          if (glow) {
            const th = Math.min(.95, p.glowAt), k = Math.min(1, p.glow) / (1 - th);
            filter.childNodes[1].childNodes.forEach(n => { n.setAttribute('slope', f4(k)); n.setAttribute('intercept', f4(-th * k)); });
            filter.childNodes[2].setAttribute('stdDeviation', f4(p.glowSize * w));
          }
        }
        vig.style.display = p.vignette > .001 ? '' : 'none';
        if (p.vignette > .001) vig.style.background = `radial-gradient(ellipse at 50% 50%, rgba(0,0,0,0) 48%, rgba(0,0,0,${f4(Math.min(1, p.vignette) * .85)}) 100%)`;
        const g = +p.grain || 0; grain.style.display = g > .001 ? '' : 'none';
        if (g > .001) { if (!grain.style.backgroundImage) grain.style.backgroundImage = `url(${grainImage(doc)})`; grain.style.opacity = f4(Math.min(1, g)); }
      }
    };
  }

  root.SceneTone = { PRESETS, NAMES, FADE, plan, layer, matrix, blend, full };
})(typeof window !== 'undefined' ? window : globalThis);
