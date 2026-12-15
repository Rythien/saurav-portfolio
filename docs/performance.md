# Scroll performance: what the profile says

Measured 2026-12-12. Edge, 1440×900, production build (`vite preview`), on a real wheel scroll from the hero to the end of chapter 04, recorded as a DevTools timeline trace.

## Where the main thread goes

At 1× CPU the scroll costs about 2.5 ms of main-thread work per frame, and no frame took over 25 ms. Of that work:

| Work | Share |
|---|---|
| Composite, almost all of it **Layerize** | ~58% |
| Script | ~14% |
| Style recalc | ~12% |
| Paint | ~8% |
| Layout | ~0% (15 Layout events in 13 s) |

At 4× CPU the long frames have the same make-up: Layerize first, then style.

## The first place to look: the per-layer chrome (NOT fixed, on purpose)

About **146 compositor layers** are drawing at chapter 01. Roughly **100 of them are the per-layer chrome copies**: 25 spine ticks, 25 wordmarks, 25 bottom bars (the spine rule) and 24 rails. Most are promoted for *Overlap*. Their number is what makes Layerize the biggest item.

That is the price of the chrome following the tear. Every `<Layer>` draws its own copy of the spine and wordmark (`components/LayerChrome.tsx`), clipped by its wipe, so the chrome recolours exactly at the wipe front. The hero uses `mix-blend-mode: difference` for the same reason. The effect is worth paying for, and here it costs about 1 ms a frame. If performance ever becomes a real problem on a slower device, look here first. Fewer copies, or copies that exist only for the layers near the viewport, is where the time is.

## Settled: the big type costs nothing

The statements were forced to 64 px and measured against full size, at the same place on the page:

| | Layerize per frame | Paint per frame |
|---|---|---|
| 64 px | 0.85 ms | 0.80 ms |
| Full size | 0.83 ms | 0.76 ms |

The statements never appear as a Paint target of their own during a scroll. The display-l size and the fit-to-measure stay as they are.

## Ruled out

- **Forced synchronous layout.** No reflow happens in a frame. The photo drift (`lib/parallax.ts`), the spine and the skew all measure on ScrollTrigger refresh and resize, and read only the scroll position per frame. Reading `scrollY` after a transform write forces a style recalc of about 0.1 ms, never a layout. The one per-element `getBoundingClientRect` in a frame is the Projects card scaling (`sections/ProjectsSection.tsx`).
- **Layer promotion of plates and chips.** They are already `translate3d` layers. Adding `will-change: transform` changed nothing: 146 layers vs 147, same paint count.
- **`contain: layout paint` on the plate and chip wrappers.** No measurable change. It would also crop the photos, because the drift moves each image up to ~84 px outside its static wrapper.

## Fixed (wip/scale)

- **Velocity skew** (`lib/useVelocitySkew.ts`). It wrote all 13 `[data-skew]` blocks every frame, on screen or not. It now writes only the blocks within half a viewport of the screen, using document extents cached on refresh and resize. Skew writes fell from ~2,430 to ~255 a second. It uses geometry rather than an IntersectionObserver for a reason: a block under a layer's wipe `clip-path` counts as "not intersecting", and the observer reported it a frame after the wipe uncovered it.
- **Spine ticks** (`lib/spine.ts`). They wrote 4 ticks × ~27 copies every frame (~19,000 writes a second). Each copy's ticks now sit in one track. Per frame only the track moves, and each tick's offset is written only when chapter starts are re-measured. Writes fell to ~4,800 a second.

Some repaints remain on the `[data-skew]` blocks' layers: "Featured projects" in 210 frames of ~2,800 (384 before), and About in 153 (204 before). The remaining ones happen at scroll positions far from those blocks, where nothing writes to them any more. The trace attributes a Paint to the node that **owns** a compositor layer, so this is other content painting into layers those blocks own: overlap-promoted chrome, drift or similar. It is not traced further yet.

## Fixed (wip/tear-type-chips): the chrome's surface switch restyled the whole page

The opener wipe gate's worst frame on chapter openers 1-3 was the same one every time, #114 of 121 (11-17 ms at 1×, up to 50 ms at 4×). It was never on the red opener. Frame #114 is where the opener's top passes the header bottom. At that point lib/wipe.ts switched the chrome to the new surface by setting `data-surface` on `<html>`. The surface tokens are inherited custom properties, so that one attribute restyled the whole document: one UpdateLayoutTree of 1,326 elements, 18 ms at 4× CPU, against a median of 16. The red opener never triggers it, because the chrome never adopts a statement-only surface.

It was not a layer change. The CDP layer tree count holds steady across completion, and the band hides four frames earlier (#109-110).

Fix: `data-surface` goes on the chrome only (`[data-chrome-surface]`: the header, and the chapter menu as it opens), plus the body's own background colour and `<meta theme-color>`. Never on `<html>`. Afterwards the largest style recalc across the same run is 166 elements. A side effect: the hero's paper layer, which has no `data-surface` of its own, no longer turns slate off-screen.

## Past finding: the first wipe's 60 ms frame (from a session whose notes were lost)

Recorded at the time, in these words: "a 60 ms frame on the first wipe in Edge was Skia compiling a shader for the 5-stop gradient. It wasn't the filter or the image; I proved that by removing each. The fix is to warm up with the same gradient builder the wipe uses, and the spike is gone."

Related, from a later session: a GLYPH warm-up behind the ENTER gate made the first wipe worse (35 ms twice) and was rejected. On 2026-12-15 warming every tear region behind the gate was considered and skipped. The opener spikes landed in warm contexts, and the GPU shader cache carries across contexts within one browser launch, so a cold compile shows only in a launch's first context.

## How to measure here (lessons)

- **Check the window is rendering normally before trusting a trace.** An automated Edge window on this machine can be throttled to 1 fps by Windows occlusion, and it can show idle ~17 ms frames that are the compositor's pacing, not page work. In an idle frame the main thread is quiet.
- **Don't compare frame-time counts between variants at 4× CPU.** Three identical baseline runs gave 186, 7 and 13 long frames. Compare deterministic counts instead: Paint events per node, layer census, style writes per second.
- **Budget in refreshes, not milliseconds.** This display runs at 180 Hz, so frame times quantise to 5.56 ms and a p95 can only be 11.1 or 16.7. A "p95 < 16.7 ms" rule decided in a gap it couldn't resolve. The opener gate (torn-edge-reference/scripts/playwright-test-gate-openers.js) now measures the refresh interval and counts frames spanning more refreshes than 60 fps allows (3 at 180 Hz). It fails when more than 5% of frames do. Frames over 33 ms still fail outright.
- **The gate discards occluded and hidden runs itself.** It tracks visibilitychange, blur, visibilityState, hasFocus, and a median frame over 500 ms. Such a run is retried in a fresh context, not reported as a failure.
- **Single runs don't decide.** Run each opener at least 5 times per CPU rate and report per opener how many runs failed.
- **Pixel-diffing stills of two identical builds is not clean.** The hero head, the pinned Projects track and 1 px sub-pixel text placement differ between runs. Diff two "before" runs first to get the noise floor.
