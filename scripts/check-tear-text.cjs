// The hero's torn edge never touches text, anywhere in its sway; the loading screen's name fits a phone.
// Usage: ENGINE=edge|firefox node scripts/check-tear-text.cjs [baseUrl]
//
// Pixels, not boxes. Per viewport, with web fonts loaded:
//   ink   = the night side's text alone (band and head hidden)
//   field = the torn paper alone (text and head hidden), captured at the sway's two sideways extremes and at rest,
//           so it is known for every column the sway can bring under the text
// Text fails if paper can come within CLEAR px of it (from above) at ANY offset in the sway rectangle (both extremes of both
// axes and everything between; the amplitudes are read from the running animations).
// The spine and wordmark are NOT text under test: they run across the tear on purpose and invert with it.
const { launch, contextOptions } = require('./lib/browser.cjs')
const { decodePng } = require('./lib/png.cjs')
const base = process.argv[2] || 'http://localhost:5173/'

const VPS = [
  [1440, 810],
  [1366, 768],
  [1920, 1080],
  [390, 844],
  // shorter windows (a 1440x810 screen less the browser's toolbars is about 700 tall) and other common desktops
  [1440, 700],
  [1366, 657],
  [1280, 720],
  [1024, 768],
  [1440, 900],
]
const CLEAR = 4
const LIT = 40 // a channel this far above the night ground (#050507) is ink or paper

let fail = false
const check = (vp, name, ok, detail = '') => {
  if (!ok) fail = true
  console.log(`${ok ? 'PASS' : 'FAIL'}  [${vp}] ${name}${detail ? `\n      ${detail}` : ''}`)
}

async function open(browser, w, h, seen) {
  const ctx = await browser.newContext(contextOptions({ viewport: { width: w, height: h }, isMobile: w < 500, hasTouch: w < 500 }))
  if (seen) await ctx.addInitScript(() => sessionStorage.setItem('saurav:intro-seen', '1'))
  const page = await ctx.newPage()
  await page.goto(base, { waitUntil: 'load' })
  await page.evaluate(() => document.fonts.ready)
  const fonts = await page.evaluate(() => [...document.fonts].some((f) => /Archivo/i.test(f.family) && f.status === 'loaded'))
  check(`${w}x${h}`, `${seen ? 'hero' : 'loading screen'}: web font loaded`, fonts)
  return { ctx, page }
}

