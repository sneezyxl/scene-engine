/* The people mesh, packed small, and the parts that need no download at all.
   Hair, hats and the skirt are simple shapes (balls, tubes, a cone), so they are built here from a few numbers each.
   Bodies, heads and beards come packed, one file per body (people_mesh_m.bin, people_mesh_f.bin): each list of
   numbers stored as the step from the one before, split into low and high bytes, so the server's gzip finds the
   patterns. Unpacking gives back the exact bytes the
   baker wrote, so nothing a film draws can change. tools/bake_wardrobe.cjs builds the shapes with this same file, and
   tools/pack_people.cjs packs the mesh and checks that it unpacks to the same bytes. */
(function (root) {
  // ---- shapes tied to the head: hair volumes and hats. Each is balls and tubes around the head's centre C and size R.
  function make(shapes, jointIdx, C, R) {
    const pos2 = [], nor2 = [], idx2 = [], pp = []; const put = (p, n, t) => { pos2.push(...p); nor2.push(...n); pp.push(t); return pos2.length / 3 - 1; };
    for (const sh of shapes) { const tone = sh.t === 2 ? 7 : 6;
      if (sh.ball) { const [cx, cy, cz] = sh.ball, [rx, ry, rz] = sh.r, la = sh.la || 10, lo = sh.lo || 14, base = pos2.length / 3; for (let i = 0; i <= la; i++) for (let j = 0; j < lo; j++) { const a = i / la * Math.PI, c = j / lo * Math.PI * 2, nx = Math.sin(a) * Math.cos(c), ny = Math.cos(a), nz = Math.sin(a) * Math.sin(c); put([C[0] + R[0] * (cx + nx * rx), C[1] + R[1] * (cy + ny * ry), C[2] + R[2] * (cz + nz * rz)], [nx, ny, nz], tone); } for (let i = 0; i < la; i++) for (let j = 0; j < lo; j++) { const q0 = base + i * lo + j, u = base + i * lo + (j + 1) % lo; idx2.push(q0, u, q0 + lo, u, u + lo, q0 + lo); } }
      if (sh.tube) { const pts = sh.tube, ra = sh.rad, n = 10, base = pos2.length / 3; pts.forEach((c, i) => { const r = ra[Math.min(i, ra.length - 1)] * R[0], cw = [C[0] + R[0] * c[0], C[1] + R[1] * c[1], C[2] + R[2] * c[2]]; for (let j = 0; j < n; j++) { const a = j / n * Math.PI * 2; put([cw[0] + Math.cos(a) * r, cw[1], cw[2] + Math.sin(a) * r], [Math.cos(a), 0, Math.sin(a)], tone); } }); for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < n; j++) { const q0 = base + i * n + j, u = base + i * n + (j + 1) % n; idx2.push(q0, q0 + n, u, u, q0 + n, u + n); } }
    }
    const verts = pos2.length / 3, jnt = [], wgt = [], uv2 = []; for (let v = 0; v < verts; v++) { jnt.push(jointIdx, 0, 0, 0); wgt.push(1, 0, 0, 0); uv2.push(0, 0); }
    return { pos: pos2, nor: nor2, uv: uv2, jnt, wgt, part: pp, idx: idx2 };
  }
  const HAIR = {
    afro: [{ ball: [0, .62, -.42], r: [1.36, 1.05, 1.08], la: 12, lo: 18 }], curly: [[-.55, .78, .12], [.5, .82, .14], [0, 1.02, .02], [-.3, .92, -.45], [.35, .9, -.5], [-.86, .42, -.42], [.86, .42, -.4], [0, .86, .34]].map(q0 => ({ ball: q0, r: [.42, .4, .42], la: 6, lo: 8 })),
    mohawk: [{ ball: [0, .92, -.1], r: [.13, .42, .95], la: 8, lo: 10 }], topknot: [{ ball: [0, 1.32, -.18], r: [.34, .34, .34], la: 8, lo: 10 }], bob: [{ ball: [0, -.1, -.5], r: [1.2, .92, .78], la: 10, lo: 16 }],
    ponytail: [{ tube: [[0, .45, -1.02], [0, .22, -1.32], [0, -.25, -1.42], [0, -.8, -1.32], [0, -1.35, -1.16]], rad: [.2, .27, .25, .19, .07] }], pigtails: [-1, 1].map(s => ({ tube: [[s * .92, .32, -.1], [s * 1.28, .08, -.14], [s * 1.36, -.42, -.14], [s * 1.26, -.98, -.1]], rad: [.2, .26, .22, .06] })),
    updo: [{ ball: [0, 1.1, -.42], r: [.56, .48, .54], la: 8, lo: 12 }], buns: [-1, 1].map(s => ({ ball: [s * .62, 1, -.25], r: [.36, .34, .36], la: 7, lo: 10 })), wavy: [{ ball: [0, -.55, -.6], r: [1.22, 1.32, .68], la: 10, lo: 16 }, { ball: [-1.02, -.82, -.34], r: [.38, .72, .4], la: 7, lo: 10 }, { ball: [1.02, -.82, -.34], r: [.38, .72, .4], la: 7, lo: 10 }],
    long: [{ ball: [0, -.9, -.72], r: [1.14, 1.9, .5], la: 10, lo: 16 }], pixie: [{ ball: [.42, .58, .62], r: [.5, .28, .4], la: 7, lo: 10 }], braid: [{ tube: [[.76, .22, -.72], [.92, -.18, -.5], [.8, -.62, -.1], [.62, -1.08, .22], [.5, -1.52, .32]], rad: [.2, .2, .18, .15, .05] }], man_bun: [{ ball: [0, .98, -.82], r: [.34, .32, .34], la: 7, lo: 10 }], shag: [{ ball: [0, -.02, -.55], r: [1.18, .78, .72], la: 9, lo: 14 }]
  };
  const brim = (rx, rz, y, cz, t) => ({ ball: [0, y, cz || 0], r: [rx, .05, rz], la: 6, lo: 20, t });
  const HATS = {
    cap: [{ ball: [0, .6, -.06], r: [1.08, .72, 1.1], la: 8, lo: 14 }, { ball: [0, .44, 1.02], r: [.62, .06, .62], la: 5, lo: 12, t: 2 }],
    cowboy: [brim(2, 2.25, .46, -.04), { ball: [0, .95, -.04], r: [.92, .82, 1.1], la: 8, lo: 14 }, { tube: [[0, .56, -.04], [0, .7, -.04]], rad: [1, 1], t: 2 }],
    fire: [{ ball: [0, .66, -.04], r: [1.12, .9, 1.22], la: 8, lo: 14 }, brim(1.28, 1.9, .34, -.42, 2), { ball: [0, 1.35, -.04], r: [.14, .24, .9], la: 6, lo: 8, t: 2 }, { ball: [0, .92, 1.05], r: [.3, .3, .1], la: 5, lo: 8, t: 2 }],
    pilot: [{ ball: [0, .94, -.04], r: [1.3, .24, 1.34], la: 6, lo: 16 }, { tube: [[0, .42, -.02], [0, .88, -.02]], rad: [1.06, 1.14], t: 2 }, { ball: [0, .4, 1.02], r: [.66, .05, .56], la: 5, lo: 12, t: 2 }, { ball: [0, .78, 1.2], r: [.2, .18, .08], la: 5, lo: 8 }],
    police: [{ ball: [0, .96, -.04], r: [1.24, .3, 1.3], la: 6, lo: 16 }, { tube: [[0, .42, -.02], [0, .86, -.02]], rad: [1.06, 1.1] }, { ball: [0, .4, 1.02], r: [.66, .05, .56], la: 5, lo: 12, t: 2 }],
    beanie: [{ ball: [0, .52, -.04], r: [1.1, .98, 1.14], la: 8, lo: 14 }, { tube: [[0, .26, -.04], [0, .52, -.04]], rad: [1.1, 1.08], t: 2 }],
    chef: [{ ball: [0, 1.5, -.04], r: [1.18, .72, 1.16], la: 8, lo: 14 }, { tube: [[0, .5, -.04], [0, 1.2, -.04]], rad: [1.04, 1.04], t: 2 }],
    hard: [{ ball: [0, .62, -.04], r: [1.16, .92, 1.24], la: 8, lo: 14 }, brim(1.28, 1.42, .34, 0, 2), { ball: [0, 1.28, -.04], r: [.16, .3, 1.02], la: 5, lo: 8, t: 2 }],
    beret: [{ ball: [.22, .88, -.05], r: [1.26, .34, 1.16], la: 7, lo: 14 }], top: [brim(1.56, 1.6, .5), { tube: [[0, .5, -.04], [0, 1.72, -.04]], rad: [.98, 1.02] }, { ball: [0, 1.72, -.04], r: [1.02, .03, 1.02], la: 4, lo: 12 }, { tube: [[0, .54, -.04], [0, .8, -.04]], rad: [1, 1], t: 2 }],
    sun: [brim(2.5, 2.5, .44, -.02), { ball: [0, .78, -.04], r: [.98, .62, 1.1], la: 7, lo: 12 }, { tube: [[0, .46, -.04], [0, .62, -.04]], rad: [1.02, 1.02], t: 2 }],
    hood: [{ ball: [0, -.1, -.65], r: [1.25, 1.1, .78], la: 8, lo: 14 }]
  };
  // Every hair and hat part for one skeleton (needs its names, headC and headR), keyed as the mesh lists them.
  function headShapes(g, sk) {
    const H = sk.names.indexOf('Head'), out = {};
    for (const [k, shapes] of Object.entries(HAIR)) out[`${g}_hair_${k}`] = make(shapes, H, sk.headC, sk.headR);
    for (const [k, shapes] of Object.entries(HATS)) out[`${g}_hat_${k}`] = make(shapes, H, sk.headC, sk.headR);
    return out;
  }
  // One skirt cone, unit circle by ring: its size is decided each frame from where the legs are.
  function skirt() { const rings = 14, sides = 26, pos = [], nor = [], uv = [], jnt = [], wgt = [], part = [], idx = []; for (let r = 0; r <= rings; r++) for (let a = 0; a < sides; a++) { const t = r / rings, ang = a / sides * Math.PI * 2, x = Math.cos(ang), z = Math.sin(ang); pos.push(x, t, z); nor.push(x, 0, z); uv.push(t / 1.6, 0); jnt.push(0, 0, 0, 0); wgt.push(1, 0, 0, 0); part.push(5); } for (let r = 0; r < rings; r++) for (let a = 0; a < sides; a++) { const i = r * sides + a, j = r * sides + (a + 1) % sides, k = i + sides, l = j + sides; idx.push(i, k, j, j, k, l); } return { pos, nor, uv, jnt, wgt, part, idx }; }

  // A shape as the GPU reads it: positions as 16-bit steps across its box, normals as bytes, weights summing to 255.
  function quant(o) {
    const { pos, nor, uv, jnt, wgt, part, idx, reg } = o, mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (let i = 0; i < pos.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], pos[i + k]); mx[k] = Math.max(mx[k], pos[i + k]); }
    const q16 = pos.map((v, i) => Math.round(((v - mn[i % 3]) / ((mx[i % 3] - mn[i % 3]) || 1)) * 65535) - 32768);
    const wq = []; for (let i = 0; i < wgt.length; i += 4) { const r = [wgt[i], wgt[i + 1], wgt[i + 2], wgt[i + 3]].map(v => Math.round(v * 255)); r[r.indexOf(Math.max(...r))] += 255 - r.reduce((x, y) => x + y, 0); wq.push(...r); }
    return { verts: pos.length / 3, tris: idx.length / 3, bmin: mn.map(v => +v.toFixed(4)), bmax: mx.map(v => +v.toFixed(4)),
      pos: new Int16Array(q16), nor: new Int8Array(nor.map(v => Math.round(v * 127))), uv: new Uint16Array(uv.map(v => Math.round(Math.max(0, Math.min(1, v)) * 65535))), jnt: new Uint8Array(jnt), wgt: new Uint8Array(wq), part: new Uint8Array(part), idx: new Uint16Array(idx), reg: reg ? new Uint8Array(reg) : null };
  }

  // Which parts are built here rather than downloaded. The rest come in one file per body (m, f), so a film whose cast
  // is all one body never downloads the other.
  const DRAWN = /^(m|f)_(hair|hat)_|^skirt$/;
  const ATTRS = [['pos', Int16Array, 3], ['nor', Int8Array, 3], ['uv', Uint16Array, 2], ['jnt', Uint8Array, 0], ['wgt', Uint8Array, 0], ['part', Uint8Array, 0], ['idx', Uint16Array, -1], ['reg', Uint8Array, 0]];
  const MAGIC = 0x32504553; // "SEP2": one body's parts
  const groupOf = key => (/^(m|f)_/.test(key) ? key[0] : '');
  const zz = (v, bits) => { const s = (v << (32 - bits)) >> (32 - bits); return s >= 0 ? s * 2 : -s * 2 - 1; }, unzz = z => (z & 1 ? -((z + 1) >> 1) : z >> 1);
  const planes = z => { const n = z.length, out = new Uint8Array(n * 2); for (let i = 0; i < n; i++) { out[i] = z[i] & 255; out[n + i] = z[i] >> 8; } return out; };
  // Triangles. Most share an edge with one of the last few, so each is a code saying which recent edge it shares (one
  // byte) and its third corner; the rest give all three corners. A corner is stored as its distance below the next
  // vertex not used yet, which is almost always 0. The order of triangles and of their corners is kept exactly.
  const FIFO = 32;
  function encodeTris(a) {
    const codes = new Uint8Array(a.length / 3), z = [], edges = []; let hw = 0;
    const corner = v => { z.push(zz(hw - v, 16)); if (v >= hw) hw = v + 1; };
    for (let t = 0; t < a.length; t += 3) {
      const T = [a[t], a[t + 1], a[t + 2]]; let code = 0;
      for (let r = 0; r < 3 && !code; r++) for (let e = 0; e < edges.length; e++) { const E = edges[edges.length - 1 - e]; if (E[0] === T[(r + 1) % 3] && E[1] === T[r]) { code = 1 + r * FIFO + e; break; } }
      codes[t / 3] = code;
      if (code) corner(T[(Math.floor((code - 1) / FIFO) + 2) % 3]); else T.forEach(corner);
      for (let r = 0; r < 3; r++) { edges.push([T[r], T[(r + 1) % 3]]); if (edges.length > FIFO) edges.shift(); }
    }
    const head = new Uint8Array(new Uint32Array([z.length]).buffer), out = new Uint8Array(4 + codes.length + z.length * 2);
    out.set(head, 0); out.set(codes, 4); out.set(planes(z), 4 + codes.length); return out;
  }
  function decodeTris(src, at, out) {
    const tris = out.length / 3, nz = src[at] | (src[at + 1] << 8) | (src[at + 2] << 16) | (src[at + 3] << 24), C = at + 4, Z = C + tris, edges = [];
    let hw = 0, k = 0;
    const corner = () => { const v = (hw - unzz(src[Z + k] | (src[Z + nz + k] << 8))) & 0xffff; k++; if (v >= hw) hw = v + 1; return v; };
    for (let t = 0; t < tris; t++) {
      const code = src[C + t], T = [0, 0, 0];
      if (code) { const r = Math.floor((code - 1) / FIFO), E = edges[edges.length - 1 - (code - 1) % FIFO]; T[r] = E[1]; T[(r + 1) % 3] = E[0]; T[(r + 2) % 3] = corner(); }
      else for (let r = 0; r < 3; r++) T[r] = corner();
      out[t * 3] = T[0]; out[t * 3 + 1] = T[1]; out[t * 3 + 2] = T[2];
      for (let r = 0; r < 3; r++) { edges.push([T[r], T[(r + 1) % 3]]); if (edges.length > FIFO) edges.shift(); }
    }
    return Z + nz * 2;
  }
  // comps > 0: that many values per vertex, stored one component at a time as steps from the one before.
  // -1: triangle indices (above). 0: bytes as they are.
  function encodeOne(a, comps, bits) {
    if (comps < 0) return encodeTris(a);
    if (!comps) return new Uint8Array(a.buffer, a.byteOffset, a.byteLength).slice();
    const n = a.length, per = n / comps, z = new Uint32Array(n); let o = 0;
    for (let c = 0; c < comps; c++) { let p = 0; for (let i = 0; i < per; i++) { const v = a[i * comps + c]; z[o++] = zz(v - p, bits); p = v; } }
    return bits === 16 ? planes(z) : Uint8Array.from(z);
  }
  function decodeOne(src, at, out, comps, bits) {
    if (comps < 0) return decodeTris(src, at, out);
    const n = out.length;
    if (!comps) { out.set(new (out.constructor)(src.buffer, src.byteOffset + at, n)); return at + n; }
    const mask = bits === 16 ? 0xffff : 0xff, per = n / comps; let o = 0;
    for (let c = 0; c < comps; c++) { let p = 0; for (let i = 0; i < per; i++, o++) { p = (p + unzz(bits === 16 ? src[at + o] | (src[at + n + o] << 8) : src[at + o])) & mask; out[i * comps + c] = p; } }
    return at + n * bits / 8;
  }
  // How big the whole mesh is, laid out as D.parts says (every part starts on a 4-byte boundary).
  function sizeOf(D) { let end = 0; for (const p of Object.values(D.parts)) for (const [k, T] of ATTRS) if (p[k]) end = Math.max(end, p[k].off + p[k].n * T.BYTES_PER_ELEMENT); return Math.ceil(end / 4) * 4; }
  // The mesh as the renderer reads it, with the hair, hats and skirt already built into their places and the
  // downloaded parts still empty until fill() puts a body's file in.
  function layout(D) {
    const buf = new ArrayBuffer(sizeOf(D)), built = Object.assign({}, headShapes('m', D.skeletons.m), headShapes('f', D.skeletons.f), { skirt: skirt() });
    for (const [key, p] of Object.entries(D.parts)) {
      if (!DRAWN.test(key)) continue;
      const b = built[key]; if (!b) throw new Error(`No shape to build ${key}`);
      const q = quant(b); if (q.verts !== p.verts || q.tris !== p.tris) throw new Error(`${key} built with ${q.verts} vertices, the mesh lists ${p.verts}`);
      for (const [k, T] of ATTRS) if (p[k]) new T(buf, p[k].off, p[k].n).set(q[k]);
    }
    return buf;
  }
  // Pack one body's downloaded parts ("m" or "f") from the baker's mesh into the small form.
  function pack(D, buf, group) {
    const chunks = [new Uint8Array(new Uint32Array([MAGIC, group.charCodeAt(0)]).buffer)];
    for (const [key, p] of Object.entries(D.parts)) { if (DRAWN.test(key) || groupOf(key) !== group) continue;
      for (const [k, T, comps] of ATTRS) if (p[k]) chunks.push(encodeOne(new T(buf, p[k].off, p[k].n), comps, T.BYTES_PER_ELEMENT * 8)); }
    const total = chunks.reduce((s, c) => s + c.length, 0), out = new Uint8Array(total); let o = 0; for (const c of chunks) { out.set(c, o); o += c.length; } return out;
  }
  // Unpack one body's file (people_mesh_m.bin or people_mesh_f.bin) into a mesh made by layout().
  function fill(D, buf, packed, group) {
    const src = new Uint8Array(packed), head = new Uint32Array(packed, 0, 2);
    if (head[0] !== MAGIC) throw new Error(`people_mesh_${group}.bin is not packed; run node tools/pack_people.cjs`);
    if (head[1] !== group.charCodeAt(0)) throw new Error(`people_mesh_${group}.bin holds the other body`);
    let at = 8;
    for (const [key, p] of Object.entries(D.parts)) { if (DRAWN.test(key) || groupOf(key) !== group) continue;
      for (const [k, T, comps] of ATTRS) if (p[k]) at = decodeOne(src, at, new T(buf, p[k].off, p[k].n), comps, T.BYTES_PER_ELEMENT * 8); }
    if (at !== src.length) throw new Error(`people_mesh_${group}.bin has ${src.length - at} bytes left over after unpacking`);
    return buf;
  }
  // The whole mesh from both bodies' files, as the baker wrote it (used by tools/pack_people.cjs to check).
  function unpack(D, files) { const buf = layout(D); for (const g of ['m', 'f']) fill(D, buf, files[g], g); return buf; }

  const api = { HAIR, HATS, make, headShapes, skirt, quant, layout, pack, fill, unpack, sizeOf, groupOf, DRAWN, decodeOne, ATTRS };
  root.PeoplePack = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
