import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Menu, ShoppingBag, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { AgriGoLogo } from '../ui/Primitives';
import { ScrollProgressBar } from './MotionPrimitives';

const PRIMARY_NAV_LINKS = [
  { path: '/marketplace', label: 'Marketplace' },
  { path: '/prices', label: 'Prices' },
  { path: '/farmers', label: 'Farmers' },
  { path: '/community', label: 'Community' },
  { path: '/organizations', label: 'Organizations' },
];

const PORTAL_DROPDOWN_LINKS = [
  { path: '/developers', label: 'Developer API', desc: 'Open JSON feeds & traceability API' },
  { path: '/government', label: 'Government Portal', desc: 'Verified advisories & public info' },
  { path: '/rider/register', label: 'Delivery Riders', desc: 'Local farm-to-buyer logistics' },
  { path: '/about', label: 'About AgriGo', desc: 'Mission, transparency & roles' },
  { path: '/help', label: 'Help Center', desc: 'Guides & platform support' },
];

const MOBILE_SECONDARY_LINKS = [
  { path: '/', label: 'Home' },
  { path: '/developers', label: 'Developer API' },
  { path: '/about', label: 'About AgriGo' },
  { path: '/government', label: 'Government Portal' },
  { path: '/rider/register', label: 'Delivery Riders' },
  { path: '/contact', label: 'Contact & Support' },
  { path: '/help', label: 'Help Center' },
];

