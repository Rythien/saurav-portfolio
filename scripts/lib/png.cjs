// Minimal PNG decoder for screenshots: 8-bit truecolour (RGB / RGBA), non-interlaced, all five
// filter types. Enough for Playwright's page.screenshot() output; no dependency.
// decodePng(buffer) → { width, height, rgb(x, y) → [r, g, b] }
const zlib = require('node:zlib')

function decodePng(buf) {
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('not a PNG')
  let o = 8
  let w, h, ct, bd, il
  const idat = []
  while (o < buf.length) {
    const n = buf.readUInt32BE(o)
    const t = buf.toString('latin1', o + 4, o + 8)
    const d = buf.subarray(o + 8, o + 8 + n)
    if (t === 'IHDR') [w, h, bd, ct, il] = [d.readUInt32BE(0), d.readUInt32BE(4), d[8], d[9], d[12]]
    if (t === 'IDAT') idat.push(d)
    o += 12 + n
  }
  if (bd !== 8 || (ct !== 2 && ct !== 6) || il) throw new Error(`unsupported PNG: depth ${bd}, colour type ${ct}, interlace ${il}`)
  const bpp = ct === 6 ? 4 : 3
  const stride = w * bpp
  const raw = zlib.inflateSync(Buffer.concat(idat))
  const px = Buffer.alloc(stride * h)
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)]
    const src = y * (stride + 1) + 1
    const row = y * stride
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? px[row + x - bpp] : 0
      const b = y ? px[row - stride + x] : 0
      const c = x >= bpp && y ? px[row - stride + x - bpp] : 0
      let v = raw[src + x]
      if (f === 1) v += a
      else if (f === 2) v += b
      else if (f === 3) v += (a + b) >> 1
      else if (f === 4) {
        const p = a + b - c
        const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c)
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c
      }
      px[row + x] = v & 255
    }
  }
  return { width: w, height: h, rgb: (x, y) => { const i = y * stride + x * bpp; return [px[i], px[i + 1], px[i + 2]] } }
}

module.exports = { decodePng }
