import { IG } from './media'

/**
 * His photos as the chapters use them: PLATES (large, behind a chapter statement) and CHIPS (small,
 * in the margins). components/Plate.tsx, components/Chip.tsx.
 *
 * ALT TEXT, decided per photo. `alt: ''` means DECORATIVE: the photo carries no information the
 * page doesn't already say (he plays guitar; this is him), so a screen reader skips it. A photo that
 * did carry information would need a real description here. The one that does, the graduation photo
 * (IG.graduation), is the Education photo in chapter 01 with its caption, and is not reused: it
 * shows three other people.
 *
 * w × h are the source's pixel sizes (they fix each box's aspect, so nothing shifts on load).
 * `crop` is the region of the source to show, in source px, for a source with baked-in borders.
 */
export type Photo = { src: string; w: number; h: number; alt: string; crop?: [x: number, y: number, w: number, h: number] }

export const PHOTOS = {
  /** p02: polished portrait, dark jacket, indoors. */
  portrait: { src: IG.portrait, w: 523, h: 640, alt: '' },
  /** p03: playing at home. Letterboxed in black inside the frame: the crop is the real picture. */
  letterbox: { src: IG.guitarLetterbox, w: 360, h: 640, alt: '', crop: [67, 228, 206, 230] },
  /** p04: guitar, kitchen, face out of frame. */
  kitchen: { src: IG.guitarKitchen, w: 640, h: 360, alt: '' },
  /** p05: the neon room. The strongest music shot: chapter 03's plate, and nothing else on the page. */
  neonRoom: { src: IG.guitarNeonRoom, w: 640, h: 360, alt: '' },
  /** p06: purple LEDs, head down over the neck. */
  purpleLeds: { src: IG.guitarPurpleLeds, w: 360, h: 640, alt: '' },
  /** p07: hands on a wood-grain guitar. */
  handsWood: { src: IG.guitarHandsWood, w: 540, h: 258, alt: '' },
  /** p08: waterfront at night. */
  waterfront: { src: IG.waterfront, w: 512, h: 640, alt: '' },
} satisfies Record<string, Photo>

/**
 * One plate per chapter at most, with that chapter's red statement: beside it or below it, never under
 * its type (components/Plate.tsx says why). Chapter 04 has none (see below).
 */
export const PLATES = {
  /** 01 GROUNDWORK, "Same [mindset] on both sides." */
  groundwork: PHOTOS.waterfront,
  /** 02 BY DAY, "Securing [networks]." */
  byDay: PHOTOS.portrait,
  /** 03 BY NIGHT, "Building cafe websites and playing [guitar]." */
  byNight: PHOTOS.neonRoom,
  // 04 AFTER HOURS: no plate. The only photo left that suits it (purpleLeds) is 360 px wide: at 40vw it
  // would be upscaled 1.6×. A chip instead.
} satisfies Record<string, Photo>
