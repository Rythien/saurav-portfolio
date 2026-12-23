// Torn-edge check: during every wipe, walk the boundary between the two surfaces column by column and
// fail on a long flat run. A torn edge never keeps the same y for more than a few dozen columns.
// Usage: ENGINE=edge|firefox node scripts/check-edges.cjs [baseUrl]   (dev server: needs __lenis)
// Env: MAXRUN (40 px, the limit at the envelope's peak), OUT (directory for a PNG of every failing sample)
//
// Method: all content and chrome are hidden, so the screenshot holds surfaces only. In each column,
// scan up from the bottom through the incoming surface's colour; the first row that is not it is the
// boundary (islands ahead of the ridge are therefore ignored). Columns with no boundary on screen
// are skipped. Sampled at wipe progress 25, 50, 75, 90 and 97%. Not at 0 or 100%: the envelope is zero
// there, so there is no torn boundary to measure (at 100% only the straight join of two sections).
//
// The allowed run follows the envelope. The tear's amplitude is zPeak * sin(PI p)^shape (lib/tear.ts), and
// a smaller amplitude is legitimately flatter, so: allowed = MAXRUN / sin(PI p)^shape. MAXRUN is the limit
// at the peak; 25 and 75% allow 1.37x, 90% 2.9x, 97% 8.4x.
const fs = require('fs')
const path = require('path')
const { launch, ENGINE } = require('./lib/browser.cjs')

const base = process.argv[2] || 'http://localhost:5173/'
const MAXRUN = Number(process.env.MAXRUN || 40)
const OUT = process.env.OUT
const START_AT = 0.5
const SPAN = 0.4
const SAMPLES = [0.25, 0.5, 0.75, 0.9, 0.97]
// read from the source so the check cannot drift from the envelope it follows
const SHAPE = Number(/\bshape: ([\d.]+)/.exec(fs.readFileSync(path.join(__dirname, '../src/lib/motion.ts'), 'utf8'))[1])
const allowed = (p) => Math.round(MAXRUN / Math.pow(Math.sin(Math.PI * p), SHAPE))
const VIEWPORTS = [
  { name: '1440', width: 1440, height: 900 },
  { name: '390', width: 390, height: 844 },
]
const HIDE = 'header, [data-layer-body] > *, [data-layer-under="chrome"] { visibility: hidden !important }'

;(async () => {
  console.log(`engine: ${ENGINE}, allowed flat run by progress: ${SAMPLES.map((p) => `${p * 100}% ${allowed(p)} px`).join(', ')}`)
  if (OUT) fs.mkdirSync(OUT, { recursive: true })
  const browser = await launch()
  let fails = 0
  let samples = 0
  try {
    for (const vp of VIEWPORTS) {
      const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: 1 })
      await ctx.addInitScript(() => sessionStorage.setItem('saurav:intro-seen', '1'))
      const page = await ctx.newPage()
      const lab = await ctx.newPage() // decodes the screenshots
      await page.bringToFront()
      await page.goto(base)
      await page.waitForFunction(() => window.__lenis && document.getElementById('tear-filters'), null, { timeout: 20000 })
      await page.waitForTimeout(2000)
      // the header is opaque: a boundary behind it is not on screen
      const head = await page.evaluate(() => Math.ceil(document.querySelector('header').getBoundingClientRect().bottom))
      await page.addStyleTag({ content: HIDE })
      const wipes = await page.evaluate(() => {
        const all = [...document.querySelectorAll('[data-layer]')]
          .map((el, i) => ({ el, i, top: el.getBoundingClientRect().top + scrollY }))
          .sort((a, b) => a.top - b.top)
        const colour = (el) => getComputedStyle(el.querySelector('[data-layer-body]')).getPropertyValue('--paper').trim().split(/\s+/).map(Number)
        return all.slice(1).flatMap((l, k) => {
          if (l.el.hasAttribute('data-layer-still')) return []
          const prev = all[k].el
          l.el.dataset.edgeId = String(k)
          const r = l.el.dataset.layerReveal
          return [{ id: k, from: prev.dataset.surface || 'paper', to: l.el.dataset.surface || 'paper', reveal: r ?? null, a: colour(prev), b: colour(l.el) }]
        })
      })
      console.log(`\n[${vp.name}] ${wipes.length} wipes, header covers ${head} px`)
      console.log('wipe                          p     longest flat run  allowed   at y   layer top  columns  verdict')
      for (const w of wipes) {
        const name = `${String(w.id).padStart(2)} ${w.from}>${w.to}${w.reveal === null ? '' : ` opener ${Number(w.reveal) + 1}`}`
        for (const p of SAMPLES) {
          // measured each time: late layout moves layers
          const top = await page.evaluate((id) => document.querySelector(`[data-edge-id="${id}"]`).getBoundingClientRect().top + scrollY, w.id)
          const y = Math.round(top - vp.height * (START_AT - SPAN * p))
          await page.evaluate((yy) => window.__lenis.scrollTo(yy, { immediate: true, force: true }), y)
          await page.waitForTimeout(200)
          const layerTop = await page.evaluate((id) => Math.round(document.querySelector(`[data-edge-id="${id}"]`).getBoundingClientRect().top), w.id)
          const png = await page.screenshot()
          const r = await lab.evaluate(async ({ src, a, b, head }) => {
            const img = new Image()
            img.src = src
            await img.decode()
            const c = new OffscreenCanvas(img.width, img.height).getContext('2d', { willReadFrequently: true })
            c.drawImage(img, 0, 0)
            const { data, width: W, height: H } = c.getImageData(0, 0, img.width, img.height)
            const dist = (o, t) => Math.abs(data[o] - t[0]) + Math.abs(data[o + 1] - t[1]) + Math.abs(data[o + 2] - t[2])
            const incoming = (x, y) => dist((y * W + x) * 4, b) < dist((y * W + x) * 4, a)
            const edge = []
            for (let x = 0; x < W; x++) {
              let y = H - 1
              while (y >= 0 && incoming(x, y)) y--
              edge.push(y >= H - 3 || y < head ? null : y + 1) // the screen's last rows and everything under the header are not visible
            }
            let best = 0
            let bestY = null
            let run = 0
            edge.forEach((v, x) => {
              run = v === null ? 0 : x && edge[x - 1] === v ? run + 1 : 1
              if (run > best) [best, bestY] = [run, v]
            })
            return { best, bestY, found: edge.filter((v) => v !== null).length, W }
          }, { src: 'data:image/png;base64,' + png.toString('base64'), a: w.a, b: w.b, head })
          samples++
          const bad = r.best > allowed(p)
          if (bad) {
            fails++
            if (OUT) fs.writeFileSync(path.join(OUT, `${vp.name}-w${w.id}-p${Math.round(p * 100)}.png`), png)
          }
          const label = `${Math.round(p * 100)}%`
          console.log(`${name.padEnd(28)} ${label.padStart(5)} ${String(r.best).padStart(14)} px ${String(allowed(p)).padStart(8)} ${String(r.bestY ?? '-').padStart(6)} ${String(layerTop).padStart(10)} ${String(r.found).padStart(8)}  ${bad ? 'FAIL' : r.found ? 'ok' : 'no boundary on screen'}`)
        }
      }
      await ctx.close()
    }
  } finally {
    await browser.close()
  }
  console.log(`\n${fails ? 'FAIL' : 'PASS'} torn edges: ${fails} of ${samples} samples have a flat run over what the envelope allows`)
  process.exit(fails ? 1 : 0)
})()
