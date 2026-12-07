// A2 capture: ~20 s video of a fresh visit scrolling the whole page with real wheel input.
// Usage: node scripts/capture-scroll.cjs <outDir> [width] [height] [baseUrl]
const { chromium } = require('playwright')
const fs = require('fs')
const path = require('path')

const out = process.argv[2] || '.'
const W = Number(process.argv[3] || 1440)
const H = Number(process.argv[4] || 900)
const base = process.argv[5] || 'http://localhost:5173/'
const TOTAL_MS = 20000

;(async () => {
  const browser = await chromium.launch({ channel: 'msedge' })
  const ctx = await browser.newContext({
    viewport: { width: W, height: H },
    recordVideo: { dir: out, size: { width: W, height: H } },
  })
  const page = await ctx.newPage()
  const t0 = Date.now()
  await page.goto(base, { waitUntil: 'domcontentloaded' })

  // preloader + hero: let the veil run, then drift the cursor so the head follows it
  await page.mouse.move(W * 0.5, H * 0.5)
  await page.waitForTimeout(1600)
  // stage d: through the ENTER gate, as a visitor would
  await page.keyboard.press('Enter')
  await page.waitForTimeout(900)
  for (const [x, y] of [[W * 0.15, H * 0.25], [W * 0.85, H * 0.2], [W * 0.55, H * 0.75], [W * 0.5, H * 0.55]]) {
    await page.mouse.move(x, y, { steps: 18 })
    await page.waitForTimeout(150)
  }

  // steady wheel scroll to the bottom, paced to land ~1.5 s before the end
  const scrollStart = Date.now()
  const budget = TOTAL_MS - (scrollStart - t0) - 3500 // Lenis trails input by ~DUR.grand; leave time for contact + footer
  let i = 0
  for (;;) {
    const { y, max } = await page.evaluate(() => ({ y: scrollY, max: document.documentElement.scrollHeight - innerHeight }))
    if (y >= max - 2) break
    const elapsed = Date.now() - scrollStart
    const remaining = Math.max(budget - elapsed, 400)
    const step = Math.min(Math.max(((max - y) / remaining) * 110, 60), 900)
    await page.mouse.wheel(0, step)
    await page.waitForTimeout(110)
    if (++i > 2000) break
  }
  await page.waitForTimeout(Math.max(1500, TOTAL_MS - (Date.now() - t0)))

  const video = page.video()
  await ctx.close()
  const src = await video.path()
  const dest = path.join(out, `a2-scroll-${W}.webm`)
  fs.renameSync(src, dest)
  console.log(`saved ${dest} (${((Date.now() - t0) / 1000).toFixed(1)} s)`)
  await browser.close()
})()
