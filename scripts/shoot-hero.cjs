// A1 check: screenshots of the hero at 1440 and 390, plus layout assertions.
// Usage: node scripts/shoot-hero.cjs <outDir> [baseUrl]
const { chromium } = require('playwright')
const path = require('path')

const out = process.argv[2] || '.'
const base = process.argv[3] || 'http://localhost:5173/'

const VIEWPORTS = [
  { name: '1440', width: 1440, height: 900, mobile: false },
  { name: '1024', width: 1024, height: 768, mobile: false },
  { name: '390', width: 390, height: 844, mobile: true },
  // iPhone Safari with both bars showing: the CTA must still be visible here
  { name: '390-bars', width: 390, height: 664, mobile: true },
]

;(async () => {
  const browser = await chromium.launch({ channel: 'msedge' })
  let failed = false
  for (const vp of VIEWPORTS) {
    const ctx = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      deviceScaleFactor: vp.mobile ? 2 : 1,
      isMobile: vp.mobile,
      hasTouch: vp.mobile,
    })
    const page = await ctx.newPage()
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
    await page.goto(base, { waitUntil: 'domcontentloaded' })

    // Mid-veil frame (first visit this session)
    await page.waitForTimeout(450)
    if (vp.name !== '390-bars') await page.screenshot({ path: path.join(out, `a1-${vp.name}-preloader.png`) })
    // stage d: the preloader is now an ENTER gate; go through it the way a visitor would
    await page.keyboard.press('Enter')

    await page.waitForTimeout(2600)
    await page.evaluate(() => document.fonts.ready)
    if (!vp.mobile) {
      await page.mouse.move(vp.width * 0.35, vp.height * 0.3, { steps: 4 })
      await page.waitForTimeout(600)
    }
    await page.screenshot({ path: path.join(out, `a1-${vp.name}.png`) })

    const m = await page.evaluate(() => {
      const doc = document.documentElement
      const cta = [...document.querySelectorAll('a[href="#projects"]')].find((a) => a.closest('#home'))
      const r = cta?.getBoundingClientRect()
      // smallest rendered text in hero + header
      let minFont = Infinity, minEl = ''
      for (const el of document.querySelectorAll('#home *, header *')) {
        if (!el.childNodes.length || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue
        const cs = getComputedStyle(el)
        if (cs.display === 'none' || cs.visibility === 'hidden' || el.closest('.sr-only')) continue
        const fs = parseFloat(cs.fontSize)
        if (fs < minFont) { minFont = fs; minEl = el.textContent.trim().slice(0, 30) }
      }
      const h1 = document.querySelector('#hero-statement')
      const stage = document.querySelector('[data-stage]')
      const a = h1.getBoundingClientRect(), b = stage.getBoundingClientRect()
      const overlap = !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top)
      return {
        horizontalScroll: doc.scrollWidth > doc.clientWidth,
        ctaBottom: r && Math.round(r.bottom),
        viewportH: innerHeight,
        ctaVisible: !!r && r.bottom <= innerHeight && r.top >= 0,
        minFont, minEl,
        statementOverlapsHead: overlap,
        h1FontSize: getComputedStyle(h1).fontSize,
        veilGone: !document.querySelector('.z-veil'),
        // at >=1024 the statement must be exactly two visual lines
        statementLines: [...document.querySelectorAll('[data-line]')].reduce((n, l) => n + Math.round(l.getBoundingClientRect().height / parseFloat(getComputedStyle(l).lineHeight)), 0),
        stageBelowHeader: stage.getBoundingClientRect().top >= document.querySelector('header').getBoundingClientRect().bottom,
      }
    })
    const ok = !m.horizontalScroll && m.ctaVisible && m.minFont >= 14 && !m.statementOverlapsHead && m.stageBelowHeader && (vp.width < 1024 || m.statementLines === 2) && m.veilGone && !errors.length
    if (!ok) failed = true
    console.log(vp.name, ok ? 'PASS' : 'FAIL', JSON.stringify(m), errors.length ? errors : '')
    await ctx.close()
  }
  await browser.close()
  process.exit(failed ? 1 : 0)
})()
