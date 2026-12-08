import { useCallback, useRef, useState } from 'react'
import ChapterMenu from './ChapterMenu'
import { PressLink, SwapLabel } from './Pressable'
import Magnet from './Magnet'
import { PROFILE } from '../profile'

/**
 * Fixed chrome, solid (no translucency or backdrop blur: Firefox rendered the page through a
 * translucent header, and a backdrop-filter also traps fixed children). Its own stacking context
 * (fixed + z-chrome + isolate) above the page; height is
 * --header-h, which every anchored section offsets by (+48px). Takes the tokens of the surface
 * under it via <html data-surface> (lib/wipe.ts), never a statement-only one.
 *
 * The MASTHEAD: his name (mono, letterspaced) · Instagram · LinkedIn · Menu. The chapter menu
 * (stage e) replaces the old Work/About/Services links. No Contact button while PROFILE.email is
 * empty: it fell back to LinkedIn, which is already here. Below sm only name · Menu fit; the
 * hero's night column carries the two links there.
 */
export default function Header() {
  const [open, setOpen] = useState(false)
  const btn = useRef<HTMLButtonElement>(null)
  const close = useCallback(() => setOpen(false), [])
  const focusButton = useCallback(() => btn.current?.focus({ preventScroll: true }), [])

  return (
    <header className="fixed inset-x-0 top-0 isolate z-chrome h-header border-b border-rule bg-paper">
      {/* on the CHROME RAIL at both ends (with the spine and the wordmark), not the content margin */}
      <div className="flex h-full items-center justify-between gap-6 px-rail">
        <PressLink
          href="#home"
          cursor="Top"
          aria-label={`${PROFILE.firstName} ${PROFILE.lastName}, back to top`}
          className="-ml-1 rounded-full p-1"
          visualClassName="items-center"
          magnetic={false}
          onClick={close}
        >
          <span className="label tracking-masthead text-ink">
            {PROFILE.firstName} {PROFILE.lastName}
          </span>
        </PressLink>

        <div className="flex items-center gap-3">
          <nav aria-label="Elsewhere" className="label hidden items-center gap-3 text-ink sm:flex">
            <a
              href={PROFILE.socials.instagram}
              target="_blank"
              rel="noreferrer"
              className="underline-offset-4 hover:underline focus-visible:underline"
            >
              Instagram
            </a>
            <span aria-hidden>·</span>
            <a
              href={PROFILE.socials.linkedin}
              target="_blank"
              rel="noreferrer"
              className="underline-offset-4 hover:underline focus-visible:underline"
            >
              LinkedIn
            </a>
            <span aria-hidden>·</span>
          </nav>

          <button
            ref={btn}
            type="button"
            data-expect="menu"
            data-cursor={open ? 'Close' : 'Chapters'}
            aria-expanded={open}
            aria-controls="chapter-menu"
            onClick={() => setOpen((o) => !o)}
            className="group relative isolate -mx-3 rounded-full px-3 py-2"
          >
            <Magnet className="label label-flush-r text-ink">
              <SwapLabel>{open ? 'Close' : 'Menu'}</SwapLabel>
            </Magnet>
            <span aria-hidden className="hit" />
          </button>
        </div>
      </div>
      <ChapterMenu open={open} onClose={close} returnFocus={focusButton} />
    </header>
  )
}
