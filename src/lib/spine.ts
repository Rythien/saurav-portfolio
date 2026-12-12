import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useSyncExternalStore } from 'react'
import { CHAPTERS } from './chapters'
import { SCROLL_FX } from './motion'

/**
 * THE SPINE: one vertical rule with a fixed playhead and four chapter ticks.
 *
 * The playhead sits on the heading-reveal line (SCROLL_FX.headingStart, 75% of the viewport),
 * so word-by-word heading reveals fire exactly as a heading crosses the spine's playhead.
 * Chapter ticks ride past it with the page; the chapter whose tick has passed the playhead
 * is "current".
 *
 * Each layer draws its own copy (components/LayerChrome.tsx), clipped by its wipe, so the
 * spine always uses the tokens of the surface it is drawn on. This module is their shared
 * clock: per frame it moves ONE transform per copy, the track that carries the four ticks (from
 * gsap.ticker, the Lenis loop). Each tick sits in its track at its chapter's document position, written
 * only when chapter starts are measured (ScrollTrigger refresh, resize). Writing each tick every frame
 * cost ~20,000 inline-style writes a second across the ~27 copies (docs/performance.md).
 * React hears only chapter CHANGES.
 */

export const PLAYHEAD = parseFloat(SCROLL_FX.headingStart.split(' ')[1]) / 100 // 'top 75%' → 0.75

type Copy = { setTrack: (v: number) => void; setTicks: ((v: number) => void)[] }
const copies = new Set<Copy>()
let starts: number[] = CHAPTERS.map(() => NaN)
let current = 0
let running = false
let lastY = NaN
let lastVh = NaN
const listeners = new Set<() => void>()

function measure() {
  const y = window.scrollY
  starts = CHAPTERS.map((c) => {
    const el = document.querySelector(c.anchor)
    return el ? el.getBoundingClientRect().top + y : NaN
  })
  // an unmeasured chapter's tick goes far off screen, whatever the scroll
  for (const c of copies) c.setTicks.forEach((set, i) => set(Number.isFinite(starts[i]) ? starts[i] : -1e6))
  lastY = NaN
}

function tick() {
  const y = window.scrollY
  const vh = window.innerHeight
  if (y === lastY && vh === lastVh) return
  lastY = y
  lastVh = vh
  const line = y + PLAYHEAD * vh
  let idx = 0
  starts.forEach((s, i) => {
    if (s <= line + 1) idx = i
  })
  if (idx !== current) {
    current = idx
    listeners.forEach((fn) => fn())
  }
  for (const c of copies) c.setTrack(-y)
}

/** A LayerChrome copy registers its tick track and the ticks inside it; returns an unregister. */
export function registerSpine(track: HTMLElement, ticks: HTMLElement[]) {
  const copy: Copy = {
    setTrack: gsap.quickSetter(track, 'y', 'px') as (v: number) => void,
    setTicks: ticks.map((t) => gsap.quickSetter(t, 'y', 'px') as (v: number) => void),
  }
  copies.add(copy)
  if (!running) {
    running = true
    gsap.ticker.add(tick)
    ScrollTrigger.addEventListener('refresh', measure)
    window.addEventListener('resize', measure)
  }
  measure()
  return () => {
    copies.delete(copy)
    if (!copies.size && running) {
      running = false
      gsap.ticker.remove(tick)
      ScrollTrigger.removeEventListener('refresh', measure)
      window.removeEventListener('resize', measure)
    }
  }
}

/** The current chapter index; re-renders only when the chapter changes. */
export function useCurrentChapter() {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    () => current,
  )
}
