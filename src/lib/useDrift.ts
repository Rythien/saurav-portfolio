import { useLayoutEffect, useRef } from 'react'
import { PHOTO, prefersReducedMotion } from './motion'
import { registerDrift } from './parallax'

/**
 * Wire a Plate or Chip: `wrap` is its static rest box, `el` the element that moves.
 * Full motion: registered with the drift pass (lib/parallax.ts) at `rate`, scaling from `scaleFrom`.
 * Reduced motion: nothing moves at a rate different from the page and nothing scales; it sits at its
 * final position and size and fades in once, on arrival.
 */
export function useDrift(rate: number, scaleFrom?: number) {
  const wrap = useRef<HTMLDivElement>(null)
  const el = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const w = wrap.current!
    const e = el.current!
    if (!prefersReducedMotion()) return registerDrift(w, e, rate, scaleFrom)
    e.style.opacity = '0'
    e.style.transition = `opacity ${PHOTO.fade}s linear`
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        e.style.opacity = '1'
        io.disconnect()
      },
      { threshold: 0.15 },
    )
    io.observe(w)
    return () => io.disconnect()
  }, [rate, scaleFrom])
  return { wrap, el }
}
