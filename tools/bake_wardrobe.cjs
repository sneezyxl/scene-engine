// Bakes one reshaped body per gender, a head, shape-built hair and hats, one skirt cone, and shared motion. Clothes are settings at draw time, not meshes.
const fs = require('fs'), path = require('path');
const [ualFile, xDir, outDir] = process.argv.slice(2);
const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 }, COMP = { 5120: [1, 'readInt8'], 5121: [1, 'readUInt8'], 5122: [2, 'readInt16LE'], 5123: [2, 'readUInt16LE'], 5125: [4, 'readUInt32LE'], 5126: [4, 'readFloatLE'] };
function loadAny(file) {
  let json, bin;
  if (file.endsWith('.glb')) { const b = fs.readFileSync(file); let off = 12; while (off < b.length) { const len = b.readUInt32LE(off), type = b.readUInt32LE(off + 4), s = off + 8; if (type === 0x4e4f534a) json = JSON.parse(b.slice(s, s + len).toString()); if (type === 0x004e4942) bin = b.slice(s, s + len); off = s + len; } }
  else { json = JSON.parse(fs.readFileSync(file, 'utf8')); bin = fs.readFileSync(path.join(path.dirname(file), json.buffers[0].uri)); }
  const read = i => { const a = json.accessors[i], v = json.bufferViews[a.bufferView], n = SIZE[a.type], [sz, fn] = COMP[a.componentType], base = (v.byteOffset || 0) + (a.byteOffset || 0), st = v.byteStride || n * sz, out = []; for (let k = 0; k < a.count; k++) { const e = []; for (let c = 0; c < n; c++) e.push(bin[fn](base + k * st + c * sz)); out.push(n === 1 ? e[0] : e); } return out; };
  const nodes = json.nodes, parent = new Array(nodes.length).fill(-1); nodes.forEach((n, i) => (n.children || []).forEach(c => { parent[c] = i; }));
  return { json, read, nodes, parent };
}
const mat = (T, R, S) => { const [x, y, z, w] = R, [sx, sy, sz] = S; return [(1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0, 2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0, 2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0, T[0], T[1], T[2], 1]; };
const mul = (a, c) => { const o = new Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + j] * c[i * 4 + k]; o[i * 4 + j] = s; } return o; };
const tp = (m, v) => [m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12], m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13], m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14]];
const nodeLocal = n => n.matrix || mat(n.translation || [0, 0, 0], n.rotation || [0, 0, 0, 1], n.scale || [1, 1, 1]);
const globalOf = (g, i) => { let m = nodeLocal(g.nodes[i]); for (let p = g.parent[i]; p >= 0; p = g.parent[p]) m = mul(nodeLocal(g.nodes[p]), m); return m; };
const find = name => { const hit = []; (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (e.name === name) hit.push(f); } })(xDir); return hit; };
let blob = Buffer.alloc(0);
const chunk = (T, a) => { const b = Buffer.from(new T(a).buffer), off = blob.length; blob = Buffer.concat([blob, b, Buffer.alloc((4 - b.length % 4) % 4)]); return { off, n: a.length }; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const smooth = (x, a, b) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const along = (p, a, b) => { const d = sub(b, a), l2 = dot3(d, d); return Math.max(0, Math.min(1, dot3(sub(p, a), d) / l2)); };
// Shapes and quantising are shared with the page (kit_pack.js), so what the page builds is what was baked.
const P = require('../kit_pack.js');
function pack(o) { const q = P.quant(o); return { verts: q.verts, tris: q.tris, bmin: q.bmin, bmax: q.bmax, pos: chunk(Int16Array, q.pos), nor: chunk(Int8Array, q.nor), uv: chunk(Uint16Array, q.uv), jnt: chunk(Uint8Array, q.jnt), wgt: chunk(Uint8Array, q.wgt), part: chunk(Uint8Array, q.part), idx: chunk(Uint16Array, q.idx), reg: q.reg ? chunk(Uint8Array, q.reg) : null }; }
function normalsOf(pos, idx) { const n = new Float64Array(pos.length); for (let t = 0; t < idx.length; t += 3) { const [a, b, c] = [idx[t], idx[t + 1], idx[t + 2]], pa = pos.slice(a * 3, a * 3 + 3), f = cross(sub(pos.slice(b * 3, b * 3 + 3), pa), sub(pos.slice(c * 3, c * 3 + 3), pa)); for (const v of [a, b, c]) for (let k = 0; k < 3; k++) n[v * 3 + k] += f[k]; } const out = []; for (let v = 0; v < pos.length / 3; v++) { const l = Math.hypot(n[v * 3], n[v * 3 + 1], n[v * 3 + 2]) || 1; out.push(n[v * 3] / l, n[v * 3 + 1] / l, n[v * 3 + 2] / l); } return out; }
const skeletons = {}, parts = {};
const rebindFrom = (src, sk) => { const s = src.json.skins[0], sn = s.joints.map(i => src.nodes[i].name), si = src.read(s.inverseBindMatrices); return sn.map((name, i) => mul(sk.rest[sk.names.indexOf(name)], si[i])); };
for (const [g, G] of [['m', { skel: 'Male_Peasant.gltf', base: 'Superhero_Male_FullBody.gltf' }], ['f', { skel: 'Female_Peasant.gltf', base: 'Superhero_Female_FullBody.gltf' }]]) {
  const first = loadAny(find(G.skel)[0]), s0 = first.json.skins[0];
  const sk = skeletons[g] = { names: s0.joints.map(i => first.nodes[i].name), rest: s0.joints.map(j => globalOf(first, j)), ibm: first.read(s0.inverseBindMatrices) };
  const ji = {}; s0.joints.forEach((j, i) => { ji[j] = i; });
  sk.parents = s0.joints.map(j => { const p = first.parent[j]; return p in ji ? ji[p] : -1; });
  sk.restT = s0.joints.map(j => first.nodes[j].translation || [0, 0, 0]); sk.restR = s0.joints.map(j => first.nodes[j].rotation || [0, 0, 0, 1]);
  const rp = first.parent[s0.joints[0]]; sk.base = rp >= 0 ? globalOf(first, rp) : mat([0, 0, 0], [0, 0, 0, 1], [1, 1, 1]);
  const pt = n => { const m = sk.rest[sk.names.indexOf(n)]; return [m[12], m[13], m[14]]; };
  const b = loadAny(find(G.base)[0]), bs = b.json.skins[0], bn = bs.joints.map(i => b.nodes[i].name), reb = rebindFrom(b, sk), prims = [];
  for (const n of b.nodes) { if (n.mesh === undefined) continue; for (const p of b.json.meshes[n.mesh].primitives) if (/Superhero/.test(b.json.materials[p.material].name)) prims.push(p); }
  const prim = prims[0], P = b.read(prim.attributes.POSITION), J = b.read(prim.attributes.JOINTS_0), W = b.read(prim.attributes.WEIGHTS_0), I = b.read(prim.indices);
  const moved = P.map((p, v) => { let q = [0, 0, 0]; for (let k = 0; k < 4; k++) { const w = W[v][k]; if (!w) continue; const a = tp(reb[J[v][k]], p); q = q.map((x, i) => x + a[i] * w); } return q; });
  const domName = v => { let be = 0; W[v].forEach((w, k) => { if (w > W[v][be]) be = k; }); return bn[J[v][be]]; };
  const share = (v, re) => { let s = 0; for (let k = 0; k < 4; k++) if (re.test(bn[J[v][k]])) s += W[v][k]; return s; };
  const isHead = v => /Head/.test(domName(v));
  // ---- the head on its own
  { const map = new Int32Array(P.length).fill(-1), order = [], idx = []; const use = v => { if (map[v] < 0) { map[v] = order.length; order.push(v); } return map[v]; }; for (let t = 0; t < I.length; t += 3) { const tri = [I[t], I[t + 1], I[t + 2]]; if (tri.every(v => isHead(v) || /neck/.test(domName(v)))) idx.push(...tri.map(use)); }
    const pos = order.flatMap(v => moved[v]), nor = normalsOf(pos, idx), xs = [], ys = [], zs = []; order.forEach(v => { if (isHead(v)) { xs.push(moved[v][0]); ys.push(moved[v][1]); zs.push(moved[v][2]); } });
    parts[g + '_head'] = pack({ pos, nor, uv: order.flatMap(() => [0, 0]), jnt: order.flatMap(v => J[v]), wgt: order.flatMap(v => W[v]), part: order.map(() => 9), idx });
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), z0 = Math.min(...zs), z1 = Math.max(...zs);
    sk.headC = [(x0 + x1) / 2, y0 + (y1 - y0) * .66, (z0 + z1) / 2]; sk.headR = [(x1 - x0) / 2, (y1 - y0) * .42, (z1 - z0) / 2]; }
  // ---- the body, reshaped to the skeleton: a superhero torso on an ordinary frame has the wrong shoulders
  const map = new Int32Array(P.length).fill(-1), order = [], idx = []; const use = v => { if (map[v] < 0) { map[v] = order.length; order.push(v); } return map[v]; };
  for (let t = 0; t < I.length; t += 3) { const tri = [I[t], I[t + 1], I[t + 2]]; if (tri.every(isHead)) continue; idx.push(...tri.map(use)); }
  const bsk = bs.joints.map(j => globalOf(b, j)), bpt = n => { const m = bsk[bn.indexOf(n)]; return [m[12], m[13], m[14]]; };
  const shoulderRatio = Math.abs(pt('upperarm_l')[0]) / Math.abs(bpt('upperarm_l')[0]), hipRatio = Math.abs(pt('thigh_l')[0]) / Math.abs(bpt('thigh_l')[0]);
  const land = sk.land = { hip: pt('pelvis')[1], waist: pt('spine_02')[1], chest: pt('spine_03')[1], neck: pt('neck_01')[1], shoulder: Math.abs(pt('upperarm_l')[0]), legTop: pt('thigh_l')[1] };
  console.log(g, 'shoulder ratio', shoulderRatio.toFixed(3), 'hip ratio', hipRatio.toFixed(3));
  const q = order.map(v => moved[v].slice());
  // weld by position so seams move together, then relax lumps away
  const key = p => p.map(x => Math.round(x * 2000)).join(','), groups = new Map(); q.forEach((p, i) => { const k = key(p); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(i); });
  const nbr = order.map(() => new Set()), rep = new Int32Array(order.length); groups.forEach(list => list.forEach(i => { rep[i] = list[0]; }));
  for (let t = 0; t < idx.length; t += 3) { const a = rep[idx[t]], c = rep[idx[t + 1]], e = rep[idx[t + 2]]; nbr[a].add(c); nbr[a].add(e); nbr[c].add(a); nbr[c].add(e); nbr[e].add(a); nbr[e].add(c); }
  const fixed = order.map(v => share(v, /hand|thumb|index|middle|ring|pinky|foot|ball/) > .4 || share(v, /Head|neck/) > .45);
  const relaxAmount = g === 'm' ? .55 : .4, loops = 10;
  for (let it = 0; it < loops; it++) { const next = q.map(p => p.slice()); for (let i = 0; i < q.length; i++) { if (rep[i] !== i || fixed[i] || !nbr[i].size) continue; const s = [0, 0, 0]; nbr[i].forEach(j => { for (let k = 0; k < 3; k++) s[k] += q[j][k]; }); for (let k = 0; k < 3; k++) next[i][k] = q[i][k] + (s[k] / nbr[i].size - q[i][k]) * relaxAmount; } for (let i = 0; i < q.length; i++) if (rep[i] === i) q[i] = next[i]; for (let i = 0; i < q.length; i++) q[i] = q[rep[i]]; }
  // slim the torso toward the frame, and limbs toward their bones
  const armAx = s => [pt('upperarm_' + s), pt('lowerarm_' + s), pt('hand_' + s)], lx = pt('upperarm_l')[0] > 0 ? 'l' : 'r';
  q.forEach((p, i) => {
    const v = order[i], n = domName(v), y = p[1];
    if (/spine|pelvis|clavicle/.test(n)) { const s = (hipRatio + (shoulderRatio * .96 - hipRatio) * smooth(y, land.hip, land.chest)) * (g === 'm' ? .97 : 1); p[0] = pt('pelvis')[0] + (p[0] - pt('pelvis')[0]) * s; p[2] = pt('spine_02')[2] + (p[2] - pt('spine_02')[2]) * .9; }
  });
  // ---- fit to ordinary human measurements: half widths and half depths in metres at each landmark. This is what removes the superhero V-shape.
  const HUMAN = g === 'm'
    ? { w: [.172, .158, .148, .166, .172], d: [.115, .105, .102, .118, .118], thigh: [.088, .076, .054, .056, .036], arm: [.047, .04, .027] }
    : { w: [.172, .15, .128, .14, .145], d: [.112, .1, .092, .115, .11], thigh: [.09, .074, .05, .05, .032], arm: [.04, .033, .023] };
  const keysY = [land.hip, land.hip + .12, land.waist - .03, land.chest, land.chest + .09], lerpKeys = (ys, vs, y) => { if (y <= ys[0]) return vs[0]; for (let k = 1; k < ys.length; k++) if (y <= ys[k]) return vs[k - 1] + (vs[k] - vs[k - 1]) * (y - ys[k - 1]) / (ys[k] - ys[k - 1]); return vs[vs.length - 1]; };
  const isTorso = i => { const v = order[i]; return share(v, /upperarm|lowerarm|hand|thumb|index|middle|ring|pinky/) < .3 && share(v, /thigh|calf|foot|ball/) < .5 && !isHead(v); };
  const bins = 28, y0B = land.hip - .08, y1B = land.neck, B = Array.from({ length: bins }, () => ({ x: 0, a: 1e9, c: -1e9, n: 0 })), binOf = y => Math.max(0, Math.min(bins - 1, Math.floor((y - y0B) / (y1B - y0B) * bins)));
  q.forEach((p, i) => { if (!isTorso(i)) return; const c = B[binOf(p[1])]; c.x = Math.max(c.x, Math.abs(p[0])); c.a = Math.min(c.a, p[2]); c.c = Math.max(c.c, p[2]); c.n++; });
  B.forEach((c, i) => { if (!c.n) { const o = B[i - 1] || B[i + 1]; Object.assign(c, o); } });
  const sm = f => B.map((_, i) => { const a = f(B[Math.max(0, i - 1)]), c = f(B[i]), e = f(B[Math.min(bins - 1, i + 1)]); return (a + c * 2 + e) / 4; }), curW = sm(c => c.x), curD = sm(c => (c.c - c.a) / 2), curZ = sm(c => (c.c + c.a) / 2);
  const sampleB = (arr, y) => { const u = Math.max(0, Math.min(bins - 1.001, (y - y0B) / (y1B - y0B) * bins - .5)), k = Math.floor(u); return arr[k] + (arr[k + 1] - arr[k]) * (u - k); };
  const legAxis = (p, sd) => { const a = pt('thigh_' + sd), c = pt('calf_' + sd), e = pt('foot_' + sd), t0 = along(p, a, c), t1 = along(p, c, e); return t1 > 0 ? { on: c.map((x, k) => x + (e[k] - x) * Math.min(1, t1)), T: .5 + Math.min(1, t1) * .5 } : { on: a.map((x, k) => x + (c[k] - x) * Math.max(0, t0)), T: Math.max(0, t0) * .5 }; };
  const armAxis = (p, sd) => { const a = pt('upperarm_' + sd), c = pt('lowerarm_' + sd), e = pt('hand_' + sd), t0 = along(p, a, c), t1 = along(p, c, e); return t1 > 0 ? { on: c.map((x, k) => x + (e[k] - x) * Math.min(1, t1)), T: .5 + Math.min(1, t1) * .5 } : { on: a.map((x, k) => x + (c[k] - x) * Math.max(0, t0)), T: Math.max(0, t0) * .5 }; };
  const legKeys = [.04, .25, .5, .68, 1], armKeys = [.1, .55, 1], limbBins = (test, axis) => { const out = { l: new Float64Array(21), r: new Float64Array(21) }, cnt = { l: new Float64Array(21), r: new Float64Array(21) }; q.forEach((p, i) => { if (!test(i)) return; const sd = (p[0] > 0) === (axis === legAxis ? pt('thigh_l')[0] > 0 : pt('upperarm_l')[0] > 0) ? 'l' : 'r', A = axis(p, sd), k = Math.round(A.T * 20), r = Math.hypot(p[0] - A.on[0], p[1] - A.on[1], p[2] - A.on[2]); out[sd][k] += r; cnt[sd][k]++; }); for (const sd of ['l', 'r']) for (let k = 0; k < 21; k++) if (cnt[sd][k]) out[sd][k] /= cnt[sd][k]; return out; };
  const isLeg = i => { const v = order[i]; return share(v, /thigh|calf/) > .5 && share(v, /foot|ball/) < .4; }, isArm = i => { const v = order[i]; return share(v, /upperarm|lowerarm/) > .5 && share(v, /hand|thumb|index|middle|ring|pinky/) < .3; };
  const legR = limbBins(isLeg, legAxis), armR = limbBins(isArm, armAxis);
  const smoothBins = a => { const o = Array.from(a); for (let it = 0; it < 2; it++) for (let k = 1; k < 20; k++) if (!o[k]) o[k] = Math.max(o[k - 1], o[k + 1]); return o.map((_, k) => (o[Math.max(0, k - 1)] + o[k] * 2 + o[Math.min(20, k + 1)]) / 4); };
  const legS = { l: smoothBins(legR.l), r: smoothBins(legR.r) }, armS = { l: smoothBins(armR.l), r: smoothBins(armR.r) };
  const atBins = (arr, T) => { const u = Math.max(0, Math.min(19.999, T * 20)), k = Math.floor(u); return arr[k] + (arr[k + 1] - arr[k]) * (u - k); };
  const fitted = q.map(p => p.slice());
  q.forEach((p, i) => {
    const out = fitted[i], v = order[i];
    if (isTorso(i)) { const fade = 1 - smooth(p[1], land.chest + .11, land.neck - .01), sw = Math.max(.75, Math.min(1.5, lerpKeys(keysY, HUMAN.w, p[1]) / sampleB(curW, p[1]))), sd = Math.max(.75, Math.min(1.35, lerpKeys(keysY, HUMAN.d, p[1]) / sampleB(curD, p[1]))), zc = sampleB(curZ, p[1]); out[0] = p[0] * (1 + (sw - 1) * fade); out[2] = zc + (p[2] - zc) * (1 + (sd - 1) * fade); }
    else if (isLeg(i)) { const sd = (p[0] > 0) === (pt('thigh_l')[0] > 0) ? 'l' : 'r', A = legAxis(p, sd), s = Math.max(.65, Math.min(1.7, lerpKeys(legKeys, HUMAN.thigh, A.T) / Math.max(.02, atBins(legS[sd], A.T)))), blend = smooth(A.T, -.04, .05); for (let k = 0; k < 3; k++) out[k] = A.on[k] + (p[k] - A.on[k]) * (1 + (s - 1) * blend); }
    else if (isArm(i)) { const sd = (p[0] > 0) === (pt('upperarm_l')[0] > 0) ? 'l' : 'r', A = armAxis(p, sd), s = Math.max(.65, Math.min(1.6, lerpKeys(armKeys, HUMAN.arm, A.T) / Math.max(.02, atBins(armS[sd], A.T)))), blend = smooth(A.T, 0, .1); for (let k = 0; k < 3; k++) out[k] = A.on[k] + (p[k] - A.on[k]) * (1 + (s - 1) * blend); }
  });
  q.forEach((p, i) => { const v = order[i], h = share(v, /hand|thumb|index|middle|ring|pinky/); if (h < .3) return; const sd = (p[0] > 0) === (pt('upperarm_l')[0] > 0) ? 'l' : 'r', w = pt('hand_' + sd), f = 1 - (g === 'm' ? .14 : .1) * Math.min(1, h * 1.4); for (let k = 0; k < 3; k++) fitted[i][k] = w[k] + (fitted[i][k] - w[k]) * f; });
  for (let i = 0; i < q.length; i++) q[i] = fitted[rep[i]].slice();
  // a light pass to melt any crease where torso meets limb
  for (let it = 0; it < 4; it++) { const next = q.map(p => p.slice()); for (let i = 0; i < q.length; i++) { if (rep[i] !== i || fixed[i] || !nbr[i].size) continue; const s = [0, 0, 0]; nbr[i].forEach(j => { for (let k = 0; k < 3; k++) s[k] += q[j][k]; }); for (let k = 0; k < 3; k++) next[i][k] = q[i][k] + (s[k] / nbr[i].size - q[i][k]) * .35; } for (let i = 0; i < q.length; i++) if (rep[i] === i) q[i] = next[i]; for (let i = 0; i < q.length; i++) q[i] = q[rep[i]]; }
  { const meas = yy => { let x = 0, a = 1e9, c = -1e9; q.forEach((p, i) => { if (!isTorso(i) || Math.abs(p[1] - yy) > .012) return; x = Math.max(x, Math.abs(p[0])); a = Math.min(a, p[2]); c = Math.max(c, p[2]); }); return (2 * x).toFixed(3) + ' x ' + (c - a).toFixed(3); }; console.log(g, 'hip', meas(land.hip), 'waist', meas(land.waist - .03), 'chest', meas(land.chest)); }
  const pos = q.flat(), nor = normalsOf(pos, idx); // normals of the smoothed shape, so shading shows form and not muscles
  { const acc = new Map(); for (let i = 0; i < q.length; i++) { const k = rep[i]; const a = acc.get(k) || [0, 0, 0]; a[0] += nor[i * 3]; a[1] += nor[i * 3 + 1]; a[2] += nor[i * 3 + 2]; acc.set(k, a); } for (let i = 0; i < q.length; i++) { const a = acc.get(rep[i]), l = Math.hypot(...a) || 1; nor[i * 3] = a[0] / l; nor[i * 3 + 1] = a[1] / l; nor[i * 3 + 2] = a[2] / l; } }
  // soft region marks, so hems are crisp curves and not triangle edges
  const reg = [], uv = [];
  q.forEach((p, i) => {
    const v = order[i], arm = share(v, /upperarm|lowerarm/), hand = share(v, /hand|thumb|index|middle|ring|pinky/), leg = share(v, /thigh|calf/), foot = share(v, /foot|ball/);
    reg.push(Math.round(arm * 255), Math.round(leg * 255), Math.round(foot * 255), Math.round(hand * 255));
    const sa = (p[0] > 0) === (pt('upperarm_l')[0] > 0) ? 'l' : 'r', sl = (p[0] > 0) === (pt('thigh_l')[0] > 0) ? 'l' : 'r'; let T = 0;
    if (arm + hand > .3) { const t0 = along(p, pt('upperarm_' + sa), pt('lowerarm_' + sa)), t1 = along(p, pt('lowerarm_' + sa), pt('hand_' + sa)); T = t1 > 0 ? .5 + t1 * .5 : t0 * .5; }
    else if (leg + foot > .3) { const t0 = along(p, pt('thigh_' + sl), pt('calf_' + sl)), t1 = along(p, pt('calf_' + sl), pt('foot_' + sl)); T = t1 > 0 ? .5 + t1 * .5 : t0 * .5; if (foot > .5) T = 1 + Math.max(0, Math.min(.6, (pt('foot_' + sl)[1] - p[1] + .02) * 5)); }
    uv.push(T / 1.6, 0);
  });
  parts[g + '_body'] = pack({ pos, nor, uv, jnt: order.flatMap(v => J[v]), wgt: order.flatMap(v => W[v]), part: order.map(() => 0), idx, reg });
  // ---- hair volumes and hats: shapes around the head, from kit_pack.js. The page builds these itself; they are baked too so the mesh lists them.
  for (const [k, o] of Object.entries(P.headShapes(g, sk))) parts[k] = pack(o);
  if (g === 'm') { const f = find('Hair_Beard.gltf').find(x => /Rigged to Head Bone/.test(x)), hg = loadAny(f), r = rebindFrom(hg, sk), pr = []; for (const n of hg.nodes) if (n.mesh !== undefined) pr.push(...hg.json.meshes[n.mesh].primitives); const p0 = pr[0], PP = hg.read(p0.attributes.POSITION), JJ = hg.read(p0.attributes.JOINTS_0), WW = hg.read(p0.attributes.WEIGHTS_0), II = hg.read(p0.indices), mv = PP.map((p, v) => tp(r[JJ[v][0]], p)), ys = mv.map(p => p[1]), xs = mv.map(p => p[0]), lo = Math.min(...ys), hi = Math.max(...ys), xc = (Math.min(...xs) + Math.max(...xs)) / 2, xw = (Math.max(...xs) - Math.min(...xs)) / 2;
    const cut = (name, keep) => { const mp = new Int32Array(mv.length).fill(-1), od = [], ix = []; const use = v => { if (mp[v] < 0) { mp[v] = od.length; od.push(v); } return mp[v]; }; for (let t = 0; t < II.length; t += 3) { const tri = [II[t], II[t + 1], II[t + 2]]; if (tri.every(keep)) ix.push(...tri.map(use)); } const ps = od.flatMap(v => mv[v]); parts['m_face_' + name] = pack({ pos: ps, nor: normalsOf(ps, ix), uv: od.flatMap(() => [0, 0]), jnt: od.flatMap(v => JJ[v]), wgt: od.flatMap(v => WW[v]), part: od.map(() => 6), idx: ix }); };
    cut('beard', () => true); cut('goatee', v => { const u = (mv[v][1] - lo) / (hi - lo); return u <= .55 && Math.abs(mv[v][0] - xc) < xw * .42; }); cut('mustache', v => { const u = (mv[v][1] - lo) / (hi - lo); return u >= .56 && u <= .86 && Math.abs(mv[v][0] - xc) < xw * .62; }); }
  delete sk.rest; sk.base = sk.base.map(v => +v.toFixed(5)); sk.ibm = sk.ibm.map(m => m.map(v => +v.toFixed(5))); sk.restT = sk.restT.map(a => a.map(v => +v.toFixed(5))); sk.restR = sk.restR.map(a => a.map(v => +v.toFixed(5)));
}
// one skirt cone, unit circle by ring: its size is decided each frame from where the legs are
parts.skirt = pack(P.skirt());
// clips
const U = loadAny(ualFile), uskin = U.json.skins[0], unames = uskin.joints.map(i => U.nodes[i].name), MAIN = unames.filter(n => !/index|middle|ring|pinky|thumb/.test(n));
const nlerp = (a, c, t) => { const d = a[0] * c[0] + a[1] * c[1] + a[2] * c[2] + a[3] * c[3], s = d < 0 ? -1 : 1, r = a.map((v, i) => v + (s * c[i] - v) * t), l = Math.hypot(...r); return r.map(v => v / l); };
const sampleT = (tr, time, rot) => { const t = tr.t; if (time <= t[0]) return tr.v[0]; if (time >= t[t.length - 1]) return tr.v[t.length - 1]; let i = 1; while (t[i] < time) i++; const u = (time - t[i - 1]) / (t[i] - t[i - 1]); return rot ? nlerp(tr.v[i - 1], tr.v[i], u) : tr.v[i - 1].map((v, k) => v + (tr.v[i][k] - v) * u); };
const FPS = 24, clips = {};
for (const name of ['Walk_Loop', 'Walk_Formal_Loop', 'Idle_Loop', 'Idle_Talking_Loop', 'Interact', 'Sitting_Enter', 'Sitting_Idle_Loop', 'Sitting_Talking_Loop', 'Sitting_Exit', 'PickUp_Table', 'Crouch_Idle_Loop', 'Dance_Loop', 'Push_Loop', 'Fixing_Kneeling']) {
  const a = U.json.animations.find(x => x.name === name), tr = {}; let dur = 0;
  for (const ch of a.channels) { if (ch.target.path === 'scale') continue; const s = a.samplers[ch.sampler], nm = U.nodes[ch.target.node].name; (tr[nm] = tr[nm] || {})[ch.target.path] = { t: U.read(s.input), v: U.read(s.output) }; dur = Math.max(dur, tr[nm][ch.target.path].t.slice(-1)[0]); }
  const n = Math.max(2, Math.round(dur * FPS)), frames = [];
  for (let f = 0; f < n; f++) { const out = []; for (const m of MAIN) { const r = tr[m] && tr[m].rotation ? sampleT(tr[m].rotation, f / FPS, true) : (U.nodes[uskin.joints[unames.indexOf(m)]].rotation || [0, 0, 0, 1]); out.push(...r.map(v => Math.round(v * 1000) / 1000)); } const pt2 = tr.pelvis && tr.pelvis.translation ? sampleT(tr.pelvis.translation, f / FPS) : (U.nodes[uskin.joints[unames.indexOf('pelvis')]].translation); out.push(...pt2.map(v => Math.round(v * 1000) / 1000)); frames.push(out); }
  const fingers = {}; for (const m of unames) if (!MAIN.includes(m)) fingers[m] = tr[m] && tr[m].rotation ? sampleT(tr[m].rotation, 0, true).map(v => Math.round(v * 1000) / 1000) : (U.nodes[uskin.joints[unames.indexOf(m)]].rotation || [0, 0, 0, 1]);
  clips[name] = { n, fps: FPS, loop: /_Loop$/.test(name), f: frames, fingers };
}
const uPelvis = U.nodes[uskin.joints[unames.indexOf('pelvis')]].translation;
fs.writeFileSync(path.join(outDir, 'people_mesh.bin'), blob);
const body = '/* Bodies, heads and motion come from Universal Base Characters and Universal Animation Library by Quaternius, CC0 1.0. Clothes, hair shapes and hats are generated by this project. */\nwindow.PEOPLE3D=' + JSON.stringify({ main: MAIN, pelvisRest: uPelvis, clips, skeletons, parts }) + ';\n';
fs.writeFileSync(path.join(outDir, 'people_data.js'), body);
console.log('parts', Object.keys(parts).length, Object.keys(parts).filter(k => !/hair|hat/.test(k)).map(k => k + ':' + parts[k].tris).join(' '));
console.log('index bytes', body.length, 'mesh bytes', blob.length);
console.log('Now pack them for the pages: node tools/pack_people.cjs (with these files in the repo root)');
