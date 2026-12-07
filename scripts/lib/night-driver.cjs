// Shared driver: real keystrokes (CDP input, isTrusted) at precise page-clock times.
const { performance } = require('node:perf_hooks')

/** Maps Node's clock onto the page's performance clock (midpoint of a round trip, best of 9). */
async function syncClock(page) {
  let best = null
  for (let i = 0; i < 9; i++) {
    const a = performance.now()
    const p = await page.evaluate(() => performance.now())
    const b = performance.now()
    if (!best || b - a < best.rtt) best = { rtt: b - a, offset: p - (a + b) / 2 }
  }
  return best // pagePerf ≈ nodePerf + offset
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/** Waits until page-clock time `pagePerf` (coarse sleep, then a spin for the last ms), then presses. */
async function pressAt(page, sync, pagePerf, key) {
  const target = pagePerf - sync.offset
  const coarse = target - performance.now() - 25
  if (coarse > 0) await sleep(coarse)
  while (performance.now() < target) {}
  const sentAt = performance.now() + sync.offset
  await page.keyboard.down(key)
  await page.keyboard.up(key)
  return sentAt
}

/** Gaussian-ish jitter (sum of uniforms), ms. */
const jitter = (sd) => ((Math.random() + Math.random() + Math.random() - 1.5) / 0.5) * sd

const LANE_KEYS = ['d', 'f', ' ', 'j', 'k']

module.exports = { syncClock, pressAt, sleep, jitter, LANE_KEYS }
