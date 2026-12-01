# Global catalogue (US, UK, Canada, Australia)

Run from an empty work folder, in this order (Python 3 + `requests`):

1. `python sitemaps.py '<json of brand: sitemap url>' sm.json` — product URLs from each brand's public sitemap (see `picks.py` for the brands used).
2. `python picks.py` — resolves the chosen products to page URLs (`sfcc_picks.json`).
3. `python fetchall.py`-style fetch with `page.py` → `sfcc.json` (+ an `html/` cache), and `python shopify.py '<json>' shop.json` for Shopify brands.
4. `python gbuild.py` → `global_products.json` (names, categories, key actives / INCI, claims, US prices, markets).
5. `python to_local.py` → `to_local.json` (The Ordinary UK/CA/AU prices) and `python local_sun.py local_sun.json` (country-specific sunscreens).
6. `python merge.py ../../data/products.json global_products.json to_local.json local_sun.json` — writes the combined catalogue.

Rules (also in DATA_SOURCES.md): brand websites only, no bot-check bypassing, regular (not sale) prices, US drug-facts / Canadian medicinal-ingredient actives stored as key actives, sunscreens listed only in the country whose site sells them.
