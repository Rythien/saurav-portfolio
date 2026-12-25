import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { TEAR, WIPE, prefersReducedMotion } from './motion'
import { BAND, bandFrame, filterFor, noiseUrl, prepareTear, tearRuns } from './tear'

/**
 * SECTION-LAYER WIPE
 *
 * Every section is a layer (<Layer>, components/Layer.tsx) carrying its own complete set of
 * surface tokens (data-surface). Under each layer sits a plain field in the PREVIOUS
 * layer's surface colour; the layer itself — background and all its text — is revealed by
 * `clip-path: inset(<front> 0 0 0)`. So text is never half on one colour: incoming text lives
 * inside the incoming layer and appears with it.
 *
 * Geometry (WIPE in motion.ts, measured): the front enters at the viewport bottom when the
 * layer's top reaches WIPE.startAt of the viewport, and reaches the layer's top WIPE.span of
 * a viewport of scroll later.
 *
 * Driven from gsap.ticker — the same loop that runs Lenis (lib/scroll.ts) — writing one
 * custom property per layer per frame, only when it changes. No React state, no layout
 * reads per frame: layer positions are measured on ScrollTrigger refresh.
 *
 * Also owns "the current surface": the layer whose colour has reached the fixed header. It sets
 * data-surface on the CHROME only ([data-chrome-surface]: the header, the open chapter menu), the
 * body's background colour, and <meta theme-color>. Never on <html>: the tokens are inherited custom
 * properties, so a switch there restyled the whole document (1,326 elements, 18 ms at 4x CPU) on the
 * frame an opener's top reached the header: the gate's frame #114. docs/performance.md.
 *
 * The front is torn, not straight (lib/tear.ts): a band per layer paints the ragged zone and its
 * islands ahead of the straight body clip, in the incoming surface's colour.
 *
 * A chapter opener (data-layer-reveal, <Layer reveal>) is torn the other way round, so the incoming tear
 * CARRIES the chapter's number and title: while the band is up, the body is clipped at the band's top and
 * the band paints the inverse in the previous surface's colour, over the body. Its region of the tile is
 * the chapter's own (TEAR.openerRegions).
 *
 * The CHROME (spine, wordmark) changes colour on the torn outline too: in its columns only, the incoming
 * copy shows where the tear has reached and the previous copy where it has not (tearRuns). Changing it
 * on the straight front left each copy painting its own colour on itself between the two: a broken wordmark.
 *
 * An opener's content RIDES under the front while the wipe runs ([data-wipe-ride]), so the chapter title
 * is always wholly on the incoming colour: at rest in the layer the front would cross it and cut it in two.
 * No ride at p = 0 or 1, so anchors measure true.
 *
 * Reduced motion: no wipe, no band; each section simply shows its own colour (clipped only to its own box), and the current
 * surface still switches (instantly) for the chrome.
 */

type LayerRec = {
  el: HTMLElement
  body: HTMLElement
  /** [data-layer-exit]: a second surface filling the layer's bottom from data-split px down (the hero's night).
   *  It is what the next layer wipes over, and what the chrome adopts once it reaches the header */
  exit: HTMLElement | null
  under: HTMLElement[]
  band: HTMLElement
  top: number
  clip: string
  banded: boolean
  /** the band's SVG filter. A reveal layer's is on the band only while it shows: its inverse fills from NOTHING, and
   *  Chromium painted that fill from a hidden, never-shown band: a solid block over the opener after a jump */
  filter: string
  /** data-layer-still: never wiped in (its top is drawn by the layer itself; see <Layer still>) */
  still: boolean
  /** data-layer-reveal: a chapter opener's region of the tile, or null (see <Layer reveal>) */
  reveal: readonly [number, number] | null
  /** the previous surface's colour field: hidden once wiped (see tick) */
  field: HTMLElement | null
  fieldOn: boolean
  /** the previous surface's chrome copy (a reveal layer clips it to where the tear has not reached) */
  underChrome: HTMLElement | null
  /** last written --under-clip (reveal layers only) */
  underClip: string
  /** an opener's content, and its title's top within the layer */
  ride: HTMLElement | null
  titleTop: number
  rideY: number
  width: number
  height: number
}

