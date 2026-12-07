# Reference notes: STEP 0 measurements

Measured on 2026-12-07 with the global playwright-skill (headed Chromium, 1440×900), driving the reference (URL in the brief) with real wheel events. These notes hold numbers and structure only. No text, images, colours, fonts, markup or code from the reference are used in this project, and the artist is not named here. The reference screenshots were kept outside the repo and are not committed.

Method: 139 wheel steps of 300 px with a 450 ms settle, top to bottom (final `scrollY` 39,785 of a 40,685 px document). Then three boundaries at 50 px steps, each with a 1.5 s parked sample (no input) to test whether the colour moves on its own. At every step: computed body and centre-section colours, the largest visible text's font, and real pixel colours decoded from screenshots (six edge points on the coarse walk, a 21-pixel column on the fine pass).

---

## 1. What runs on the page

| Thing | Finding |
|---|---|
| Platform | Webflow (`w-mod-js`, webflow-icons font) |
| Own code | one bundle, `app.js` (~320 kB) |
| GSAP | **3.15.0**, bundled (not a global): ScrollTrigger, SplitText (text split into `split-line-mask` / `split-word-mask` spans with `clip-path: inset(...)`), CustomEase, Flip |
| Smooth scroll | **Lenis**: `window.lenis`, `html.lenis`. Native document scroll, so `scrollY` is real |
| three.js / ogl | **none**. WebGL is raw (`getContext("webgl…")`, inline `gl_FragColor` shaders) |
| Third party | cookie banner, tag manager, an audio widget |

### WebGL canvases (all `pointer-events: none`)

| Canvas | Size | Position | When visible |
|---|---|---|---|
| hero | 1425×900 | absolute, scrolls with the hero | first screen only (the image/displacement effect behind the hero title); hidden after |
| photo sections | 1425×1215 each | absolute, one per full-bleed photo section | while its photo section is in view (image effect) |
| transition overlay | 1425×900 | **fixed**, z-index 3 | `visibility: hidden` at 25 of 26 probes; **visible only at y ≈ 5,273**, right after the one centre-out colour reveal (§3) |

**Is WebGL needed for the colour?** No, with one exception. At every flat step, the decoded pixel hex equals the computed CSS `background-color` exactly, so the section colours and the edge wipes are CSS. The single centre-out reveal (§3) is where pixels (cream) and computed style (navy) disagree while the fixed canvas toggles. That one transition is painted in WebGL. I'm inferring this from the visibility toggle plus the mismatch; I didn't read their shader.

---

## 2. Scroll → colour table

Condensed by run (consecutive steps with the same centre section). "Centre" is the first opaque ancestor of the element at the viewport centre. `body` never changes: **`#ece8dc` background, `#000000` ink, top to bottom.** All colour lives on the sections.

| scrollY | centre section | body bg | body ink | centre bg | centre ink | pixels agree with centre bg? |
|---|---|---|---|---|---|---|
| 0–1781 | hero_wrap | #ece8dc | #000000 | #3465a7 | #ece8dc | yes |
| 2080–2681 | portrait_wrap | #ece8dc | #000000 | #ece8dc | #000000 | yes |
| 2980–3581 | tl_wrap | #ece8dc | #000000 | #ece8dc | #000000 | yes |
| 3881–5681 | nomercy_wrap | #ece8dc | #000000 | #244a98 | #ffffff | yes |
| 5981–7481 | text_split_wrap | #ece8dc | #000000 | #e4332a | #ece8dc | yes |
| 7781–8382 | fb_parallax_wrap | #ece8dc | #000000 | #244a98 | #ece8dc | no (photo in view) |
| 8681–10480 | ct_wrap | #ece8dc | #000000 | #ece8dc | #000000 | yes |
| 10781–11681 | ww_wrap | #ece8dc | #000000 | #ece8dc | #000000 | yes |
| 11979–13480 | influential_wrap | #ece8dc | #000000 | #244a98 | #ece8dc | yes |
| 13782–14381 | fb_parallax_wrap | #ece8dc | #000000 | #244a98 | #ece8dc | no (photo in view) |
| 14680–16781 | tl_wrap | #ece8dc | #000000 | #ece8dc | #000000 | yes |
| 17080–20980 | ct_wrap | #ece8dc | #000000 | #e4332a | #ece8dc | yes |
| 21281–21881 | fb_parallax_wrap | #ece8dc | #000000 | #244a98 | #ece8dc | no (photo in view) |
| 22181–23381 | tl_wrap | #ece8dc | #000000 | #ece8dc | #000000 | yes |
| 23681–26981 | ct_wrap | #ece8dc | #000000 | #244a98 | #ece8dc | yes |
| 27281–29380 | tl_wrap | #ece8dc | #000000 | #ece8dc | #000000 | yes |
| 29681–31181 | ld_wrap | #ece8dc | #000000 | #e4332a | #ece8dc | no (image content) |
| 31481–34181 | ct_wrap | #ece8dc | #000000 | #244a98 | #ece8dc | yes |
| 34481–35080 | tl_wrap | #ece8dc | #000000 | #ece8dc | #000000 | yes |
| 35380–36580 | poty_wrap | #ece8dc | #000000 | #ece8dc | #000000 | yes |
| 36881–38081 | text_split_wrap | #ece8dc | #000000 | #3465a7 | #ece8dc | yes |
| 38381–39785 | footer_wrap | #ece8dc | #000000 | #3465a7 | #ece8dc | yes |

"Centre ink" is the section's inherited `color`. The display headings set their own ink; see §4.

### The surfaces: four, repeating

| Surface | Hex | Sections |
|---|---|---|
| cream | `#ece8dc` | timelines, portrait, most text sections, body |
| navy | `#244a98` | statement blocks, photo-section grounds |
| red | `#e4332a` | statement blocks, split-word sections |
| blue | `#3465a7` | hero, closing split-word section, footer |

