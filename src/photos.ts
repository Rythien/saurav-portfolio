import { IG } from './media'

/**
 * The photos of the four aligned screens (components/Screen.tsx), one each, all black and white as FILES (no CSS
 * filter), none used twice among them.
 *
 * ALT TEXT: `alt: ''` means DECORATIVE: the photo says nothing the page doesn't already say (this is him; he plays
 * guitar). The graduation photo does, so it is described.
 *
 * w × h are the source's pixel sizes.
 */
export type Photo = { src: string; w: number; h: number; alt: string }

export const SCREEN_PHOTOS = {
  /** p08: waterfront at night. Chapter 01's opener. */
  waterfront: { src: IG.waterfrontBw, w: 512, h: 640, alt: '' },
  /** p01: graduation, with three other people. Education. */
  graduation: { src: IG.graduationBw, w: 480, h: 640, alt: 'Saurav in cap and gown with three guests at his Kaplan Business School graduation' },
  /** p06: playing at home. 9:16, so the frame has to stay tall to hold both his face and the guitar. About. */
  guitar: { src: IG.guitarPurpleLedsBw, w: 360, h: 640, alt: '' },
  /** p02: polished portrait. "Securing networks." */
  portrait: { src: IG.portraitBw, w: 523, h: 640, alt: '' },
} satisfies Record<string, Photo>
