import { ArrowUp } from 'lucide-react'
import { PressLink, SwapLabel } from '../components/Pressable'
import Ticker from '../components/Ticker'
import { onScrollVelocity } from '../lib/scroll'
import { TICKER } from '../lib/motion'
import { FULL_NAME, PROFILE } from '../profile'

const YEAR = new Date().getFullYear()
const ITEMS = [FULL_NAME, PROFILE.role, PROFILE.creativeRole, PROFILE.location, PROFILE.socials.instagramHandle]

/**
 * Footer ticker speed follows scroll velocity and never drops below its resting speed.
 * Module-level so the function identity is stable for <Ticker speed>.
 */
let target = 1
let current = 1
onScrollVelocity((v) => {
  target = Math.min(1 + Math.abs(v) * TICKER.boostPerVelocity, TICKER.maxTimeScale)
})
const velocitySpeed = () => {
  current += (target - current) * TICKER.follow
  target += (1 - target) * TICKER.follow // decays back to rest when scrolling stops
  return Math.max(1, current)
}

export default function Footer() {
  return (
    <footer className="border-t border-rule bg-paper">
      <Ticker
        label={ITEMS.join(', ')}
        items={ITEMS}
        speed={velocitySpeed}
        className="statement border-b border-rule py-5 text-display-s text-ink"
      />
      <div className="page-pad mx-auto flex max-w-page flex-col items-start justify-between gap-4 py-8 sm:flex-row sm:items-center">
        <span className="label text-ink">
          © {YEAR} {FULL_NAME}
        </span>
        <PressLink href="#home" cursor="Top" className="rounded-full" visualClassName="label items-center gap-2 py-2 text-ink">
          <SwapLabel>Back to top</SwapLabel>
          <ArrowUp size={16} aria-hidden />
        </PressLink>
      </div>
    </footer>
  )
}
