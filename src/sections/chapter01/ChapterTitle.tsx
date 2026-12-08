import { CHAPTERS } from '../../lib/chapters'
import Statement from '../../components/Statement'
import { inkL } from '../../lib/ink'

/**
 * A chapter opener on a statement-only surface (red): display type ONLY. No body copy, no mono
 * labels, no small numbers (scripts/check-contrast-dom.cjs fails the build if any appear).
 * The chapter number and name are set in the condensed chapter register (the structural voice);
 * the statement line in the statement register (the content voice) with its one accent word.
 */
export default function ChapterTitle({ index, statement, id }: { index: 0 | 1 | 2 | 3; statement: string; id: string }) {
  const c = CHAPTERS[index]
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="py-28 md:py-40">
      <div data-skew className="page-pad mx-auto flex max-w-page flex-col gap-10 md:gap-16">
        <h2 id={`${id}-title`} className="chapter-title text-chapter text-ink" {...inkL(c.n)}>
          <span className="tabular-nums">{c.n}</span> {c.name}
        </h2>
        <Statement as="p" text={statement} className="max-w-[18ch] text-display-m text-ink" />
      </div>
    </section>
  )
}
