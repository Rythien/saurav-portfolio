import type { Config } from 'tailwindcss'
import plugin from 'tailwindcss/plugin.js' // explicit file: scripts/contrast.mjs imports this config under Node ESM
import { DUR, EASE, SCROLL_FX } from './src/lib/motion.ts'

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
 * Chapters 01–03 rotate paper → red → blue, one change per section. Chapter 04 is the
 * site's single descent, into `night`, the game's own near-black.
 *
 *  - paper: BASE_SURFACE above (his A1/A2 palette).
 *  - red: his signal as a field. STATEMENT-ONLY: display type only. No body copy, no
 *    mono labels, no small numbers. Ink is near-black (4.58:1), the accent word is paper (3.77:1).
 *  - blue: a deep blue-ink, not the reference's. His signal stays the one accent (3.74:1,
 *    display only); body text is paper (14.10:1).
 *  - night: chapter 04 only, the game's #050507.
 * Tie-breaks between passing options were made by the taste skill (see docs/rotation.md).
 */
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
  blue: {
    paper: '#0F1E4A',
    'paper-2': '#16285C',
    ink: '#EEF0F3',
    'ink-2': '#B9C3DB',
    rule: 'rgb(238 240 243 / 0.18)',
    signal: '#E5370C',
    panel: '#18295E',
  },
  night: {
    paper: '#050507',
    'paper-2': '#0E0E12',
    ink: '#EEF0F3',
    'ink-2': '#B4B8C2',
    rule: 'rgb(238 240 243 / 0.16)',
    signal: '#E5370C',
    panel: '#121218',
  },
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

/** The vertical wordmark's size: one value feeds both the type token and the gutter it needs. */
const WORDMARK_SIZE = 'clamp(4rem, 1rem + 11svh, 9rem)'

const token = (name: string) => `rgb(var(--${name}) / <alpha-value>)`

