import type { Config } from 'tailwindcss'
import plugin from 'tailwindcss/plugin.js' // explicit file: scripts/contrast.mjs imports this config under Node ESM
import { DUR, EASE, SCROLL_FX } from './src/lib/motion.ts'
import { LANE, NIGHT, PIXEL_FONT, SCANLINE } from './src/night/palette.ts'

const s = (sec: number) => `${Math.round(sec * 1000)}ms`

/**
 * SURFACE TOKENS — the 7 chapter-aware colours. Every surface declares all 7.
 *
 * Components use them through Tailwind (bg-paper, text-ink, border-rule…), which read
 * CSS custom properties, so one attribute (data-surface) recolours everything inside it.
 * Each variable holds RGB channels ("238 240 243"), not a hex string, so Tailwind's
 * opacity modifiers (bg-paper/85, border-ink/25) keep working. `rule` carries its own
 * alpha and is used as a whole colour.
 *
 * `stage` is deliberately NOT here: it is a fixed hex (below), the SAME value as night's
 * paper. The head render sits on its own dark ground and headFrame.ts feathers its edge
 * to transparent, so whatever is behind it must be this one dark; a stage that shifted per
 * surface would draw a visible rectangle around his face. The hero puts the head straight
 * on the night surface (no card), which is why the two are one value.
 */
export type SurfaceTokens = {
  paper: string
  'paper-2': string
  ink: string
  'ink-2': string
  rule: string
  signal: string
  panel: string
}

/** The A1/A2 palette: the :root default, and the hero's surface. */
export const BASE_SURFACE: SurfaceTokens = {
  paper: '#EEF0F3',
  'paper-2': '#E2E5EA',
  ink: '#0A0B0D',
  'ink-2': '#2B2E35', // secondary text: 12:1 on paper — never thin grey
  rule: 'rgb(10 11 13 / 0.14)', // ink at 14%
  signal: '#E5370C', // 3.77:1 on paper → display sizes only; small text stays ink
  panel: '#F8F9FB', // cards, a step lighter than paper
}

/**
 * THE ROTATION (docs/rotation.md has the contrast table, every pair on every surface).
 * Chapters 01–03 rotate paper → red → slate, one change per section. Chapter 04 closes on red, then
 * the NIGHT SET card on `night` and the scanline sweep into the game carry the arrival: slate and night
 * are the same black, so the hand-off is a transition, not a change of tone.
 *
 *  - paper: BASE_SURFACE above (his A1/A2 palette).
 *  - red: his signal as a field. STATEMENT-ONLY: display type only. No body copy, no
 *    mono labels, no small numbers. Ink is near-black (4.58:1), the accent word is paper (3.77:1).
 *  - slate: full black #000000 (a deep blue #0F1E4A, then #202026, until 2026-12-11; the name stayed).
 *    Paper text 18.39:1; his signal 4.88:1, which clears AA for BODY text, so on the black surfaces
 *    signal is not display-only (scripts/contrast.mjs grades it per surface; red and paper stay display).
 *  - night: the hero's night and the finale. The same black and the same tokens as slate (the game's
 *    #050507 was 1.03:1 from black: two names for one colour), so it is defined as slate.
 * Tie-breaks between passing options were made by the taste skill (see docs/rotation.md).
 */
const SLATE: SurfaceTokens = {
  paper: '#000000',
  'paper-2': '#141418', // a 1.14:1 step above the surface, as before
  ink: '#EEF0F3',
  'ink-2': '#BDC1CA', // neutral (blue's #B9C3DB read lavender on a dark neutral): 11.64:1
  rule: 'rgb(238 240 243 / 0.18)',
  signal: '#E5370C',
  panel: '#17171B', // project cards: a 1.17:1 step above the surface, as before; card text 15.66:1
}

export const SURFACES: Record<string, SurfaceTokens> = {
  red: {
    paper: '#E5370C',
    'paper-2': '#E5370C',
    ink: '#0A0B0D',
    'ink-2': '#0A0B0D', // no secondary text on a statement surface
    rule: 'rgb(10 11 13 / 0.24)',
    signal: '#EEF0F3', // the accent word, display only
    panel: '#E5370C', // no cards on a statement surface
  },
  slate: SLATE,
  night: SLATE, // one black, one token set (see above)
}

