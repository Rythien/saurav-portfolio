import { PressLink } from './Pressable'
import { InstagramIcon, LinkedinIcon } from './SocialIcons'
import { PROFILE } from '../profile'

const LINKS = [
  { label: 'Instagram', href: PROFILE.socials.instagram, Icon: InstagramIcon },
  { label: 'LinkedIn', href: PROFILE.socials.linkedin, Icon: LinkedinIcon },
]

export default function SocialLinks({ className, tone = 'ink' }: { className?: string; tone?: 'ink' | 'paper' }) {
  const skin = tone === 'ink' ? 'border-ink/25 text-ink' : 'border-paper/30 text-paper'
  return (
    <ul className={`flex items-center gap-3 ${className ?? ''}`}>
      {LINKS.map(({ label, href, Icon }) => (
        <li key={label}>
          <PressLink
            href={href}
            cursor={label}
            aria-label={`${label} (opens in a new tab)`}
            className="h-11 w-11 rounded-full"
            visualClassName={`h-11 w-11 items-center justify-center rounded-full border ${skin}`}
          >
            <Icon size={18} />
          </PressLink>
        </li>
      ))}
    </ul>
  )
}
