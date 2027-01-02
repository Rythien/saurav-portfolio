import Screen, { Base, Headline } from '../../components/Screen'
import { SCREEN_PHOTOS } from '../../photos'
import { PROFILE } from '../../profile'

/**
 * Chapter 01, Groundwork: his education, on the slate surface (body copy allowed).
 * Facts from profile.ts only: the two degrees and institutions, nothing added. Shown bachelor
 * first, then master; no dates, because none are confirmed.
 */
export default function Education() {
  // profile.ts lists the master first; a reader expects the bachelor first
  const degrees = [...PROFILE.education].reverse()
  return (
    <Screen name="education" id="education" labelledBy="education-heading" photo={SCREEN_PHOTOS.graduation} focus="50% 100%" entrance="tilt">
      {/* EDITORIAL, not quoted: a true summary of the two degrees below, written for the page. Not his
          voice; don't cite it as something he said */}
      <Headline as="h2" id="education-heading" lines={['Two degrees', 'in [security].']} />
      <ol className="flex flex-col gap-6 lg:gap-8">
        {degrees.map((d) => (
          <li key={d.degree} data-detail="" className="relative pt-6 lg:pt-8">
            <span data-divider="" aria-hidden className="absolute inset-x-0 top-0 h-px origin-left bg-rule" />
            <div data-detail-body="">
              <h3 className="statement text-display-s text-ink">{d.degree}</h3>
              {/* set as a label (caps): the column ends on this line, and its baseline is the photo's bottom edge */}
              <p className="label mt-3 text-ink-2">
                {d.school}
                <Base />
              </p>
            </div>
          </li>
        ))}
      </ol>
    </Screen>
  )
}
