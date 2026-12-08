/// <reference lib="webworker" />
/**
 * The torn edge's noise field (lib/tear.ts), rendered ONCE, off the main thread (on the main
 * thread it was a 0.3 s long task, 1.0-1.3 s at 4× CPU). Tileable 7-octave Perlin: octave o has
 * 6·2^o × 3·2^o lattice cells across the tile, so the tile repeats seamlessly both ways.
 * Fixed seed: the same field on every load, in every engine. Output: a red-only PNG
 * (red = noise; the ramp goes in green, see lib/tear.ts).
 */
type Msg = { W: number; H: number; octaves: readonly number[]; hi: number }

self.onmessage = async ({ data: { W, H, octaves, hi: HI } }: MessageEvent<Msg>) => {
  const out = new Float32Array(W * H)
  let seed = 7
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296
  octaves.forEach((amp, o) => {
    const cx = 6 << o
    const cy = 3 << o
    const ang = new Float32Array(cx * cy)
    for (let i = 0; i < ang.length; i++) ang[i] = rnd() * Math.PI * 2
    const gx = Float32Array.from(ang, Math.cos)
    const gy = Float32Array.from(ang, Math.sin)
    const sx = cx / W
    const sy = cy / H
    for (let y = 0; y < H; y++) {
      const fy = y * sy
      const iy = fy | 0
      const ty = fy - iy
      const y0 = iy % cy
      const y1 = (iy + 1) % cy
      const v = ty * ty * ty * (ty * (ty * 6 - 15) + 10)
      for (let x = 0; x < W; x++) {
        const fx = x * sx
        const ix = fx | 0
        const tx = fx - ix
        const x0 = ix % cx
        const x1 = (ix + 1) % cx
        const u = tx * tx * tx * (tx * (tx * 6 - 15) + 10)
        const a = y0 * cx + x0
        const b = y0 * cx + x1
        const c = y1 * cx + x0
        const d = y1 * cx + x1
        const n00 = gx[a] * tx + gy[a] * ty
        const n10 = gx[b] * (tx - 1) + gy[b] * ty
        const n01 = gx[c] * tx + gy[c] * (ty - 1)
        const n11 = gx[d] * (tx - 1) + gy[d] * (ty - 1)
        const top = n00 + u * (n10 - n00)
        const bot = n01 + u * (n11 - n01)
        out[y * W + x] += amp * (top + v * (bot - top))
      }
    }
  })
  // 0.1st..HI percentile → 0..1, both ends rolled off smoothly (a hard clip makes plateaus, and a
  // plateau thresholds to a straight line), then lifted into 0.12..0.96: even the lowest noise
  // stays clear of the line where the ramp is full, and nothing reaches 1 (≥ 1 fills above the ramp)
  const sorted = Float32Array.from(out).sort()
  const lo = sorted[(sorted.length * 0.001) | 0]
  const hi = sorted[(sorted.length * HI) | 0]
  const canvas = new OffscreenCanvas(W, H)
  const g = canvas.getContext('2d')!
  const img = g.createImageData(W, H)
  for (let i = 0; i < out.length; i++) {
    let v = (out[i] - lo) / (hi - lo)
    if (v > 0.8) v = 0.8 + 0.18 * Math.tanh((v - 0.8) / 0.18)
    else if (v < 0.05) v = 0.05 - 0.05 * Math.tanh((0.05 - v) / 0.05)
    img.data[i * 4] = (0.12 + 0.86 * v) * 255
    img.data[i * 4 + 3] = 255
  }
  g.putImageData(img, 0, 0)
  self.postMessage(await canvas.convertToBlob({ type: 'image/png' }))
}
