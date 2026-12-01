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
| Product photos | Supplied by the site owner, one per product (all 654: 444 India + 210 global) | Trimmed, centred on 480 px squares and saved as WebP. Stored as one packed file, `server/data/photos/photos.pack` + `photos.index.json`, which `client/scripts/prepare-data.mjs` unpacks into `/photos/<source_id>.webp` at build time (GitHub's web upload takes at most 100 files at once). A credit is shown on the product page when `server/data/photo-credits.json` has one. Products without a photo show drawn label art. |
| Where-to-buy buttons | Store search URLs per country. India: amazon.in, flipkart.com, blinkit.com, zepto.com. US: amazon.com, target.com, walmart.com, ulta.com. UK: amazon.co.uk, boots.com, superdrug.com, lookfantastic.com. Canada: amazon.ca, walmart.ca, sephora.com/ca, Google Shopping. Australia: amazon.com.au, lookfantastic.com.au, Google Shopping. Elsewhere: the local Amazon + Google Shopping. | Search links only. No affiliate tags, no scraping, no prices taken from these stores. |

## Product catalogue (`server/data/products.json`)

Every product has a `markets` list. India sees the India catalogue below; the US, UK, Canada and Australia see the global catalogue (next section). Anywhere else sees the global products sold in at least three of those four countries. Products a user imports from Open Beauty Facts show everywhere.

### India: **444 face products from 14 brands sold in India**, collected on 2026-11-26 from each brand's own website:

Aqualogica (22), Cetaphil India (15), Chemist at Play (15), Deconstruct (22), Dot & Key (34), Dr. Sheth's (26), Foxtale (39), Mamaearth (66), Minimalist (34), Pilgrim (36), Plum (41), Re'equil (10), Simple (10), The Derma Co (74).

- **What's included:** single, in-stock face products in six categories (cleanser, makeup remover / cleansing balm, serum and toner, eye, moisturiser, sunscreen). Combos, kits, freebies, minis, hair, body, lip, baby and makeup products are left out. Duplicate listings of the same product are merged.
- **Name, size, MRP and link:** from each brand's public Shopify product feed (`/products.json`). The price is the MRP shown on the brand website on the capture date (the higher of list price and compare-at price). Cetaphil India's site has no prices, so those products show "Price in store".
- **Full ingredient lists (36 products):** read from the brand's own product page where the page could be read normally: Foxtale and Cetaphil India, plus a few lists included in the Dot & Key and Dr. Sheth's feeds.
- **Key actives only (408 products):** the other brand sites block automated page reads with a "verify your connection" check, which we do not bypass. For these, GlowCast records only the **key actives the brand itself names** in the product name or description (for example "10% Niacinamide", "Salicylic Acid, Cica, Ceramides"). Each is stored with its stated percentage and where it was found. Mentions such as "free from…", "unlike retinol" or "pair it with…" are ignored. A generic "Vitamin C" is recorded as *form not stated*.
  - These products are clearly flagged **"Full ingredient list not checked"** on the product page and in the score breakdown, and they lose 15% of the safety points.
  - They are **hidden** for anyone with an allergy/irritant list, pregnancy / breastfeeding / trying to conceive, isotretinoin or a prescription retinoid, or the fragrance-free or vegan setting. A brand "fragrance-free" claim keeps a product visible for fragrance-free users.
  - Sunscreens without a full list are scored on the SPF and PA rating printed in the brand's product name and description. UV filters are shown as not checked.
- **At-home acid peels** are excluded for pregnancy, sensitive skin, isotretinoin and prescription retinoids, and always carry a once-a-week warning.
- **Scripts:** the pipeline is in `server/scripts/brands/` (`dl.py` → `cand.py` → `dedupe.py` → `foxtale.py` + `cetaphil.py` → `build.py`). Re-run it to refresh prices and add products. As brands publish full lists that can be read, products move from "key actives" to "full list" automatically.

### US, UK, Canada and Australia: **210 face products from 15 brands**, collected on 2026-12-01 from each brand's own website

CeraVe (24), The Ordinary (20), Cetaphil (20), Neutrogena (22), Bioderma (12), Eucerin (12), Vanicream (5), Paula's Choice (12), Drunk Elephant (8), Clinique (9), The INKEY List (15), COSRX (15), Beauty of Joseon (14), Anua (11), SKIN1004 (11). Counts include the country-specific sunscreens.

- **Where the data comes from:** the brand's own US site (product pages found through its public sitemap, read for the schema.org product data and the page text) or, for Shopify stores (The INKEY List, COSRX, Beauty of Joseon, Anua, SKIN1004), the public `/products.json` feed.
- **Markets:** a brand's products are listed in the four countries where the brand has an official presence (Vanicream: US and Canada). Sunscreens and US over-the-counter acne products are **country-specific**: US drug-facts sunscreens are listed for the US only, and the UK, Canada and Australia get the sunscreens listed on that brand's local website (CeraVe UK/Canada, Eucerin UK/Canada, Neutrogena UK/Canada/Australia, Cetaphil UK/Canada/Australia). The Ordinary products are listed in a country only when The Ordinary's site for that country sells them. Availability in shops can still vary.
- **Prices:** US list price on the brand's site on the capture date (regular price, not the holiday sale price, where the page shows both), in USD. The Ordinary's UK, Canada and Australia prices come from its local sites in GBP, CAD and AUD. Everywhere else the US price is converted with ECB rates and shown with "≈". CeraVe US shows its suggested price; Cetaphil, Neutrogena, Eucerin and Vanicream US sites show no prices, so those products show "Price in store".
- **Ingredients:** full lists were read where the brand page shows them (53 products). US drug-facts products (sunscreens, benzoyl peroxide and salicylic acid acne products) and Canadian "medicinal ingredients" products list their actives separately, so for those GlowCast records the labelled actives and percentages (e.g. "Avobenzone 3%, Homosalate 10%") as key actives instead of a partial list. All other products use the key actives the brand names, with the same rules and safety handling as the India catalogue.
- **Not included:** La Roche-Posay and Kiehl's (their websites block automated reads with a "verify you are human" check in every country, which we do not bypass), and Round Lab (no official English-language store found).
- **Scripts:** `server/scripts/global/` (`sitemaps.py` + `picks.py` → `shopify.py` → `gbuild.py` → `to_local.py` + `local_sun.py` → `merge.py`). `merge.py` also holds a short list of hand-checked name tidy-ups and one SPF correction, each checked against the brand page.

The earlier international catalogue (`products.obf.json`, `curation.json`, `images/`) is no longer used by the app.

## Research library (`server/data/research.js`)

50 sources (2 clinical guidelines, meta-analyses, systematic reviews, randomised trials and reviews), each looked up on PubMed on 2026-11-26 with its PMID, title, journal and year. Each has a one-line plain-language finding written for GlowCast and a PubMed link. They back:

- **ingredient ratings** (`INGREDIENT_REFS`): for example niacinamide → Hakozaki 2002, Shalita 1995, Tanno 2000;
- **every personalisation rule** in `scoring.js`, `recommend.js` and `personal.js`: age and hormones, stress and sleep, air-conditioning, hard water, helmet/mask friction, skin tone and dark marks, season, and tolerance to actives;
- **learning from check-ins**.

In the app, each reason shows a **Proof** chip that opens the studies. The full list is on the Research page (`/research`).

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
