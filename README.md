# syncro.co.il

Static site for Syncro (סינקרו), built with Astro and deployed to GitHub Pages.

- Maintenance guide (adding projects, video, brand rules, RTL rules): see [CLAUDE.md](CLAUDE.md)
- Open items from Guy: [BUILD-TODO.md](BUILD-TODO.md)
- Media still needed: [MEDIA-CHECKLIST.md](MEDIA-CHECKLIST.md)

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # dist/
```

Deploys on push to `main` via `.github/workflows/deploy.yml` (Pages source: GitHub Actions).
