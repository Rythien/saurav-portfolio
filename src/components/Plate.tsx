import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { PHOTO } from '../lib/motion'
import { useDrift } from '../lib/useDrift'
import type { Photo } from '../photos'

/**
 * A PLATE: one large photo behind a chapter's statement, at most one per chapter.
 *
 * 46% of the viewport width (PHOTO.plate.width, measured from the reference), in the source's own
 * orientation, at ONE size throughout: no scale. It moves at 0.9× scroll, so the statement's display type
 * overtakes it (lib/parallax.ts). Translation only: no scale, fade, blur, scrim or shadow.
 *
 * WHERE IT SITS: beside its statement, never crossing it. Every placement where the type crossed a plate,
 * even at its outer fifth, failed the rendered-pixel grade (scripts/check-contrast-dom.cjs: 3:1 against
 * EVERY pixel under every glyph, over the whole drift): the type overtakes the plate by ~180 px, so even
 * an edge crossing sweeps a tall strip of the photo, and none of these photos has a strip that is all
 * light under black type or all dark under the white accent. So, measured from the statement's lines:
 *   beside: right-aligned in the column, a gap clear of the longest line, when the column holds it;
 *   below:  otherwise (and always below md), right-aligned, under the statement by the drift's worst
 *           approach, (1/0.9 − 1) × (half a viewport + half the plate), so the two never touch.
 * The plate still moves at 0.9×, so the type visibly outruns it: alongside, not over it.
 *
 * Body copy and section headings never overlap media: the plate is in a row of its own, below any
 * heading. The row pads itself to hold the plate (and its drift), so the layer never clips it.
 */
const MARGIN = 32 // px kept between the plate and its row's edges, inside the layer's own padding
const GAP = 32 // px between the statement's longest line and a plate beside it

export default function PlateRow({ plate: photo, children }: { plate: Photo; children: ReactNode }) {
  const { wrap, el } = useDrift(PHOTO.plate.rate)
  const row = useRef<HTMLDivElement>(null)
  const text = useRef<HTMLDivElement>(null)

  useLayoutEffect(() => {
    const r = row.current!
    const t = text.current!
    const w = wrap.current!
    let last = ''
    const layout = () => {
      const aspect = parseFloat(r.dataset.aspect!) // h / w of the source (data-*, so a search can swap photos live)
      const vw = document.documentElement.clientWidth
      // one boundary with the section heads' two columns: 1024. Below it the plate is 80vw, stacked under the
      // statement (at 46vw a phone plate is chip-sized, and there is no room beside the type)
      const wide = matchMedia('(min-width: 1024px)').matches
      const pad = matchMedia('(min-width: 1280px)').matches ? 56 : matchMedia('(min-width: 768px)').matches ? 40 : 20
      const pw = Math.round((wide ? PHOTO.plate.width : PHOTO.plate.widthStacked) * vw)
      const ph = Math.round(pw * aspect)
      const rr = r.getBoundingClientRect()
      // the statement's line boxes at REST: the word masks (components/Statement.tsx), never the rising words
      const masks = [...t.querySelectorAll('[data-word]')].map((m) => m.parentElement!.getBoundingClientRect())
      const boxes = masks.length ? masks : [t.getBoundingClientRect()]
      const pt = parseFloat(t.style.paddingTop) || 0
      const textTop = Math.min(...boxes.map((b) => b.top)) - rr.top - pt
      const textBottom = Math.max(...boxes.map((b) => b.bottom)) - rr.top - pt
      const textRight = Math.max(...boxes.map((b) => b.right)) - rr.left
      const colRight = Math.min(rr.width, (rr.width + 1440) / 2) - pad
      const left = colRight - pw
      // beside when the column holds it with a clear gap; otherwise under the statement, clear of the drift
      const approach = Math.ceil((1 / PHOTO.plate.rate - 1) * (innerHeight / 2 + ph / 2)) + 16
      const top = wide && textRight + GAP <= left ? (textTop + textBottom) / 2 - ph / 2 : textBottom + approach
      // the text block's own content height (without the padding this function sets)
      const content = t.offsetHeight - pt - (parseFloat(t.style.paddingBottom) || 0)
      const padTop = Math.max(0, MARGIN - top)
      const padBottom = Math.max(0, top + ph + MARGIN - content)
      const key = [left, top, pw, ph, padTop, padBottom].map(Math.round).join()
      if (key === last) return
      last = key
      t.style.paddingTop = `${Math.round(padTop)}px`
      t.style.paddingBottom = `${Math.round(padBottom)}px`
      Object.assign(w.style, { left: `${Math.round(left)}px`, top: `${Math.round(top + padTop)}px`, width: `${pw}px`, height: `${ph}px` })
    }
    layout()
    const ro = new ResizeObserver(layout)
    ro.observe(r)
    addEventListener('resize', layout)
    document.fonts?.ready.then(layout)
    return () => {
      ro.disconnect()
      removeEventListener('resize', layout)
    }
  }, [wrap])

  return (
    <div ref={row} data-aspect={photo.h / photo.w} className="relative">
      <div ref={wrap} aria-hidden={photo.alt ? undefined : true} className="pointer-events-none absolute">
        <div ref={el} data-plate="" className="h-full w-full">
          <img src={photo.src} alt={photo.alt} width={photo.w} height={photo.h} loading="lazy" decoding="async" draggable={false} className="block h-full w-full object-cover" />
        </div>
      </div>
      {/* the statement, in front */}
      <div ref={text} className="relative z-[1] w-full">
        {children}
      </div>
    </div>
  )
}
