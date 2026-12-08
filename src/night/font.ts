/**
 * Press Start 2P, the night side's one face (8px grid, like the 480x270 playfield).
 *
 * Loaded HERE, from the NIGHT chunk: importing this module is what adds the stylesheet, so the
 * DAY bundle, its index.html and the ENTER gate never reference it. Google Fonts is already an
 * allowed host (index.html preconnects to both origins).
 *
 * font-display: fallback (typography skill, font-loading-and-performance: `block` is FOIT; Rutter's
 * default is `fallback`): a short invisible window, then the fallback if the face is slow. The DOM
 * screens accept that; the CANVAS must not draw a frame in a fallback face, so Play awaits
 * pixelFontReady() before its first draw.
 */
const HREF = 'https://fonts.googleapis.com/css2?family=Press+Start+2P&display=fallback'

let ready: Promise<void> | null = null

export function pixelFontReady(): Promise<void> {
  if (ready) return ready
  let link = document.querySelector<HTMLLinkElement>(`link[href="${HREF}"]`)
  if (!link) {
    link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = HREF
    document.head.append(link)
  }
  const sheet = new Promise<void>((resolve) => {
    link!.addEventListener('load', () => resolve(), { once: true })
    link!.addEventListener('error', () => resolve(), { once: true })
  })
  // the face itself, at the sizes the night side uses; never rejects (offline: the fallback draws)
  ready = sheet
    .then(() => Promise.all([16, 24, 32].map((px) => document.fonts.load(`${px}px "Press Start 2P"`))))
    .then(
      () => undefined,
      () => undefined,
    )
  return ready
}

// start loading as soon as the NIGHT chunk is evaluated
pixelFontReady()
