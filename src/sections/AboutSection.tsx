import Screen, { Base, Headline } from '../components/Screen'
import { SCREEN_PHOTOS } from '../photos'
import { PROFILE } from '../profile'

/** "1.3K+" → 1300: what the count-up runs to. NaN for a stat that is not a number. */
const amount = (v: string) => parseFloat(v) * (/K/.test(v) ? 1000 : 1)

/** About. Heading is from aboutSecondary ("listen closely, find the signal in the noise"). */
export default function AboutSection() {
  return (
    <Screen name="about" id="about" labelledBy="about-heading" photo={SCREEN_PHOTOS.guitar} focus="50% 92%" entrance="settle" plain>
      <Headline as="h2" id="about-heading" lines={['Listen closely,', 'find the', '[signal].']} loop />
      <p className="text-body-l font-medium text-ink">{PROFILE.aboutText}</p>
      <dl className="grid grid-cols-3 gap-4 border-t border-rule pt-5 lg:grid-cols-[auto_auto_auto] lg:justify-between">
        {PROFILE.stats.map((s) => (
          <div key={s.label} className="min-w-0">
            <dt className="sr-only">{s.label}</dt>
            <dd className="font-mono text-display-m font-medium tabular-nums text-ink">
              {Number.isNaN(amount(s.value)) ? (
                s.value
              ) : (
                <>
                  {/* the count is for the eye; a screen reader always has the final number */}
                  <span className="sr-only">{s.value}</span>
                  <span aria-hidden data-count={amount(s.value)} data-final={s.value}>
                    {s.value}
                  </span>
                </>
              )}
            </dd>
            <dd className="label mt-2 text-ink-2">
              {s.label}
              <Base />
            </dd>
          </div>
        ))}
      </dl>
    </Screen>
  )
}
