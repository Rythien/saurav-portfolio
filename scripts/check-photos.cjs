// Photo system check: PLATES (one per chapter, with its red statement) and CHIPS (framed thumbnails in
// rows of their own, the dominant class; 2026-12-13).
// Usage: ENGINE=edge|firefox node scripts/check-photos.cjs [baseUrl]   (dev server: needs __lenis / __ST)
//
// At xl widths (1280, 1440, 1920), sweeping the whole page in steps, at every step:
//   chips never touch text (per line box), headings, other media, the spine, the wordmark gutter,
//   and stay inside their own layer (which clips them);
//   plates never touch a heading or body copy (only their own statement's display type), and stay
//   inside their layer.
// Once: counts (≤ 1 plate per chapter, chips as EXPECT), chips 15–20vw from 1024 and 30–40vw below, the
//   the mounted figure ([data-mount], Education) and chapter 03's band tiles ([data-band-chip]) the same, a 3 px mount with a gap, at most one mount in signal red,
//   chips at 0.75× scroll and plates at 0.9×; plates 46vw wide from 1024, 80vw (stacked) below.
// PLATES NEVER SCALE, at every width: at every sweep position every plate's computed transform has no
//   scale (a = d = 1, b = c = 0) and its rendered width equals its layout width. Reintroducing an entry
//   scale, by any route (GSAP, CSS, a transition), fails this.
// Chips show at every width (rows in the flow); the sweep runs at 390 and 1024 too.
// Reduced motion: nothing drifts or scales, all fade to 1.
const { launch, ENGINE } = require('./lib/browser.cjs')
const base = process.argv[2] || 'http://localhost:5173/'
const GAP = 8 // px of clearance a chip keeps from text, media and chrome
const SIGNAL = 'rgb(229, 55, 12)'
// EXPECTED CHIPS PER CHAPTER (2026-12-13; App.tsx, CHIPS says why): every non-plate photo once.
const EXPECT = [
  [2, '01: two'],
  [1, '02: one'],
  [0, '03: none (the band carries its photos)'],
  [1, '04: one'],
]
const SIDES = ['L', 'R', 'R', 'L']

let fail = false
const check = (vp, name, ok, detail) => {
  if (!ok) fail = true
  console.log(`${ok ? 'PASS' : 'FAIL'} [${vp}] ${name}${detail ? ' — ' + detail : ''}`)
}

