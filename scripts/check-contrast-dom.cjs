/**
 * RENDERED CONTRAST CHECK: the display-only rule, enforced on the real page.
 *
 * For every visible text element, at 1440 and 390, at scroll stops through the whole page:
 * the computed text colour (alpha-blended) against the colour actually behind it (the
 * nearest painted ancestor, alpha-blended down to an opaque one), then WCAG 2.x:
 *   - below 3:1                       → FAIL
 *   - below 4.5:1 and not large text  → FAIL   (large = ≥24px, or ≥18.66px at weight ≥700)
 * The two sub-4.5 pairs in the rotation (paper on red 3.77:1, signal on blue 3.74:1) are
 * exactly what this catches when .accent-word or a red surface meets small text.
 *
 * Usage:
 *   node scripts/check-contrast-dom.cjs [baseUrl]   against a running server
 *   node scripts/check-contrast-dom.cjs --preview   builds nothing; serves dist/ itself
 * Exit code 1 on any failure.
 */
const { launch, contextOptions, ENGINE } = require('./lib/browser.cjs')
console.log(`engine: ${ENGINE}`)
void contextOptions
const { spawn } = require('node:child_process')

const STOPS = 14

async function withServer(fn) {
  if (!process.argv.includes('--preview')) return fn(process.argv[2] || 'http://localhost:5173/')
  const port = 4175
  const srv = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', String(port), '--strictPort'], { stdio: 'ignore' })
  try {
    for (let i = 0; i < 60; i++) {
      try {
        if ((await fetch(`http://localhost:${port}/`)).ok) break
      } catch {}
      await new Promise((r) => setTimeout(r, 250))
    }
    return await fn(`http://localhost:${port}/`)
  } finally {
    srv.kill()
  }
}

