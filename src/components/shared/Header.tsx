import React, { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { AgriGoLogo } from '../ui/Primitives';

const PUBLIC_NAV_LINKS = [
  { path: '/', label: 'Home' },
  { path: '/marketplace', label: 'Marketplace' },
  { path: '/farmers', label: 'Farmers' },
  { path: '/community', label: 'Community' },
  { path: '/organizations', label: 'Orgs' },
  { path: '/government', label: 'Gov' },
  { path: '/about', label: 'About' },
  { path: '/contact', label: 'Contact' },
];

export const MainNavigation: React.FC<{
  currentPath: string;
  onNavigate: (path: string) => void;
}> = ({ currentPath, onNavigate }) => (
  <nav className="hidden items-center gap-5 text-sm font-medium text-[#4E5D53] md:flex" aria-label="Primary">
    {PUBLIC_NAV_LINKS.map((link) => {
      const active = currentPath === link.path;
      return (
        <a
          key={link.path}
          href={link.path}
          onClick={(e) => {
            e.preventDefault();
            onNavigate(link.path);
          }}
          className={`transition-colors whitespace-nowrap shrink-0 hover:text-[#14532D] ${
            active ? 'font-semibold text-[#14532D] underline decoration-[#22C55E] decoration-2 underline-offset-8' : ''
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
      className="fixed inset-0 z-50 flex bg-[#142119]/45 md:hidden"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Mobile navigation"
    >
      <div
        className="flex h-full w-72 flex-col bg-[#FAFAF5] p-5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E0E5DC] pb-4">
          <span className="flex items-center gap-2 font-display text-lg font-semibold text-[#14532D]">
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

        <nav className="mt-5 flex flex-col gap-1">
          {PUBLIC_NAV_LINKS.map((link) => (
            <a
              key={link.path}
              href={link.path}
              onClick={(e) => {
                e.preventDefault();
                go(link.path);
              }}
              className={`rounded-lg px-3 py-2.5 text-sm font-medium ${
                currentPath === link.path
                  ? 'bg-[#ECFDF3] text-[#14532D]'
                  : 'text-[#4E5D53] hover:bg-white hover:text-[#142119]'
              }`}
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="mt-auto space-y-2.5 border-t border-[#E0E5DC] pt-4">
          <button
            type="button"
            onClick={() => go('/cart')}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#E0E5DC] bg-white py-2.5 text-sm font-medium text-[#142119]"
          >
            <ShoppingBag className="h-4 w-4 text-[#14532D]" />
            Shopping Cart
          </button>
          {isSignedIn ? (
            <button
              type="button"
              onClick={() => go('/dashboard')}
              className="w-full rounded-lg bg-[#14532D] py-2.5 text-sm font-medium text-white"
            >
              Open Dashboard
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => go('/login')}
                className="w-full rounded-lg border border-[#14532D]/25 bg-white py-2.5 text-sm font-medium text-[#14532D]"
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => go('/register')}
                className="w-full rounded-lg bg-[#14532D] py-2.5 text-sm font-medium text-white"
              >
                Join AgriGo
              </button>
            </>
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
      <header className="sticky top-0 z-40 border-b border-[#E0E5DC] bg-[#FAFAF5]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-6 px-5 py-3.5 sm:px-6">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="flex items-center gap-2 font-display text-lg font-semibold tracking-tight text-[#14532D] whitespace-nowrap shrink-0"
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
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E0E5DC] bg-white px-3 py-2 text-xs font-medium text-[#142119] hover:bg-[#ECFDF3] whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="h-4 w-4 text-[#14532D]" />
              <span className="font-mono tabular-nums">{cart.length}</span>
            </a>
            {firebaseUser ? (
              <button
                type="button"
                onClick={() => onNavigate('/dashboard')}
                className="rounded-lg bg-[#14532D] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0F3F22] whitespace-nowrap shrink-0"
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
                  className="text-sm font-medium text-[#14532D] hover:underline whitespace-nowrap shrink-0"
                >
                  Login
                </a>
                <button
                  type="button"
                  onClick={() => onNavigate('/register')}
                  className="rounded-lg bg-[#14532D] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0F3F22] whitespace-nowrap shrink-0"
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
            className="rounded-lg p-2 text-[#14532D] hover:bg-white md:hidden"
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
