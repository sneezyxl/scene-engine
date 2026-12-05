/* The rig: a skeleton the script can only move through named moves. Moves are hand-tuned here, once; a model can never write one. */
window.SceneRig = (function () {
  const R = Math.PI / 180;
  const THIGH = 0.44, SHIN = 0.42, UPPER = 0.3, FORE = 0.27;
  const v = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    len: a => Math.hypot(a[0], a[1], a[2]),
    norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    mix: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
    along: (o, ax, s) => [o[0] + ax[0] * s, o[1] + ax[1] * s, o[2] + ax[2] * s]
  };
  // Rotation about a unit axis by an angle (Rodrigues).
  const turner = (axis, a) => { const k = v.norm(axis), c = Math.cos(a), s = Math.sin(a); return x => v.add(v.add(v.mul(x, c), v.mul(v.cross(k, x), s)), v.mul(k, v.dot(k, x) * (1 - c))); };
  function pose(o) {
    return Object.assign({ root: [0, 0, 0], yaw: 0, pitch: 0, lean: 0, hp: 0, hy: 0, ht: 0, shrug: 0, twist: 0, aL: [4, 9, 12], aR: [4, 9, 12], lL: [0, 0, 0], lR: [0, 0, 0] }, o);
  }
  // Blends clips like layers. A pose may carry several, and whatever weight is left over goes to the calculated pose.
  function mixLayers(a, b, t) {
    const out = [];
    (a.layers || []).forEach(l => { const w = l.w * (1 - t); if (w > .004) out.push({ name: l.name, t: l.t, w }); });
    (b.layers || []).forEach(l => { const w = l.w * t; if (w > .004) out.push({ name: l.name, t: l.t, w }); });
    return out.length ? out : undefined;
  }
  // How much one arm (k is 'L' or 'R') follows its aim: armWL or armWR if given, else armW on the side(s) armSide names.
  const armOf = (p, k) => p.armWL !== undefined ? (k === 'L' ? p.armWL : p.armWR) : p.armW && (p.armSide === k || p.armSide === 'B' || (k === 'R' && !p.armSide)) ? p.armW : 0;
  function lerpPose(a, b, t) {
    const m = (x, y) => x + (y - x) * t;
    const arr = (x, y) => (x.length >= y.length ? x : y).map((_, i) => m(x[i] || 0, y[i] || 0));
    if (a.armWL !== undefined || b.armWL !== undefined || ((a.armW || b.armW) && (a.armSide || 'R') !== (b.armSide || 'R'))) { const wL = m(armOf(a, 'L'), armOf(b, 'L')), wR = m(armOf(a, 'R'), armOf(b, 'R')); return Object.assign(lerpPose(Object.assign({}, a, { armWL: undefined, armSide: b.armSide }), Object.assign({}, b, { armWL: undefined }), t), { armW: Math.max(wL, wR), armSide: 'B', armWL: wL, armWR: wR }); }
    return { root: arr(a.root, b.root), yaw: m(a.yaw, b.yaw), pitch: m(a.pitch, b.pitch), lean: m(a.lean, b.lean), hp: m(a.hp, b.hp), hy: m(a.hy, b.hy), ht: m(a.ht, b.ht), shrug: m(a.shrug, b.shrug), twist: m(a.twist || 0, b.twist || 0), layers: mixLayers(a, b, t), armW: m(a.armW || 0, b.armW || 0), armSide: b.armW ? b.armSide : a.armSide, grip: b.grip || a.grip, aL: arr(a.aL, b.aL), aR: arr(a.aR, b.aR), lL: arr(a.lL, b.lL), lR: arr(a.lR, b.lR) };
  }
  // Turn a pose into eighteen joints in the room, plus the way the head is facing.
  function clipSample(name, t) {
    const c = (typeof window !== 'undefined' ? window : globalThis).SceneMotion, clip = c && c[name];
    if (!clip) return null;
    const pos = clip.loop ? (((t * clip.fps) % clip.n) + clip.n) % clip.n : Math.max(0, Math.min(clip.n - 1.001, t * clip.fps));
    const i = Math.floor(pos), u = pos - i, a = clip.f[i], b = clip.f[(i + 1) % clip.n];
    return a.map((v, k) => v + (b[k] - v) * u);
  }
  function solve(p) {
    const base = solveCalculated(p);
    if (!p.layers || !p.layers.length) return base;
    const total = p.layers.reduce((s, l) => s + l.w, 0);
    let mix = null;
    p.layers.forEach(l => { const f = clipSample(l.name, l.t); if (!f) return; if (!mix) mix = f.map(v => v * l.w); else f.forEach((v, k) => { mix[k] += v * l.w; }); });
    if (!mix) return base;
    const W = Math.min(1, total), yaw = p.yaw * R, F = [Math.sin(yaw), 0, Math.cos(yaw)], Rt = v.cross(F, [0, 1, 0]), norm = total || 1;
    const world = i => { const rr = mix[i] / norm, uu = mix[i + 1] / norm, ff = mix[i + 2] / norm; return [p.root[0] + Rt[0] * rr + F[0] * ff, uu, p.root[2] + Rt[2] * rr + F[2] * ff]; };
    const dirOf = i => { const rr = mix[i] / norm, uu = mix[i + 1] / norm, ff = mix[i + 2] / norm; return v.norm([Rt[0] * rr + F[0] * ff, uu, Rt[2] * rr + F[2] * ff]); };
    const J = new Array(18);
    for (let i = 0; i < 18; i++) J[i] = v.mix(base.J[i], world(i * 3), W);
    // A bow (pitch) bends the clip's upper body forward from the hips: back, neck, head and arms; the legs stay planted.
    const bow = W > 0 && p.pitch ? turner(v.cross([0, 1, 0], F), p.pitch * R) : null;
    if (bow) for (let i = 1; i < 10; i++) J[i] = v.add(J[0], bow(v.sub(J[i], J[0])));
    // Pointing and holding sit on top of the clip: the arm follows the calculated pose from the clip's own shoulder.
    // armWL or armWR, when given, set one arm's weight on its own.
    const wL = p.armWL !== undefined ? p.armWL : p.armW && (p.armSide === 'L' || p.armSide === 'B') ? p.armW : 0, wR = p.armWR !== undefined ? p.armWR : p.armW && p.armSide !== 'L' ? p.armW : 0;
    for (const [s, w] of [[4, wL], [7, wR]]) if (w) for (const k of [1, 2]) J[s + k] = v.mix(J[s + k], v.add(J[s], v.sub(base.J[s + k], base.J[s])), w);
    const mixDir = (a, b) => v.norm(v.mix(a, b, W)), tilt = d => bow ? bow(d) : d;
    const HF = mixDir(base.HF, tilt(dirOf(54))), HUraw = mixDir(base.HU, tilt(dirOf(57)));
    const HR = v.norm(v.cross(HF, HUraw)), HU = v.norm(v.cross(HR, HF));
    let hdL = mixDir(base.hdL, tilt(dirOf(60))), hdR = mixDir(base.hdR, tilt(dirOf(63)));
    if (p.armW) { const k = p.armSide === 'L' ? 'L' : 'R'; if (k === 'L') hdL = base.hdL; else hdR = base.hdR; }
    return { J, HR, HU, HF, hdL, hdR, Rt: base.Rt, F: base.F, U: base.U };
  }
  function solveCalculated(p) {
    const yaw = p.yaw * R;
    const F0 = [Math.sin(yaw), 0, Math.cos(yaw)], Up = [0, 1, 0];
    const Rt = v.cross(F0, Up); // the statue's own right
    const pc = Math.cos(p.pitch * R), ps = Math.sin(p.pitch * R);
    const U = v.add(v.mul(Up, pc), v.mul(F0, ps)), F = v.add(v.mul(F0, pc), v.mul(Up, -ps));
    const lc = Math.cos(p.lean * R), ls = Math.sin(p.lean * R);
    const TU = v.add(v.mul(U, lc), v.mul(F, ls)), TF = v.add(v.mul(F, lc), v.mul(U, -ls));
    const J = new Array(18), pe = p.root;
    J[0] = pe;
    J[1] = v.along(pe, TU, 0.4);
    J[2] = v.along(J[1], TU, 0.15 + p.shrug * 0.01);
    // head
    const hp = p.hp * R, hyw = p.hy * R, ht = p.ht * R;
    let HF = v.add(v.mul(TF, Math.cos(hp)), v.mul(TU, -Math.sin(hp)));
    let HU = v.add(v.mul(TU, Math.cos(hp)), v.mul(TF, Math.sin(hp)));
    HF = v.norm(v.add(v.mul(HF, Math.cos(hyw)), v.mul(Rt, Math.sin(hyw))));
    let HR = v.norm(v.cross(HF, HU));
    HU = v.norm(v.add(v.mul(HU, Math.cos(ht)), v.mul(HR, Math.sin(ht))));
    HR = v.norm(v.cross(HF, HU));
    J[3] = v.along(J[2], HU, 0.135);
    // arms: 0 hangs straight down; pitch swings it forward, abduct lifts it out to the side; elbow folds it forward
    function arm(side, a, base) {
      const tw = (p.twist || 0) * R, shAxis = v.add(v.mul(Rt, Math.cos(tw)), v.mul(TF, Math.sin(tw)));
      const sh = v.add(v.add(J[1], v.mul(shAxis, side * 0.205)), v.mul(TU, 0.085 + p.shrug * 0.004));
      const th = a[0] * R, ph = a[1] * R, el = a[2] * R;
      const dn = v.mul(TU, -1);
      const d = v.norm(v.add(v.add(v.mul(dn, Math.cos(th) * Math.cos(ph)), v.mul(TF, Math.sin(th) * Math.cos(ph))), v.mul(Rt, side * Math.sin(ph))));
      const elbow = v.along(sh, d, UPPER);
      let perp = v.sub(TF, v.mul(d, v.dot(TF, d)));
      if (v.len(perp) < 0.05) perp = TU;
      perp = v.norm(perp);
      const fore = v.norm(v.add(v.mul(d, Math.cos(el)), v.mul(perp, Math.sin(el))));
      const hand = v.along(elbow, fore, FORE);
      J[base] = sh; J[base + 1] = elbow; J[base + 2] = hand;
      return fore;
    }
    const hdL = arm(-1, p.aL, 4), hdR = arm(1, p.aR, 7);
    // legs: hip angle from straight down, knee folds back
    function leg(side, l, base) {
      const hip = v.add(v.add(pe, v.mul(Rt, side * 0.095)), v.mul(U, -0.05));
      const h = l[0] * R, k = l[1] * R;
      const th = v.add(v.mul(U, -Math.cos(h)), v.mul(F, Math.sin(h)));
      const knee = v.along(hip, th, THIGH);
      const sh = v.add(v.mul(U, -Math.cos(h - k)), v.mul(F, Math.sin(h - k)));
      const ank = v.along(knee, sh, SHIN);
      const fa = (l[2] || 0) * R, toeDir = v.add(v.mul(F, Math.cos(fa)), v.mul(U, -Math.sin(fa)));
      const toe = v.add(v.add(ank, v.mul(toeDir, 0.185)), v.mul(U, -0.045));
      J[base] = hip; J[base + 1] = knee; J[base + 2] = ank; J[base + 3] = toe;
    }
    leg(-1, p.lL, 10);
    leg(1, p.lR, 14);
    return { J, HR, HU, HF, hdL, hdR, Rt, F: TF, U: TU };
  }
  // Two-bone reach: given where the ankle has to be, find the hip and knee angles.
  function legIK(hipPos, ankle, U, F) {
    const D = v.sub(ankle, hipPos);
    const dF = v.dot(D, F), dU = v.dot(D, U);
    const dist = Math.min(Math.max(Math.hypot(dF, dU), 0.25), THIGH + SHIN - 0.002);
    const base = Math.atan2(dF, -dU);
    const a1 = Math.acos((THIGH * THIGH + dist * dist - SHIN * SHIN) / (2 * THIGH * dist));
    const kn = Math.PI - Math.acos((THIGH * THIGH + SHIN * SHIN - dist * dist) / (2 * THIGH * SHIN));
    return [(base + a1) / R, kn / R];
  }
  // Two-bone reach for an arm: the angles (forward, outward, elbow) that put the hand at a point in the room, for this body
  // as it stands. The shoulder is where the pose (clips included) puts it; the elbow folds forward, as arms do.
  function armIK(p, side, target) {
    const base = solveCalculated(p), sh = solve(p).J[side < 0 ? 4 : 7], TU = base.U, TF = base.F, Rt = base.Rt;
    const D = v.sub(target, sh), dist = Math.min(Math.max(v.len(D), Math.abs(UPPER - FORE) + .02), UPPER + FORE - .004), t = v.norm(D);
    const a1 = Math.acos(Math.min(1, (UPPER * UPPER + dist * dist - FORE * FORE) / (2 * UPPER * dist)));
    const el = Math.PI - Math.acos(Math.max(-1, Math.min(1, (UPPER * UPPER + FORE * FORE - dist * dist) / (2 * UPPER * FORE))));
    let n = v.sub(TF, v.mul(t, v.dot(TF, t))); if (v.len(n) < .05) n = TU; n = v.norm(n);
    const d = v.sub(v.mul(t, Math.cos(a1)), v.mul(n, Math.sin(a1)));
    const ph = Math.asin(Math.max(-1, Math.min(1, v.dot(d, Rt) * side))), th = Math.atan2(v.dot(d, TF), -v.dot(d, TU));
    return [th / R, ph / R, el / R];
  }
  // A walk is a list of footfalls. The body only has to fall from one to the next.
  function walkPose(u, plants, yawDeg, zAt, opts) {
    opts = opts || {};
    const n = plants.length, uu = Math.min(Math.max(u, 0), n - 2.0001);
    const i = Math.floor(uu), f = uu - i;
    const a = plants[i], stand = plants[i + 1], c = plants[Math.min(i + 2, n - 1)];
    const sf = f * f * (3 - 2 * f);
    const footX = a[0] + (c[0] - a[0]) * sf;
    const footY = a[1] + (c[1] - a[1]) * sf + 0.085 + 0.075 * Math.sin(Math.PI * Math.pow(f, .75)) + (f < .25 ? .045 * (1 - f / .25) : 0);
    const px = stand[0] + (footX - stand[0]) * .5 + 0.015 * Math.sign(c[0] - a[0] || 1);
    // Hips are lowest when both feet are down and highest as the body passes over the standing leg.
    const py = stand[1] + (c[1] - stand[1]) * sf + 0.948 - 0.024 * Math.cos(2 * Math.PI * f);
    const z = zAt(uu / (n - 2));
    const yaw = yawDeg * R;
    const F = [Math.sin(yaw), 0, Math.cos(yaw)], U = [0, 1, 0], Rt = v.cross(F, U);
    const root = [px, py, z];
    const movingIsLeft = i % 2 === 0;
    const hipL = v.add(v.add(root, v.mul(Rt, -0.095)), [0, -0.05, 0]), hipR = v.add(v.add(root, v.mul(Rt, 0.095)), [0, -0.05, 0]);
    const heel = f > .55 ? (f - .55) / .45 : 0;
    const ankM = [footX, footY, z + 0], ankS = [stand[0], stand[1] + 0.085 + .06 * heel, z];
    const aL = movingIsLeft ? ankM : ankS, aR = movingIsLeft ? ankS : ankM;
    aL[2] = hipL[2]; aR[2] = hipR[2];
    const lL = legIK(hipL, aL, U, F), lR = legIK(hipR, aR, U, F);
    const moveFoot = f < .3 ? 38 * (1 - f / .3) : f > .78 ? -16 * (f - .78) / .22 : 0, standFoot = 30 * heel;
    lL[2] = movingIsLeft ? moveFoot : standFoot; lR[2] = movingIsLeft ? standFoot : moveFoot;
    const swing = (movingIsLeft ? 1 : -1) * Math.cos(Math.PI * f);
    return pose({
      root, yaw: yawDeg, lean: opts.lean === undefined ? 5 : opts.lean, twist: swing * 13,
      hp: opts.hp || 0, hy: opts.hy || 0, lL, lR,
      aL: [6 - swing * 24, opts.abduct || 6, 16 + Math.max(0, -swing) * 30], aR: [6 + swing * 24, opts.abduct || 6, 16 + Math.max(0, swing) * 30]
    });
  }
  return { pose, lerpPose, armOf, solve, legIK, armIK, walkPose, v };
})();
