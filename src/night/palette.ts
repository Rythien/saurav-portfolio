/**
 * THE NIGHT PALETTE: every colour the night side may put on screen, canvas and DOM alike.
 * Nothing on the night side uses alpha, opacity or a colour outside this file: a display of this
 * kind has a fixed palette, so a 22% flash is a precomputed palette STEP, not globalAlpha.
 *
 * Ratios are WCAG contrast against BG (#000000, the same black as DAY's slate and night), measured (sRGB relative luminance). Text needs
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
  bg: '#000000', //          the stage; also ink on LIME buttons (17.41:1 on #B8FF3B)
  panel: '#121218', //       1.13:1: a surface, never a boundary on its own (always outlined)
  ink: '#F2F2F7', //         18.82:1  text, hit line
  soft: '#B4B4C0', //        10.23:1  secondary text
  muted: '#8A8A99', //       6.18:1   muted labels, control outlines (5.49:1 on panel)
  line: '#16161C', //        1.17:1   lane dividers (decorative)
} as const

/** Lane colours, left → right, with their steps. Text use: base only. */
export const LANE = [
  // base: ratio on BG           mid (55%)    dim (25%)    glow (22%)   fade (11%)
  { base: '#FF2E88', ratio: 6.0, mid: '#8C194B', dim: '#400C22', glow: '#380A1E', fade: '#1C050F' },
  { base: '#2EE6FF', ratio: 13.88, mid: '#197F8C', dim: '#0C3A40', glow: '#0A3338', fade: '#05191C' },
  { base: '#B8FF3B', ratio: 17.41, mid: '#658C20', dim: '#2E400F', glow: '#28380D', fade: '#141C06' },
  { base: '#FFB020', ratio: 11.48, mid: '#8C6112', dim: '#402C08', glow: '#382707', fade: '#1C1304' },
  { base: '#A066FF', ratio: 5.84, mid: '#58388C', dim: '#281A40', glow: '#231638', fade: '#120B1C' },
] as const

/** Named accents (the lane bases, by role). */
export const PINK = LANE[0].base //   6.00:1
export const CYAN = LANE[1].base //   13.88:1
export const LIME = LANE[2].base //   17.41:1
export const AMBER = LANE[3].base //  11.48:1
export const VIOLET = LANE[4].base // 5.84:1

/**
 * BACKGROUND: the stage's colours (src/assets/night/stage.png, an indexed 480×270 PNG; these are the
 * entries of its palette in use). Drawn first, 1:1, never dimmed: under the guitarist and the board
 * (render.ts), and alone behind the title and results screens (Backdrop.tsx). Never used by the game's
 * own shapes or text; DOM text over it sits on a solid NIGHT.bg plate, so no ratio above depends on it.
 */
export const BACKGROUND = [
  '#070A13',
  '#0C0E17',
  '#13121A',
  '#131420',
  '#1A1821',
  '#1B1C2A',
  '#212234',
  '#231D25',
  '#29202C',
  '#2A293B',
  '#2A304D',
  '#32282F',
  '#353E63',
  '#3C2F35',
  '#3E2946',
  '#493A3B',
  '#4C3964',
  '#562C42',
  '#5E5D90',
  '#674D49',
  '#938DC3',
  '#AE746E',
  '#C0C1E8',
  '#F0B59D',
] as const

/**
 * CHARACTER: the guitarist sheet's colours (src/assets/night/guitarist.png, an indexed PNG whose
 * palette is exactly these 13 plus one fully transparent index). A block of its own, apart from the
 * game colours: never on lanes, notes or HUD. He is drawn under the board (render.ts), so none of
 * these can land inside the board polygon either; scripts/check-night-order.cjs asserts both.
 */
export const CHARACTER = [
  '#1C1A1B',
  '#2A2725',
  '#3A342A',
  '#5E473B',
  '#8F5533',
  '#C15A20',
  '#7B6D62',
  '#B67D5A',
  '#E18C25',
  '#9E968E',
  '#DDA67E',
  '#D8CAB2',
  '#E3E1DF',
] as const

/**
 * The CRT scanline: 1px of black at 22% every 3px, one static overlay over the PLAYFIELD only.
 * The only alpha on the night side, and deliberately so: it is the display, not a colour the game
 * draws. It darkens LINEAR luminance much more than 22% (measured on the dark rows: ink 11.21:1,
 * pink 3.89, violet 3.84, muted 4.05), so it never covers DOM text: it sits over the canvas and
 * under the HUD, and the canvas only draws LARGE text (judgement 24px, count-in 32px), where the
 * threshold is 3:1 and every palette text colour still clears it on the dark rows. At 1440 (3×)
 * the 3px period falls exactly on the logical pixel rows.
 */
export const SCANLINE = 'rgb(0 0 0 / 0.22)'

/** The night side's one face, on an 8px grid. Loaded with the NIGHT chunk only (night/font.ts). */
export const PIXEL_FONT = '"Press Start 2P", ui-monospace, monospace'
