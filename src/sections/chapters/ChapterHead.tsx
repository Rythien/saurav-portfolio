import { CHAPTERS, type ChapterIndex } from '../../lib/chapters'
import { inkL } from '../../lib/ink'

/**
 * A chapter's opener on the REST surface (paper): the number and name in the condensed chapter
 * register. Each chapter returns to paper here, after the previous chapter's red statement.
 * Its id is the chapter's anchor (lib/chapters.ts), which the menu, the ENTER gate and the
 * spine all read: the menu lands on the real start of the chapter.
 *
 * The id is on the HEADING, not the layer: an anchor rests at header + 48px, and a layer's wipe
 * completes only once its top reaches WIPE.startAt − WIPE.span (10%) of the viewport. The top
 * padding (112 / 160px) puts the layer top at or above 0 there, so a menu jump never lands mid-wipe.
 */
export default function ChapterHead({ index, id }: { index: ChapterIndex; id: string }) {
  const c = CHAPTERS[index]
  return (
    <div className="pt-28 md:pt-40">
      <div data-skew className="page-pad mx-auto max-w-page">
        <h2 id={id} data-anchor className="chapter-title text-chapter text-ink" {...inkL(c.n)}>
          <span className="tabular-nums">{c.n}</span> {c.name}
        </h2>
      </div>
    </div>
  )
}
