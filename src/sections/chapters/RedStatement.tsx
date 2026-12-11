import PlateRow from '../../components/Plate'
import Statement from '../../components/Statement'
import type { Photo } from '../../photos'

/**
 * The statement-only surface (red): display type and nothing else. No body copy, no mono labels,
 * no small numbers (scripts/check-contrast-dom.cjs fails the build if any appear).
 * Every line comes verbatim from src/profile.ts (a sentence, or a clause of one, as chapter 01's
 * does); the brackets only mark the accent. It closes its chapter; the next one returns to paper.
 *
 * One string, or the SENTENCES of one profile string, in order (chapter 04's heroTagline: the
 * question, then the invitation). Each sentence is its own balanced block, so a long line breaks
 * at its sentence boundary first and never strands a word ("and") on a line of its own.
 *
 * `plate`: the chapter's one large photo, behind the statement (components/Plate.tsx).
 */
export default function RedStatement({ text, plate }: { text: string | string[]; plate?: Photo }) {
  const lines = typeof text === 'string' ? [text] : text
  const statement = (
    <div data-skew className="page-pad mx-auto flex max-w-page flex-col gap-[0.5em] text-display-m">
      {lines.map((t) => (
        <Statement key={t} as="p" text={t} className="max-w-[18ch] text-display-m text-ink [text-wrap:balance]" />
      ))}
    </div>
  )
  return <div className="py-28 md:py-40">{plate ? <PlateRow plate={plate}>{statement}</PlateRow> : statement}</div>
}
