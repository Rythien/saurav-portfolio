/**
 * BUILD CHECK — real clicks, not hit tests.
 *
 * At 1440, 1024 and 390, at ten scroll positions down the page, every link/button
 * whose centre is on screen is: hovered (mouse) and given time for the magnet to
 * pull, then pressed and released at its centre with real input events (a real tap
 * at 390). The outcome is asserted:
 *   - in-page anchor  → the target section ends at header height + 48px (or the page bottom)
 *   - external link   → a new tab opens on exactly that URL
 *   - button          → [data-expect] names the outcome (menu; night: NIGHT opens, Back returns to the same scroll position)
 * External network is blocked, so nothing real is opened.
 *
 * A hit test (elementFromPoint) would pass on the bug this exists to catch: a
 * label that moves between pointerdown and pointerup sends the click to a parent.
 *
 * Usage: node scripts/click-check.cjs [baseUrl]
 */
const { launch, contextOptions, ENGINE } = require('./lib/browser.cjs')

const base = process.argv[2] || 'http://localhost:5173/'
const VIEWPORTS = [
  { name: '1440', width: 1440, height: 900, touch: false },
  { name: '1024', width: 1024, height: 768, touch: false },
  { name: '390', width: 390, height: 844, touch: true },
]
const POSITIONS = 10
const SETTLE_MS = 1700 // > DUR.grand for Lenis anchor scrolls
const HOVER_MS = 450 // > DUR.quick so the magnet has fully pulled

