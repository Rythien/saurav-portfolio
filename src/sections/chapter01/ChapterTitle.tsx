import { CHAPTERS } from '../../lib/chapters'
import PlateRow from '../../components/Plate'
import Statement from '../../components/Statement'
import type { Photo } from '../../photos'
import { inkL } from '../../lib/ink'

/**
 * A chapter opener on a statement-only surface (red): display type ONLY. No body copy, no mono
 * labels, no small numbers (scripts/check-contrast-dom.cjs fails the build if any appear).
 * The chapter number and name are set in the condensed chapter register (the structural voice);
 * the statement line in the statement register (the content voice) with its one accent word.
 *
 * `plate`: the chapter's one large photo, behind the STATEMENT only. The heading is its own block
 * above the plate's row, so the plate never reaches it (components/Plate.tsx).
 */
export default function ChapterTitle({ index, statement, id, plate }: { index: 0 | 1 | 2 | 3; statement: string; id: string; plate?: Photo }) {
  const c = CHAPTERS[index]
  const line = (
    <div data-skew className="page-pad mx-auto max-w-page">
      <Statement as="p" text={statement} className="max-w-[18ch] text-display-m text-ink" />
    </div>
  )
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="py-28 md:py-40">
      <div data-skew className="page-pad mx-auto max-w-page">
        <h2 id={`${id}-title`} className="chapter-title text-chapter text-ink" {...inkL(c.n)}>
          <span className="tabular-nums">{c.n}</span> {c.name}
        </h2>
      </div>
      <div className="mt-10 md:mt-16">{plate ? <PlateRow plate={plate}>{line}</PlateRow> : line}</div>
    </section>
  )
}
