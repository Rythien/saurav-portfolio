/** Soft feather (alpha) so the head's dark rectangle melts into whatever is behind it. Shared by intro + resting head. */
export const HEAD_FEATHER = 'radial-gradient(ellipse closest-side at 50% 46%, #000 70%, transparent 100%)'
/** Shared frame box (matches the intro video's 720×870 crop) so the handoff has no jump. */
export const HEAD_FRAME_CLASS = 'relative aspect-[720/870] h-full max-w-full'
/**
 * The render's own ground is NOT #050505: measured 15-19 (corners, left) to 23-27 (lit right side,
 * low) per channel. Feathered onto night (#000000) that shows as a warm ring. contrast(1.2) maps
 * 27 → ~7 and 15 → 0, pulling the ground onto the surface; mid-tones barely move (0.6 → 0.62).
 * A CSS colour filter, so it stays on the compositor while the rig animates underneath it.
 */
export const HEAD_GROUND_FILTER = 'contrast(1.2)'
