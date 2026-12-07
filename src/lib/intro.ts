/**
 * Tiny one-shot signal: resolves when the preloader veil starts lifting (or
 * immediately when it is skipped). The hero waits on it to start its reveal.
 */
let lifted = false
const waiters = new Set<() => void>()

export function liftIntro() {
  if (lifted) return
  lifted = true
  waiters.forEach((fn) => fn())
  waiters.clear()
}

/** Calls fn once the intro has lifted; returns an unsubscribe. */
export function whenIntroLifted(fn: () => void) {
  if (lifted) {
    fn()
    return () => {}
  }
  waiters.add(fn)
  return () => waiters.delete(fn)
}
