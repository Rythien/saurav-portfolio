/**
 * THE NIGHT PALETTE: every colour the night side may put on screen, canvas and DOM alike.
 * Nothing on the night side uses alpha, opacity or a colour outside this file: a display of this
 * kind has a fixed palette, so a 22% flash is a precomputed palette STEP, not globalAlpha.
 *
 * Ratios are WCAG contrast against BG (#050507), measured (sRGB relative luminance). Text needs
 * 4.5:1 (every DOM screen is ≥ 16px Press Start 2P, which is not "large" at 16px, so 4.5 applies);
 * UI component boundaries need 3:1. Canvas text cannot be reached by the DOM contrast walker
 * (scripts/check-contrast-dom.cjs), so for the canvas these documented ratios ARE the check.
 *
 * Steps are each lane colour mixed into BG (what canvas alpha used to produce, now fixed):
 *   mid  55%  lane receptors (outline only; as before)
 *   dim  25%  missed notes (deliberately recessive: the miss is shown by dimming)
 *   glow 22%  lane flash, first half (0-45 ms after a press)
 *   fade 11%  lane flash, second half (45-90 ms)
 * The steps are not text and carry no information on their own (decorative / state echo), so they
 * are listed with their ratios but are not held to 3:1.
 */
export const NIGHT = {
  bg: '#050507', //          the stage; also ink on LIME buttons (16.88:1 on #B8FF3B)
  panel: '#121218', //       1.09:1: a surface, never a boundary on its own (always outlined)
  ink: '#F2F2F7', //         18.25:1  text, hit line
  soft: '#B4B4C0', //        9.92:1   secondary text
  muted: '#8A8A99', //       5.99:1   muted labels, control outlines (5.49:1 on panel)
  line: '#16161C', //        1.13:1   lane dividers (decorative)
} as const

/** Lane colours, left → right, with their steps. Text use: base only. */
export const LANE = [
  // base: ratio on BG           mid (55%)    dim (25%)    glow (22%)   fade (11%)
  { base: '#FF2E88', ratio: 5.82, mid: '#8F1C4E', dim: '#440F27', glow: '#3C0E23', fade: '#210A15' },
  { base: '#2EE6FF', ratio: 13.46, mid: '#1C818F', dim: '#0F3D45', glow: '#0E373E', fade: '#0A1E22' },
  { base: '#B8FF3B', ratio: 16.88, mid: '#678F24', dim: '#324414', glow: '#2C3C12', fade: '#19210D' },
  { base: '#FFB020', ratio: 11.14, mid: '#8F6315', dim: '#44300D', glow: '#3C2B0D', fade: '#21180A' },
  { base: '#A066FF', ratio: 5.66, mid: '#5A3A8F', dim: '#2C1D45', glow: '#271A3E', fade: '#161022' },
] as const

/** Named accents (the lane bases, by role). */
export const PINK = LANE[0].base //   5.82:1
export const CYAN = LANE[1].base //   13.46:1
export const LIME = LANE[2].base //   16.88:1
export const AMBER = LANE[3].base //  11.14:1
export const VIOLET = LANE[4].base // 5.66:1

/**
 * The CRT scanline: 1px of black at 22% every 3px, one static overlay over the PLAYFIELD only.
 * The only alpha on the night side, and deliberately so: it is the display, not a colour the game
 * draws. It darkens LINEAR luminance much more than 22% (measured on the dark rows: ink 10.92:1,
 * pink 3.79, violet 3.74, muted 3.94), so it never covers DOM text: it sits over the canvas and
 * under the HUD, and the canvas only draws LARGE text (judgement 24px, count-in 32px), where the
 * threshold is 3:1 and every palette text colour still clears it on the dark rows. At 1440 (3×)
 * the 3px period falls exactly on the logical pixel rows.
 */
export const SCANLINE = 'rgb(0 0 0 / 0.22)'

/** The night side's one face, on an 8px grid. Loaded with the NIGHT chunk only (night/font.ts). */
export const PIXEL_FONT = '"Press Start 2P", ui-monospace, monospace'
