// Pin-boundary check: the pinned projects track and the layer wipes on either side of it.
// Usage: ENGINE=edge|firefox node scripts/check-pin.cjs [baseUrl]   (dev server: needs __ST / __lenis)
//
// The track pins (ProjectsSection) inside a wiped layer, and the next layer's wipe follows it.
// Three ways that boundary breaks, each asserted at 1440 and 390:
//   1. the pin starts while its own layer is still wiping in (the track would pin half-clipped)
//   2. the next layer's front moves while the track is still pinned (a wipe over a frozen page)
//   3. at the pin exit the front freezes or snaps instead of running at the wipe's speed:
//      1 + (1 − WIPE.startAt) / WIPE.span = 2.25× scroll (lib/motion.ts), allowed 1.9–2.6×
const { launch, ENGINE } = require('./lib/browser.cjs')
const base = process.argv[2] || 'http://localhost:5173/'
const START_AT = 0.5
const SPAN = 0.4

const VIEWPORTS = [
  { name: '1440', width: 1440, height: 900 },
  { name: '390', width: 390, height: 844 },
]

;(async () => {
  console.log(`engine: ${ENGINE}`)
  const browser = await launch()
  let fail = false
  const check = (vp, name, ok, detail) => {
    if (!ok) fail = true
    console.log(`${ok ? 'PASS' : 'FAIL'} [${vp}] ${name}${detail ? ' — ' + detail : ''}`)
  }
  try {
    for (const vp of VIEWPORTS) {
      const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1 })
      await ctx.addInitScript(() => sessionStorage.setItem('saurav:intro-seen', '1'))
      const page = await ctx.newPage()
      const errs = []
      page.on('pageerror', (e) => errs.push(e.message))
      await page.goto(base)
      await page.waitForFunction(() => window.__lenis && window.__ST, null, { timeout: 15000 })
      await page.waitForTimeout(2000)
      const go = async (y) => {
        await page.evaluate((yy) => window.__lenis.scrollTo(yy, { immediate: true, force: true }), y)
        await page.waitForTimeout(250)
      }
      // settle late layout (fonts, images) so the pin and the layer tops are final
      await go(0)
      await page.evaluate(() => window.__ST.refresh())
      await page.waitForTimeout(500)

      const info = await page.evaluate(() => {
        const st = window.__ST.getAll().find((t) => t.pin && t.trigger?.closest('#projects'))
        const layers = [...document.querySelectorAll('[data-layer]')]
          .map((l) => ({ s: l.dataset.surface || 'paper', top: Math.round(l.getBoundingClientRect().top + scrollY), h: Math.round(l.getBoundingClientRect().height), still: l.hasAttribute('data-layer-still') }))
          .sort((a, b) => a.top - b.top)
        const trig = st && Math.round(st.trigger.getBoundingClientRect().top + scrollY)
        return { pin: st ? [Math.round(st.start), Math.round(st.end)] : null, trig, layers, vh: innerHeight }
      })
      if (!info.pin) {
        check(vp.name, 'projects track is pinned', false, 'no pinned ScrollTrigger inside #projects')
        await ctx.close()
        continue
      }
      const { vh, pin, layers } = info
      const hostI = layers.findLastIndex((l) => l.top <= info.trig)
      const host = layers[hostI]
      const next = layers[hostI + 1]
      console.log(`[${vp.name}] pin ${pin[0]}–${pin[1]}; host layer ${host.s}@${host.top}; next ${next ? `${next.s}@${next.top}` : 'none'}`)

      // 1. the host layer's wipe completes at scroll host.top − (startAt − span)·vh
      const hostDone = host.still || hostI === 0 ? -Infinity : Math.round(host.top - (START_AT - SPAN) * vh)
      check(vp.name, 'pin starts after its own layer has wiped in', pin[0] >= hostDone, `pin start ${pin[0]}, wipe complete at ${hostDone}`)

      if (!next) {
        check(vp.name, 'a wiped layer follows the pin', false, 'none')
      } else {
        // the next layer's front, in viewport px (vh = not yet started)
        const front = () =>
          page.evaluate((top) => {
            const l = [...document.querySelectorAll('[data-layer]')].find((e) => Math.abs(e.getBoundingClientRect().top + scrollY - top) < 2)
            const clip = getComputedStyle(l.querySelector('[data-layer-body]')).getPropertyValue('--clip') || ''
            const m = clip.match(/(?:inset\(|path\(.M ?0 )(\d+(?:\.\d+)?)/)
            return Math.round(l.getBoundingClientRect().top + (m ? +m[1] : 0))
          }, next.top)
        const wipeStart = Math.round(next.top - START_AT * vh)
        const wipeEnd = Math.round(next.top - (START_AT - SPAN) * vh)
        // 2. never moves while pinned: sample the pinned range
        let moved = null
        for (let k = 0; k <= 8; k++) {
          const y = Math.round(pin[0] + ((pin[1] - pin[0]) * k) / 8)
          await go(y)
          const f = await front()
          if (f < vh - 2 && moved === null) moved = `front at ${f}px with scroll ${y}`
        }
        check(vp.name, 'next layer stays out while the track is pinned', moved === null, moved ?? `wipe starts at ${wipeStart}, pin ends at ${pin[1]}`)
        // 3. through the exit, 20 px steps from just before the wipe to just after it
        const rows = []
        for (let y = Math.max(pin[1], wipeStart - 60); y <= wipeEnd + 40; y += 20) {
          await go(y)
          rows.push({ y, f: await front() })
        }
        // only steps wholly inside the wipe: before it the front sits at vh, after it it is the
        // layer top moving at 1× (inset 0)
        const speeds = []
        for (let i = 1; i < rows.length; i++) {
          const a = rows[i - 1]
          const b = rows[i]
          if (a.y >= wipeStart && b.y <= wipeEnd) speeds.push((a.f - b.f) / (b.y - a.y))
        }
        const s = speeds.length ? [Math.min(...speeds), Math.max(...speeds)] : [NaN, NaN]
        check(vp.name, 'front runs at wipe speed through the exit (no freeze, no snap)', speeds.length > 3 && s[0] > 1.9 && s[1] < 2.6, `${s[0].toFixed(2)}–${s[1].toFixed(2)}× scroll over ${speeds.length} steps (expect ~2.25×)`)
      }
      check(vp.name, 'no page errors', !errs.length, errs.join('; '))
      await ctx.close()
    }
  } finally {
    await browser.close()
  }
  console.log(fail ? '\nFAIL pin boundary' : '\nPASS pin boundary: pinned track and the wipes around it')
  process.exit(fail ? 1 : 0)
})()