/** Surfaces restricted to display type. The fixed chrome (header, labels) never adopts these. */
export const ROLES: Record<string, 'statement' | 'full'> = { red: 'statement' }

const channels = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(' ')

/** CSS custom properties for one surface. */
export const surfaceVars = (t: SurfaceTokens, statementOnly = false) => ({
  '--paper': channels(t.paper),
  '--paper-2': channels(t['paper-2']),
  '--ink': channels(t.ink),
  '--ink-2': channels(t['ink-2']),
  '--rule': t.rule,
  '--signal': channels(t.signal),
  '--panel': channels(t.panel),
  '--statement-only': statementOnly ? '1' : '0',
})

/**
 * DISPLAY TYPE: four steps and the wordmark (typography pass, 2026-12-08). Each step at least
 * ~1.35x the one below at every width from 390 to 1440 (s 22→32, m 34→64, chapter 56→150,
 * duality 72→288, or duality-stack 64→160 where duality stacks below sm). Two registers of one
 * family: CONDENSED (wdth 62 / 900) is the structural voice: chapters, the duality, the wordmark;
 * NORMAL (wdth 80 / 800, .statement) is the content voice. Generated as utilities by the plugin
 * below (text-display-s, …), each setting --track so an optical right edge can cancel it.
 *
 * size: [min rem, base rem, slope, unit, max rem] → clamp(min, base + slope·unit, max). Every clamp
 * keeps a rem term so text-only zoom still grows it (WCAG 1.4.4).
 */
type Register = 'condensed' | 'normal'
const DISPLAY: Record<string, { size: [number, number, number, 'vw' | 'svh', number]; leading: number; register: Register }> = {
  'display-s': { size: [1.375, 1, 1.5, 'vw', 2], leading: 1.05, register: 'normal' },
  'display-m': { size: [2.125, 1.25, 3.6, 'vw', 4], leading: 0.95, register: 'normal' },
  // THE STATEMENT STEP (2026-12-11): 68 px at 390, 150 at 1440, 187 at 1920. Statements are then FITTED TO THE
  // MEASURE (lib/fit.ts): this step is their size before the fit runs, and the fit's threshold (the fewest lines
  // that reach at least this size). Card titles and the footer ticker stay on display-m: not statements.
  'display-l': { size: [4.25, 2.34, 7.81, 'vw', 12], leading: 0.88, register: 'normal' },
  chapter: { size: [3.5, 1.25, 9, 'vw', 9.5], leading: 0.8, register: 'condensed' },
  // HERO DUALITY (BY DAY / BY NIGHT): one line each from sm; below sm each phrase stacks on two lines
  // (BY / DAY) at a size set by the longest word, NIGHT. Two tokens, one step.
  duality: { size: [4.5, 1, 14, 'vw', 18], leading: 0.8, register: 'condensed' },
  'duality-stack': { size: [4, 0.5, 30, 'vw', 10], leading: 0.8, register: 'condensed' },
  // the vertical wordmark is sized from viewport HEIGHT: its length runs along the screen's height
  wordmark: { size: [4, 1, 11, 'svh', 9], leading: 0.8, register: 'condensed' },
}

/**
 * TRACKING tightens with size. Per register, [px, em] points CHOSEN FROM SPECIMENS at real sizes
 * (rendered at each step's clamp ends, 0 … -0.03em; not derived from a formula): condensed caps read
 * even at 0 up to ~72px and need -0.02em from ~150px (the stems' gaps open up); normal-width caps
 * want +0.01em at 22px (solid, they clot) and -0.02em at 64px. Linear between, flat outside.
 */
