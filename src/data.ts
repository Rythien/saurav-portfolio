import { IG } from './media'
import { PHOTOS } from './photos'
import gth1 from './assets/projects/gth-1.png'
import gth2 from './assets/projects/gth-2.png'
import gth3 from './assets/projects/gth-3.png'

const u = (id: string, w = 1600) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=80`

/** Hero card: polished IG portrait. */
export const HERO_IMAGE = IG.portrait

/**
 * The photo band (chapter 03): the guitar shots that are not plates. portrait, neonRoom and waterfront
 * are plates now (photos.ts). Three photos, run twice: the Ticker loops by one copy of its items, so a
 * copy must stay wider than the screen or the loop shows a gap. Each tile is a chip (square, mounted,
 * chip-sized: sections/PhotoBand.tsx), so it takes the photo record, crop included.
 */
const BAND = [PHOTOS.purpleLeds, PHOTOS.handsWood, PHOTOS.kitchen]
export const MARQUEE_IMAGES = [...BAND, ...BAND]


export type ProjectCategory = 'CLIENT' | 'PERSONAL' | 'PROFESSIONAL'

export type Project = {
  number: string
  category: ProjectCategory
  /** Real name, or null while it's a placeholder. */
  name: string | null
  /** Shown when name is null. */
  placeholderTitle: string
  description: string
  year: string | null
  tags: string[]
  /** Live link, or null to show a disabled "Link coming soon" button. */
  liveUrl: string | null
  liveLabel?: string
  images: [string, string, string]
  /** Placeholder cards render a subtle "details coming soon" badge. */
  placeholder?: boolean
}

/** Stock cafe imagery for card grids (live-site screenshots can replace these later). */
const CAFE_A: Project['images'] = [u('1554118811-1e0d58224f24'), u('1495474472287-4d71bcdd2085', 900), u('1509042239860-f550ce710b93', 900)]
const CAFE_C: Project['images'] = [u('1521017432531-fbd92d768814'), u('1559925393-8be0ec4767c8', 900), u('1495474472287-4d71bcdd2085', 900)]
const CAFE_D: Project['images'] = [u('1453614512568-c4024d13c247'), u('1509042239860-f550ce710b93', 900), u('1442512595331-e89e73853f31', 900)]

const cafeDesc = (where: string) =>
  `Hospitality website build for ${where}: menu, brand look-and-feel and location details, designed to be fast and mobile-first so guests can find the venue and see what’s on in seconds.`

export const PROJECTS: Project[] = [
  {
    number: '01',
    category: 'CLIENT',
    name: 'Clayhouse Stanmore',
    placeholderTitle: 'Cafe Website',
    description: cafeDesc('Clayhouse in Stanmore'),
    year: null,
    tags: ['Cafe Website', 'Menu', 'Branding', 'Location'],
    liveUrl: 'https://clayhousestanmore.com/',
    liveLabel: 'Visit Site',
    images: CAFE_A,
  },
  {
    number: '02',
    category: 'CLIENT',
    name: 'Golden Temple House',
    placeholderTitle: 'Studio Website',
    description:
      'Website for a small Sydney studio handcrafting Nepali wooden mandirs and puja accessories: made-to-measure sizing guide, timber and finish options, and a simple commission enquiry, with delivery across Australia.',
    year: null,
    tags: ['Small Business', 'Product Showcase', 'Enquiries'],
    liveUrl: 'https://goldentemplehouse.com/',
    liveLabel: 'Visit Site',
    images: [gth1, gth2, gth3],
  },
  {
    number: '03',
    category: 'CLIENT',
    name: 'Tom and Gerrys',
    placeholderTitle: 'Hospitality Website',
    description: cafeDesc('Tom and Gerrys'),
    year: null,
    tags: ['Hospitality Website', 'Menu', 'Location'],
    liveUrl: 'https://tomandgerrys.com.au/',
    liveLabel: 'Visit Site',
    images: CAFE_C,
  },
  {
    number: '04',
    category: 'CLIENT',
    name: 'Wild Flour Redfern',
    placeholderTitle: 'Cafe Website',
    description: cafeDesc('Wild Flour in Redfern'),
    year: null,
    tags: ['Cafe Website', 'Menu', 'Branding', 'Location'],
    liveUrl: 'https://wildflourredfern.com/',
    liveLabel: 'Visit Site',
    images: CAFE_D,
  },
  {
    number: '05',
    category: 'PROFESSIONAL',
    name: 'Cyber Security at CyberAgency Group',
    placeholderTitle: 'Cyber Security',
    description:
      'Current role as a Cyber Security Specialist: network security, monitoring and digital forensics, working across Azure and VMware environments with Wireshark, Python and C# in the toolkit.',
    year: 'Now',
    tags: ['Network Security', 'Digital Forensics', 'Azure', 'VMware'],
    liveUrl: 'https://www.linkedin.com/in/saurav-shrestha-b6a963217',
    liveLabel: 'View LinkedIn',
    images: [u('1558494949-ef010cbdcc31'), u('1550751827-4bd374c3f58b', 900), u('1563986768609-322da13575f3', 900)],
  },
  {
    number: '06',
    category: 'PERSONAL',
    name: 'Guitar Sessions',
    placeholderTitle: 'Guitar Sessions',
    description:
      'Late-night riffs under purple LEDs, covers and casual kitchen jams: the creative side, shared on Instagram.',
    year: null,
    tags: ['Guitar', 'Music', 'Content'],
    liveUrl: 'https://www.instagram.com/s_a.ur.a_v',
    liveLabel: 'View Instagram',
    images: [IG.guitarNeonRoom, IG.guitarPurpleLeds, IG.guitarHandsWood],
  },
]
