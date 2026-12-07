import { gsap } from 'gsap'
import { useEffect, useRef, type ReactNode } from 'react'
import { DUR, EASE, MAGNET, prefersReducedMotion } from '../lib/motion'

type MagnetProps = {
  children: ReactNode
  className?: string
}

/**
 * Magnetic pull, visual layer only.
 *
 * Measures its PARENT (the stationary interactive element, which carries the hit
 * layer) and moves only itself, with pointer-events: none. The click target never
 * moves, so a press that starts and ends on the element always lands on it.
 *
 * Pull starts within MAGNET.radius px of the parent's edge and never exceeds
 * MAGNET.max px. Fine pointers only; off under reduced motion.
 */
export default function Magnet({ children, className }: MagnetProps) {
  const ref = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const el = ref.current
    const host = el?.parentElement
    if (!el || !host) return
    if (prefersReducedMotion() || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return

    const toX = gsap.quickTo(el, 'x', { duration: DUR.quick, ease: EASE.enter.gsap })
    const toY = gsap.quickTo(el, 'y', { duration: DUR.quick, ease: EASE.enter.gsap })
    let active = false

    const onMove = (e: PointerEvent) => {
      const r = host.getBoundingClientRect()
      // distance from pointer to the element's box (0 inside)
      const dx = Math.max(r.left - e.clientX, 0, e.clientX - r.right)
      const dy = Math.max(r.top - e.clientY, 0, e.clientY - r.bottom)
      const edgeDist = Math.hypot(dx, dy)
      if (edgeDist > MAGNET.radius) {
        if (active) {
          active = false
          toX(0)
          toY(0)
        }
        return
      }
      active = true
      const falloff = 1 - edgeDist / MAGNET.radius
      const cx = e.clientX - (r.left + r.width / 2)
      const cy = e.clientY - (r.top + r.height / 2)
      const len = Math.hypot(cx, cy) || 1
      const reach = Math.min(len / (Math.max(r.width, r.height) / 2 + MAGNET.radius), 1)
      const amt = MAGNET.max * falloff * reach
      toX((cx / len) * amt)
      toY((cy / len) * amt)
    }
    const reset = () => {
      active = false
      toX(0)
      toY(0)
    }

    window.addEventListener('pointermove', onMove, { passive: true })
    document.documentElement.addEventListener('pointerleave', reset)
    return () => {
      window.removeEventListener('pointermove', onMove)
      document.documentElement.removeEventListener('pointerleave', reset)
      gsap.killTweensOf(el)
      gsap.set(el, { x: 0, y: 0 })
    }
  }, [])

  return (
    <span ref={ref} className={`visual relative inline-flex will-change-transform ${className ?? ''}`}>
      {children}
    </span>
  )
}