const TRACK: Record<Register, [[number, number], [number, number]]> = {
  condensed: [
    [72, 0],
    [150, -0.02],
  ],
  normal: [
    [22, 0.01],
    [64, -0.02],
  ],
}
const trackAt = (r: Register, fs: number) => {
  const [[p0, t0], [p1, t1]] = TRACK[r]
  return t0 + (t1 - t0) * Math.min(1, Math.max(0, (fs - p0) / (p1 - p0)))
}
const round = (n: number, d = 4) => Number(n.toFixed(d))
/** A step's font-size clamp, and letter-spacing that hits trackAt() at both ends of it: a·em + k·unit
 *  solved through the two end sizes (font size is linear in the viewport unit), clamped between them. */
function displayStep({ size: [min, base, slope, unit, max], leading, register }: (typeof DISPLAY)[string]) {
  const fs = [min * 16, max * 16]
  const vp = fs.map((f) => ((f - base * 16) * 100) / slope) // viewport (px) where each end is reached
  const t = fs.map((f) => trackAt(register, f))
  // a·fs + k·vp/100 = t·fs at both ends; per em: a + k·q = t, with q = vp / 100 / fs
  const q = vp.map((v, i) => v / 100 / fs[i])
  const k = (t[1] - t[0]) / (q[1] - q[0])
  const a = t[0] - k * q[0]
  const lo = Math.min(...t)
  const hi = Math.max(...t)
  const track = lo === hi ? `${lo}em` : `clamp(${round(lo)}em, calc(${round(a)}em + ${round(k)}${unit}), ${round(hi)}em)`
  return {
    fontSize: `clamp(${min}rem, ${base}rem + ${slope}${unit}, ${max}rem)`,
    lineHeight: String(leading),
    '--track': track,
    letterSpacing: 'var(--track)',
  }
}

/**
 * OPTICAL MARGINS. MEASURED, do not round or tidy: the side bearings of Archivo's capitals and
 * figures, [left, right] in em, at the two registers exactly as set (condensed = wdth 62 / wght 900;
 * normal = wdth 100 / wght 800), no tracking. Measured 2026-12-08 from the real Google Fonts variable
 * file rendered in the DOM (Edge) at 800px: ink edge vs the glyph's box, pixel-scanned. Canvas
 * TextMetrics was tried first and rejected: Chromium quantises actualBoundingBoxLeft to 1/64em and was
 * off by up to 0.014em (T, a symmetric glyph, read 0.016 / 0.006; pixels read 0.015 / 0.015).
 * A display element names its first / last glyph (data-ink-l / data-ink-r, lib/ink.ts); the plugin
 * hangs it by that bearing, the right edge also cancelling the trailing tracking (--track).
 *
 * One glyph per ELEMENT, deliberately. A block that wraps hangs by its first (or last) line only.
 * Known case, left as is: stacked BY NIGHT (below sm, right-aligned, lines BY / NIGHT) hangs by T, so
 * the BY line ends ~0.025em (~3px at 125px) off the edge (Y overhangs, T doesn't). A per-word hang
 * can't simply move to the word spans: from sm they run inline, and a right margin on BY would widen
 * the word space by ~0.028em (~6px at 1440). Fixing it means a stacked-only rule beside the inline
 * one, a second system for 3px; not worth it.
 */
