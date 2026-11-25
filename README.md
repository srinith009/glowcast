# GlowCast

A personalised skincare routine generator that adapts to your **weather, air quality, lifestyle, diet and skin**, with a transparent, deterministic Match Score and evidence-graded ingredient analysis.

> **Not medical advice.** GlowCast gives general skincare information. It cannot diagnose or treat skin conditions. See a dermatologist for persistent or severe problems. Always patch test new actives and wear sunscreen.

---

## What's included

**MVP**
- 6-step onboarding (skin, safety, preferences, daily life, diet, location). Drafts save as you go and the profile is stored on the server, so you don't re-enter it.
- Live weather (temperature, humidity, dew point, UV, wind), air quality (US AQI, PM2.5, PM10, O₃, NO₂) and a 7-day forecast from Open-Meteo. MET Norway is used automatically if Open-Meteo is down or rate-limited.
- Weather and air data turned into skin impacts: dry air → barrier repair, high UV → SPF 50 + antioxidants + reapplication times, poor AQI → double cleanse, humidity → gel textures, and so on.
- Recommendation engine: AM routine, PM routine with a weekly retinoid/exfoliant/recovery rotation, top 3 products per step, budget/mid/premium options, ingredients to avoid, diet and lifestyle tips, *Today's skin alert*, and a weekly view that re-plans each night as the forecast changes.

**Advanced features**
- Product pages with a full ingredient analysis: what each active does, evidence level, who it suits, who should avoid it, irritation and comedogenic ratings, and pregnancy notes.
- Conflict detection (retinoid + AHA/BHA, vitamin C + acids, BPO + retinoid/vitamin C, high-strength vitamin C + niacinamide) and allergy matching.
- Compare two products side by side, including the conflicts you'd get if you layered them.
- Search products and ingredients, import any product from Open Beauty Facts, or paste an INCI list for an instant analysis.
- Save routine snapshots, export a routine as a PDF, and download sunscreen reminders as a calendar file (.ics).
- Daily check-ins with optional photo notes, trend charts and a record of the weather on each day.
- Privacy page with data export (JSON) and a full data delete.
- Light/dark mode, mobile bottom navigation, skeleton loaders, and clear error, partial-data and stale-cache states.

