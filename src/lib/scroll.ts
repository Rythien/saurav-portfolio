import Lenis from 'lenis'
import { gsap } from 'gsap'
import { CustomEase } from 'gsap/CustomEase'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { DUR, EASE, prefersReducedMotion } from './motion'
import { updateDrift } from './parallax'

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
    lenis.scrollTo(target, {
      // If layout moved under the scroll (late image, font swap), finish with one short correction.
      onComplete: () => {
        if (typeof target === 'number') return
        const el = document.querySelector(target)
        if (!el) return
        const want = parseFloat(getComputedStyle(el).scrollMarginTop) || 0
        const off = el.getBoundingClientRect().top - want
        const atEdge = lenis.scroll <= 0 || lenis.scroll >= lenis.limit
        if (Math.abs(off) > 2 && !atEdge) lenis.scrollTo(target, { duration: DUR.quick })
      },
    })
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

  // dev-only handles for the check scripts, in both motion modes
  if (import.meta.env.DEV) Object.assign(window, { __gsap: gsap, __ST: ScrollTrigger })

  // Late layout (web fonts, the hero's final size, lazy images) moves every trigger after it is
  // created. Re-measure, debounced, whenever the page height changes and once fonts are ready,
  // in BOTH motion modes: without this, reduced motion kept stale positions (Edge measured them
  // ~270 px late, so a statement never revealed). Never mid-scroll: refresh restores the position
  // through scrollerProxy, which would cut a running Lenis animation short.
  let busy = () => false
  const refresh = gsap
    .delayedCall(DUR.quick, () => {
      if (busy()) refresh.restart(true)
      else ScrollTrigger.refresh()
    })
    .pause()
  const ro = new ResizeObserver(() => refresh.restart(true))
  ro.observe(document.body)
  document.fonts?.ready.then(() => refresh.restart(true))

  if (prefersReducedMotion()) {
    return () => {
      document.removeEventListener('click', onClick)
      ro.disconnect()
      refresh.kill()
    }
  }

  const lenis = new Lenis({
    duration: DUR.grand,
    easing: EASE.scroll.fn,
    autoRaf: false,
  })
  scrollState.lenis = lenis
  // Dev-only handle so scripts/click-check.cjs can restore scroll positions deterministically.
  if (import.meta.env.DEV) Object.assign(window, { __lenis: lenis })

  const root = document.documentElement
  ScrollTrigger.scrollerProxy(root, {
    scrollTop(value?: number) {
      if (value !== undefined) lenis.scrollTo(value, { immediate: true })
      return lenis.scroll
    },
    getBoundingClientRect() {
      return { top: 0, left: 0, width: window.innerWidth, height: window.innerHeight }
    },
    // Lenis scrolls the real document, so pinned elements can use position: fixed.
    pinType: 'fixed',
  })
  ScrollTrigger.defaults({ scroller: root })

  const onScroll = () => {
    ScrollTrigger.update()
    scrollState.velocity = lenis.velocity
    listeners.forEach((fn) => fn(lenis.velocity))
  }
  lenis.on('scroll', onScroll)

  // One loop: GSAP's ticker drives Lenis, Lenis drives ScrollTrigger; the photo drift (Plate, Chip)
  // reads the scroll Lenis just set, in the same callback.
  const tick = (time: number) => {
    lenis.raf(time * 1000)
    updateDrift()
  }
  gsap.ticker.add(tick)
  gsap.ticker.lagSmoothing(0)

  busy = () => !!lenis.isScrolling

  return () => {
    document.removeEventListener('click', onClick)
    gsap.ticker.remove(tick)
    ro.disconnect()
    refresh.kill()
    lenis.off('scroll', onScroll)
    lenis.destroy()
    scrollState.lenis = null
    scrollState.velocity = 0
  }
}