const INK: Record<Register, Record<string, [number, number]>> = {
  condensed: {
    '0': [0.026, 0.026],
    '1': [0.021, 0.005],
    '2': [0.025, 0.022],
    '3': [0.018, 0.024],
    '4': [0.01, 0.01],
    '5': [0.021, 0.022],
    '6': [0.026, 0.024],
    '7': [0.005, 0.005],
    '8': [0.016, 0.016],
    '9': [0.022, 0.028],
    A: [0, 0],
    B: [0.04, 0.009],
    C: [0.03, 0.024],
    D: [0.04, 0.03],
    E: [0.04, 0.022],
    F: [0.04, 0.004],
    G: [0.03, 0.034],
    H: [0.04, 0.039],
    I: [0.04, 0.041],
    J: [0.005, 0.029],
    K: [0.04, -0.005],
    L: [0.04, 0.009],
    M: [0.04, 0.04],
    N: [0.04, 0.039],
    O: [0.03, 0.03],
    P: [0.04, 0.005],
    Q: [0.03, 0.024],
    R: [0.04, 0.003],
    S: [0.025, 0.015],
    T: [0.015, 0.015],
    U: [0.035, 0.034],
    V: [0, 0],
    W: [0.003, 0.003],
    X: [-0.007, -0.007],
    Y: [-0.014, -0.01],
    Z: [0.015, 0.015],
  },
  normal: {
    '0': [0.045, 0.045],
    '1': [0.101, 0.04],
    '2': [0.05, 0.046],
    '3': [0.043, 0.044],
    '4': [0.026, 0.029],
    '5': [0.043, 0.045],
    '6': [0.046, 0.037],
    '7': [0.045, 0.041],
    '8': [0.043, 0.041],
    '9': [0.039, 0.045],
    A: [0.007, 0.007],
    B: [0.075, 0.041],
    C: [0.045, 0.043],
    D: [0.075, 0.045],
    E: [0.076, 0.048],
    F: [0.075, 0.038],
    G: [0.049, 0.066],
    H: [0.075, 0.074],
    I: [0.075, 0.075],
    J: [0.029, 0.074],
    K: [0.075, 0.018],
    L: [0.075, 0.019],
    M: [0.075, 0.075],
    N: [0.075, 0.074],
    O: [0.045, 0.045],
    P: [0.075, 0.023],
    Q: [0.045, 0.045],
    R: [0.075, 0.025],
    S: [0.044, 0.04],
    T: [0.024, 0.026],
    U: [0.072, 0.073],
    V: [0.015, 0.014],
    W: [0.007, 0.006],
    X: [0.007, 0.005],
    Y: [0.009, 0.009],
    Z: [0.026, 0.033],
  },
}
/**
 * TWO RAILS. The CONTENT MARGIN (.page-pad: 20 / 40 / 56px) carries everything readable. The CHROME
 * RAIL, near the viewport edge, carries the chrome: the spine (left), the wordmark (right) and the
 * masthead, both ends. One token, --rail (spacing: left-rail, right-rail, px-rail), so all three sit
 * on one line at each breakpoint. Bounded by the margin: the spine's ticks, playhead and chapter
 * label hang right of the rail and must clear the content (at 12px the label ends at 37px, inside
 * the 40px margin at md).
 *
 * Below md there is ONE margin. 12px of rail against a 20px margin reads as a smudge, not a system,
 * so the spine is not drawn there (LayerChrome) and the rail IS the content margin: the masthead
 * sits on page-pad's 20px. Two rails only where there is room for them.
 */
const RAIL = { base: '1.25rem' /* = .page-pad below md */, md: '0.75rem', xl: '1.25rem' }

/** The vertical wordmark's size: one value feeds both the type step and the gutter it needs. */
const WORDMARK_SIZE = displayStep(DISPLAY.wordmark).fontSize

/**
 * The vertical wordmark's cap line vs its box. MEASURED 2026-12-08 (Edge, 1440x900, 115px): set
 * vertical-rl at line-height 0.8, the box's right side is the line's OVER edge, and the cap tops sit
 * 4px (0.035em) inside it (ascender space less the negative half-leading). Hung by that so the INK,
 * not the box, is on the chrome rail.
 */
const WORDMARK_CAP_INSET = 0.035

/** The label's tracking: also how far a right-aligned label hangs inside its edge (label-flush-r). */
const LABEL_TRACK = '0.04em'

const token = (name: string) => `rgb(var(--${name}) / <alpha-value>)`

