import type { Config } from 'tailwindcss'
import plugin from 'tailwindcss/plugin'
import { DUR, EASE } from './src/lib/motion'

const s = (sec: number) => `${Math.round(sec * 1000)}ms`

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
        paper: '#EEF0F3',
        'paper-2': '#E2E5EA',
        ink: '#0A0B0D',
        'ink-2': '#2B2E35', // secondary text: 12:1 on paper — never thin grey
        rule: 'rgb(10 11 13 / 0.14)',
        signal: '#E5370C', // 3.7:1 on paper → display sizes only; small text stays ink
        stage: '#060607', // dark stage the head sits in (its render is on black)

        // ── Legacy tokens: only the not-yet-reworked sections (About/Services/Projects/Marquee) use these. Removed in A2.
        surface: '#0A0A0A',
        card: '#121212',
        elevated: '#1A1A1A',
        line: 'rgba(244,241,234,0.10)',
        muted: '#A39E94',
        fg: '#F4F1EA',
        brass: '#C9A227',
        ember: '#FF5A36',
        mint: '#C9A227',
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
        'display-s': ['clamp(1.75rem, 1.1rem + 2.4vw, 3.25rem)', { lineHeight: '0.98', letterSpacing: '-0.03em' }],
        'display-m': ['clamp(2rem, 0.75rem + 4.2vw, 4.5rem)', { lineHeight: '0.95', letterSpacing: '-0.035em' }],
        // Hero statement at ≥lg: sized to its column (container query) so it is always exactly two lines.
        // 6.75cqi = 100 / 14.5em (measured width of the longer line) with ~2% spare.
        'display-fit': ['var(--fit, 6.75cqi)', { lineHeight: '0.92', letterSpacing: '-0.04em' }],
        'display-l': ['clamp(2.25rem, 0.6rem + 5.4vw, 6.5rem)', { lineHeight: '0.92', letterSpacing: '-0.04em' }],
      },
      letterSpacing: {
        tightest: '-0.04em',
        label: '0.04em',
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
      boxShadow: {
        lift: '0 24px 60px rgba(0,0,0,0.55)',
      },
    },
  },
  plugins: [
    plugin(({ addUtilities, addComponents }) => {
      addUtilities({
        '.stretch-wide': { 'font-stretch': '125%' },
        '.stretch-normal': { 'font-stretch': '100%' },
      })
      addComponents({
        // A statement: wide grotesk, caps, tight. Size comes from a display-* token.
        '.statement': {
          fontFamily: 'Archivo, system-ui, sans-serif',
          fontWeight: '800',
          fontStretch: '125%',
          textTransform: 'uppercase',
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
