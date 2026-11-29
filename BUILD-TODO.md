# BUILD-TODO - open items from Guy

Numbers match "חלק ד" in the planning document (2026-11-05). Answered items are marked.

| # | Item | Status | Where in code |
|---|---|---|---|
| 1 | Quote questionnaire: GitHub repo + Vercel URL (needed to decide integrate vs merge for /quote) | open | `src/pages/quote.astro` (stub) |
| 2 | Visual language: pixel-art | answered 2026-11-29: pixel-art | `public/syncro-building-v3.js`, `PixelIcon.astro` |
| 3 | Which clients may be named; show money figures or not | open (default: names shown, no money) | `clientPublic` in each `src/content/projects/*/index.md`; logos row in `index.astro` |
| 4 | Existing media: drone, site photos, hotel renders (source files) | open | `MEDIA-CHECKLIST.md` |
| 4a | The 5 TalGuy projects: stage today, service type, years | open | project folders not yet created |
| 5 | Analytics: GA4 / Plausible / none | open (none wired) | `Base.astro` head |
| 6 | Contact details | answered 2026-11-29: all four confirmed (phone, WhatsApp, email, address) | `src/site.ts` |
| 7 | "סינקרו במספרים" | answered 2026-11-29: omit for now | commented out in `index.astro` |
| 8 | Hero headline | answered 2026-11-29: "סינקרו ניהול פרויקטים" + "ניהול פרויקטים ופיקוח בנייה - על בסיס מודל BIM" | `Hero.astro` |
| 9 | Project texts (summary, highlights, years, area) for the 4 featured drafts | open: drafts written for approval | `src/content/projects/*` |
| 10 | Opening hours for /contact; accessibility statement text | open | phase 3 |
| 11 | Show "בשימוש / בפיתוח" status tags on the BIM page | open | phase 3 |
| 12 | Service block 4 "ניהול מטעם קבלן / ייעוץ הנדסי" - show or not | open | phase 3 |
