# Section → colour map

The rotation (paper → red → blue, then night for chapter 04) is in `docs/rotation.md`. This file decides **which section lands on which colour**. The rule that drives it: **red is statement-only**. A red section holds display type and nothing else: no body copy, no mono labels, no small numbers, no cards, no buttons. Every chapter therefore runs **paper (prose) → red (one statement) → blue (detail)**, so prose only ever lands on paper or blue.

`scripts/check-contrast-dom.cjs` (part of `npm run check`) fails the build if anything on the rendered page breaks this, whatever the map says.

| Ch | Chapter | Section | Surface | What it carries | Body copy? |
|---|---|---|---|---|---|
| 01 | GROUNDWORK | Hero | paper | the animated head on its fixed stage, the statement, See the work, the disciplines ticker | yes |
| 01 | | Chapter title | **red** | `GROUNDWORK` (condensed title) + one statement line | **no** |
| 01 | | Education | blue | Master of IT (Cyber Security), Kaplan Business School; Bachelor of Information Security & Networking, AIHE; graduation photo | yes |
| 02 | BY DAY | Role | paper | Cyber Security Specialist, CyberAgency Group, about text, terminal card | yes |
| 02 | | Statement | **red** | one display statement | **no** |
| 02 | | Toolkit | blue | the skills array, services rows | yes |
| 03 | BY NIGHT | Guitar | paper | the photo band (his photos), the guitar line | yes |
| 03 | | Statement | **red** | one display statement | **no** |
| 03 | | Work | blue | **the projects track: cafe websites, Golden Temple House, cards with prose on `panel` #18295E (12.12:1)** | yes |
| 04 | AFTER HOURS | Handoff | night | contact (LinkedIn fallback), the DAY/NIGHT control, footer | yes |

## Decision: no darker red

Chapter 03's projects and cafe-website cards carry real prose, so they go on **blue** (the surface that also carries the most prose site-wide), never on red. With every red section a statement, no body text ever sits on red, so the darker body-capable red (relative luminance ≤ 0.154) is **not built**. If a future section needs prose on red, it moves to blue. Otherwise the darker red gets built then, and the check fails until it is.

## The fixed chrome

- **Header and chapter menu** take the surface under the header, but never red: they keep the last full surface, so their 14 px labels never sit on red.
- **Spine and vertical wordmark** are drawn inside each section's layer, so they recolour with the wipe and always use that section's own tokens. On a red section the spine shows no label, only the rule and marker.
- `theme-color` follows the real surface, red included (it carries no text).

## Until chapters 02-04 are built (stage f ships chapter 01 only)

The existing About, Services, Projects and Contact sections sit together in one **paper** layer after chapter 01, unchanged. The chapter menu's 02-04 entries point at them (#services, #projects, #contact) until those chapters exist.
