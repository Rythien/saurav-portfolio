/**
 * B1: latency measurement and play capture, in headed Edge (real audio device).
 * Run against a production build (vite preview), never with the dev server or a build running.
 *
 *   node scripts/capture-b1.cjs latency [baseUrl]          → prints the latency report
 *   node scripts/capture-b1.cjs capture <outDir> [baseUrl]  → ~20 s video of real play at 1440
 *
 * Input is real keyboard input (CDP, isTrusted). Each press is timed from a fresh
 * audio→performance clock mapping taken just before it.
 */
const { chromium } = require('playwright')
const fs = require('fs')
const path = require('path')
const { performance } = require('node:perf_hooks')
const { syncClock, pressAt, sleep, jitter, LANE_KEYS } = require('./lib/night-driver.cjs')

const mode = process.argv[2]
const outDir = mode === 'capture' ? process.argv[3] : null
const base = (process.argv[mode === 'capture' ? 4 : 3] || 'http://localhost:4173/').replace(/\/$/, '')
const stat = (xs) => {
  const s = [...xs].sort((a, b) => a - b)
  const q = (p) => s[Math.min(s.length - 1, Math.floor(p * s.length))]
  return { n: s.length, median: +q(0.5).toFixed(2), p90: +q(0.9).toFixed(2), min: +s[0].toFixed(2), max: +s[s.length - 1].toFixed(2) }
}

/** Waits until shortly before audio-clock song time `s`, then returns its fresh page-perf time. */
async function freshPerf(page, sync, approxPagePerf, fn) {
  const lead = approxPagePerf - sync.offset - performance.now() - 180
  if (lead > 0) await sleep(lead)
  return page.evaluate(fn)
}

async function latency() {
  const browser = await chromium.launch({ channel: 'msedge', headless: false })
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  await ctx.addInitScript(() => {
    sessionStorage.setItem('saurav:intro-seen', '1')
    localStorage.removeItem('saurav:night:calibration')
  })
  const page = await ctx.newPage()
  await page.goto(base + '/?debug#night', { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'Calibrate, then play' }).click()
  await page.getByRole('button', { name: 'Start calibration' }).click()
  await page.waitForFunction(() => window.__calib?.beats?.length === 8)
  const sync = await syncClock(page)
  const sent = []
  const beats = await page.evaluate(() => window.__calib.beats)
  for (let i = 0; i < beats.length; i++) {
    const approx = await page.evaluate((b) => window.__calib.perfFor(b), beats[i])
    const p = await freshPerf(page, sync, approx, `window.__calib.perfFor(${beats[i]})`)
    sent.push(await pressAt(page, sync, p, ' '))
  }
  await page.waitForFunction(() => window.__calib.result !== null, null, { timeout: 6000 })
  const cal = await page.evaluate(() => window.__calib)
  await page.getByTestId('calibration-save').click()

  // a short exact-timed run: injection + handler latency per key
  await page.waitForFunction(() => window.__night?.t0 > 0)
  const sync2 = await syncClock(page)
  const notes = await page.evaluate(() => window.__night.notes.filter((n) => n.time < 14))
  const sentAt = []
  for (const n of notes) {
    const approx = await page.evaluate((t) => window.__night.perfFor(t), n.time)
    const p = await freshPerf(page, sync2, approx, `window.__night.perfFor(${n.time})`)
    sentAt.push(await pressAt(page, sync2, p, LANE_KEYS[n.lane]))
  }
  await sleep(300)
  const log = await page.evaluate(() => window.__nightLog)
  const audio = await page.evaluate(() => {
    const c = window.__night
    const ts = new AudioContext().getOutputTimestamp?.()
    return { ...c.latency, outputTimestampSupported: !!ts }
  })
  await browser.close()

  const inject = log.map((l, i) => l.timeStamp - sentAt[i]).filter(Number.isFinite)
  const handler = log.map((l) => l.handledAt - l.timeStamp)
  const deltas = log.filter((l) => l.ev?.delta != null).map((l) => l.ev.delta * 1000)
  const report = {
    audio: {
      baseLatencyMs: audio.baseLatency == null ? null : +(audio.baseLatency * 1000).toFixed(2),
      outputLatencyMs: audio.outputLatency == null ? null : +(audio.outputLatency * 1000).toFixed(2),
      sampleRate: audio.sampleRate,
    },
    calibrationWithScriptedTaps: {
      offsetMs: cal.result ? +(cal.result.offset * 1000).toFixed(2) : null,
      spreadMs: cal.result ? +(cal.result.spread * 1000).toFixed(2) : null,
      taps: cal.result?.taps ?? 0,
    },
    keyInjectionToEventMs: stat(inject),
    eventToHandlerMs: stat(handler),
    judgedDeltaMs: stat(deltas),
    judgements: log.reduce((a, l) => ((a[l.ev?.judgement ?? 'none'] = (a[l.ev?.judgement ?? 'none'] || 0) + 1), a), {}),
    clockSyncRoundTripMs: +sync.rtt.toFixed(2),
  }
  console.log(JSON.stringify(report, null, 2))
  if (process.env.DUMP) console.log(JSON.stringify({ sentAt: sentAt.map((s) => +s.toFixed(1)), notes: notes.map((n) => [n.time, n.lane]), log: log.map((l) => [l.lane, +l.timeStamp.toFixed(1), +l.t.toFixed(4), l.ev?.judgement ?? null]) }))
}

