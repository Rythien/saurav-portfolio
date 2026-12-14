/**
 * STATEMENTS FILL THE MEASURE (2026-12-11). Each statement is sized so its longest line spans its column,
 * the way the reference sets display type: short statements become enormous, long passages smaller.
 *
 * Per statement ([data-fit], components/Statement.tsx):
 *   1. measure each unbreakable unit (a word's mask, or a nowrap accent group) and the space, in em;
 *   2. for n = 1, 2, … lines, split the units into n lines minimising the widest (a balanced break) and
 *      take the size at which that widest line spans the column;
 *   3. use the fewest lines whose size is at least the display-l step (the old fixed size: long statements
 *      never get smaller than they were), or the most lines if none reaches it.
 * A wrapper marked [data-fit-cap="viewport"] (chapter 04's question and its invitation) is then scaled as
 * one group until it fits in one viewport below the header.
 *
 * TEXT-ONLY ZOOM (Firefox; WCAG 1.4.4): KEEP THE REM TERMS. The size is clamp(2.25rem, <fit>px, 16rem): the fit
 * is a px length from the column (zoom-invariant, like the old display-fit's cqi), the floor and ceiling are
 * rem. At default the fit always wins (every fitted size is above 36px). Under text-only zoom the rem floor
 * grows past the smaller statements and wins: they grow and reflow to an extra line, which is correct (the
 * fit yields to legibility); statements already larger than the zoomed floor stay as they are. (An all-rem
 * size was tried and rejected: at 200% every statement doubled and each word that spans the column broke.)
 * Word widths are measured in em, so a refit under zoom gives the same px. Recomputed on load, when fonts are
 * ready, when its column changes width, and (for the chapter 04 cap) when the viewport height changes.
 */

const REM = 16 // the conversion: deliberately constant (see above)
const FLOOR = 2.25 // rem, as the old display-fit: below every fitted size at default (smallest: 63px)
const CEIL = 16 // rem
const SPARE = 0.985 // a little spare so rounding never pushes the widest line onto a new line

const els = new Set<HTMLElement>()
let raf = 0
let lastH = -1

/** The display-l size at this viewport, in px at default text size (the fewest-lines threshold). */
function displayL() {
  const p = document.createElement('span')
  p.className = 'statement text-display-l'
  p.style.cssText = 'position:absolute;visibility:hidden'
  p.textContent = 'M'
  document.body.appendChild(p)
  const px = parseFloat(getComputedStyle(p).fontSize)
  const root = parseFloat(getComputedStyle(document.documentElement).fontSize) || REM
  p.remove()
  return (px * REM) / root
}

/** Smallest possible widest line when splitting `w` (em widths, `s` em per space) into `n` lines. */
function balanced(w: number[], s: number, n: number) {
  const m = w.length
  const width = (i: number, j: number) => {
    let t = 0
    for (let k = i; k < j; k++) t += w[k]
    return t + s * (j - i - 1)
  }
  // best[k][j]: minimal widest line for the first j units in k lines
  const best = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(Infinity))
  best[0][0] = 0
  for (let k = 1; k <= n; k++)
    for (let j = 1; j <= m; j++)
      for (let i = k - 1; i < j; i++) best[k][j] = Math.min(best[k][j], Math.max(best[k - 1][i], width(i, j)))
  return best[n][m]
}

/** The fitted size in rem for one statement, at its column's current width. */
function fitOne(el: HTMLElement, threshold: number) {
  const fs = parseFloat(getComputedStyle(el).fontSize)
  // rects include transforms (Contact scales in from 0.92): measure in the element's own, unscaled px
  const k = el.offsetWidth ? el.getBoundingClientRect().width / el.offsetWidth : 1
  const col = (el.parentElement ?? el).clientWidth - parseFloat(getComputedStyle(el.parentElement!).paddingLeft) - parseFloat(getComputedStyle(el.parentElement!).paddingRight)
  // unbreakable units, in em: whitespace separates them; an element and text touching it with no space
  // between (a mask and its trailing full stop) are one unit
  // measure every unit at its NATURAL width: a word already wrapped inside its mask (too big for a narrow
  // column) would report the column's width instead, and the fit would come out too large
  const prev = [el.style.width, el.style.whiteSpace]
  el.style.width = 'max-content'
  el.style.whiteSpace = 'nowrap'
  const w: number[] = []
  let glue = false // the next piece joins the previous unit
  const add = (px: number) => {
    if (glue && w.length) w[w.length - 1] += px / fs
    else w.push(px / fs)
    glue = true
  }
  for (const node of el.childNodes) {
    if (node instanceof HTMLElement) {
      if (!node.hasAttribute('data-fit-probe')) add(node.getBoundingClientRect().width / k)
      continue
    }
    if (node.nodeType !== Node.TEXT_NODE) continue
    const t = node.textContent ?? ''
    const rg = document.createRange()
    let i = 0
    for (const part of t.split(/(\s+)/)) {
      if (!part) continue
      if (/^\s+$/.test(part)) glue = false
      else {
        rg.setStart(node, i)
        rg.setEnd(node, i + part.length)
        add(rg.getBoundingClientRect().width / k)
      }
      i += part.length
    }
  }
  if (!w.length || !col) {
    ;[el.style.width, el.style.whiteSpace] = prev
    return null
  }
  const probe = document.createElement('span')
  probe.setAttribute('data-fit-probe', '')
  probe.style.cssText = 'white-space:pre;position:absolute;visibility:hidden'
  probe.textContent = ' '
  el.appendChild(probe)
  const space = probe.getBoundingClientRect().width / k / fs
  probe.remove()
  ;[el.style.width, el.style.whiteSpace] = prev
  let chosen = 0
  for (let n = 1; n <= w.length; n++) {
    const px = (SPARE * col) / balanced(w, space, n)
    chosen = px
    if (px >= threshold) break
  }
  return chosen // px
}