/** Clearance between the straight front and the title riding under it, px. */
const RIDE_GAP = 24
/** Width of one clip column in the chrome's strips, px. */
const STRIP = 2
/** x of every strip the chrome is drawn in (measured with the layers; empty where there is no chrome) */
let chromeColumns: number[] = []

function measureChrome() {
  const span = (selector: string, before: number, after: number) => {
    for (const el of document.querySelectorAll(selector)) {
      const r = el.getBoundingClientRect()
      if (el.getClientRects().length) return [r.left - before, r.right + after]
    }
    return null
  }
  chromeColumns = []
  for (const s of [span('[data-spine]', 10, 40), span('.wordmark-on-rail', 8, 8)])
    if (s) for (let x = Math.max(0, Math.floor(s[0])); x < s[1]; x += STRIP) chromeColumns.push(x)
}

const rects = (columns: NonNullable<ReturnType<typeof tearRuns>>, key: 'reached' | 'unreached') =>
  columns.map((c) => c[key].map(([y0, y1]) => `M${c.x} ${y0 <= 0 ? -3 : y0}h${STRIP + 0.5}V${y1}h${-STRIP - 0.5}Z`).join('')).join('')

const layers: LayerRec[] = []
let raf = false
let reduce = false
let lastY = NaN
let lastVh = NaN
let current: HTMLElement | null = null
/** the chrome's surface name ('' = the :root base surface): read by chrome that mounts later (the menu) */
let chromeSurface = ''

/** The surface the chrome is in now. Set it on chrome that mounts after a switch (see setCurrent). */
export const currentChromeSurface = () => chromeSurface

/** Gives one chrome element the current surface: data-surface, or none for the :root base surface. */
export function applyChromeSurface(el: HTMLElement) {
  if (chromeSurface) el.dataset.surface = chromeSurface
  else delete el.dataset.surface
}

/**
 * A finished (or first, or reduced-motion) layer still clips to its own box: its per-layer
 * fixed chrome (spine, wordmark: components/LayerChrome.tsx) must show only where the layer
 * shows. Chromium clips position:fixed descendants with an ancestor clip-path (verified).
 */
const FULL = 'inset(0px 0px 0px 0px)'

