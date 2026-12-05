/* The camera operator. Scenes never place the camera by hand: it reads what is happening and frames it, the way a person would.
   Built on three old ideas: frame what matters, lag slightly behind it like a real operator, and move through layers so depth shows. Pure logic, no drawing. */
(function (root) {
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t;
  const WIDE = { x: 400, y: -81, w: 800 };
  // Moves that any scene can use by name. Each takes 0 to 1 and returns where the camera is.
  const MOVES = {
    // Straight in or out of a target, keeping it steady on screen. A zoom that eases on the log of the width feels like moving, not scaling.
    dive(from, to, u) { const w = Math.exp(mix(Math.log(from.w), Math.log(to.w), u)), f = (w - to.w) / (from.w - to.w || 1); return { x: to.x + (from.x - to.x) * f, y: to.y + (from.y - to.y) * f, w }; },
    emerge(from, to, u) { return MOVES.dive(from, to, u); },
    push(from, to, u) { return MOVES.dive(from, to, u); },
    pull(from, to, u) { return MOVES.dive(from, to, u); },
    pan(from, to, u) { return { x: mix(from.x, to.x, u), y: mix(from.y, to.y, u), w: mix(from.w, to.w, u) }; },
    // A wide look that turns out to reveal something: slow start, fast middle, long settle.
    reveal(from, to, u) { const e = u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2; return MOVES.dive(from, to, e); },
    whip(from, to, u) { const e = u * u * u * (u * (6 * u - 15) + 10); return MOVES.pan(from, to, e); }
  };
  const boxOf = (e, s, proj, scaleAt, ICONS) => {
    if (e.type === 'person') { const d = s.pose.root[2], q = proj(s.pose.root[0], 0, d), k = scaleAt(d) * 100; return [q[0] - k * .34, q[1] - k * 1.72, q[0] + k * .34, q[1] + k * .06]; }
    if (e.type === 'prop') { if (s.held) return null; const d = s.d === undefined ? .35 : s.d, q = proj(s.x, s.y, d), k = (s.idea && root.SceneObjects ? root.SceneObjects.IDEA.card : ICONS[s.icon] ? ICONS[s.icon][0] : .7) * s.size * scaleAt(d) * 100; return [q[0] - k * .55, q[1] - k, q[0] + k * .55, q[1]]; }
    if (s.x !== undefined) { const q = proj(s.x, s.y || 0, .35); return [q[0] - 60, q[1] - 90, q[0] + 60, q[1]]; }
    return null;
  };
  // Decide the whole camera path before the first frame, so it can move ahead of the action and never hunts.
  function direct(tl, proj, scaleAt, ICONS) {
    const dt = .1, n = Math.ceil(tl.end / dt) + 2, raw = [];
    const beatAt = t => { let b = tl.beats[0]; for (const x of tl.beats) if (t >= x.t0) b = x; return b; };
    for (let i = 0; i < n; i++) {
      const t = i * dt, b = beatAt(t), wanted = b && b.camera;
      // A wide shot is never parked: it opens by drifting in, and closing shots slowly pull back to show everything.
      if (b && b.world) { raw.push(WIDE); continue; }
      const nb = b && tl.beats[b.idx + 1];
      if (nb && nb.world && nb.into === 'dive' && b.diveTo && t > b.t1 - 1.1) { const e = tl.ents[b.diveTo], s = e && tl.stateOf(e, t), q = s && boxOf(e, s, proj, scaleAt, ICONS); if (q) { const k = clamp((t - (b.t1 - 1.1)) / 1.1, 0, 1), e3 = k * k * k, cx = (q[0] + q[2]) / 2, cy = e.type === 'person' ? q[1] + (q[3] - q[1]) * .38 : (q[1] + q[3]) / 2; raw.push({ x: cx, y: cy, w: Math.exp(mix(Math.log(560), Math.log(26), e3)), dive: true }); continue; } }
      if (t < 1.4) { raw.push({ x: WIDE.x - 20 + t * 10, y: WIDE.y, w: 840 - t * 30 }); continue; }
      if (t > tl.end - 2 || wanted === 'wide') { const bt = wanted === 'wide' ? b.t0 : tl.end - 2, u = clamp((t - bt) / Math.max(1, tl.end - bt), 0, 1); raw.push({ x: WIDE.x + (.5 - u) * 40, y: WIDE.y, w: 690 + 170 * u }); continue; }
      // Words written across the set always win over a named shot, so the camera stands back far enough to read them.
      if (tl.order.some(id => { const e = tl.ents[id]; if (e.type !== 'text') return false; const s = tl.stateOf(e, t); return s && s.op > .05; })) { raw.push({ x: WIDE.x + Math.sin(t * .3) * 26, y: WIDE.y, w: 760 + Math.sin(t * .21) * 26 }); continue; }
      // A beat can name its shot: one thing close up, or a few things together. A real thing is drawn at its true size, so on its own it
      // gets a closer shot than an idea card or a thing in the sky does.
      if (wanted) { let bx = null, real = true; for (const id of String(wanted).split(',')) { const e = tl.ents[id], s = e && tl.stateOf(e, t); if (!s || (s.op !== undefined && s.op < .2)) continue; if (e.type !== 'prop' || s.idea || s.sign || s.sky || (root.SceneObjects && root.SceneObjects.SKY[s.icon])) real = false; const q = boxOf(e, s, proj, scaleAt, ICONS); if (q) bx = bx ? [Math.min(bx[0], q[0]), Math.min(bx[1], q[1]), Math.max(bx[2], q[2]), Math.max(bx[3], q[3])] : q; } if (bx) { const bw = bx[2] - bx[0], bh = bx[3] - bx[1], single = !String(wanted).includes(','), w = clamp(Math.max(bw * (single ? 2.1 : 1.45), bh * (single ? 1.9 : 1.45) * 16 / 9), single && real ? 240 : 420, 860); const u = clamp((t - b.t0) / Math.max(.5, b.t1 - b.t0), 0, 1); raw.push({ x: (bx[0] + bx[2]) / 2 + (single ? (u - .5) * w * .05 : (u - .5) * w * .14), y: (bx[1] + bx[3]) / 2 - bh * .05, w: w * (single ? 1.14 - .28 * u : 1.06 - .14 * u) }); continue; } }
      let box = null;
      for (const id of tl.order) {
        const e = tl.ents[id]; if (id.startsWith('stand_') || e.seat || e.type === 'text') continue;
        const s = tl.stateOf(e, t); if (!s || (s.op !== undefined && s.op < .3)) continue;
        // Something matters if it has just started, or is about to, or the beat names it.
        const fresh = e.segs.some(g => g.t0 > .2 && t > g.t0 - .5 && t < g.t0 + 2.4 && (g.t1 - g.t0) > .02);
        if (!fresh && wanted !== id) continue;
        const q = boxOf(e, s, proj, scaleAt, ICONS); if (!q) continue;
        box = box ? [Math.min(box[0], q[0]), Math.min(box[1], q[1]), Math.max(box[2], q[2]), Math.max(box[3], q[3])] : q;
      }
      if (!box) { const k = b && b.idx % 2 === 1 ? { x: WIDE.x + 34, y: WIDE.y, w: 690 } : { x: WIDE.x - 30, y: WIDE.y, w: 790 }; raw.push(k); continue; }
      const bw = box[2] - box[0], bh = box[3] - box[1], w = clamp(Math.max(bw * 1.5, bh * 1.5 * 16 / 9), 460, 860);
      // Each beat takes a slightly different view of the subject, so a talking scene still has somewhere to go.
      const odd = b.idx % 2 === 1, vary = odd ? .86 : 1.1, side = (odd ? 1 : -1) * Math.min(46, w * .06);
      raw.push({ x: (box[0] + box[2]) / 2 + side, y: (box[1] + box[3]) / 2 - bh * .04, w: clamp(w * vary, 460, 860) });
    }
    // Smooth in both directions: the operator lags behind sudden changes, and starts moving a little before they happen.
    const a = 1 - Math.exp(-dt / .55), xs = raw.map(c => c.x), ys = raw.map(c => c.y), ws = raw.map(c => Math.log(c.w));
    // A cut is a clean jump: smoothing never runs across one, and the new shot starts already framed.
    const cutAt = new Set(tl.beats.filter(b => b.cut || b.world).map(b => Math.round((b.t0 + .15) / dt)));
    // A dive is already a deliberate move, so the operator doesn't soften it.
    raw.forEach((c, i) => { if (c.dive) { cutAt.add(i); cutAt.add(i + 1); } });
    for (const arr of [xs, ys, ws]) { for (let i = 1; i < n; i++) if (!cutAt.has(i)) arr[i] = arr[i - 1] + (arr[i] - arr[i - 1]) * a; for (let i = n - 2; i >= 0; i--) if (!cutAt.has(i + 1)) arr[i] = arr[i + 1] + (arr[i] - arr[i + 1]) * a; }
    raw.forEach((c, i) => { if (c.dive) { xs[i] = c.x; ys[i] = c.y; ws[i] = Math.log(c.w); } });
    return {
      at(t) {
        const u = clamp(t / dt, 0, n - 1.001), i = Math.floor(u), f = u - i, w0 = Math.exp(mix(ws[i], ws[i + 1], f));
        // Never quite still: a slow breath on top, kept separate so it does not disturb the framing.
        const w = w0 * (1 + .012 * Math.sin(t * .31)), H = w * 9 / 16;
        const diving = raw[i] && raw[i].dive, x = diving ? mix(xs[i], xs[i + 1], f) : clamp(mix(xs[i], xs[i + 1], f) + Math.sin(t * .19) * w * .012, w / 2 - 34, 834 - w / 2), y = diving ? mix(ys[i], ys[i + 1], f) : clamp(mix(ys[i], ys[i + 1], f), -318 + H / 2, 146 - H / 2);
        return { x, y, w };
      }
    };
  }
  root.SceneCamera = { direct, MOVES, WIDE };
})(typeof window !== 'undefined' ? window : globalThis);
