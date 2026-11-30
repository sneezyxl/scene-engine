#!/usr/bin/env node
/* Packs the people data the baker writes into the small form the pages download, and checks it unpacks exactly.
   node tools/pack_people.cjs           pack the baker's people_mesh.bin into people_mesh_m.bin and people_mesh_f.bin
                                        (one per body), and people_data.js and motion_clips.js in place
   node tools/pack_people.cjs --check   change nothing; fail if a file doesn't unpack to what it should
   Each file may be in the baker's form or already packed: it is read either way, so running this twice is safe.
   Mesh: hair, hats and the skirt are left out (kit_pack.js builds them in the page); every other part is stored as steps
   with low and high bytes apart, in one file per body so a film downloads only the bodies its cast uses. Unpacking
   both must give back the same bytes. Motion: every number is a whole number of
   thousandths, so each joint's track is stored as whole-number changes from the frame before; unpacking must give back
   the same numbers. */
const fs = require('fs'), path = require('path'), vm = require('vm'), zlib = require('zlib');
const ROOT = path.join(__dirname, '..'), P = require('../kit_pack.js'), CHECK = process.argv.includes('--check');
const file = f => path.join(ROOT, f), gz = b => zlib.gzipSync(b, { level: 9 }).length, kb = n => (n / 1024).toFixed(0) + ' KB';
const run = f => { const ctx = { window: {} }; ctx.globalThis = ctx.window; vm.runInNewContext(fs.readFileSync(file(f), 'utf8'), ctx, { filename: f }); return ctx.window; };
const fail = msg => { console.error('pack_people: ' + msg); process.exit(1); };

// ---- motion: the same numbers, written as whole-number steps. The page turns them back as the script loads.
const UNPACK = 'function(C){for(const k in C){const c=C[k],n=c.n,w=c.w,d=c.d,f=[];for(let i=0;i<n;i++)f.push(new Array(w).fill(0));let o=0;for(let j=0;j<w;j++){let p=0,q=0;for(let i=0;i<n;i++){const v=(i>1?2*p-q:p)+d[o++];f[i][j]=v/1000;q=p;p=v;}}delete c.d;delete c.w;c.f=f;}return C}';
function packClips(clips) {
  const out = {};
  for (const [name, c] of Object.entries(clips)) {
    const { f, ...rest } = c, w = f[0].length, d = [];
    if (f.length !== c.n || f.some(r => r.length !== w)) fail(`${name}: frames are not all the same length`);
    const ints = f.map(r => r.map(v => { const i = Math.round(v * 1000); if (i / 1000 !== v) fail(`${name}: ${v} is not a whole number of thousandths`); return i; }));
    for (let j = 0; j < w; j++) { let p = 0, q = 0; for (let i = 0; i < ints.length; i++) { const v = ints[i][j]; d.push(v - (i > 1 ? 2 * p - q : p)); q = p; p = v; } }
    out[name] = { ...rest, w, d };
  }
  return out;
}
const same = (a, b) => { if (Object.is(a, b)) return true; if (typeof a !== 'object' || typeof b !== 'object' || !a || !b) return false; if (Array.isArray(a) !== Array.isArray(b)) return false; const ka = Object.keys(a), kb2 = Object.keys(b); return ka.length === kb2.length && ka.every(k => same(a[k], b[k])); };

const before = {}, after = {};
const MESH = ['people_mesh_m.bin', 'people_mesh_f.bin'], RAW = 'people_mesh.bin', ab = b => b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
const meshIn = fs.existsSync(file(RAW)) ? [RAW] : MESH;
for (const f of [...meshIn, 'people_data.js', 'motion_clips.js']) { if (!fs.existsSync(file(f))) fail(`${f} is missing`); const b = fs.readFileSync(file(f)); before[f] = [b.length, gz(b)]; }

const W1 = run('people_data.js'), D = W1.PEOPLE3D, W2 = run('motion_clips.js'), M = W2.SceneMotion;
if (!D || !D.parts || !D.clips) fail('people_data.js did not define PEOPLE3D');
if (!M) fail('motion_clips.js did not define SceneMotion');

