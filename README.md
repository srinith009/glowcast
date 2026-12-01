# GlowCast ☀︎

**Skincare that checks the weather first.**

GlowCast builds a morning and night skincare routine around your skin and the **live weather and air quality where you are**. Type your area (anywhere in the world, or an Indian PIN code), answer four quick questions, and it tells you what to use today and why. Products come from brands sold **where you live**: Indian brands in India, and global brands in the US, UK, Canada and Australia.

**Live site → https://glowcast-yourskincare.vercel.app**

![GlowCast screens: onboarding, live AQI, Today, Shop and the Skin Report](docs/screens.png)

> **Not medical advice.** GlowCast gives general skincare information. It cannot diagnose or treat skin conditions. See a dermatologist for persistent or severe problems. Always patch test new actives and wear sunscreen.

---

## What it does

| | |
|---|---|
| **Your area, typed by hand** | One box takes an area, town or city anywhere ("Banjara Hills", "Brooklyn", "Camden") or an Indian 6-digit PIN code. It shows **live AQI, UV, humidity, temperature and wind** the moment you pick a place. The app never reads your device location. |
| **Skin Weather Index (0–100)** | Combines UV, air pollution, dry air, heat and wind into one number: Calm, Mild, High or Severe. One severe factor is enough to raise the level. |
| **Today's routine** | One swipe card per step (cleanser, treatment, moisturiser, SPF) for AM and PM. Each card shows the product, price, a match label and a one-line reason. The science sits behind **Why?** |
| **Weekly rotation** | Night routines rotate retinoid, exfoliant and recovery nights. They re-plan as the 7-day forecast changes. |
| **Skin Report PDF** | A one-page report card: the index, AQI with WHO-guideline multiples, weather, what it means for your skin, today's actions, the AM/PM routine and a 7-day outlook. |
| **Shop** | Search products and ingredients. Store buttons match your country: **Blinkit · Zepto · Amazon · Flipkart** in India, **Amazon · Target · Walmart · Ulta** in the US, **Amazon · Boots · Superdrug · LOOKFANTASTIC** in the UK, **Amazon · Walmart · Sephora** in Canada and **Amazon · LOOKFANTASTIC** in Australia. They open a store search for the exact product name. There are no affiliate tags, and stores have no effect on rankings. |
| **India: 444 affordable products** | Pilgrim, Plum, Minimalist, Chemist at Play, Dot & Key, Deconstruct, Foxtale, The Derma Co, Dr. Sheth's, Re'equil, Aqualogica, Mamaearth, Simple and Cetaphil India, with MRP from each brand's website. |
| **US, UK, Canada, Australia: 210 products** | CeraVe, The Ordinary, Cetaphil, Neutrogena, Bioderma, Eucerin, Vanicream, Paula's Choice, Drunk Elephant, Clinique, The INKEY List, COSRX, Beauty of Joseon, Anua and SKIN1004, from each brand's own website. Each product lists the countries it is sold in; sunscreens are country-specific (US FDA formulas, UK/Canada/Australia local versions). Prices show in your currency; The Ordinary uses its local UK/Canada/Australia price, others show the US price converted (≈). Elsewhere, you get the products sold in at least three of those countries. |
| **Ingredient analysis** | What each active does, its evidence level (strong / moderate / limited), who should avoid it, and conflicts between products (for example retinoid + AHA). Products without a checked full ingredient list are flagged and scored on the key actives the brand names. |
| **Check-ins** | Daily skin notes with optional photos and trend charts. Each entry stores that day's weather. |
| **Research-backed personalisation** | An optional *Make it more accurate* section covers age and hormones (period-linked and jawline acne, PCOS, menopause), daily life (stress, air-conditioning, hard water, helmet or mask, swimming), skin tolerance (past reactions to retinoids, acids, vitamin C and benzoyl peroxide) and skin tone (Fitzpatrick, dark marks). Season comes from the date and your area. Every change links to its studies (**Proof**). |
| **Learns from check-ins** | Report stinging, redness, dryness or breakouts and optionally the product you suspect. That product is paused for 4 weeks, the same type of active scores lower, and strong-active nights are reduced. Each change is dated and explained. |
| **Safety filters** | Pregnancy, breastfeeding, isotretinoin, eczema, rosacea, allergies, fragrance-free and vegan. Products that don't pass are removed, with the reason shown. |

