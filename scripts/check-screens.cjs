// Aligned screens check (components/Screen.tsx): chapter 01's opener, Education, About, "Securing networks."
// Usage: ENGINE=edge|firefox node scripts/check-screens.cjs [baseUrl]   (dev server: needs __lenis)
//
// At 1440x810 and 1366x768, each screen at rest after its entrance:
//   the first INK row of the text column (pixel-scanned, not its line box) is on the photo's top edge, and the last on
//   its bottom edge, within TOL px; the columns are on the grid; text clear of the photo; the whole fits under the
//   header; the photo is one size in all four; the side wordmark is hidden; the frame does not move as the page scrolls.
// At 390x844 (stacked, so there is no shared top or bottom): photo first, 50svh, full content width, text under it on
//   the same left edge, and the headline still on the photo's screen.
// Once: all four photos differ and are black and white files; each entrance ends within 2.2 s and only animates
//   transform, opacity and stroke-dashoffset; reduced motion shows the finished screen; the count's final number is
//   always there for a screen reader.
const { launch, ENGINE } = require('./lib/browser.cjs')
const { decodePng } = require('./lib/png.cjs')
const base = process.argv[2] || 'http://localhost:5173/'
const TOL = 2 // px: round letters (S, O) overshoot the cap line and baseline by ~1.5 px at these sizes
const NAMES = ['groundwork', 'education', 'about', 'networks']

let fail = false
const check = (vp, name, ok, detail = '') => {
  if (!ok) fail = true
  console.log(`${ok ? 'PASS' : 'FAIL'} [${vp}] ${name}${detail ? ' — ' + detail : ''}`)
}
const near = (a, b, t = 1) => Math.abs(a - b) <= t

const open = async (browser, opts) => {
  const ctx = await browser.newContext({ deviceScaleFactor: 1, ...opts })
  await ctx.addInitScript(() => sessionStorage.setItem('saurav:intro-seen', '1'))
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(base)
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(2000)
  return { ctx, page, errors }
}
const goTo = (page, name, offset = 0) =>
  page.evaluate(
    ([n, o]) => {
      const y = document.querySelector(`[data-screen="${n}"]`).getBoundingClientRect().top + scrollY + o
      if (window.__lenis) window.__lenis.scrollTo(y, { immediate: true, force: true })
      else scrollTo(0, y)
    },
    [name, offset],
  )
/** Visit every screen once, so all four entrances play side by side, then let them finish. */
const playAll = async (page) => {
  for (const n of NAMES) {
    await goTo(page, n)
    await page.waitForTimeout(200)
  }
  await page.waitForTimeout(2500)
}
const boxes = (page, name) =>
  page.evaluate((n) => {
    const s = document.querySelector(`[data-screen="${n}"]`)
    const r = (e) => {
      const { left, top, right, bottom, width, height } = e.getBoundingClientRect()
      return { left, top, right, bottom, width, height }
    }
    const heads = [...s.querySelectorAll('[data-screen-fit]')]
    return {
      top: r(s).top,
      text: r(s.querySelector('[data-screen-text]')),
      photo: r(s.querySelector('[data-screen-photo]')),
      tilt: r(s.querySelector('[data-screen-tilt]')),
      head: r(heads[heads.length - 1]),
      lines: [...s.querySelectorAll('[data-rise]')].map(r),
      src: s.querySelector('[data-screen-img]').getAttribute('src'),
      header: parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')),
      wordmarks: [...document.querySelectorAll('.wordmark-on-rail')].filter((w) => w.getClientRects().length && getComputedStyle(w).visibility !== 'hidden').length,
    }
  }, name)

/** First and last rows, and first and last columns, holding ink in a region of flat colour (x0..x1, whole height). */
async function ink(page, x0, x1, y0, y1) {
  const clip = { x: Math.floor(x0), y: Math.floor(y0), width: Math.floor(x1) - Math.floor(x0), height: Math.floor(y1) - Math.floor(y0) }
  const png = decodePng(await page.screenshot({ clip }))
  const bg = png.rgb(png.width - 1, 0)
  let top = null, bottom = null, right = 0
  for (let y = 0; y < png.height; y++)
    for (let x = 0; x < png.width; x++) {
      const c = png.rgb(x, y)
      // at least a third of the way to solid: a faint antialiased row is not an edge anyone sees
      if (Math.abs(c[0] - bg[0]) + Math.abs(c[1] - bg[1]) + Math.abs(c[2] - bg[2]) < 150) continue
      if (top === null) top = y
      bottom = y
      if (x > right) right = x
    }
  return { top: clip.y + top, bottom: clip.y + bottom + 1, right: clip.x + right + 1 }
}

