// Builds the on-screen card images from the printer files in cardgame/art/ (825 x 1125, 8-bit RGB, with bleed).
//  - cardgame/cards/<name>.png     every card trimmed to the cut line (750 x 1050, poker size at 300 dpi)
//  - cardgame/cards/top/<id>.png   each life event cut just above its answer divider: the reader's view before
//                                  the reveal, so the answer is not in the page until it is read out
// No dependencies: a minimal PNG decoder/encoder for non-interlaced 8-bit RGB. Run: node tools/build-card-art.js
'use strict';
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const cat = require('../cardgame/catalog.js');

const SRC = path.join(__dirname, '..', 'cardgame', 'art');
const OUT = path.join(__dirname, '..', 'cardgame', 'cards');
const BLEED = 37; // 0.125 in at 300 dpi (rounded)
const W = 750, H = 1050;

function decode(file) {
  const b = fs.readFileSync(file);
  let p = 8, w = 0, h = 0;
  const idat = [];
  while (p < b.length) {
    const len = b.readUInt32BE(p), type = b.toString('ascii', p + 4, p + 8), data = b.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') {
      w = data.readUInt32BE(0); h = data.readUInt32BE(4);
      if (data[8] !== 8 || data[9] !== 2 || data[12] !== 0) throw new Error(file + ': expected 8-bit RGB, not interlaced');
    } else if (type === 'IDAT') idat.push(data);
    p += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const bpp = 3, stride = w * bpp, px = Buffer.alloc(stride * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? px[y * stride + x - bpp] : 0, up = y ? px[(y - 1) * stride + x] : 0;
      const c = x >= bpp && y ? px[(y - 1) * stride + x - bpp] : 0;
      let v = line[x];
      if (f === 1) v += a; else if (f === 2) v += up; else if (f === 3) v += (a + up) >> 1;
      else if (f === 4) { const pp = a + up - c, pa = Math.abs(pp - a), pb = Math.abs(pp - up), pc = Math.abs(pp - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? up : c; }
      px[y * stride + x] = v & 255;
    }
  }
  return { w, h, px };
}

const CRC = (() => { const t = new Int32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c; } return t; })();
function crc(buf) { let c = -1; for (const v of buf) c = CRC[(c ^ v) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; }
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
  return Buffer.concat([len, td, c]);
}
function encode(img, x0, y0, w, h) {
  const stride = w * 3, raw = Buffer.alloc((stride + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (stride + 1)] = 1; // Sub filter
    const src = ((y0 + y) * img.w + x0) * 3;
    for (let x = 0; x < stride; x++) {
      const v = img.px[src + x], left = x >= 3 ? img.px[src + x - 3] : 0;
      raw[y * (stride + 1) + 1 + x] = (v - left) & 255;
    }
  }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

fs.mkdirSync(path.join(OUT, 'top'), { recursive: true });
let n = 0;
for (const f of fs.readdirSync(SRC).filter((x) => x.endsWith('.png'))) {
  const img = decode(path.join(SRC, f));
  fs.writeFileSync(path.join(OUT, f), encode(img, BLEED, BLEED, W, H));
  n++;
}
for (const e of cat.events) {
  if (!e.answerTop) throw new Error(e.id + ' has no answerTop');
  const img = decode(path.join(SRC, e.id + '.png'));
  const cut = e.answerTop - 10; // stop just above the divider line
  fs.writeFileSync(path.join(OUT, 'top', e.id + '.png'), encode(img, BLEED, BLEED, W, cut - BLEED));
  n++;
}
console.log('Wrote ' + n + ' images to ' + OUT);
