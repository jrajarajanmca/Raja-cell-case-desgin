import { useState } from 'react';
import { Menu, ShoppingBag, User as UserIcon, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

export function Navbar() {
  const { lang, setLang, t, route, navigate, user, isAdmin, cartItems } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  const totalCount = cartItems.reduce((sum, i) => sum + i.quantity, 0);

  const primaryLinks = [
    { path: '/store', label: t.nav.store },
    { path: '/brands', label: t.nav.brands },
    { path: '/templates', label: t.nav.templates },
    { path: '/ai-generator', label: t.nav.ai },
    { path: '/preview-3d', label: t.nav.preview3d },
  ];

  const handleNav = (path: string) => {
    setMobileOpen(false);
    navigate(path);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#09090B]/95 border-b border-zinc-800/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            handleNav('/');
          }}
          className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 hover:text-[#3B82F6] transition-colors"
        >
          RAJA CASE STUDIO
        </a>

        {/* Zone 2: 5 concise single-line nav links */}
        <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-6">
          {primaryLinks.map((link) => {
            const active = route === link.path || (link.path === '/brands' && route === '/models');
            return (
              <a
                key={link.path}
                href={link.path}
                onClick={(e) => {
                  e.preventDefault();
                  handleNav(link.path);
                }}
                className={`text-sm font-medium whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  active
                    ? 'text-white border-[#2563EB]'
                    : 'text-zinc-400 border-transparent hover:text-white'
                }`}
              >
                {link.label}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: Language switch, Cart, Account, and 1 Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setLang(lang === 'en' ? 'ta' : 'en')}
            aria-label="Switch language between English and Tamil"
            className="hidden sm:inline-flex items-center px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:text-white border border-zinc-800 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            {lang === 'en' ? 'தமிழ்' : 'EN'}
          </button>

          <button
            type="button"
            onClick={() => handleNav('/cart')}
            aria-label={`Shopping cart (${totalCount} items)`}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:text-white border border-zinc-800 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <ShoppingBag className="w-4 h-4" />
            <span className="font-mono-num">{totalCount}</span>
          </button>

          <button
            type="button"
            onClick={() => handleNav(user ? (isAdmin ? '/admin' : '/my-orders') : '/auth')}
            aria-label={user ? 'Account and Orders' : 'Sign In'}
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:text-white border border-zinc-800 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <UserIcon className="w-4 h-4" />
            <span className="max-w-[96px] truncate">
              {user ? (isAdmin ? t.nav.admin : user.displayName?.split(' ')[0] || 'Account') : t.nav.signIn}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleNav('/studio')}
            className="hidden sm:inline-flex items-center px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            {t.nav.designCase}
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
            className="lg:hidden p-2 text-zinc-300 hover:text-white border border-zinc-800 rounded-md"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-zinc-800 bg-[#09090B] px-4 py-4 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            {[
              { path: '/', label: 'Home' },
              { path: '/store', label: t.nav.store },
              { path: '/brands', label: t.nav.brands },
              { path: '/templates', label: t.nav.templates },
              { path: '/studio', label: t.nav.studio },
              { path: '/ai-generator', label: t.nav.ai },
              { path: '/preview-3d', label: t.nav.preview3d },
              { path: '/pricing', label: t.nav.pricing },
              { path: '/my-designs', label: t.nav.myDesigns },
              { path: '/my-orders', label: t.nav.myOrders },
              { path: '/auth', label: user ? 'Account' : t.nav.signIn },
              ...(isAdmin ? [{ path: '/admin', label: t.nav.admin }] : []),
            ].map((item) => (
              <button
                key={item.path}
                type="button"
                onClick={() => handleNav(item.path)}
                className={`text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  route === item.path
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-[#121216] text-zinc-300 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="pt-2 flex items-center justify-between border-t border-zinc-800">
            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'ta' : 'en')}
              className="px-3 py-2 text-xs font-medium text-zinc-200 border border-zinc-800 rounded-md"
            >
              {lang === 'en' ? 'தமிழ் மொழிக்கு மாற்று' : 'Switch to English'}
            </button>
            <button
              type="button"
              onClick={() => handleNav('/studio')}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] rounded-lg"
            >
              {t.nav.designCase}
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
