import { useLayoutEffect, useRef, type CSSProperties, type ElementType, type HTMLAttributes, type ReactNode } from 'react'
import { TEAR } from '../lib/motion'
import { BAND } from '../lib/tear'
import { registerLayer } from '../lib/wipe'
import LayerChrome from './LayerChrome'

type LayerProps = HTMLAttributes<HTMLElement> & {
  /** Surface name (see SURFACES in tailwind.config.ts). Omit for the :root base surface. */
  surface?: string
  as?: ElementType
  /** Classes for the clipped body (padding, layout). The outer element is only a frame. */
  bodyClassName?: string
  /** Never wiped in: the layer's top boundary is drawn by the layer itself (the hero's night, whose
   *  static tear is on screen at first paint). It still counts as a layer: the next one wipes over it. */
  still?: boolean
  children: ReactNode
  style?: CSSProperties
}

/**
 * A section in its own colours, revealed by the scroll wipe (lib/wipe.ts).
 *
 *   <section data-layer data-surface>   frame: id / scroll-margin / anchors live here
 *     <div data-layer-under />          the previous surface's colour, static, under everything
 *     <div data-layer-band />           the torn zone ahead of the front, in this surface's colour
 *                                       (lib/tear.ts); hidden except mid-wipe, never hit-testable
 *     <div data-layer-under />          the previous surface's chrome copy, above the band
 *     <div data-layer-body>             this surface's background + ALL of its content,
 *                                       clip-path: var(--clip) set by the wipe each frame
 *
 * Everything inside the body uses the tokens of `surface`, so incoming text only ever
 * appears on its own background. clip-path also clips hit-testing, so nothing still under
 * the previous colour can be clicked.
 */
export default function Layer({ surface, as: Tag = 'section', className, bodyClassName, still, children, ...rest }: LayerProps) {
  const ref = useRef<HTMLElement>(null)
  useLayoutEffect(() => registerLayer(ref.current!), [])
  return (
    <Tag ref={ref} data-layer="" data-layer-still={still ? '' : undefined} data-surface={surface} className={`relative ${className ?? ''}`} {...rest}>
      {/* the previous surface, in full: its colour AND its chrome copy, so the wordmark and spine run
          on unbroken until the wipe front replaces them (data-surface set by lib/wipe.ts) */}
      <div data-layer-under="" aria-hidden className="pointer-events-none absolute inset-0 bg-paper" />
      {/* the torn edge: rides the front, paints above the previous surface and below this body */}
      <div
        data-layer-band=""
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 invisible will-change-transform"
        style={{
          height: BAND,
          backgroundSize: `100% 100%, ${TEAR.tile[0]}px ${TEAR.tile[1]}px`,
          backgroundRepeat: 'no-repeat, repeat',
          backgroundBlendMode: 'screen, normal',
        }}
      />
      {/* the previous surface's chrome copy sits ABOVE the band: the torn zone must not cut the
          wordmark and spine; they change colour at the straight front, as before */}
      <div data-layer-under="" aria-hidden className="pointer-events-none absolute inset-0 [clip-path:inset(0px_0px_0px_0px)]">
        <LayerChrome />
      </div>
      <div data-layer-body="" className={`relative bg-paper text-ink [clip-path:var(--clip,inset(0px_0px_0px_0px))] pr-[var(--gutter-r)] ${bodyClassName ?? ''}`}>
        {/* --chrome-clip lets a layer hide its own chrome copy (the hero's night replaces it with a
            blended one). Unset: no clip, no stacking context, the chrome as before */}
        <div aria-hidden className="pointer-events-none absolute inset-0 [clip-path:var(--chrome-clip,none)]">
          <LayerChrome />
        </div>
        {children}
      </div>
    </Tag>
  )
}
