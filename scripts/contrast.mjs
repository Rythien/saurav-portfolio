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
  ['pill label (paper on ink)', 'paper', 'ink', 'body', 'Contact / See the work / Visit site'],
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
    // SIGNAL's threshold depends on the surface: display-only (3:1) where it is under 4.5:1 (paper, red's
    // accent), body-capable (4.5:1) where it clears AA (the black surfaces: 4.88:1). Measured here, per
    // surface, so a future surface gets the right rule without anyone remembering to set it.
    const signalBody = pair === 'signal on surface' && !statement && r >= 4.5
    const k = statement && pair === 'ink on surface' ? 'display' : signalBody ? 'body' : kind
    const need = NEED[k] ?? null
    rows.push({
      surface,
      pair: statement && pair === 'ink on surface' ? 'ink on surface (display only)' : pair,
      fg, bg, r, need,
      verdict: need == null ? 'decorative' : r >= need ? 'pass' : 'FAIL',
      use: statement && pair === 'ink on surface' ? 'statement display type only: no body, no labels, no small numbers' : pair === 'signal on surface' ? (signalBody ? 'accent; body-size text allowed on this surface' : 'the one accent word per statement, display only here') : use,
    })
  }
}

console.log('| surface | pair | fg | bg | ratio | needs | verdict | used for |')
console.log('|---|---|---|---|---|---|---|---|')
for (const x of rows) console.log(`| ${x.surface} | ${x.pair} | ${x.fg} | ${x.bg} | ${x.r.toFixed(2)}:1 | ${x.need ? x.need + ':1' : '—'} | ${x.verdict} | ${x.use} |`)
// WIPE MIDPOINTS. Mid-wipe, the one thing drawn across two surfaces is the OUTGOING layer's chrome copy
// (components/Layer.tsx): it rides above the torn band, which paints the INCOMING surface's colour, so
// the spine and wordmark don't get cut by the tear. So for every wipe in page order (src/App.tsx):
// the outgoing ink over the incoming paper, as the spine label (14px mono: 4.5:1) and the wordmark
// (display: 3:1). Transient (the band is 350 px and passes in a moment): reported, not a build gate.
// The header is opaque in its own surface, so it is never a cross-surface pair.
const ORDER = ['night', 'red', 'slate', 'paper', 'slate', 'red', 'paper', 'slate', 'red', 'paper', 'red', 'night'] // the hero's still night layer first
const tok = (n) => (n === 'paper' ? BASE_SURFACE : SURFACES[n])
const mid = []
for (let i = 1; i < ORDER.length; i++) {
  const out = ORDER[i - 1], inc = ORDER[i]
  const fg = tok(out).ink, bg = tok(inc).paper, r = ratio(fg, bg)
  const label = ROLES[out] !== 'statement' // the spine label is hidden on a statement-only surface
  mid.push({ wipe: `${out} → ${inc}`, fg, bg, r, label })
}
console.log('\n**Wipe midpoints** (outgoing chrome over the incoming band; transient, reported):\n')
console.log('| wipe | outgoing ink | incoming surface | ratio | spine label (4.5:1) | wordmark (3:1) |')
console.log('|---|---|---|---|---|---|')
const seen = new Set()
for (const m of mid) {
  if (seen.has(m.wipe)) continue
  seen.add(m.wipe)
  console.log(`| ${m.wipe} | ${m.fg} | ${m.bg} | ${m.r.toFixed(2)}:1 | ${m.label ? (m.r >= 4.5 ? 'pass' : 'below') : 'hidden on red'} | ${m.r >= 3 ? 'pass' : 'below'} |`)
}
const fails = rows.filter((x) => x.verdict === 'FAIL')
console.log(fails.length ? `\nFAIL: ${fails.length} pair(s)` : `\nAll ${rows.filter((x) => x.need).length} graded pairs pass.`)
process.exit(fails.length ? 1 : 0)
