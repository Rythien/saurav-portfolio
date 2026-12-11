import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

/**
 * Scroll-rate drift for the photo system (Plate, Chip). ONE pass over ONE array, called from the
 * GSAP ticker callback that drives Lenis (lib/scroll.ts), right after lenis.raf: no ScrollTrigger
 * per element, no rAF of its own, no library.
 *
 * Each item is a moving element inside a static wrapper. The wrapper is never transformed, so its
 * box is the element's rest position; it is measured only when layout changes (ScrollTrigger
 * refresh, which also follows the pin spacer, and resize). Per frame: read scrollY, write
 * transforms. No layout reads in the frame.
 *
 * An element moving at `rate` sits at its rest position when its centre is at the viewport's
 * centre, and is offset by (1 − rate) × (its distance from there) otherwise. Below 1 it lags.
 *
 * Writes go through gsap.quickSetter, one per property: y, and scaleX and scaleY for plates.
 * quickSetter silently ignores shorthands, and `scale` is one (it never wrote; the check caught it).
 * force3D keeps them translate3d / compositor-only.
 */

type Item = {
  wrap: HTMLElement
  rate: number
  /** Plates only: scale at entry; 1 once the centre reaches the viewport centre. */
  scaleFrom?: number
  setY: (v: number) => void
  setScaleX?: (v: number) => void
  setScaleY?: (v: number) => void
  /** Document-space centre and half height of the rest box (measured). */
  c: number
  half: number
  lastY: number
  lastS: number
}

const items: Item[] = []
// dev-only handle for scripts/check-photos.cjs
if (import.meta.env.DEV && typeof window !== 'undefined') Object.assign(window, { __drift: items })
let vh = typeof window === 'undefined' ? 0 : window.innerHeight
let measured = false
/** Temporary measurement switch (?noparallax): rest positions, no per-frame writes. For the gate's on/off comparison. */
const off = typeof location !== 'undefined' && new URLSearchParams(location.search).has('noparallax')

function measure() {
  vh = window.innerHeight
  const y = window.scrollY
  for (const it of items) {
    const r = it.wrap.getBoundingClientRect()
    it.c = r.top + y + r.height / 2
    it.half = r.height / 2
    it.lastY = NaN
    it.lastS = NaN
  }
  measured = true
}

let listening = false
function listen() {
  if (listening) return
  listening = true
  ScrollTrigger.addEventListener('refresh', measure)
  window.addEventListener('resize', measure)
}

/** Register a drifting element (the child of `wrap` that receives the transforms). Returns cleanup. */
export function registerDrift(wrap: HTMLElement, el: HTMLElement, rate: number, scaleFrom?: number) {
  listen()
  gsap.set(el, { x: 0, y: 0, scale: scaleFrom ?? 1, force3D: true, transformOrigin: '50% 50%' })
  const it: Item = {
    wrap,
    rate,
    scaleFrom,
    setY: gsap.quickSetter(el, 'y', 'px') as (v: number) => void,
    setScaleX: scaleFrom === undefined ? undefined : (gsap.quickSetter(el, 'scaleX') as (v: number) => void),
    setScaleY: scaleFrom === undefined ? undefined : (gsap.quickSetter(el, 'scaleY') as (v: number) => void),
    c: NaN,
    half: 0,
    lastY: NaN,
    lastS: NaN,
  }
  items.push(it)
  measured = false
  return () => {
    items.splice(items.indexOf(it), 1)
    gsap.set(el, { clearProps: 'transform' })
  }
}

/** The per-frame pass. Called from the Lenis ticker (lib/scroll.ts). */
export function updateDrift() {
  if (off || !items.length) return
  if (!measured) measure()
  const mid = window.scrollY + vh / 2
  for (let i = 0; i < items.length; i++) {
    const it = items[i]
    const d = mid - it.c // > 0 once the element's rest centre has passed the viewport centre
    const reach = vh / 2 + it.half // |d| at which the rest box just touches a viewport edge
    // A lagging element stays on screen until |d| = reach / rate (its screen centre is vh/2 − rate·d),
    // where its offset peaks at (1 − rate) / rate × reach. Beyond that (plus a margin) it is off screen:
    // leave it where it last was.
    if (Math.abs(d) > reach / it.rate + 50) continue
    const y = (1 - it.rate) * d
    // written as !(≤) so the first frame (lastY NaN, after a measure) always writes
    if (!(Math.abs(y - it.lastY) <= 0.05)) {
      it.setY(y)
      it.lastY = y
    }
    if (it.setScaleX) {
      const p = Math.min(1, Math.max(0, 1 + d / reach)) // 0 entering at the bottom edge → 1 at the centre
      const s = it.scaleFrom! + (1 - it.scaleFrom!) * p
      if (!(Math.abs(s - it.lastS) <= 0.0005)) {
        it.setScaleX(s)
        it.setScaleY!(s)
        it.lastS = s
      }
    }
  }
}