**v3 design**
- Today opens with a **Skin Weather Index** (0–100) dial. It combines UV, air pollution, dry air, heat and wind, and one severe factor is enough to make the day "High". Live US AQI is shown in the standard EPA colours.
- Picking an area or PIN code shows **live AQI, UV, humidity, temperature and wind for that area** straight away.
- **Skin Report**: a one-page designed report (index, AQI with WHO-guideline multiples for PM2.5/PM10/O₃/NO₂, weather, what it means, today's actions, AM/PM routine with product photos, 7-day outlook). Download it as a PDF.
- Product photos are cut out and centred on white squares, like a quick-commerce shelf.

**Simple by design (v2)**
- Four tabs: Today, Search, Check-in and Profile. Today has one weather/alert card and a **swipeable card for each routine step**. Each card shows the product photo, price, a match label, a one-line reason and **Amazon · Flipkart · Blinkit · Zepto** buttons. The science (score breakdown, key ingredients, warnings) sits behind **Why this?**
- Buy buttons are plain store searches for the exact product name. They carry no affiliate tags and have no effect on rankings. Outside India they become Amazon (local domain) and Google Shopping.
- **Location is entered by hand**: one box takes either an area name ("Banjara Hills", "Koramangala") or a 6-digit PIN code. India uses an offline GeoNames area/PIN list (155k places); other countries use Open-Meteo city search. The app never reads the device location.
- Onboarding takes 4 short steps. "Your day" is optional, and the rarer lifestyle and diet questions sit under "More".

**Optional Claude features** (only when `ANTHROPIC_API_KEY` is set)
- *Explain with AI*: rewrites the "why this for you" notes in plain language, using only the deterministic score breakdown.
- *Research with AI + web search*: looks up ingredients that aren't in the knowledge base. Results are labelled as AI-researched and include source links.
- *Find current price*: a web search that prefers the brand's own site. The result is labelled and linked to its source.
- Claude **never** changes scores. Scoring lives in `server/src/services/scoring.js` and is pure and unit-tested.

---

## Quick start

Requires **Node.js 20+**.

```bash
cd glowcast
npm install
npm run dev          # http://localhost:5173
npm run build        # → client/dist: index.html + 2 area CSVs (a complete static website)
npm test             # engine unit tests
```

### How it runs (v3: local-first)

- The recommendation engine (`server/src/services/*`) is bundled into the web page and **runs in the browser**.
- Your answers, routines, check-ins and photos stay **in your browser** (localStorage). There are no accounts and no database to host.
- **Live** weather, UV and air quality come straight from Open-Meteo, area/PIN lookup comes from the bundled GeoNames CSV plus Open-Meteo geocoding, and product search comes from Open Beauty Facts. All of these allow direct browser calls (CORS).
- If those calls are blocked (for example inside a sandboxed preview), the app falls back to the saved snapshot for the nearest of 33 cities and labels it **Saved reading**.

### Deploy the live site (Vercel)

The repo is ready for Vercel: `vercel.json` sets the install command (client only), the build and output folder (`client/dist`), and SPA rewrites.

1. Import the GitHub repo at vercel.com/new. No settings to change: Vercel reads `vercel.json`.
2. In the project, open **Analytics → Enable** to count visitors (Vercel Web Analytics: cookieless, anonymous page views, visitors, countries, devices and referrers). The app already includes `<Analytics />` from `@vercel/analytics`.
3. Every push to `main` redeploys automatically.

Any static host works too (Netlify, Cloudflare Pages). `client/public/_redirects` handles Netlify SPA routing.

### Optional API server

`npm start` still runs the Express API (`server/`), which serves the built site, the original REST endpoints and the optional Claude features (`ANTHROPIC_API_KEY`). The web app does not need it.

### Other scripts

| Command | What it does |
|---|---|
| `npm run fetch-products` | Re-downloads the curated product list from Open Beauty Facts |
| `node client/scripts/prepare-data.mjs` | Unpacks the India area/PIN list into `client/public` (runs automatically before dev/build) |
| `node server/scripts/snapshot-env.mjs` | Refreshes the fallback weather/AQI snapshots for 33 cities |
| `python3 server/scripts/make-cutouts.py` | Product photos → background removed (rembg u2net) → centred on white 600 px squares |

## Project structure

```
glowcast/
├── package.json              # npm workspaces + dev/build/start/test scripts
├── .env.example
├── README.md / DATA_SOURCES.md
├── server/                   # Node + Express + SQLite (better-sqlite3)
│   ├── data/
│   │   ├── ingredients.js    # curated ingredient knowledge base + conflict rules (evidence-graded)
│   │   ├── products.obf.json # real products pulled from Open Beauty Facts (INCI lists)
│   │   └── curation.json     # category fixes, removals, price snapshots WITH source URLs
│   ├── scripts/fetch-obf.mjs # rebuilds products.obf.json from Open Beauty Facts
│   ├── src/
│   │   ├── index.js          # app, security headers, rate limits, static hosting
│   │   ├── config.js / db.js / seed.js
│   │   ├── lib/http.js       # fetch with timeout, retry, backoff, Retry-After, per-host spacing
│   │   ├── lib/cache.js      # SQLite read-through cache, in-flight de-dupe, stale-on-error
│   │   ├── routes/api.js     # REST API
│   │   └── services/
│   │       ├── environment.js  # Open-Meteo weather + air quality (MET Norway fallback), geocoding
│   │       ├── skinImpact.js   # weather/AQI → skin impact + flags
│   │       ├── ingredients.js  # INCI parser, matcher, concentrations, texture, SPF, conflicts
│   │       ├── scoring.js      # deterministic 0–100 Match Score with reasons
│   │       ├── recommend.js    # routine, rotation, weekly plan, avoid list, tips, alerts
│   │       ├── profile.js      # validation (zod) + derived flags
│   │       ├── fx.js           # ECB exchange rates (Frankfurter), price tiers
│   │       ├── obf.js          # live Open Beauty Facts search/import
│   │       ├── claude.js       # optional Claude API: explanations, research, prices
│   │       └── pdf.js          # routine PDF export (pdfkit)
│   └── test/engine.test.js
└── client/                   # React 18 + Vite + Tailwind CSS v4
    └── src/
        ├── main.jsx, index.css
        ├── lib/ (api.js, profile.jsx, plan.js, format.js)
        ├── components/ (Layout, ui, ProductCard, Analysis)
        └── pages/ (Onboarding, Today, Routine, Week, Explore, ProductDetail, Compare, Progress, Settings)
```

---

## How the Match Score works (0–100)

| Component | Points | What it measures |
|---|---|---|
| Skin-type fit | 15 | Texture vs skin type, comedogenic emollients, drying alcohol/SLS, irritants for sensitive skin |
| Concern fit | 25 | Best ingredient for each of your concerns × evidence weight (strong 1.0 / moderate 0.8 / limited 0.5) × position or stated % |
| Ingredient efficacy | 20 | Evidence level and whether the stated concentration falls in the studied range. Sunscreens: SPF + UVA coverage. Moisturisers: humectant / emollient / barrier lipids |
| Weather / AQI fit | 15 | Today's dryness, humidity, heat, wind, UV and pollution vs texture, antioxidants and SPF |
| Safety | 15 | Caution flags for your skin, conditions and pregnancy; known contact allergens |
| Price | 10 | Within your per-product budget, converted to your currency (ECB rates). Unknown price = neutral 5 |

**Hard exclusions** remove a product completely and are listed with the reason. They cover allergy-list matches, pregnancy-unsafe actives, isotretinoin or prescription-retinoid conflicts, fragrance when you're fragrance-free or have sensitive skin, possible animal-derived ingredients when you're vegan, and excluded brands. Sponsorship is never an input; the database has no sponsored or affiliate entries, and the UI labels any that are ever added.

---

## API overview

All profile-bound routes identify the user by an anonymous UUID in the `X-Profile-Id` header (or `?pid=` for download links).

| Method & path | Purpose |
|---|---|
| `GET /api/meta` | Claude on/off, currencies, weights, disclaimer |
| `GET/PUT/DELETE /api/profile`, `GET /api/profile/export` | Profile CRUD, data export, full deletion (incl. photos) |
| `GET /api/geocode?q=` · `GET /api/environment?lat=&lon=` | City search · weather + AQI + impacts |
| `GET /api/plan` · `POST /api/plan/explain` | Full plan · AI explanations |
| `GET /api/plan/pdf[?routineId=]` · `GET /api/plan/reminders.ics` | PDF export · calendar reminders |
| `GET/POST /api/routines`, `GET/DELETE /api/routines/:id` | Saved routine snapshots |
| `GET/POST /api/checkins`, `GET /api/checkins/:id/photo`, `DELETE /api/checkins/:id` | Check-ins (multipart photo upload) |
| `GET /api/products[?category=]`, `GET /api/products/:id` | Ranked list · full analysis + score |
| `GET /api/search?q=` · `POST /api/products/import` | Local + KB + live Open Beauty Facts search · import |
| `PUT/DELETE /api/products/:id/my-price` · `POST /api/products/:id/price-lookup` | Your price · AI web price lookup |
| `GET /api/compare?a=&b=` · `POST /api/analyze` | Side-by-side · paste-an-INCI analysis |
| `GET /api/ingredients?q=`, `GET /api/ingredients/:id`, `POST /api/ingredients/research` | Knowledge base · AI research |

---

## Caching & rate limits

- Weather is cached for 30 min and air quality for 60 min, per ~1 km grid cell. Geocoding is cached for 7 days, Open Beauty Facts for 24 h–7 days, and exchange rates for 12 h. Everything is stored in SQLite, so it survives restarts.
- Upstream calls use timeouts, exponential backoff on 429/5xx, `Retry-After`, and per-host spacing. If a provider fails and a cached copy exists, the app serves the stale copy and tells you its timestamp. If weather fails but air quality works (or the other way round), the app shows the partial data with a notice.
- Inbound requests are limited to 120 per minute per IP, and the AI endpoints to 6 per minute. Claude calls are also capped per profile per hour (`CLAUDE_HOURLY_LIMIT`), and Claude results are cached for 7–30 days.

## Privacy

- No accounts, cookies or analytics. The browser stores only a random profile ID and the theme.
- Health information is stored as short flags only: pregnancy status, condition categories and medication categories. There are no free-text medical notes. These flags are used only for safety filtering and are **never sent to Claude**.
- Location coordinates are rounded to 2 decimals (~1 km). Photos stay on the server's disk.
- Settings → *Download all my data* gives you a JSON export. *Delete my data* removes the profile, flags, routines, check-ins, photos and price entries.

## Safety & honesty rules built into the app

- A visible disclaimer is shown in the footer, on onboarding, on the routine page and in the PDF. Every routine includes a patch-test notice and SPF.
- Evidence levels (strong / moderate / limited) appear on every active, tip and impact. Ingredients outside the knowledge base are reported as *limited data*.
- Missing data is stated, not invented: "Price not available", "SPF not stated in the source data", "N of M ingredients matched". Prices are shown as dated snapshots with source links.

## Extending the product database

- Run `npm run fetch-products` after adding entries to `CURATED`/`EXTRA_CODES` in `server/scripts/fetch-obf.mjs`, then `npm run seed`.
- Add verified prices or category fixes in `server/data/curation.json`, always with a `source_url`.
- Users can import any Open Beauty Facts product from Explore. Products without an ingredient list are refused rather than guessed.
- The EU CosIng database is published as a downloadable dataset. It can be used to extend `ingredients.js` with official INCI names and functions (see DATA_SOURCES.md).