## How it works

GlowCast is **local-first**. The whole recommendation engine runs in your browser.

- **No accounts and no database.** Your answers, routines and check-ins stay in your browser's storage.
- The browser calls the live data sources directly:
  - Open-Meteo for weather, air quality and geocoding;
  - Frankfurter for exchange rates;
  - Open Beauty Facts for product search.
- India area/PIN lookup uses a bundled GeoNames list of **155,541 places**; everywhere else uses Open-Meteo's place search.
- Your country sets the product list, the currency and the store buttons (`server/src/services/markets.js`).
- If live data is blocked, the app uses a saved reading for the nearest of 48 cities (India, US, UK, Canada, Australia, Dubai, Singapore) and labels it **Saved reading**.

### Match Score (0–100, deterministic)

| Component | Points | What it measures |
|---|---|---|
| Skin-type fit | 15 | Texture vs skin type, comedogenic emollients, drying alcohol, irritants for sensitive skin |
| Concern fit | 25 | Best ingredient for each concern × evidence weight × position or stated % |
| Ingredient efficacy | 20 | Evidence level and studied concentration range. Sunscreens: SPF + UVA. Moisturisers: humectants, emollients and barrier lipids |
| Weather / AQI fit | 15 | Today's dryness, humidity, heat, wind, UV and pollution vs texture, antioxidants and SPF |
| Safety | 15 | Caution flags for your skin, conditions and pregnancy; known contact allergens |
| Price | 10 | Within your budget, converted to your currency (ECB rates) |

Sponsorship is never an input. Missing data is shown as missing ("Price in store", "SPF not stated"), never guessed.

### Skin Weather Index

```
index = 100 × (1 − Π (1 − weightᵢ × severityᵢ))
weights: UV 0.90 · air 0.85 · dryness 0.60 · heat 0.40 · wind 0.35
levels:  Calm ≤ 25 · Mild ≤ 50 · High ≤ 75 · Severe > 75
```

## Tech stack

- **Frontend:** React 18, Vite 6, Tailwind CSS v4, React Router, lucide-react. Neo-brutalist design using Archivo Black, Archivo and JetBrains Mono.
- **Engine:** plain JavaScript in `server/src/services/`. Vite bundles it into the web app. It also runs in the optional Express API.
- **PDF:** html2canvas-pro + jsPDF in the browser.
- **Hosting:** Vercel (static), with Vercel Web Analytics.
- **Tests:** Node's built-in test runner. 22 engine tests.

## Run it locally

Requires **Node.js 20+**.

```bash
git clone https://github.com/srinith009/glowcast.git
cd glowcast/client
npm install
npm run dev        # http://localhost:5173
npm run build      # → client/dist (a complete static site)
```

Engine tests (from the repo root):

```bash
npm install
npm test
```

## Deploy on Vercel

The repo already includes `vercel.json`: it installs and builds `client/`, serves `client/dist`, and adds SPA rewrites.

1. Import the repo at vercel.com/new.
2. In **Settings → Build and Deployment**, leave **Root Directory empty** and set **Framework Preset → Other**. `vercel.json` supplies the commands.
3. Open **Analytics → Enable** to count visitors.
4. Every push to `main` redeploys automatically.

Netlify and Cloudflare Pages also work. `client/public/_redirects` handles SPA routing on Netlify.

## Visitor analytics

The site uses **Vercel Web Analytics** (`@vercel/analytics`). It is cookieless and records anonymous page views, visitors, countries, devices and referrers. View it under the project's **Analytics** tab on Vercel. Analytics is turned off in local and sandboxed previews.

