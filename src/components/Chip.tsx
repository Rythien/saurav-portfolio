import { useLayoutEffect, useRef, type CSSProperties } from 'react'
import { PHOTO } from '../lib/motion'
import { useDrift } from '../lib/useDrift'
import type { Photo } from '../photos'

/**
 * A CHIP: a framed thumbnail in a coloured MOUNT. The dominant photo class (the plate, one per chapter, is
 * the exception): 15-20% of the viewport wide (PHOTO.chip.width, measured from the reference), 30-40%
 * below 1024. The mount is what makes it read as a deliberate object, not a stray image: a 3 px border in
 * a colour that contrasts the surface, a visible gap, then the photo (.mount, index.css: ink on paper,
 * paper on black and red; signal at most once on the page, and currently unused).
 *
 * Chips live in ROWS of their own (ChipRow), in the flow between blocks: they take real layout space, so
 * they never cover text. Each drifts at 0.75× scroll (lib/parallax.ts), so it visibly lags the page; the
 * row pads itself to hold that drift (see ChipRow). Square crops from the centre (or from `crop`).
 */
export type ChipSpec = {
  photo: Photo
  /** Width as a fraction of the viewport, inside PHOTO.chip.width (0.15-0.2). */
  size: number
  /** Left edge as a fraction of the page column's free width (0 = flush left, 1 = flush right). */
  x: number
  /** Top edge, as a fraction of the row's largest chip: the stagger. */
  y: number
}

/** A chip's outer size in CSS px at the current viewport. */
export function chipPx(size: number) {
  const vw = document.documentElement.clientWidth
  return Math.round(size * vw * (matchMedia('(min-width: 1024px)').matches ? 1 : PHOTO.chip.stackedScale))
}

/** The CSS width of a static mounted figure of vw fraction `size` (Education): the chip's size rule. */
export const mountWidth = (size: number) => `${size * PHOTO.chip.stackedScale * 100}vw`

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

/** The chip's picture: a square crop inside its mount's gap. Shared with the band tiles (sections/PhotoBand.tsx). */
export function ChipPicture({ photo }: { photo: Photo }) {
  return (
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
  )
}

function Chip({ photo }: { photo: Photo }) {
  const { wrap, el } = useDrift(PHOTO.chip.rate)
  return (
    <div ref={wrap} data-chip-slot="" className="absolute">
      <div ref={el} data-chip="" className="mount h-full w-full">
        <ChipPicture photo={photo} />
      </div>
    </div>
  )
}

const GAP = 16 // px kept between a chip at its furthest drift and the blocks around the row

/** The vertical blank a neighbouring block already gives the row: its padding on the row's side. */
function blank(el: Element | null, side: 'Top' | 'Bottom') {
  return el ? parseFloat(getComputedStyle(el)[`padding${side}`]) || 0 : 0
}

/**
 * A row of chips in the page column, in the flow. Each chip is placed at x (across the column's free width)
 * and staggered by y; the row is as tall as its chips, plus whatever their drift needs beyond the blank the
 * blocks above and below already give it: a chip at 0.75× peaks at (1/0.75 − 1) × (half a viewport + half
 * its size) from rest, ~200 px for 288 at 900 tall. scripts/check-photos.cjs sweeps the page and asserts
 * no chip ever touches text, media or chrome.
 */
export function ChipRow({ chips }: { chips: ChipSpec[] }) {
  const row = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const r = row.current!
    let last = ''
    const layout = () => {
      const slots = [...r.querySelectorAll<HTMLElement>('[data-chip-slot]')]
      const col = r.clientWidth
      const px = chips.map((c) => chipPx(c.size))
      const big = Math.max(...px)
      const tops = chips.map((c) => Math.round(c.y * big))
      const height = Math.max(...px.map((s, i) => tops[i] + s))
      const reach = (s: number) => Math.ceil((1 / PHOTO.chip.rate - 1) * (innerHeight / 2 + s / 2)) + GAP
      const above = Math.max(...px.map((s, i) => reach(s) - tops[i])) - blank(r.parentElement!.previousElementSibling, 'Bottom')
      const below = Math.max(...px.map((s, i) => reach(s) - (height - tops[i] - s))) - blank(r.parentElement!.nextElementSibling, 'Top')
      const key = [col, ...px, height, above, below].join()
      if (key === last) return
      last = key
      slots.forEach((el, i) => {
        Object.assign(el.style, {
          width: `${px[i]}px`,
          height: `${px[i]}px`,
          left: `${Math.round(chips[i].x * (col - px[i]))}px`,
          top: `${tops[i]}px`,
        })
      })
      r.style.height = `${height}px`
      // padding on the wrapper, not margins: a last row's margin would collapse out of the layer body, and the layer would clip the drift
      Object.assign(r.parentElement!.style, { paddingTop: `${Math.max(0, above)}px`, paddingBottom: `${Math.max(0, below)}px` })
    }
    layout()
    const ro = new ResizeObserver(layout)
    ro.observe(r)
    addEventListener('resize', layout)
    return () => {
      ro.disconnect()
      removeEventListener('resize', layout)
    }
  }, [chips])
  const decorative = chips.every((c) => !c.photo.alt)
  return (
    <div aria-hidden={decorative || undefined} className="pointer-events-none page-pad mx-auto max-w-page">
      <div ref={row} data-chip-row="" className="relative">
        {chips.map((c) => (
          <Chip key={`${c.photo.src}-${c.x}-${c.y}`} photo={c.photo} />
        ))}
      </div>
    </div>
  )
}
