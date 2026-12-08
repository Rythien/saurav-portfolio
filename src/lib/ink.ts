/**
 * OPTICAL MARGINS. Large caps sit inside their box by their side bearing, so a display set flush
 * with a mono label looks indented. A display element names the glyph at its aligned edge; the
 * measured bearing for that glyph, in its register, lives in tailwind.config.ts (INK) and the
 * plugin hangs the element by it (in em, so it scales with the clamp). Glyphs without a measured
 * bearing (a mono accent word, punctuation) get none.
 *
 *   <p className="chapter-title …" {...inkL('By day')}>   left-aligned: hang by the first glyph
 *   <p className="chapter-title text-right …" {...inkR('By night')}>   right-aligned: by the last
 */
const glyph = (c: string | undefined) => {
  const g = c?.toUpperCase()
  return g && /^[A-Z0-9]$/.test(g) ? g : undefined
}

/** For a left-aligned display: its first glyph (the text as written; display type is set in caps). */
export const inkL = (text: string) => ({ 'data-ink-l': glyph(text.trim()[0]) })

/** For a right-aligned display: its last glyph. */
export const inkR = (text: string) => ({ 'data-ink-r': glyph(text.trim().slice(-1)) })
