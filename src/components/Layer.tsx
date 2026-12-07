import { useLayoutEffect, useRef, type CSSProperties, type ElementType, type HTMLAttributes, type ReactNode } from 'react'
import { registerLayer } from '../lib/wipe'
import LayerChrome from './LayerChrome'

type LayerProps = HTMLAttributes<HTMLElement> & {
  /** Surface name (see SURFACES in tailwind.config.ts). Omit for the :root base surface. */
  surface?: string
  as?: ElementType
  /** Classes for the clipped body (padding, layout). The outer element is only a frame. */
  bodyClassName?: string
  children: ReactNode
  style?: CSSProperties
}

/**
 * A section in its own colours, revealed by the scroll wipe (lib/wipe.ts).
 *
 *   <section data-layer data-surface>   frame: id / scroll-margin / anchors live here
 *     <div data-layer-under />          the previous surface's colour, static, under everything
 *     <div data-layer-body>             this surface's background + ALL of its content,
 *                                       clip-path: var(--clip) set by the wipe each frame
 *
 * Everything inside the body uses the tokens of `surface`, so incoming text only ever
 * appears on its own background. clip-path also clips hit-testing, so nothing still under
 * the previous colour can be clicked.
 */
export default function Layer({ surface, as: Tag = 'section', className, bodyClassName, children, ...rest }: LayerProps) {
  const ref = useRef<HTMLElement>(null)
  useLayoutEffect(() => registerLayer(ref.current!), [])
  return (
    <Tag ref={ref} data-layer="" data-surface={surface} className={`relative ${className ?? ''}`} {...rest}>
      {/* the previous surface, in full: its colour AND its chrome copy, so the wordmark and spine run
          on unbroken until the wipe front replaces them (data-surface set by lib/wipe.ts) */}
      <div data-layer-under="" aria-hidden className="pointer-events-none absolute inset-0 bg-paper [clip-path:inset(0px_0px_0px_0px)]">
        <LayerChrome />
      </div>
      <div data-layer-body="" className={`relative bg-paper text-ink [clip-path:var(--clip,inset(0px_0px_0px_0px))] pr-[var(--gutter-r)] ${bodyClassName ?? ''}`}>
        <LayerChrome />
        {children}
      </div>
    </Tag>
  )
}
