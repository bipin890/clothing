import { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export function Navbar() {
  const { route, navigate, settings, cartCount, setIsCartOpen } = useStore();
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const showBanner = Boolean(settings?.announcementEnabled && settings?.announcementText && !bannerDismissed);

  const navItems = [
    { label: 'Shop All', path: '/shop' },
    { label: 'Women', path: '/women' },
    { label: 'Men', path: '/men' },
    { label: 'Teens', path: '/kids' },
    { label: 'New Drops', path: '/new-arrivals' },
  ];

  const handleLink = (path: string) => {
    setMobileMenuOpen(false);
    navigate(path);
  };

  return (
    <div className="sticky top-0 z-40 bg-[#FAFAFA]/95 backdrop-blur-sm border-b border-[#E5E4DF] no-print">
      {showBanner && (
        <div className="bg-[#111111] text-[#FAFAFA] px-4 py-1.5 text-xs flex items-center justify-center relative min-h-[32px]">
          <p className="text-center truncate pr-8 tracking-wide">{settings?.announcementText}</p>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label="Dismiss announcement"
            className="absolute right-3 p-1 text-neutral-400 hover:text-white transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <header className="max-w-[1440px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden p-2 -ml-2 text-[#111111] min-w-[44px] min-h-[44px] flex items-center justify-center"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              handleLink('/');
            }}
            className="font-editorial text-xl sm:text-2xl font-medium tracking-[0.06em] text-[#111111] whitespace-nowrap shrink-0"
          >
            {settings?.storeName || 'ATELIER VERA'}
          </a>
        </div>

        {/* Zone 2: 5 clean single-line text navigation links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#52524E]">
          {navItems.map((item) => {
            const active = route === item.path;
            return (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => {
                  e.preventDefault();
                  handleLink(item.path);
                }}
                className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b ${
                  active
                    ? 'text-[#111111] border-[#111111]'
                    : 'border-transparent hover:text-[#111111] hover:border-[#C9C7C0]'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action (Shopping Bag) */}
        <div className="flex items-center gap-4 shrink-0">
          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium bg-[#111111] text-white hover:bg-[#2A2A28] transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
          >
            <ShoppingBag className="w-4 h-4" />
            <span className="tabular-nums">Bag ({cartCount})</span>
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[#E5E4DF] bg-[#FAFAFA] px-4 py-4 space-y-1">
          {[
            ...navItems,
            { label: 'Best Sellers', path: '/best-sellers' },
            { label: 'Track Order', path: '/track-order' },
            { label: 'About Us', path: '/about' },
            { label: 'Contact', path: '/contact' },
            { label: 'Admin Portal', path: '/admin' },
          ].map((item) => (
            <a
              key={item.path}
              href={item.path}
              onClick={(e) => {
                e.preventDefault();
                handleLink(item.path);
              }}
              className={`block px-3 py-3 text-sm font-medium rounded-sm ${
                route === item.path ? 'bg-[#ECEAE4] text-[#111111]' : 'text-[#52524E]'
              }`}
            >
              {item.label}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
