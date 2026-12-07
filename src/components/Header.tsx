import { useCallback, useRef, useState } from 'react'
import ChapterMenu from './ChapterMenu'
import ContactButton from './ContactButton'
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
 * Brand · MENU · Contact. The chapter menu (stage e) replaces the old Work/About/Services links.
 */
export default function Header() {
  const [open, setOpen] = useState(false)
  const btn = useRef<HTMLButtonElement>(null)
  const close = useCallback(() => setOpen(false), [])
  const focusButton = useCallback(() => btn.current?.focus({ preventScroll: true }), [])

  return (
    <header className="fixed inset-x-0 top-0 isolate z-chrome h-header border-b border-rule bg-paper">
      <div className="page-pad mx-auto flex h-full max-w-page items-center justify-between gap-6">
        <PressLink
          href="#home"
          cursor="Top"
          aria-label={`${PROFILE.firstName} ${PROFILE.lastName}, back to top`}
          className="-ml-1 rounded-full p-1"
          visualClassName="items-center gap-3"
          magnetic={false}
          onClick={close}
        >
          <img src={PROFILE.avatar} alt="" width={36} height={36} className="h-9 w-9 rounded-full object-cover" />
          <span className="font-display text-base font-extrabold uppercase stretch-wide tracking-tight text-ink">
            {PROFILE.firstName}
            <span className="hidden sm:inline"> {PROFILE.lastName}</span>
          </span>
        </PressLink>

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
          <Magnet className="label text-ink">
            <SwapLabel>{open ? 'Close' : 'Menu'}</SwapLabel>
          </Magnet>
          <span aria-hidden className="hit" />
        </button>

        <ContactButton />
      </div>
      <ChapterMenu open={open} onClose={close} returnFocus={focusButton} />
    </header>
  )
}
