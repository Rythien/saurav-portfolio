import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useEffect } from 'react'
import { DUR, EASE, SCROLL_FX, SKEW, prefersReducedMotion } from './motion'
import { onScrollVelocity, scrollState } from './scroll'

/**
 * Global skewY driven by scroll velocity, clamped to SCROLL_FX.maxSkew, eased back to
 * 0 when scrolling stops.
 *
 * Applied to every [data-skew] content block, NOT to <main>: a transformed ancestor
 * would break the pinned Projects track (position: fixed inside a transform).
 * Reduced motion: off.
 *
 * Writes go only to the blocks within half a viewport of the screen. Writing all 13 every frame cost a style
 * invalidation and a repaint of blocks nobody could see (docs/performance.md). Each block's document extent is
 * measured on ScrollTrigger refresh and resize (no layout reads per frame); no block sits inside a transform or
 * the pin, so extent − scroll is exactly where it is on screen. Geometry, not an IntersectionObserver: a layer's
 * wipe clip-path makes a covered block "not intersecting", and the observer reported it a frame after the wipe
 * uncovered it, so the uncovered strip showed 0° for a frame while its neighbours were skewed.
 * A block entering the range takes the current skew in the same frame; one leaving is set to 0, where every
 * block rests anyway.
 */
export function useVelocitySkew() {
  useEffect(() => {
    if (prefersReducedMotion()) return
    const els = gsap.utils.toArray<HTMLElement>('[data-skew]')
    if (!els.length) return
    const state = { skew: 0 }
    const top = new Float64Array(els.length)
    const bottom = new Float64Array(els.length)
    const near = new Uint8Array(els.length)
    let vh = window.innerHeight
    const measure = () => {
      vh = window.innerHeight
      const y = window.scrollY
      els.forEach((el, i) => {
        const r = el.getBoundingClientRect()
        top[i] = r.top + y
        bottom[i] = r.bottom + y
      })
    }
    measure()
    ScrollTrigger.addEventListener('refresh', measure)
    window.addEventListener('resize', measure)

    const apply = () => {
      const y = scrollState.lenis?.scroll ?? window.scrollY
      const lo = y - vh / 2
      const hi = y + vh * 1.5
      for (let i = 0; i < els.length; i++) {
        const now = bottom[i] > lo && top[i] < hi ? 1 : 0
        if (now) gsap.set(els[i], { skewY: state.skew, force3D: true })
        else if (near[i]) gsap.set(els[i], { skewY: 0, force3D: true })
        near[i] = now
      }
    }
    const settle = gsap.delayedCall(DUR.quick / 4, () =>
      gsap.to(state, { skew: 0, duration: DUR.standard, ease: EASE.state.gsap, overwrite: true, onUpdate: apply }),
    ).pause()

    const off = onScrollVelocity((v) => {
      const target = gsap.utils.clamp(-SCROLL_FX.maxSkew, SCROLL_FX.maxSkew, v * SKEW.perVelocity)
      gsap.to(state, { skew: target, duration: DUR.quick, ease: EASE.scroll.gsap, overwrite: true, onUpdate: apply })
      settle.restart(true)
    })
    return () => {
      off()
      ScrollTrigger.removeEventListener('refresh', measure)
      window.removeEventListener('resize', measure)
      settle.kill()
      gsap.killTweensOf(state)
      gsap.set(els, { clearProps: 'transform' })
    }
  }, [])
}
