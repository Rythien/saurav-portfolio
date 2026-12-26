// NIGHT draw order (Step C): the board paints OVER the guitarist, so he can never obscure a gem.
//   node scripts/check-night-order.cjs [BASE]   (a DEV server: the page imports /src/night/render.ts directly)
// Renders frames with the real drawFrame into a 480×270 canvas and reads every pixel:
//   1. TEST COLOUR: the sheet replaced by one filled solid #00FF01 (no palette has it). For all 30 frames,
//      no test-colour pixel survives inside the board polygon (rails included), and he is drawn outside it.
//   2. OPAQUE BOARD: every pixel of every frame is a game colour or the test colour, nothing in between:
//      any alpha in the board would blend the test colour into an off-palette pixel.
//   3. REAL SHEET: every pixel is NIGHT / LANE / CHARACTER, CHARACTER never inside the board polygon.
//   4. ANIMATION from t: frame = floor(t·10) % 30, t = 3 s wraps to 0, the count-in (t < 0) loops,
//      'hold' is frame 0 at any t, no guitarist field draws nothing.
//   5. STAGE: drawn first. In a test colour it survives nowhere inside the board polygon; the real art is
//      BACKGROUND colours only, and the guitarist paints over it.
const { chromium } = require('playwright')
const BASE = process.argv[2] || 'http://localhost:5173/'
;(async () => {
  const b = await chromium.launch({ channel: 'msedge' })
  let failed = 0
  const check = (name, ok, detail = '') => {
    if (!ok) failed++
    console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`)
  }
  try {
    const page = await b.newPage()
    await page.goto(BASE)
    const r = await page.evaluate(async () => {
      const R = await import('/src/night/render.ts')
      const P = await import('/src/night/palette.ts')
      const { VIEW } = await import('/src/night/constants.ts')
      const hex = (d, i) => '#' + [d[i], d[i + 1], d[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()
      const game = new Set([...Object.values(P.NIGHT), ...P.LANE.flatMap((l) => [l.base, l.mid, l.dim, l.glow, l.fade])].map((c) => c.toUpperCase()))
      const character = new Set(P.CHARACTER.map((c) => c.toUpperCase()))
      const TEST = '#00FF01'
      const c = document.createElement('canvas')
      c.width = VIEW.w
      c.height = VIEW.h
      const g = c.getContext('2d', { willReadFrequently: true })
      g.imageSmoothingEnabled = false
      // notes on the board so gems are part of the frame; a press flash on lane 4
      const notes = [0, 1, 2, 3, 4].map((lane) => ({ lane, time: 0.2 + lane * 0.25 }))
      const span = (y) => R.boardSpanAt(y)
      const scan = (state) => {
        g.clearRect(0, 0, VIEW.w, VIEW.h)
        R.drawFrame(g, state)
        const d = g.getImageData(0, 0, VIEW.w, VIEW.h).data
        const out = { testIn: 0, testOut: 0, charIn: 0, charOut: 0, offPalette: new Set(), notOpaque: 0, sig: 0 } // sig: his pixels only (outside the board), so notes moving with t never change it
        for (let y = 0; y < VIEW.h; y++) {
          const sp = span(y)
          for (let x = 0; x < VIEW.w; x++) {
            const i = (y * VIEW.w + x) * 4
            if (d[i + 3] !== 255) out.notOpaque++
            const h = hex(d, i)
            const inside = !!sp && x >= sp[0] && x <= sp[1]
            if (!inside) out.sig = (out.sig * 31 + d[i] * 7 + d[i + 1] * 3 + d[i + 2]) >>> 0
            if (h === TEST) inside ? out.testIn++ : out.testOut++
            else if (character.has(h)) inside ? out.charIn++ : out.charOut++
            else if (!game.has(h)) out.offPalette.add(h)
          }
        }
        out.offPalette = [...out.offPalette].slice(0, 6)
        return out
      }
      const frameState = (t, guitarist) => ({ notes, results: notes.map(() => null), t, pressedAt: [-9, -9, -9, -9, t - 0.01], guitarist })

      // 1 + 2: the test-colour sheet
      const solid = document.createElement('canvas')
      solid.width = 1038
      solid.height = 1400
      const sg = solid.getContext('2d')
      sg.fillStyle = TEST
      sg.fillRect(0, 0, 1038, 1400)
      R.setGuitaristSheet(solid)
      const test = []
      for (let f = 0; f < 30; f++) test.push(scan(frameState(f / 10 + 0.05, 'play')))
      const none = scan(frameState(0.05, undefined))

      // 3: the real sheet
      const img = new Image()
      img.src = '/src/assets/night/guitarist.png' // as an image: a module import of the same URL would cache Vite's JS answer
      await img.decode()
      R.setGuitaristSheet(img)
      const realFrames = []
      for (let f = 0; f < 30; f++) realFrames.push(scan(frameState(f / 10 + 0.05, 'play')))
      // 4: 'hold' is frame 0 at any t; t and t + 3 s draw the same frame
      const hold = [1.27, 2.33].map((t) => scan(frameState(t, 'hold')).sig)
      const loop = [0.73, 3.73].map((t) => scan(frameState(t, 'play')).sig)
      const frames = [0, 0.05, 0.1, 2.95, 3.0, 3.05, -0.05, -0.1, -3.0].map((t) => [t, R.guitaristFrame(t)])
      // 5: the stage, under everything
      const flat = document.createElement('canvas')
      flat.width = VIEW.w
      flat.height = VIEW.h
      const bg = flat.getContext('2d')
      bg.fillStyle = TEST
      bg.fillRect(0, 0, VIEW.w, VIEW.h)
      R.setGuitaristSheet(null)
      R.setStageImage(flat)
      const under = scan(frameState(0.05, undefined))
      R.setGuitaristSheet(img)
      const behind = scan(frameState(0.05, 'play'))
      const art = new Image()
      art.src = '/src/assets/night/stage.png'
      await art.decode()
      R.setStageImage(art)
      R.setGuitaristSheet(null)
      for (const c of P.BACKGROUND) game.add(c.toUpperCase())
      const real = scan(frameState(0.05, undefined))
      return { test, none, realFrames, hold, loop, frames, under, behind, real }
    })

    const sum = (a, k) => a.reduce((s, o) => s + o[k], 0)
    check('test colour: no pixel survives inside the board polygon, all 30 frames', sum(r.test, 'testIn') === 0, `${sum(r.test, 'testIn')} inside`)
    check('test colour: he is drawn outside the board, every frame', r.test.every((o) => o.testOut > 1000), `min ${Math.min(...r.test.map((o) => o.testOut))} px`)
    check('board fill fully opaque: no blended pixel anywhere (game colours + test colour only)', r.test.every((o) => o.offPalette.length === 0 && o.notOpaque === 0), r.test.flatMap((o) => o.offPalette).slice(0, 6).join(' '))
    check('no guitarist field: nothing drawn', r.none.testOut + r.none.testIn === 0)
    check('real sheet: every pixel NIGHT / LANE / CHARACTER', r.realFrames.every((o) => o.offPalette.length === 0 && o.notOpaque === 0), r.realFrames.flatMap((o) => o.offPalette).slice(0, 6).join(' '))
    check('real sheet: CHARACTER never inside the board polygon', sum(r.realFrames, 'charIn') === 0, `${sum(r.realFrames, 'charIn')} px`)
    check('real sheet: CHARACTER drawn outside it', r.realFrames.every((o) => o.charOut > 1000))
    const want = { 0: 0, 0.05: 0, 0.1: 1, 2.95: 29, 3: 0, 3.05: 0, '-0.05': 29, '-0.1': 29, '-3': 0 }
    check('frame = floor(t·10) % 30, 3 s loop, count-in wraps', r.frames.every(([t, f]) => f === want[t]), r.frames.map(([t, f]) => `${t}→${f}`).join(' '))
    check("'hold' is frame 0 at any t", r.hold.every((h) => h === r.realFrames[0].sig))
    check('3 s loop: t and t + 3 draw the same frame', r.loop[0] === r.loop[1] && r.loop[0] === r.realFrames[7].sig)
    check('30 distinct frames (cells differ)', new Set(r.realFrames.map((o) => o.sig)).size === 30, `${new Set(r.realFrames.map((o) => o.sig)).size}`)
    check('stage: nowhere inside the board polygon', r.under.testIn === 0, `${r.under.testIn} px`)
    check('stage: fills the frame outside the board', r.under.testOut > 50000, `${r.under.testOut} px`)
    check('stage: the guitarist paints over it', r.behind.testOut < r.under.testOut - 1000 && r.behind.charOut > 1000)
    check('real stage: every pixel a game or BACKGROUND colour, fully opaque', r.real.offPalette.length === 0 && r.real.notOpaque === 0, r.real.offPalette.join(' '))
  } finally {
    await b.close()
  }
  console.log(failed ? `${failed} FAILED` : 'PASS')
  process.exit(failed ? 1 : 0)
})()
