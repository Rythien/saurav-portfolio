import { ArrowUpRight } from 'lucide-react'
import { PressLink, SwapLabel } from './Pressable'

type LiveProjectButtonProps = {
  href: string | null
  label?: string
  /** Project name, for a distinct accessible label. */
  name?: string
}

export default function LiveProjectButton({ href, label = 'Live Project', name }: LiveProjectButtonProps) {
  if (!href) {
    return (
      <span
        aria-disabled
        className="label inline-flex cursor-not-allowed items-center gap-3 rounded-full border border-dashed border-ink/40 py-2 pl-5 pr-2 text-ink"
      >
        Link coming soon
      </span>
    )
  }
  return (
    <PressLink
      href={href}
      cursor="Open"
      aria-label={`${label}${name ? `: ${name}` : ''} (opens in a new tab)`}
      className="rounded-full"
      visualClassName="label items-center gap-3 rounded-full bg-ink py-2 pl-5 pr-2 text-paper"
    >
      <SwapLabel>{label}</SwapLabel>
      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-signal">
        <ArrowUpRight
          size={16}
          strokeWidth={2.5}
          className="transition-transform duration-quick ease-enter group-hover:rotate-45"
        />
      </span>
    </PressLink>
  )
}
