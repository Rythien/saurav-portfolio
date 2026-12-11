import type { CSSProperties } from 'react'
import { PHOTO } from '../lib/motion'
import { useDrift } from '../lib/useDrift'
import type { Photo } from '../photos'

/**
 * A CHIP: a small photo in a mount, in a chapter's margin. 2–4 per chapter, never in the text column.
 *
 * 180–260 px. A 2 px border in the surface's ink with a visible gap before the image, like a slide
 * mount. It drifts at 0.75× scroll (PHOTO.chip, lib/parallax.ts), so it visibly lags the page.
 * Square crops from the centre (or from `crop`, for a source with baked-in borders).
 *
 * Signal red: no chip uses it. The brief allows at most one; none is spent here (see the report).
 */
export type ChipSpec = {
  photo: Photo
  /** Outer size, CSS px (180–260). */
  size: number
  /** Left edge as a fraction of the page column's width (0 = its left edge, 1 = its right edge). */
  x: number
  /** Top edge as a fraction of the layer's height. */
  y: number
}

/** The cropped image: the `crop` region scaled to cover the square, centred. */
function cropStyle(p: Photo): CSSProperties | undefined {
  if (!p.crop) return undefined
  const [cx, cy, cw, ch] = p.crop
  const k = 1 / Math.min(cw, ch) // source px → fraction of the square
  return {
    position: 'absolute',
    maxWidth: 'none',
    width: `${p.w * k * 100}%`,
    height: `${p.h * k * 100}%`,
    left: `${(0.5 - (cx + cw / 2) * k) * 100}%`,
    top: `${(0.5 - (cy + ch / 2) * k) * 100}%`,
  }
}

function Chip({ photo, size, x, y }: ChipSpec) {
  const { wrap, el } = useDrift(PHOTO.chip.rate)
  return (
    <div ref={wrap} className="absolute" style={{ width: size, height: size, left: `calc(${x} * (100% - ${size}px))`, top: `${y * 100}%` }}>
      <div ref={el} data-chip="" className="h-full w-full border-2 border-ink p-[5px]">
        <div className="relative h-full w-full overflow-hidden">
          <img
            src={photo.src}
            alt={photo.alt}
            width={photo.w}
            height={photo.h}
            loading="lazy"
            decoding="async"
            draggable={false}
            className={photo.crop ? '' : 'block h-full w-full object-cover'}
            style={cropStyle(photo)}
          />
        </div>
      </div>
    </div>
  )
}

/**
 * A layer's chips, laid over its body and aligned to the page column (max-w-page, page-pad, clear of
 * the right gutter that holds the wordmark). xl and up only: below xl the column has no margin a chip
 * could sit in without entering the text, and at 390 there is one column, edge to edge.
 * All decorative (alt ''), so the whole set is hidden from assistive tech. z-[1]: above the layer's
 * positioned sections (Contact is one), which would otherwise paint over it. Chips never overlap
 * content (scripts/check-photos.cjs), so stacking above it costs nothing.
 */
export function Chips({ chips }: { chips: ChipSpec[] }) {
  const decorative = chips.every((c) => !c.photo.alt)
  return (
    <div aria-hidden={decorative || undefined} className="pointer-events-none absolute inset-y-0 left-0 right-[var(--gutter-r)] z-[1] hidden xl:block">
      <div className="page-pad relative mx-auto h-full max-w-page">
        <div className="relative h-full">
          {chips.map((c) => (
            <Chip key={`${c.photo.src}-${c.x}-${c.y}`} {...c} />
          ))}
        </div>
      </div>
    </div>
  )
}
