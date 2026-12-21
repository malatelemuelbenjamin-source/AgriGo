import React from 'react';
import { AgriGoLogo } from '../ui/Primitives';

export const Footer: React.FC<{ onNavigate: (path: string) => void }> = ({ onNavigate }) => {
  const link = (path: string, label: string) => (
    <a
      href={path}
      onClick={(e) => {
        e.preventDefault();
        onNavigate(path);
      }}
      className="text-sm text-[#4E5D53] transition-colors hover:text-[#14532D]"
    >
      {label}
    </a>
  );

  return (
    <footer className="border-t border-[#E0E5DC] bg-white">
      <div className="mx-auto grid max-w-[1200px] gap-10 px-5 py-14 sm:grid-cols-2 sm:px-6 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="inline-flex items-center gap-2.5 font-display text-xl font-semibold text-[#14532D]"
          >
            <AgriGoLogo className="h-7 w-7" />
            AgriGo
          </a>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-[#4E5D53]">
            Technology for farmers. Opportunities for communities. Growth for Philippine
            agriculture—starting in Marinduque.
          </p>
          <p className="mt-4 text-xs text-[#68756C]">
            Grow More. Earn More. Connect More.
          </p>
        </div>

        <div className="lg:col-span-2">
          <h3 className="text-xs font-semibold text-[#142119]">Marketplace</h3>
          <ul className="mt-3.5 space-y-2.5">
            <li>{link('/marketplace', 'Browse Produce')}</li>
            <li>{link('/farmers', 'Local Farmers')}</li>
            <li>{link('/rider/register', 'Delivery Riders')}</li>
            <li>{link('/dashboard', 'Farmer Dashboard')}</li>
          </ul>
        </div>

        <div className="lg:col-span-3">
          <h3 className="text-xs font-semibold text-[#142119]">Ecosystem & Portals</h3>
          <ul className="mt-3.5 space-y-2.5">
            <li>{link('/community', 'Farmer Community')}</li>
            <li>{link('/organizations', 'Cooperatives & Orgs')}</li>
            <li>{link('/government', 'Government Portal')}</li>
            <li>{link('/dashboard/ai-assistant', 'AI Assistant')}</li>
          </ul>
        </div>

        <div className="lg:col-span-3">
          <h3 className="text-xs font-semibold text-[#142119]">Company & Policies</h3>
          <ul className="mt-3.5 space-y-2.5">
            <li>{link('/about', 'About AgriGo')}</li>
            <li>{link('/contact', 'Contact & Support')}</li>
            <li>{link('/help', 'Help Center')}</li>
            <li>{link('/privacy', 'Privacy Policy')}</li>
            <li>{link('/terms', 'Terms & Conditions')}</li>
          </ul>
        </div>
      </div>

      <div className="border-t border-[#E0E5DC] bg-[#FAFAF5]/70">
        <div className="mx-auto flex max-w-[1200px] flex-col justify-between gap-2 px-5 py-5 text-xs text-[#68756C] sm:flex-row sm:items-center sm:px-6">
          <span>© {new Date().getFullYear()} AgriGo · Marinduque, Philippines.</span>
          <span>
            Independent agricultural platform. Not affiliated with any government agency without formal authorization.
          </span>
        </div>
      </div>
    </footer>
  );
};
