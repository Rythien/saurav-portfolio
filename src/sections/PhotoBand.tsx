import type { CSSProperties } from 'react'
import Ticker from '../components/Ticker'
import { ChipPicture } from '../components/Chip'
import { MARQUEE_IMAGES } from '../data'
import { PHOTO, TICKER } from '../lib/motion'

/** The band tile's width: a chip's (components/Chip.tsx), the middle of PHOTO.chip.width, doubled below 1024. */
const TILE = (PHOTO.chip.width[0] + PHOTO.chip.width[1]) / 2
const tileVars = { '--tile-sm': `${TILE * PHOTO.chip.stackedScale * 100}vw`, '--tile-lg': `${TILE * 100}vw` } as CSSProperties

/**
 * Photo band: a breath between sections. Photographs only — no words, no captions,
 * nothing on top of them. A slow constant drift (TICKER.photoPxPerSecond, about a third
 * of the text tickers), not tied to scroll. Reduced motion: a static row.
 *
 * Each tile is a CHIP: square, in the same mount (3 px border, 5 px gap: .mount), at chip size
 * (17.5vw from 1024, 35vw below). One kind of object, one treatment. Fixed tile sizes, so images
 * loading never change the band's height or the loop width.
 */
export default function PhotoBand() {
  return (
    <section aria-hidden className="bg-paper py-10 md:py-16" style={tileVars}>
      <Ticker
        label=""
        pxPerSecond={TICKER.photoPxPerSecond}
        separators={false}
        itemClassName="px-2 md:px-2.5"
        items={MARQUEE_IMAGES.map((photo, i) => (
          <div key={`${i}-${photo.src}`} data-band-chip="" className="mount aspect-square w-[var(--tile-sm)] lg:w-[var(--tile-lg)]">
            <ChipPicture photo={photo} />
          </div>
        ))}
      />
    </section>
  )
}
