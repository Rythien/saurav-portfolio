// One launcher for every check script, so the whole suite runs in either engine.
// ENGINE=edge (default, Chromium/Edge) or ENGINE=firefox.
const { chromium, firefox } = require('playwright')

const ENGINE = (process.env.ENGINE || 'edge').toLowerCase()

function launch(opts = {}) {
  return ENGINE === 'firefox' ? firefox.launch(opts) : chromium.launch({ channel: 'msedge', ...opts })
}

/** Firefox has no `isMobile` emulation (touch still works through hasTouch). */
function contextOptions(o) {
  if (ENGINE !== 'firefox') return o
  const { isMobile, ...rest } = o
  void isMobile
  return rest
}

module.exports = { ENGINE, launch, contextOptions }