### Chapters vs colour

| Chapter (menu anchor) | Anchor top | First section | Its surface |
|---|---|---|---|
| 1 (1990–2000) | 3,418 | timeline | cream |
| 2 (2001–2016) | 6,354 | split-word | red |
| 3 (2017–today) | 24,053 | statement | navy |

**The colour is per section, not per chapter.** Each chapter cycles through the same four surfaces, roughly cream → statement colour → photo → cream. Nothing descends toward dark. It's a flat four-colour rotation.

---

## 3. How a colour change happens, and how much scroll it takes

**There is no interpolation.** No sample at any step shows an in-between colour. A change is a **flat field wiping across the screen**: each pixel is the old surface or the new one, never a blend. All changes are **scroll-scrubbed**: parked mid-change for 1.5 s, nothing moves.

Two kinds, measured with a 21-pixel column at x = 10 (y = 80 … 880) in 50 px wheel steps:

### A. Edge wipe (the common case), measured at two boundaries

| Boundary | New colour enters at the bottom | Fills to the top | **Scroll taken** |
|---|---|---|---|
| navy → red | scrollY 5,919 (incoming section top at 435) | 6,319 (top at 35) | **400 px** |
| cream → red (chapter-statement) | scrollY 17,017 (top at 446) | 17,367 (top at 96) | **350 px** |

- The wipe front travels at about **2× scroll speed**: it starts when the incoming section's top reaches mid-viewport and finishes when that top is about 50–100 px from the top of the screen.
- **≈ 350–400 px of scroll to sweep a 900 px viewport, i.e. ≈ 0.4 × viewport height (≈ 40–44vh).** This is the number for the band.

### B. Centre-out reveal (one place, WebGL)

| Boundary | Sequence | Scroll taken |
|---|---|---|
| cream → navy | first the big word slides up 368 px → 0 (scrollY 4,567 → 4,767, **200 px**), then the navy opens from the middle of the screen outwards (4,767 → 4,917) | **150 px** for the colour |

The computed background was already navy while the pixels still showed cream. The fixed WebGL canvas is the only thing that explains that (§1).

---

## 4. Type

One display face everywhere: **ABC Diatype Compressed, weight 900**, a *condensed* grotesk, uppercase, **line-height 0.8**, **letter-spacing −0.02em**, `font-stretch: 100%` (the narrowness is in the design, not a width axis). Body and UI are Inter Tight 500, plus one italic serif accent (Ayer 600 italic).

**Sizes are pure viewport width.** The same headings at 1024 px scale exactly: 460 → 327.1 px and 420 → 298.7 px, so the ratio holds at both widths.

| px at 1440 | vw | Used for |
|---|---|---|
| 880 | 61.1vw | one-word chapter climax |
| 648 | 45vw | two-line statement |
| 460 | 31.9vw | centre-reveal word, split into syllables |
| 420 | 29.2vw | year ranges, split-word sections, hero title |
| 280 | 19.4vw | statement blocks |
| 240 | 16.7vw | running statement text |
| 200 | 13.9vw | closing statement |

The largest heading in each chapter:

| Chapter | Largest heading | Family / size / weight / stretch | Ink on surface |
|---|---|---|---|
| hero (pre-chapter) | title | Diatype Compressed / 420px (29.2vw) / 900 / 100% | yellow `#efee32` on blue |
| 1 | centre-reveal word | Diatype Compressed / 460px (31.9vw) / 900 / 100% | white on navy |
| 2 | climax word | Diatype Compressed / 880px (61.1vw) / 900 / 100% | cream on red |
| 3 | statement | Diatype Compressed / 420px (29.2vw) / 900 / 100% | cream on navy |

### Their text pairs (WCAG)

| Pair | Ratio | Note |
|---|---|---|
| navy ink `#17376f` on cream | 9.46:1 | timeline headings |
| white on navy | 8.37:1 | |
| cream on navy | 6.84:1 | |
| cream on blue | 4.81:1 | |
| yellow on blue | 4.75:1 | hero title |
| cream on red / red on cream | **3.57:1** | display sizes only |
| red on blue (a small link) | **1.35:1** | fails outright; do not copy |

---

## 5. What this means for the plan (for discussion; nothing built)

1. **The "how far the colour travels" step has no source.** The reference rotates four flat colours by section and never steps toward dark. A 01 → 04 ladder descending to the game's black is ours to design. It can borrow the reference's **rhythm** (one colour change per section, ≈ 0.4 viewport of scroll each), but not its spacing.
2. **Wipe, or OKLCH interpolation?** The reference **wipes** a flat field and never shows an in-between colour. An OKLCH blend over a band is a different effect: softer, and the one that produced your 3.62:1 midpoint. With a wipe the midpoint problem becomes a **text-on-the-edge** problem: a word straddling the front is half on each surface, so both surfaces must pass against the same ink. Both are buildable with CSS + GSAP and no shader. This is your call.
3. **WebGL is not needed for the colour.** It's CSS everywhere except one centre-out reveal. The no-three.js decision stands.
4. **Type direction differs.** Their oversized look comes from a *condensed* face at 17–61vw. Saurav keeps Archivo set *wide* (125). A wide face at 29vw fits about one short word per line at 1440, so the oversized chapter titles will be fewer words, or a narrower setting of Archivo's width axis for titles only. That's for the typography skill.
5. **Measurements to carry forward:** band ≈ 0.4 viewport height (≈ 360 px at 900 px tall), wipe front at 2× scroll speed, centre reveal 150 px after a 200 px word slide, display type viewport-scaled with line-height 0.8 and tracking −0.02em.
