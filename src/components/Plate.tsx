import type { CSSProperties, ReactNode } from 'react'
import { PHOTO } from '../lib/motion'
import { useDrift } from '../lib/useDrift'
import type { Photo } from '../photos'

/**
 * A PLATE: one large photo behind a chapter's statement, at most one per chapter.
 *
 * About 40% of the viewport width (55% below md), in the source's own orientation. As it approaches
 * it scales 0.85 → 1, reaching 1 as its centre reaches the viewport's centre; it moves at 0.9×
 * scroll, so the statement's display type overtakes it (PHOTO.plate, lib/parallax.ts). Scale only:
 * no fade, no blur.
 *
 * It sits BEHIND the statement and the type crosses it. That is allowed here only because the type
 * is display size. Body copy and section headings never overlap media: a plate goes in a row of
 * its own, below any heading, and its row reserves its height (plus room for its drift) so it
 * never reaches the heading above or the layer's edges, which clip it.
 *
 * Placed from the page column's right edge (the column centres at max-w-page, 1440), inset by --plate-in
 * (14vw from md up) so the statement's last words cross its left part: the overtake only reads where
 * type and photo overlap. Below md the column is the screen; the plate sits at its right edge.
 */
export default function PlateRow({ plate, children }: { plate: Photo; children: ReactNode }) {
  const { wrap, el } = useDrift(PHOTO.plate.rate, PHOTO.plate.scaleFrom)
  const ratio = plate.h / plate.w
  return (
    <div
      className="relative flex min-h-[calc(var(--plate-h)+4rem)] items-center [--pad:1.25rem] [--plate-in:0px] [--plate-w:55vw] md:[--pad:2.5rem] md:[--plate-in:14vw] md:[--plate-w:min(40vw,720px)] xl:[--pad:3.5rem]"
      style={{ '--plate-h': `calc(var(--plate-w) * ${ratio})` } as CSSProperties}
    >
      <div
        ref={wrap}
        aria-hidden={plate.alt ? undefined : true}
        className="pointer-events-none absolute top-1/2 -mt-[calc(var(--plate-h)/2)] w-[var(--plate-w)]"
        style={{ right: 'calc(max(var(--pad), calc((100% - 1440px) / 2 + var(--pad))) + var(--plate-in))', aspectRatio: `${plate.w} / ${plate.h}` }}
      >
        <div ref={el} data-plate="" className="h-full w-full">
          <img src={plate.src} alt={plate.alt} width={plate.w} height={plate.h} loading="lazy" decoding="async" draggable={false} className="block h-full w-full object-cover" />
        </div>
      </div>
      {/* the statement, in front */}
      <div className="relative z-[1] w-full">{children}</div>
    </div>
  )
}