## Project structure

```
glowcast/
├── vercel.json                 # Vercel build + SPA rewrites
├── client/                     # the web app (React + Vite + Tailwind)
│   ├── scripts/prepare-data.mjs  # unpacks the India area/PIN list before dev/build
│   ├── public/_redirects
│   └── src/
│       ├── main.jsx            # routes + <Analytics />
│       ├── pages/              # Onboarding, Today, Report, Explore (Shop), ProductDetail,
│       │                       # Compare, Progress (Check-in), Routine, Week, Settings
│       ├── components/         # Layout, ui (AQI scale, index meter), StepCarousel,
│       │                       # Pack (product label art), Shop (buy buttons), Analysis
│       ├── lib/                # api, env, profile, plan, shop links, formatting
│       └── demo/               # in-browser API, shims and fallback weather snapshots
└── server/                     # engine + optional Express API
    ├── data/
    │   ├── ingredients.js      # evidence-graded ingredient knowledge base + conflict rules
    │   ├── products.json       # 654 products: 444 India (14 brands) + 210 US/UK/CA/AU (15 brands), with markets per product
    │   ├── photos/             # photos.pack + index: 654 product photos, unpacked at build time
    │   ├── photo-credits.json  # source site + page for each photo
    │   └── geo/                # GeoNames India places + PIN codes
    ├── scripts/global/         # builds the US/UK/CA/AU catalogue from brand websites (see DATA_SOURCES.md)
    ├── src/services/           # environment, skinImpact, ingredients, scoring,
    │                           # recommend, places, profile, fx, obf, pdf, claude
    ├── scripts/                # brands/ (catalogue pipeline), snapshot-env, make-cutouts
    └── test/engine.test.js
```

## Useful scripts

| Command | What it does |
|---|---|
| `npm run fetch-products` | Re-downloads the curated product list from Open Beauty Facts |
| `node server/scripts/snapshot-env.mjs` | Refreshes the fallback weather/AQI snapshots for 33 cities |
| `python3 server/scripts/make-cutouts.py` | Removes photo backgrounds (rembg) and centres each product on a white square |
| `npm start` | Runs the optional Express API, which adds optional Claude explanations when `ANTHROPIC_API_KEY` is set. The website doesn't need it. |

## Privacy

- No accounts and no cookies. Everything you enter stays in your browser.
- Health information is stored only as short flags (for example "pregnant" or "on isotretinoin"). They are used only to filter out unsafe products.
- Only rounded coordinates (~1 km) of the area you pick are used, to fetch weather.
- **Profile → Delete my data** clears everything in one tap.
- Visit counts come from Vercel Web Analytics: cookieless and anonymous, with no personal data.

## Data sources

| Data | Source |
|---|---|
| Weather, UV, 7-day forecast | [Open-Meteo](https://open-meteo.com) (CC BY 4.0) |
| Air quality (US AQI, PM2.5, PM10, O₃, NO₂) | [Open-Meteo Air Quality](https://open-meteo.com/en/docs/air-quality-api) (CAMS / Copernicus) |
| India areas and PIN codes | [GeoNames postal codes](https://download.geonames.org/export/zip/) (CC BY 4.0) |
| Products, prices, key actives, ingredient lists | Each brand's own website (details in DATA_SOURCES.md) |
| Product search and import | [Open Beauty Facts](https://world.openbeautyfacts.org) (ODbL) |
| Product photos | Supplied by the site owner, credited on each product page (`server/data/photo-credits.json`) |
| Exchange rates | [Frankfurter](https://frankfurter.dev) (ECB reference rates) |
| Ingredient evidence | EU CosIng, AAD acne guidelines (2024), published trials (details in DATA_SOURCES.md) |

Full details, licences and curation notes are in **[DATA_SOURCES.md](DATA_SOURCES.md)**.

---

Built by Srinith Reddy · Inside Success TV
