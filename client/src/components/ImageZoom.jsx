import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { X, ZoomIn, ZoomOut, ArrowRight } from 'lucide-react';

const SCALE = 2.6;

/**
 * Full-screen product photo viewer.
 * Tap / click the photo to zoom in at that spot; drag or move the pointer to look around; tap again to zoom out.
 * Closes with the X button, the Escape key, or a tap on the dark background.
 */
export default function ImageZoom({ p, onClose, showProductLink = false }) {
  const [zoomed, setZoomed] = useState(false);
  const [origin, setOrigin] = useState({ x: 50, y: 50 });
  const box = useRef(null);
  const drag = useRef(null);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
  }, [onClose]);

  const pointAt = (e) => {
    const r = box.current.getBoundingClientRect();
    return { x: Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100)), y: Math.min(100, Math.max(0, ((e.clientY - r.top) / r.height) * 100)) };
  };

  const onPointerDown = (e) => { drag.current = { x: e.clientX, y: e.clientY, moved: false, origin }; };
  const onPointerMove = (e) => {
    if (!zoomed) return;
    if (e.pointerType === 'mouse' && !drag.current) { setOrigin(pointAt(e)); return; } // desktop: follow the cursor
    if (!drag.current) return;
    const r = box.current.getBoundingClientRect();
    const dx = e.clientX - drag.current.x; const dy = e.clientY - drag.current.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) drag.current.moved = true;
    // touch / drag: move the picture with the finger
    const k = 100 / (SCALE - 1);
    setOrigin({
      x: Math.min(100, Math.max(0, drag.current.origin.x - (dx / r.width) * k)),
      y: Math.min(100, Math.max(0, drag.current.origin.y - (dy / r.height) * k)),
    });
  };
  const onPointerUp = (e) => {
    const moved = drag.current?.moved; drag.current = null;
    if (moved) return;
    if (zoomed) setZoomed(false);
    else { setOrigin(pointAt(e)); setZoomed(true); }
  };

  return createPortal(
    <div className="fixed inset-0 z-[70] flex flex-col bg-black/90 p-3 backdrop-blur-sm sm:p-6" onClick={onClose} role="dialog" aria-modal="true" aria-label={`Photo of ${p.brand} ${p.name}`}>
      <div className="mx-auto flex w-full max-w-2xl items-start justify-between gap-3" onClick={(e) => e.stopPropagation()}>
        <div className="min-w-0 rounded-[8px] border-[2.5px] border-[#111] bg-[#fffbf0] px-3 py-2 text-[#111] shadow-[3px_3px_0_#111]">
          <p className="font-mono text-[10px] font-bold uppercase">{p.brand}</p>
          <p className="line-clamp-2 text-sm font-extrabold leading-snug">{p.name}</p>
        </div>
        <button onClick={onClose} className="shrink-0 rounded-[8px] border-[2.5px] border-[#111] bg-white p-2 text-[#111] shadow-[3px_3px_0_#111] active:translate-x-0.5 active:translate-y-0.5 active:shadow-none" aria-label="Close photo">
          <X size={20} />
        </button>
      </div>

      <div className="flex min-h-0 flex-1 items-center justify-center py-3" onClick={(e) => e.stopPropagation()}>
        <div
          ref={box}
          className={`relative aspect-square max-h-full w-full max-w-[min(100%,640px)] touch-none select-none overflow-hidden rounded-[12px] border-[3px] border-[#111] bg-white shadow-[6px_6px_0_#ffd23f] ${zoomed ? 'cursor-zoom-out' : 'cursor-zoom-in'}`}
          onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={() => { drag.current = null; }}
        >
          <img
            src={p.image} alt={`${p.brand} ${p.name}`} draggable={false}
            className="pointer-events-none h-full w-full object-contain p-[4%]"
            style={{ transform: `scale(${zoomed ? SCALE : 1})`, transformOrigin: `${origin.x}% ${origin.y}%`, transition: drag.current ? 'none' : 'transform 220ms ease' }}
          />
          <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-[5px] border-2 border-[#111] bg-[#ffd23f] px-1.5 py-0.5 font-mono text-[10px] font-extrabold uppercase text-[#111]">
            {zoomed ? <><ZoomOut size={12} />Tap to zoom out</> : <><ZoomIn size={12} />Tap to zoom</>}
          </span>
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-2xl flex-wrap items-center justify-between gap-2" onClick={(e) => e.stopPropagation()}>
        <p className="font-mono text-[10px] text-white/80">
          {p.imageCredit && <>Photo: {p.imageCredit.page ? <a href={p.imageCredit.page} target="_blank" rel="noopener noreferrer" className="underline">{p.imageCredit.site}</a> : p.imageCredit.site}</>}
        </p>
        {showProductLink && (
          <Link to={`/product/${p.id}`} onClick={onClose} className="inline-flex items-center gap-1.5 rounded-[8px] border-[2.5px] border-[#111] bg-[#3ddc97] px-3 py-2 text-xs font-extrabold uppercase text-[#111] shadow-[3px_3px_0_#111]">
            View product<ArrowRight size={14} />
          </Link>
        )}
      </div>
    </div>,
    document.body,
  );
}