export const MainNavigation: React.FC<{
  currentPath: string;
  transparent: boolean;
  onNavigate: (path: string) => void;
}> = ({ currentPath, transparent, onNavigate }) => {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDropdownOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const isDropdownActive = PORTAL_DROPDOWN_LINKS.some((l) =>
    currentPath.startsWith(l.path)
  );

  const linkBase = transparent
    ? 'text-[#4B5D51] hover:text-[#15803D]'
    : 'text-[#4B5D51] hover:text-[#15803D]';
  const activeBar = 'after:bg-[#15803D]';
  const activeText = 'font-semibold text-[#15803D]';

  return (
    <nav className="hidden items-center gap-7 text-sm font-medium md:flex" aria-label="Primary">
      {PRIMARY_NAV_LINKS.map((link) => {
        const active =
          currentPath === link.path ||
          (link.path === '/organizations' && currentPath.startsWith('/cooperatives'));
        return (
          <a
            key={link.path}
            href={link.path}
            onClick={(e) => {
              e.preventDefault();
              onNavigate(link.path);
            }}
            className={`relative py-1 transition-colors duration-200 whitespace-nowrap shrink-0 after:absolute after:right-0 after:bottom-0 after:left-0 after:h-[2px] after:origin-left after:rounded-full after:transition-transform after:duration-300 ${activeBar} ${
              active ? `${activeText} after:scale-x-100` : `${linkBase} after:scale-x-0 hover:after:scale-x-100`
            }`}
          >
            {link.label}
          </a>
        );
      })}

      <div ref={dropdownRef} className="relative">
        <button
          type="button"
          onClick={() => setDropdownOpen((v) => !v)}
          aria-expanded={dropdownOpen}
          aria-haspopup="menu"
          className={`inline-flex items-center gap-1 py-1 transition-colors duration-200 whitespace-nowrap shrink-0 ${
            isDropdownActive ? activeText : linkBase
          }`}
        >
          More
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform duration-200 ${
              dropdownOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        {dropdownOpen && (
          <div
            role="menu"
            className="agrigo-dropdown absolute top-full left-0 mt-3 w-64 rounded-2xl border border-[#E2EAE4] bg-white p-2 shadow-[0_20px_50px_-20px_rgba(17,30,21,0.2)]"
          >
            {PORTAL_DROPDOWN_LINKS.map((item) => {
              const active = currentPath.startsWith(item.path);
              return (
                <a
                  key={item.path}
                  role="menuitem"
                  href={item.path}
                  onClick={(e) => {
                    e.preventDefault();
                    setDropdownOpen(false);
                    onNavigate(item.path);
                  }}
                  className={`block rounded-xl px-3.5 py-2.5 transition-colors ${
                    active ? 'bg-[#ECFDF5] text-[#15803D]' : 'hover:bg-[#F7FAF7]'
                  }`}
                >
                  <p className="text-xs font-semibold text-[#111E15]">{item.label}</p>
                  <p className="mt-0.5 text-[11px] text-[#64766A]">{item.desc}</p>
                </a>
              );
            })}
          </div>
        )}
      </div>
    </nav>
  );
};

export const MobileNavigation: React.FC<{
  open: boolean;
  currentPath: string;
  isSignedIn: boolean;
  onClose: () => void;
  onNavigate: (path: string) => void;
}> = ({ open, currentPath, isSignedIn, onClose, onNavigate }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  const go = (path: string) => {
    onNavigate(path);
    onClose();
  };
  return (
    <div
      className="agrigo-backdrop fixed inset-0 z-50 flex bg-[#142119]/50 backdrop-blur-[2px] md:hidden"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Mobile navigation"
    >
      <div
        className="agrigo-drawer flex h-full w-76 max-w-[85vw] flex-col bg-white p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E2EAE4] pb-4">
          <span className="flex items-center gap-2.5 font-display text-lg font-bold text-[#14532D]">
            <AgriGoLogo className="h-8 w-8" />
            AgriGo
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="rounded-xl p-2 text-[#4B5D51] hover:bg-[#F0F6F1]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="mt-5 flex-1 space-y-5 overflow-y-auto">
          <div className="flex flex-col gap-1">
            {PRIMARY_NAV_LINKS.map((link) => (
              <a
                key={link.path}
                href={link.path}
                onClick={(e) => {
                  e.preventDefault();
                  go(link.path);
                }}
                className={`min-h-[42px] flex items-center rounded-xl px-3 text-sm font-medium transition-colors ${
                  currentPath === link.path
                    ? 'bg-[#ECFDF5] font-semibold text-[#15803D]'
                    : 'text-[#111E15] hover:bg-[#F7FAF7]'
                }`}
              >
                {link.label}
              </a>
            ))}
          </div>

          <div className="border-t border-[#E2EAE4] pt-4">
            <p className="px-3 text-[11px] font-medium text-[#64766A]">More portals</p>
            <div className="mt-2 flex flex-col gap-1">
              {MOBILE_SECONDARY_LINKS.map((link) => (
                <a
                  key={link.path}
                  href={link.path}
                  onClick={(e) => {
                    e.preventDefault();
                    go(link.path);
                  }}
                  className={`min-h-[40px] flex items-center rounded-xl px-3 text-sm transition-colors ${
                    currentPath === link.path
                      ? 'bg-[#ECFDF5] font-semibold text-[#15803D]'
                      : 'text-[#4B5D51] hover:bg-[#F7FAF7] hover:text-[#111E15]'
                  }`}
                >
                  {link.label}
                </a>
              ))}
            </div>
          </div>
        </nav>

        <div className="mt-auto space-y-2.5 border-t border-[#E2EAE4] pt-4">
          <button
            type="button"
            onClick={() => go('/cart')}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#CBD7CE] bg-white text-sm font-medium text-[#111E15]"
          >
            <ShoppingBag className="h-4 w-4 text-[#15803D]" />
            Shopping Cart
          </button>
          {isSignedIn ? (
            <button
              type="button"
              onClick={() => go('/dashboard')}
              className="min-h-[44px] w-full rounded-xl bg-[#15803D] text-sm font-semibold text-white hover:bg-[#14532D]"
            >
              Open Dashboard
            </button>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => go('/login')}
                className="min-h-[44px] rounded-xl border border-[#CBD7CE] bg-white text-sm font-medium text-[#15803D]"
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => go('/register')}
                className="min-h-[44px] rounded-xl bg-[#15803D] text-sm font-semibold text-white hover:bg-[#14532D]"
              >
                Join AgriGo
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const Header: React.FC<{
  currentPath: string;
  onNavigate: (path: string) => void;
}> = ({ currentPath, onNavigate }) => {
  const { firebaseUser, cart } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <>
      <header
        className={`sticky top-0 z-40 border-b bg-white/95 backdrop-blur-md transition-all duration-300 ${
          scrolled
            ? 'border-[#E2EAE4] shadow-[0_6px_22px_-16px_rgba(17,30,21,0.18)]'
            : 'border-[#E2EAE4]/80'
        }`}
      >
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-8 px-5 sm:px-6">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-[#14532D] transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
          >
            <AgriGoLogo className="h-9 w-9" />
            AgriGo
          </a>

          <MainNavigation
            currentPath={currentPath}
            transparent={false}
            onNavigate={onNavigate}
          />

          <div className="hidden items-center gap-3 md:flex shrink-0">
            <a
              href="/cart"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/cart');
              }}
              aria-label={`Shopping cart (${cart.length})`}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E2EAE4] bg-[#F7FAF7] px-3 text-xs font-medium text-[#111E15] transition-colors hover:border-[#CBD7CE] hover:bg-[#ECFDF5] whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="h-4 w-4 text-[#15803D]" />
              <span className="font-mono tabular-nums">{cart.length}</span>
            </a>
            {firebaseUser ? (
              <button
                type="button"
                onClick={() => onNavigate('/dashboard')}
                className="h-9 rounded-xl bg-[#15803D] px-4 text-xs font-semibold text-white shadow-[0_6px_16px_-10px_rgba(21,128,61,0.65)] transition-all duration-200 hover:bg-[#14532D] active:scale-[0.985] whitespace-nowrap shrink-0"
              >
                Dashboard
              </button>
            ) : (
              <>
                <a
                  href="/login"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/login');
                  }}
                  className="px-2 text-xs font-medium text-[#4B5D51] transition-colors hover:text-[#15803D] whitespace-nowrap shrink-0"
                >
                  Sign in
                </a>
                <button
                  type="button"
                  onClick={() => onNavigate('/register')}
                  className="h-9 rounded-xl bg-[#15803D] px-4 text-xs font-semibold text-white shadow-[0_6px_16px_-10px_rgba(21,128,61,0.65)] transition-all duration-200 hover:bg-[#14532D] active:scale-[0.985] whitespace-nowrap shrink-0"
                >
                  Join AgriGo
                </button>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-[#15803D] transition-colors hover:bg-[#F0F6F1] md:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>

        <ScrollProgressBar />
      </header>

      <MobileNavigation
        open={mobileOpen}
        currentPath={currentPath}
        isSignedIn={Boolean(firebaseUser)}
        onClose={() => setMobileOpen(false)}
        onNavigate={onNavigate}
      />
    </>
  );
};
