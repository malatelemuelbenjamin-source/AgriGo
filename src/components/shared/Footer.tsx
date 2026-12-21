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
      className="text-xs text-[#4E5D53] transition-colors hover:text-[#14532D]"
    >
      {label}
    </a>
  );

  return (
    <footer className="border-t border-[#E0E5DC] bg-white py-12">
      <div className="mx-auto grid max-w-[1200px] gap-8 px-5 sm:grid-cols-2 sm:px-6 lg:grid-cols-4">
        <div>
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="flex items-center gap-2 font-display text-lg font-semibold text-[#14532D]"
          >
            <AgriGoLogo className="h-6 w-6" />
            AgriGo
          </a>
          <p className="mt-2.5 text-xs leading-relaxed text-[#4E5D53]">
            Grow More. Earn More. Connect More. Built for Filipino farmers, buyers, and rural
            communities starting in Marinduque, Philippines.
          </p>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-[#142119]">Platform</h3>
          <ul className="mt-3 space-y-2">
            <li>{link('/', 'Home')}</li>
            <li>{link('/marketplace', 'Marketplace')}</li>
            <li>{link('/farmers', 'Discover Farmers')}</li>
            <li>{link('/dashboard', 'Dashboard')}</li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-[#142119]">Company & Support</h3>
          <ul className="mt-3 space-y-2">
            <li>{link('/about', 'About AgriGo')}</li>
            <li>{link('/contact', 'Contact & Support')}</li>
            <li>{link('/help', 'Help Center')}</li>
          </ul>
        </div>

        <div>
          <h3 className="text-sm font-semibold text-[#142119]">Policies</h3>
          <ul className="mt-3 space-y-2">
            <li>{link('/privacy', 'Privacy Policy')}</li>
            <li>{link('/terms', 'Terms and Conditions')}</li>
            <li className="pt-1 text-[11px] text-[#795548]">
              Independent platform. Official social media channels will be listed upon publication.
            </li>
          </ul>
        </div>
      </div>

      <div className="mx-auto mt-10 max-w-[1200px] border-t border-[#E0E5DC] px-5 pt-6 text-xs text-[#4E5D53] sm:px-6">
        © {new Date().getFullYear()} AgriGo · Marinduque, Philippines.
      </div>
    </footer>
  );
};
