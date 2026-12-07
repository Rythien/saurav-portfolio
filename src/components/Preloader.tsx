import { gsap } from 'gsap'
import { useLayoutEffect, useRef, useState } from 'react'
import { liftIntro } from '../lib/intro'
import { DUR, EASE, PRELOADER, ms, prefersReducedMotion } from '../lib/motion'
import { FULL_NAME } from '../profile'

function seenThisSession() {
  try {
    return sessionStorage.getItem(PRELOADER.storageKey) === '1'
  } catch {
    return false
  }
}
function markSeen() {
  try {
    sessionStorage.setItem(PRELOADER.storageKey, '1')
  } catch {
    /* storage blocked: the veil just shows again next load */
  }
}

/**
 * Preloader as a VEIL, not a gate.
 *  - The page is already rendered underneath; nothing waits on an asset.
 *  - A fixed PRELOADER.total timeline: mono counter 000→100, then the veil lifts.
 *  - The hero reveal is released at PRELOADER.revealAt, while the veil is still
 *    moving, so the page arrives already in motion.
 *  - Hard cap PRELOADER.cap: a timer removes the veil whatever the timeline is doing
 *    (e.g. rAF throttled in a background tab).
 *  - First visit per session only. Never takes pointer events.
 *  - Reduced motion: a short plain fade.
 */
export default function Preloader() {
  const [show, setShow] = useState(() => !seenThisSession())
  const veilRef = useRef<HTMLDivElement>(null)
  const countRef = useRef<HTMLSpanElement>(null)
  const barRef = useRef<HTMLSpanElement>(null)

  useLayoutEffect(() => {
    if (!show) {
      liftIntro()
      return
    }
    markSeen()
    const veil = veilRef.current!
    const finish = () => {
      liftIntro()
      setShow(false)
    }
    const cap = window.setTimeout(finish, ms(PRELOADER.cap))

    let tl: gsap.core.Timeline
    if (prefersReducedMotion()) {
      tl = gsap
        .timeline({ onComplete: finish })
        .call(liftIntro, [], 0)
        .to(veil, { opacity: 0, duration: DUR.quick, ease: EASE.state.gsap }, PRELOADER.total - DUR.quick)
    } else {
      const counter = { v: 0 }
      tl = gsap
        .timeline({ onComplete: finish })
        .to(
          counter,
          {
            v: 100,
            duration: PRELOADER.count,
            ease: EASE.state.gsap,
            onUpdate: () => {
              if (countRef.current) countRef.current.textContent = String(Math.round(counter.v)).padStart(3, '0')
            },
          },
          0,
        )
        .fromTo(barRef.current, { scaleX: 0 }, { scaleX: 1, duration: PRELOADER.count, ease: EASE.state.gsap }, 0)
        .to(veil, { yPercent: -100, duration: PRELOADER.lift, ease: EASE.state.gsap }, PRELOADER.count)
        .call(liftIntro, [], PRELOADER.revealAt)
    }
    return () => {
      window.clearTimeout(cap)
      tl.kill()
    }
  }, [show])

  if (!show) return null
  return (
    <div
      ref={veilRef}
      aria-hidden
      className="pointer-events-none fixed inset-0 z-veil flex flex-col justify-between bg-ink p-5 text-paper md:p-10"
    >
      <span className="label">{FULL_NAME}</span>
      <div className="flex items-end justify-between gap-6">
        <span className="label">Signal check</span>
        <span ref={countRef} className="font-mono text-display-m font-medium tabular-nums">
          000
        </span>
      </div>
      <span ref={barRef} className="absolute inset-x-0 bottom-0 h-1 origin-left bg-signal" />
    </div>
  )
}