withServer(async (base) => {
  const browser = await launch()
  const failures = new Map()
  let checked = 0
  for (const vp of [{ w: 1440, h: 900 }, { w: 390, h: 844 }]) {
    // reduced motion: final colours, no wipe clips, no fades mid-way
    const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, reducedMotion: 'reduce' })
    await ctx.addInitScript(() => sessionStorage.setItem('saurav:intro-seen', '1'))
    const page = await ctx.newPage()
    await page.goto(base, { waitUntil: 'networkidle' })
    await page.evaluate(() => document.fonts.ready)
    // entrance fades (reduced motion still fades the hero in, from opacity 0): graded at rest, not skipped as invisible
    await page.waitForFunction(() => [...document.querySelectorAll('[data-rise], [data-phrase], [data-stage]')].every((e) => getComputedStyle(e).opacity === '1'), null, { timeout: 10000 })
    if (process.argv.includes('--selftest')) {
      // plant the exact violation the rule exists for: body-size paper text on the red surface
      await page.evaluate(() => {
        const d = document.createElement('div')
        d.dataset.surface = 'red'
        d.className = 'bg-paper text-signal'
        d.style.cssText = 'position:fixed;left:0;top:200px;z-index:999;font-size:16px;font-weight:400'
        d.textContent = 'selftest: body-size accent on red'
        document.body.appendChild(d)
      })
    }
    const max = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)
    for (let k = 0; k <= STOPS; k++) {
      await page.evaluate((y) => window.scrollTo(0, y), Math.round((max * k) / STOPS))
      await page.waitForTimeout(250)
      const res = await page.evaluate(() => {
        const parse = (c) => {
          const m = c.match(/rgba?\(([^)]+)\)/)
          if (!m) return null
          const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number)
          return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]
        }
        const over = (top, under) => [0, 1, 2].map((i) => top[i] * top[3] + under[i] * (1 - top[3]))
        const lum = (c) => {
          const [r, g, b] = c.map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
          return 0.2126 * r + 0.7152 * g + 0.0722 * b
        }
        const ratio = (a, b) => {
          const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
          return (x + 0.05) / (y + 0.05)
        }
        // colour actually behind an element: walk up, compositing translucent fills
        const backdrop = (el) => {
          const stack = []
          for (let e = el; e; e = e.parentElement) {
            const cs = getComputedStyle(e)
            // the previous surface's chrome copy (components/Layer.tsx) is a sibling ABOVE its colour
            // field (so the torn band can sit between them): its backdrop is its own surface's paper
            if (e.hasAttribute('data-layer-under')) {
              const ch = cs.getPropertyValue('--paper').trim()
              if (ch) {
                stack.push([...ch.split(/\s+/).map(Number), 1])
                break
              }
            }
            if (cs.backgroundImage !== 'none' && !cs.backgroundImage.startsWith('linear-gradient(transparent')) return null // image/gradient: not decidable here
            const c = parse(cs.backgroundColor)
            if (c && c[3] > 0) {
              stack.push(c)
              if (c[3] >= 1) break
            }
          }
          let base = [255, 255, 255]
          for (let i = stack.length - 1; i >= 0; i--) base = over(stack[i], base)
          return base
        }
        const out = []
        let n = 0
        for (const el of document.querySelectorAll('body *')) {
          if (![...el.childNodes].some((t) => t.nodeType === 3 && t.textContent.trim())) continue
          if (el.closest('.sr-only, [aria-hidden="true"] .sr-only')) continue
          const cs = getComputedStyle(el)
          if (cs.visibility === 'hidden' || cs.display === 'none' || parseFloat(cs.opacity) === 0) continue
          const r = el.getBoundingClientRect()
          if (!r.width || !r.height || r.bottom < 0 || r.top > innerHeight) continue
          let bg = backdrop(el)
          if (!bg) continue
          const fgRaw = parse(cs.color)
          const size = parseFloat(cs.fontSize)
          const weight = parseInt(cs.fontWeight, 10)
          const large = size >= 24 || (size >= 18.66 && weight >= 700)
          // mix-blend-mode: difference (the hero's chrome, sections/HeroSection.tsx) draws |fg − backdrop|,
          // and fixed chrome crosses that section's split, so grade the drawn colour over EVERY surface in
          // the blended group's section and keep the worst. Anything else: fg composited over its backdrop.
          let blend = null
          for (let e = el; e && !blend; e = e.parentElement) if (getComputedStyle(e).mixBlendMode === 'difference') blend = e
          const grounds = [bg]
          if (blend) {
            const section = blend.closest('section') ?? blend.parentElement
            for (const s of section.querySelectorAll('[data-surface]')) {
              const c = parse(getComputedStyle(s).backgroundColor)
              if (c && c[3] >= 1 && !blend.contains(s)) grounds.push(c.slice(0, 3))
            }
            // grounds painted by a filter (the hero's torn band): their colour is declared, "r g b"
            for (const s of section.querySelectorAll('[data-ground]')) grounds.push(s.dataset.ground.trim().split(/\s+/).map(Number))
          }
          let fg = over(fgRaw, bg)
          let cr = Infinity
          for (const g of grounds) {
            const drawn = blend ? [0, 1, 2].map((i) => Math.abs(fgRaw[i] - g[i]) * fgRaw[3] + g[i] * (1 - fgRaw[3])) : over(fgRaw, g)
            const r0 = ratio(drawn, g)
            if (r0 < cr) {
              cr = r0
              fg = drawn
              bg = g
            }
          }
          n++
          const hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase()
          if (cr < 3 || (cr < 4.5 && !large)) {
            out.push(`${cr.toFixed(2)}:1 ${hex(fg)} on ${hex(bg)} at ${size}px/${weight} "${el.textContent.trim().replace(/\s+/g, ' ').slice(0, 40)}" <${el.tagName.toLowerCase()} class="${String(el.className).slice(0, 60)}">`)
          }
        }
        return { out, n }
      })
      checked += res.n
      for (const f of res.out) failures.set(`[${vp.w}] ${f}`, true)
    }
    await ctx.close()
  }
  await browser.close()
  console.log(`checked ${checked} text placements at 1440 and 390, ${STOPS + 1} scroll stops each`)
  if (failures.size) {
    console.log(`FAIL: ${failures.size} placement(s) below the WCAG threshold for their size:`)
    for (const f of failures.keys()) console.log('  ✗ ' + f)
    process.exit(1)
  }
  console.log('PASS: every text placement meets 4.5:1, or 3:1 as large text (≥24px, or ≥18.66px at ≥700)')
}).catch((e) => {
  console.error(e)
  process.exit(1)
})