// runs in the page: every collision at the current scroll position
function collisions(GAP) {
  const hit = (a, b, g = 0) => a.left < b.right + g && a.right > b.left - g && a.top < b.bottom + g && a.bottom > b.top - g
  const onScreen = (r) => r.bottom > 0 && r.top < innerHeight && r.width > 0
  const box = (r) => `${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}×${Math.round(r.height)}`
  const out = []
  // line boxes of every visible text node in a container, skipping the excluded subtree
  const textRects = (root, skip) => {
    const rects = []
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (!n.textContent.trim() || (skip && skip(n.parentElement))) continue
      const el = n.parentElement
      // the chrome copies (spine label, wordmark) are checked as chrome below; sr-only text is not drawn
      if (el.closest('[data-chrome-label], .wordmark-on-rail, .sr-only')) continue
      const cs = getComputedStyle(el)
      if (cs.visibility === 'hidden' || +cs.opacity === 0) continue
      const range = document.createRange()
      range.selectNodeContents(n)
      // only the part an ancestor does not clip is drawn (the zoom's name outgrows its pinned screen)
      const clips = []
      for (let e = el; e; e = e.parentElement) if (/clip|hidden/.test(getComputedStyle(e).overflow)) clips.push(e.getBoundingClientRect())
      for (const full of range.getClientRects()) {
        const r = clips.reduce((q, c) => {
          const left = Math.max(q.left, c.left), top = Math.max(q.top, c.top)
          const right = Math.min(q.right, c.right), bottom = Math.min(q.bottom, c.bottom)
          return { left, top, right, bottom, width: Math.max(0, right - left), height: Math.max(0, bottom - top) }
        }, full)
        if (onScreen(r) && r.height > 0) rects.push({ r, t: n.textContent.trim().slice(0, 24) })
      }
    }
    return rects
  }
  // the chrome: spine rule + label (left rail) and the wordmark (right gutter), on screen copies
  const chrome = [...document.querySelectorAll('[data-chrome-label], .wordmark-on-rail, [data-tick]')]
    .map((e) => e.getBoundingClientRect())
    .filter(onScreen)
  const spineRule = [...document.querySelectorAll('[data-tick-track]')]
    .map((t) => t.parentElement.getBoundingClientRect())
    .filter((r) => r.width > 0)[0]

  for (const layer of document.querySelectorAll('[data-layer]')) {
    const body = layer.querySelector('[data-layer-body]')
    const lr = layer.getBoundingClientRect()
    if (!onScreen(lr)) continue
    const chips = [...body.querySelectorAll('[data-chip]')].filter((c) => c.getBoundingClientRect().width > 0)
    const plates = [...body.querySelectorAll('[data-plate]')]
    if (!chips.length && !plates.length) continue
    const inPhoto = (el) => !!el.closest('[data-chip], [data-plate]')
    const text = textRects(body, inPhoto)
    const media = [...body.querySelectorAll('img, video, canvas, svg')]
      .filter((m) => !inPhoto(m))
      .map((m) => m.getBoundingClientRect())
      .filter(onScreen)
    const headings = [...body.querySelectorAll('h1, h2, h3, h4')].map((h) => h.getBoundingClientRect()).filter(onScreen)
    // A photo cut by its layer's edge is a defect only where that edge is SEEN: the top edge once the
    // wipe has fully opened (while it is still wiping, the front is what reveals everything), the
    // bottom edge whenever it is on screen.
    const insetTop = parseFloat((getComputedStyle(body).clipPath.match(/(?:inset\(|path\(.M ?0 )([-\d.]+)/) || [0, 0])[1])
    const cut = (r) => (r.top < lr.top - 0.5 && insetTop <= 0.5 && lr.top > 0) || (r.bottom > lr.bottom + 0.5 && lr.bottom < innerHeight)

    for (const c of chips) {
      const r = c.getBoundingClientRect()
      if (!onScreen(r)) continue
      const name = c.querySelector('img').getAttribute('src').split('/').pop().slice(0, 16)
      for (const t of text) if (hit(r, t.r, GAP)) out.push(`chip ${name} at ${box(r)} touches text "${t.t}" at ${box(t.r)}`)
      for (const m of media) if (hit(r, m, GAP)) out.push(`chip ${name} at ${box(r)} touches media at ${box(m)}`)
      for (const ch of chrome) if (hit(r, ch, GAP)) out.push(`chip ${name} at ${box(r)} touches chrome at ${box(ch)}`)
      if (spineRule && r.left < spineRule.right + GAP)
        out.push(`chip ${name} at ${box(r)} crosses the spine at x ${Math.round(spineRule.right)}`)
      const gutter = parseFloat(getComputedStyle(body).paddingRight) || 0
      if (r.right > innerWidth - gutter - GAP) out.push(`chip ${name} at ${box(r)} enters the wordmark gutter (${gutter}px)`)
      if (cut(r)) out.push(`chip ${name} at ${box(r)} is cut by its layer's visible edge ${box(lr)}`)
      for (const o of chips) if (o !== c && hit(r, o.getBoundingClientRect(), GAP)) out.push(`chip ${name} touches another chip`)
    }
    for (const p of plates) {
      const r = p.getBoundingClientRect()
      if (!onScreen(r)) continue
      // the plate's own statement is display type and may cross it; nothing else may
      const row = p.closest('[data-plate]').parentElement.parentElement
      const statement = row.lastElementChild
      for (const t of textRects(body, (el) => inPhoto(el) || statement.contains(el)))
        if (hit(r, t.r)) out.push(`plate at ${box(r)} touches text "${t.t}" at ${box(t.r)}`)
      for (const h of headings) if (hit(r, h)) out.push(`plate at ${box(r)} touches a heading at ${box(h)}`)
      if (cut(r)) out.push(`plate at ${box(r)} is cut by its layer's visible edge ${box(lr)}`)
    }
  }
  return out
}

const XL = [
  { name: '1440', width: 1440, height: 900 },
  { name: '1280', width: 1280, height: 800 },
  { name: '1920', width: 1920, height: 1080 },
]
const NARROW = [
  { name: '390', width: 390, height: 844 },
  { name: '1024', width: 1024, height: 768 },
]

;(async () => {
  console.log(`engine: ${ENGINE}`)
  const browser = await launch()
  try {
    for (const vp of [...XL, ...NARROW]) {
      const xl = XL.includes(vp)
      const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1 })
      await ctx.addInitScript(() => sessionStorage.setItem('saurav:intro-seen', '1'))
      const page = await ctx.newPage()
      const errs = []
      page.on('pageerror', (e) => errs.push(e.message))
      await page.goto(base)
      await page.waitForFunction(() => window.__lenis && window.__ST, null, { timeout: 15000 })
      await page.waitForTimeout(1500)
      const go = async (y) => {
        await page.evaluate((yy) => window.__lenis.scrollTo(yy, { immediate: true, force: true }), y)
        await page.waitForTimeout(60)
      }

      // structure: per chapter, ≤ 1 plate and 2–4 displayed chips; sizes; no signal borders
      const s = await page.evaluate(() => {
        const ch = ['#groundwork', '#by-day', '#by-night', '#after-hours'].map(
          (a) => document.querySelector(a).getBoundingClientRect().top + scrollY,
        )
        // a photo belongs to the chapter of its LAYER: the last chapter anchor above the layer's bottom
        // (a chapter's head layer holds its anchor below the layer's top, and may hold chips above it)
        const which = (el) => {
          const lb = el.closest('[data-layer]').getBoundingClientRect().bottom + scrollY
          let i = 0
          while (i < 3 && ch[i + 1] < lb) i++
          return i
        }
        const shown = (el) => el.getBoundingClientRect().width > 0
        const chips = [...document.querySelectorAll('[data-chip]')]
        const plates = [...document.querySelectorAll('[data-plate]')]
        const per = [0, 1, 2, 3].map((i) => ({
          chips: chips.filter((c) => shown(c) && which(c.parentElement) === i).length,
          plates: plates.filter((p) => which(p.parentElement) === i).length,
        }))
        return {
          per,
          shown: chips.filter(shown).length,
          sizes: chips.filter(shown).map((c) => c.getBoundingClientRect().width / document.documentElement.clientWidth),
          mounts: [...document.querySelectorAll('[data-mount]')].map(
            (m) => m.getBoundingClientRect().width / document.documentElement.clientWidth,
          ),
          // which half of the page column each displayed chip sits in, in document order
          sides: chips.filter(shown).map((c) => {
            const r = c.parentElement.getBoundingClientRect()
            const col = c.closest('.page-pad').getBoundingClientRect()
            return r.left + r.width / 2 < col.left + col.width / 2 ? 'L' : 'R'
          }),
          band: [...document.querySelectorAll('[data-band-chip]')].map((t) => {
            const r = t.getBoundingClientRect()
            const cs = getComputedStyle(t)
            return { w: r.width / document.documentElement.clientWidth, sq: Math.abs(r.width - r.height) <= 1, b: cs.borderTopWidth, g: parseFloat(cs.paddingTop) }
          }),
          borders: [...document.querySelectorAll('.mount')].map((c) => getComputedStyle(c).borderTopColor),
          borderW: chips.map((c) => getComputedStyle(c).borderTopWidth),
          gap: chips.map((c) => getComputedStyle(c).paddingTop),
        }
      })
      if (xl) {
        check(
          vp.name,
          'per chapter: at most one plate',
          s.per.every((c) => c.plates <= 1),
          JSON.stringify(s.per.map((c) => c.plates)),
        )
        check(
          vp.name,
          `chips per chapter as decided (${EXPECT.map((e) => e[1]).join('; ')})`,
          s.per.every((c, i) => c.chips === EXPECT[i][0]),
          JSON.stringify(s.per.map((c) => c.chips)),
        )
        check(vp.name, `chip sides as placed (${SIDES.join(' ')})`, s.sides.join() === SIDES.join(), s.sides.join(' '))
      } else {
        check(vp.name, 'plates still present', s.per.reduce((a, c) => a + c.plates, 0) === 3)
      }
      {
        const [lo, hi] = vp.width >= 1024 ? [0.15, 0.2] : [0.3, 0.4]
        const inRange = (v) => v >= lo - 0.005 && v <= hi + 0.005
        const pct = (a) => a.map((v) => (v * 100).toFixed(1) + '%').join(' ')
        check(
          vp.name,
          `all ${EXPECT.reduce((a, e) => a + e[0], 0)} chips shown`,
          s.shown === EXPECT.reduce((a, e) => a + e[0], 0),
          `${s.shown}`,
        )
        check(
          vp.name,
          `chips are ${lo * 100}–${hi * 100}vw, not uniform`,
          s.sizes.every(inRange) && new Set(s.sizes.map((v) => v.toFixed(3))).size > 1,
          pct(s.sizes),
        )
        check(vp.name, `mounted figure (Education) is ${lo * 100}–${hi * 100}vw`, s.mounts.length === 1 && s.mounts.every(inRange), pct(s.mounts))
        check(
          vp.name,
          `band tiles (03) are chips: square, ${lo * 100}–${hi * 100}vw, 3 px mount, a visible gap`,
          s.band.length >= 6 && s.band.every((t) => t.sq && inRange(t.w) && t.b === '3px' && t.g >= 3),
          `${s.band.length} tiles, ${pct([...new Set(s.band.map((t) => +t.w.toFixed(4)))])}, square ${s.band.every((t) => t.sq)}`,
        )
        check(
          vp.name,
          'chip mount: 3 px border, a visible gap',
          s.borderW.every((w) => w === '3px') && s.gap.every((g) => parseFloat(g) >= 3),
          `${[...new Set(s.borderW)]} / gap ${[...new Set(s.gap)]}`,
        )
        check(
          vp.name,
          'at most one mount in signal red',
          s.borders.filter((b) => b === SIGNAL).length <= 1,
          `${s.borders.filter((b) => b === SIGNAL).length} red`,
        )
      }

      // the sweep: every 60 px of the page
      const H = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)
      const problems = new Map()
      const scaled = []
      for (let y = 0; y <= H; y += 60) {
        await go(y)
        for (const p of await page.evaluate(() =>
          [...document.querySelectorAll('[data-plate]')]
            .map((e) => {
              const m = new DOMMatrix(getComputedStyle(e).transform === 'none' ? '' : getComputedStyle(e).transform)
              const w = e.getBoundingClientRect().width
              return m.a === 1 && m.d === 1 && m.b === 0 && m.c === 0 && Math.abs(w - e.offsetWidth) < 0.5
                ? null
                : `matrix(${m.a},${m.b},${m.c},${m.d}) rendered ${w.toFixed(1)} vs ${e.offsetWidth}`
            })
            .filter(Boolean),
        ))
          if (scaled.length < 4) scaled.push(`y=${y}: ${p}`)

        for (const p of await page.evaluate(collisions, GAP))
          if (!problems.has(p.replace(/\d+,-?\d+ /g, ''))) problems.set(p.replace(/\d+,-?\d+ /g, ''), `y=${y}: ${p}`)
      }
      check(vp.name, `plates never scale (every plate, ${Math.floor(H / 60) + 1} positions)`, scaled.length === 0, scaled.join('\n      '))
      const pw = await page.evaluate(() =>
        [...document.querySelectorAll('[data-plate]')].map((e) => e.offsetWidth / document.documentElement.clientWidth),
      )
      const want = vp.width >= 1024 ? 0.46 : 0.8
      check(
        vp.name,
        `plates are ${want * 100}vw (${vp.width >= 1024 ? 'behind/beside, from 1024' : 'stacked, below 1024'})`,
        pw.length > 0 && pw.every((v) => Math.abs(v - want) < 0.005),
        pw.map((v) => (v * 100).toFixed(1) + '%').join(' '),
      )
      check(
        vp.name,
        `sweep (${Math.floor(H / 60) + 1} positions): no chip/plate collision, nothing clipped by its layer`,
        problems.size === 0,
        [...problems.values()].slice(0, 8).join('\n      '),
      )

      if (xl) {
        // rates: move 120 px around each element's rest point, compare its screen travel with the page's
        const rates = await page.evaluate(() =>
          ['[data-chip]', '[data-plate]'].map((sel) => {
            const el = [...document.querySelectorAll(sel)].find((e) => e.getBoundingClientRect().width > 0)
            const w = el.parentElement.getBoundingClientRect()
            return { sel, c: w.top + scrollY + w.height / 2 }
          }),
        )
        for (const r of rates) {
          const y0 = Math.round(r.c - vp.height / 2 - 60)
          await go(y0)
          const a = await page.evaluate(
            (s) => [...document.querySelectorAll(s)].find((e) => e.getBoundingClientRect().width > 0).getBoundingClientRect(),
            r.sel,
          )
          await go(y0 + 120)
          const b = await page.evaluate(
            (s) => [...document.querySelectorAll(s)].find((e) => e.getBoundingClientRect().width > 0).getBoundingClientRect(),
            r.sel,
          )
          const rate = (a.top + a.height / 2 - (b.top + b.height / 2)) / 120
          const want = r.sel === '[data-chip]' ? 0.75 : 0.9
          check(
            vp.name,
            `${r.sel === '[data-chip]' ? 'chip' : 'plate'} moves at ${want}× scroll`,
            Math.abs(rate - want) < 0.03,
            `${rate.toFixed(3)}×`,
          )
        }
        // plate scale: entering (top at the bottom edge) and at the viewport centre
        const pc = await page.evaluate(() => {
          const w = document.querySelector('[data-plate]').parentElement.getBoundingClientRect()
          return { top: w.top + scrollY, c: w.top + scrollY + w.height / 2 }
        })
        const scaleAt = async (y) => {
          await go(y)
          return page.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector('[data-plate]')).transform).a)
        }
        const sEnter = await scaleAt(Math.round(pc.top - vp.height + 1))
        const sMid = await scaleAt(Math.round(pc.c - vp.height / 2))
        check(vp.name, 'plate never scales (entering and at the centre)', sEnter === 1 && sMid === 1, `${sEnter} / ${sMid}`)
        const tf = await page.evaluate(() =>
          [...document.querySelectorAll('[data-chip], [data-plate]')]
            .map((e) => e.style.transform)
            .find((t) => t && !/^translate3d\(0px, -?[\d.e-]+px, 0px\)$|^translate\(0px, -?[\d.e-]+px\)$/.test(t)),
        )
        check(vp.name, 'transforms are translate only (no scale)', !tf, tf || '')
      }
      check(vp.name, 'no page errors', !errs.length, errs.join(' | '))
      await ctx.close()
    }

    // reduced motion, 1440: no drift, no scale, faded in on arrival
    {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, reducedMotion: 'reduce' })
      await ctx.addInitScript(() => sessionStorage.setItem('saurav:intro-seen', '1'))
      const page = await ctx.newPage()
      await page.goto(base)
      await page.waitForTimeout(1500)
      const H = await page.evaluate(() => document.documentElement.scrollHeight)
      for (let y = 0; y < H; y += 400) {
        await page.evaluate((yy) => scrollTo(0, yy), y)
        await page.waitForTimeout(80)
      }
      await page.waitForTimeout(900)
      const r = await page.evaluate(() =>
        [...document.querySelectorAll('[data-chip], [data-plate]')].map((e) => ({
          t: getComputedStyle(e).transform,
          o: getComputedStyle(e).opacity,
        })),
      )
      check(
        'reduced',
        'no drift and no scale (identity transforms)',
        r.every((x) => x.t === 'none' || x.t === 'matrix(1, 0, 0, 1, 0, 0)'),
        [...new Set(r.map((x) => x.t))].join(' '),
      )
      check(
        'reduced',
        'every photo faded in to full opacity',
        r.every((x) => x.o === '1'),
        [...new Set(r.map((x) => x.o))].join(' '),
      )
      await ctx.close()
    }
  } finally {
    await browser.close()
  }
  console.log(fail ? 'FAIL' : 'PASS')
  process.exit(fail ? 1 : 0)
})()
