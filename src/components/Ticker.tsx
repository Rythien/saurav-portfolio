import { gsap } from 'gsap'
import { useEffect, useRef, type ReactNode, type Ref } from 'react'
import { EASE, TICKER, prefersReducedMotion } from '../lib/motion'

type TickerProps = {
  items: ReactNode[]
  className?: string
  /** Optional hook for velocity-driven speed (footer ticker, A2). Returns a timeScale ≥ 1. */
  speed?: () => number
  /** Full plain-text version for screen readers (the moving track is aria-hidden). */
  label: string
  /** Resting speed; defaults to TICKER.pxPerSecond. */
  pxPerSecond?: number
  /** Draw the signal dot between items (default true). */
  separators?: boolean
  /** Classes for each item wrapper (spacing). */
  itemClassName?: string
}

/**
 * Continuous ticker at TICKER.pxPerSecond. Content is duplicated once and the
 * track moves by exactly one copy, so the loop is seamless.
 * Reduced motion: does not move; the first copy simply sits there, readable.
 */
export default function Ticker({
  items,
  className,
  speed,
  label,
  pxPerSecond = TICKER.pxPerSecond,
  separators = true,
  itemClassName = 'whitespace-nowrap px-5',
}: TickerProps) {
  const trackRef = useRef<HTMLDivElement>(null)
  const copyRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const track = trackRef.current
    const copy = copyRef.current
    if (!track || !copy || prefersReducedMotion()) return

    let tween: gsap.core.Tween | undefined
    const build = () => {
      tween?.kill()
      gsap.set(track, { x: 0 })
      const w = copy.offsetWidth
      tween = gsap.to(track, {
        x: -w,
        duration: w / pxPerSecond,
        ease: EASE.linear.gsap,
        repeat: -1,
      })
    }
    build()
    const ro = new ResizeObserver(build)
    ro.observe(copy)

    const tick = () => {
      if (tween && speed) tween.timeScale(speed())
    }
    if (speed) gsap.ticker.add(tick)
    return () => {
      ro.disconnect()
      if (speed) gsap.ticker.remove(tick)
      tween?.kill()
    }
  }, [speed, pxPerSecond])

  const row = (ref?: Ref<HTMLDivElement>, hidden?: boolean) => (
    <div ref={ref} aria-hidden={hidden || undefined} className="flex shrink-0 items-center">
      {/* each copy holds the list twice so one copy always outspans wide screens */}
      {[...items, ...items].map((it, i) => (
        <span key={i} className="flex shrink-0 items-center">
          <span className={itemClassName}>{it}</span>
          {separators && <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-signal" />}
        </span>
      ))}
    </div>
  )

  return (
    <div className={`overflow-clip ${className ?? ''}`}>
      {label && <p className="sr-only">{label}</p>}
      <div ref={trackRef} aria-hidden className="flex w-max will-change-transform">
        {row(copyRef)}
        {row(undefined, true)}
      </div>
    </div>
  )
}
