/**
 * Single source of truth for personal branding.
 * Rebrand the whole site by editing this file (name, role, bio, photos, socials).
 * Facts here come from Saurav's public LinkedIn (profile b6a963217) and Instagram (@s_a.ur.a_v).
 * Items marked TODO are honest placeholders — confirm or replace before publishing.
 */
import { IG } from './media'

export const PROFILE = {
  firstName: 'Saurav',
  lastName: 'Shrestha',
  /** Alias from Instagram display name. */
  alias: 'Z.O.R.O SAMA.',
  brand: 'Saurav',
  /** Professional role (LinkedIn, current). */
  role: 'Cyber Security Specialist',
  company: 'CyberAgency Group',
  /** Creative identity (Instagram). */
  creativeRole: 'Guitarist & Web Creator',
  subRole: 'Securing networks by day, building cafe websites and playing guitar by night',
  location: 'Greater Sydney',
  /** Shown in the hero ticker only when set. Leave empty until Saurav confirms it. */
  availability: '', // TODO: e.g. "Taking cafe website projects" — confirm with Saurav
  /** Leave empty to make Contact buttons fall back to LinkedIn. */
  email: '', // TODO: add a public contact email
  /** Hero support line: verbatim from aboutText, not new copy. */
  heroSupport: 'I keep networks quiet and secure; after hours I build websites for local cafes and fill the silence with riffs.',
  /** Adapted from Instagram bio. */
  heroTagline: 'Have you ever heard the silence spill its darkest secret? Stick around and find out.',
  aboutText:
    'I’m Saurav, a Cyber Security Specialist at CyberAgency Group in Sydney, and a guitarist who never really puts the guitar down. I keep networks quiet and secure; after hours I build websites for local cafes and fill the silence with riffs.',
  aboutSecondary:
    'I hold a Master of IT (Cyber Security) from Kaplan Business School and a Bachelor in Information Security & Networking from the Australian Institute of Higher Education. Same mindset on both sides: listen closely, find the signal in the noise, make it hit.',
  education: [
    { degree: 'Master of IT (Cyber Security)', school: 'Kaplan Business School' },
    { degree: 'Bachelor of Information Security & Networking', school: 'Australian Institute of Higher Education' },
  ],
  skills: ['Network Security', 'Digital Forensics', 'Security Testing', 'Wireshark', 'Azure', 'VMware', 'Python', 'C#', 'Web Development', 'Cafe Websites', 'Guitar'],
  portrait: IG.portrait as string | null,
  avatar: IG.avatar,
  graduationPhoto: IG.graduation,
  /** Honest, verifiable numbers only — no invented client stats. */
  stats: [
    { value: 'M.IT', label: 'Cyber Security · Kaplan' },
    { value: '1.3K+', label: 'Instagram Community' },
    { value: 'SYD', label: 'Greater Sydney' },
  ],
  socials: {
    instagram: 'https://www.instagram.com/s_a.ur.a_v',
    instagramHandle: '@s_a.ur.a_v',
    linkedin: 'https://www.linkedin.com/in/saurav-shrestha-b6a963217',
  },
} as const

export const CONTACT_HREF = PROFILE.email ? `mailto:${PROFILE.email}` : PROFILE.socials.linkedin
export const FULL_NAME = `${PROFILE.firstName} ${PROFILE.lastName}`
