// Reads a .glb as plain data: no code in the file runs. Returns its node tree, skeleton and animation curves.
const fs = require('fs');
function load(file) {
  const b = fs.readFileSync(file);
  if (b.readUInt32LE(0) !== 0x46546c67) throw new Error('not a glb');
  let off = 12, json = null, bin = null;
  while (off < b.length) {
    const len = b.readUInt32LE(off), type = b.readUInt32LE(off + 4), start = off + 8;
    if (type === 0x4e4f534a) json = JSON.parse(b.slice(start, start + len).toString('utf8'));
    if (type === 0x004e4942) bin = b.slice(start, start + len);
    off = start + len;
  }
  const SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
  const accessor = i => {
    const a = json.accessors[i], v = json.bufferViews[a.bufferView], n = SIZE[a.type], count = a.count, base = (v.byteOffset || 0) + (a.byteOffset || 0);
    if (a.componentType !== 5126) throw new Error('only float accessors are expected, got ' + a.componentType);
    const stride = v.byteStride || n * 4, out = new Array(count);
    for (let k = 0; k < count; k++) { const e = new Array(n); for (let c = 0; c < n; c++) e[c] = bin.readFloatLE(base + k * stride + c * 4); out[k] = n === 1 ? e[0] : e; }
    return out;
  };
  return { json, accessor };
}
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qrot = (q, v) => { const [x, y, z, w] = q, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; };
const qslerp = (a, b, t) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; const s = d < 0 ? -1 : 1; d = Math.abs(d); if (d > .9995) { const r = a.map((v, i) => v + (s * b[i] - v) * t), l = Math.hypot(...r); return r.map(v => v / l); } const th = Math.acos(d), sa = Math.sin((1 - t) * th) / Math.sin(th), sb = Math.sin(t * th) / Math.sin(th); return a.map((v, i) => sa * v + sb * s * b[i]); };
module.exports = { load, qmul, qrot, qslerp };
