import { TEAR, WIPE } from './motion'

/**
 * TORN EDGE on the section wipe (lib/wipe.ts drives it; numbers in TEAR, motion.ts).
 *
 * The body of the incoming layer is still clipped straight at the front. Above the front a
 * BAND (one per layer, components/Layer.tsx) paints the torn zone in the incoming surface's
 * colour: the band's background carries the noise in RED (a tiled, pre-rendered PNG moved by
 * background-position) and the ramp in GREEN (a gradient screened on top: one channel each,
 * so screen gives exactly (noise, ramp)). An SVG filter turns that into the edge with two
 * primitives: RGB := the surface colour, alpha := noise + ramp − 0.5, then a hard step at 0.5,
 * i.e. filled where ramp + noise ≥ 1.
 *
 * One static field, read twice: the ridge reads a short convex ramp, the islands a longer
 * shallow tail of the same ramp (ramp = the max of the two). One envelope scales both.
 * The field translates on one vector relative to the front (TEAR.drift). Nothing re-renders
 * or re-seeds the noise; per frame only the gradient stops and background-position change.
 *
 * Measured (dev/noise.html, 121 frames through a wipe, fresh contexts): Edge p95 5.1 ms at 1×
 * and 4× CPU, worst frame 5.4 ms; Firefox p95 5.0 ms. Not built when reduced motion is on.
 */

const [TILE_W, TILE_H] = TEAR.tile

/** Band height: the tail's reach at the envelope's peak, plus the margin and the 2 px overlap. */
export const BAND = Math.ceil(Math.max(1, TEAR.tail) * TEAR.zPeak * (1 - TEAR.margin) + TEAR.margin * TEAR.zPeak + 4)

const state = { url: '', ready: null as Promise<void> | null }
const filters = new Map<string, string>()

export const noiseUrl = () => state.url

/**
 * The ramp (green), in band coordinates. A FIXED stop count: Skia compiles a gradient shader
 * per stop count, and the warm-up must use this same builder (an unwarmed one cost a 60 ms
 * frame on the first wipe in Edge).
 */
export function rampFor(Z: number, dir: 'to bottom' | 'to right' = 'to bottom') {
  const zEff = Z * (1 - TEAR.margin)
  const full = BAND - 2 - TEAR.margin * Z
  const reach = Math.max(1, TEAR.tail) * zEff
  const R = (d: number) => Math.max(d < zEff ? Math.pow(1 - d / zEff, TEAR.rampK) : 0, TEAR.tailH * Math.max(0, 1 - d / (TEAR.tail * zEff)))
  const stops = Array.from({ length: 12 }, (_, i) => reach * Math.pow((11 - i) / 11, 1.6)).map(
    (d) => `rgb(0 ${(255 * R(d)).toFixed(1)} 0) ${(full - d).toFixed(1)}px`,
  )
  return `linear-gradient(${dir}, ${stops.join(', ')})`
}

const mod = (a: number, m: number) => ((a % m) + m) % m

/**
 * The band's per-frame style for wipe progress p (0 < p < 1) of layer `index`, with the front
 * `inset` px below the layer's top. Returns [transform, backgroundImage, backgroundPosition].
 */
export function bandFrame(
  p: number,
  inset: number,
  vh: number,
  index: number,
  region: readonly [number, number] = TEAR.regions[index % TEAR.regions.length],
): [string, string, string] {
  const Z = TEAR.zPeak * Math.pow(Math.sin(Math.PI * p), TEAR.shape)
  const travel = (1 - WIPE.startAt) * vh * p // how far the front has risen
  const [rx, ry] = region
  // in the viewport the field moves drift·travel and the band −travel, so in band coordinates the
  // tile origin moves (drift_x, 1 + drift_y)·travel; kept in (−tile, 0] so the repeat covers the band
  const ox = mod(TEAR.drift[0] * travel - rx, TILE_W) - TILE_W
  const oy = mod((1 + TEAR.drift[1]) * travel - ry, TILE_H) - TILE_H
  return [
    `translate3d(0, ${(inset - BAND + 2).toFixed(1)}px, 0)`,
    `${rampFor(Z)}, url(${state.url})`,
    `0 0, ${ox.toFixed(1)}px ${oy.toFixed(1)}px`,
  ]
}

/**
 * A STATIC torn band (the hero): the same field, ramp builder and filter as the wipe, frozen at
 * ramp length Z on `region` of the tile. Painted flipped (scaleY(−1)) it tears DOWNWARD: the full
 * line is `full` px below the band's top. Returns null until the noise exists.
 */
export function staticBand(Z: number, region: readonly [number, number]) {
  if (!state.url) return null
  const origin = [mod(-region[0], TILE_W) - TILE_W, mod(-region[1], TILE_H) - TILE_H] as const
  return {
    image: `${rampFor(Z)}, url(${state.url})`,
    position: `0 0, ${origin[0]}px ${origin[1]}px`,
    origin,
    full: 2 + TEAR.margin * Z,
  }
}

