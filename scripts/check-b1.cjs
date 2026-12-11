// B1 check: engine unit tests, photo band, and the NIGHT flow with real keystrokes.
// Needs the dev server (it imports TS source). Usage: node scripts/check-b1.cjs [baseUrl]
const { chromium } = require('playwright')
const { syncClock, pressAt, LANE_KEYS } = require('./lib/night-driver.cjs')
const base = (process.argv[2] || 'http://localhost:5173/').replace(/\/$/, '')

let failed = false
const check = (name, ok, detail = '') => {
  if (!ok) failed = true
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`)
}

;(async () => {
  const browser = await chromium.launch({ channel: 'msedge', args: ['--autoplay-policy=no-user-gesture-required'] })

  // ── 1. engine unit tests (TS source served by Vite)
  {
    const page = await browser.newPage()
    await page.goto(base + '/')
    const r = await page.evaluate(async () => {
      const { Run, multiplierFor } = await import('/src/night/engine.ts')
      const notes = [0, 1, 2, 3, 4, 5].map((t) => ({ time: t, lane: 0, type: 'tap' }))
      const out = {}
      let run = new Run(notes)
      out.p = run.hit(0, 0.035)?.judgement // edge of perfect
      out.g = run.hit(0, 1.036)?.judgement // just past perfect
      out.g2 = run.hit(0, 1.925)?.judgement // 75 ms early
      out.o = run.hit(0, 3.11)?.judgement // edge of ok
      out.none = run.hit(0, 4.111) // just outside ok → no note in reach
      out.wrongLane = run.hit(1, 5)
      out.miss = run.update(10).map((e) => e.judgement)
      out.score = run.score
      out.combo = run.combo
      out.done = run.done
      out.mult = [9, 10, 24, 25, 49, 50].map(multiplierFor)
      return out
    })
    check('engine: ±35 ms is PERFECT', r.p === 'perfect', r.p)
    check('engine: 36 ms is GOOD', r.g === 'good', r.g)
    check('engine: −75 ms is GOOD', r.g2 === 'good', r.g2)
    check('engine: ±110 ms is OK', r.o === 'ok', r.o)
    check('engine: 111 ms is out of reach (no penalty for a stray press)', r.none === null)
    check('engine: wrong lane does not hit', r.wrongLane === null)
    check('engine: unhit notes become MISS once past the OK window', JSON.stringify(r.miss) === '["miss","miss"]', JSON.stringify(r.miss))
    check('engine: run completes', r.done === true)
    check('engine: multiplier ×2 at 10, ×3 at 25, ×4 at 50', JSON.stringify(r.mult) === '[1,2,2,3,3,4]', JSON.stringify(r.mult))
    await page.close()
  }

  // ── 2. photo band
  for (const reduce of [false, true]) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: reduce ? 'reduce' : 'no-preference' })
    await ctx.addInitScript(() => sessionStorage.setItem('saurav:intro-seen', '1'))
    const page = await ctx.newPage()
    await page.goto(base + '/', { waitUntil: 'networkidle' })
    // the band is the decorative photo section (chapter 03 since the chapter rework), wherever it sits
    await page.evaluate(() => { const b = [...document.querySelectorAll('section[aria-hidden]')].find((e) => e.querySelector('img')); window.scrollTo(0, b.getBoundingClientRect().top + scrollY - 200) })
    await page.waitForTimeout(800)
    const read = () =>
      page.evaluate(() => {
        const band = [...document.querySelectorAll('section[aria-hidden]')].find((e) => e.querySelector('img'))
        const track = band.querySelector('.will-change-transform')
        return {
          x: new DOMMatrix(getComputedStyle(track).transform).e,
          text: band.innerText.trim(),
          imgs: band.querySelectorAll('img').length,
          srOnly: band.querySelectorAll('.sr-only').length,
          hidden: band.getAttribute('aria-hidden'),
        }
      })
    const a = await read()
    await page.waitForTimeout(2000)
    const b = await read()
    const speed = Math.abs(b.x - a.x) / 2
    if (reduce) {
      check('photo band, reduced motion: static row', speed === 0, `${speed}px/s`)
    } else {
      check('photo band: photographs only (no words)', a.text === '' && a.imgs >= 6 && a.srOnly === 0, `text="${a.text}" imgs=${a.imgs}`)
      check('photo band: decorative, hidden from screen readers', a.hidden === 'true')
      check('photo band: slow constant drift ≈16 px/s (text tickers 48)', speed > 12 && speed < 20, `${speed.toFixed(1)}px/s`)
    }
    await ctx.close()
  }

  // ── 3. NIGHT flow with real keystrokes
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    await ctx.addInitScript(() => sessionStorage.setItem('saurav:intro-seen', '1'))
    const page = await ctx.newPage()
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto(base + '/?debug', { waitUntil: 'networkidle' })
    // remember a DAY scroll position, then go to NIGHT
    await page.evaluate(() => window.__lenis.scrollTo(2400, { immediate: true }))
    await page.waitForTimeout(400)
    const dayY = await page.evaluate(() => scrollY)
    // one sanctioned exception: chapter 04's NIGHT SET card reads LANES and KEY_LABELS from
    // night/constants.ts (tree-shaken to those two arrays). Engine, chart, screens, font: never.
    const dayNight = await page.evaluate(() => performance.getEntriesByType('resource').map((r) => r.name).filter((n) => n.includes('/night/') && !n.includes('/night/constants.ts')))
    const pixelFont = await page.evaluate(() => performance.getEntriesByType('resource').filter((r) => r.name.includes('Press+Start')).length)
    check('DAY load fetched no NIGHT modules (constants.ts aside)', dayNight.length === 0, dayNight.join(' '))
    check('DAY load did not request the pixel font', pixelFont === 0)
    // the guitarist sheet (src/assets/night/guitarist.png): NIGHT only. Matched by name, not by
    // folder, because a build serves it hashed from /assets/ with no /night/ in the URL.
    const guitarist = await page.evaluate(() => performance.getEntriesByType('resource').filter((r) => /guitarist[^/]*\.png/.test(r.name)).length)
    check('DAY load did not request the guitarist sheet', guitarist === 0)
    await page.evaluate(() => (location.hash = '#night'))
    await page.getByText('Placeholder audio', { exact: true }).first().waitFor()
    check('placeholder is labelled on the title screen', await page.getByText('Placeholder audio', { exact: true }).first().isVisible())
    check('"Skip to the portfolio" visible', await page.getByText('Skip to the portfolio').isVisible())

    await page.getByRole('button', { name: 'Calibrate, then play' }).click()
    check('calibration is mandatory on first play', await page.getByText('Tap to the beat').isVisible())
    await page.getByRole('button', { name: 'Start calibration' }).click()
    await page.waitForFunction(() => window.__calib?.beats?.length === 8)
    const sync = await syncClock(page)
    const beats = await page.evaluate(() => window.__calib.beats.map((b) => window.__calib.perfFor(b)))
    for (const p of beats) await pressAt(page, sync, p, ' ')
    await page.waitForFunction(() => window.__calib.result !== null || document.body.innerText.includes('Try again'), null, { timeout: 5000 })
    const cal = await page.evaluate(() => window.__calib.result)
    check('calibration measured an offset from 8 taps', cal && cal.taps === 8, cal ? `offset ${(cal.offset * 1000).toFixed(1)} ms, spread ${(cal.spread * 1000).toFixed(1)} ms` : 'no result')
    await page.getByTestId('calibration-save').click()
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('saurav:night:calibration')))
    check('calibration offset persisted', stored && Math.abs(stored.offset - cal.offset) < 1e-9)

    // play the first ~12 s exactly on the notes
    await page.waitForFunction(() => window.__night?.t0 > 0)
    const sync2 = await syncClock(page)
    const notes = await page.evaluate(() => window.__night.notes.filter((n) => n.time < 16).map((n) => ({ ...n, p: window.__night.perfFor(n.time) })))
    for (const n of notes) await pressAt(page, sync2, n.p, LANE_KEYS[n.lane])
    await page.waitForTimeout(300)
    const log = await page.evaluate(() => window.__nightLog)
    const js = log.map((l) => l.ev?.judgement ?? 'none')
    const deltas = log.filter((l) => l.ev?.delta != null).map((l) => l.ev.delta * 1000)
    const perfect = js.filter((j) => j === 'perfect').length
    check('scripted on-time presses judge PERFECT', perfect >= notes.length * 0.9, `${perfect}/${notes.length} perfect, deltas ${Math.min(...deltas).toFixed(1)}…${Math.max(...deltas).toFixed(1)} ms`)
    check('Space is a lane key and does not scroll', await page.evaluate(() => scrollY === 0))

    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'Play' }).waitFor()
    check('Esc quits to the title; calibrated offset kept', await page.getByText('Recalibrate').isVisible())
    await page.getByText('Skip to the portfolio').click()
    await page.waitForTimeout(800)
    const back = await page.evaluate(() => ({ y: scrollY, hash: location.hash, hero: !!document.querySelector('#home') }))
    check('leaving NIGHT returns to the same DAY scroll position', back.hero && back.hash === '' && Math.abs(back.y - dayY) <= 2, `was ${dayY}, now ${back.y}`)
    check('no page errors', !errors.length, errors.join(' | '))
    await ctx.close()
  }

  await browser.close()
  process.exit(failed ? 1 : 0)
})()