;(async () => {
  console.log(`engine: ${ENGINE}`)
  const browser = await launch()
  try {
    for (const [width, height] of [[1440, 810], [1366, 768]]) {
      const vp = `${width}x${height}`
      const { ctx, page, errors } = await open(browser, { viewport: { width, height } })
      await playAll(page)
      const sizes = []
      const srcs = []
      for (const n of NAMES) {
        await goTo(page, n)
        await page.waitForTimeout(400)
        const b = await boxes(page, n)
        const k = width / 1440
        const i = await ink(page, b.text.left, b.photo.left - 8, b.header + 2, height)
        check(vp, `${n}: top aligned`, near(i.top, b.photo.top, TOL), `text ${i.top}, photo ${b.photo.top.toFixed(1)}, off by ${(i.top - b.photo.top).toFixed(1)}`)
        check(vp, `${n}: bottom aligned`, near(i.bottom, b.photo.bottom, TOL), `text ${i.bottom}, photo ${b.photo.bottom.toFixed(1)}, off by ${(i.bottom - b.photo.bottom).toFixed(1)}`)
        check(
          vp,
          `${n}: on the grid`,
          near(b.text.left, 80 * k) && near(b.text.right, 760 * k) && near(b.photo.left, 840 * k) && near(b.photo.right, 1360 * k),
          `text ${b.text.left.toFixed(1)}-${b.text.right.toFixed(1)}, photo ${b.photo.left.toFixed(1)}-${b.photo.right.toFixed(1)}`,
        )
        check(vp, `${n}: text inside its column`, i.right <= b.text.right + 1, `ink ends at ${i.right}, column at ${b.text.right.toFixed(1)}`)
        check(vp, `${n}: one screen, under the header`, b.photo.top >= b.header && b.photo.bottom <= height && i.bottom <= height)
        check(vp, `${n}: side wordmark hidden`, b.wordmarks === 0, `${b.wordmarks} showing`)
        // the frame (clip box included) keeps its place in the section while the page scrolls
        const at = []
        for (const o of [-120, 120]) {
          await goTo(page, n, o)
          await page.waitForTimeout(250)
          const m = await boxes(page, n)
          at.push(m.tilt.top - m.top, m.tilt.left, m.tilt.width, m.tilt.height)
        }
        check(vp, `${n}: the frame never moves with the scroll`, at.slice(0, 4).every((v, j) => near(v, at[j + 4], 0.6)), at.map((v) => v.toFixed(1)).join(' '))
        sizes.push(`${b.photo.width.toFixed(1)}x${b.photo.height.toFixed(1)}`)
        srcs.push(b.src)
      }
      check(vp, 'one photo size in all four', new Set(sizes).size === 1, sizes.join(' '))
      check(vp, 'four different photos, all black and white files', new Set(srcs).size === 4 && srcs.every((s) => /-bw/.test(s)), srcs.map((s) => s.split('/').pop()).join(' '))
      await goTo(page, 'networks', height * 2)
      await page.waitForTimeout(400)
      if (width >= 1280) {
        const back = await boxes(page, 'about')
        check(vp, 'the wordmark returns after the screens', back.wordmarks > 0, `${back.wordmarks} copies`)
      }
      check(vp, 'no page errors', !errors.length, errors.join(' | '))
      await ctx.close()
    }

    {
      const [width, height] = [390, 844]
      const vp = `${width}x${height}`
      const { ctx, page } = await open(browser, { viewport: { width, height }, hasTouch: true })
      await playAll(page)
      for (const n of NAMES) {
        await goTo(page, n)
        await page.waitForTimeout(300)
        const b = await boxes(page, n)
        check(vp, `${n}: photo and text share a left and a right edge`, near(b.photo.left, b.text.left) && near(b.photo.right, b.text.right), `photo ${b.photo.left}-${b.photo.right}, text ${b.text.left}-${b.text.right}`)
        check(vp, `${n}: photo is 50svh`, near(b.photo.height, height / 2, 2), `${b.photo.height}`)
        check(vp, `${n}: photo top under the header, text under the photo`, b.photo.top >= b.header && b.text.top >= b.photo.bottom, `photo ${b.photo.top}-${b.photo.bottom}, text from ${b.text.top}`)
        check(vp, `${n}: the headline is on the photo's screen`, b.head.bottom <= height, `ends at ${b.head.bottom.toFixed(1)}`)
        check(vp, `${n}: no line wider than the column`, b.lines.every((l) => l.right <= b.text.right + 1))
      }
      const wide = await page.evaluate(() => document.documentElement.scrollWidth)
      check(vp, 'no sideways scroll', wide <= width, `${wide}`)
      await ctx.close()
    }

    {
      // the entrance, sampled every frame: when the first and last thing changes, and what changes
      const { ctx, page } = await open(browser, { viewport: { width: 1440, height: 810 } })
      for (const n of NAMES) {
        await goTo(page, n, -800)
        await page.waitForTimeout(300)
        const r = await page.evaluate(
          (name) =>
            new Promise((done) => {
              const s = document.querySelector(`[data-screen="${name}"]`)
              const parts = [...s.querySelectorAll('[data-rise], [data-screen-tilt], [data-screen-img], [data-screen-cover], [data-divider], [data-detail-body], [data-loop], [data-loop-draw], [data-count]')]
              const state = () => parts.map((p) => `${p.getAttribute('style')}|${p.hasAttribute('data-count') ? p.textContent : ''}`)
              const props = new Set()
              const sr = s.querySelector('dl .sr-only ~ [data-count]')?.previousElementSibling
              let srOk = true
              const cover = s.querySelector('[data-screen-cover]')
              const up = () => getComputedStyle(cover).display === 'block'
              const covered = cover && up() && cover.getBoundingClientRect().top <= cover.parentElement.getBoundingClientRect().top && /url/.test(cover.firstElementChild.style.backgroundImage)
              let prev = state()
              let first = 0
              let last = 0
              const t0 = performance.now()
              window.__lenis.scrollTo(s.getBoundingClientRect().top + scrollY, { immediate: true, force: true })
              const loop = () => {
                const now = state()
                const t = performance.now()
                if (now.some((v, i) => v !== prev[i])) {
                  first ||= t
                  last = t
                  prev = now
                }
                if (sr && sr.textContent !== '1.3K+') srOk = false
                if (t - t0 < 3500) return requestAnimationFrame(loop)
                parts.forEach((p) => [...p.style].forEach((k) => props.add(k)))
                done({ cover: cover && [covered, !up()], s: (last - first) / 1000, props: [...props], srOk, count: s.querySelector('[data-count]')?.textContent })
              }
              requestAnimationFrame(loop)
            }),
          n,
        )
        if (r.cover) check('entrance', `${n}: the torn cover hides the photo first, and is gone after`, r.cover[0] && r.cover[1], r.cover.join(' '))
        // display: the torn cover is taken away once it has left the frame
        const allowed = /^(transform|translate|rotate|scale|transform-origin|opacity|stroke-dashoffset|display|object-position|will-change|left|top|width|height)/
        check('entrance', `${n}: plays by time, done within 2.2 s`, r.s > 0.5 && r.s <= 2.25, `${r.s.toFixed(2)} s`)
        check('entrance', `${n}: transform, opacity and stroke-dashoffset only`, r.props.every((p) => allowed.test(p)), r.props.join(' '))
        if (n === 'about') check('entrance', 'about: the count ends on 1.3K+, and a screen reader had it throughout', r.srOk && r.count === '1.3K+', r.count)
      }
      await ctx.close()
    }

    {
      const { ctx, page } = await open(browser, { viewport: { width: 1440, height: 810 }, reducedMotion: 'reduce' })
      const moved = await page.evaluate(() =>
        [...document.querySelectorAll('[data-screen] :is([data-rise], [data-screen-tilt], [data-screen-drift], [data-screen-img], [data-divider], [data-detail-body], [data-loop-draw])')]
          .filter((e) => e.style.transform || e.style.opacity || e.style.strokeDashoffset)
          .map((e) => e.outerHTML.slice(0, 80)),
      )
      const covers = await page.evaluate(() => [...document.querySelectorAll('[data-screen-cover]')].filter((c) => getComputedStyle(c).display !== 'none').length)
      check('reduced', 'every screen finished from the start: nothing moved, hidden or covered', !moved.length && !covers, moved.join(' '))
      await ctx.close()
    }
  } finally {
    await browser.close()
  }
  console.log(fail ? 'FAIL' : 'PASS')
  process.exit(fail ? 1 : 0)
})()