/**
 * DAY palette: cool off-white, near-black ink, one signal accent (amp-glow red-orange).
 * Type: two faces. Archivo (variable width axis, used wide + bold for statements,
 * normal width for body) and JetBrains Mono (labels, numbers, and the single accent
 * word per statement). Minimum size anywhere is 14px.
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
        stage: '#050507', // FIXED, never a variable, = night paper: see the note above
        'stage-ink': '#EEF0F3', // FIXED: text on the stage (17.6:1), never follows a surface
      },
      fontFamily: {
        display: ['Archivo', 'system-ui', 'sans-serif'],
        body: ['Archivo', 'system-ui', 'sans-serif'],
        sans: ['Archivo', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      fontSize: {
        // Mono labels & numbers. Floor of the whole scale: 14px / 500.
        label: ['0.875rem', { lineHeight: '1.3', letterSpacing: '0.04em', fontWeight: '500' }],
        // Body
        body: ['1rem', { lineHeight: '1.6' }],
        'body-l': ['clamp(1.0625rem, 0.96rem + 0.42vw, 1.3125rem)', { lineHeight: '1.5' }],
        // Statements (wide, bold, caps, tight)
        'display-xs': ['clamp(1.25rem, 0.9rem + 1.2vw, 2rem)', { lineHeight: '1.05', letterSpacing: '-0.02em' }],
        'display-s': ['clamp(1.75rem, 1.1rem + 2.4vw, 3.25rem)', { lineHeight: '0.98', letterSpacing: '-0.03em' }],
        'display-m': ['clamp(2rem, 0.75rem + 4.2vw, 4.5rem)', { lineHeight: '0.95', letterSpacing: '-0.035em' }],
        // Hero statement at ≥lg: sized to its column (container query) so it is always exactly two lines.
        // 6.75cqi = 100 / 14.5em (measured width of the longer line) with ~2% spare.
        // Clamped between rem bounds so text-only zoom grows it (WCAG 1.4.4): at default text size the
        // cqi term always wins (2.25rem = 36px sits under the 36.9px it produces at 1024), so the two-line
        // fit holds; at 200% text-only zoom the floor (72px) wins and the statement wraps to more lines.
        'display-fit': ['clamp(2.25rem, 6.75cqi, 6.5rem)', { lineHeight: '0.92', letterSpacing: '-0.04em' }],
        // CHAPTER REGISTER (typography skill): Archivo condensed (wdth 62) at 900. Past the old 6.5rem
        // ceiling, viewport-scaled, but every clamp() keeps a rem term so text still grows with zoom (WCAG 1.4.4).
        'chapter-xl': ['clamp(3.5rem, 1.25rem + 10.5vw, 13rem)', { lineHeight: '0.8', letterSpacing: '-0.01em' }],
        'chapter-l': ['clamp(3rem, 1rem + 9vw, 10rem)', { lineHeight: '0.8', letterSpacing: '-0.01em' }],
        // the vertical wordmark is sized from viewport HEIGHT: its length runs along the screen's height
        wordmark: [WORDMARK_SIZE, { lineHeight: '0.8', letterSpacing: '-0.01em' }],
        // HERO DUALITY (BY DAY / BY NIGHT): the chapter register, past chapter-xl. One line each from sm;
        // below sm each phrase stacks on two lines (BY / DAY) at a size set by the longest word, NIGHT.
        duality: ['clamp(4.5rem, 1rem + 14vw, 18rem)', { lineHeight: '0.8', letterSpacing: '-0.01em' }],
        'duality-stack': ['clamp(4rem, 0.5rem + 30vw, 10rem)', { lineHeight: '0.8', letterSpacing: '-0.01em' }],
        'display-l': ['clamp(2.25rem, 0.6rem + 5.4vw, 6.5rem)', { lineHeight: '0.92', letterSpacing: '-0.04em' }],
      },
      opacity: {
        dim: String(SCROLL_FX.dimTo), // services rows not under the pointer
      },
      letterSpacing: {
        tightest: '-0.04em',
        label: '0.04em',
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
      // one rule per rotation surface; [data-surface] on a Layer (or <html>, for the chrome)
      // the right gutter layer bodies keep clear for the wordmark (shown ≥ xl only)
      addBase({ ':root': { '--gutter-r': '0px' }, '@media (min-width: 1280px)': { ':root': { '--gutter-r': `calc(${WORDMARK_SIZE} * 0.8 + 2.5rem)` } } })
      // no mono labels on a statement-only surface: the per-layer chrome label disappears there
      addBase(Object.fromEntries(Object.entries(ROLES).filter(([, r]) => r === 'statement').map(([n]) => [`[data-surface="${n}"] [data-chrome-label]`, { display: 'none !important' }])))
      addBase(Object.fromEntries(Object.entries(SURFACES).map(([n, s]) => [`[data-surface="${n}"]`, surfaceVars(s, ROLES[n] === 'statement')])))
      addUtilities({
        '.stretch-wide': { 'font-stretch': '125%' },
        '.stretch-normal': { 'font-stretch': '100%' },
      })
      addComponents({
        // A statement: wide grotesk, caps, tight. Size comes from a display-* token.
        '.statement': {
          overflowWrap: 'anywhere',
          hyphens: 'auto',
          fontFamily: 'Archivo, system-ui, sans-serif',
          fontWeight: '800',
          fontStretch: '125%',
          textTransform: 'uppercase',
        },
        // Chapter titles and the alias: the condensed end of the same Archivo axis A1/A2 use wide.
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
        // The one accent word per statement: mono, signal.
        '.accent-word': {
          fontFamily: '"JetBrains Mono", ui-monospace, monospace',
          fontWeight: '500',
          fontStretch: '100%',
          letterSpacing: '-0.06em',
        },
        // Mono label: 14px / 500, ink — never thin grey.
        '.label': {
          fontFamily: '"JetBrains Mono", ui-monospace, monospace',
          fontSize: '0.875rem',
          fontWeight: '500',
          lineHeight: '1.3',
          letterSpacing: '0.04em',
          textTransform: 'uppercase',
        },
      })
    }),
  ],
} satisfies Config
