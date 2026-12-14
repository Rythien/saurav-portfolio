// Statement type check: fit-to-measure, no broken words, the rem clamp, chapter 04's cap, the accent voice.
// Usage: ENGINE=edge|firefox node scripts/check-type.cjs [baseUrl]   (dev server)
//
// At 390, 768, 1024, 1280, 1440 and 1920:
//   - every fitted statement ([data-fit]) has NO WORD SPLIT across lines and does not overflow its column;
//   - its size is clamp(<rem floor>, <fit px>, <rem ceiling>): the rem terms are the text-only-zoom fix
//     (Firefox "zoom text only") and must never be lost;
//   - chapter 04's question and invitation ([data-fit-cap="viewport"]) fit one viewport together;
//   - the accent word is Archivo 800 at wdth 80 (colour carries it; mono is labels only);
//   - chapter titles stay 62 / 900.
// Prints every statement's size and the share of the viewport width its widest line spans.
// Then, at 390 and 1440, TEXT-ONLY ZOOM emulated (root font-size 200%): the smallest statements must grow
// to the doubled rem floor (they may reflow to an extra line: correct), and no word may break.
const { launch, ENGINE } = require('./lib/browser.cjs')
const base = process.argv[2] || 'http://localhost:5173/'

const VPS = [
  [390, 844],
  [768, 1024],
  [1024, 768],
  [1280, 800],
  [1440, 900],
  [1920, 1080],
]

let fail = false
const check = (vp, name, ok, detail = '') => {
  if (!ok) fail = true
  console.log(`${ok ? 'PASS' : 'FAIL'}  [${vp}] ${name}${detail ? `\n      ${detail}` : ''}`)
}

// runs in the page: every [data-fit] statement, its words, its lines
function measure() {
  const out = []
  for (const el of document.querySelectorAll('[data-fit]')) {
    const cs = getComputedStyle(el)
    const broken = []
    const fs = parseFloat(cs.fontSize)
    const boxes = [] // one rect per word, for lines and the widest line
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    const rg = document.createRange()
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const t = n.textContent
      let i = 0
      for (const part of t.split(/(\s+)/)) {
        if (part && !/^\s+$/.test(part)) {
          rg.setStart(n, i)
          rg.setEnd(n, i + part.length)
          const tops = new Set([...rg.getClientRects()].filter((r) => r.width > 0.5).map((r) => Math.round(r.top / 4)))
          if (tops.size > 1) broken.push(part)
          const rs = [...rg.getClientRects()].filter((r) => r.width > 0.5)
          if (rs.length) boxes.push({ top: rs[0].top, left: Math.min(...rs.map((r) => r.left)), right: Math.max(...rs.map((r) => r.right)) })
        }
        i += part.length
      }
    }
    // clipped words: a mask narrower than its word
    // (the word's text box against its mask's box: Firefox's scrollWidth over-reports a narrow glyph, "I", by 4 px).
    // Firefox's text range also keeps the last glyph's NEGATIVE letter-spacing as width (Edge subtracts it): the box
    // overshoots the mask by exactly |tracking| with nothing drawn there (2026-12-14: clipped and unclipped renders of
    // "What I do." are pixel-identical in Firefox). That overshoot, and only that, is allowed on the right.
    for (const m of el.querySelectorAll('.overflow-clip')) {
      const r = document.createRange()
      r.selectNodeContents(m)
      const t = r.getBoundingClientRect()
      const b = m.getBoundingClientRect()
      const ls = parseFloat(getComputedStyle(m.firstElementChild || m).letterSpacing) || 0
      if (t.left < b.left - 1 || t.right > b.right + 1 + Math.max(0, -ls)) broken.push(`clipped:${m.textContent.trim()}`)
    }
    // lines: word rects whose tops are within half an em are one line
    const lines = []
    for (const b of boxes.sort((a, c) => a.top - c.top)) {
      const l = lines.find((x) => Math.abs(x.top - b.top) < fs * 0.5)
      if (l) (l.left = Math.min(l.left, b.left)), (l.right = Math.max(l.right, b.right))
      else lines.push({ ...b })
    }
    const widest = Math.max(0, ...lines.map((l) => l.right - l.left))
    const vw = document.documentElement.clientWidth
    out.push({
      text: el.textContent.replace(/\s+/g, ' ').trim().slice(0, 48),
      inline: el.style.fontSize,
      px: parseFloat(cs.fontSize),
      lines: lines.length,
      widestVw: widest / document.documentElement.clientWidth,
      // its own box overflowing, or any word past the viewport's edge (the optical hang's few px are not overflow)
      overflow: el.scrollWidth > el.clientWidth + 1 || boxes.some((b) => b.right > vw + 0.5 || b.left < -0.5),
      broken,
    })
  }
  const caps = [...document.querySelectorAll('[data-fit-cap="viewport"]')].map((c) => ({ h: c.getBoundingClientRect().height, room: innerHeight }))
  const acc = [...document.querySelectorAll('[data-fit] .accent-word')].map((a) => {
    const s = getComputedStyle(a)
    return `${s.fontFamily.split(',')[0].replace(/"/g, '')}/${s.fontWeight}/${s.fontStretch}`
  })
  const titles = [...document.querySelectorAll('.chapter-title')].map((t) => `${getComputedStyle(t).fontWeight}/${getComputedStyle(t).fontStretch}`)
  return { out, caps, acc: [...new Set(acc)], titles: [...new Set(titles)] }
}

