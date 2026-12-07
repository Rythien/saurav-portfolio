import { PressLink, SwapLabel } from './Pressable'

type RollLinkProps = { href: string; label: string; className?: string; visualClassName?: string }

/** Nav link: magnetic, two-layer label swap, stable hit layer (see Pressable). */
export default function RollLink({ href, label, className, visualClassName }: RollLinkProps) {
  return (
    <PressLink
      href={href}
      cursor="Go"
      className={`-mx-3 px-3 py-2 ${className ?? ''}`}
      visualClassName={`label ${visualClassName ?? ''}`}
    >
      <SwapLabel>{label}</SwapLabel>
    </PressLink>
  )
}
