# Data sources

## Live data (free, no API key)

| Data | Source | Notes |
|---|---|---|
| Weather: temperature, humidity, dew point, UV index, wind, 7-day forecast | **Open-Meteo Forecast API**: https://open-meteo.com/en/docs | Free for non-commercial use, CC BY 4.0 attribution. Commercial use needs an Open-Meteo plan. |
| Weather fallback | **MET Norway Locationforecast 2.0**: https://api.met.no/weatherapi/locationforecast/2.0/documentation | Requires an identifying User-Agent. UV is a clear-sky estimate (labelled in the app). |
| Air quality: US AQI, European AQI, PM2.5, PM10, O₃, NO₂ (5-day forecast) | **Open-Meteo Air Quality API** (CAMS / Copernicus): https://open-meteo.com/en/docs/air-quality-api | Model data, not ground-station readings. |
| City search | **Open-Meteo Geocoding API** (GeoNames): https://open-meteo.com/en/docs/geocoding-api | |
| Reverse geocoding (label only, browser-side) | **BigDataCloud** free client endpoint | Used only to turn detected coordinates into a city name. If it fails, the app falls back to showing coordinates. |
| Exchange rates | **Frankfurter** (European Central Bank reference rates): https://frankfurter.dev | Daily rates. |
| Product search and import | **Open Beauty Facts**: https://world.openbeautyfacts.org | Open Database License (ODbL). Data is community-contributed, so ingredient lists can be incomplete or outdated. Every product links to its record. |

| India area names & PIN codes | **GeoNames postal codes** (CC BY 4.0): https://download.geonames.org/export/zip/ | Compacted into `server/data/geo/` (155,541 places, 19k PIN codes). Coordinates are approximate and used only for weather. |
| Product photos | Brand and retailer product pages, collected by the site owner (one per product, all 51) | Trimmed and centred on white 600 px squares in `server/data/images/`. The source site and page of each photo are listed in `server/data/image-credits.json` and credited on each product page. Products without a photo fall back to drawn label art. |
| Where-to-buy buttons | Store search URLs: amazon.in, flipkart.com, blinkit.com, zepto.com | Search links only. No affiliate tags, no scraping, no prices taken from these stores. |

## Seeded product database (`server/data/`)

- **`products.obf.json`**: 53 products pulled on 2026-11-25 from Open Beauty Facts with `scripts/fetch-obf.mjs`. A product was kept only if it exists on OBF **and** has an ingredient list. Fields: brand, name, OBF barcode, source URL, INCI, quantity, labels.
- **`curation.json`**:
  - Removes 3 mismatched or non-English records, with the reason recorded.
  - Fixes categories and English display names.
  - Adds one product whose INCI came from a retailer listing (The Ordinary Niacinamide 10% + Zinc 1%, INCI from escentual.com).
  - Holds **price snapshots** captured 2026-11-25, each with its source URL: theordinary.com, cerave.com, nykaa.com, 1mg.com, cureka.com. Products without a verified price show "Price n/a". Users can enter their own price, or use the optional AI web-search lookup, which is labelled and linked.
- Key-active concentrations come only from the label (for example `Salicylic Acid (2%)`, or the % column of US drug-facts lists) or from the product name (for example "Niacinamide 10%"). Otherwise they are shown as "not disclosed".

## Ingredient knowledge base (`server/data/ingredients.js`)

About 60 hand-curated entries (actives, hydrators, UV filters and watch-outs) plus 10 conflict rules. Evidence levels are deliberately conservative. The main references they draw on:

- **EU CosIng** (Cosmetic Ingredient database, European Commission) for INCI naming and functions. Also EU Regulation (EC) No 1223/2009, Annex III, for the labelled fragrance allergens; Annexes VI/III for UV-filter limits such as oxybenzone.
- **American Academy of Dermatology guidelines of care for acne vulgaris (2024)** for benzoyl peroxide (strong), salicylic acid, azelaic acid and topical retinoids.
- Published randomised trials and reviews for each active:
  - niacinamide (2–5%: pigmentation, barrier, acne)
  - L-ascorbic acid and the C + E + ferulic combination
  - retinol (photoaging), and bakuchiol vs retinol (one small RCT)
  - AHAs, urea and petrolatum (xerosis/barrier)
  - low-glycaemic-load diet and acne (RCTs)
  - dairy/skim milk and acne (observational)
  - daily sunscreen and skin aging (the Nambour randomised trial)
- Comedogenicity ratings come from historical rabbit-ear and human-back assays. The app flags them as *limited predictive value*.
- Rosacea trigger lists come from National Rosacea Society patient surveys (limited evidence). Fragrance and preservative allergy data come from patch-test surveillance literature.

Where evidence is weak or mixed, the app says **"limited data"** rather than implying effectiveness.

## Optional AI research (Claude API with web search)

When `ANTHROPIC_API_KEY` is set:
- Unknown ingredients can be researched. The prompt prefers CosIng, PubMed, dermatology societies and CIR. Results are labelled "AI-researched" and show the URLs actually used.
- Product prices can be looked up, preferring the brand's site. Results show the source URL and capture date.

Claude output never feeds into the Match Score.

## Sponsorship

None. No product, brand or retailer has paid for placement, and there are no affiliate links. The schema has `sponsored` / `affiliate_url` fields so any future ones would be **labelled in the UI**, and the scoring function does not read them.
