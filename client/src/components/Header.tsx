import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { cartApi } from '../api/cart';

const Brand: React.FC<{ to: string }> = ({ to }) => (
  <Link to={to} className="flex items-center gap-2.5 group">
    <span
      className="h-9 w-9 rounded-lg bg-gradient-to-br from-brand-600 to-brand-800 text-white flex items-center justify-center shadow-soft ring-1 ring-brand-700/20"
      aria-hidden
    >
      <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 7a2 2 0 012-2h2l1.5-2h5L16 5h2a2 2 0 012 2v11a2 2 0 01-2 2H6a2 2 0 01-2-2V7z" />
        <circle cx="12" cy="13" r="3.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
    <span className="flex flex-col leading-tight">
      <span className="text-[15px] font-semibold text-ink-900 tracking-tight">
        Graduation Photos
      </span>
      <span className="text-[11px] font-medium text-ink-500 tracking-wide uppercase">
        Professional Platform
      </span>
    </span>
  </Link>
);

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  [
    'relative inline-flex items-center px-3 py-2 text-sm font-medium rounded-md transition-colors',
    isActive
      ? 'text-brand-700 bg-brand-50'
      : 'text-ink-600 hover:text-ink-900 hover:bg-ink-100',
  ].join(' ');

export const Header: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cartCount, setCartCount] = useState(0);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMobileOpen(false);
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (user?.role !== 'customer') {
      setCartCount(0);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const cart = (await cartApi.getCart()) as any;
        const items = cart?.items ?? cart?.cart?.items ?? [];
        if (!cancelled) setCartCount(Array.isArray(items) ? items.length : 0);
      } catch {
        if (!cancelled) setCartCount(0);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user?.role, user?.id, location.pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [menuOpen]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const homeHref = user ? '/dashboard' : '/photographers';

  const links: { to: string; label: string }[] = [];
  links.push({ to: '/photographers', label: 'Αναζήτηση Φωτογράφων' });
  if (user) links.push({ to: '/dashboard', label: 'Αρχική' });
  if (user?.role === 'photographer') {
    links.push({ to: '/dashboard/events', label: 'Εκδηλώσεις' });
    links.push({ to: '/dashboard/upload', label: 'Ανέβασμα' });
  }
  if (user?.role === 'customer') {
    links.push({ to: '/dashboard/my-photos', label: 'Οι Φωτογραφίες Μου' });
    links.push({ to: '/dashboard/my-profile', label: 'Προφίλ' });
    links.push({ to: '/dashboard/orders', label: 'Παραγγελίες' });
  }

  const initials = (user?.fullName || '')
    .split(' ')
    .map((p) => p[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const roleLabel =
    user?.role === 'photographer'
      ? 'Φωτογράφος'
      : user?.role === 'admin'
      ? 'Διαχειριστής'
      : 'Πελάτης';

  return (
    <header className="sticky top-0 z-40 bg-white/85 backdrop-blur-md border-b border-ink-200/70">
      <div className="container-page">
        <div className="flex items-center justify-between h-16">
          <div className="flex items-center gap-10">
            <Brand to={homeHref} />
            <nav className="hidden lg:flex items-center gap-1">
              {links.map((l) => (
                <NavLink key={l.to} to={l.to} end={l.to === '/dashboard'} className={navLinkClass}>
                  {l.label}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            {user?.role === 'customer' && (
              <Link
                to="/dashboard/cart"
                className="relative inline-flex items-center justify-center h-10 w-10 rounded-full text-ink-600 hover:text-ink-900 hover:bg-ink-100 transition-colors"
                aria-label={`Καλάθι${cartCount > 0 ? ` (${cartCount})` : ''}`}
                title="Καλάθι"
              >
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 3h2l.4 2M7 13h10l3.5-8H6.4M7 13L5.4 5M7 13l-1.5 4h13" />
                  <circle cx="9" cy="20" r="1.5" />
                  <circle cx="18" cy="20" r="1.5" />
                </svg>
                {cartCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-brand-600 text-white text-[10px] font-semibold flex items-center justify-center ring-2 ring-white">
                    {cartCount > 99 ? '99+' : cartCount}
                  </span>
                )}
              </Link>
            )}
            {user ? (
              <div className="relative hidden sm:block" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setMenuOpen((v) => !v)}
                  className="flex items-center gap-3 pl-2 pr-3 py-1.5 rounded-full hover:bg-ink-100 transition-colors"
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                >
                  <span className="h-8 w-8 rounded-full bg-gradient-to-br from-brand-500 to-brand-700 text-white text-xs font-semibold flex items-center justify-center ring-2 ring-white">
                    {initials || '?'}
                  </span>
                  <span className="flex flex-col items-start leading-tight">
                    <span className="text-sm font-semibold text-ink-900">
                      {user.fullName}
                    </span>
                    <span className="text-[11px] text-ink-500 uppercase tracking-wide">
                      {roleLabel}
                    </span>
                  </span>
                  <svg className="h-4 w-4 text-ink-400" viewBox="0 0 20 20" fill="currentColor">
                    <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.06l3.71-3.83a.75.75 0 111.08 1.04l-4.25 4.39a.75.75 0 01-1.08 0L5.21 8.27a.75.75 0 01.02-1.06z" clipRule="evenodd" />
                  </svg>
                </button>
                {menuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-64 rounded-xl2 border border-ink-200 bg-white shadow-elevated overflow-hidden animate-fade-in"
                  >
                    <div className="px-4 py-3 border-b border-ink-100">
                      <p className="text-sm font-semibold text-ink-900 truncate">
                        {user.fullName}
                      </p>
                      <p className="text-xs text-ink-500 truncate">{user.email}</p>
                    </div>
                    <div className="py-1">
                      <Link
                        to="/dashboard"
                        className="flex items-center gap-2 px-4 py-2 text-sm text-ink-700 hover:bg-ink-50"
                      >
                        <svg className="h-4 w-4 text-ink-400" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l9-9 9 9M4.5 10.5V21h15V10.5" />
                        </svg>
                        Πίνακας
                      </Link>
                      {user.role === 'customer' && (
                        <Link
                          to="/dashboard/my-profile"
                          className="flex items-center gap-2 px-4 py-2 text-sm text-ink-700 hover:bg-ink-50"
                        >
                          <svg className="h-4 w-4 text-ink-400" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M5.121 17.804A9 9 0 0112 15a9 9 0 016.879 2.804M15 10a3 3 0 11-6 0 3 3 0 016 0z" />
                          </svg>
                          Προφίλ
                        </Link>
                      )}
                    </div>
                    <div className="border-t border-ink-100 py-1">
                      <button
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2 px-4 py-2 text-sm text-danger-600 hover:bg-danger-50"
                      >
                        <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                        </svg>
                        Αποσύνδεση
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="hidden sm:flex items-center gap-2">
                <Link
                  to="/login"
                  className="text-sm font-medium text-ink-700 hover:text-ink-900 px-3 py-2 rounded-md hover:bg-ink-100 transition-colors"
                >
                  Σύνδεση
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold px-4 py-2 rounded-lg shadow-soft transition-colors"
                >
                  Εγγραφή
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M13 7l5 5m0 0l-5 5m5-5H6" />
                  </svg>
                </Link>
              </div>
            )}

            <button
              onClick={() => setMobileOpen((v) => !v)}
              className="lg:hidden inline-flex items-center justify-center h-10 w-10 rounded-md text-ink-600 hover:bg-ink-100"
              aria-label="Μενού"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                {mobileOpen ? (
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 7h16M4 12h16M4 17h16" />
                )}
              </svg>
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="lg:hidden pb-4 animate-fade-in">
            <nav className="flex flex-col gap-1 pt-2 border-t border-ink-100">
              {links.map((l) => (
                <NavLink
                  key={l.to}
                  to={l.to}
                  end={l.to === '/dashboard'}
                  className={({ isActive }) =>
                    [
                      'px-3 py-2 rounded-md text-sm font-medium',
                      isActive
                        ? 'text-brand-700 bg-brand-50'
                        : 'text-ink-700 hover:bg-ink-100',
                    ].join(' ')
                  }
                >
                  {l.label}
                </NavLink>
              ))}
              {user ? (
                <button
                  onClick={handleLogout}
                  className="mt-2 text-left px-3 py-2 rounded-md text-sm font-medium text-danger-600 hover:bg-danger-50"
                >
                  Αποσύνδεση
                </button>
              ) : (
                <div className="flex gap-2 mt-2">
                  <Link
                    to="/login"
                    className="flex-1 text-center text-sm font-medium text-ink-700 hover:text-ink-900 px-3 py-2 rounded-md border border-ink-200 hover:bg-ink-50"
                  >
                    Σύνδεση
                  </Link>
                  <Link
                    to="/register"
                    className="flex-1 text-center bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold px-3 py-2 rounded-md"
                  >
                    Εγγραφή
                  </Link>
                </div>
              )}
            </nav>
          </div>
        )}
      </div>
    </header>
  );
};

