# syncro.co.il - maintenance guide

Static Astro site for Syncro (סינקרו), hosted on GitHub Pages at https://syncro.co.il.
This file is the maintenance interface: a fresh Claude Code session should be able to add a
project from a few photos and a paragraph of facts in one conversation, without asking questions.

## Stack

- Astro (static output, `dist/`), TypeScript, no UI framework. Small interactions are vanilla JS inside component `<script>` blocks.
- Plain CSS with custom properties in `src/styles/global.css`. No Tailwind.
- Content Collections (zod schema in `src/content.config.ts`): `projects`.
- Fonts: IBM Plex Sans Hebrew + IBM Plex Sans, self-hosted in `public/fonts` (woff2 only). Never use IBM Plex Mono or any font with a dotted or slashed zero. Numbers always use `font-variant-numeric: tabular-nums`.
- Node lives in `~/.local/node/bin` on Guy's Mac (`export PATH=$HOME/.local/node/bin:$PATH`).

## Commands

```bash
npm install          # once
npm run dev          # http://localhost:4321
npm run build        # -> dist/
npm run preview      # serve dist/
npm run check        # astro check (types)
npm run screenshots  # scripts/rtl-check.mjs (needs: npx playwright install chromium)
npm run render-hero  # scripts/render-hero.mjs -> public/hero-static.png + og.png (+ mp4 if ffmpeg)
```

## Project layout

```
public/                  static files served as-is (CNAME, .nojekyll, favicons, fonts, video, syncro-building-v3.js)
public/assets/           logo, favicons, legacy syncro-building.js (v2, reference only)
src/site.ts              contact details, nav, constants
src/styles/global.css    tokens + base styles + buttons
src/layouts/Base.astro   <head>, SEO, JSON-LD, header/footer/mobile bar
src/components/          Header, Footer, MobileBar, Hero, PixelIcon, ProjectCard, BimTeaser ...
src/content/projects/    one folder per project (see below)
src/pages/               routes
scripts/                 placeholder.mjs, rtl-check.mjs, render-hero.mjs
legacy/holding-page.html the old "under maintenance" page (reference)
```

## Adding, replacing or removing a project

A project is a folder: `src/content/projects/<slug>/` with `index.md` and its media next to it.
`<slug>` is lowercase latin with hyphens (it becomes the URL `/projects/<slug>`).

1. Create the folder and copy the images into it (jpg/png/webp; any size, Astro resizes and converts to AVIF/WebP).
   Name them sensibly: `hero.jpg`, `01.jpg`, `02.jpg`, `render-01.jpg`, `model-01.png`.
2. Write `index.md` with this frontmatter (every field below; optional ones can be omitted):

```md
---
title: "מול עמיעד - מתחם מסחרי"          # project name as shown
client: "גליל סנטר"                       # client name
clientPublic: true                        # false -> clientGeneric is shown instead of the name
clientGeneric: "יזם פרטי"                 # only used when clientPublic is false
location: "צומת עמיעד, הגליל העליון"
category: commercial                      # commercial | hospitality | industrial | public | health | residential
services: [management, supervision, bim]  # any of: management | supervision | bim | contractor-side
bim: true                                 # shows the BIM tag and the "המודל" block on the project page
status: active                            # planning | active | completed
years: "2024-2027"
area: "15,000 מ\"ר"                       # optional
scopeNote: "4 מבנים"                      # optional
architect: "שם האדריכל"                   # optional
featured: true                            # true -> appears in "פרויקטים נבחרים" on the home page (first 4 by order)
order: 1                                  # sort key (lower first)
hero: ./hero.jpg                          # hero image in this folder (or heroVideo + heroPoster, see below)
# heroVideo: /video/amiad-loop.mp4        # optional short loop under public/video/
# heroPoster: ./hero.jpg
gallery:
  - { src: ./01.jpg, kind: photo, alt: "חזית המבנה הראשי" }     # kind: render | photo | video | model
  - { src: ./render-01.jpg, kind: render, alt: "הדמיית המתחם" }
comparison:                               # optional "כך תוכנן / כך נבנה"
  render: ./render-01.jpg
  photo: ./01.jpg
summary: "2-3 שורות: מה הפרויקט ומה סינקרו עשתה בו."
highlights:                               # 3-5 short factual bullets
  - "ניהול פרויקט ופיקוח מהתכנון ועד הביצוע"
  - "מודל BIM מלא לכל ארבעת המבנים"
modelNote: "מה המודל תפס בפרויקט הזה"     # optional, only when bim: true
draft: false                              # true -> excluded from the build
---
```

