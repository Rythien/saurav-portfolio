/**
 * The four chapters. Names come from his own line: "Securing networks by day, building cafe
 * websites and playing guitar by night". Chapters own the numbers 01-04; sections inside
 * them carry none. Used by the ENTER gate, the chapter menu and the spine.
 *
 * `anchor` is where the chapter starts. Chapters 02-04 point at the existing sections
 * until they are built (docs/section-map.md).
 */
export const CHAPTERS = [
  { n: '01', name: 'Groundwork', anchor: '#home' },
  { n: '02', name: 'By day', anchor: '#services' },
  { n: '03', name: 'By night', anchor: '#projects' },
  { n: '04', name: 'After hours', anchor: '#contact' },
] as const

export type ChapterIndex = 0 | 1 | 2 | 3
