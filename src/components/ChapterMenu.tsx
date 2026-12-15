import { gsap } from 'gsap'
import { useEffect, useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { CHAPTERS } from '../lib/chapters'
import { DUR, EASE, STAGGER, prefersReducedMotion } from '../lib/motion'
import { scrollState } from '../lib/scroll'
import { useCurrentChapter } from '../lib/spine'
import { applyChromeSurface } from '../lib/wipe'

const setInert = (on: boolean) =>
  document.querySelectorAll<HTMLElement>('main, footer').forEach((el) => (on ? el.setAttribute('inert', '') : el.removeAttribute('inert')))

/**
 * The chapter menu: a full-screen dialog under the header bar, in the chrome's current surface
 * (the colour of the chapter it was opened from; never a statement-only surface). Lists the four
 * chapters with anchors; the current one carries aria-current. The anchors' resting offset is
 * the existing scroll-margin-top (header + 48px); nothing here adds another.
 *
 * Focus goes to the current chapter on open; Escape closes and returns focus to MENU. While open
 * the page behind is inert and Lenis is stopped. A chapter link closes the menu first, then
 * the document-level anchor handler (lib/scroll.ts) scrolls.
 */
export default function ChapterMenu({ open, onClose, returnFocus }: { open: boolean; onClose: () => void; returnFocus: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const ch = useCurrentChapter()

  useLayoutEffect(() => {
    if (!open) return
    setInert(true)
    scrollState.lenis?.stop()
    const el = ref.current!
    applyChromeSurface(el) // the chrome's surface at the moment it opens (portalled: <html> no longer carries it)
    el.querySelector<HTMLElement>('[aria-current="true"]')?.focus({ preventScroll: true })
    const ctx = gsap.context(() => {
      if (prefersReducedMotion()) gsap.from(el, { opacity: 0, duration: DUR.quick, ease: EASE.state.gsap })
      else gsap.from(el.querySelectorAll('[data-menu-item]'), { yPercent: 60, opacity: 0, duration: DUR.standard, ease: EASE.enter.gsap, stagger: STAGGER.standard })
    }, el)
    return () => {
      ctx.revert()
      setInert(false)
      scrollState.lenis?.start()
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
        returnFocus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose, returnFocus])

  if (!open) return null
  // portalled to <body>: the menu must never depend on the header's containing block for fixed
  // descendants (a backdrop-filter there once squashed it into the 72 px header box)
  return createPortal(
    <div
      ref={ref}
      id="chapter-menu"
      role="dialog"
      aria-modal="true"
      aria-label="Chapters"
      data-chrome-surface=""
      className="fixed inset-x-0 bottom-0 top-header z-[99] overflow-y-auto bg-paper text-ink"
    >
      <nav aria-label="Chapters" className="page-pad mx-auto flex min-h-full max-w-page flex-col justify-center py-10">
        <ol className="flex flex-col gap-4 md:gap-6">
          {CHAPTERS.map((c, i) => {
            const now = i === ch
            return (
              <li key={c.n} data-menu-item>
                <a
                  href={c.anchor}
                  aria-current={now ? 'true' : undefined}
                  onClick={() => {
                    // resume scrolling HERE, before the document-level anchor handler (lib/scroll.ts) runs:
                    // React's unmount cleanup does it too, but in Firefox (touch) it ran after the anchor
                    // handler, so Lenis was still stopped and dropped the scroll
                    setInert(false)
                    scrollState.lenis?.start()
                    onClose()
                  }}
                  className="group relative inline-flex items-baseline gap-4 md:gap-8"
                >
                  <span className="visual label tabular-nums text-ink">{c.n}</span>
                  <span className="visual chapter-title text-chapter transition-colors duration-quick ease-state group-hover:text-signal group-focus-visible:text-signal">
                    {c.name}
                  </span>
                  {now && <span className="visual label text-ink">Now</span>}
                  <span aria-hidden className="hit" />
                </a>
              </li>
            )
          })}
        </ol>
      </nav>
    </div>,
    document.body,
  )
}
