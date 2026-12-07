import { ArrowUpRight } from 'lucide-react'
import { PressLink, SwapLabel } from './Pressable'

type LiveProjectButtonProps = {
  href: string | null
  label?: string
}

// Visual restyle to the DAY system lands in A2 with the Projects section.
export default function LiveProjectButton({ href, label = 'Live Project' }: LiveProjectButtonProps) {
  if (!href) {
    return (
      <span
        aria-disabled
        className="label inline-flex cursor-not-allowed items-center gap-3 self-start border border-dashed border-fg/25 py-2 pl-5 pr-2 text-fg/70"
      >
        Link coming soon
        <span className="flex h-8 w-8 items-center justify-center bg-fg/10">
          <ArrowUpRight size={16} strokeWidth={2.25} />
        </span>
      </span>
    )
  }
  return (
    <PressLink
      href={href}
      cursor="Open"
      className="self-start"
      visualClassName="label items-center gap-3 border border-fg/25 py-2 pl-5 pr-2 text-fg transition-colors duration-quick ease-state group-hover:border-signal group-hover:bg-signal"
    >
      <SwapLabel>{label}</SwapLabel>
      <span className="flex h-8 w-8 items-center justify-center bg-fg text-ink transition-transform duration-quick ease-enter group-hover:rotate-45">
        <ArrowUpRight size={16} strokeWidth={2.25} />
      </span>
    </PressLink>
  )
}
