import { gsap } from 'gsap'
import { useEffect, useRef, useState } from 'react'
import { DUR, EASE, prefersReducedMotion } from '../lib/motion'

/**
 * Cursor chrome (fine pointers only). Both layers are pointer-events: none.
 *  - glow: a soft signal-tinted radial light trailing the pointer
 *  - state: a mono label pill that appears over anything with [data-cursor]
 */
export default function CursorGlow() {
  const glowRef = useRef<HTMLDivElement>(null)
  const tagRef = useRef<HTMLDivElement>(null)
  const [label, setLabel] = useState('')
  const [visible, setVisible] = useState(false)
  const [enabled] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(hover: hover) and (pointer: fine)').matches,
  )

  useEffect(() => {
    if (!enabled) return
    const glow = glowRef.current!
    const tag = tagRef.current!
    const reduce = prefersReducedMotion()
    // Reduced motion: the label still follows (it is information), just without easing lag.
    const d = reduce ? 0 : DUR.quick
    const gx = gsap.quickTo(glow, 'x', { duration: DUR.standard, ease: EASE.enter.gsap })
    const gy = gsap.quickTo(glow, 'y', { duration: DUR.standard, ease: EASE.enter.gsap })
    // reduced motion: an immediate write (quickTo with duration 0 never moved it: it sat at 0,0)
    const tx = reduce ? (gsap.quickSetter(tag, 'x', 'px') as (v: number) => void) : gsap.quickTo(tag, 'x', { duration: d, ease: EASE.enter.gsap })
    const ty = reduce ? (gsap.quickSetter(tag, 'y', 'px') as (v: number) => void) : gsap.quickTo(tag, 'y', { duration: d, ease: EASE.enter.gsap })
    let current: string | null = null

    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return
      if (!reduce) {
        gx(e.clientX)
        gy(e.clientY)
      }
      tx(e.clientX + 18)
      ty(e.clientY + 18)
      const hit = (e.target as Element | null)?.closest?.('[data-cursor]')
      const next = hit?.getAttribute('data-cursor') ?? null
      if (next !== current) {
        current = next
        if (next) setLabel(next)
        setVisible(!!next)
      }
    }
    window.addEventListener('pointermove', move, { passive: true })
    return () => window.removeEventListener('pointermove', move)
  }, [enabled])

  if (!enabled) return null
  return (
    <>
      <div
        ref={glowRef}
        aria-hidden
        className="pointer-events-none fixed left-0 top-0 z-[55] -ml-[320px] -mt-[320px] h-[640px] w-[640px] rounded-full motion-reduce:hidden"
        style={{ background: 'radial-gradient(closest-side, rgb(229 55 12 / 0.07), transparent)' }}
      />
      <div
        ref={tagRef}
        aria-hidden
        className="pointer-events-none fixed left-0 top-0 z-[210]"
      >
        <span
          className={`label block rounded-full bg-ink px-3 py-1.5 text-paper transition-[opacity,transform] duration-quick ease-state ${
            visible ? 'scale-100 opacity-100' : 'scale-75 opacity-0'
          }`}
        >
          {label}
        </span>
      </div>
    </>
  )
}
