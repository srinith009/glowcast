import { useEffect, useState } from 'react';
import { NavLink, Outlet, Link } from 'react-router-dom';
import { Sun, Moon, Home, Search, CalendarCheck, User, MapPin } from 'lucide-react';
import { useProfile } from '../lib/profile.jsx';

const NAV = [['/', 'Today', Home], ['/explore', 'Shop', Search], ['/progress', 'Check-in', CalendarCheck], ['/settings', 'Profile', User]];

function ThemeToggle() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try { localStorage.setItem('glowcast-theme', dark ? 'dark' : 'light'); } catch { /* ignore */ }
  }, [dark]);
  return (
    <button className="btn-ghost btn-sm !p-2" onClick={() => setDark(!dark)} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}>
      {dark ? <Sun size={16} /> : <Moon size={16} />}
    </button>
  );
}

export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2 font-display text-xl uppercase" aria-label="GlowCast home">
      <span className="flex h-8 w-8 items-center justify-center rounded-[6px] border-[2.5px] border-[#111] bg-sun shadow-[2px_2px_0_var(--shadow)]">
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="5" fill="#111" />{[0, 45, 90, 135, 180, 225, 270, 315].map((a) => <rect key={a} x="11" y="0.5" width="2" height="4.5" fill="#111" transform={`rotate(${a} 12 12)`} />)}</svg>
      </span>
      Glowcast
    </Link>
  );
}

export default function Layout() {
  const { profile } = useProfile();
  const area = profile?.location?.name?.split(',')[0];
  return (
    <div className="min-h-dvh pb-24 md:pb-10">
      <header className="sticky top-0 z-30 border-b-[2.5px] border-line bg-bg">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <Logo />
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            {NAV.map(([to, label]) => (
              <NavLink key={to} to={to} end={to === '/'} className={({ isActive }) => `rounded-[7px] border-[2.5px] px-3 py-1 text-sm font-extrabold uppercase transition ${isActive ? 'border-line bg-sun text-[#111] shadow-[2px_2px_0_var(--shadow)]' : 'border-transparent hover:border-line'}`}>{label}</NavLink>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            {area && <Link to="/settings#area" className="nb-sm flex max-w-36 items-center gap-1 rounded-[7px] bg-surface px-2.5 py-1.5 font-mono text-[11px] font-bold uppercase"><MapPin size={13} className="shrink-0 text-accent" /><span className="truncate">{area}</span></Link>}
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-5"><Outlet /></main>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t-[2.5px] border-line bg-bg pb-[env(safe-area-inset-bottom)] md:hidden" aria-label="Main">
        <div className="mx-auto grid max-w-md grid-cols-4">
          {NAV.map(([to, label, Icon]) => (
            <NavLink key={to} to={to} end={to === '/'} className="flex flex-col items-center gap-1 py-2 text-[10px] font-extrabold uppercase">
              {({ isActive }) => <><span className={`flex h-8 w-12 items-center justify-center rounded-[7px] border-[2.5px] ${isActive ? 'border-line bg-sun text-[#111] shadow-[2px_2px_0_var(--shadow)]' : 'border-transparent'}`}><Icon size={19} /></span>{label}</>}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