async function hero(browser, w, h) {
  const vp = `${w}x${h}`
  const { ctx, page } = await open(browser, w, h, true)
  await page.waitForSelector('#home [data-ground]', { state: 'attached' })
  // the entrance is over: every phrase revealed, every fact risen
  await page.waitForFunction(() => {
    const q = (s) => [...document.querySelectorAll(`#home ${s}`)]
    const shown = (e) => getComputedStyle(e).visibility === 'visible' && getComputedStyle(e).opacity === '1'
    return q('[data-phrase], [data-rise]').every(shown) && q('[data-curtain-clip]').every((e) => getComputedStyle(e).visibility === 'hidden')
  })
  await page.waitForTimeout(300)

  const info = await page.evaluate(() => {
    const band = document.querySelector('#home [data-ground]')
    const amp = [0, 0]
    for (const a of band.getAnimations())
      for (const k of a.effect.getKeyframes()) {
        if (k.translate) amp[1] = Math.max(amp[1], Math.abs(parseFloat(k.translate.split(' ')[1] ?? 0)))
        else if (k.transform) amp[0] = Math.max(amp[0], Math.abs(parseFloat(k.transform.match(/translate(?:3d|X)?\(\s*(-?[\d.]+)/)?.[1] ?? 0)))
      }
    band.getAnimations().forEach((a) => a.cancel())
    const boxes = []
    const walker = document.createTreeWalker(document.querySelector('#home [data-night-copy]'), NodeFilter.SHOW_TEXT)
    const rg = document.createRange()
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!n.textContent.trim()) continue
      rg.selectNodeContents(n)
      for (const r of rg.getClientRects()) if (r.width) boxes.push({ text: n.textContent.trim().slice(0, 40), l: r.left, t: r.top, r: r.right, b: r.bottom })
    }
    const dayBottom = Math.max(...[...document.querySelectorAll('#home [data-surface="paper"] [data-line], #home [data-surface="paper"] li')].map((e) => e.getBoundingClientRect().bottom))
    return { amp, boxes, dayBottom, nightTop: band.closest('[data-surface="night"]').getBoundingClientRect().top }
  })
  const [ax, ay] = info.amp
  check(vp, 'the edge sways', ax > 0 && ay > 0, `reach ±${ax} across, ±${ay} down`)
  check(vp, 'day text ends above the tear', info.dayBottom <= info.nightTop, `text ${info.dayBottom.toFixed(0)}, edge starts ${info.nightTop.toFixed(0)}`)

  const height = await page.evaluate(() => Math.ceil(document.querySelector('#home').getBoundingClientRect().bottom))
  const css = (s) => page.addStyleTag({ content: s })
  // the whole hero, not only the first screen: on a phone the night text runs below the fold
  const shot = async () => decodePng(await page.screenshot({ fullPage: true, clip: { x: 0, y: 0, width: w, height } }))
  const hide = 'header, #home [data-stage], #home .mix-blend-difference, #home .mix-blend-difference ~ * { visibility: hidden !important }'
  await css(hide)
  const inkStyle = await css('#home [data-ground], #home [data-night-copy] span.bg-rule { visibility: hidden !important }')
  const ink = await shot()
  await inkStyle.evaluate((e) => e.remove())
  await css('#home [data-night-copy] { visibility: hidden !important }')
  const shots = []
  for (const dx of [0, -ax, ax]) {
    await page.evaluate((dx) => {
      document.querySelector('#home [data-ground]').style.transform = `translate3d(${dx}px, 0, 0) scaleY(-1)`
    }, dx)
    await page.waitForTimeout(100)
    shots.push({ dx, png: await shot() })
  }

  const lit = (png, x, y) => Math.max(...png.rgb(x, y)) > LIT
  // the field at rest, over columns [-ax, w + ax)
  // per column (-ax .. w + ax), the lowest paper at rest
  const lowest = new Array(w + 2 * ax).fill(-Infinity)
  for (let c = -ax; c < w + ax; c++) {
    const s = shots.find(({ dx }) => c + dx >= 0 && c + dx < w)
    for (let y = height - 1; s && y >= 0; y--)
      if (lit(s.png, c + s.dx, y)) {
        lowest[c + ax] = y
        break
      }
  }

  const runs = info.boxes.map((b) => {
    let gap = Infinity
    let inked = 0
    for (let x = Math.max(0, Math.floor(b.l)); x < Math.min(w, Math.ceil(b.r)); x++) {
      let top = Math.max(0, Math.floor(b.t))
      while (top < Math.min(height, Math.ceil(b.b)) && !lit(ink, x, top)) top++
      if (top >= Math.min(height, Math.ceil(b.b))) continue
      inked++
      // the paper that can come over this column: within the sway across, plus the clearance
      const paper = Math.max(...lowest.slice(Math.max(0, x - CLEAR), x + 2 * ax + CLEAR + 1))
      gap = Math.min(gap, top - (paper + ay) - 1)
    }
    return { text: b.text, gap, inked }
  })
  const blank = runs.filter((r) => !r.inked).map((r) => r.text)
  check(vp, `all ${runs.length} night text runs were measured`, runs.length > 0 && !blank.length, blank.join(' | '))
  const worst = runs.reduce((a, r) => (r.gap < a.gap ? r : a))
  const touched = runs.filter((r) => r.gap < CLEAR).map((r) => `"${r.text}" clearance ${r.gap}px`)
  check(vp, `the tear stays ${CLEAR}px off all night text (smallest clearance ${worst.gap}px, "${worst.text}")`, !touched.length, touched.join('\n      '))
  await ctx.close()
}

async function loader(browser) {
  const { ctx, page } = await open(browser, 390, 844, false)
  const names = await page.evaluate(() =>
    [...document.querySelectorAll('[role="dialog"] p span')]
      .filter((s) => s.textContent === 'SHRESTHA')
      .map((s) => {
        const rg = document.createRange()
        rg.selectNodeContents(s)
        const r = rg.getBoundingClientRect()
        return [Math.floor(r.left), Math.ceil(r.right)]
      }),
  )
  check('390x844', 'loading screen: SHRESTHA fits (day and night)', names.length === 2 && names.every(([l, r]) => l >= 0 && r <= 390), JSON.stringify(names))
  await ctx.close()
}

;(async () => {
  const browser = await launch()
  try {
    for (const [w, h] of VPS) await hero(browser, w, h)
    await loader(browser)
  } finally {
    await browser.close()
  }
  process.exit(fail ? 1 : 0)
})()
