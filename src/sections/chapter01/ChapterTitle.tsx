import Screen, { Headline } from '../../components/Screen'
import { CHAPTERS } from '../../lib/chapters'
import { SCREEN_PHOTOS } from '../../photos'

/**
 * Chapter 01's opener, on the statement-only surface (red): display type ONLY. No body copy, no mono labels, no
 * small numbers (scripts/check-contrast-dom.cjs fails the build if any appear). The number and name are in the
 * condensed chapter register (the structural voice), the statement in the statement register (the content voice).
 */
export default function ChapterTitle() {
  const c = CHAPTERS[0]
  return (
    <Screen name="groundwork" id="groundwork" labelledBy="groundwork-title" photo={SCREEN_PHOTOS.waterfront} focus="50% 70%" entrance="tear">
      <Headline as="h2" id="groundwork-title" register="chapter-title" lines={[`${c.n} ${c.name}`]} />
      <Headline lines={['Same', '[mindset]', 'on both', 'sides.']} />
    </Screen>
  )
}
