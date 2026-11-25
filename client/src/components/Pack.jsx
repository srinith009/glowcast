/**
 * Product card art. When we have a product photo it is shown on a white square with the category and
 * headline chips. Otherwise a flat, drawn package (tube, dropper, jar or pump) on a category colour block
 * is shown instead: a generic illustration, not a picture of the real packaging.
 */
export const CAT = {
  cleanser: { label: 'Cleanser', color: '#74b9ff' },
  first_cleanser: { label: 'Makeup remover', color: '#c4a1ff' },
  serum: { label: 'Serum', color: '#ffd23f' },
  eye: { label: 'Eye care', color: '#ff8fab' },
  moisturizer: { label: 'Moisturiser', color: '#3ddc97' },
  sunscreen: { label: 'Sunscreen', color: '#ff9f43' },
};
const SHORT = {
  niacinamide: 'Niacinamide', salicylic: 'BHA', glycolic: 'Glycolic', lactic: 'Lactic', mandelic: 'Mandelic', retinol: 'Retinol', retinal: 'Retinal', hpr: 'Retinoid',
  hyaluronic: 'Hyaluronic', azelaic: 'Azelaic', caffeine: 'Caffeine', ceramides: 'Ceramides', ascorbic: 'Vitamin C', vitc_derivative: 'Vitamin C', panthenol: 'B5',
  petrolatum: 'Petrolatum', urea: 'Urea', centella: 'Cica', alpha_arbutin: 'Arbutin', zinc_pca: 'Zinc', bakuchiol: 'Bakuchiol', squalane: 'Squalane', pha: 'PHA', green_tea: 'Green tea',
};

export function headline(p) {
  if (p.sun) return p.sun.spf ? `SPF ${p.sun.spf}` : 'SPF';
  const withPct = p.keyActives?.find((a) => a.concentration);
  if (withPct) return `${SHORT[withPct.id] || withPct.name.split(' ')[0]} ${withPct.concentration}%`;
  const first = p.keyActives?.find((a) => SHORT[a.id]);
  return first ? SHORT[first.id] : CAT[p.category]?.label || '';
}

export function shapeFor(p) {
  const n = `${p.name}`.toLowerCase();
  if (p.category === 'first_cleanser' || /micellar|h2o|cleansing oil|\bwater\b/.test(n)) return 'pump';
  if (/cream|crème|baume|balm|aquaphor|\bsoft\b|cicalfate|sorbet|moisture surge|jar/.test(n) && p.category !== 'cleanser') return 'jar';
  if (p.category === 'serum' || p.category === 'eye' || /serum|solution|%|toner|exfoliant/.test(n)) return /toner|exfoliant|liquid/.test(n) ? 'bottle' : 'dropper';
  if (/lotion/.test(n) && p.category === 'moisturizer') return 'pump';
  return 'tube';
}