3. `npm run build` must pass (the schema is validated at build time; a wrong enum value fails loudly).
4. Commit and push to `main` - GitHub Actions builds and deploys.

Replace a project: overwrite files in its folder. Remove: delete the folder. Hide temporarily: `draft: true`.

Money figures are never shown on the site unless Guy says so for a specific project. Use area and scope instead.

## Video

Short loops live in `public/video/` (MP4 H.264 + optional WebM), max 8 MB each, always with a poster image.
Compress with:

```bash
ffmpeg -i input.mov -vf "scale=1280:-2" -c:v libx264 -crf 28 -preset slow -an -movflags +faststart -pix_fmt yuv420p public/video/<name>.mp4
```

Long videos (site tours, BIM walkthroughs) are not stored in the repo. Embed from Vimeo/YouTube with a facade (poster + play button).
GitHub Pages soft limit is 1 GB per repo; keep total media well under that.

## Brand tokens (locked)

Colors: `--night-navy #0D1B2A`, `--ground #071723`, `--syncro-amber #E8931A`, `--amber-400 #F0A63F`, `--amber-600 #C9760F`,
`--jet-black #18120A`, `--cloud-white #EFF1F5`, `--pure-white #FFFFFF`, `--navy-700 #1A3047`, `--navy-500 #31506E`, `--navy-300 #7C95AD`, `--navy-200 #B3C2D2`.
Do not add colors. Amber is an accent, never a large background. Logo is never recolored.

Hyphens: plain `-` only. Never em dash or en dash anywhere on the site.
Hebrew spelling of the company: סינקרו (with ק).

## Visual language: pixel art (Guy's decision, 2026-11-29)

- Hero and the BIM page use `public/syncro-building-v3.js`: an isometric pixel-art building drawn on a low-res framebuffer and scaled with nearest-neighbour.
- Icons: 8x8 pixel bitmaps in `src/components/PixelIcon.astro`, one style, rendered as crisp SVG rects in the text color. Add new icons there.
- Body typography is normal (Plex Sans). No pixel fonts in body text. Small tracked latin labels use `.label`.
- No scroll effects: no parallax, no reveal-on-scroll, no sticky sections, no count-up. Motion = video loops, hover, clicks, the hero loop and the scroll hint only.

## RTL rules

- `<html lang="he" dir="rtl">` on every page (Base.astro).
- Logical CSS properties only: `margin-inline`, `padding-inline`, `inset-inline-start`, `text-align: start`. Never `left`/`right` except inside `transform`.
- Flex and grid flow with the document direction; never reverse manually.
- Directional icons (arrows, chevrons) are defined for RTL: "forward" points left. Flip with `transform: scaleX(-1)` only when needed.
- Phone numbers, emails, URLs and latin terms get `dir="ltr"` or `<bdi>`. Use `.ltr` / `.num` helpers.
- Inputs: `type="tel"` / `type="email"` with `dir="ltr"`; placeholders in Hebrew.
- Run `npm run screenshots` at the end of a phase: it captures every page at 390px and 1440px into `screenshots/` and reports overflow and physical left/right CSS.

## Deployment

GitHub Actions (`.github/workflows/deploy.yml`) builds on push to `main` and deploys `dist/` to GitHub Pages.
Pages source must be set to "GitHub Actions" in the repo settings (done in phase 4). `public/CNAME` and `public/.nojekyll` must stay.
