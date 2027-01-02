# Section → colour map

The rotation (paper → red → slate, then night for chapter 04) is in `docs/rotation.md`. This file decides **which section lands on which colour**. The rule that drives it: **red is statement-only**. A red section holds display type and nothing else: no body copy, no mono labels, no small numbers, no cards, no buttons. Chapter 01 runs **paper → red → slate**. From chapter 02 **paper is the rest state, punctuated by two colours**: a chapter opens on paper (head, then prose), slate carries its detail, one red statement closes it, and the next chapter wipes back to paper (paper → slate → red, twice, then paper → red → night). Prose only ever lands on paper, slate or night.

`scripts/check-contrast-dom.cjs` (part of `npm run check`) fails the build if anything on the rendered page breaks this, whatever the map says.

| Ch | Chapter | Section | Surface | What it carries | Body copy? |
|---|---|---|---|---|---|
| 01 | GROUNDWORK | Hero | paper | the animated head on its fixed stage, the statement, See the work, the disciplines ticker | yes |
| 01 | | Chapter title | **red** | `GROUNDWORK` (condensed title) + one statement line | **no** |
| 01 | | Education | slate | Master of IT (Cyber Security), Kaplan Business School; Bachelor of Information Security & Networking, AIHE; graduation photo | yes |
| 02 | BY DAY | Opener | paper | `02 BY DAY` (#by-day, the menu anchor) | no |
| 02 | | Role | paper | about text, stats | yes |
| 02 | | Disciplines | slate | the skills array, services rows | yes |
| 02 | | Statement | **red** | "Securing [networks]." (subRole, first clause, without "by day": the title supplies the when): closes the chapter | **no** |
| 03 | BY NIGHT | Opener | paper | `03 BY NIGHT` (#by-night, the menu anchor) | no |
| 03 | | Guitar | paper | the photo band (his photos) | yes |
| 03 | | Work | slate | the pinned projects track: cafe websites, Golden Temple House, cards with prose on `panel` #2C2C34 (12.13:1) | yes |
| 03 | | Statement | **red** | "Building cafe websites and playing [guitar]." (subRole, second clause, without "by night"): closes the chapter | **no** |
| 04 | AFTER HOURS | Opener | paper | `04 AFTER HOURS` (#after-hours, the menu anchor) | no |
| 04 | | Handoff | paper | contact, "Make it hit." (LinkedIn fallback) | yes |
| 04 | | Statement | **red** | "Have you ever heard the silence spill its darkest secret? Stick around and [find out]." (the whole heroTagline: the question, then the invitation, above PLAY) | **no** |
| 04 | | Finale | night | NIGHT SET: a title card from the game's own facts (LANES, KEY_LABELS, one placeholder track, calibration first), PLAY in signal; the footer. At least 100lvh, so its wipe completes before the page ends | yes |

Four of these are **aligned screens** (`src/components/Screen.tsx`, one grid, one photo size, headline and photo on one screen): 01's chapter title (p08), Education (p01), Role/About (p06) and "Securing [networks]." (p02). `scripts/check-screens.cjs` measures them. The side wordmark is hidden while they show.

## Decision: no darker red

Chapter 03's projects and cafe-website cards carry real prose, so they go on **slate** (the surface that also carries the most prose site-wide), never on red. With every red section a statement, no body text ever sits on red, so the darker body-capable red (relative luminance ≤ 0.154) is **not built**. If a future section needs prose on red, it moves to slate. Otherwise the darker red gets built then, and the check fails until it is.

## The fixed chrome

- **Header and chapter menu** take the surface under the header, but never red: they keep the last full surface, so their 14 px labels never sit on red.
- **Spine and vertical wordmark** are drawn inside each section's layer, so they recolour with the wipe and always use that section's own tokens. On a red section the spine shows no label, only the rule and marker.
- `theme-color` follows the real surface, red included (it carries no text).
