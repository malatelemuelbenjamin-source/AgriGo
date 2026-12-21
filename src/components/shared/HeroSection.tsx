import React from 'react';
import { HERO_IMAGE } from '../../lib/constants';
import { PrimaryButton, SecondaryButton } from './Buttons';
import { PWAInstallButton } from '../ui/Primitives';

interface HeroSectionProps {
  onJoinFarmer: () => void;
  onExploreMarketplace: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  onJoinFarmer,
  onExploreMarketplace,
}) => (
  <section className="mx-auto max-w-[1200px] px-5 py-12 sm:px-6 md:py-20">
    <div className="grid items-stretch gap-10 lg:grid-cols-12">
      <div className="flex flex-col justify-center lg:col-span-6">
        <p className="text-xs font-medium text-[#795548]">
          Marinduque, Philippines · Nationwide expansion ready
        </p>
        <h1 className="mt-4 max-w-xl text-balance text-4xl font-semibold leading-[1.08] tracking-tight text-[#14532D] sm:text-5xl lg:text-[3.5rem]">
          Grow More. Earn More. Connect More.
        </h1>
        <p className="mt-5 max-w-lg text-base leading-relaxed text-[#4E5D53]">
          Empowering Filipino farmers through technology, agricultural entrepreneurship, and direct
          connections to buyers.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <PrimaryButton onClick={onJoinFarmer}>Join as Farmer</PrimaryButton>
          <SecondaryButton onClick={onExploreMarketplace}>Explore Marketplace</SecondaryButton>
          <PWAInstallButton />
        </div>
        <p className="mt-6 text-xs text-[#4E5D53]">
          Free farmer registration · Transparent direct trade · Mobile-first agricultural platform
        </p>
      </div>

      <div className="lg:col-span-6">
        <div className="h-full overflow-hidden rounded-2xl border border-[#E0E5DC] bg-[#ECFDF3]">
          <img
            src={HERO_IMAGE}
            alt="Philippine coconut palm groves intercropped with bananas and fresh vegetables in Marinduque"
            referrerPolicy="no-referrer"
            className="h-full min-h-[280px] w-full object-cover lg:min-h-[430px]"
          />
        </div>
      </div>
    </div>
  </section>
);