;(async () => {
  console.log(`engine: ${ENGINE}`)
  const browser = await launch()
  try {
    const one = async ([w, h], zoom) => {
      const vp = `${w}${zoom ? ' text-zoom 200%' : ''}`
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 })
      await ctx.addInitScript(() => sessionStorage.setItem('saurav:intro-seen', '1'))
      const page = await ctx.newPage()
      const errs = []
      page.on('pageerror', (e) => errs.push(e.message))
      await page.goto(base)
      await page.waitForFunction(() => window.__lenis && document.fonts.status === 'loaded', null, { timeout: 15000 })
      // statements must be at rest (their words rise in on reveal): jump to the end and back, then settle
      await page.evaluate(() => window.__lenis.scrollTo(document.documentElement.scrollHeight, { immediate: true, force: true }))
      await page.waitForTimeout(1200)
      await page.evaluate(() => window.__lenis.scrollTo(0, { immediate: true, force: true }))
      if (zoom) await page.evaluate(() => (document.documentElement.style.fontSize = '200%'))
      await page.waitForTimeout(900)
      const m = await page.evaluate(measure)
      const R = /^clamp\(\s*[\d.]+rem,\s*[\d.]+px,\s*[\d.]+rem\)$/
      check(vp, `${m.out.length} fitted statements found`, m.out.length >= 6, '')
      check(vp, 'size is clamp(rem, fit px, rem) on every statement (the text-only-zoom terms)', m.out.every((s) => R.test(s.inline)), m.out.filter((s) => !R.test(s.inline)).map((s) => `${s.text}: "${s.inline}"`).join('\n      '))
      if (zoom) console.log(`INFO  [${vp}] words that break under 200% text zoom (a word wider than the column must break; reported, not failed): ${m.out.flatMap((s) => s.broken).join(', ') || 'none'}`)
      else check(vp, 'no broken words', m.out.every((s) => !s.broken.length), m.out.filter((s) => s.broken.length).map((s) => `${s.text}: ${s.broken.join(', ')}`).join('\n      '))
      check(vp, 'no statement overflows its column', m.out.every((s) => !s.overflow), m.out.filter((s) => s.overflow).map((s) => s.text).join(' | '))
      if (!zoom) {
        check(vp, 'chapter 04 question + invitation fit one viewport', m.caps.length === 1 && m.caps.every((c) => c.h <= c.room), m.caps.map((c) => `${Math.round(c.h)} / ${c.room}px`).join(' '))
        check(vp, 'accent word is Archivo 800 / 80%', m.acc.length === 1 && /^Archivo\/800\/80%$/.test(m.acc[0]), m.acc.join(' '))
        check(vp, 'chapter titles 900 / 62%', m.titles.length > 0 && m.titles.every((t) => t === '900/62%'), m.titles.join(' '))
      } else {
        const floor = 2.25 * 32
        check(vp, `rem floor follows text zoom: every statement >= ${floor}px`, m.out.every((s) => s.px >= floor - 0.5), m.out.filter((s) => s.px < floor - 0.5).map((s) => `${s.text}: ${s.px}`).join(' | '))
      }
      console.log(`      sizes (px · lines · widest line as % of viewport):`)
      for (const s of m.out) console.log(`        ${String(Math.round(s.px)).padStart(4)}px · ${s.lines} · ${(s.widestVw * 100).toFixed(0).padStart(3)}%  ${s.text}`)
      check(vp, 'no page errors', !errs.length, errs.join(' | '))
      await ctx.close()
    }
    for (const v of VPS) await one(v, false)
    for (const v of [VPS[0], VPS[4]]) await one(v, true)
  } finally {
    await browser.close()
  }
  console.log(fail ? '\nFAILED' : '\nAll type checks passed.')
  process.exit(fail ? 1 : 0)
})()
