import { gsap } from 'gsap'
import { useEffect } from 'react'
import { DUR, EASE, SCROLL_FX, SKEW, prefersReducedMotion } from './motion'
import { onScrollVelocity } from './scroll'

/**
 * Global skewY driven by scroll velocity, clamped to SCROLL_FX.maxSkew, eased back to
 * 0 when scrolling stops.
 *
 * Applied to every [data-skew] content block, NOT to <main>: a transformed ancestor
 * would break the pinned Projects track (position: fixed inside a transform).
 * Reduced motion: off.
 */
export function useVelocitySkew() {
  useEffect(() => {
    if (prefersReducedMotion()) return
    const els = gsap.utils.toArray<HTMLElement>('[data-skew]')
    if (!els.length) return
    const state = { skew: 0 }
    const apply = () => gsap.set(els, { skewY: state.skew, force3D: true })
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
      settle.kill()
      gsap.killTweensOf(state)
      gsap.set(els, { clearProps: 'transform' })
    }
  }, [])
}
