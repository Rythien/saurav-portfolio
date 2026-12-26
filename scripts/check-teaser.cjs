// The NIGHT SET preview: night code and art stay out of DAY until the section is near, the loop runs only
// on screen, reduced motion is one still frame, and the canvas is integer-scaled.
// Usage: ENGINE=edge|firefox node scripts/check-teaser.cjs [baseUrl]   (dev server: modules are seen by name)
const { launch, contextOptions } = require('./lib/browser.cjs')
const base = process.argv[2] || 'http://localhost:5173/'

let fail = false
const check = (name, ok, detail = '') => {
  if (!ok) fail = true
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`)
}
// what only the game may load: never the preview, wherever the page is scrolled
const GAME = /\/night\/(Night|Play|Calibration|Backdrop|engine|audio|chart|calibrationStore|font)\.tsx?|\/night\/songs\/|Press\+Start/
const nightFiles = () =>
  performance
    .getEntriesByType('resource')
    .map((r) => r.name)
    // the guitarist is matched by name too: a build serves it hashed, with no /night/ in the URL
    .filter((n) => (n.includes('/night/') && !n.includes('/night/constants.ts')) || /(guitarist|stage)[^/]*\.png|Press\+Start/.test(n))

;(async () => {
  const browser = await launch()
  try {
    for (const [w, h, reduce] of [
      [1440, 900, false],
      [1366, 768, false],
      [390, 844, false],
      [1440, 900, true],
    ]) {
      const tag = `${w}x${h}${reduce ? ' reduced' : ''}`
      const ctx = await browser.newContext(contextOptions({ viewport: { width: w, height: h }, reducedMotion: reduce ? 'reduce' : 'no-preference' }))
      await ctx.addInitScript(() => sessionStorage.setItem('saurav:intro-seen', '1'))
      const page = await ctx.newPage()
      const errors = []
      page.on('pageerror', (e) => errors.push(e.message))
      await page.goto(base, { waitUntil: 'networkidle' })
      const early = await page.evaluate(nightFiles)
      check(`[${tag}] DAY load fetched no night module or art (constants.ts aside)`, !early.length, early.join(' '))

      const top = () => page.evaluate(() => document.querySelector('[data-teaser]').parentElement.getBoundingClientRect().top + scrollY)
      const go = async (y) => {
        await page.evaluate((y) => (window.__lenis ? window.__lenis.scrollTo(y, { immediate: true, force: true }) : window.scrollTo(0, y)), y)
        await page.waitForTimeout(700)
      }
      // more than a screen short of it: still nothing
      await go((await top()) - 2.5 * h)
      const far = await page.evaluate(nightFiles)
      check(`[${tag}] nothing 2.5 screens above the preview`, !far.length, far.join(' '))
      // within one screen below the fold, not yet visible: fetched
      await go((await top()) - 1.6 * h)
      await page.waitForFunction(() => performance.getEntriesByType('resource').some((r) => /stage[^/]*\.png/.test(r.name)), null, { timeout: 10000 }).catch(() => {})
      const near = await page.evaluate(nightFiles)
      check(`[${tag}] loaded within one screen of view`, ['teaser.ts', 'render.ts', 'stage', 'guitarist'].every((k) => near.some((n) => n.includes(k))), `${near.length} files`)
      check(`[${tag}] no game-only module or pixel font`, !near.some((n) => GAME.test(n)), near.filter((n) => GAME.test(n)).join(' '))

      await go((await top()) - (w < 1024 ? 100 : 0))
      const pixels = () => page.evaluate(() => document.querySelector('[data-teaser]').toDataURL())
      const a = await pixels()
      await page.waitForTimeout(700)
      const b = await pixels()
      check(`[${tag}] ${reduce ? 'one still frame' : 'the loop runs on screen'}`, reduce ? a === b : a !== b)

      const fit = await page.evaluate(() => {
        const c = document.querySelector('[data-teaser]')
        const box = c.parentElement
        const dpr = devicePixelRatio
        const s = Math.max(1, Math.floor(innerWidth < 1024 ? (box.clientWidth * dpr) / 375 : Math.min((box.clientWidth * dpr) / 452, (box.clientHeight * dpr) / 250)))
        // every s×s block is one colour: whole-number scaling with smoothing off
        const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
        const at = (x, y) => (y * c.width + x) * 4
        let mixed = 0
        for (let y = 0; y < c.height; y++)
          for (let x = 0; x < c.width; x++) {
            const i = at(x, y)
            const j = at(x - (x % s), y - (y % s))
            if (d[i] !== d[j] || d[i + 1] !== d[j + 1] || d[i + 2] !== d[j + 2]) mixed++
          }
        return { s, w: c.width, h: c.height, mixed, cssW: c.getBoundingClientRect().width * dpr, over: document.documentElement.scrollWidth - document.documentElement.clientWidth }
      })
      check(
        `[${tag}] integer scale, no smoothing, 1:1 on screen`,
        fit.w % fit.s === 0 && fit.h % fit.s === 0 && !fit.mixed && Math.abs(fit.cssW - fit.w) < 0.5,
        `${fit.w}x${fit.h} at ${fit.s}x, ${fit.mixed} mixed px`,
      )
      check(`[${tag}] no sideways scroll`, fit.over <= 0, `${fit.over}px`)

      await go(0)
      const c = await pixels()
      await page.waitForTimeout(700)
      check(`[${tag}] the loop stops off screen`, c === (await pixels()))
      check(`[${tag}] no page errors`, !errors.length, errors.join(' | '))
      await ctx.close()
    }
  } finally {
    await browser.close()
  }
  process.exit(fail ? 1 : 0)
})()