async function capture() {
  fs.mkdirSync(outDir, { recursive: true })
  const browser = await chromium.launch({ channel: 'msedge', headless: false, args: ['--mute-audio'] })
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    recordVideo: { dir: outDir, size: { width: 1440, height: 900 } },
  })
  // a saved calibration, as after a first visit (the latency run measures the real one)
  await ctx.addInitScript(() => {
    sessionStorage.setItem('saurav:intro-seen', '1')
    localStorage.setItem('saurav:night:calibration', JSON.stringify({ offset: 0, spread: 0, taps: 8, at: new Date().toISOString() }))
  })
  const page = await ctx.newPage()
  const t0 = Date.now()
  await page.goto(base + '/?debug#night', { waitUntil: 'networkidle' })
  await sleep(900) // title screen, placeholder label visible
  await page.getByRole('button', { name: 'Play', exact: true }).click()
  await page.waitForFunction(() => window.__night?.t0 > 0)
  const sync = await syncClock(page)
  const notes = await page.evaluate(() => window.__night.notes)
  const until = 20000 - (Date.now() - t0) - 300
  const startNode = performance.now()
  let i = 0
  for (const n of notes) {
    const approx = await page.evaluate((t) => window.__night.perfFor(t), n.time)
    if (approx - sync.offset - startNode > until) break
    i++
    // a human-ish player: ~22 ms timing scatter, a few late/early slips, a few missed notes
    const r = Math.random()
    if (r < 0.07) continue // miss
    const slip = r < 0.2 ? (Math.random() < 0.5 ? -1 : 1) * (55 + Math.random() * 45) : 0
    const p = await freshPerf(page, sync, approx, `window.__night.perfFor(${n.time})`)
    await pressAt(page, sync, p + jitter(24) + slip, LANE_KEYS[n.lane])
  }
  const remaining = 20000 - (Date.now() - t0)
  if (remaining > 0) await sleep(remaining)
  const log = await page.evaluate(() => window.__nightLog)
  const video = page.video()
  await ctx.close()
  const dest = path.join(outDir, 'b1-play-1440.webm')
  fs.renameSync(await video.path(), dest)
  await browser.close()
  const tally = log.reduce((a, l) => ((a[l.ev?.judgement ?? 'none'] = (a[l.ev?.judgement ?? 'none'] || 0) + 1), a), {})
  console.log(`saved ${dest} — ${((Date.now() - t0) / 1000).toFixed(1)} s, ${i} notes reached, presses: ${JSON.stringify(tally)}`)
}

;(mode === 'latency' ? latency() : mode === 'capture' ? capture() : Promise.reject(new Error('mode: latency | capture'))).catch((e) => {
  console.error(e)
  process.exit(1)
})
