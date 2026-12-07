// Contrast table: every text/UI pair on every surface, read from tailwind.config.ts.
// Usage: node scripts/contrast.mjs   (Node 24 strips the TS types; exits 1 on any failure)
import { BASE_SURFACE, SURFACES, ROLES } from '../tailwind.config.ts'

const lum = (hex) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}
// translucent rule colours flattened over the surface they sit on
const flatten = (c, bg) => {
  const m = c.match(/rgb\((\d+)\s+(\d+)\s+(\d+)\s*\/\s*([\d.]+)\)/)
  if (!m) return c
  const [r, g, b, a] = [+m[1], +m[2], +m[3], +m[4]]
  const [R, G, B] = [1, 3, 5].map((i) => parseInt(bg.slice(i, i + 2), 16))
  return '#' + [r * a + R * (1 - a), g * a + G * (1 - a), b * a + B * (1 - a)].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase()
}

// [pair, fg token, bg token, kind, used for]. body ≥ 4.5, display ≥ 3, ui ≥ 3, deco = reported only
const PAIRS = [
  ['ink on surface', 'ink', 'paper', 'body', 'paragraphs, mono labels (14px), nav, numbers'],
  ['ink-2 on surface', 'ink-2', 'paper', 'body', 'secondary paragraphs'],
  ['signal on surface', 'signal', 'paper', 'display', 'the one accent word per statement'],
  ['ink on panel', 'ink', 'panel', 'body', 'card text'],
  ['ink-2 on panel', 'ink-2', 'panel', 'body', 'card secondary text'],
  ['pill label (paper on ink)', 'paper', 'ink', 'body', 'Contact / See the work / Visit site, cursor label'],
  ['pill edge (ink vs surface)', 'ink', 'paper', 'ui', 'pill shape against the surface'],
  ['focus ring (signal vs surface)', 'signal', 'paper', 'ui', ':focus-visible outline'],
  ['rule vs surface', 'rule', 'paper', 'deco', 'hairlines (decorative: reported, not graded)'],
]
const NEED = { body: 4.5, display: 3, ui: 3 }

const rows = []
for (const [surface, t] of Object.entries({ paper: BASE_SURFACE, ...SURFACES })) {
  const statement = ROLES[surface] === 'statement'
  for (const [pair, fgT, bgT, kind, use] of PAIRS) {
    const bg = t[bgT]
    const fg = flatten(t[fgT], bg)
    const r = ratio(fg, bg)
    if (statement && pair !== 'ink on surface' && (kind === 'body' || pair.startsWith('pill'))) {
      rows.push({ surface, pair, fg, bg, r, need: null, verdict: 'not allowed here', use: 'statement-only surface: never drawn' })
      continue
    }
    const k = statement && pair === 'ink on surface' ? 'display' : kind
    const need = NEED[k] ?? null
    rows.push({
      surface,
      pair: statement && pair === 'ink on surface' ? 'ink on surface (display only)' : pair,
      fg, bg, r, need,
      verdict: need == null ? 'decorative' : r >= need ? 'pass' : 'FAIL',
      use: statement && pair === 'ink on surface' ? 'statement display type only: no body, no labels, no small numbers' : use,
    })
  }
}

console.log('| surface | pair | fg | bg | ratio | needs | verdict | used for |')
console.log('|---|---|---|---|---|---|---|---|')
for (const x of rows) console.log(`| ${x.surface} | ${x.pair} | ${x.fg} | ${x.bg} | ${x.r.toFixed(2)}:1 | ${x.need ? x.need + ':1' : '—'} | ${x.verdict} | ${x.use} |`)
const fails = rows.filter((x) => x.verdict === 'FAIL')
console.log(fails.length ? `\nFAIL: ${fails.length} pair(s)` : `\nAll ${rows.filter((x) => x.need).length} graded pairs pass.`)
process.exit(fails.length ? 1 : 0)
