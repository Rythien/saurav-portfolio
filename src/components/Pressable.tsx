import type { AnchorHTMLAttributes, ReactNode } from 'react'

/**
 * Two-layer label swap: the resting label rolls up and out while an identical copy
 * rolls in from below. Purely visual (pointer-events: none) — it lives inside a
 * stationary interactive element. Driven by the nearest `group` hover/focus.
 */
export function SwapLabel({ children, className }: { children: string; className?: string }) {
  const layer =
    'block transition-transform duration-quick ease-enter motion-reduce:transition-none'
  return (
    <span className={`visual relative inline-block overflow-clip align-top ${className ?? ''}`}>
      <span className={`${layer} group-hover:-translate-y-full group-focus-visible:-translate-y-full`}>
        {children}
      </span>
      <span
        aria-hidden
        className={`${layer} absolute inset-0 translate-y-full group-hover:translate-y-0 group-focus-visible:translate-y-0`}
      >
        {children}
      </span>
    </span>
  )
}

type PressLinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string
  children: ReactNode
  /** Classes for the stationary <a> (size, padding, colours, shape). */
  className?: string
  /** Classes for the moving visual layer. */
  visualClassName?: string
}

/**
 * The only way this site renders a link that animates.
 *
 *   <a relative>            ← stationary; never transformed; receives the click
 *     <span .visual>…       ← moves (label swap), pointer-events: none
 *     <span .hit />         ← absolute inset-0, on top: the stable hit layer
 *   </a>
 *
 * Because nothing under the pointer moves between pointerdown and pointerup,
 * the click always lands on the <a>.
 */
export function PressLink({
  href,
  children,
  className,
  visualClassName,
  ...rest
}: PressLinkProps) {
  const external = /^https?:/.test(href)
  return (
    <a
      href={href}
      target={external ? '_blank' : undefined}
      rel={external ? 'noopener noreferrer' : undefined}
      className={`group relative isolate inline-flex ${className ?? ''}`}
      {...rest}
    >
      <span className={`visual relative inline-flex ${visualClassName ?? ""}`}>{children}</span>
      <span aria-hidden className="hit" />
    </a>
  )
}