// ---- mesh: the baker's people_mesh.bin (or the single packed file of #15), or the two packed files.
let raw;
try {
  if (meshIn[0] === RAW) {
    const one = ab(fs.readFileSync(file(RAW)));
    if (new Uint32Array(one, 0, 1)[0] === 0x31504553) { // "SEP1": every downloaded part in one file, after an 8-byte header
      raw = P.layout(D); const src = new Uint8Array(one); let at = 8;
      for (const [key, p] of Object.entries(D.parts)) if (!P.DRAWN.test(key)) for (const [k, T, comps] of P.ATTRS) if (p[k]) at = P.decodeOne(src, at, new T(raw, p[k].off, p[k].n), comps, T.BYTES_PER_ELEMENT * 8);
    } else raw = one;
  } else raw = P.unpack(D, { m: ab(fs.readFileSync(file(MESH[0]))), f: ab(fs.readFileSync(file(MESH[1]))) });
} catch (e) { fail('the people mesh did not unpack: ' + e.message); }
if (raw.byteLength !== P.sizeOf(D)) fail(`the mesh is ${raw.byteLength} bytes, but its parts need ${P.sizeOf(D)}`);
for (const key of Object.keys(D.parts)) if (!P.DRAWN.test(key) && !P.groupOf(key)) fail(`${key} belongs to neither body; name it m_ or f_, or build it in kit_pack.js`);
// Everything outside the parts is padding and must be zero; the built parts must match what the baker wrote, byte for byte.
const SIZES = { pos: 2, nor: 1, uv: 2, jnt: 1, wgt: 1, part: 1, idx: 2, reg: 1 }, used = new Uint8Array(raw.byteLength), bytes = new Uint8Array(raw);
for (const [key, p] of Object.entries(D.parts)) for (const k of Object.keys(SIZES)) if (p[k]) { const end = p[k].off + p[k].n * SIZES[k]; if (end > raw.byteLength) fail(`${key}.${k} runs past the end of the mesh`); used.fill(1, p[k].off, end); }
for (let i = 0; i < bytes.length; i++) if (!used[i] && bytes[i]) fail(`byte ${i} of the mesh belongs to no part but isn't zero`);
const built = Object.assign({}, P.headShapes('m', D.skeletons.m), P.headShapes('f', D.skeletons.f), { skirt: P.skirt() });
for (const [key, p] of Object.entries(D.parts)) {
  if (!P.DRAWN.test(key)) continue;
  if (!built[key]) fail(`${key} is in the mesh, but kit_pack.js has no shape for it`);
  const q = P.quant(built[key]);
  if (q.verts !== p.verts || q.tris !== p.tris || !same(q.bmin, p.bmin) || !same(q.bmax, p.bmax)) fail(`${key}: the shape in kit_pack.js no longer matches the mesh (re-bake, or put the shape back)`);
  for (const k of Object.keys(SIZES)) if (p[k]) { const mine = Buffer.from(q[k].buffer, q[k].byteOffset, q[k].byteLength), theirs = Buffer.from(raw, p[k].off, p[k].n * SIZES[k]); if (!mine.equals(theirs)) fail(`${key}.${k}: kit_pack.js builds different bytes from the mesh`); }
}
for (const key of Object.keys(built)) if (!D.parts[key]) fail(`kit_pack.js builds ${key}, but the mesh has no such part`);
const packed = { m: Buffer.from(P.pack(D, raw, 'm')), f: Buffer.from(P.pack(D, raw, 'f')) }, back = P.unpack(D, { m: ab(packed.m), f: ab(packed.f) });
if (!Buffer.from(back).equals(Buffer.from(raw))) fail('the packed mesh does not unpack to the same bytes');

// ---- the two scripts, written out and run again to prove they give the same numbers.
const credit = f => fs.readFileSync(file(f), 'utf8').match(/^\/\*[\s\S]*?\*\//)[0];
const dataJS = `${credit('people_data.js')}\nwindow.PEOPLE3D=(function(D){D.clips=(${UNPACK})(D.clips);return D})(${JSON.stringify({ ...D, clips: packClips(D.clips) })});\n`;
const motionJS = `${credit('motion_clips.js')}\n(typeof window !== "undefined" ? window : globalThis).SceneMotion = (${UNPACK})(${JSON.stringify(packClips(M))});\n`;
const ctx1 = { window: {} }; vm.runInNewContext(dataJS, ctx1); if (!same(ctx1.window.PEOPLE3D, D)) fail('packed people_data.js gives different numbers');
const ctx2 = { window: {} }; ctx2.globalThis = ctx2.window; vm.runInNewContext(motionJS, ctx2); if (!same(ctx2.window.SceneMotion, M)) fail('packed motion_clips.js gives different numbers');

const outs = { 'people_mesh_m.bin': packed.m, 'people_mesh_f.bin': packed.f, 'people_data.js': Buffer.from(dataJS), 'motion_clips.js': Buffer.from(motionJS) };
if (CHECK) {
  const stale = Object.entries(outs).filter(([f, b]) => !fs.existsSync(file(f)) || !b.equals(fs.readFileSync(file(f)))).map(([f]) => f);
  if (fs.existsSync(file(RAW))) stale.push(RAW + ' (should be packed into ' + MESH.join(' and ') + ')');
  if (stale.length) fail(`${stale.join(', ')} ${stale.length > 1 ? 'are' : 'is'} not packed; run node tools/pack_people.cjs`);
  console.log('People data is packed and unpacks to the same mesh and motion.');
  process.exit(0);
}
for (const [f, b] of Object.entries(outs)) { fs.writeFileSync(file(f), b); after[f] = [b.length, gz(b)]; }
if (fs.existsSync(file(RAW))) fs.rmSync(file(RAW));
const line = (f, a, b) => console.log(`${f.padEnd(18)} ${a ? kb(a[0]).padStart(7) : '       '} -> ${b ? kb(b[0]).padStart(7) : '      -'}   gzipped ${a ? kb(a[1]).padStart(7) : '       '} -> ${b ? kb(b[1]).padStart(7) : '      -'}`);
const all = [...new Set([...Object.keys(before), ...Object.keys(outs)])];
for (const f of all) line(f, before[f], after[f]);
const sum = o => Object.values(o).reduce((s, v) => s + v[1], 0);
console.log(`All of it, gzipped: ${kb(sum(before))} -> ${kb(sum(after))}. Checked: the mesh and motion unpack to exactly what the baker wrote.`);
