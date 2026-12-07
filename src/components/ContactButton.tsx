import { ArrowUpRight } from 'lucide-react'
import { PressLink, SwapLabel } from './Pressable'
import { CONTACT_HREF, PROFILE } from '../profile'

type ContactButtonProps = {
  label?: string
  className?: string
  variant?: 'light' | 'dark' | 'ember'
}

/** Contact pill. No public email yet, so it opens LinkedIn (CONTACT_HREF fallback). */
export default function ContactButton({ label = 'Contact', className, variant = 'dark' }: ContactButtonProps) {
  const skin =
    variant === 'ember'
      ? 'bg-signal text-ink' // ink on signal 4.6:1; paper on signal fails at 14px
      : variant === 'light'
        ? 'bg-paper text-ink'
        : 'bg-ink text-paper'
  const viaLinkedIn = !PROFILE.email
  return (
    <PressLink
      href={CONTACT_HREF}
      cursor={viaLinkedIn ? 'LinkedIn' : 'Email'}
      aria-label={viaLinkedIn ? `${label}: message Saurav on LinkedIn (opens in a new tab)` : `${label}: email Saurav`}
      className={`rounded-full ${className ?? ''}`}
      visualClassName={`items-center gap-3 rounded-full py-2.5 pl-5 pr-2.5 label ${skin}`}
    >
      <SwapLabel>{label}</SwapLabel>
      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-current">
        <ArrowUpRight
          size={16}
          strokeWidth={2.5}
          className={`transition-transform duration-quick ease-enter group-hover:rotate-45 ${variant === 'light' ? 'text-paper' : variant === 'ember' ? 'text-signal' : 'text-ink'}`}
        />
      </span>
    </PressLink>
  )
}
