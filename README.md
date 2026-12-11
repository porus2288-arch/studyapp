# Self-Study App ([Site Name])
Upload a syllabus -> editable course tree -> per-topic page with YouTube lecture, Wikipedia explanation, auto + custom quizzes, notes and progress. 100% client-side; data lives in your browser (localStorage). No paid services.

## Run locally
```
npm install
cp .env.example .env     # optional: set VITE_SITE_NAME and VITE_YT_API_KEY
npm run dev
```

## Free YouTube Data API key
1. Go to console.cloud.google.com, create a project (no credit card needed).
2. APIs & Services -> Library -> enable "YouTube Data API v3".
3. Credentials -> Create credentials -> API key. Restrict it to YouTube Data API v3 and your site's HTTP referrer.
4. Paste it in the app's Settings page (stays in your browser) or set `VITE_YT_API_KEY` at build time (note: Vite env vars are embedded in the built JS, so prefer the Settings page for public deploys).

Quota: 10,000 units/day. `search.list` = 100 units (default cap about 100 calls/day), `videos.list` = 1 unit. The app searches once per topic, caches the result forever, and stops at 95 searches/day; "Find videos for all topics" resumes the next day.

## Deploy free
- **Vercel / Netlify:** push to GitHub, import the repo, build command `npm run build`, output `dist`.
- **GitHub Pages:** `npm run build`, publish the `dist` folder (the config uses `base: './'`).

## Backup
Settings -> Export progress (JSON) / Import. The API key is never exported.

## Not built yet
Chart.js/D3/p5/Three/GeoGebra/PhET visualizations and concept-map fallback, flashcards + revision mode, PWA/offline (add `vite-plugin-pwa`), IndexedDB, a "pick a primary among suggestions" polish pass.
