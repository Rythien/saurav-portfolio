import { gsap } from 'gsap'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { liftIntro } from '../lib/intro'
import { CHAPTERS } from '../lib/chapters'
import { DUR, EASE, PRELOADER, STAGGER, ms, prefersReducedMotion } from '../lib/motion'
import { scrollState } from '../lib/scroll'
import { PROFILE } from '../profile'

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
    /* storage blocked: the gate just shows again next load */
  }
}

/** The page behind the gate: not focusable or clickable while the gate is up. */
const setPageInert = (on: boolean) =>
  document.querySelectorAll<HTMLElement>('main, header, footer').forEach((el) => (on ? el.setAttribute('inert', '') : el.removeAttribute('inert')))

/**
 * ENTER GATE (promoted from the preloader veil).
 *
 * His alias, the four chapter names, one ENTER. The page is already rendered underneath and
 * nothing waits on an asset. First visit per session only.
 *
 * It can never trap anyone:
 *  - ENTER is focused on arrival (keyboard-reachable without a single Tab);
 *  - Enter, Space, Escape, a click on ENTER, or any wheel/touch scroll attempt lifts it;
 *  - it lifts by itself after PRELOADER.autoLift seconds, on a plain timer, whatever the
 *    animation loop is doing.
 * Reduced motion: it appears and lifts as plain fades.
 */
export default function Preloader() {
  const [show, setShow] = useState(() => !seenThisSession())
  const veilRef = useRef<HTMLDivElement>(null)
  const enterRef = useRef<HTMLButtonElement>(null)
  const lifting = useRef(false)

  const lift = useCallback(() => {
    if (lifting.current) return
    lifting.current = true
    markSeen()
    setPageInert(false)
    scrollState.lenis?.start()
    const veil = veilRef.current
    const done = () => setShow(false)
    if (!veil) return done()
    liftIntro() // the hero reveal runs while the gate lifts
    if (prefersReducedMotion()) gsap.to(veil, { opacity: 0, duration: DUR.quick, ease: EASE.state.gsap, onComplete: done })
    else gsap.to(veil, { yPercent: -100, duration: DUR.standard, ease: EASE.state.gsap, onComplete: done })
    // the gate is never the thing holding the page: if the tween stalls, the timer removes it
    window.setTimeout(done, ms(DUR.standard + DUR.quick))
  }, [])

  // arrival: content rises in; ENTER focused; page behind made inert
  useLayoutEffect(() => {
    if (!show) {
      liftIntro()
      return
    }
    setPageInert(true)
    scrollState.lenis?.stop()
    enterRef.current?.focus({ preventScroll: true })
    const ctx = gsap.context(() => {
      const parts = veilRef.current!.querySelectorAll('[data-gate-part]')
      if (prefersReducedMotion()) gsap.from(parts, { opacity: 0, duration: DUR.standard, ease: EASE.state.gsap })
      else gsap.from(parts, { yPercent: 40, opacity: 0, duration: DUR.grand, ease: EASE.enter.gsap, stagger: STAGGER.standard })
    }, veilRef)
    return () => {
      ctx.revert()
      setPageInert(false)
    }
  }, [show])

  // ways out: keys, scroll attempts, and the hard timer
  useEffect(() => {
    if (!show) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        lift()
      }
    }
    const onScrollAttempt = () => lift()
    const cap = window.setTimeout(lift, ms(PRELOADER.autoLift))
    window.addEventListener('keydown', onKey)
    window.addEventListener('wheel', onScrollAttempt, { passive: true })
    window.addEventListener('touchmove', onScrollAttempt, { passive: true })
    return () => {
      window.clearTimeout(cap)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('wheel', onScrollAttempt)
      window.removeEventListener('touchmove', onScrollAttempt)
    }
  }, [show, lift])

  if (!show) return null
  return (
    <div
      ref={veilRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="gate-alias"
      data-surface="paper"
      className="fixed inset-0 z-veil flex flex-col justify-between overflow-hidden bg-ink p-5 text-paper md:p-10"
    >
      <p data-gate-part className="label">
        {PROFILE.firstName} {PROFILE.lastName}
      </p>

      <div className="flex flex-col gap-6 md:gap-10">
        <h1 id="gate-alias" data-gate-part className="chapter-title text-chapter-l">
          {PROFILE.alias}
        </h1>
        <ol data-gate-part className="grid gap-x-8 gap-y-2 sm:grid-cols-2 lg:grid-cols-4">
          {CHAPTERS.map((c) => (
            <li key={c.n} className="label flex gap-3">
              <span className="tabular-nums">{c.n}</span>
              <span>{c.name}</span>
            </li>
          ))}
        </ol>
      </div>

      <div data-gate-part className="flex justify-end">
        <button
          ref={enterRef}
          type="button"
          onClick={lift}
          className="group relative rounded-full focus-visible:outline-paper"
        >
          <span className="visual label inline-flex items-center gap-3 rounded-full bg-paper py-3 pl-7 pr-7 text-ink">
            Enter
          </span>
          <span aria-hidden className="hit" />
        </button>
      </div>
    </div>
  )
}
