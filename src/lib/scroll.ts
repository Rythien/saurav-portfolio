import Lenis from 'lenis'
import { gsap } from 'gsap'
import { CustomEase } from 'gsap/CustomEase'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { DUR, EASE, prefersReducedMotion } from './motion'

gsap.registerPlugin(ScrollTrigger, CustomEase)

// Register the scroll curve under its token name so GSAP tweens can say `ease: EASE.scroll.gsap`.
{
  const [x1, y1, x2, y2] = EASE.scroll.bezier
  CustomEase.create(EASE.scroll.gsap, `M0,0 C${x1},${y1} ${x2},${y2} 1,1`)
}

/**
 * Scroll state shared by velocity-driven effects (global skew, footer ticker).
 * `velocity` is px per frame from Lenis, 0 under reduced motion.
 */
export const scrollState = {
  velocity: 0,
  lenis: null as Lenis | null,
}

type Listener = (velocity: number) => void
const listeners = new Set<Listener>()
export function onScrollVelocity(fn: Listener) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

/**
 * Smooth-scroll to a selector or y position (falls back to native under reduced motion).
 * The resting offset (header + 48px) comes from CSS scroll-margin-top alone: Lenis
 * honours it, and so does native scrollIntoView. Never add a second offset here.
 */
export function scrollToTarget(target: string | number) {
  const lenis = scrollState.lenis
  if (lenis) {
    lenis.scrollTo(target)
    return
  }
  if (typeof target === 'number') window.scrollTo({ top: target })
  else document.querySelector(target)?.scrollIntoView() // honours scroll-margin-top
}

/**
 * Starts Lenis and wires it to ScrollTrigger through scrollerProxy, so both run in
 * GSAP's single ticker loop. Returns a cleanup function.
 */
export function initScroll() {
  // In-page anchors: smooth under Lenis, native (scroll-margin-top) otherwise.
  const onClick = (e: MouseEvent) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    const a = (e.target as Element | null)?.closest?.('a[href^="#"]') as HTMLAnchorElement | null
    if (!a) return
    const hash = a.getAttribute('href')!
    if (hash.length < 2) return
    const el = document.querySelector(hash)
    if (!el) return
    e.preventDefault()
    history.pushState(null, '', hash)
    scrollToTarget(hash)
  }
  document.addEventListener('click', onClick)

  if (prefersReducedMotion()) {
    return () => document.removeEventListener('click', onClick)
  }

  const lenis = new Lenis({
    duration: DUR.grand,
    easing: EASE.scroll.fn,
    autoRaf: false,
  })
  scrollState.lenis = lenis
  // Dev-only handle so scripts/click-check.cjs can restore scroll positions deterministically.
  if (import.meta.env.DEV) (window as unknown as { __lenis?: Lenis }).__lenis = lenis

  const root = document.documentElement
  ScrollTrigger.scrollerProxy(root, {
    scrollTop(value?: number) {
      if (value !== undefined) lenis.scrollTo(value, { immediate: true })
      return lenis.scroll
    },
    getBoundingClientRect() {
      return { top: 0, left: 0, width: window.innerWidth, height: window.innerHeight }
    },
  })
  ScrollTrigger.defaults({ scroller: root })

  const onScroll = () => {
    ScrollTrigger.update()
    scrollState.velocity = lenis.velocity
    listeners.forEach((fn) => fn(lenis.velocity))
  }
  lenis.on('scroll', onScroll)

  // One loop: GSAP's ticker drives Lenis, Lenis drives ScrollTrigger.
  const tick = (time: number) => lenis.raf(time * 1000)
  gsap.ticker.add(tick)
  gsap.ticker.lagSmoothing(0)
  ScrollTrigger.refresh()

  return () => {
    document.removeEventListener('click', onClick)
    gsap.ticker.remove(tick)
    lenis.off('scroll', onScroll)
    lenis.destroy()
    scrollState.lenis = null
    scrollState.velocity = 0
  }
}
