import React, { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { AgriGoLogo } from '../ui/Primitives';

const PRIMARY_NAV_LINKS = [
  { path: '/marketplace', label: 'Marketplace' },
  { path: '/farmers', label: 'Farmers' },
  { path: '/community', label: 'Community' },
  { path: '/organizations', label: 'Organizations' },
  { path: '/about', label: 'About' },
];

const MOBILE_SECONDARY_LINKS = [
  { path: '/', label: 'Home' },
  { path: '/government', label: 'Government Portal' },
  { path: '/rider/register', label: 'Delivery Riders' },
  { path: '/contact', label: 'Contact & Support' },
  { path: '/help', label: 'Help Center' },
];

export const MainNavigation: React.FC<{
  currentPath: string;
  onNavigate: (path: string) => void;
}> = ({ currentPath, onNavigate }) => (
  <nav className="hidden items-center gap-7 text-sm font-medium text-[#4E5D53] md:flex" aria-label="Primary">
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
          className={`relative py-1 transition-colors whitespace-nowrap shrink-0 hover:text-[#14532D] ${
            active
              ? 'font-semibold text-[#14532D] after:absolute after:right-0 after:bottom-0 after:left-0 after:h-[2px] after:rounded-full after:bg-[#14532D]'
              : ''
          }`}
        >
          {link.label}
        </a>
      );
    })}
  </nav>
);

export const MobileNavigation: React.FC<{
  open: boolean;
  currentPath: string;
  isSignedIn: boolean;
  onClose: () => void;
  onNavigate: (path: string) => void;
}> = ({ open, currentPath, isSignedIn, onClose, onNavigate }) => {
  if (!open) return null;
  const go = (path: string) => {
    onNavigate(path);
    onClose();
  };
  return (
    <div
      className="fixed inset-0 z-50 flex bg-[#142119]/45 backdrop-blur-[2px] md:hidden"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Mobile navigation"
    >
      <div
        className="agrigo-enter flex h-full w-76 max-w-[85vw] flex-col bg-[#FAFAF5] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E0E5DC] pb-4">
          <span className="flex items-center gap-2.5 font-display text-lg font-semibold text-[#14532D]">
            <AgriGoLogo className="h-6 w-6" />
            AgriGo
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation menu"
            className="rounded-lg p-2 text-[#4E5D53] hover:bg-white"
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
                className={`min-h-[42px] flex items-center rounded-lg px-3 text-sm font-medium ${
                  currentPath === link.path
                    ? 'bg-[#ECFDF3] text-[#14532D]'
                    : 'text-[#142119] hover:bg-white'
                }`}
              >
                {link.label}
              </a>
            ))}
          </div>

          <div className="border-t border-[#E0E5DC] pt-4">
            <p className="px-3 text-[11px] font-medium text-[#68756C]">More portals</p>
            <div className="mt-2 flex flex-col gap-1">
              {MOBILE_SECONDARY_LINKS.map((link) => (
                <a
                  key={link.path}
                  href={link.path}
                  onClick={(e) => {
                    e.preventDefault();
                    go(link.path);
                  }}
                  className={`min-h-[40px] flex items-center rounded-lg px-3 text-sm ${
                    currentPath === link.path
                      ? 'bg-[#ECFDF3] font-medium text-[#14532D]'
                      : 'text-[#4E5D53] hover:bg-white hover:text-[#142119]'
                  }`}
                >
                  {link.label}
                </a>
              ))}
            </div>
          </div>
        </nav>

        <div className="mt-auto space-y-2.5 border-t border-[#E0E5DC] pt-4">
          <button
            type="button"
            onClick={() => go('/cart')}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-[#C9D2C4] bg-white text-sm font-medium text-[#142119]"
          >
            <ShoppingBag className="h-4 w-4 text-[#14532D]" />
            Shopping Cart
          </button>
          {isSignedIn ? (
            <button
              type="button"
              onClick={() => go('/dashboard')}
              className="min-h-[44px] w-full rounded-lg bg-[#14532D] text-sm font-medium text-white"
            >
              Open Dashboard
            </button>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => go('/login')}
                className="min-h-[44px] rounded-lg border border-[#C9D2C4] bg-white text-sm font-medium text-[#14532D]"
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => go('/register')}
                className="min-h-[44px] rounded-lg bg-[#14532D] text-sm font-medium text-white"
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

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[#E0E5DC]/90 bg-[#FAFAF5]/92 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-8 px-5 sm:px-6">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="flex items-center gap-2.5 font-display text-lg font-semibold tracking-tight text-[#14532D] whitespace-nowrap shrink-0"
          >
            <AgriGoLogo className="h-6 w-6" />
            AgriGo
          </a>

          <MainNavigation currentPath={currentPath} onNavigate={onNavigate} />

          <div className="hidden items-center gap-3 md:flex shrink-0">
            <a
              href="/cart"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/cart');
              }}
              aria-label={`Shopping cart (${cart.length})`}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-[#142119] transition-colors hover:bg-[#F3F4EE] whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="h-4 w-4 text-[#14532D]" />
              <span className="font-mono tabular-nums">{cart.length}</span>
            </a>
            {firebaseUser ? (
              <button
                type="button"
                onClick={() => onNavigate('/dashboard')}
                className="h-9 rounded-lg bg-[#14532D] px-4 text-xs font-medium text-white transition-all duration-150 hover:bg-[#0F3F22] active:scale-[0.985] whitespace-nowrap shrink-0"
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
                  className="px-2 text-xs font-medium text-[#4E5D53] transition-colors hover:text-[#14532D] whitespace-nowrap shrink-0"
                >
                  Sign in
                </a>
                <button
                  type="button"
                  onClick={() => onNavigate('/register')}
                  className="h-9 rounded-lg bg-[#14532D] px-4 text-xs font-medium text-white transition-all duration-150 hover:bg-[#0F3F22] active:scale-[0.985] whitespace-nowrap shrink-0"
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
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[#14532D] hover:bg-white md:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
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
