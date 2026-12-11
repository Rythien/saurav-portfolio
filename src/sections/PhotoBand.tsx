import Ticker from '../components/Ticker'
import { MARQUEE_IMAGES } from '../data'
import { TICKER } from '../lib/motion'

/**
 * Photo band: a breath between sections. Photographs only — no words, no captions,
 * nothing on top of them. A slow constant drift (TICKER.photoPxPerSecond, about a third
 * of the text tickers), not tied to scroll. Reduced motion: a static row.
 * Fixed tile sizes, so images loading never change the band's height or the loop width.
 */
export default function PhotoBand() {
  return (
    <section aria-hidden className="bg-paper py-10 md:py-16">
      <Ticker
        label=""
        pxPerSecond={TICKER.photoPxPerSecond}
        separators={false}
        itemClassName="px-2 md:px-2.5"
        items={MARQUEE_IMAGES.map((src, i) => (
          <img
            key={`${i}-${src}`}
            src={src}
            alt=""
            loading="lazy"
            draggable={false}
            className="h-56 w-44 rounded-2xl object-cover md:h-80 md:w-64"
          />
        ))}
      />
    </section>
  )
}
