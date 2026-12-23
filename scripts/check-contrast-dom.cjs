/**
 * RENDERED CONTRAST CHECK: the display-only rule, enforced on the real page.
 *
 * For every visible text element, at 1440 and 390, at scroll stops through the whole page:
 * the computed text colour (alpha-blended) against the colour actually behind it (the
 * nearest painted ancestor, alpha-blended down to an opaque one), then WCAG 2.x:
 *   - below 3:1                       → FAIL
 *   - below 4.5:1 and not large text  → FAIL   (large = ≥24px, or ≥18.66px at weight ≥700)
 * The sub-4.5 pairs in the rotation (paper on red 3.77:1, signal on paper 3.77:1; signal on the black
 * surfaces is 4.88:1 and passes as body) are
 * exactly what this catches when .accent-word or a red surface meets small text.
 *
 * Plus TEXT OVER PLATES, graded against the rendered pixels behind each glyph (gradePlates below).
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

/** In-page: every visible text placement, graded against the colour actually behind it. */
const GRADE = () => {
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
}


/**
 * TEXT OVER PLATES, against the RENDERED PIXELS (components/Plate.tsx). A plate is a photo behind a
 * statement, so the surface colour says nothing about what a glyph is drawn over. Full motion (the
 * plate drifts at 0.9× and the type overtakes it, so what is under a word changes with scroll): for
 * every plate, at every 30 px of scroll where its statement overlaps it and its layer's wipe is fully
 * open, take each character's box clipped to the plate, hide the text, screenshot the plate 1:1, and
 * grade the glyph colour against EVERY pixel under its box. The worst pixel is the ratio; the usual
 * thresholds apply (3:1 large, 4.5:1 otherwise). The fixed header's strip is skipped (nothing under it
 * is visible). `--stills <dir>`: the worst position of each crossing, annotated, as a PNG.
 */