/**
 * A torn CURTAIN for revealing type (the hero phrases): the same field and filter, the ramp
 * turned horizontal. In the curtain's own x it is clear up to the torn zone, then solid from
 * `full` onward, so it covers whatever lies past its front. Moving it +s along its x (mirror it
 * with scaleX(−1) to reveal right-to-left) uncovers the type; pass the same s to `curtainTile`
 * so the field stays put on the page while the front travels through it.
 */
export function curtain(Z: number) {
  if (!state.url) return null
  return { image: `${rampFor(Z, 'to right')}, url(${state.url})`, full: BAND - 2 - TEAR.margin * Z }
}

/** The curtain's tile position after travelling s px, for a field anchored at (ax, ay) in the tile. */
export const curtainTile = (ax: number, ay: number, s: number) =>
  `0 0, ${(mod(ax - s, TILE_W) - TILE_W).toFixed(1)}px ${(mod(ay, TILE_H) - TILE_H).toFixed(1)}px`

/**
 * `url(#…)` of the filter that paints the torn zone in the given surface colour (RGB channels, "r g b").
 * `inverse`: the complement, filled where ramp + noise < 1, i.e. everywhere the tear has NOT reached.
 * An opener layer (Layer `reveal`) shows its whole body, type included, through the band's height and
 * covers it with the inverse band in the PREVIOUS surface's colour: the incoming layer's content then
 * appears exactly through the torn shape, islands and all. Same field, same ramp, same threshold.
 */
export function filterFor(channels: string, inverse = false) {
  const key = channels.trim().replace(/\s+/g, '-') + (inverse ? '-inv' : '')
  let id = filters.get(key)
  if (id) return id
  id = `tear-${key}`
  const [r, g, b] = channels
    .trim()
    .split(/\s+/)
    .map((n) => (Number(n) / 255).toFixed(4))
  let svg: Element | null = document.getElementById('tear-filters')
  if (!svg) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    el.id = 'tear-filters'
    el.setAttribute('aria-hidden', 'true')
    el.setAttribute('width', '0')
    el.setAttribute('height', '0')
    el.style.position = 'absolute'
    document.body.append(el)
    svg = el
  }
  svg.insertAdjacentHTML(
    'beforeend',
    `<filter id="${id}" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">` +
      `<feColorMatrix type="matrix" values="0 0 0 0 ${r}  0 0 0 0 ${g}  0 0 0 0 ${b}  ${inverse ? '-1 -1 0 0 1.5' : '1 1 0 0 -0.5'}"/>` +
      `<feComponentTransfer><feFuncA type="discrete" tableValues="0 1"/></feComponentTransfer></filter>`,
  )
  id = `url(#${id})`
  filters.set(key, id)
  return id
}

/**
 * Renders the noise in a worker, decodes it, and warms the band's exact paint path (same
 * layers, blend, gradient builder, compositing and filter) for three frames at opacity 0.01,
 * so the first real wipe pays for nothing. Resolves once; later calls share it.
 */
export function prepareTear(warmChannels: string) {
  if (state.ready) return state.ready
  state.ready = (async () => {
    const worker = new Worker(new URL('./tearNoise.worker.ts', import.meta.url), { type: 'module' })
    const blob = await new Promise<Blob>((resolve, reject) => {
      worker.onmessage = (e: MessageEvent<Blob>) => resolve(e.data)
      worker.onerror = reject
      worker.postMessage({ W: TILE_W, H: TILE_H, octaves: TEAR.octaves, hi: TEAR.hi })
    })
    worker.terminate()
    const url = URL.createObjectURL(blob)
    const img = new Image()
    img.src = url
    await img.decode()
    ;(state as { img?: HTMLImageElement }).img = img // keep the decoded image referenced
    state.url = url
    const warm = document.createElement('div')
    warm.setAttribute('aria-hidden', 'true')
    Object.assign(warm.style, {
      position: 'fixed',
      left: '0',
      top: '0',
      width: '100vw',
      height: `${BAND}px`,
      pointerEvents: 'none',
      opacity: '0.01', // 0.002 rounds to 0/255 and the compositor skips it
      willChange: 'transform',
      filter: filterFor(warmChannels),
      backgroundImage: `${rampFor(TEAR.zPeak * 0.6)}, url(${url})`,
      backgroundSize: `100% 100%, ${TILE_W}px ${TILE_H}px`,
      backgroundRepeat: 'no-repeat, repeat',
      backgroundBlendMode: 'screen, normal',
    })
    document.body.append(warm)
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))))
    warm.remove()
  })().catch(() => {
    // no worker / OffscreenCanvas: the wipe keeps its straight front
    state.url = ''
  })
  return state.ready
}
