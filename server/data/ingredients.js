/**
 * GlowCast ingredient knowledge base.
 *
 * Each entry is hand-curated from published dermatology literature and regulatory sources
 * (EU CosIng for INCI names/functions; AAD acne guideline 2024; review articles). Evidence levels
 * are deliberately conservative:
 *   strong   = multiple randomised controlled trials / guideline-endorsed for that use
 *   moderate = some RCTs or consistent clinical data, but small, short or industry-funded
 *   limited  = in-vitro, animal, very small or uncontrolled human data, or expert opinion only
 *
 * concerns: 0-3 strength of the ingredient for each concern (0 = not relevant)
 * irritancy: 0 none … 3 high (typical, concentration-dependent)
 * comedogenic: 0-5 from historical rabbit-ear / human back assays — LIMITED predictive value
 *   for finished products; null = no rating published.
 * pregnancy: 'avoid' | 'caution' | 'generally_ok' | 'unknown'  (always confirm with a clinician)
 * avoidIf: profile flags that make this ingredient a hard exclusion
 * cautionIf: profile flags that reduce the safety score and show a warning
 */

const ST = ['oily', 'dry', 'combination', 'normal', 'sensitive'];

export const INGREDIENTS = [
  // ───────────── Retinoids ─────────────
  {
    id: 'retinol', name: 'Retinol', class: 'retinoid', aliases: ['retinol'], exclude: ['retinyl', 'hydroxypinacolone'],
    functions: ['anti-aging', 'cell turnover'],
    what: 'A vitamin A derivative converted in skin to retinoic acid. Increases cell turnover and collagen signalling.',
    evidence: { level: 'moderate', basis: 'Several RCTs show improvement in fine lines and photoaging at 0.1–1%; weaker than prescription tretinoin. Acne data are limited for OTC retinol.' },
    concerns: { aging: 3, pigmentation: 2, acne: 1, pores: 1, dullness: 2 },
    suits: ['normal', 'oily', 'combination'], irritancy: 2, comedogenic: null,
    pregnancy: 'avoid', avoidIf: ['pregnant', 'isotretinoin'], cautionIf: ['sensitive', 'eczema', 'rosacea', 'low_sleep'],
    photosensitizing: true, time: 'pm',
  },
  {
    id: 'retinal', name: 'Retinaldehyde (Retinal)', class: 'retinoid', aliases: ['retinal ', 'retinaldehyde', 'retinal,'],
    functions: ['anti-aging'], what: 'Vitamin A aldehyde, one conversion step from retinoic acid; faster-acting than retinol.',
    evidence: { level: 'moderate', basis: 'Small RCTs for photoaging; some antibacterial activity against acne bacteria in vitro.' },
    concerns: { aging: 3, pigmentation: 2, acne: 1, dullness: 2 }, suits: ['normal', 'oily', 'combination'], irritancy: 2, comedogenic: null,
    pregnancy: 'avoid', avoidIf: ['pregnant', 'isotretinoin'], cautionIf: ['sensitive', 'eczema', 'rosacea', 'low_sleep'], photosensitizing: true, time: 'pm',
  },
  {
    id: 'hpr', name: 'Hydroxypinacolone Retinoate (Granactive Retinoid)', class: 'retinoid', aliases: ['hydroxypinacolone retinoate', 'granactive retinoid'],
    functions: ['anti-aging'], what: 'A retinoic-acid ester that binds retinoid receptors directly; marketed as gentler than retinol.',
    evidence: { level: 'limited', basis: 'Mostly manufacturer and small uncontrolled studies; few independent RCTs.' },
    concerns: { aging: 2, pigmentation: 1, acne: 1, dullness: 1 }, suits: ['normal', 'oily', 'combination', 'dry'], irritancy: 1, comedogenic: null,
    pregnancy: 'avoid', avoidIf: ['pregnant', 'isotretinoin'], cautionIf: ['sensitive', 'eczema', 'rosacea'], photosensitizing: true, time: 'pm',
  },
  {
    id: 'retinyl_esters', name: 'Retinyl Palmitate / Acetate', class: 'retinoid_weak', aliases: ['retinyl palmitate', 'retinyl acetate', 'retinyl propionate'],
    functions: ['antioxidant'], what: 'Storage forms of vitamin A; must convert several times, so very weak in skin.',
    evidence: { level: 'limited', basis: 'Little clinical evidence of anti-aging benefit at cosmetic levels.' },
    concerns: { aging: 1 }, suits: ST, irritancy: 0, comedogenic: null,
    pregnancy: 'caution', avoidIf: [], cautionIf: ['pregnant'], time: 'pm',
  },
  {
    id: 'bakuchiol', name: 'Bakuchiol', class: 'retinoid_alt', aliases: ['bakuchiol'],
    functions: ['anti-aging', 'antioxidant'], what: 'Plant-derived compound with some retinol-like gene activity; usually better tolerated.',
    evidence: { level: 'limited', basis: 'One small 12-week RCT (n≈44) comparing 0.5% bakuchiol with 0.5% retinol; more data needed.' },
    concerns: { aging: 1, pigmentation: 1 }, suits: ST, irritancy: 0, comedogenic: null,
    pregnancy: 'unknown', avoidIf: [], cautionIf: ['pregnant'], time: 'any',
  },
  // ───────────── Exfoliating acids ─────────────
  {
    id: 'glycolic', name: 'Glycolic Acid (AHA)', class: 'aha', aliases: ['glycolic acid'],
    functions: ['exfoliant'], what: 'Small alpha-hydroxy acid that loosens surface dead cells for smoother, brighter skin.',
    evidence: { level: 'moderate', basis: 'RCTs for photoaging and as peels for pigmentation; effect depends on % and pH.' },
    concerns: { dullness: 3, pigmentation: 2, aging: 2, pores: 1, acne: 1 }, suits: ['normal', 'oily', 'combination'], irritancy: 2, comedogenic: 0,
    pregnancy: 'generally_ok', avoidIf: ['isotretinoin'], cautionIf: ['sensitive', 'eczema', 'rosacea'], photosensitizing: true, time: 'pm',
  },
  {
    id: 'lactic', name: 'Lactic Acid (AHA)', class: 'aha', aliases: ['lactic acid'],
    functions: ['exfoliant', 'humectant'], what: 'Larger AHA that exfoliates more gently and also helps skin hold water.',
    evidence: { level: 'moderate', basis: 'Good data for dry/rough skin (xerosis) at 5–12%; limited for pigmentation.' },
    concerns: { dullness: 2, dehydration: 1, pigmentation: 1, aging: 1 }, suits: ['normal', 'dry', 'combination'], irritancy: 1, comedogenic: 0,
    pregnancy: 'generally_ok', avoidIf: ['isotretinoin'], cautionIf: ['sensitive', 'rosacea', 'eczema'], photosensitizing: true, time: 'pm', lowDoseOk: true,
  },
  {
    id: 'mandelic', name: 'Mandelic Acid (AHA)', class: 'aha', aliases: ['mandelic acid'],
    functions: ['exfoliant'], what: 'Large, slow-penetrating AHA often tolerated by sensitive or darker skin tones.',
    evidence: { level: 'limited', basis: 'Small studies, mostly as peels.' },
    concerns: { dullness: 2, pigmentation: 1, acne: 1 }, suits: ST, irritancy: 1, comedogenic: 0,
    pregnancy: 'generally_ok', avoidIf: ['isotretinoin'], cautionIf: ['rosacea', 'eczema'], photosensitizing: true, time: 'pm',
  },
  {
    id: 'salicylic', name: 'Salicylic Acid (BHA)', class: 'bha', aliases: ['salicylic acid', 'beta hydroxy acid'],
    functions: ['exfoliant', 'keratolytic'], what: 'Oil-soluble acid that exfoliates inside the pore lining; useful for blackheads and congestion.',
    evidence: { level: 'moderate', basis: 'Recommended for acne in the 2024 AAD guideline, with low-to-moderate certainty evidence.' },
    concerns: { acne: 3, pores: 3, dullness: 1 }, suits: ['oily', 'combination', 'normal'], irritancy: 1, comedogenic: 0,
    pregnancy: 'caution', avoidIf: ['isotretinoin', 'aspirin_allergy'], cautionIf: ['dry', 'eczema', 'pregnant'], time: 'any',
    pregnancyNote: 'Leave-on ≤2% is commonly considered low risk, but data are limited; avoid high-strength peels. Confirm with your clinician.',
  },
  {
    id: 'pha', name: 'Gluconolactone / Lactobionic Acid (PHA)', class: 'pha', aliases: ['gluconolactone', 'lactobionic acid'],
    functions: ['exfoliant', 'humectant'], what: 'Very gentle polyhydroxy acids with large molecules; mild exfoliation with hydration.',
    evidence: { level: 'limited', basis: 'Small studies; mostly manufacturer data.' },
    concerns: { dullness: 1, dehydration: 1 }, suits: ST, irritancy: 0, comedogenic: 0,
    pregnancy: 'generally_ok', avoidIf: [], cautionIf: [], time: 'any',
  },
  // ───────────── Acne / redness actives ─────────────
  {
    id: 'bpo', name: 'Benzoyl Peroxide', class: 'bpo', aliases: ['benzoyl peroxide'],
    functions: ['antibacterial'], what: 'Kills acne-causing bacteria and does not create antibiotic resistance. Can bleach fabric.',
    evidence: { level: 'strong', basis: 'Strongly recommended in the 2024 AAD acne guideline; many RCTs.' },
    concerns: { acne: 3 }, suits: ['oily', 'combination', 'normal'], irritancy: 2, comedogenic: 0,
    pregnancy: 'generally_ok', avoidIf: ['isotretinoin'], cautionIf: ['sensitive', 'dry', 'eczema', 'rosacea'], time: 'any',
  },
  {
    id: 'azelaic', name: 'Azelaic Acid', class: 'azelaic', aliases: ['azelaic acid', 'potassium azeloyl diglycinate'],
    functions: ['anti-inflammatory', 'brightening'], what: 'Calms redness, reduces acne bacteria and inhibits pigment production.',
    evidence: { level: 'moderate', basis: 'Strong for 15–20% prescription forms (acne, rosacea, melasma); cosmetic 10% has less direct data.' },
    concerns: { acne: 2, redness: 3, pigmentation: 2 }, suits: ST, irritancy: 1, comedogenic: 0,
    pregnancy: 'generally_ok', avoidIf: [], cautionIf: [], time: 'any',
  },
  {
    id: 'sulfur', name: 'Sulfur', class: 'sulfur', aliases: ['sulfur', 'sulphur'], exclude: ['sulfate', 'sulphate', 'sulfonate', 'sulfosuccinate'],
    functions: ['antibacterial', 'keratolytic'], what: 'Old-school acne ingredient that dries out blemishes.',
    evidence: { level: 'limited', basis: 'Mostly older studies and combination products.' },
    concerns: { acne: 2 }, suits: ['oily'], irritancy: 1, comedogenic: null,
    pregnancy: 'generally_ok', avoidIf: [], cautionIf: ['dry'], time: 'pm',
  },
  {
    id: 'tea_tree', name: 'Tea Tree Oil', class: 'essential_oil', aliases: ['melaleuca alternifolia', 'tea tree'],
    functions: ['antibacterial', 'fragrance'], what: 'Essential oil with antimicrobial activity; a known contact allergen, especially when oxidised.',
    evidence: { level: 'limited', basis: 'Small trials at 5% for mild acne; allergy risk documented.' },
    concerns: { acne: 1 }, suits: ['oily'], irritancy: 2, comedogenic: null, flags: ['essential_oil', 'allergen'],
    pregnancy: 'unknown', avoidIf: [], cautionIf: ['sensitive', 'eczema', 'rosacea'], time: 'any',
  },
  {
    id: 'zinc_pca', name: 'Zinc PCA / Zinc Gluconate', class: 'zinc', aliases: ['zinc pca', 'zinc gluconate', 'zinc sulfate'],
    functions: ['sebum control'], what: 'Zinc salts that may modestly reduce oiliness.',
    evidence: { level: 'limited', basis: 'Small studies on sebum; oral zinc has more acne data than topical.' },
    concerns: { acne: 1, pores: 1 }, suits: ['oily', 'combination'], irritancy: 0, comedogenic: 0,
    pregnancy: 'generally_ok', avoidIf: [], cautionIf: [], time: 'any',
  },
  // ───────────── Multi-taskers / brighteners ─────────────
  {
    id: 'niacinamide', name: 'Niacinamide (Vitamin B3)', class: 'niacinamide', aliases: ['niacinamide', 'nicotinamide'],
    functions: ['barrier support', 'brightening', 'sebum control', 'antioxidant'],
    what: 'Supports ceramide production, reduces redness and oil, and slows pigment transfer.',
    evidence: { level: 'moderate', basis: 'Several RCTs at 2–5% for hyperpigmentation, barrier and acne; 10%+ is not proven better and may irritate some people.' },
    concerns: { acne: 2, pigmentation: 2, redness: 2, pores: 2, aging: 1, dullness: 2, dehydration: 1 }, suits: ST, irritancy: 0, comedogenic: 0,
    pregnancy: 'generally_ok', avoidIf: [], cautionIf: [], antioxidant: true, time: 'any',
  },
  {
    id: 'ascorbic', name: 'L-Ascorbic Acid (Vitamin C)', class: 'vitamin_c', aliases: ['ascorbic acid'], exclude: ['ascorbyl', 'ethyl ascorbic', 'ascorbic acid polypeptide'],
    functions: ['antioxidant', 'brightening'], what: 'The pure, most studied form of vitamin C; neutralises UV- and pollution-generated free radicals and supports collagen.',
    evidence: { level: 'moderate', basis: 'RCTs for photoaging at 10–20% (low pH); antioxidant protection under sunscreen is well established in lab studies.' },
    concerns: { pigmentation: 2, dullness: 3, aging: 2 }, suits: ['normal', 'oily', 'combination', 'dry'], irritancy: 2, comedogenic: 0,
    pregnancy: 'generally_ok', avoidIf: [], cautionIf: ['sensitive', 'rosacea'], antioxidant: true, time: 'am',
  },
  {
    id: 'vitc_derivative', name: 'Vitamin C Derivatives', class: 'vitamin_c', aliases: ['ascorbyl glucoside', 'ethyl ascorbic acid', '3-o-ethyl ascorbic', 'sodium ascorbyl phosphate', 'magnesium ascorbyl phosphate', 'ascorbyl tetraisopalmitate', 'tetrahexyldecyl ascorbate', 'ascorbyl palmitate'],
    functions: ['antioxidant', 'brightening'], what: 'More stable, gentler forms of vitamin C. Conversion to active vitamin C in skin varies.',
    evidence: { level: 'limited', basis: 'Fewer and smaller studies than L-ascorbic acid; sodium ascorbyl phosphate has small acne studies.' },
    concerns: { pigmentation: 1, dullness: 2, aging: 1 }, suits: ST, irritancy: 0, comedogenic: 0,
    pregnancy: 'generally_ok', avoidIf: [], cautionIf: [], antioxidant: true, time: 'any',
  },
  {
    id: 'alpha_arbutin', name: 'Alpha Arbutin', class: 'brightener', aliases: ['alpha-arbutin', 'alpha arbutin', 'arbutin'],
    functions: ['brightening'], what: 'Inhibits tyrosinase (the enzyme that makes pigment).',
    evidence: { level: 'limited', basis: 'Mostly in-vitro and small human studies.' },
    concerns: { pigmentation: 2 }, suits: ST, irritancy: 0, comedogenic: 0,
    pregnancy: 'unknown', avoidIf: [], cautionIf: ['pregnant'], time: 'any',
  },
  {
    id: 'tranexamic', name: 'Tranexamic Acid', class: 'brightener', aliases: ['tranexamic acid'],
    functions: ['brightening'], what: 'Reduces pigment signalling; used for melasma.',
    evidence: { level: 'moderate', basis: 'RCTs for melasma, mostly oral/injected; topical evidence is smaller but positive.' },
    concerns: { pigmentation: 2, redness: 1 }, suits: ST, irritancy: 0, comedogenic: 0,
    pregnancy: 'unknown', avoidIf: [], cautionIf: ['pregnant'], time: 'any',
  },
  {
    id: 'kojic', name: 'Kojic Acid', class: 'brightener', aliases: ['kojic acid'],
    functions: ['brightening'], what: 'Fungal-derived tyrosinase inhibitor.',
    evidence: { level: 'limited', basis: 'Small studies; can cause contact dermatitis.' },
    concerns: { pigmentation: 2 }, suits: ['normal', 'oily', 'combination'], irritancy: 1, comedogenic: null,
    pregnancy: 'unknown', avoidIf: [], cautionIf: ['sensitive', 'pregnant'], time: 'any',
  },
  {
    id: 'licorice', name: 'Licorice Root Extract', class: 'brightener', aliases: ['glycyrrhiza glabra', 'dipotassium glycyrrhizate', 'glycyrrhetinic'],
    functions: ['soothing', 'brightening'], what: 'Contains glabridin and glycyrrhizinates that calm skin and may lighten spots.',
    evidence: { level: 'limited', basis: 'Small studies and in-vitro data.' },
    concerns: { pigmentation: 1, redness: 1 }, suits: ST, irritancy: 0, comedogenic: null,
    pregnancy: 'unknown', avoidIf: [], cautionIf: [], time: 'any',
  },
  {
    id: 'hydroquinone', name: 'Hydroquinone', class: 'brightener_rx', aliases: ['hydroquinone'],
    functions: ['brightening'], what: 'Potent pigment inhibitor; prescription-only in many countries and banned in EU cosmetics.',
    evidence: { level: 'strong', basis: 'Long-standing RCT evidence for melasma; risk of ochronosis with long misuse.' },
    concerns: { pigmentation: 3 }, suits: ['normal', 'oily', 'combination'], irritancy: 2, comedogenic: null,
    pregnancy: 'avoid', avoidIf: ['pregnant'], cautionIf: ['sensitive'], time: 'pm',
  },
  {
    id: 'caffeine', name: 'Caffeine', class: 'caffeine', aliases: ['caffeine'],
    functions: ['de-puffing', 'antioxidant'], what: 'Constricts blood vessels temporarily; may reduce under-eye puffiness.',
    evidence: { level: 'limited', basis: 'Small studies; effect on true dark circles (pigment or hollowness) is minimal.' },
    concerns: { dark_circles: 2 }, suits: ST, irritancy: 0, comedogenic: null,
    pregnancy: 'generally_ok', avoidIf: [], cautionIf: [], antioxidant: true, time: 'any',
  },
  {
    id: 'peptides', name: 'Peptides', class: 'peptide', aliases: ['palmitoyl pentapeptide', 'palmitoyl tripeptide', 'palmitoyl tetrapeptide', 'acetyl hexapeptide', 'copper tripeptide', 'oligopeptide', 'hexapeptide', 'tripeptide', 'tetrapeptide', 'dipeptide'],
    functions: ['anti-aging'], what: 'Short protein fragments marketed to signal collagen repair.',
    evidence: { level: 'limited', basis: 'Mostly small, industry-funded studies.' },
    concerns: { aging: 1, dark_circles: 1 }, suits: ST, irritancy: 0, comedogenic: null,
    pregnancy: 'generally_ok', avoidIf: [], cautionIf: [], time: 'any',
  },
  // ───────────── Antioxidants ─────────────
  {
    id: 'tocopherol', name: 'Vitamin E (Tocopherol)', class: 'antioxidant', aliases: ['tocopherol', 'tocopheryl acetate'],
    functions: ['antioxidant', 'emollient'], what: 'Lipid antioxidant; works best paired with vitamin C and ferulic acid.',
    evidence: { level: 'limited', basis: 'Alone, limited clinical data; with vitamin C + ferulic acid, moderate lab evidence of photoprotection.' },
    concerns: { aging: 1, dehydration: 1 }, suits: ['dry', 'normal', 'combination'], irritancy: 0, comedogenic: 2,
    pregnancy: 'generally_ok', avoidIf: [], cautionIf: [], antioxidant: true, time: 'any', minor: true,
  },
  {
    id: 'ferulic', name: 'Ferulic Acid', class: 'antioxidant', aliases: ['ferulic acid'],
    functions: ['antioxidant'], what: 'Plant antioxidant that stabilises vitamins C and E and boosts their photoprotection.',
    evidence: { level: 'moderate', basis: 'Lab and small human studies of the C+E+ferulic combination.' },
    concerns: { aging: 1, dullness: 1 }, suits: ST, irritancy: 0, comedogenic: null,
    pregnancy: 'generally_ok', avoidIf: [], cautionIf: [], antioxidant: true, time: 'am',
  },
  {
    id: 'green_tea', name: 'Green Tea / EGCG', class: 'antioxidant', aliases: ['camellia sinensis leaf extract', 'epigallocatechin', 'camellia sinensis'],
    functions: ['antioxidant', 'soothing'], what: 'Polyphenol antioxidants with anti-inflammatory activity.',
    evidence: { level: 'limited', basis: 'Small human studies; mostly lab data.' },
    concerns: { redness: 1, aging: 1, acne: 1 }, suits: ST, irritancy: 0, comedogenic: null,
    pregnancy: 'generally_ok', avoidIf: [], cautionIf: [], antioxidant: true, time: 'any',
  },
  {
    id: 'resveratrol', name: 'Resveratrol', class: 'antioxidant', aliases: ['resveratrol'],
    functions: ['antioxidant'], what: 'Polyphenol antioxidant.', evidence: { level: 'limited', basis: 'Lab and very small human studies.' },
    concerns: { aging: 1 }, suits: ST, irritancy: 0, comedogenic: null, pregnancy: 'unknown', avoidIf: [], cautionIf: [], antioxidant: true, time: 'pm',
  },
  // ───────────── Hydrators & barrier ─────────────
  {
    id: 'hyaluronic', name: 'Hyaluronic Acid / Sodium Hyaluronate', class: 'humectant', aliases: ['sodium hyaluronate', 'hyaluronic acid', 'hydrolyzed hyaluronic', 'sodium acetylated hyaluronate'],
    functions: ['humectant'], what: 'Water-binding humectant that plumps the surface layer of skin.',
    evidence: { level: 'moderate', basis: 'Consistent short-term hydration data; long-term anti-aging claims for topical use are limited.' },
    concerns: { dehydration: 3, aging: 1 }, suits: ST, irritancy: 0, comedogenic: 0,
    pregnancy: 'generally_ok', avoidIf: [], cautionIf: [], humectant: true, time: 'any',
    envNote: 'In very dry air (dew point below ~5°C) always seal it in with a moisturiser.',
  },
  {
    id: 'glycerin', name: 'Glycerin', class: 'humectant', aliases: ['glycerin', 'glycerine', 'glycerol'], exclude: ['glyceryl', 'triglyceride', 'polyglycer'],
    functions: ['humectant'], what: 'One of the most effective and best-studied humectants.',
    evidence: { level: 'strong', basis: 'Many clinical studies for hydration and barrier function.' },
    concerns: { dehydration: 2 }, suits: ST, irritancy: 0, comedogenic: 0,
    pregnancy: 'generally_ok', avoidIf: [], cautionIf: [], humectant: true, time: 'any', minor: true,
  },
  {
    id: 'urea', name: 'Urea', class: 'humectant', aliases: ['urea'], exclude: ['imidazolidinyl urea', 'diazolidinyl urea'],
    functions: ['humectant', 'keratolytic'], what: 'Natural moisturising factor; softens rough, very dry skin.',
    evidence: { level: 'strong', basis: 'Many RCTs for dry skin and eczema at 5–10%+.' },
    concerns: { dehydration: 3 }, suits: ['dry', 'normal', 'combination'], irritancy: 1, comedogenic: 0,
    pregnancy: 'generally_ok', avoidIf: [], cautionIf: [], humectant: true, time: 'any',
  },
  {
    id: 'panthenol', name: 'Panthenol (Pro-Vitamin B5)', class: 'soothing', aliases: ['panthenol', 'dexpanthenol'],
    functions: ['humectant', 'soothing', 'barrier support'], what: 'Hydrates and supports barrier repair; well tolerated.',
    evidence: { level: 'moderate', basis: 'Clinical studies for barrier repair and irritation.' },
    concerns: { dehydration: 2, redness: 1 }, suits: ST, irritancy: 0, comedogenic: 0,
    pregnancy: 'generally_ok', avoidIf: [], cautionIf: [], humectant: true, barrier: true, time: 'any',
  },
  {
    id: 'ceramides', name: 'Ceramides', class: 'barrier', aliases: ['ceramide np', 'ceramide ap', 'ceramide eop', 'ceramide ns', 'ceramide 1', 'ceramide 3', 'ceramide 6', 'ceramide'],
    functions: ['barrier support'], what: 'Skin-identical lipids that help rebuild the moisture barrier.',
    evidence: { level: 'moderate', basis: 'Clinical data for eczema and dry skin, especially with cholesterol and fatty acids.' },
    concerns: { dehydration: 3, redness: 1 }, suits: ST, irritancy: 0, comedogenic: 0,
    pregnancy: 'generally_ok', avoidIf: [], cautionIf: [], barrier: true, time: 'any',
  },
  {
    id: 'cholesterol', name: 'Cholesterol', class: 'barrier', aliases: ['cholesterol'], functions: ['barrier support'],
    what: 'Barrier lipid that works with ceramides and fatty acids.', evidence: { level: 'moderate', basis: 'Barrier repair studies of physiological lipid mixtures.' },
    concerns: { dehydration: 1 }, suits: ST, irritancy: 0, comedogenic: 0, pregnancy: 'generally_ok', avoidIf: [], cautionIf: [], barrier: true, time: 'any', minor: true,
  },
  {
    id: 'squalane', name: 'Squalane', class: 'emollient', aliases: ['squalane'],
    functions: ['emollient'], what: 'Stable, lightweight emollient that mimics a component of skin oil.',
    evidence: { level: 'limited', basis: 'Good tolerability; few controlled efficacy trials.' },
    concerns: { dehydration: 1 }, suits: ST, irritancy: 0, comedogenic: 1,
    pregnancy: 'generally_ok', avoidIf: [], cautionIf: [], emollient: true, time: 'any',
  },
  {
    id: 'petrolatum', name: 'Petrolatum', class: 'occlusive', aliases: ['petrolatum', 'paraffinum liquidum', 'mineral oil', 'paraffin'],
    functions: ['occlusive'], what: 'The most effective occlusive: reduces water loss by up to ~98%. Non-allergenic.',
    evidence: { level: 'strong', basis: 'Decades of barrier and wound-healing data.' },
    concerns: { dehydration: 3, redness: 1 }, suits: ['dry', 'normal', 'sensitive'], irritancy: 0, comedogenic: 0,
    pregnancy: 'generally_ok', avoidIf: [], cautionIf: [], occlusive: true, heavy: true, time: 'any',
  },
  {
    id: 'dimethicone', name: 'Dimethicone (Silicone)', class: 'occlusive', aliases: ['dimethicone', 'cyclopentasiloxane', 'cyclohexasiloxane', 'trisiloxane'],
    functions: ['occlusive', 'skin feel'], what: 'Breathable silicone film that reduces water loss and gives a smooth finish.',
    evidence: { level: 'moderate', basis: 'Established skin protectant (FDA monograph) for barrier protection.' },
    concerns: { dehydration: 1 }, suits: ST, irritancy: 0, comedogenic: 1,
    pregnancy: 'generally_ok', avoidIf: [], cautionIf: [], occlusive: true, time: 'any', minor: true,
  },
  {
    id: 'shea', name: 'Shea Butter', class: 'emollient', aliases: ['butyrospermum parkii', 'shea butter'],
    functions: ['emollient', 'occlusive'], what: 'Rich plant butter for dry skin.', evidence: { level: 'limited', basis: 'Small studies.' },
    concerns: { dehydration: 2 }, suits: ['dry', 'normal'], irritancy: 0, comedogenic: 0, pregnancy: 'generally_ok', avoidIf: [], cautionIf: [], heavy: true, time: 'any',
  },
  {
    id: 'centella', name: 'Centella Asiatica (Cica)', class: 'soothing', aliases: ['centella asiatica', 'madecassoside', 'asiaticoside', 'madecassic acid', 'asiatic acid'],
    functions: ['soothing'], what: 'Plant extract that may calm irritation and support wound healing.',
    evidence: { level: 'limited', basis: 'Wound-healing and small cosmetic studies.' },
    concerns: { redness: 2 }, suits: ST, irritancy: 0, comedogenic: null, pregnancy: 'generally_ok', avoidIf: [], cautionIf: [], time: 'any',
  },
  {
    id: 'allantoin', name: 'Allantoin', class: 'soothing', aliases: ['allantoin'], functions: ['soothing'],
    what: 'Soothing skin protectant.', evidence: { level: 'limited', basis: 'Approved skin protectant; limited modern trials.' },
    concerns: { redness: 1 }, suits: ST, irritancy: 0, comedogenic: 0, pregnancy: 'generally_ok', avoidIf: [], cautionIf: [], time: 'any', minor: true,
  },
  {
    id: 'oat', name: 'Colloidal Oatmeal', class: 'soothing', aliases: ['avena sativa', 'colloidal oatmeal'], functions: ['soothing', 'barrier support'],
    what: 'Anti-itch, anti-inflammatory oat preparation.', evidence: { level: 'moderate', basis: 'RCTs in eczema / itchy dry skin.' },
    concerns: { redness: 2, dehydration: 1 }, suits: ST, irritancy: 0, comedogenic: null, pregnancy: 'generally_ok', avoidIf: [], cautionIf: [], time: 'any',
  },
  {
    id: 'bisabolol', name: 'Bisabolol', class: 'soothing', aliases: ['bisabolol'], functions: ['soothing'],
    what: 'Chamomile-derived calming ingredient.', evidence: { level: 'limited', basis: 'Small studies.' },
    concerns: { redness: 1 }, suits: ST, irritancy: 0, comedogenic: null, pregnancy: 'generally_ok', avoidIf: [], cautionIf: [], time: 'any', minor: true,
  },
  // ───────────── UV filters ─────────────
  { id: 'zinc_oxide', name: 'Zinc Oxide', class: 'uv_filter', uv: 'broad', aliases: ['zinc oxide'], functions: ['UV filter (mineral)'],
    what: 'Mineral filter covering UVB and UVA (including long UVA); well tolerated.', evidence: { level: 'strong', basis: 'Approved UV filter; broad-spectrum protection measured by SPF/UVA testing.' },
    concerns: { aging: 2, pigmentation: 2, redness: 1 }, suits: ST, irritancy: 0, comedogenic: 0, pregnancy: 'generally_ok', avoidIf: [], cautionIf: [], time: 'am' },
  { id: 'titanium_dioxide', name: 'Titanium Dioxide', class: 'uv_filter', uv: 'uvb', aliases: ['titanium dioxide', 'ci 77891'], functions: ['UV filter (mineral)'],
    what: 'Mineral filter strongest for UVB and short UVA.', evidence: { level: 'strong', basis: 'Approved UV filter.' },
    concerns: { aging: 1, pigmentation: 1 }, suits: ST, irritancy: 0, comedogenic: 0, pregnancy: 'generally_ok', avoidIf: [], cautionIf: [], time: 'am' },
  { id: 'avobenzone', name: 'Avobenzone', class: 'uv_filter', uv: 'uva', aliases: ['avobenzone', 'butyl methoxydibenzoylmethane'], functions: ['UV filter (UVA)'],
    what: 'Main UVA filter in US sunscreens; needs stabilisers (e.g. octocrylene).', evidence: { level: 'strong', basis: 'Approved UV filter.' },
    concerns: { aging: 1, pigmentation: 1 }, suits: ST, irritancy: 1, comedogenic: null, pregnancy: 'generally_ok', avoidIf: [], cautionIf: [], time: 'am' },
  { id: 'modern_uva', name: 'Modern broad-spectrum filters (Tinosorb / Uvinul / Mexoryl)', class: 'uv_filter', uv: 'broad',
    aliases: ['bis-ethylhexyloxyphenol methoxyphenyl triazine', 'methylene bis-benzotriazolyl tetramethylbutylphenol', 'diethylamino hydroxybenzoyl hexyl benzoate', 'terephthalylidene dicamphor sulfonic acid', 'drometrizole trisiloxane', 'methoxypropylamino cyclohexenylideneethoxyethylcyanoacetate', 'phenylene bis-diphenyltriazine', 'ethylhexyl triazone', 'diethylhexyl butamido triazone', 'tris-biphenyl triazine'],
    functions: ['UV filter'], what: 'Photostable newer-generation filters (mostly EU/Asia approved) giving strong, stable UVA/UVB protection.',
    evidence: { level: 'strong', basis: 'Approved UV filters with standardised SPF/UVA-PF testing.' },
    concerns: { aging: 2, pigmentation: 2 }, suits: ST, irritancy: 0, comedogenic: null, pregnancy: 'generally_ok', avoidIf: [], cautionIf: [], time: 'am' },
  { id: 'uvb_organic', name: 'UVB filters (Homosalate / Octisalate / Octocrylene / Octinoxate)', class: 'uv_filter', uv: 'uvb',
    aliases: ['homosalate', 'octisalate', 'ethylhexyl salicylate', 'octocrylene', 'octinoxate', 'ethylhexyl methoxycinnamate', 'phenylbenzimidazole sulfonic acid', 'ensulizole', 'isoamyl p-methoxycinnamate'],
    functions: ['UV filter (UVB)'], what: 'Common organic UVB filters.',
    evidence: { level: 'strong', basis: 'Approved UV filters. Some (octocrylene, homosalate) are under regulatory review for concentration limits; occasional contact allergy.' },
    concerns: { aging: 1 }, suits: ST, irritancy: 1, comedogenic: null, pregnancy: 'generally_ok', avoidIf: [], cautionIf: [], time: 'am' },
  { id: 'oxybenzone', name: 'Oxybenzone (Benzophenone-3)', class: 'uv_filter', uv: 'uvb', aliases: ['oxybenzone', 'benzophenone-3'],
    functions: ['UV filter'], what: 'Older filter; among the more common causes of sunscreen contact/photoallergy and absorbed through skin.',
    evidence: { level: 'strong', basis: 'Effective filter; FDA has requested more safety data; restricted to 2.2% (face) in the EU.' },
    concerns: { aging: 1 }, suits: ['normal', 'oily', 'combination'], irritancy: 1, comedogenic: null, flags: ['allergen'],
    pregnancy: 'caution', avoidIf: [], cautionIf: ['sensitive', 'eczema', 'pregnant'], time: 'am',
    pregnancyNote: 'Systemic absorption is documented; many clinicians suggest mineral filters during pregnancy as a precaution (limited data).' },
  // ───────────── Watch-outs ─────────────
  { id: 'fragrance', name: 'Fragrance (Parfum)', class: 'fragrance', aliases: ['parfum', 'fragrance', 'aroma'], exclude: ['fragrance-free', 'fragrance free'],
    functions: ['scent'], what: 'Undisclosed scent mixture; the leading cause of cosmetic contact allergy.',
    evidence: { level: 'strong', basis: 'Fragrance allergy is well documented in patch-test studies (~1–4% of the general population).' },
    concerns: {}, suits: ['normal', 'oily'], irritancy: 2, comedogenic: null, flags: ['fragrance', 'allergen'],
    pregnancy: 'generally_ok', avoidIf: ['fragrance_free'], cautionIf: ['sensitive', 'eczema', 'rosacea'], time: 'any', negative: true },
  { id: 'eu_allergens', name: 'Labelled fragrance allergens (linalool, limonene, citronellol, geraniol…)', class: 'fragrance',
    aliases: ['linalool', 'limonene', 'citronellol', 'geraniol', 'eugenol', 'cinnamal', 'coumarin', 'citral', 'hexyl cinnamal', 'benzyl salicylate', 'benzyl benzoate', 'farnesol', 'isoeugenol', 'hydroxycitronellal', 'amyl cinnamal', 'alpha-isomethyl ionone', 'butylphenyl methylpropional'],
    functions: ['scent'], what: 'Fragrance components that EU law requires to be named because they are known contact allergens.',
    evidence: { level: 'strong', basis: 'EU Regulation 1223/2009 Annex III allergens.' },
    concerns: {}, suits: ['normal', 'oily'], irritancy: 1, comedogenic: null, flags: ['fragrance', 'allergen'],
    pregnancy: 'generally_ok', avoidIf: ['fragrance_free'], cautionIf: ['sensitive', 'eczema', 'rosacea'], time: 'any', negative: true },
  { id: 'essential_oils', name: 'Essential oils (citrus, lavender, peppermint…)', class: 'essential_oil',
    aliases: ['lavandula angustifolia oil', 'citrus aurantium', 'citrus limon', 'citrus sinensis', 'citrus bergamia', 'mentha piperita oil', 'eucalyptus globulus', 'rosmarinus officinalis leaf oil', 'cananga odorata'],
    functions: ['scent'], what: 'Concentrated plant oils that can irritate or sensitise; citrus oils can be phototoxic.',
    evidence: { level: 'moderate', basis: 'Patch-test and case data on sensitisation.' },
    concerns: {}, suits: ['normal', 'oily'], irritancy: 2, comedogenic: null, flags: ['fragrance', 'essential_oil', 'allergen'],
    pregnancy: 'caution', avoidIf: ['fragrance_free'], cautionIf: ['sensitive', 'eczema', 'rosacea', 'pregnant'], time: 'any', negative: true },
  { id: 'alcohol_denat', name: 'Denatured Alcohol (high on the list)', class: 'drying_alcohol', aliases: ['alcohol denat', 'sd alcohol', 'ethanol', 'alcool denat', 'isopropyl alcohol'], exclude: ['benzyl alcohol', 'cetyl', 'stearyl', 'cetearyl', 'behenyl', 'myristyl alcohol', 'lauryl alcohol', 'lanolin alcohol'],
    functions: ['solvent', 'texture'], what: 'Gives a quick-dry feel; in large amounts may dry or sting sensitive and dry skin.',
    evidence: { level: 'limited', basis: 'Irritation depends heavily on concentration and formula; data mostly from experimental studies.' },
    concerns: {}, suits: ['oily'], irritancy: 1, comedogenic: null, flags: ['drying_alcohol'],
    pregnancy: 'generally_ok', avoidIf: [], cautionIf: ['dry', 'sensitive', 'eczema', 'rosacea'], time: 'any', negative: true, positionSensitive: true },
  { id: 'sls', name: 'Sodium Lauryl Sulfate', class: 'harsh_surfactant', aliases: ['sodium lauryl sulfate'],
    functions: ['cleansing'], what: 'Strong surfactant used as a model skin irritant in research.',
    evidence: { level: 'strong', basis: 'Standard irritant in barrier-damage studies.' },
    concerns: {}, suits: ['oily'], irritancy: 2, comedogenic: 5, pregnancy: 'generally_ok', avoidIf: [], cautionIf: ['dry', 'sensitive', 'eczema', 'rosacea'], time: 'any', negative: true },
  { id: 'menthol', name: 'Menthol / Witch Hazel', class: 'irritant', aliases: ['menthol', 'hamamelis virginiana', 'witch hazel', 'camphor'],
    functions: ['cooling', 'astringent'], what: 'Cooling or astringent ingredients that can sting reactive skin.',
    evidence: { level: 'limited', basis: 'Rosacea trigger lists from the National Rosacea Society and case reports.' },
    concerns: {}, suits: ['oily'], irritancy: 1, comedogenic: null, pregnancy: 'generally_ok', avoidIf: [], cautionIf: ['sensitive', 'rosacea', 'eczema'], time: 'any', negative: true },
  { id: 'comedogenic_esters', name: 'High-comedogenic esters & oils', class: 'comedogenic',
    aliases: ['isopropyl myristate', 'isopropyl palmitate', 'myristyl myristate', 'isopropyl isostearate', 'cocos nucifera oil', 'coconut oil', 'theobroma cacao seed butter', 'acetylated lanolin', 'laureth-4', 'triticum vulgare germ oil', 'ethylhexyl palmitate', 'isocetyl stearate'],
    functions: ['emollient'], what: 'Emollients that scored high in old comedogenicity assays.',
    evidence: { level: 'limited', basis: 'Rabbit-ear/human back assays from the 1980s; poor predictors for finished products, but a reasonable caution for acne-prone skin.' },
    concerns: {}, suits: ['dry'], irritancy: 0, comedogenic: 4, pregnancy: 'generally_ok', avoidIf: [], cautionIf: ['acne_prone'], time: 'any', negative: true },
  { id: 'formaldehyde_releasers', name: 'Formaldehyde-releasing preservatives', class: 'preservative_allergen',
    aliases: ['dmdm hydantoin', 'imidazolidinyl urea', 'diazolidinyl urea', 'quaternium-15', 'bronopol', '2-bromo-2-nitropropane-1,3-diol', 'methylisothiazolinone', 'methylchloroisothiazolinone'],
    functions: ['preservative'], what: 'Preservatives with notable contact-allergy rates (MI/MCI were restricted in EU leave-on products).',
    evidence: { level: 'strong', basis: 'Patch-test surveillance data.' },
    concerns: {}, suits: ['normal'], irritancy: 1, comedogenic: null, flags: ['allergen'], pregnancy: 'generally_ok', avoidIf: [], cautionIf: ['sensitive', 'eczema'], time: 'any', negative: true },
  // Animal-derived markers (vegan heuristic, not a certification)
  { id: 'animal_derived', name: 'Possibly animal-derived ingredients', class: 'animal', aliases: ['lanolin', 'cera alba', 'beeswax', 'carmine', 'ci 75470', 'snail secretion filtrate', 'mel ', 'honey', 'collagen', 'keratin', 'elastin', 'lactis proteinum', 'milk protein', 'squalene', 'propolis', 'royal jelly', 'guanine', 'tallow'],
    exclude: ['squalane', 'lanolin alcohol-free'], functions: ['various'], what: 'Ingredients usually or sometimes sourced from animals.',
    evidence: { level: 'limited', basis: 'Name-based heuristic; source can be plant or synthetic — confirm with the brand.' },
    concerns: {}, suits: ST, irritancy: 0, comedogenic: null, flags: ['animal_derived'], pregnancy: 'generally_ok', avoidIf: [], cautionIf: [], time: 'any', negative: true, informational: true },
];