/**
 * DAY palette: cool off-white, near-black ink, one signal accent (amp-glow red-orange).
 * Type: two faces. Archivo (variable width axis: condensed 62/900 for structure, 80/800 for statements
 * and their accent word, normal for body; see DISPLAY) and JetBrains Mono (labels, numbers and chrome
 * only). Minimum size anywhere is 14px.
 */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        paper: token('paper'),
        'paper-2': token('paper-2'),
        ink: token('ink'),
        'ink-2': token('ink-2'),
        rule: 'var(--rule)',
        signal: token('signal'),
        panel: token('panel'),
        stage: '#000000', // FIXED, never a variable, = night paper: see the note above
        'stage-ink': '#EEF0F3', // FIXED: text on the stage (17.6:1), never follows a surface
        // NIGHT (the game): a fixed palette, ratios measured in src/night/palette.ts, the one source
        night: { ...NIGHT, pink: LANE[0].base, cyan: LANE[1].base, lime: LANE[2].base, amber: LANE[3].base, violet: LANE[4].base },
      },
      fontFamily: {
        display: ['Archivo', 'system-ui', 'sans-serif'],
        body: ['Archivo', 'system-ui', 'sans-serif'],
        sans: ['Archivo', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
        pixel: [PIXEL_FONT], // NIGHT only; the face is loaded by the NIGHT chunk (src/night/font.ts)
      },
      fontSize: {
        // Mono labels & numbers. Floor of the whole scale: 14px / 500.
        label: ['0.875rem', { lineHeight: '1.3', letterSpacing: LABEL_TRACK, fontWeight: '500' }],
        // Body
        body: ['1rem', { lineHeight: '1.6' }],
        'body-l': ['clamp(1.0625rem, 0.96rem + 0.42vw, 1.3125rem)', { lineHeight: '1.5' }],
        // Display steps are not here: DISPLAY above, generated as utilities by the plugin.
        // NIGHT: Press Start 2P on its 8px grid. DOM text is real pixels, not upscaled, so the floor
        // is 16 (8 is unreadable there and under the 14px rule); every size and leading is ×8.
        'px-16': ['16px', { lineHeight: '24px', letterSpacing: '0' }],
        'px-16-loose': ['16px', { lineHeight: '32px', letterSpacing: '0' }], // running text: pixel faces need the air
        'px-24': ['24px', { lineHeight: '32px', letterSpacing: '0' }],
        'px-32': ['32px', { lineHeight: '40px', letterSpacing: '0' }],
      },
      opacity: {
        dim: String(SCROLL_FX.dimTo), // services rows not under the pointer
      },
      letterSpacing: {
        label: LABEL_TRACK,
        /** The masthead name (Header): mono, spaced well past a label so it reads as a name, not a tag. */
        masthead: '0.24em',
      },
      transitionDuration: {
        quick: s(DUR.quick),
        standard: s(DUR.standard),
        grand: s(DUR.grand),
        ui: s(DUR.quick), // legacy alias
      },
      transitionTimingFunction: {
        enter: EASE.enter.css,
        state: EASE.state.css,
        scroll: EASE.scroll.css,
      },
      maxWidth: {
        page: '1440px',
      },
      spacing: {
        header: 'var(--header-h)', // h-header, pt-header, top-header …
        rail: 'var(--rail)', // the chrome rail (RAIL above): left-rail, right-rail, px-rail
      },
      zIndex: {
        chrome: '100',
        veil: '200',
      },
    },
  },
  plugins: [
    plugin(({ addBase, addUtilities, addComponents }) => {
      // :root carries the base surface; any [data-surface] subtree overrides it
      addBase({ ':root, [data-surface="paper"]': surfaceVars(BASE_SURFACE) })
      // one rule per rotation surface; [data-surface] on a Layer (or on the chrome: [data-chrome-surface], lib/wipe.ts)
      // the right gutter layer bodies keep clear for the wordmark (shown ≥ xl only)
      addBase({
        ':root': { '--gutter-r': '0px', '--rail': RAIL.base },
        '@media (min-width: 768px)': { ':root': { '--rail': RAIL.md } },
        // the gutter: the wordmark's line box, on the rail, plus 1.5rem clear of the content
        '@media (min-width: 1280px)': { ':root': { '--rail': RAIL.xl, '--gutter-r': `calc(${WORDMARK_SIZE} * 0.8 + var(--rail) + 1.5rem)` } },
      })
      // no mono labels on a statement-only surface: the per-layer chrome label disappears there
      addBase(
        Object.fromEntries(
          Object.entries(ROLES)
            .filter(([, r]) => r === 'statement')
            .map(([n]) => [`[data-surface="${n}"] [data-chrome-label]`, { display: 'none !important' }]),
        ),
      )
      addBase(
        Object.fromEntries(Object.entries(SURFACES).map(([n, s]) => [`[data-surface="${n}"]`, surfaceVars(s, ROLES[n] === 'statement')])),
      )
      // the display steps (text-display-s … text-wordmark): utilities, so sm:/lg: variants work
      addUtilities(Object.fromEntries(Object.entries(DISPLAY).map(([name, step]) => [`.text-${name}`, displayStep(step)])))
      // optical margins: a display hangs into the margin by its first / last glyph's measured bearing
      addUtilities({
        '[data-ink-l]': { marginLeft: 'calc(var(--ink-l, 0) * -1em)' },
        '[data-ink-r]': { marginRight: 'calc(var(--ink-r, 0) * -1em - var(--track, 0em))' },
        // a right-aligned mono label: its tracking trails the last character, so it sits one unit inside
        '.label-flush-r': { marginRight: `-${LABEL_TRACK}` },
        // the vertical wordmark: its cap line on the rail (WORDMARK_CAP_INSET)
        '.wordmark-on-rail': { marginRight: `-${WORDMARK_CAP_INSET}em` },
      })
      const REGISTER_CLASS: Record<Register, string> = { condensed: '.chapter-title', normal: '.statement' }
      for (const [reg, glyphs] of Object.entries(INK) as [Register, Record<string, [number, number]>][]) {
        const c = REGISTER_CLASS[reg]
        addBase(
          Object.fromEntries(
            Object.entries(glyphs).flatMap(([g, [l, r]]) => [
              [`${c}[data-ink-l="${g}"], ${c} [data-ink-l="${g}"]`, { '--ink-l': String(l) }],
              [`${c}[data-ink-r="${g}"], ${c} [data-ink-r="${g}"]`, { '--ink-r': String(r) }],
            ]),
          ),
        )
      }
      addComponents({
        // A statement: the CONTENT voice. Archivo wdth 80 / 800, caps (2026-12-11, from in-situ specimens: 100
        // read as a stock bold grotesque, 62-70 merged with the 62/900 chapter titles; 80 sits with them
        // without merging). Was 125, then 100. Size and tracking come from text-display-s / -m / -l.
        '.statement': {
          overflowWrap: 'anywhere',
          hyphens: 'auto',
          fontFamily: 'Archivo, system-ui, sans-serif',
          fontWeight: '800',
          fontStretch: '80%',
          textTransform: 'uppercase',
        },
        // Chapter titles, the duality and the alias: the STRUCTURAL voice, the condensed end of the axis.
        // Display words may break (hyphenated where the browser can) rather than overflow: at 200% text-only
        // ('anywhere', not 'break-word': statement words sit in inline-block masks, and only 'anywhere'
        // lets those shrink below the word's width)
        // zoom a single 10-letter word is wider than a 390px screen. At default size nothing breaks.
        '.chapter-title': {
          overflowWrap: 'anywhere',
          hyphens: 'auto',
          fontFamily: 'Archivo, system-ui, sans-serif',
          fontWeight: '900',
          fontStretch: '62%',
          textTransform: 'uppercase',
          textWrap: 'balance',
        },
        // The one accent word per statement: the statement's own Archivo 80/800, COLOUR carries it (2026-12-11).
        // Mono at 150 px read as a second typeface, not an emphasis; mono is the label and chrome voice only.
        '.accent-word': {
          fontFamily: 'Archivo, system-ui, sans-serif',
          fontWeight: '800',
          fontStretch: '80%',
          letterSpacing: 'inherit',
        },
        // NIGHT scanlines: 1px of black at 22% every 3px, one static overlay (the CRT treatment, nothing else)
        '.crt-scanlines': { backgroundImage: `repeating-linear-gradient(to bottom, ${SCANLINE} 0 1px, transparent 1px 3px)` },
        // Mono label: 14px / 500, ink — never thin grey.
        '.label': {
          fontFamily: '"JetBrains Mono", ui-monospace, monospace',
          fontSize: '0.875rem',
          fontWeight: '500',
          lineHeight: '1.3',
          letterSpacing: LABEL_TRACK,
          textTransform: 'uppercase',
        },
      })
    }),
  ],
} satisfies Config
