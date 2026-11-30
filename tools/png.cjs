/* Just enough PNG for frame snapshots, using only Node's zlib: read Chrome's screenshots (8-bit RGB or RGBA, not
   interlaced) into pixels, write a difference picture, and compare two frames. */
const zlib = require('zlib');
const SIG = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

function decode(buf) {
  if (!buf.subarray(0, 8).equals(SIG)) throw new Error('not a PNG');
  let w = 0, h = 0, type = 0, depth = 0, interlace = 0; const idat = [];
  for (let o = 8; o < buf.length;) {
    const len = buf.readUInt32BE(o), kind = buf.toString('ascii', o + 4, o + 8), data = buf.subarray(o + 8, o + 8 + len);
    if (kind === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); depth = data[8]; type = data[9]; interlace = data[12]; }
    else if (kind === 'IDAT') idat.push(data);
    else if (kind === 'IEND') break;
    o += 12 + len;
  }
  if (depth !== 8 || (type !== 6 && type !== 2) || interlace) throw new Error(`unsupported PNG (depth ${depth}, colour type ${type}, interlace ${interlace})`);
  const bpp = type === 6 ? 4 : 3, stride = w * bpp, raw = zlib.inflateSync(Buffer.concat(idat)), px = Buffer.alloc(stride * h), out = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], src = y * (stride + 1) + 1, row = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? px[row + x - bpp] : 0, b = y ? px[row - stride + x] : 0, c = x >= bpp && y ? px[row - stride + x - bpp] : 0, v = raw[src + x];
      let r;
      if (f === 0) r = v; else if (f === 1) r = v + a; else if (f === 2) r = v + b; else if (f === 3) r = v + ((a + b) >> 1);
      else { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); r = v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c); }
      px[row + x] = r & 255;
    }
  }
  if (bpp === 4) px.copy(out); else for (let i = 0, j = 0; i < px.length; i += 3, j += 4) { out[j] = px[i]; out[j + 1] = px[i + 1]; out[j + 2] = px[i + 2]; out[j + 3] = 255; }
  return { width: w, height: h, data: out };
}

function encode(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  const chunk = (kind, data) => { const len = Buffer.alloc(4), crc = Buffer.alloc(4), body = Buffer.concat([Buffer.from(kind, 'ascii'), data]); len.writeUInt32BE(data.length); crc.writeUInt32BE(zlib.crc32(body) >>> 0); return Buffer.concat([len, body, crc]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([SIG, chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
}

/* Compare two frames (base64 PNGs). A pixel counts as changed when any colour channel differs by more than tolerance.
   A thin margin at the frame's edge is left out, where a scaled-down page's last row and column are rounded differently.
   Returns the count, the box around the changes and, when anything changed, a picture of the difference: the new
   frame faded, changed pixels in red. Byte-identical frames return at once. */
function compare(a, b, tolerance = 16, margin = 2) {
  if (a === b) return { changed: 0, total: 0, box: null, diff: null };
  const A = decode(Buffer.from(a, 'base64')), B = decode(Buffer.from(b, 'base64'));
  const w = Math.max(A.width, B.width), h = Math.max(A.height, B.height), total = w * h, out = Buffer.alloc(total * 4);
  const at = (img, x, y, k) => (x < img.width && y < img.height ? img.data[(y * img.width + x) * 4 + k] : 0);
  let changed = 0, x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, r = at(B, x, y, 0), g = at(B, x, y, 1), bl = at(B, x, y, 2);
    const edge = x < margin || y < margin || x >= w - margin || y >= h - margin;
    const hit = !edge && (Math.abs(at(A, x, y, 0) - r) > tolerance || Math.abs(at(A, x, y, 1) - g) > tolerance || Math.abs(at(A, x, y, 2) - bl) > tolerance);
    if (hit) { changed++; if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y; out[i] = 230; out[i + 1] = 40; out[i + 2] = 40; }
    else { const v = 255 - (255 - (r + g + bl) / 3) * 0.35; out[i] = out[i + 1] = out[i + 2] = v; }
    out[i + 3] = 255;
  }
  return { changed, total, box: changed ? [x0, y0, x1, y1] : null, diff: changed ? encode(w, h, out).toString('base64') : null };
}

module.exports = { decode, encode, compare };
