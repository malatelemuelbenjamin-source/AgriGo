import React from 'react';
import { LANDSCAPE_IMAGE, ROLE_META } from '../lib/constants';
import type { UserRole } from '../lib/types';
import { FeatureCard } from '../components/shared/Cards';
import { PrimaryButton, SecondaryButton } from '../components/shared/Buttons';
import { SectionHeader } from '../components/ui/Primitives';

export const AboutPage: React.FC<{ onNavigate: (path: string) => void }> = ({ onNavigate }) => (
  <div className="agrigo-enter mx-auto max-w-[1200px] space-y-16 px-5 py-14 sm:px-6 md:py-20">
    <div className="grid items-stretch gap-10 lg:grid-cols-12">
      <div className="flex flex-col justify-center lg:col-span-6">
        <p className="text-xs font-medium text-[#795548]">About AgriGo</p>
        <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight text-[#14532D] sm:text-5xl">
          Grow More. Earn More. Connect More.
        </h1>
        <p className="mt-5 text-sm leading-relaxed text-[#4E5D53] sm:text-base">
          AgriGo is an agricultural technology ecosystem launching in Marinduque, Philippines with
          the long-term vision of connecting rural growers and buyers nationwide. We focus on
          practical, mobile-friendly tools that strengthen direct market access, crop
          diversification, and agricultural entrepreneurship.
        </p>
        <p className="mt-3 text-sm leading-relaxed text-[#4E5D53]">
          We operate transparently: no fabricated farmers, no fake sales statistics, and no
          unverified government affiliation claims. Basic farmer registration remains free.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <PrimaryButton onClick={() => onNavigate('/register')}>Join AgriGo</PrimaryButton>
          <SecondaryButton onClick={() => onNavigate('/marketplace')}>
            Explore Marketplace
          </SecondaryButton>
        </div>
      </div>

      <div className="lg:col-span-6">
        <div className="h-full overflow-hidden rounded-2xl border border-[#E0E5DC] bg-[#F3F4EE]">
          <img
            src={LANDSCAPE_IMAGE}
            alt="Agricultural landscape in Marinduque, Philippines"
            referrerPolicy="no-referrer"
            className="h-full min-h-[280px] w-full object-cover"
          />
        </div>
      </div>
    </div>

    <div className="border-t border-[#E0E5DC] pt-14">
      <SectionHeader
        kicker="Ecosystem participation"
        title="Roles across the ecosystem"
        description="Every role has clear responsibilities and data boundaries enforced across the platform."
      />
      <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {(Object.keys(ROLE_META) as UserRole[]).map((role, idx) => (
          <FeatureCard
            key={role}
            step={`0${idx + 1}`}
            title={ROLE_META[role].label}
            description={ROLE_META[role].description}
          />
        ))}
        <FeatureCard
          step={`0${Object.keys(ROLE_META).length + 1}`}
          title="Administrator"
          description="Protected platform governance role for manual verification review, policy enforcement, and ecosystem configuration. Cannot be self-assigned."
        />
      </div>
    </div>
  </div>
);
