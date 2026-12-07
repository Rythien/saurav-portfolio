import ContactButton from './ContactButton'
import RollLink from './RollLink'
import { PressLink } from './Pressable'
import { PROFILE } from '../profile'

const NAV = [
  { href: '#projects', label: 'Work' },
  { href: '#about', label: 'About' },
  { href: '#services', label: 'Services' },
]

/**
 * Fixed chrome. Its own stacking context (fixed + z-chrome + isolate) above the page;
 * height is --header-h, which every anchored section offsets by (+48px).
 */
export default function Header() {
  return (
    <header className="fixed inset-x-0 top-0 isolate z-chrome h-header border-b border-rule bg-paper/85 backdrop-blur-md">
      <div className="page-pad mx-auto flex h-full max-w-page items-center justify-between gap-6">
        <PressLink
          href="#home"
          cursor="Top"
          aria-label={`${PROFILE.firstName} ${PROFILE.lastName}, back to top`}
          className="-ml-1 rounded-full p-1"
          visualClassName="items-center gap-3"
          magnetic={false}
        >
          <img src={PROFILE.avatar} alt="" width={36} height={36} className="h-9 w-9 rounded-full object-cover" />
          <span className="font-display text-base font-extrabold uppercase stretch-wide tracking-tight text-ink">
            {PROFILE.firstName}
            <span className="hidden sm:inline"> {PROFILE.lastName}</span>
          </span>
        </PressLink>

        <nav aria-label="Primary" className="hidden items-center gap-8 md:flex">
          {NAV.map((n) => (
            <RollLink key={n.href} href={n.href} label={n.label} />
          ))}
        </nav>

        <ContactButton />
      </div>
    </header>
  )
}
