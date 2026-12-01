import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { X, ArrowUpRight, ZoomIn } from 'lucide-react';
import { storesFor } from '../lib/shop.js';
import { useProfile } from '../lib/profile.jsx';
import { priceLabel } from '../lib/format.js';
import { ProductArt } from './Pack.jsx';
import ImageZoom from './ImageZoom.jsx';

/**
 * Product photo on a white square (drawn label art when there is no photo).
 * With a photo, a tap opens it full screen with zoom. `hint` shows a small magnifier chip.
 */
export function ProductImage({ p, className = '', tiny = false, hint = !tiny, showProductLink = false }) {
  const [open, setOpen] = useState(false);
  if (!p.image) return <ProductArt p={p} tiny={tiny} className={className} />;
  return (
    <>
      <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen(true); }}
        className={`group relative block cursor-zoom-in p-0 text-left ${className}`} aria-label={`Zoom photo of ${p.brand} ${p.name}`}>
        <ProductArt p={p} tiny={tiny} className="h-full w-full transition group-hover:-translate-y-0.5" />
        {hint && <span className="absolute bottom-2 left-2 z-10 rounded-[5px] border-2 border-[#111] bg-white p-0.5 text-[#111]" aria-hidden="true"><ZoomIn size={12} /></span>}
      </button>
      {open && <ImageZoom p={p} onClose={() => setOpen(false)} showProductLink={showProductLink} />}
    </>
  );
}

export function ProductPhoto({ p, className = '' }) {
  if (!p.image) return null;
  return (
    <figure className={className}>
      <ZoomablePhoto p={p} />
      {p.imageCredit && (
        <figcaption className="mt-1.5 font-mono text-[10px] text-muted">
          Photo: {p.imageCredit.page ? <a href={p.imageCredit.page} target="_blank" rel="noopener noreferrer" className="underline">{p.imageCredit.site}</a> : p.imageCredit.site}
        </figcaption>
      )}
    </figure>
  );
}

function ZoomablePhoto({ p }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="nb relative block w-full cursor-zoom-in overflow-hidden rounded-[10px] bg-white p-0" aria-label={`Zoom photo of ${p.brand} ${p.name}`}>
        <img src={p.image} alt={`Photo of ${p.brand} ${p.name}`} className="aspect-square w-full object-contain" loading="lazy" />
        <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-[5px] border-2 border-[#111] bg-white px-1.5 py-0.5 font-mono text-[10px] font-extrabold uppercase text-[#111]"><ZoomIn size={12} />Zoom</span>
      </button>
      {open && <ImageZoom p={p} onClose={() => setOpen(false)} />}
    </>
  );
}

export function BuyButtons({ p, size = 'md' }) {
  const { profile } = useProfile();
  const stores = storesFor(profile?.location);
  // Long store names (LOOKFANTASTIC) don't fit four across on a phone: use two columns then
  const two = stores.length < 3 || stores.some((s) => (s.short || s.label).length > 9);
  return (
    <div className={`grid gap-2 ${two ? 'grid-cols-2' : stores.length === 3 ? 'grid-cols-3' : 'grid-cols-4'}`}>
      {stores.map((s, i) => (
        <a key={s.id} href={s.url(p)} target="_blank" rel="noopener noreferrer" aria-label={`Find ${p.name} on ${s.label}`}
          className={`nb-sm flex items-center justify-center rounded-[7px] px-1 font-extrabold uppercase tracking-tight transition hover:-translate-y-0.5 active:translate-x-0.5 active:translate-y-0.5 ${size === 'sm' ? 'py-1.5 text-[10px]' : 'py-2.5 text-[11px]'} ${two && stores.length % 2 && i === stores.length - 1 ? 'col-span-2' : ''} ${s.cls}`}>
          {s.short || s.label}
        </a>
      ))}
    </div>
  );
}

export function BuySheet({ p, onClose }) {
  const { profile } = useProfile();
  useEffect(() => { const k = (e) => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center" onClick={onClose} role="dialog" aria-modal="true" aria-label={`Buy ${p.name}`}>
      <div className="nb w-full max-w-md rounded-t-2xl bg-bg p-5 pb-8 sm:rounded-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-3">
          <ProductImage p={p} tiny className="h-16 w-16 shrink-0" />
          <div className="min-w-0 flex-1"><p className="eyebrow text-muted">{p.brand}</p><p className="font-display text-lg leading-tight">{p.name}</p></div>
          <button onClick={onClose} className="btn-ghost btn-sm !p-2" aria-label="Close"><X size={16} /></button>
        </div>
        <ul className="mt-5 space-y-3">
          {storesFor(profile?.location).map((s) => (
            <li key={s.id}><a href={s.url(p)} target="_blank" rel="noopener noreferrer" className={`nb flex items-center justify-between rounded-[8px] px-4 py-3.5 text-sm font-extrabold uppercase ${s.cls}`}>Search on {s.label}<ArrowUpRight size={18} /></a></li>
          ))}
        </ul>
        <p className="mt-4 font-mono text-[11px] text-muted">Store search links. Not affiliate links. Price and stock depend on your area.</p>
      </div>
    </div>
  );
}

/** Shelf tile used in Shop: art, name, size, price, Buy. */
export function ProductTile({ p, selected, onToggleCompare }) {
  const [buy, setBuy] = useState(false);
  return (
    <div className="flex flex-col">
      <div className="relative">
        {p.image
          ? <ProductImage p={p} showProductLink className="aspect-square w-full rounded-[10px] shadow-[4px_4px_0_var(--shadow)]" />
          : <Link to={`/product/${p.id}`} className="block transition hover:-translate-y-0.5"><ProductArt p={p} className="aspect-square w-full shadow-[4px_4px_0_var(--shadow)]" /></Link>}
        {p.score != null && !p.excluded && <span className="absolute right-2 top-2 rounded-[5px] border-2 border-[#111] bg-[#3ddc97] px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-[#111]">{p.score}%</span>}
        {p.excluded && <span className="absolute right-2 top-2 rounded-[5px] border-2 border-[#111] bg-[#ff4d4d] px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-white">NOT FOR YOU</span>}
      </div>
      <Link to={`/product/${p.id}`} className="mt-3 block">
        <p className="font-mono text-[10px] font-bold uppercase text-muted">{p.brand}</p>
        <p className="line-clamp-2 text-[14px] font-extrabold leading-snug">{p.name}</p>
        <p className="mt-0.5 font-mono text-[11px] text-muted">{p.quantity || ' '}</p>
      </Link>
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="font-mono text-sm font-extrabold">{priceLabel(p.price)}</span>
        <button onClick={() => setBuy(true)} className="btn-accent btn-sm">Buy</button>
      </div>
      {onToggleCompare && <label className="mt-2 flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase"><input type="checkbox" className="h-4 w-4 accent-[#111]" checked={selected} onChange={onToggleCompare} />Compare</label>}
      {buy && <BuySheet p={p} onClose={() => setBuy(false)} />}
    </div>
  );
}
