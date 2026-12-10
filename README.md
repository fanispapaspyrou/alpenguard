# AlpenGuard

**An avalanche safety assistant for ski touring.** The bulletin, the angle of every slope on your route and other climbers' reports, in any language, on one map. And if you don't check in by your return time, it sends your route to the people you chose.

**[Open the live demo →](https://alpenguard-theta.vercel.app)**

<p align="center">
  <img src="docs/media/mountain.gif" alt="The opening scene: the sample tour's terrain rises as a cloud of points, then the camera moves through the route, the steep slopes, the bulletin and the flagged stretch" width="100%">
</p>

A student prototype by Fanis Papaspyrou.

## What it does

<table>
  <tr>
    <td width="50%"><img src="docs/media/map.png" alt="The sample route on the 3D map: slope-angle colours, the summit marker, and the flagged stretch from km 4.35 to 4.55 with French and Italian reports pinned to it"></td>
    <td width="50%"><img src="docs/media/night.png" alt="The number 28 drawn in snow-like points: people who had died in avalanches in France by 24 February 2026"></td>
  </tr>
  <tr>
    <td><b>Check a route.</b> Load the sample tour or your own GPX. Real terrain gives the slope every 25 m; plain rules flag the stretches that are 30° or steeper on an aspect and elevation the bulletin names, with the reports that back them up.</td>
    <td><b>Why it matters.</b> Today the bulletin, the route and the reports live in three apps and three languages. AlpenGuard joins them, and it never says a slope is safe.</td>
  </tr>
</table>

- **The AI reads, the rules decide.** Claude Haiku 5.5 reads climbers' reports for warning signs; plain rules decide what gets flagged.
- **Every flag shows its source and age:** which bulletin, which report, in which language, how many hours old.
- **The overdue alert goes to your people, not to 112.** A server-side timer, so a flat battery or no signal doesn't stop it.
- **Your position is deleted when you check in.**

## Run it

```bash
npm install
cp .env.example .env   # then add your ANTHROPIC_API_KEY
npm run dev            # landing page at http://localhost:5173, route planner at /app/ (with the API)
npm test               # rules engine, terrain math, server functions
npm run build          # static site in dist/; Vercel deploys api/ as functions
node --env-file=.env scripts/eval-read.ts   # score the report reader on 15 labelled reports
```

Without a key the planner still runs: the reader says it isn't configured, and the author's own ticked warning signs still count.

## The live planner

The route planner at `/app/` checks a route against live data:

1. **Terrain.** The browser computes slope and aspect every 25 m from elevation tiles.
2. **Bulletin.** `GET /api/bulletin` finds the Swiss SLF warning region that holds the route and returns its CAAML bulletin. Height bands given as "treeline" are read as 2,000 m.
3. **Reports.** `GET /api/reports` lists ski-touring outings from Camptocamp from the last 2 days around the route (the rules use reports up to 48 h old), up to 8, newest first.
4. **Reading.** `GET /api/read?id=` fetches one outing's text on the server and asks Claude Haiku 5.5 for structured facts: warning signs from a fixed list, height, aspects, and a one-line note. The output is validated before use.
5. **Rules.** `src/lib/rules.ts` flags stretches of 30° or more on an aspect and height the bulletin names. Reports within 500 m and 48 h add weight.

**Cost control without extra services.**
- The reader only reads recent Camptocamp ski tours, so it can't be used to send the model arbitrary text.
- Each reading is cached for a week at Vercel's CDN and in the function's memory.
- A soft limit applies per address and per instance per day.
- Set a monthly spend limit in the Claude Console as the hard ceiling.
- A check typically costs well under one cent.

**Licences.**
- SLF bulletin: CC BY 4.0.
- Camptocamp outings: CC BY-NC-ND 3.0. The page shows each author's words unchanged, with credit and a link, and puts the AI's facts and summary beside them, never a translation.
- The sample track is drawn on the terrain model from the Camptocamp route description (route 53177, CC BY-SA 3.0) by `scripts/tour-drone.mjs`.

A **replay** of a February day in the Beaufortain keeps the original test data. It is the same every time, and it is what the landing page's demo shows.

## What is real and what is test data (landing page demo and replay)

| Part | In the landing page demo and the planner's replay |
|---|---|
| Terrain, slope, aspect | **Real.** Computed in the browser (Web Worker) from AWS Terrarium elevation tiles, using Horn's method every 25 m along the route. |
| Sample route | **Real terrain**, Beaufortain (French Alps), 4.9 km, 1,498 → 2,655 m. Generated from the elevation model by `scripts/` (`npm run data`). |
| Slope-angle map layer | **Real.** A MapLibre custom protocol computes 30–35 / 35–40 / 40–45 / 45°+ bands from the same tiles. |
| Avalanche bulletin | Test data in the EAWS CAAML v6 JSON shape (`src/data/bulletin.caaml.json`). |
| Climber reports | Test data shaped like Camptocamp API outings, in FR / DE / IT (`src/data/reports.json`). |
| AI (translation, plan parsing) | Cached model output (`src/data/ai-cache.json`). Unknown plans go through an offline fallback parser. No API key is needed. |
| Rules engine | **Real**, in `src/lib/rules.ts`. A stretch is flagged when it is ≥30°, on an aspect and at an elevation the bulletin names. Reports within 500 m and under 48 h strengthen a flag. |
| Overdue timer and dossier | Simulated clock. Nothing is sent. |
| Voice plan | The browser's speech recognition where it works (Chrome, Edge, Safari). In Brave, Firefox, or when the service fails, it records and transcribes on the device with Whisper base (transformers.js, ~80 MB downloaded once). Audio never leaves the device. |

## Stack

Vite, React, TypeScript, MapLibre GL JS (3D terrain, light hillshade, slope tiles computed in a worker pool), maplibre-contour, fast-png, @huggingface/transformers (on-device speech), @tmcw/togeojson, GSAP, Lenis, Vitest. Type: Newsreader and Hanken Grotesk.

## Credits

Photographs (Wikimedia Commons / Flickr, CC BY and CC BY-SA) are listed in `src/data/credits.json` and credited in the page footer. Elevation: Mapzen Terrain Tiles on AWS.
