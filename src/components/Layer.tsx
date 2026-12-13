import { useLayoutEffect, useRef, type CSSProperties, type ElementType, type HTMLAttributes, type ReactNode } from 'react'
import { TEAR } from '../lib/motion'
import { BAND } from '../lib/tear'
import { registerLayer } from '../lib/wipe'
import type { ChapterIndex } from '../lib/chapters'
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
  /** A chapter OPENER (its number and title are in this layer): the incoming tear carries the layer's
   *  content, type included, instead of a plain colour. The value picks the chapter's region of the
   *  noise tile (TEAR.openerRegions). */
  reveal?: ChapterIndex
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
 * REVEAL (chapter openers): the body is clipped at the band's TOP instead of the straight front, and the
 * band, now ABOVE the body, paints the inverse: the PREVIOUS surface's colour wherever the tear has not
 * reached. So the chapter's number and title emerge through the torn shape as it sweeps, not at a straight
 * line behind it. The chrome still changes at the straight front: the previous chrome copy moves above
 * the band, clipped to above the front, and the body's own copy is clipped to below it (--front-clip).
 *
 * Everything inside the body uses the tokens of `surface`, so incoming text only ever
 * appears on its own background. clip-path also clips hit-testing, so nothing still under
 * the previous colour can be clicked.
 */
export default function Layer({ surface, as: Tag = 'section', className, bodyClassName, still, reveal, children, ...rest }: LayerProps) {
  const ref = useRef<HTMLElement>(null)
  useLayoutEffect(() => registerLayer(ref.current!), [])
  const band = (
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
  )
  // the previous surface's chrome copy sits ABOVE the band: the torn zone must not cut the wordmark and
  // spine; they change colour at the straight front, as before (a reveal layer clips it there itself)
  const underChrome = (
    <div
      data-layer-under="chrome"
      aria-hidden
      className="pointer-events-none absolute inset-0 [clip-path:var(--under-clip,inset(0px_0px_0px_0px))]"
    >
      <LayerChrome />
    </div>
  )
  const body = (
    <div
      data-layer-body=""
      className={`relative bg-paper text-ink [clip-path:var(--clip,inset(0px_0px_0px_0px))] pr-[var(--gutter-r)] ${bodyClassName ?? ''}`}
    >
      {/* --chrome-clip lets a layer hide its own chrome copy (the hero's night replaces it with a
          blended one); --front-clip holds a reveal layer's copy to the straight front. Unset: no clip,
          no stacking context, the chrome as before */}
      <div aria-hidden className="pointer-events-none absolute inset-0 [clip-path:var(--chrome-clip,var(--front-clip,none))]">
        <LayerChrome />
      </div>
      {children}
    </div>
  )
  return (
    <Tag
      ref={ref}
      data-layer=""
      data-layer-still={still ? '' : undefined}
      data-layer-reveal={reveal ?? undefined}
      data-surface={surface}
      className={`relative ${className ?? ''}`}
      {...rest}
    >
      {/* the previous surface, in full: its colour AND its chrome copy, so the wordmark and spine run
          on unbroken until the wipe front replaces them (data-surface set by lib/wipe.ts) */}
      <div data-layer-under="" aria-hidden className="pointer-events-none absolute inset-0 bg-paper" />
      {reveal === undefined ? (
        <>
          {band}
          {underChrome}
          {body}
        </>
      ) : (
        <>
          {body}
          {/* held to the layer's own box: the band rides up to BAND px above the front, and its inverse is solid
              wherever the tear has not reached, so unclipped it would black out the bottom of the previous layer */}
          <div aria-hidden className="pointer-events-none absolute inset-0 overflow-clip">
            {band}
          </div>
          {underChrome}
        </>
      )}
    </Tag>
  )
}
