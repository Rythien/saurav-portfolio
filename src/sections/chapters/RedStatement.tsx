import Statement from '../../components/Statement'

/**
 * The statement-only surface (red): ONE display line and nothing else. No body copy, no mono
 * labels, no small numbers (scripts/check-contrast-dom.cjs fails the build if any appear).
 * Every line comes verbatim from src/profile.ts (a sentence, or a clause of one, as chapter 01's
 * does); the brackets only mark the accent word. It closes its chapter; the next one returns to paper.
 */
export default function RedStatement({ text }: { text: string }) {
  return (
    <div className="py-28 md:py-40">
      <div data-skew className="page-pad mx-auto max-w-page">
        <Statement as="p" text={text} className="max-w-[18ch] text-display-m text-ink" />
      </div>
    </div>
  )
}