const PLATE_VIEWPORTS = [
  { w: 1440, h: 900 },
  { w: 390, h: 844 },
  { w: 1280, h: 800 },
  { w: 1920, h: 1080 },
  { w: 1024, h: 768 }, // md to xl: where a plate switches between beside and below
]
async function gradePlates(browser, base, failures) {
  const { decodePng } = require('./lib/png.cjs')
  const si = process.argv.indexOf('--stills')
  const stillsDir = si > 0 ? process.argv[si + 1] : null
  const lum = (c) => {
    const [r, g, b] = c.map((v) => v / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const ratio = (a, b) => {
    const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p)
    return (x + 0.05) / (y + 0.05)
  }
  const report = []
  for (const vp of PLATE_VIEWPORTS) {
    const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, deviceScaleFactor: 1 })
    await ctx.addInitScript(() => sessionStorage.setItem('saurav:intro-seen', '1'))
    const page = await ctx.newPage()
    await page.goto(base, { waitUntil: 'networkidle' })
    await page.evaluate(() => document.fonts.ready)
    const go = async (y) => {
      await page.evaluate((yy) => (window.__lenis ? window.__lenis.scrollTo(yy, { immediate: true, force: true }) : window.scrollTo(0, yy)), y)
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
      await page.waitForTimeout(40)
    }
    // load every (lazy) plate before grading
    const H = await page.evaluate(() => document.documentElement.scrollHeight)
    for (let y = 0; y < H; y += 600) await go(y)
    await page.waitForFunction(() => [...document.querySelectorAll('[data-plate] img')].every((i) => i.complete && i.naturalWidth), null, { timeout: 15000 })
    const plates = await page.evaluate(() =>
      [...document.querySelectorAll('[data-plate]')].map((p) => {
        const r = p.parentElement.getBoundingClientRect()
        return { top: r.top + scrollY, bottom: r.bottom + scrollY, name: p.querySelector('img').getAttribute('src').split('/').pop().replace(/[-.].*$/, '').slice(0, 3) }
      }),
    )
    for (let pi = 0; pi < plates.length; pi++) {
      const pl = plates[pi]
      let worst = null
      let positions = 0
      for (let y = Math.max(0, Math.round(pl.top - vp.h)); y <= pl.bottom; y += 30) {
        await go(y)
        const g = await page.evaluate((pi) => {
          const plate = document.querySelectorAll('[data-plate]')[pi]
          const layer = plate.closest('[data-layer]')
          const body = layer.querySelector('[data-layer-body]')
          const inset = parseFloat((getComputedStyle(body).clipPath.match(/(?:inset\(|path\(.M ?0 )([-\d.]+)/) || [0, 0])[1])
          if (inset > 0.5) return null // still wiping in: graded once fully open
          const pr = plate.getBoundingClientRect()
          const header = document.querySelector('header')
          const headBottom = header && getComputedStyle(header).position === 'fixed' ? header.getBoundingClientRect().bottom : 0
          const top = Math.max(pr.top, headBottom, 0)
          const bottom = Math.min(pr.bottom, innerHeight)
          const left = Math.max(pr.left, 0)
          const right = Math.min(pr.right, innerWidth)
          if (bottom - top < 2 || right - left < 2) return null
          const statement = plate.parentElement.parentElement.lastElementChild
          const glyphs = []
          const tw = document.createTreeWalker(statement, NodeFilter.SHOW_TEXT)
          for (let n = tw.nextNode(); n; n = tw.nextNode()) {
            const el = n.parentElement
            const cs = getComputedStyle(el)
            if (cs.visibility === 'hidden' || +cs.opacity === 0 || el.closest('.sr-only')) continue
            const fg = cs.color.match(/[\d.]+/g).slice(0, 3).map(Number)
            const size = parseFloat(cs.fontSize)
            const large = size >= 24 || (size >= 18.66 && parseInt(cs.fontWeight, 10) >= 700)
            // a word still rising out of its mask (components/Statement.tsx) is not drawn yet: skip it
            const w = el.closest('[data-word]')
            if (w && Math.abs(new DOMMatrix(getComputedStyle(w).transform === 'none' ? undefined : getComputedStyle(w).transform).f) > 0.5) continue
            const word = (w || el).textContent.trim()
            const rg = document.createRange()
            for (let i = 0; i < n.textContent.length; i++) {
              if (!n.textContent[i].trim()) continue
              rg.setStart(n, i)
              rg.setEnd(n, i + 1)
              const r = rg.getBoundingClientRect()
              const x0 = Math.max(r.left, left), x1 = Math.min(r.right, right), y0 = Math.max(r.top, top), y1 = Math.min(r.bottom, bottom)
              if (x1 - x0 >= 1 && y1 - y0 >= 1) glyphs.push({ x0, x1, y0, y1, fg, large, ch: n.textContent[i], word })
            }
          }
          if (!glyphs.length) return null
          statement.setAttribute('data-hide-text', '')
          return { clip: { x: Math.floor(left), y: Math.floor(top), width: Math.ceil(right) - Math.floor(left), height: Math.ceil(bottom) - Math.floor(top) }, glyphs }
        }, pi)
        if (!g) continue
        positions++
        await page.addStyleTag({ content: '[data-hide-text], [data-hide-text] * { color: transparent !important; -webkit-text-fill-color: transparent !important }' })
        await page.waitForTimeout(30)
        const png = decodePng(await page.screenshot({ clip: g.clip }))
        await page.evaluate(() => {
          document.querySelector('[data-hide-text]')?.removeAttribute('data-hide-text')
          document.querySelectorAll('style').forEach((s) => s.textContent.startsWith('[data-hide-text]') && s.remove())
        })
        for (const gl of g.glyphs) {
          let min = Infinity
          for (let py = Math.floor(gl.y0 - g.clip.y); py < Math.ceil(gl.y1 - g.clip.y) && py < png.height; py++)
            for (let px = Math.floor(gl.x0 - g.clip.x); px < Math.ceil(gl.x1 - g.clip.x) && px < png.width; px++) {
              if (px < 0 || py < 0) continue
              const r = ratio(gl.fg, png.rgb(px, py))
              if (r < min) min = r
            }
          const need = gl.large ? 3 : 4.5
          if (!worst || min / need < worst.ratio / worst.need) worst = { ratio: min, need, y, word: gl.word, ch: gl.ch, box: gl }
        }
      }
      const where = `[${vp.w}] plate ${pi + 1} (${pl.name})`
      if (!worst) {
        report.push(`${where}: no crossing (the statement never overlaps it), ${positions} positions`)
        continue
      }
      const ok = worst.ratio >= worst.need
      report.push(`${where}: worst ${worst.ratio.toFixed(2)}:1 (needs ${worst.need}:1) at "${worst.word}" / "${worst.ch}", scroll ${worst.y}; ${positions} positions graded ${ok ? '— pass' : '— FAIL'}`)
      if (!ok) failures.set(`${where} text over photo: ${worst.ratio.toFixed(2)}:1 at "${worst.word}" ("${worst.ch}"), scroll ${worst.y}, needs ${worst.need}:1`, true)
      if (stillsDir) {
        await go(worst.y)
        await page.evaluate(({ b, label }) => {
          const o = document.createElement('div')
          o.id = '__annot'
          o.innerHTML = `<div style="position:fixed;left:${b.x0 - 3}px;top:${b.y0 - 3}px;width:${b.x1 - b.x0 + 6}px;height:${b.y1 - b.y0 + 6}px;outline:3px solid #00E5FF;z-index:99999"></div>
            <div style="position:fixed;left:12px;bottom:12px;z-index:99999;background:#000;color:#fff;font:600 16px/1.3 monospace;padding:8px 12px">${label}</div>`
          document.body.appendChild(o)
        }, { b: worst.box, label: `${where} · worst ${worst.ratio.toFixed(2)}:1 at "${worst.ch}" of ${worst.word} (needs ${worst.need}:1) · ${ok ? 'PASS' : 'FAIL'}` })
        await page.screenshot({ path: `${stillsDir}/crossing-${vp.w}-plate${pi + 1}-${pl.name}.png` })
        await page.evaluate(() => document.getElementById('__annot')?.remove())
      }
    }
    await ctx.close()
  }
  return report
}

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
  const nightScreens = []
  // --plates-only: just the text-over-photo grade (for iterating on plate placement)
  const platesOnly = process.argv.includes('--plates-only')
  for (const vp of platesOnly ? [] : [{ w: 1440, h: 900 }, { w: 390, h: 844 }]) {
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
      const res = await page.evaluate(GRADE)
      checked += res.n
      for (const f of res.out) failures.set(`[${vp.w}] ${f}`, true)
    }
    await ctx.close()
  }
  const plateReport = await gradePlates(browser, base, failures)
  // NIGHT: the game's DOM screens, at 1440 and 390 each: title, calibration (intro, result), the
  // play HUD over the running playfield, results. One run per engine (the song is ~50 s), resized
  // between widths. CANVAS TEXT (count-in, judgement) is not DOM and cannot be walked: it draws only
  // palette colours at large sizes, and src/night/palette.ts documents each one's measured ratio
  // (scanline rows included). That constant is what covers the canvas side.
  if (!platesOnly) {
    const { syncClock, pressAt } = require('./lib/night-driver.cjs')
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    await ctx.addInitScript(() => sessionStorage.setItem('saurav:intro-seen', '1'))
    const page = await ctx.newPage()
    const both = async (screen) => {
      for (const [w, h] of [[1440, 900], [390, 844]]) {
        await page.setViewportSize({ width: w, height: h })
        // the night screens scroll inside their own fixed container: grade its top, then its end
        let n = 0
        for (const end of [false, true]) {
          await page.evaluate((e) => {
            const box = [...document.querySelectorAll('.fixed.overflow-auto')].pop()
            if (box) box.scrollTop = e ? box.scrollHeight : 0
          }, end)
          await page.waitForTimeout(300)
          const res = await page.evaluate(GRADE)
          n += res.n
          for (const x of res.out) failures.set(`[NIGHT ${screen} ${w}] ${x}`, true)
        }
        checked += n
        nightScreens.push(`${screen}@${w}: ${n}`)
      }
      await page.setViewportSize({ width: 1440, height: 900 })
    }
    await page.goto(new URL('?debug#night', base).href)
    await page.getByText('Placeholder audio', { exact: true }).first().waitFor({ timeout: 20000 })
    await page.evaluate(() => document.fonts.ready)
    await both('title')
    await page.getByRole('button', { name: 'Calibrate, then play' }).click()
    await page.getByText('Tap to the beat').waitFor()
    await both('calibration')
    await page.getByRole('button', { name: 'Start calibration' }).click()
    await page.waitForFunction(() => window.__calib?.beats?.length === 8)
    const sync = await syncClock(page)
    for (const p of await page.evaluate(() => window.__calib.beats.map((b) => window.__calib.perfFor(b)))) await pressAt(page, sync, p, ' ')
    await page.getByTestId('calibration-save').waitFor({ timeout: 8000 })
    await both('calibration result')
    await page.getByTestId('calibration-save').click()
    await page.waitForFunction(() => window.__night?.t0 > 0, null, { timeout: 20000 })
    await page.waitForTimeout(6000) // past the count-in: notes falling, HUD live
    await both('play HUD')
    await page.getByText('Set complete').waitFor({ timeout: 120000 })
    await both('results')
    await ctx.close()
  }
  await browser.close()
  console.log(`checked ${checked} text placements at 1440 and 390, ${STOPS + 1} scroll stops each, plus NIGHT: ${nightScreens.join(', ')}`)
  console.log('text over plates, graded against rendered pixels:')
  for (const l of plateReport) console.log('  ' + l)
  if (failures.size) {
    console.log(`FAIL: ${failures.size} placement(s) below the WCAG threshold for their size:`)
    for (const f of failures.keys()) console.log('  ✗ ' + f)
    process.exit(1)
  }
  console.log('PASS: every text placement meets 4.5:1, or 3:1 as large text (≥24px, or ≥18.66px at ≥700), text over plates included')
}).catch((e) => {
  console.error(e)
  process.exit(1)
})
