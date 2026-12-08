import { SectionHead } from '../../components/Statement'
import { inkL } from '../../lib/ink'
import { PROFILE } from '../../profile'

/**
 * Chapter 01, Groundwork: his education, on the blue surface (body copy allowed).
 * Facts from profile.ts only: the two degrees and institutions, nothing added. Shown bachelor
 * first, then master; no dates, because none are confirmed. The graduation photo owns its own
 * grid cell; its caption sits below it, never on it.
 */
export default function Education() {
  // profile.ts lists the master first; a reader expects the bachelor first
  const degrees = [...PROFILE.education].reverse()
  return (
    <section id="education" aria-labelledby="education-heading" className="py-24 md:py-36">
      <div data-skew className="page-pad mx-auto max-w-page">
        {/* EDITORIAL, not quoted: a true summary of the two degrees below, written for the page. Not his
            voice; don't cite it as something he said */}
        <SectionHead label="Education" headingId="education-heading" heading="Two degrees in [security]." />

        <div className="mt-12 grid gap-12 md:mt-16 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,0.7fr)] lg:gap-16">
          <ol className="flex min-w-0 flex-col">
            {degrees.map((d) => (
              <li key={d.degree} className="border-t border-rule py-8 first:border-t-0 first:pt-0 md:py-10">
                <h3 className="statement text-display-s text-ink" {...inkL(d.degree)}>
                  {d.degree}
                </h3>
                <p className="mt-3 text-body-l text-ink-2">{d.school}</p>
              </li>
            ))}
          </ol>

          <figure className="min-w-0 max-w-sm">
            <img
              src={PROFILE.graduationPhoto}
              alt={`${PROFILE.firstName} at his Kaplan Business School graduation`}
              loading="lazy"
              className="aspect-[4/5] w-full rounded-2xl object-cover"
            />
            <figcaption className="label mt-3 text-ink">Kaplan Business School</figcaption>
          </figure>
        </div>
      </div>
    </section>
  )
}
