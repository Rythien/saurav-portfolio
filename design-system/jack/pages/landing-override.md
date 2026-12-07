# Landing Override — Editorial OLED × Asymmetric Portfolio

Synthesized from UI/UX Pro Max searches (2026-10-05):
- `--design-system -p "Jack" --variance 8 --motion 6 --density 3` → Brutalism + Scroll-Triggered Storytelling, Archivo/Space Grotesk baseline
- `--domain style` "editorial dark asymmetric" → **Editorial Grid / Magazine** + **Dark Mode (OLED)**
- `--domain typography` → **Minimalist Monochrome Editorial** (Playfair Display + Source Serif) adapted with DM Sans for UI body
- `--domain landing` → Portfolio Grid / Hero-Centric
- `--stack html-tailwind` → reduced-motion, semantic tokens
- `--domain ux` → focus, contrast 4.5:1, prefers-reduced-motion

## Applied decisions (handcrafted, anti-slop)
- **Fonts:** Playfair Display (display/hero) + DM Sans (body/UI) + JetBrains Mono (labels)
- **Palette:** OLED `#050505` / `#0A0A0A` / `#121212` · warm paper `#F4F1EA` · muted `#A39E94` · **one accent brass `#C9A227`** · CTA ember `#FF5A36`
- **Layout:** Asymmetric grids, hairline rules, mixed radii (2–4px chrome, 12–20px media), spacious section rhythm
- **Motion:** Stagger ≤0.06s, y-offset ≤16px, respect reduced-motion; keep MouseFollowHead intact
- **Avoid:** Purple/violet gradients, glassmorphism 3-col card grids, emoji icons, uniform rounded-2xl, matrix neon `#00FF41`, filler "Elevate your vision" copy

## Protected (do not edit)
MouseFollowHead.tsx, headEyes.ts, sauravHead.ts, src/assets/hero/*, scripts/head-eyes/
