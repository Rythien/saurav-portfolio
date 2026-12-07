// A2 check: measures each scroll moment in a real browser and screenshots each section.
// Usage: node scripts/check-a2.cjs <outDir> [baseUrl]
const { chromium } = require('playwright')
const path = require('path')
const out = process.argv[2] || '.'
const base = process.argv[3] || 'http://localhost:5173/'

const VIEWPORTS = [
  { name: '1440', width: 1440, height: 900, touch: false },
  { name: '390', width: 390, height: 844, touch: true },
]

const wheelTo = async (page, targetY) => {
  // real wheel input, in chunks, so Lenis produces velocity like a person scrolling
  for (let i = 0; i < 200; i++) {
    const y = await page.evaluate(() => scrollY)
    const d = targetY - y
    if (Math.abs(d) < 40) break
    await page.mouse.wheel(0, Math.sign(d) * Math.min(Math.abs(d), 400))
    await page.waitForTimeout(60)
  }
  await page.waitForTimeout(1600)
}

;(async () => {
  const browser = await chromium.launch({ channel: 'msedge' })
  let fail = false
  const check = (vp, name, ok, detail) => {
    if (!ok) fail = true
    console.log(`${ok ? 'PASS' : 'FAIL'} [${vp}] ${name}${detail ? ' — ' + detail : ''}`)
  }

  for (const vp of VIEWPORTS) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1 })
    await ctx.addInitScript(() => sessionStorage.setItem('saurav:intro-seen', '1'))
    const page = await ctx.newPage()
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(base, { waitUntil: 'networkidle' })
    await page.evaluate(() => document.fonts.ready)
    await page.mouse.move(vp.width / 2, vp.height / 2)
    await page.waitForTimeout(1500)

    const top = (sel) => page.evaluate((s) => document.querySelector(s).getBoundingClientRect().top + scrollY, sel)

    // ── skew during a fast scroll, back to 0 after
    let maxSkew = 0
    for (let i = 0; i < 8; i++) {
      await page.mouse.wheel(0, 600)
      await page.waitForTimeout(40)
      const s = await page.evaluate(() => Number(window.__gsap.getProperty(document.querySelector('[data-skew]'), 'skewY')))
      maxSkew = Math.max(maxSkew, Math.abs(s))
    }
    await page.waitForTimeout(1800)
    const restSkew = await page.evaluate(() =>
      [...document.querySelectorAll('[data-skew]')].map((el) => Math.abs(Number(window.__gsap.getProperty(el, 'skewY')))),
    )
    check(vp.name, 'skew appears with velocity, clamped ≤ 1.5°', maxSkew > 0.2 && maxSkew <= 1.5001, `peak ${maxSkew.toFixed(2)}°`)
    check(vp.name, 'skew eases back to 0 on stop', restSkew.every((v) => v < 0.01), `rest ${Math.max(...restSkew).toFixed(3)}°`)

    // ── each section: reveal + screenshot
    for (const id of ['about', 'services']) {
      await wheelTo(page, (await top('#' + id)) - 120)
      await page.screenshot({ path: path.join(out, `a2-${vp.name}-${id}.png`) })
      const words = await page.evaluate((i) => [...document.querySelectorAll(`#${i} [data-word]`)].map((w) => new DOMMatrix(getComputedStyle(w).transform).f), id)
      check(vp.name, `#${id} heading revealed word by word`, words.length > 1 && words.every((f) => Math.abs(f) < 0.5), `${words.length} words`)
    }
    await wheelTo(page, (await top('#services ul')) - 200)
    await page.mouse.move(5, 5) // off the list, so no hover state
    await page.waitForTimeout(700) // > DUR.quick hover transition
    const rows = await page.evaluate(() => [...document.querySelectorAll('.rule-list > li')].map((li) => ({ t: getComputedStyle(li).transform, c: getComputedStyle(li).clipPath, o: getComputedStyle(li).opacity })))
    check(vp.name, 'services rows revealed and handed back to CSS', rows.every((r) => r.t === 'none' && r.c === 'none' && r.o === '1'), JSON.stringify(rows[0]))
    if (!vp.touch) {
      const li = await page.evaluate(() => { const r = document.querySelectorAll('.rule-list > li')[1].getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } })
      await page.mouse.move(li.x, li.y, { steps: 4 })
      await page.waitForTimeout(600)
      const hov = await page.evaluate(() => [...document.querySelectorAll('.rule-list > li')].map((l) => [getComputedStyle(l).opacity, new DOMMatrix(getComputedStyle(l).transform).f]))
      check(vp.name, 'hovered row lifts, others drop to 40%', hov[1][0] === '1' && hov[1][1] < -5 && hov.filter((_, i) => i !== 1).every((h) => h[0] === '0.4'), JSON.stringify(hov))
      await page.mouse.move(5, 5)
    }

    // ── projects pin
    await wheelTo(page, (await top('#work-heading')) - 120)
    await page.screenshot({ path: path.join(out, `a2-${vp.name}-work-heading.png`) })
    const getPinRange = () => page.evaluate(() => { const t = window.__ST.getAll().find((t) => t.pin); return [t.start, t.end] })
    const samples = []
    // card i is centred at progress i / (n - 1): sample cards 0, 2 and 5 of 6
    for (const k of [0, 0.4, 1]) {
      const pinRange = await getPinRange()
      // exact position (velocity-free checks): inside the pinned range, end - 1px at k = 1
      const y = Math.round(pinRange[0] + (pinRange[1] - pinRange[0]) * k) + (k === 0 ? 1 : k === 1 ? -1 : 0)
      await page.evaluate((yy) => window.__lenis.scrollTo(yy, { immediate: true, force: true }), y)
      await page.waitForTimeout(500)
      const s = await page.evaluate(() => {
        const cards = [...document.querySelectorAll('#projects [data-card]')]
        const pinBox = cards[0].parentElement.parentElement.getBoundingClientRect()
        const mid = pinBox.left + pinBox.width / 2
        const pinTop = cards[0].parentElement.parentElement.getBoundingClientRect().top
        const info = cards.map((c) => { const r = c.getBoundingClientRect(); return { d: Math.abs(r.left + r.width / 2 - mid), s: new DOMMatrix(getComputedStyle(c).transform).a } })
        const centred = info.reduce((a, b) => (a.d < b.d ? a : b))
        return { pinTop: Math.round(pinTop), centredScale: +centred.s.toFixed(3), minScale: +Math.min(...info.map((i) => i.s)).toFixed(3), x: new DOMMatrix(getComputedStyle(cards[0].parentElement).transform).e }
      })
      samples.push(s)
      await page.screenshot({ path: path.join(out, `a2-${vp.name}-work-${k * 100}.png`) })
    }
    check(vp.name, 'projects pinned (track stays at viewport top through the scroll)', samples.every((s) => Math.abs(s.pinTop) <= 2), JSON.stringify(samples.map((s) => s.pinTop)))
    check(vp.name, 'track moves horizontally with scroll', samples[0].x > samples[1].x && samples[1].x > samples[2].x, JSON.stringify(samples.map((s) => Math.round(s.x))))
    check(vp.name, 'centred card at 1, others down to 0.94', samples.every((s) => s.centredScale > 0.995 && s.minScale >= 0.939 && s.minScale < 0.96), JSON.stringify(samples.map((s) => [s.centredScale, s.minScale])))

    // ── contact
    await wheelTo(page, (await top('#contact')) - 60)
    await page.screenshot({ path: path.join(out, `a2-${vp.name}-contact.png`) })
    const c = await page.evaluate(() => {
      const h = document.querySelector('#contact-heading')
      const a = h.querySelector('[data-accent]')
      return { scale: new DOMMatrix(getComputedStyle(h).transform).a, op: getComputedStyle(h).opacity, accentOp: getComputedStyle(a).opacity }
    })
    check(vp.name, 'contact statement arrived (scale 1, accent in)', Math.abs(c.scale - 1) < 0.001 && c.op === '1' && c.accentOp === '1', JSON.stringify(c))

    // ── footer ticker speed follows velocity, never stops
    await wheelTo(page, 1e6)
    await page.screenshot({ path: path.join(out, `a2-${vp.name}-footer.png`) })
    const trackX = () => page.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector('footer [aria-hidden] ')?.parentElement?.querySelector('.will-change-transform') || document.querySelector('footer .will-change-transform')).transform).e)
    const r1 = await trackX(); await page.waitForTimeout(500); const r2 = await trackX()
    const restSpeed = Math.abs(r2 - r1) / 0.5
    await page.mouse.wheel(0, -500); await page.waitForTimeout(30); await page.mouse.wheel(0, 500)
    const f1 = await trackX(); await page.waitForTimeout(250); const f2 = await trackX()
    const fastSpeed = Math.abs(f2 - f1) / 0.25
    check(vp.name, 'footer ticker never stops and speeds up with scroll', restSpeed > 20 && fastSpeed > restSpeed * 1.3, `rest ${restSpeed.toFixed(0)}px/s, scrolling ${fastSpeed.toFixed(0)}px/s`)

    // ── global layout rules
    const g = await page.evaluate(() => {
      let min = Infinity, at = ''
      for (const el of document.querySelectorAll('body *')) {
        if (el.closest('.sr-only, [aria-hidden="true"] svg')) continue
        if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue
        const cs = getComputedStyle(el)
        if (cs.display === 'none' || cs.visibility === 'hidden') continue
        const r = el.getBoundingClientRect()
        if (!r.width) continue
        const f = parseFloat(cs.fontSize)
        if (f < min) { min = f; at = el.textContent.trim().slice(0, 30) }
      }
      return { hScroll: document.documentElement.scrollWidth > document.documentElement.clientWidth, min, at }
    })
    check(vp.name, 'no horizontal scroll', !g.hScroll)
    check(vp.name, 'no text below 14px', g.min >= 14, `min ${g.min}px "${g.at}"`)
    check(vp.name, 'no page errors', !errors.length, errors.join(' | '))
    await ctx.close()
  }
  await browser.close()
  process.exit(fail ? 1 : 0)
})()
