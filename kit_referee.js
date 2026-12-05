/* The referee: measures the laws of the body on people exactly as they are drawn, in numbers, so a film can't hide a
   sliding foot or an elbow bent backwards behind a good grade. It runs in Node (tools/referee.cjs, over every film) and in the
   page (?debug=physics draws what it measures over the picture).
   First the film is baked: every person's drawn skeleton (kit_people3d.js skeleton) sampled 60 times a second. Then each
   law reads the baked tracks. Lengths are in metres for the person (page units divided by their scale where they stand). */
(function (root) {
  const HZ = 60, K = () => root.SceneKit, P3 = () => root.People3D;
  const JOINTS = ['pelvis', 'spine_03', 'neck_01', 'Head', 'upperarm_l', 'lowerarm_l', 'hand_l', 'upperarm_r', 'lowerarm_r', 'hand_r', 'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'ball_leaf_l', 'thigh_r', 'calf_r', 'foot_r', 'ball_r', 'ball_leaf_r'];
  const J = {}; JOINTS.forEach((n, i) => { J[n] = i; });
  const NJ = JOINTS.length;
  // Warn and fail lines for each law. Lengths in cm, angles in degrees, speeds in m/s, times in seconds.
  const LAWS = {
    slide: { warn: 1.5, fail: 3, unit: 'cm', says: 'a foot on the floor slides' },
    pop: { warn: 1.5, fail: 2.5, unit: 'cm', says: 'a part of the body jumps between two frames' },
    speed: { warn: 1, fail: 1.3, unit: '×', says: 'a hand, foot or head moves faster than the action allows' },
    balance: { warn: 0, fail: 4, unit: 'cm', says: 'the body’s weight is outside its feet' },
    stride: { warn: 5, fail: 15, unit: 'cm', says: 'a walking body would fall: its weight can’t be caught by the next step' },
    joint: { warn: 5, fail: 15, unit: '°', says: 'a joint bends past what a body can do' },
    bone: { warn: .1, fail: .1, unit: '%', says: 'a bone changes length' },
    floor: { warn: .5, fail: 1.5, unit: 'cm', says: 'a part of the body goes into the floor' },
    bodies: { warn: .5, fail: 1.5, unit: 'cm', says: 'two people pass through each other' }
  };
  // Mass of each part of the body as a share of the whole, and where its centre sits along it (Winter, after Dempster).
  const MASS = [['neck_01', 'Head', .081, 1.6], ['pelvis', 'neck_01', .497, .5], ['upperarm_l', 'lowerarm_l', .028, .436], ['upperarm_r', 'lowerarm_r', .028, .436], ['lowerarm_l', 'hand_l', .022, .682], ['lowerarm_r', 'hand_r', .022, .682], ['thigh_l', 'calf_l', .1, .433], ['thigh_r', 'calf_r', .1, .433], ['calf_l', 'foot_l', .061, .606], ['calf_r', 'foot_r', .061, .606]];
  // How far each joint may bend, measured from the body's resting pose. A hinge (knee, elbow) bends one way about one axis
  // (flex), a little sideways (off) and turns along the bone (twist). The others turn in a cone (swing) and twist.
  // The lines cover everything the motion clips (real people, captured) do, so a pose past them was made up by the engine.
  // The clips bend knees and elbows sideways a lot more than anatomy books say (up to 56°), so "off" is loose for now.
  const LIMITS = [
    { name: 'left knee', bone: 'calf_l', from: 'thigh_l', along: 'foot_l', hinge: [-8, 155], off: 60, twist: 45 },
    { name: 'right knee', bone: 'calf_r', from: 'thigh_r', along: 'foot_r', hinge: [-8, 155], off: 60, twist: 45 },
    { name: 'left elbow', bone: 'lowerarm_l', from: 'upperarm_l', along: 'hand_l', hinge: [-5, 150], off: 50, twist: 90 },
    { name: 'right elbow', bone: 'lowerarm_r', from: 'upperarm_r', along: 'hand_r', hinge: [-5, 150], off: 50, twist: 90 },
    { name: 'left hip', bone: 'thigh_l', from: 'pelvis', along: 'calf_l', swing: 125, twist: 45 },
    { name: 'right hip', bone: 'thigh_r', from: 'pelvis', along: 'calf_r', swing: 125, twist: 45 },
    { name: 'left shoulder', bone: 'upperarm_l', from: 'clavicle_l', along: 'lowerarm_l', swing: 150, twist: 100 },
    { name: 'right shoulder', bone: 'upperarm_r', from: 'clavicle_r', along: 'lowerarm_r', swing: 150, twist: 100 },
    { name: 'neck', bone: 'Head', from: 'spine_03', up: true, swing: 75, twist: 85 },
    { name: 'back', bone: 'spine_03', from: 'pelvis', up: true, swing: 90, twist: 50 }
  ];
  const BONES = [['upperarm_l', 'lowerarm_l'], ['lowerarm_l', 'hand_l'], ['upperarm_r', 'lowerarm_r'], ['lowerarm_r', 'hand_r'], ['thigh_l', 'calf_l'], ['calf_l', 'foot_l'], ['thigh_r', 'calf_r'], ['calf_r', 'foot_r'], ['spine_03', 'neck_01']];
  // How thick each part is, so its centre can be kept that far above the floor. Feet are put on the floor by the drawing itself.
  const RADIUS = { pelvis: .1, spine_03: .12, neck_01: .06, Head: .1, upperarm_l: .05, lowerarm_l: .04, hand_l: .03, upperarm_r: .05, lowerarm_r: .04, hand_r: .03, thigh_l: .08, calf_l: .05, thigh_r: .08, calf_r: .05 };
  // Fastest a hand, foot or head may move in each kind of action (m/s).
  const SPEED = { calm: 1.8, move: 2.5, walk: 3.8, fast: 9 };
  const PLANT = .015, FOOT_W = .045, HEEL_BACK = .04, CATCH = .55, SUSTAIN = .25;
  // How far the sole is below each foot joint, measured on the body mesh in its resting pose (body units): the heel 9.4 below
  // the ankle, the ball and toe tip 2.4 below theirs. (The drawing stands the ankle 8 above the floor, so a heel sinks a little.)
  const SOLE = { heel: .094, ball: .024, toe: .024 };

  // --- small maths ---
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(a[0], a[1], a[2]);
  const nrm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const rotOf = m => { const c = [[m[0], m[1], m[2]], [m[4], m[5], m[6]], [m[8], m[9], m[10]]].map(nrm); return [c[0][0], c[1][0], c[2][0], c[0][1], c[1][1], c[2][1], c[0][2], c[1][2], c[2][2]]; }; // row-major 3×3
  const qmat = q => { const [x, y, z, w] = q; return [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]; };
  const mm = (A, B) => { const o = new Array(9); for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o[r * 3 + c] = A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c]; return o; };
  const tr = A => [A[0], A[3], A[6], A[1], A[4], A[7], A[2], A[5], A[8]], mv = (A, v) => [A[0] * v[0] + A[1] * v[1] + A[2] * v[2], A[3] * v[0] + A[4] * v[1] + A[5] * v[2], A[6] * v[0] + A[7] * v[1] + A[8] * v[2]];
  const quatOf = M => { const t = M[0] + M[4] + M[8]; let x, y, z, w; if (t > 0) { const s = Math.sqrt(t + 1) * 2; w = s / 4; x = (M[7] - M[5]) / s; y = (M[2] - M[6]) / s; z = (M[3] - M[1]) / s; } else if (M[0] > M[4] && M[0] > M[8]) { const s = Math.sqrt(1 + M[0] - M[4] - M[8]) * 2; w = (M[7] - M[5]) / s; x = s / 4; y = (M[1] + M[3]) / s; z = (M[2] + M[6]) / s; } else if (M[4] > M[8]) { const s = Math.sqrt(1 + M[4] - M[0] - M[8]) * 2; w = (M[2] - M[6]) / s; x = (M[1] + M[3]) / s; y = s / 4; z = (M[5] + M[7]) / s; } else { const s = Math.sqrt(1 + M[8] - M[0] - M[4]) * 2; w = (M[3] - M[1]) / s; x = (M[2] + M[6]) / s; y = (M[5] + M[7]) / s; z = s / 4; } return w < 0 ? [-x, -y, -z, -w] : [x, y, z, w]; };
  const DEG = 180 / Math.PI;
  // Split a turn into twist along an axis and the swing that's left: swing angle, swing axis, twist angle (degrees).
  function swingTwist(q, axis) {
    const p = q[0] * axis[0] + q[1] * axis[1] + q[2] * axis[2], tl = Math.hypot(p, q[3]) || 1, tw = [axis[0] * p / tl, axis[1] * p / tl, axis[2] * p / tl, q[3] / tl];
    const s = [q[3] * -tw[0] + q[0] * tw[3] + q[1] * -tw[2] - q[2] * -tw[1], q[3] * -tw[1] - q[0] * -tw[2] + q[1] * tw[3] + q[2] * -tw[0], q[3] * -tw[2] + q[0] * -tw[1] - q[1] * -tw[0] + q[2] * tw[3], q[3] * tw[3] + q[0] * tw[0] + q[1] * tw[1] + q[2] * tw[2]];
    const sv = Math.hypot(s[0], s[1], s[2]), swing = 2 * Math.atan2(sv, Math.abs(s[3])) * DEG, sAxis = sv > 1e-9 ? [s[0] / sv * Math.sign(s[3] || 1), s[1] / sv * Math.sign(s[3] || 1), s[2] / sv * Math.sign(s[3] || 1)] : [0, 0, 0];
    return { swing, sAxis, twist: 2 * Math.atan2(p, q[3]) * DEG };
  }
  // Convex outline of points [x, z], and how far a point is inside it (negative: outside).
  function hull(pts) {
    const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (p.length < 3) return p;
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
    for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
    for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
    return lo.slice(0, -1).concat(up.slice(0, -1));
  }
  function inside(poly, q) {
    if (!poly.length) return -Infinity;
    let best = Infinity, ins = poly.length >= 3;
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length], ab = [b[0] - a[0], b[1] - a[1]], l2 = ab[0] * ab[0] + ab[1] * ab[1] || 1e-12;
      const u = Math.max(0, Math.min(1, ((q[0] - a[0]) * ab[0] + (q[1] - a[1]) * ab[1]) / l2)), d = Math.hypot(q[0] - a[0] - ab[0] * u, q[1] - a[1] - ab[1] * u);
      best = Math.min(best, d); if (poly.length >= 3 && ab[0] * (q[1] - a[1]) - ab[1] * (q[0] - a[0]) < 0) ins = false;
    }
    return ins ? best : -best;
  }

  // --- the resting body, and which way each hinge bends, worked out once from the motion clips ---
  let setup = null;
  function prepare() {
    if (setup) return setup;
    const D = root.PEOPLE3D, out = {};
    for (const g of ['m', 'f']) {
      const ch = D.skeletons[g], at = {}; ch.names.forEach((n, i) => { at[n] = i; });
      const Rw = []; ch.names.forEach((n, i) => { const p = ch.parents[i], R = qmat(ch.restR[i]); Rw[i] = p < 0 ? mm(rotOf(ch.base), R) : mm(Rw[p], R); });
      const lims = LIMITS.map(L => {
        const b = at[L.bone], f = at[L.from], restRel = mm(tr(Rw[f]), Rw[b]);
        const axis = L.up ? nrm(mv(tr(Rw[b]), [0, 1, 0])) : nrm(ch.restT[at[L.along]]);
        return Object.assign({ b, f, restRel, axis }, L);
      });
      out[g] = { ch, at, lims };
    }
    setup = out;
    // A hinge's axis: the line the clips bend it about most, over every frame of real motion (the main axis of all the bends,
    // so the order frames are read in doesn't matter), signed so a normal bend is positive.
    for (const g of ['m', 'f']) for (const L of out[g].lims) if (L.hinge) {
      const M = [0, 0, 0, 0, 0, 0, 0, 0, 0], bends = [];
      for (const name of Object.keys(D.clips)) { const c = D.clips[name]; for (let i = 0; i < c.n; i += 2) { const sk = P3().skeleton({ pose: { root: [0, 0, 0], yaw: 0, layers: [{ name, t: i / c.fps, w: 1 }] }, dress: { gender: g }, scale: 100, x: 0, y: 0 }); const st = swingTwist(delta(sk, L), L.axis); if (st.swing < 10) continue; bends.push(st); for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) M[r * 3 + k] += st.sAxis[r] * st.sAxis[k] * st.swing * st.swing; } }
      let h = [1, .3, .2]; for (let it = 0; it < 60; it++) h = nrm(mv(M, h));
      if (bends.reduce((a, st) => a + st.swing * dot(st.sAxis, h), 0) < 0) h = h.map(v => -v);
      L.hingeAxis = h; L.side = nrm(cross(L.axis, h));
    }
    return setup;
  }
  // How a joint has turned from rest, as a quaternion in the bone's own resting frame.
  function delta(sk, L) { const cur = mm(tr(rotOf(sk.G[L.f])), rotOf(sk.G[L.b])); return quatOf(mm(tr(L.restRel), cur)); }
  // How far past its limits a joint is, in degrees, and which way.
  function excess(sk, L) {
    const st = swingTwist(delta(sk, L), L.axis);
    const tw = Math.max(0, Math.abs(st.twist) - L.twist);
    if (L.hinge) {
      const flex = st.swing * dot(st.sAxis, L.hingeAxis), off = st.swing * dot(st.sAxis, L.side);
      const fx = flex < L.hinge[0] ? L.hinge[0] - flex : Math.max(0, flex - L.hinge[1]), of = Math.max(0, Math.abs(off) - L.off);
      const worst = Math.max(fx, of, tw);
      return { worst, what: worst === fx ? (flex < L.hinge[0] ? 'bends backwards' : 'bends too far') : worst === of ? 'bends sideways' : 'twists too far', flex, off, twist: st.twist };
    }
    const sw = Math.max(0, st.swing - L.swing), worst = Math.max(sw, tw);
    return { worst, what: worst === sw ? 'swings too far' : 'twists too far', swing: st.swing, twist: st.twist };
  }

  // --- the bake ---
  // Every person at 60 frames a second: joints on the page [x, y, z] in page units, the scale and floor where they stand,
  // what kind of action they're in, and how far past its limit each joint is. Drawing and checking read the same numbers.
  function bake(tl, opts) {
    opts = opts || {};
    prepare();
    const t0 = (typeof performance !== 'undefined' ? performance : Date).now(), n = Math.max(2, Math.ceil(tl.end * HZ) + 1), people = {};
    const track = id => people[id] || (people[id] = { id, vis: new Uint8Array(n), scale: new Float32Array(n), floor: new Float32Array(n), J: new Float32Array(n * NJ * 3), kind: new Float32Array(n * 4), lim: new Float32Array(n * LIMITS.length), limWhat: new Array(n), k: new Float32Array(n) });
    for (let f = 0; f < n; f++) {
      const t = Math.min(tl.end, f / HZ);
      for (const p of K().peopleAt(tl, t)) {
        if (Math.abs(p.x - K().FLOOR.MID_X) > K().FLOOR.MID_X + .4 * p.scale) continue; // off the stage: nobody sees it
        const tr = track(p.id), sk = P3().skeleton(p), g = (p.dress || {}).gender === 'f' ? 'f' : 'm', o = f * NJ * 3;
        tr.vis[f] = 1; tr.scale[f] = p.scale; tr.floor[f] = p.y; tr.k[f] = (1.75 / 1.82) * ((p.dress || {}).height || 1);
        for (let j = 0; j < NJ; j++) { const q = sk.at(JOINTS[j]); tr.J[o + j * 3] = q[0]; tr.J[o + j * 3 + 1] = q[1]; tr.J[o + j * 3 + 2] = q[2]; }
        let walk = 0, sit = 0, fast = 0, move = 0;
        for (const l of p.pose.layers || []) { if (/Walk/.test(l.name)) walk += l.w; else if (/Sitting_(Idle|Talking)|Kneel|Fixing/.test(l.name)) sit += l.w; else if (/Dance/.test(l.name)) fast += l.w; else if (/Interact|PickUp|Push|Sitting_|Crouch/.test(l.name)) move += l.w; }
        tr.kind.set([walk, sit, fast, move], f * 4);
        const lims = setup[g].lims, what = [];
        lims.forEach((L, i) => { const x = excess(sk, L); tr.lim[f * LIMITS.length + i] = x.worst; what.push(x.what); });
        tr.limWhat[f] = what;
      }
    }
    // Where the picture cuts, a jump isn't a pop: a new part, a new place, a dive into another world.
    const cuts = [];
    tl.beats.forEach((b, i) => { const prev = tl.beats[i - 1]; if (i && (b.cut || b.world || (prev && (prev.world || prev.set !== b.set)))) cuts.push(Math.round(b.t0 * HZ)); });
    return { hz: HZ, n, end: tl.end, people, cuts, ms: (typeof performance !== 'undefined' ? performance : Date).now() - t0 };
  }

  // --- reading the bake ---
  const jointAt = (tr, f, j) => { const o = f * NJ * 3 + j * 3; return [tr.J[o], tr.J[o + 1], tr.J[o + 2]]; };
  // A joint in metres within one frame: across (x), up from the floor (y), towards the camera (z).
  const local = (tr, f, j) => { const q = jointAt(tr, f, j), s = tr.scale[f]; return [q[0] / s, (tr.floor[f] - q[1]) / s, q[2] / s]; };
  // A joint's move between two frames in metres, counting moves in depth (the floor point going up or down the page).
  const moved = (tr, a, b, j) => { const p = jointAt(tr, a, j), q = jointAt(tr, b, j), s = (tr.scale[a] + tr.scale[b]) / 2; return [(q[0] - p[0]) / s, ((tr.floor[a] - p[1]) - (tr.floor[b] - q[1])) / -s, (q[2] - p[2]) / s - (tr.floor[b] - tr.floor[a]) / s]; };
  // A foot's three points that can bear weight: heel, ball and toe tip, with how high each sole is off the floor (m).
  function footAt(tr, f, side) {
    const ank = local(tr, f, J['foot_' + side]), ball = local(tr, f, J['ball_' + side]), toe = local(tr, f, J['ball_leaf_' + side]), k = tr.k[f];
    const fwd = nrm([toe[0] - ank[0], 0, toe[2] - ank[2]]);
    return { heelH: ank[1] - SOLE.heel * k, ballH: ball[1] - SOLE.ball * k, toeH: toe[1] - SOLE.toe * k, heel: [ank[0] - fwd[0] * HEEL_BACK, ank[2] - fwd[2] * HEEL_BACK], ball: [ball[0], ball[2]], toe: [toe[0], toe[2]], fwd };
  }
  // The floor area under the feet that are bearing weight, as an outline [x, z] in metres.
  function support(tr, f) {
    const pts = [];
    for (const side of ['l', 'r']) {
      const ft = footAt(tr, f, side), across = [-ft.fwd[2], ft.fwd[0]], wide = (p, k) => { pts.push([p[0] + across[0] * FOOT_W * k, p[1] + across[1] * FOOT_W * k], [p[0] - across[0] * FOOT_W * k, p[1] - across[1] * FOOT_W * k]); };
      if (ft.heelH < PLANT) wide(ft.heel, .8);
      if (ft.ballH < PLANT) wide(ft.ball, 1);
      if (ft.toeH < PLANT) wide(ft.toe, .7);
    }
    return hull(pts);
  }
  function centreOfMass(tr, f) {
    const c = [0, 0, 0];
    for (const [a, b, m, u] of MASS) { const p = local(tr, f, J[a]), q = local(tr, f, J[b]); for (let i = 0; i < 3; i++) c[i] += (p[i] + (q[i] - p[i]) * u) * m; }
    return c;
  }
  const isCut = (B, f) => B.cuts.some(c => f >= c - 1 && f <= c + 1);
  const kindAt = (tr, f) => { const o = f * 4, w = tr.kind[o], s = tr.kind[o + 1], fa = tr.kind[o + 2], mo = tr.kind[o + 3]; return { walk: w, sit: s, fast: fa, move: mo }; };

  // --- the laws ---
  // Each finding is one stretch of time where a law is broken: who, law, when, the worst value, and warn or fail.
  function judge(B, tl) {
    const found = [], ppl = Object.values(B.people), dt = 1 / B.hz;
    const level = (law, v) => v > LAWS[law].fail ? 'fail' : v > LAWS[law].warn ? 'warn' : null;
    const add = (law, who, f0, f1, worst, what) => { const lv = level(law, worst); if (lv) found.push({ law, who, t0: +(f0 * dt).toFixed(2), t1: +(f1 * dt).toFixed(2), worst: +worst.toFixed(2), level: lv, what }); };
    // Group frames over a line into stretches, keeping the worst value of each.
    const runs = (n, value, keep) => { let s = -1, w = 0, wf = 0; const out = []; for (let f = 0; f <= n; f++) { const v = f < n ? value(f) : null; if (v !== null && v !== undefined) { if (s < 0) { s = f; w = v; wf = f; } else if (v > w) { w = v; wf = f; } } else if (s >= 0) { if (!keep || keep(s, f - 1)) out.push([s, f - 1, w, wf]); s = -1; } } return out; };
    for (const tr of ppl) {
      const n = B.n, vis = f => tr.vis[f] && f >= 0 && f < n;
      // 1. A foot bearing weight stays where it was put down. Heel, ball and toe are watched apart, so rolling onto the toes is fine.
      for (const side of ['l', 'r']) for (const pt of ['heel', 'ball', 'toe']) {
        let start = -1, at0 = null, worst = 0, wf = 0;
        for (let f = 0; f <= n; f++) {
          const down = f < n && vis(f) && !isCut(B, f) && footAt(tr, f, side)[pt + 'H'] < PLANT;
          if (down && start < 0) { start = f; worst = 0; at0 = f; }
          else if (down) { const m = moved(tr, at0, f, J[(pt === 'heel' ? 'foot_' : pt === 'ball' ? 'ball_' : 'ball_leaf_') + side]), d = Math.hypot(m[0], m[2]) * 100; if (d > worst) { worst = d; wf = f; } }
          else if (start >= 0) { if (f - start >= 3) add('slide', tr.id, start, f - 1, worst, (side === 'l' ? 'left ' : 'right ') + pt); start = -1; }
        }
      }
      // 2. Nothing jumps: a part can't move further in one frame than its speed just before explains. Stopping short is
      //    fine (a foot landing does), a sudden leap isn't. Measured as how much a frame's step beats the two steps before it.
      for (const name of ['pelvis', 'Head', 'hand_l', 'hand_r', 'foot_l', 'foot_r', 'lowerarm_l', 'lowerarm_r', 'calf_l', 'calf_r']) {
        const j = J[name];
        runs(n, f => { if (!vis(f) || !vis(f - 1) || !vis(f - 2) || !vis(f - 3) || isCut(B, f) || isCut(B, f - 1) || isCut(B, f - 2)) return null; const d = (len(moved(tr, f - 1, f, j)) - Math.max(len(moved(tr, f - 2, f - 1, j)), len(moved(tr, f - 3, f - 2, j)))) * 100; return d > LAWS.pop.warn ? d : null; }).forEach(([s, e, w]) => add('pop', tr.id, s, e, w, name.replace('_l', ' (left)').replace('_r', ' (right)').replace('_03', '').replace('_01', '')));
      }
      // 3. Hands, feet and the head move no faster than the action allows: calm 1.8 m/s, a move like sitting down 2.5, walking 3.8, dancing 9.
      for (const name of ['hand_l', 'hand_r', 'foot_l', 'foot_r', 'Head']) {
        const j = J[name];
        runs(n, f => { if (!vis(f - 2) || !vis(f + 2) || !vis(f) || isCut(B, f - 2) || isCut(B, f + 2) || B.cuts.some(c => c > f - 3 && c < f + 3)) return null; const m = moved(tr, f - 2, f + 2, j), v = len(m) / (4 * dt), k = kindAt(tr, f), lim = k.fast > .3 ? SPEED.fast : k.walk > .3 ? SPEED.walk : k.move > .3 || k.sit > .3 ? SPEED.move : SPEED.calm, r = v / lim; return r > LAWS.speed.warn ? r : null; }, (s, e) => e - s >= 2).forEach(([s, e, w]) => add('speed', tr.id, s, e, w, name.replace('_l', ' (left)').replace('_r', ' (right)')));
      }
      // 4. Standing, the body's weight is over its feet. Walking, it is caught by the next step instead (5).
      const margin = new Float32Array(n).fill(NaN);
      for (let f = 0; f < n; f++) { if (!vis(f)) continue; const k = kindAt(tr, f); if (k.walk > .15 || k.sit > .3) continue; const c = centreOfMass(tr, f); margin[f] = inside(support(tr, f), [c[0], c[2]]) * 100; }
      runs(n, f => (margin[f] < 0 ? -margin[f] : null), (s, e) => (e - s + 1) * dt >= SUSTAIN).forEach(([s, e, w]) => { if (w > LAWS.balance.fail) add('balance', tr.id, s, e, w, 'weight outside the feet'); else found.push({ law: 'balance', who: tr.id, t0: +(s * dt).toFixed(2), t1: +(e * dt).toFixed(2), worst: +w.toFixed(2), level: 'warn', what: 'weight outside the feet' }); });
      tr.margin = margin;
      // 5. Walking: where the body would come to rest if it stopped (the capture point) must land on a foot that's down within the next 0.55 s.
      runs(n, f => {
        if (!vis(f - 2) || !vis(f + 2) || kindAt(tr, f).walk <= .15) return null;
        const s = tr.scale[f], c = centreOfMass(tr, f), w = Math.sqrt(9.81 / Math.max(.3, c[1]));
        // Everything in this frame's metres: page units over this frame's scale, and moves in depth from the floor point.
        const inF = (g, q) => [q[0] * tr.scale[g] / s, q[1] * tr.scale[g] / s - (tr.floor[g] - tr.floor[f]) / s];
        const a = inF(f - 2, (q => [q[0], q[2]])(centreOfMass(tr, f - 2))), b = inF(f + 2, (q => [q[0], q[2]])(centreOfMass(tr, f + 2)));
        const xi = [c[0] + (b[0] - a[0]) / (4 * dt) / w, c[2] + (b[1] - a[1]) / (4 * dt) / w], pts = [];
        for (let g = f; g < Math.min(n, f + Math.round(CATCH * B.hz)); g++) { if (!vis(g)) break; for (const q of support(tr, g)) pts.push(inF(g, q)); }
        const d = -inside(hull(pts), xi) * 100; return d > LAWS.stride.warn ? d : null;
      }, (s, e) => (e - s + 1) * dt >= .1).forEach(([s, e, w]) => add('stride', tr.id, s, e, w, 'weight not caught by a step'));
      // 6. Joints bend only as far as a body can.
      LIMITS.forEach((L, i) => runs(n, f => { if (!vis(f)) return null; const v = tr.lim[f * LIMITS.length + i]; return v > LAWS.joint.warn ? v : null; }).forEach(([s, e, w, wf]) => add('joint', tr.id, s, e, w, L.name + ' ' + tr.limWhat[wf][i])));
      // 7. Bones keep their length.
      for (const [a, b] of BONES) {
        let L0 = 0;
        runs(n, f => { if (!vis(f)) return null; const p = jointAt(tr, f, J[a]), q = jointAt(tr, f, J[b]), l = len(sub(q, p)) / tr.scale[f]; if (!L0) L0 = l; const d = Math.abs(l / L0 - 1) * 100; return d > LAWS.bone.warn ? d : null; }, (s, e) => e > s).forEach(([s, e, w]) => add('bone', tr.id, s, e, w, a.replace(/_0\d/, '') + ' to ' + b.replace(/_0\d/, '')));
      }
      // 8. Nothing goes below the floor: not a knee or a hand, and not the sole of a foot (heel, ball or toe).
      let what = '';
      runs(n, f => { if (!vis(f)) return null; let w = 0; for (const name in RADIUS) { const h = local(tr, f, J[name])[1], d = (RADIUS[name] - h) * 100; if (d > w) { w = d; what = name.replace(/_0\d/, ''); } } for (const side of ['l', 'r']) { const ft = footAt(tr, f, side); for (const pt of ['heel', 'ball', 'toe']) if (-ft[pt + 'H'] * 100 > w) { w = -ft[pt + 'H'] * 100; what = (side === 'l' ? 'left ' : 'right ') + pt; } } return w > LAWS.floor.warn ? w : null; }, (s, e) => e > s).forEach(([s, e, w]) => add('floor', tr.id, s, e, w, what + ' into the floor'));
    }
    // 9. People are solid: two bodies (a 15 cm thick column from hips to neck) don't overlap.
    for (let i = 0; i < ppl.length; i++) for (let k = i + 1; k < ppl.length; k++) {
      const a = ppl[i], b = ppl[k];
      const world = (tr, f, j) => { const q = jointAt(tr, f, j), s = tr.scale[f]; return [q[0] / s, (tr.floor[f] - q[1]) / s, q[2] / s + (K().FLOOR.FRONT_Y - tr.floor[f]) / s]; };
      const segDist = (p1, q1, p2, q2) => { let best = Infinity; for (let u = 0; u <= 1; u += .25) for (let v = 0; v <= 1; v += .25) { const x = [0, 1, 2].map(c => p1[c] + (q1[c] - p1[c]) * u - p2[c] - (q2[c] - p2[c]) * v); best = Math.min(best, len(x)); } return best; };
      runs(B.n, f => { if (!a.vis[f] || !b.vis[f]) return null; const d = segDist(world(a, f, 0), world(a, f, 2), world(b, f, 0), world(b, f, 2)), pen = (.3 - d) * 100; return pen > LAWS.bodies.warn ? pen : null; }, (s, e) => e > s).forEach(([s, e, w]) => add('bodies', a.id + ' and ' + b.id, s, e, w, 'bodies overlap'));
    }
    return found;
  }
  // One number per law for a film: the worst value found, and how many warns and fails.
  function summary(found) {
    const out = { fails: 0, warns: 0, worst: {} };
    for (const x of found) { out[x.level === 'fail' ? 'fails' : 'warns']++; out.worst[x.law] = Math.max(out.worst[x.law] || 0, x.worst); }
    return out;
  }
  // What the overlay draws for one frame: per person, the floor under the weight, the centre of mass, planted feet and the numbers.
  function frame(B, t) {
    const f = Math.max(0, Math.min(B.n - 1, Math.round(t * B.hz))), out = [];
    for (const tr of Object.values(B.people)) {
      if (!tr.vis[f]) continue;
      const s = tr.scale[f], c = centreOfMass(tr, f), poly = support(tr, f), lims = LIMITS.map((L, i) => [L.name, tr.lim[f * LIMITS.length + i], tr.limWhat[f][i]]).filter(x => x[1] > 0).sort((x, y) => y[1] - x[1]);
      const feet = ['l', 'r'].map(side => { const ft = footAt(tr, f, side); return { side, down: ft.heelH < PLANT || ft.ballH < PLANT || ft.toeH < PLANT, x: ft.ball[0] * s }; });
      out.push({ id: tr.id, scale: s, floor: tr.floor[f], com: [c[0] * s, tr.floor[f] - c[1] * s], comZ: c[2], support: poly.map(p => [p[0] * s, p[1]]), margin: tr.margin ? tr.margin[f] : NaN, feet, limit: lims[0] || null, kind: kindAt(tr, f) });
    }
    return out;
  }
  // The physics view (?debug=physics): drawn over the picture in the page's own units, from the bake. For each person: the floor
  // under their weight (green), the centre of mass with a line down to the floor (green over the feet, red outside them,
  // blue while walking), the feet that are down, and the laws broken at this moment. Text goes in as text.
  const COL = { ok: '#3fd17a', bad: '#ff4d4d', walk: '#4da3ff', warn: '#ffb020' };
  function draw(layer, B, found, t) {
    const NS = 'http://www.w3.org/2000/svg', doc = layer.ownerDocument;
    let g = layer.querySelector('g[data-physics]'); if (!g) { g = doc.createElementNS(NS, 'g'); g.setAttribute('data-physics', ''); g.setAttribute('pointer-events', 'none'); } layer.appendChild(g);
    while (g.firstChild) g.removeChild(g.firstChild);
    const el = (name, at, parent) => { const n = doc.createElementNS(NS, name); for (const k in at) n.setAttribute(k, at[k]); (parent || g).appendChild(n); return n; };
    const depth = (p, z) => p.floor - z * p.scale * .35; // depth on the floor, squashed, so the outline under the feet can be seen
    for (const p of frame(B, t)) {
      const walking = p.kind.walk > .15, sitting = p.kind.sit > .3, bad = p.margin < 0, col = walking ? COL.walk : sitting ? COL.warn : bad ? COL.bad : COL.ok, sw = (p.scale / 100).toFixed(2);
      if (p.support.length) el('polygon', { points: p.support.map(q => q[0].toFixed(1) + ',' + depth(p, q[1]).toFixed(1)).join(' '), fill: COL.ok, 'fill-opacity': .25, stroke: COL.ok, 'stroke-width': sw });
      const fy = depth(p, p.comZ);
      el('line', { x1: p.com[0].toFixed(1), y1: p.com[1].toFixed(1), x2: p.com[0].toFixed(1), y2: fy.toFixed(1), stroke: col, 'stroke-width': sw, 'stroke-dasharray': (2 * sw) + ' ' + (1.5 * sw) });
      el('circle', { cx: p.com[0].toFixed(1), cy: p.com[1].toFixed(1), r: (3.2 * sw), fill: col, stroke: '#000', 'stroke-width': (.6 * sw) });
      el('circle', { cx: p.com[0].toFixed(1), cy: fy.toFixed(1), r: (1.6 * sw), fill: col });
      const now = found.filter(x => (x.who === p.id || x.who.split(' and ').includes(p.id)) && t >= x.t0 - .02 && t <= x.t1 + .02);
      const lines = [p.id + (walking ? ' · walking' : sitting ? ' · seated' : isNaN(p.margin) ? '' : ' · balance ' + (p.margin >= 0 ? '+' : '') + p.margin.toFixed(1) + ' cm')];
      if (p.limit && p.limit[1] > 1) lines.push(p.limit[0] + ' ' + p.limit[2] + ' by ' + p.limit[1].toFixed(0) + '°');
      for (const x of now.slice(0, 4)) lines.push(x.level + ': ' + x.law + ' ' + x.worst + ' ' + LAWS[x.law].unit + ', ' + x.what);
      const fs = 7 * sw, y0 = p.floor - 1.95 * p.scale - (lines.length - 1) * fs * 1.15; // the last line just above the head
      lines.forEach((line, i) => { const tx = el('text', { x: p.com[0].toFixed(1), y: (y0 + i * fs * 1.15).toFixed(1), 'font-size': fs.toFixed(2), 'text-anchor': 'middle', 'font-family': 'ui-monospace, monospace', fill: i === 0 ? '#fff' : /^fail/.test(line) ? COL.bad : /^warn/.test(line) ? COL.warn : '#fff', stroke: '#000', 'stroke-width': (.25 * fs).toFixed(2), 'paint-order': 'stroke' }); tx.textContent = line; });
    }
  }
  root.SceneReferee = { HZ, JOINTS, LAWS, LIMITS, bake, judge, summary, frame, draw, prepare, excess };
})(typeof window !== 'undefined' ? window : globalThis);
