import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { WIPE, prefersReducedMotion } from './motion'
import { bandFrame, filterFor, noiseUrl, prepareTear } from './tear'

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
 * Also owns "the current surface": the layer whose colour has reached the fixed header. It
 * sets <html data-surface> (so the chrome takes that surface's tokens) and <meta theme-color>.
 *
 * The front is torn, not straight (lib/tear.ts): a band per layer paints the ragged zone and its
 * islands ahead of the straight body clip, in the incoming surface's colour.
 *
 * Reduced motion: no wipe, no band; each section simply shows its own colour (clipped only to its own box), and the current
 * surface still switches (instantly) for the chrome.
 */

type LayerRec = {
  el: HTMLElement
  body: HTMLElement
  under: HTMLElement[]
  band: HTMLElement
  top: number
  clip: string
  banded: boolean
  /** data-layer-still: never wiped in (its top is drawn by the layer itself; see <Layer still>) */
  still: boolean
}

const layers: LayerRec[] = []
let raf = false
let reduce = false
let lastY = NaN
let lastVh = NaN
let current: HTMLElement | null = null

/**
 * A finished (or first, or reduced-motion) layer still clips to its own box: its per-layer
 * fixed chrome (spine, wordmark: components/LayerChrome.tsx) must show only where the layer
 * shows. Chromium clips position:fixed descendants with an ancestor clip-path (verified).
 */
const FULL = 'inset(0px 0px 0px 0px)'

const channelsToHex = (c: string) =>
  '#' + c.trim().split(/\s+/).map((n) => Number(n).toString(16).padStart(2, '0')).join('').toUpperCase()

function headerBottom() {
  return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 0
}

/** Positions + under-colours. On register, refresh and resize — never per frame. */
function measure() {
  const y = window.scrollY
  for (const l of layers) l.top = l.el.getBoundingClientRect().top + y
  layers.sort((a, b) => a.top - b.top)
  layers.forEach((l, i) => {
    const prev = layers[i - 1]
    if (l.still) {
      for (const u of l.under) u.hidden = true
      return
    }
    // the field under this layer is the previous layer's surface: its colour and its chrome copy
    // (two elements: the colour field below the band, the chrome copy above it)
    for (const u of l.under) {
      if (prev?.el.dataset.surface) {
        u.dataset.surface = prev.el.dataset.surface
        u.hidden = false
      } else u.hidden = true
    }
    // the band paints this layer's own surface colour
    if (!reduce) l.band.style.filter = filterFor(getComputedStyle(l.body).getPropertyValue('--paper'))
  })
  lastY = NaN // force the next tick to repaint
}

function setCurrent(el: HTMLElement) {
  if (el === current) return
  current = el
  const root = document.documentElement
  const surface = el.dataset.surface
  if (surface) root.dataset.surface = surface
  else delete root.dataset.surface
  const hex = channelsToHex(getComputedStyle(el.querySelector('[data-layer-body]')!).getPropertyValue('--paper'))
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', hex)
}

function tick() {
  const y = window.scrollY
  const vh = window.innerHeight
  if (y === lastY && vh === lastVh) return
  lastY = y
  lastVh = vh
  const head = headerBottom()
  let cur: LayerRec | null = null
  let wipes = 0 // wipes so far: a still layer is not one, so the tile regions stay with their wipes
  for (let i = 0; i < layers.length; i++) {
    const l = layers[i]
    const wiped = !reduce && i > 0 && !l.still
    if (wiped) wipes++
    const top = l.top - y // layer top in the viewport
    let clip = FULL
    if (wiped) {
      const p = gsap.utils.clamp(0, 1, (WIPE.startAt * vh - top) / (WIPE.span * vh))
      // inset shrinks linearly from (1 - startAt)·vh to 0: front from viewport bottom to layer top
      clip = p >= 1 ? FULL : `inset(${Math.round((1 - p) * (1 - WIPE.startAt) * vh)}px 0px 0px 0px)`
    }
    if (clip !== l.clip) {
      l.clip = clip
      l.body.style.setProperty('--clip', clip)
    }
    // the torn zone ahead of the front, only while this layer is mid-wipe
    if (wiped && noiseUrl()) {
      const p = gsap.utils.clamp(0, 1, (WIPE.startAt * vh - top) / (WIPE.span * vh))
      const on = p > 0 && p < 1
      if (on) {
        const [transform, image, position] = bandFrame(p, (1 - p) * (1 - WIPE.startAt) * vh, vh, wipes)
        l.band.style.transform = transform
        l.band.style.backgroundImage = image
        l.band.style.backgroundPosition = position
      }
      if (on !== l.banded) {
        l.banded = on
        l.band.style.visibility = on ? 'visible' : 'hidden'
      }
    }
    // the surface under the header: the last layer whose colour front has reached it
    const front = top + parseFloat(clip.slice(6))
    // the chrome never adopts a statement-only surface (no labels on red): it keeps the last full one
    if (front <= head + 1 && getComputedStyle(l.body).getPropertyValue('--statement-only').trim() !== '1') cur = l
  }
  setCurrent((cur ?? layers[0])?.el ?? document.documentElement)
}

/** Registers a layer element; returns an unregister. Called by <Layer>. */
export function registerLayer(el: HTMLElement) {
  const body = el.querySelector<HTMLElement>('[data-layer-body]')!
  const under = [...el.querySelectorAll<HTMLElement>(':scope > [data-layer-under]')]
  const band = el.querySelector<HTMLElement>('[data-layer-band]')!
  const rec: LayerRec = { el, body, under, band, top: 0, clip: '', banded: false, still: el.hasAttribute('data-layer-still') }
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
      ScrollTrigger.removeEventListener('refresh', measure)
      window.removeEventListener('resize', measure)
      delete document.documentElement.dataset.surface
    } else measure()
  }
}
