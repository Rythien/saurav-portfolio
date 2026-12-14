// Stills for the part 2 review: one long statement and one short one at 390, 1024 and 1440, and each chip
// at 1440. Usage: node scripts/shoot-scale.cjs [outDir] [baseUrl]   (dev server; Edge)
const { launch } = require('./lib/browser.cjs')
const path = require('path')
const out = process.argv[2] || path.join(__dirname, '..', '..', 'scale-stills')
const base = process.argv[3] || 'http://localhost:5173/'
const STATEMENTS = [
  ['long', 'Listen closely'],
  ['short', 'Make it'],
]
;(async () => {
  const browser = await launch()
  try {
    for (const [w, h] of [[390, 844], [1024, 768], [1440, 900]]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })
      await ctx.addInitScript(() => sessionStorage.setItem('saurav:intro-seen', '1'))
      const page = await ctx.newPage()
      await page.goto(base)
      await page.waitForFunction(() => window.__lenis && document.fonts.status === 'loaded', null, { timeout: 15000 })
      await page.waitForTimeout(1200)
      const to = async (y) => {
        await page.evaluate((yy) => window.__lenis.scrollTo(yy, { immediate: true, force: true }), y)
        await page.waitForTimeout(1800)
      }
      for (const [tag, start] of STATEMENTS) {
        const y = await page.evaluate((s) => {
          const el = [...document.querySelectorAll('[data-fit]')].find((e) => e.textContent.replace(/\s+/g, ' ').trim().startsWith(s))
          const r = el.getBoundingClientRect()
          // the statement's centre at the viewport's centre, or its top 15% down if it is taller than the viewport
          return Math.round(r.top + scrollY + (r.height < innerHeight * 0.85 ? r.height / 2 - innerHeight / 2 : -innerHeight * 0.15))
        }, start)
        await to(Math.max(0, y))
        const f = path.join(out, `${tag}-${w}.png`)
        await page.screenshot({ path: f })
        console.log(f)
      }
      if (w === 1440) {
        const chips = await page.evaluate(() => [...document.querySelectorAll('[data-chip]')].filter((c) => c.getBoundingClientRect().width > 0).map((c) => { const r = c.parentElement.getBoundingClientRect(); return Math.round(r.top + scrollY + r.height / 2 - innerHeight / 2) }))
        for (const [i, y] of chips.entries()) {
          await to(y)
          const f = path.join(out, `chip${i + 1}-1440.png`)
          await page.screenshot({ path: f })
          console.log(f)
        }
      }
      await ctx.close()
    }
  } finally {
    await browser.close()
  }
})()
