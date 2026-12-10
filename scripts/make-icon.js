// Writes assets/icon.png (64x64): red rounded square with a white speech-quote mark.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const S = 64;
const px = Buffer.alloc(S * S * 4);
function set(x, y, r, g, b, a) { const i = (y * S + x) * 4; px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = a; }
const inRound = (x, y, x0, y0, x1, y1, rad) => {
  const cx = Math.min(Math.max(x, x0 + rad), x1 - rad), cy = Math.min(Math.max(y, y0 + rad), y1 - rad);
  return (x - cx) ** 2 + (y - cy) ** 2 <= rad * rad;
};
for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
  let a = 0;
  // 4x supersampling
  for (let sy = 0; sy < 4; sy++) for (let sx = 0; sx < 4; sx++) if (inRound(x + sx / 4, y + sy / 4, 2, 2, 62, 62, 14)) a++;
  set(x, y, 236, 28, 36, Math.round(a / 16 * 255));
}
// two quote marks: circle + tail
function quote(cx, cy) {
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let a = 0;
    for (let sy = 0; sy < 4; sy++) for (let sx = 0; sx < 4; sx++) {
      const X = x + sx / 4, Y = y + sy / 4;
      const inC = (X - cx) ** 2 + (Y - cy) ** 2 <= 36;
      const inT = Y > cy && Y < cy + 12 && X > cx + 1 - (Y - cy) * 0.55 && X < cx + 6 - (Y - cy) * 0.35;
      if (inC || inT) a++;
    }
    if (a) { const i = (y * S + x) * 4; const k = a / 16; px[i] = Math.round(px[i] * (1 - k) + 255 * k); px[i + 1] = Math.round(px[i + 1] * (1 - k) + 255 * k); px[i + 2] = Math.round(px[i + 2] * (1 - k) + 255 * k); }
  }
}
quote(24, 27); quote(40, 27);

const raw = Buffer.alloc((S * 4 + 1) * S);
for (let y = 0; y < S; y++) { raw[y * (S * 4 + 1)] = 0; px.copy(raw, y * (S * 4 + 1) + 1, y * S * 4, (y + 1) * S * 4); }
const crcTable = [...Array(256)].map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = b => { let c = 0xffffffff; for (const v of b) c = crcTable[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(S, 0); ihdr.writeUInt32BE(S, 4); ihdr[8] = 8; ihdr[9] = 6;
const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
fs.mkdirSync(path.join(__dirname, '..', 'assets'), { recursive: true });
fs.writeFileSync(path.join(__dirname, '..', 'assets', 'icon.png'), png);
console.log('assets/icon.png written');