const S = 3; // stroke width
/** Short brand text for the drawn label: full name if it fits, otherwise initials (La Roche-Posay → LRP). */
export function brandMark(brand = '') {
  const words = brand.replace(/['’]/g, '').split(/[\s-]+/).filter(Boolean).filter((w, i, a) => !(i === 0 && /^the$/i.test(w) && a.length > 1));
  const joined = words.join(' ');
  if (joined.length <= 9) return joined.toUpperCase();
  if (words.length > 1) return words.map((w) => w[0]).join('').toUpperCase();
  return joined.slice(0, 8).toUpperCase();
}
function Shape({ kind, cap, brand }) {
  const label = (y, h, x = 30, w = 40) => (
    <g>
      <rect x={x} y={y} width={w} height={h} fill="#fff" stroke="#111" strokeWidth={2} />
      <text x={x + w / 2} y={y + h / 2 + 3} textAnchor="middle" fontFamily="JetBrains Mono, monospace" fontSize="7" fontWeight="800" fill="#111">{brandMark(brand)}</text>
    </g>
  );
  switch (kind) {
    case 'jar':
      return (<g>
        <rect x="18" y="52" width="64" height="58" rx="6" fill="#fff" stroke="#111" strokeWidth={S} />
        <rect x="14" y="36" width="72" height="20" rx="4" fill={cap} stroke="#111" strokeWidth={S} />
        {label(68, 22, 24, 52)}
      </g>);
    case 'dropper':
      return (<g>
        <rect x="44" y="10" width="12" height="16" rx="5" fill="#111" />
        <rect x="38" y="24" width="24" height="16" fill={cap} stroke="#111" strokeWidth={S} />
        <rect x="28" y="40" width="44" height="76" rx="6" fill="#fff" stroke="#111" strokeWidth={S} />
        {label(62, 24, 32, 36)}
      </g>);
    case 'bottle':
      return (<g>
        <rect x="40" y="12" width="20" height="18" fill={cap} stroke="#111" strokeWidth={S} />
        <path d="M34 30 h32 v8 l8 8 v66 a4 4 0 0 1 -4 4 h-40 a4 4 0 0 1 -4 -4 v-66 l8 -8 z" fill="#fff" stroke="#111" strokeWidth={S} />
        {label(64, 24, 30, 40)}
      </g>);
    case 'pump':
      return (<g>
        <path d="M44 8 h22 v6 h-16 v10 h-6 z" fill="#111" />
        <rect x="42" y="22" width="16" height="12" fill={cap} stroke="#111" strokeWidth={S} />
        <rect x="26" y="34" width="48" height="82" rx="8" fill="#fff" stroke="#111" strokeWidth={S} />
        {label(62, 24, 30, 40)}
      </g>);
    default: // tube (cap down)
      return (<g>
        <path d="M24 12 h52 l-6 86 h-40 z" fill="#fff" stroke="#111" strokeWidth={S} strokeLinejoin="round" />
        <line x1="24" y1="18" x2="76" y2="18" stroke="#111" strokeWidth={2} />
        <rect x="34" y="98" width="32" height="18" rx="2" fill={cap} stroke="#111" strokeWidth={S} />
        {label(44, 22, 31, 38)}
      </g>);
  }
}

/** Square colour block with a drawn package and the hero ingredient. */
export function ProductArt({ p, className = '', big = false, tiny = false }) {
  const cat = CAT[p.category] || { label: '', color: '#e3ded0' };
  const kind = shapeFor(p);
  if (p.image) {
    if (tiny) {
      return (
        <div className={`relative overflow-hidden rounded-[8px] border-[2.5px] border-[#111] bg-white ${className}`}>
          <img src={p.image} alt={`${p.brand} ${p.name}`} className="absolute inset-0 h-full w-full object-contain p-[6%]" loading="lazy" />
        </div>
      );
    }
    return (
      <div className={`relative overflow-hidden rounded-[10px] border-[2.5px] border-[#111] bg-white ${className}`}>
        <span className="absolute left-2 top-2 z-10 rounded-[5px] border-2 border-[#111] px-1.5 py-0.5 font-mono text-[9px] font-extrabold uppercase leading-none text-[#111]" style={{ background: cat.color }}>{cat.label}</span>
        <img src={p.image} alt={`${p.brand} ${p.name}, ${cat.label}`} className="absolute inset-0 h-full w-full object-contain px-[8%] pb-[16%] pt-[14%]" loading="lazy" />
        <span className={`absolute bottom-2 right-2 z-10 max-w-[90%] truncate rounded-[5px] border-2 border-[#111] bg-[#111] px-1.5 py-0.5 font-mono font-extrabold uppercase leading-none text-white ${big ? 'text-xs' : 'text-[10px]'}`}>{headline(p)}</span>
      </div>
    );
  }
  if (tiny) {
    return (
      <div className={`relative overflow-hidden rounded-[8px] border-[2.5px] border-[#111] ${className}`} style={{ background: cat.color }} role="img" aria-label={`${p.brand} ${p.name}`}>
        <svg viewBox="0 0 100 124" className="absolute inset-0 m-auto h-[82%] w-[82%]" aria-hidden="true"><Shape kind={kind} cap="#111" brand={p.brand} /></svg>
      </div>
    );
  }
  return (
    <div className={`relative overflow-hidden rounded-[10px] border-[2.5px] border-[#111] ${className}`} style={{ background: cat.color }} role="img" aria-label={`${p.brand} ${p.name}, ${cat.label}`}>
      <span className="absolute left-2 top-2 z-10 rounded-[5px] border-2 border-[#111] bg-white px-1.5 py-0.5 font-mono text-[9px] font-extrabold uppercase leading-none text-[#111]">{cat.label}</span>
      <svg viewBox="0 0 100 124" className="absolute inset-x-0 mx-auto h-[78%] w-[62%]" style={{ bottom: big ? '14%' : '16%' }} aria-hidden="true">
        <Shape kind={kind} cap="#111" brand={p.brand} />
      </svg>
      <span className={`absolute bottom-2 right-2 z-10 max-w-[90%] truncate rounded-[5px] border-2 border-[#111] bg-[#111] px-1.5 py-0.5 font-mono font-extrabold uppercase leading-none text-white ${big ? 'text-xs' : 'text-[10px]'}`}>{headline(p)}</span>
    </div>
  );
}