const channelsToHex = (c: string) =>
  '#' +
  c
    .trim()
    .split(/\s+/)
    .map((n) => Number(n).toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()

function headerBottom() {
  return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 0
}

/** Positions + under-colours. On register, refresh and resize — never per frame. */
function measure() {
  const y = window.scrollY
  for (const l of layers) {
    const box = l.el.getBoundingClientRect()
    l.top = box.top + y
    l.width = box.width
    l.height = box.height
    // [data-wipe-title]: an opener whose visible title is not its h2 (the zoom's badge) marks its top itself
    const title = l.ride?.querySelector('[data-wipe-title]') ?? l.ride?.querySelector('h2')
    if (title) l.titleTop = title.getBoundingClientRect().top - l.ride!.getBoundingClientRect().top
  }
  measureChrome()
  layers.sort((a, b) => a.top - b.top)
  layers.forEach((l, i) => {
    const prev = layers[i - 1]
    if (l.still) {
      for (const u of l.under) u.hidden = true
      return
    }
    // the field under this layer is the previous layer's surface: its colour and its chrome copy
    // (two elements: the colour field below the band, the chrome copy above it)
    const prevSurface = (prev?.exit ?? prev?.el)?.dataset.surface
    for (const u of l.under) {
      if (prevSurface) {
        u.dataset.surface = prevSurface
        u.hidden = false
      } else u.hidden = true
    }
    // the band paints this layer's own surface colour; a reveal layer's, the inverse in the previous one's
    if (!reduce) {
      l.filter =
        l.reveal && prev
          ? filterFor(getComputedStyle(prev.exit ?? prev.body).getPropertyValue('--paper'), true)
          : filterFor(getComputedStyle(l.body).getPropertyValue('--paper'))
      l.band.style.filter = l.reveal && !l.banded ? '' : l.filter
    }
  })
  lastY = NaN // force the next tick to repaint
}

/** Takes every ride off before ScrollTrigger measures: a pin inside a riding opener would start that far late. */
function dropRides() {
  for (const l of layers) {
    if (!l.rideY) continue
    l.rideY = 0
    l.ride!.style.transform = ''
  }
  lastY = NaN // the next tick puts them back
}

function setCurrent(el: HTMLElement) {
  if (el === current) return
  current = el
  chromeSurface = el.dataset.surface ?? ''
  document.querySelectorAll<HTMLElement>('[data-chrome-surface]').forEach(applyChromeSurface)
  const hex = channelsToHex(getComputedStyle(el.querySelector('[data-layer-body]') ?? el).getPropertyValue('--paper'))
  // the body's own colour (overscroll, any gap): one non-inherited property, restyles the body alone
  document.body.style.backgroundColor = hex
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', hex)
}

function tick() {
  const y = window.scrollY
  const vh = window.innerHeight
  if (y === lastY && vh === lastVh) return
  lastY = y
  lastVh = vh
  const head = headerBottom()
  let cur: HTMLElement | null = null
  let wipes = 0 // wipes so far: a still layer is not one, so the tile regions stay with their wipes
  for (let i = 0; i < layers.length; i++) {
    const l = layers[i]
    const wiped = !reduce && i > 0 && !l.still
    if (wiped) wipes++
    const top = l.top - y // layer top in the viewport
    const p = wiped ? gsap.utils.clamp(0, 1, (WIPE.startAt * vh - top) / (WIPE.span * vh)) : 1
    // inset shrinks linearly from (1 - startAt)·vh to 0: front from viewport bottom to layer top
    const inset = p >= 1 ? 0 : Math.round((1 - p) * (1 - WIPE.startAt) * vh)
    const banded = wiped && !!noiseUrl() && p > 0 && p < 1
    const columns = banded && chromeColumns.length ? tearRuns(p, inset, vh, wipes, l.reveal ?? undefined, chromeColumns) : null
    // a reveal layer's body shows from the band's top while the band is up (the band covers the rest).
    // A plain layer's body is clipped straight, plus the chrome strips the tear has reached. A reveal layer's
    // starts 1 px inside the band (and the layer): a top row half covered by the band let its own colour through.
    const clip =
      p >= 1
        ? FULL
        : !l.reveal && columns
          ? `path('M0 ${inset}H${l.width}V${l.height}H0Z${rects(columns, 'reached')}')`
          : `inset(${l.reveal && banded ? Math.max(1, inset - BAND + 3) : inset}px 0px 0px 0px)`
    if (clip !== l.clip) {
      l.clip = clip
      l.body.style.setProperty('--clip', clip)
    }
    if (l.reveal) {
      // the previous chrome copy sits above the band: only where the tear has not reached
      const under = p >= 1 ? 'inset(0px 0px 100% 0px)' : columns ? `path('${rects(columns, 'unreached') || 'M0 0'}')` : `inset(-3px 0px calc(100% - ${inset}px) 0px)`
      if (under !== l.underClip) {
        l.underClip = under
        l.underChrome?.style.setProperty('--under-clip', under)
      }
    }
    // an opener's content rides under the front, so its title is never cut by it
    const rideY = p > 0 && p < 1 ? Math.max(0, inset + RIDE_GAP - l.titleTop) : 0
    if (l.ride && rideY !== l.rideY) {
      l.rideY = rideY
      l.ride.style.transform = rideY ? `translate3d(0, ${rideY.toFixed(1)}px, 0)` : ''
    }
    // once wiped, the field under the layer has no job, and at a fractional boundary its last pixel row
    // showed through under the body: a one-pixel accent line where a red layer came before a black one
    const fieldOn = p < 1
    if (l.field && fieldOn !== l.fieldOn) {
      l.fieldOn = fieldOn
      l.field.style.visibility = fieldOn ? '' : 'hidden'
    }
    // the torn zone ahead of the front, only while this layer is mid-wipe
    if (wiped && noiseUrl()) {
      const on = banded
      if (on) {
        const [transform, image, position] = bandFrame(p, inset, vh, wipes, l.reveal ?? undefined)
        l.band.style.transform = transform
        l.band.style.backgroundImage = image
        l.band.style.backgroundPosition = position
      }
      if (on !== l.banded) {
        l.banded = on
        l.band.style.visibility = on ? 'visible' : 'hidden'
        if (l.reveal) l.band.style.filter = on ? l.filter : ''
      }
    }
    // the surface under the header: the last layer whose colour front has reached it
    const front = top + inset
    // the chrome never adopts a statement-only surface (no labels on red): it keeps the last full one
    if (front <= head + 1 && getComputedStyle(l.body).getPropertyValue('--statement-only').trim() !== '1') cur = l.exit && top + Number(l.exit.dataset.split) <= head + 1 ? l.exit : l.el
  }
  setCurrent(cur ?? layers[0]?.el ?? document.documentElement)
}

/** Registers a layer element; returns an unregister. Called by <Layer>. */
export function registerLayer(el: HTMLElement) {
  const body = el.querySelector<HTMLElement>('[data-layer-body]')!
  const under = [...el.querySelectorAll<HTMLElement>(':scope > [data-layer-under]')]
  const band = el.querySelector<HTMLElement>('[data-layer-band]')!
  const r = el.dataset.layerReveal
  const rec: LayerRec = {
    el,
    body,
    exit: el.querySelector<HTMLElement>('[data-layer-exit]'),
    under,
    band,
    top: 0,
    clip: '',
    banded: false,
    filter: '',
    still: el.hasAttribute('data-layer-still'),
    reveal: r === undefined ? null : TEAR.openerRegions[Number(r)],
    underChrome: el.querySelector<HTMLElement>(':scope > [data-layer-under="chrome"]'),
    underClip: 'unset',
    field: el.querySelector<HTMLElement>(':scope > [data-layer-under=""]'),
    fieldOn: true,
    ride: body.querySelector<HTMLElement>(':scope > [data-wipe-ride]'),
    titleTop: 0,
    rideY: 0,
    width: 0,
    height: 0,
  }
  layers.push(rec)
  if (!raf) {
    raf = true
    reduce = prefersReducedMotion()
    gsap.ticker.add(tick)
    // the torn edge's noise: rendered in a worker, then a repaint once it exists
    if (!reduce)
      prepareTear(getComputedStyle(body).getPropertyValue('--paper')).then(() => {
        lastY = NaN
      })
    ScrollTrigger.addEventListener('refreshInit', dropRides)
    ScrollTrigger.addEventListener('refresh', measure)
    window.addEventListener('resize', measure)
  }
  measure()
  return () => {
    const i = layers.indexOf(rec)
    if (i >= 0) layers.splice(i, 1)
    body.style.removeProperty('--clip')
    if (current === el) current = null
    if (!layers.length && raf) {
      raf = false
      gsap.ticker.remove(tick)
      ScrollTrigger.removeEventListener('refreshInit', dropRides)
      ScrollTrigger.removeEventListener('refresh', measure)
      window.removeEventListener('resize', measure)
      chromeSurface = ''
      document.querySelectorAll<HTMLElement>('[data-chrome-surface]').forEach(applyChromeSurface)
      document.body.style.removeProperty('background-color')
    } else measure()
  }
}
