// npm run verify: the whole check suite, in order, in both engines. Nothing to remember.
//   1. build (tsc + vite)            2. token contrast table (scripts/contrast.mjs)
//   3. a dev server on its own port (the A2 and click checks use dev-only scroll handles)
//   4. for Edge, then Firefox: real clicks (FIRST: memory), rendered contrast, A2 choreography, pin boundary, statement type
//      (fit, broken words, rem clamp), aligned screens (headline and photo), hero tear clear of text + loader name on a phone,
//      night preview (own chunk, lazy, loop)
//   5. a summary; exit 1 if anything failed
// One browser at a time (the machine is short on memory). `npm run verify -- edge` (or firefox)
// runs one engine: two ~5-minute passes survive memory pressure better than one ~11-minute run.
// Edge-only extras (shoot-hero,
// check-b1, captures) stay separate: they are not pass/fail gates for every change.
import { spawn, spawnSync } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const PORT = 5174
const BASE = `http://localhost:${PORT}/`
const shots = mkdtempSync(join(tmpdir(), 'verify-'))
const results = []
const ENGINES = process.argv[2] ? [process.argv[2]] : ['edge', 'firefox']

const run = (label, cmd, args, env = {}) => {
  console.log(`\n━━ ${label}`)
  const t0 = Date.now()
  const r = spawnSync(cmd, args, { stdio: 'inherit', env: { ...process.env, ...env }, shell: process.platform === 'win32' && cmd === 'npm' })
  const ok = r.status === 0
  results.push({ label, ok, s: ((Date.now() - t0) / 1000).toFixed(0) })
  return ok
}

if (!run('build', 'npm', ['run', 'build'])) finish()
run('token contrast table', process.execPath, ['scripts/contrast.mjs'])

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--port', String(PORT), '--strictPort'], { stdio: 'ignore' })
try {
  let up = false
  for (let i = 0; i < 120 && !up; i++) {
    try {
      up = (await fetch(BASE)).ok
    } catch {
      await new Promise((r) => setTimeout(r, 250))
    }
  }
  if (!up) results.push({ label: `dev server on :${PORT}`, ok: false, s: '-' })
  else {
    for (const engine of ENGINES) {
      const env = { ENGINE: engine }
      // Real clicks FIRST, in both engines. Last in a nine-minute pass on a low-memory machine, its browser was
      // the one starved (Page crashed: Firefox three times, then Edge); first, it runs before anything else
      // has used the memory.
      const clicksFirst = true
      if (clicksFirst) run(`[${engine}] real clicks`, process.execPath, ['scripts/click-check.cjs', BASE], env)
      run(`[${engine}] rendered contrast`, process.execPath, ['scripts/check-contrast-dom.cjs', BASE], env)
      run(`[${engine}] A2 choreography`, process.execPath, ['scripts/check-a2.cjs', shots, BASE], env)
      run(`[${engine}] pin boundary`, process.execPath, ['scripts/check-pin.cjs', BASE], env)
      run(`[${engine}] statement type`, process.execPath, ['scripts/check-type.cjs', BASE], env)
      run(`[${engine}] aligned screens`, process.execPath, ['scripts/check-screens.cjs', BASE], env)
      run(`[${engine}] tear clear of text`, process.execPath, ['scripts/check-tear-text.cjs', BASE], env)
      run(`[${engine}] night preview`, process.execPath, ['scripts/check-teaser.cjs', BASE], env)
      if (!clicksFirst) run(`[${engine}] real clicks`, process.execPath, ['scripts/click-check.cjs', BASE], env)
    }
  }
} finally {
  server.kill()
}
finish()

function finish() {
  console.log('\n━━ verify summary')
  for (const r of results) console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.label}  (${r.s}s)`)
  const failed = results.filter((r) => !r.ok).length
  console.log(failed ? `\n${failed} step(s) FAILED` : `\nAll steps passed in ${ENGINES.join(' and ')}.`)
  process.exit(failed ? 1 : 0)
}
