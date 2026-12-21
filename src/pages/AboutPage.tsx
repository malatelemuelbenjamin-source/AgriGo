import React from 'react';
import { HERO_IMAGE, ROLE_META } from '../lib/constants';
import type { UserRole } from '../lib/types';
import { FeatureCard } from '../components/shared/Cards';
import { PrimaryButton } from '../components/shared/Buttons';

export const AboutPage: React.FC<{ onNavigate: (path: string) => void }> = ({ onNavigate }) => (
  <div className="mx-auto max-w-[1200px] space-y-14 px-5 py-14 sm:px-6 md:py-16">
    <div className="grid items-stretch gap-10 lg:grid-cols-12">
      <div className="flex flex-col justify-center lg:col-span-6">
        <p className="text-xs font-medium text-[#795548]">About AgriGo</p>
        <h1 className="mt-3 text-4xl font-semibold tracking-tight text-[#14532D]">
          Grow More. Earn More. Connect More.
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-[#4E5D53]">
          AgriGo is an agricultural technology ecosystem launching in Marinduque, Philippines with
          the long-term vision of connecting rural growers and buyers nationwide. We focus on
          practical, mobile-friendly tools that strengthen direct market access, crop
          diversification, and agricultural entrepreneurship.
        </p>
        <p className="mt-3 text-sm leading-relaxed text-[#4E5D53]">
          We operate transparently: no fabricated farmers, no fake sales statistics, and no
          unverified government affiliation claims. Basic farmer registration remains free.
        </p>
        <div className="mt-6">
          <PrimaryButton onClick={() => onNavigate('/register')}>Join AgriGo</PrimaryButton>
        </div>
      </div>

      <div className="lg:col-span-6">
        <div className="h-full overflow-hidden rounded-2xl border border-[#E0E5DC]">
          <img
            src={HERO_IMAGE}
            alt="Agricultural landscape in Marinduque"
            referrerPolicy="no-referrer"
            className="h-full min-h-[260px] w-full object-cover"
          />
        </div>
      </div>
    </div>

    <div className="border-t border-[#E0E5DC] pt-12">
      <h2 className="text-2xl font-semibold text-[#142119]">Roles across the ecosystem</h2>
      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {(Object.keys(ROLE_META) as UserRole[]).map((role) => (
          <FeatureCard
            key={role}
            title={ROLE_META[role].label}
            description={ROLE_META[role].description}
          />
        ))}
        <FeatureCard
          title="Administrator"
          description="Protected platform governance role for manual verification review, policy enforcement, and ecosystem configuration. Cannot be self-assigned."
        />
      </div>
    </div>
  </div>
);