/**
 * Known interaction rules. `a`/`b` refer to ingredient classes (or ids prefixed with "id:").
 * severity: high | medium | low
 */
export const CONFLICTS = [
  { a: 'retinoid', b: 'aha', severity: 'high', advice: 'Use on different nights (rotation). Layering both increases irritation and barrier damage.', evidence: 'moderate', basis: 'Expert consensus and irritation studies.' },
  { a: 'retinoid', b: 'bha', severity: 'high', advice: 'Use on different nights, or BHA in the morning and retinoid at night if your skin tolerates both.', evidence: 'moderate', basis: 'Expert consensus.' },
  { a: 'retinoid', b: 'bpo', severity: 'medium', advice: 'Benzoyl peroxide can oxidise some retinoids (notably tretinoin) — apply BPO in the morning and the retinoid at night.', evidence: 'moderate', basis: 'Lab studies of tretinoin degradation; adapalene is stable.' },
  { a: 'aha', b: 'bha', severity: 'medium', advice: 'Combining acids raises irritation. Pick one per session unless the product is formulated as a combination.', evidence: 'limited', basis: 'Expert opinion.' },
  { a: 'vitamin_c', b: 'aha', severity: 'medium', advice: 'Both are low-pH; layering can sting. Use vitamin C in the morning and acids at night.', evidence: 'limited', basis: 'Expert opinion.' },
  { a: 'vitamin_c', b: 'bha', severity: 'low', advice: 'May sting together; separate into AM (vitamin C) and PM (BHA).', evidence: 'limited', basis: 'Expert opinion.' },
  { a: 'vitamin_c', b: 'bpo', severity: 'medium', advice: 'Benzoyl peroxide oxidises vitamin C; use at different times of day.', evidence: 'limited', basis: 'Chemistry rationale.' },
  { a: 'vitamin_c', b: 'niacinamide', severity: 'low', advice: 'Mostly a myth at normal strengths. With high-strength L-ascorbic acid plus 10%+ niacinamide some people flush — if so, separate AM/PM.', evidence: 'limited', basis: 'Old in-vitro data on nicotinic acid formation; modern formulas are generally compatible.' },
  { a: 'retinoid', b: 'retinoid', severity: 'medium', advice: 'Using two retinoid products at once adds irritation without clear extra benefit.', evidence: 'limited', basis: 'Expert opinion.' },
  { a: 'bpo', b: 'id:hydroquinone', severity: 'medium', advice: 'Can cause temporary skin staining; separate.', evidence: 'limited', basis: 'Case reports.' },
];

export default INGREDIENTS;