function apply(el: HTMLElement, px: number) {
  el.style.fontSize = `clamp(${FLOOR}rem, ${px.toFixed(2)}px, ${CEIL}rem)`
}

function run() {
  raf = 0
  const threshold = displayL()
  const sizes = new Map<HTMLElement, number>()
  // measure at the step size first, so every statement starts from the same reference; then measure again
  // AT the fitted size and refit: the display step's tracking is an em term plus a viewport term, not purely
  // proportional, so widths measured far from the final size (under text zoom) are a few percent off
  for (const el of els) el.style.fontSize = ''
  for (let pass = 0; pass < 2; pass++) {
    for (const el of els) {
      const r = fitOne(el, threshold)
      if (r) sizes.set(el, r)
    }
    for (const [el, r] of sizes) apply(el, r)
  }
  // groups that must fit one viewport: scale their statements together until they do
  const caps = new Set([...sizes.keys()].map((e) => e.closest<HTMLElement>('[data-fit-cap="viewport"]')).filter(Boolean) as HTMLElement[])
  const header = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 72
  for (const cap of caps) {
    const room = window.innerHeight - header - 48
    // LAYOUT height, not getBoundingClientRect: the cap is a [data-skew] block, and a skewed box is taller by
    // width × tan(skew) (~60 px at 390). A refit during a scroll jump (the return from NIGHT) measured the skew
    // and shrank the statement for good, so the page came back shorter than it left.
    if (cap.offsetHeight <= room) continue
    // one shared scale for the group, the largest that fits (binary search: lines reflow as it shrinks)
    const members = [...cap.querySelectorAll<HTMLElement>('[data-fit]')].filter((e) => sizes.has(e))
    let lo = 0.2, hi = 1
    for (let i = 0; i < 10; i++) {
      const k = (lo + hi) / 2
      for (const el of members) apply(el, sizes.get(el)! * k)
      if (cap.offsetHeight <= room) lo = k
      else hi = k
    }
    for (const el of members) apply(el, sizes.get(el)! * lo)
  }
}

function schedule() {
  if (!raf) raf = requestAnimationFrame(run)
}

// Refit when a statement's COLUMN changes width: a viewport resize, or text-only zoom (the page padding and
// the section heads' 22rem aside are rem, so zoom narrows the column). Safe because the fit is px from the
// column, never from the root size: a refit can't undo the zoom. Width only: a statement's own height
// change (its reflow) must not retrigger it.
const widths = new WeakMap<Element, number>()
const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver((entries) => {
  let changed = false
  for (const e of entries) {
    const w = Math.round(e.contentRect.width)
    if (widths.get(e.target) !== w) {
      widths.set(e.target, w)
      changed = true
    }
  }
  if (changed) schedule()
})
let listening = false
function listen() {
  if (listening) return
  listening = true
  document.fonts?.ready.then(schedule)
  // the chapter 04 cap reads the viewport height: refit when it changes too
  window.addEventListener('resize', () => {
    if (window.innerHeight === lastH) return
    lastH = window.innerHeight
    schedule()
  })
}

/** Register a statement element ([data-fit]); returns an unregister. */
export function registerFit(el: HTMLElement) {
  listen()
  lastH = window.innerHeight
  els.add(el)
  if (el.parentElement) ro?.observe(el.parentElement)
  schedule()
  return () => {
    els.delete(el)
    if (el.parentElement) ro?.unobserve(el.parentElement)
    el.style.fontSize = ''
  }
}
