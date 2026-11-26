import { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, GitCompare, Search, Loader2, Sun } from 'lucide-react';
import { api, useApi } from '../lib/api.js';
import { useProfile } from '../lib/profile.jsx';
import { PageSkeleton, ErrorState, Notice, SourceLink, Disclosure } from '../components/ui.jsx';
import { MatchPanel, IngredientTable } from '../components/Analysis.jsx';
import { CATEGORY_LABEL, money } from '../lib/format.js';
import { ProductImage, BuyButtons, ProductPhoto } from '../components/Shop.jsx';

function PriceBox({ d, onChange }) {
  const { profile, meta } = useProfile();
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const cur = profile?.prefs.currency || 'USD';
  const p = d.price;
  const saveMine = async () => { setBusy(true); try { await api(`/products/${d.id}/my-price`, { method: 'PUT', body: { amount: Number(amount), currency: cur } }); setMsg('Saved — your price is used in your scores.'); onChange(); } catch (e) { setMsg(e.message); } setBusy(false); };
  const lookup = async () => { setBusy(true); setMsg(null); try { const r = await api(`/products/${d.id}/price-lookup`, { method: 'POST' }); setMsg(`${r.label}: ${money(r.amount, r.currency)}`); onChange(); } catch (e) { setMsg(e.message); } setBusy(false); };
  return (
    <div className="card">
      <h2 className="h-section">Price</h2>
      {p ? (
        <div className="mt-1 text-sm">
          <div className="text-xl font-semibold">{money(p.amount, p.currency)}{d.match?.price?.local != null && p.currency !== cur && <span className="ml-2 text-sm font-normal text-stone-500">≈ {money(d.match.price.local, cur)}</span>}</div>
          <p className="hint">{p.origin === 'ai-web-search' ? 'Found by AI web search' : 'Price snapshot'}{p.captured ? ` captured ${p.captured}` : ''}{p.note ? ` · ${p.note}` : ''}. Prices change — check before buying.</p>
          <SourceLink href={p.sourceUrl}>Price source</SourceLink>
        </div>
      ) : <p className="mt-1 text-sm text-stone-500">No verified price in the database for this product.</p>}
      {profile && (
        <div className="mt-3 flex flex-wrap gap-2">
          <input className="input max-w-40" type="number" min="0" placeholder={`Your price (${cur})`} value={amount} onChange={(e) => setAmount(e.target.value)} />
          <button className="btn-ghost btn-sm" disabled={!amount || busy} onClick={saveMine}>Use my price</button>
          {meta?.claude && <button className="btn-ghost btn-sm" disabled={busy} onClick={lookup}>{busy ? <Loader2 size={13} className="animate-spin" /> : <Search size={13} />}Find current price (AI web search)</button>}
        </div>
      )}
      {msg && <p className="mt-2 text-sm">{msg}</p>}
      <p className="hint mt-2">No affiliate or sponsored links. Prices never boost a product beyond the 10-point price component.</p>
    </div>
  );
}

export default function ProductDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { data: d, loading, error, reload } = useApi(`/products/${id}`, [id]);
  if (loading && !d) return <PageSkeleton cards={2} />;
  if (error) return <ErrorState error={error} onRetry={reload} />;
  return (
    <div className="space-y-4">
      <button onClick={() => nav(-1)} className="inline-flex items-center gap-1 text-sm text-stone-500 hover:text-glow-700"><ArrowLeft size={14} />Back</button>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex gap-3">
          <ProductImage p={d} className="h-28 w-28 shrink-0 rounded-[10px] shadow-[3px_3px_0_var(--shadow)]" />
          <div>
            <p className="text-sm text-stone-500">{d.brand} · {CATEGORY_LABEL[d.category]}{d.quantity ? ` · ${d.quantity}` : ''}</p>
            <h1 className="text-3xl">{d.name}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-stone-500">
              <span>Texture: {d.texture}</span>
              {d.sun && <span className="inline-flex items-center gap-1"><Sun size={14} />SPF {d.sun.spf ?? 'not stated'} · {d.sun.broadSpectrum ? 'UVA + UVB filters' : 'no UVA filter detected'}{d.sun.mineralOnly ? ' · mineral only' : ''}</span>}
              <SourceLink href={d.sourceUrl}>Data: {d.source}</SourceLink>
            </div>
          </div>
        </div>
        <Link to={`/compare?a=${d.id}`} className="btn-ghost btn-sm"><GitCompare size={14} />Compare</Link>
      </div>
      <div className="max-w-md"><BuyButtons p={d} /></div>
      {d.image && <ProductPhoto p={d} className="max-w-[220px]" />}
      {d.partial && <Notice tone="warn"><strong>Full ingredient list not checked.</strong> We score this product on the key actives {d.brand} names{d.category === 'sunscreen' ? ' and the SPF/PA rating on its label' : ''}. It is hidden for people with allergies, pregnancy, isotretinoin, or fragrance-free/vegan settings. Check the full list on the pack before use.</Notice>}
      {d.category === 'sunscreen' && d.sun?.spf == null && <Notice tone="warn">The source data does not state this product's SPF. Check the label — the score treats SPF as unknown.</Notice>}
      <div className="grid gap-4 lg:grid-cols-[1fr_1.3fr]">
        <div className="space-y-4"><MatchPanel match={d.match} /><PriceBox d={d} onChange={reload} /></div>
        <div className="card self-start"><Disclosure title={d.partial ? `Key actives (${d.ingredients.length})` : `Ingredient analysis (${d.ingredients.length} key ingredients explained)`}><IngredientTable d={d} /></Disclosure></div>
      </div>
    </div>
  );
}