;(async () => {
  const browser = await launch()
  const failures = []
  const tested = new Map() // key → count
  const covered = new Set()

  for (const vp of VIEWPORTS.filter((v) => !process.env.ONLY || process.env.ONLY.split(',').includes(v.name))) {
    const ctx = await browser.newContext(contextOptions({
      viewport: { width: vp.width, height: vp.height },
      isMobile: vp.touch,
      hasTouch: vp.touch,
    }))
    // External pages get a stub so the new tab keeps its real URL but nothing loads
    await ctx.route(/^https?:\/\/(?!localhost)/, (r) =>
      r.request().resourceType() === 'document'
        ? r.fulfill({ status: 200, contentType: 'text/html', body: '<title>stub</title>' })
        : r.abort(),
    )
    // Skip the preloader: it is not under test here
    await ctx.addInitScript(() => sessionStorage.setItem('saurav:intro-seen', '1'))
    const page = await ctx.newPage()
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(base, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(2000)

    const maxScroll = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)
    const stops = Array.from({ length: POSITIONS }, (_, i) => Math.round((maxScroll * i) / (POSITIONS - 1)))

    for (const y of stops) {
      // Restore the scroll position through Lenis (dev handle) so its internal target agrees,
      // and confirm it before measuring anything.
      const goTo = async () => {
        await page.bringToFront()
        for (let attempt = 0; attempt < 3; attempt++) {
          await page.evaluate((yy) => {
            const l = window.__lenis
            if (l) l.scrollTo(yy, { immediate: true, force: true })
            else window.scrollTo(0, yy)
          }, y)
          await page.waitForTimeout(300)
          const now = await page.evaluate(() => scrollY)
          if (Math.abs(now - y) <= 2) return true
        }
        const at = await page.evaluate(() => ({ y: Math.round(scrollY), max: document.documentElement.scrollHeight - innerHeight, limit: window.__lenis && Math.round(window.__lenis.limit), stopped: window.__lenis?.isStopped }))
        failures.push(`[${vp.name}] could not restore scroll to ${y} (at ${at.y}, page max ${at.max}, lenis limit ${at.limit}, stopped ${at.stopped})`)
        return false
      }
      await goTo()
      const targets = await page.evaluate(() => {
        const out = []
        document.querySelectorAll('a[href], button').forEach((el, idx) => {
          const r = el.getBoundingClientRect()
          const cs = getComputedStyle(el)
          if (!r.width || !r.height || cs.visibility === 'hidden' || el.closest('[aria-hidden="true"]')) return
          const cx = r.left + r.width / 2, cy = r.top + r.height / 2
          if (cx < 0 || cy < 0 || cx > innerWidth || cy > innerHeight) return
          out.push({
            idx,
            href: el.getAttribute('href'),
            text: (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40),
            target: el.getAttribute('target'),
            expect: el.getAttribute('data-expect'),
          })
        })
        return out
      })

      for (const t of targets) {
        await goTo()
        // re-measure: layout may have shifted since listing
        const box = await page.evaluate((i) => {
          const el = document.querySelectorAll('a[href], button')[i]
          const r = el.getBoundingClientRect()
          const x = r.left + r.width / 2, y = r.top + r.height / 2
          const ok = y < innerHeight && y > 0
          // Selection only (the click itself is real): is this the control a person would be pressing?
          const top = ok ? document.elementFromPoint(x, y) : null
          const covered = !!(ok && top && !el.contains(top))
          const by = covered
            ? top.closest('a,button')?.getAttribute('href') || `${top.tagName.toLowerCase()}.${String(top.className).split(' ').slice(0, 3).join('.')}`
            : null
          return { x, y, ok, covered, by }
        }, t.idx)
        if (!box.ok) continue
        const key = `${t.text} → ${t.href}`
        const where = `[${vp.name} @y=${y}] "${t.text}" (${t.href})`
        if (box.covered) {
          covered.add(`[${vp.name}] ${t.text} (${t.href}) under ${box.by}`)
          continue
        }

        const external = t.href && /^https?:/.test(t.href)
        const popupP = external ? ctx.waitForEvent('page', { timeout: 2500 }).catch(() => null) : null

        if (vp.touch) {
          await page.touchscreen.tap(box.x, box.y)
        } else {
          await page.mouse.move(box.x - 30, box.y - 30)
          await page.mouse.move(box.x, box.y, { steps: 6 })
          await page.waitForTimeout(HOVER_MS)
          await page.mouse.down()
          await page.mouse.up()
        }

        if (external) {
          const popup = await popupP
          const url = popup?.url()
          if (!popup) failures.push(`${where}: no new tab opened`)
          else if (url !== t.href && url !== new URL(t.href).href) failures.push(`${where}: opened ${url}`)
          if (popup) await popup.close()
        } else if (t.expect === 'night') {
          // PLAY: the press swaps the page for the NIGHT game (App.tsx, /#night); Back returns to DAY
          await page.waitForTimeout(SETTLE_MS)
          const inNight = await page.evaluate(() => ({ hash: location.hash, day: !!document.getElementById('home') }))
          if (inNight.hash !== '#night' || inNight.day) failures.push(`${where}: NIGHT did not open (hash "${inNight.hash}", day still mounted: ${inNight.day})`)
          await page.goBack()
          await page.waitForFunction(() => !!document.getElementById('home'), null, { timeout: 5000 }).catch(() => failures.push(`${where}: Back did not return to DAY`))
          await page.waitForTimeout(SETTLE_MS)
          // Back puts the visitor where they pressed PLAY (App.tsx restores through Lenis; late pin refreshes used to drop it ~3000 px)
          const back = await page.evaluate(() => Math.round(scrollY))
          if (Math.abs(back - y) > 2) failures.push(`${where}: Back from NIGHT returned to ${back}, left at ${y}`)
        } else if (t.href && t.href.startsWith('#')) {
          await page.waitForTimeout(SETTLE_MS)
          const r = await page.evaluate((hash) => {
            const el = document.querySelector(hash)
            const hh = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h'))
            const max = document.documentElement.scrollHeight - innerHeight
            return {
              top: el ? Math.round(el.getBoundingClientRect().top) : null,
              want: hh + 48,
              atBottom: Math.abs(scrollY - max) < 2,
              atTop: scrollY < 2,
              hash: location.hash,
            }
          }, t.href)
          const landed =
            r.top !== null &&
            (Math.abs(r.top - r.want) <= 2 || (t.href === '#home' && r.atTop) || (r.atBottom && r.top >= 0 && r.top < r.want))
          if (!landed) failures.push(`${where}: target top ${r.top}px, want ${r.want}px`)
          if (r.hash !== t.href) failures.push(`${where}: URL hash is "${r.hash}"`)
        } else if (t.expect === 'menu') {
          // MENU: the press opens the chapter dialog; Escape closes it and focus returns to MENU
          const opened = await page.locator('#chapter-menu').isVisible().catch(() => false)
          if (!opened) failures.push(`${where}: chapter menu did not open`)
          await page.keyboard.press('Escape')
          await page.waitForTimeout(150)
          const st = await page.evaluate(() => ({ open: !!document.getElementById('chapter-menu'), focus: document.activeElement?.getAttribute('data-expect') }))
          if (st.open) failures.push(`${where}: Escape did not close the chapter menu`)
          if (st.focus !== 'menu') failures.push(`${where}: focus did not return to MENU after Escape`)
        } else if (t.expect) {
          failures.push(`${where}: data-expect "${t.expect}" not implemented in checker`)
        } else {
          failures.push(`${where}: no expected outcome known`)
        }
        tested.set(key, (tested.get(key) || 0) + 1)
      }
    }
    // the chapter menu's links are only on screen while it is open: press each one for real
    for (let i = 0; i < 4; i++) {
      await page.evaluate(() => (window.__lenis ? window.__lenis.scrollTo(0, { immediate: true, force: true }) : window.scrollTo(0, 0)))
      await page.waitForTimeout(300)
      const menuBtn = await page.evaluate(() => { const r = document.querySelector('[data-expect=menu]').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } })
      if (vp.touch) await page.touchscreen.tap(menuBtn.x, menuBtn.y)
      else { await page.mouse.move(menuBtn.x, menuBtn.y, { steps: 4 }); await page.waitForTimeout(HOVER_MS); await page.mouse.down(); await page.mouse.up() }
      await page.waitForTimeout(900) // menu items finish entering
      const link = await page.evaluate((k) => { const a = document.querySelectorAll('#chapter-menu a')[k]; const r = a.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, href: a.getAttribute('href'), text: a.textContent.trim() } }, i)
      if (vp.touch) await page.touchscreen.tap(link.x, link.y)
      else { await page.mouse.move(link.x, link.y, { steps: 6 }); await page.waitForTimeout(HOVER_MS); await page.mouse.down(); await page.mouse.up() }
      await page.waitForTimeout(SETTLE_MS)
      const r = await page.evaluate((hash) => { const el = document.querySelector(hash); const hh = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')); return { top: Math.round(el.getBoundingClientRect().top), want: hh + 48, atTop: scrollY < 2, atBottom: Math.abs(scrollY - (document.documentElement.scrollHeight - innerHeight)) < 2, open: !!document.getElementById('chapter-menu') } }, link.href)
      const where = `[${vp.name}] menu "${link.text}" (${link.href})`
      if (r.open) failures.push(`${where}: menu still open after choosing a chapter`)
      // a target near the page end cannot reach header + 48: the page bottoms out first
      if (!(Math.abs(r.top - r.want) <= 2 || (link.href === '#home' && r.atTop) || (r.atBottom && r.top >= 0 && r.top > r.want))) failures.push(`${where}: target top ${r.top}px, want ${r.want}px`)
      tested.set(`menu → ${link.href}`, (tested.get(`menu → ${link.href}`) || 0) + 1)
    }
    if (errors.length) failures.push(`[${vp.name}] page errors: ${errors.join(' | ')}`)
    await ctx.close()
  }
  await browser.close()

  console.log(`[${ENGINE}] clicks performed on ${tested.size} distinct controls, ${[...tested.values()].reduce((a, b) => a + b, 0)} presses total`)
  for (const [k, n] of tested) console.log(`  ${String(n).padStart(3)}× ${k}`)
  if (covered.size) {
    console.log(`\nCOVERED (visible, but something else is on top at the centre; not pressed):`)
    covered.forEach((c) => console.log('  ! ' + c))
  }
  if (failures.length) {
    console.log(`\nFAIL — ${failures.length} problem(s):`)
    failures.forEach((f) => console.log('  ✗ ' + f))
    process.exit(1)
  }
  console.log('\nPASS — every press landed and did what it should.')
})()
