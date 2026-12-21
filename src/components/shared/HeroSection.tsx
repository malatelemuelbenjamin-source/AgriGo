import React from 'react';
import { ArrowRight } from 'lucide-react';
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
  <section className="mx-auto max-w-[1200px] px-5 pt-10 pb-12 sm:px-6 md:pt-14 md:pb-16">
    <div className="grid items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
      <div className="flex flex-col justify-center lg:col-span-6">
        <p className="text-xs font-semibold tracking-wide text-[#795548]">
          Marinduque, Philippines · Built for nationwide growth
        </p>
        <h1 className="mt-4 max-w-xl text-balance text-4xl font-semibold leading-[1.06] tracking-tight text-[#14532D] sm:text-5xl lg:text-[3.45rem]">
          Growing Philippine Agriculture Through Technology.
        </h1>
        <p className="mt-5 max-w-lg text-base leading-relaxed text-[#4E5D53]">
          Connecting farmers, buyers, cooperatives and agricultural communities through one
          intelligent agricultural platform.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <PrimaryButton onClick={onJoinFarmer}>
            Register Your Farm
            <ArrowRight className="h-4 w-4" />
          </PrimaryButton>
          <SecondaryButton onClick={onExploreMarketplace}>Explore Marketplace</SecondaryButton>
          <PWAInstallButton />
        </div>
        <p className="mt-7 text-xs text-[#68756C]">
          Free farmer registration · Direct farm-to-buyer commerce · Mobile-first PWA
        </p>
      </div>

      <div className="lg:col-span-6">
        <div className="relative h-full overflow-hidden rounded-2xl bg-[#14532D]/10">
          <img
            src={HERO_IMAGE}
            alt="Filipino smallholder farmer inspecting freshly harvested coconuts with a tablet inside an intercropped plantation in Marinduque"
            referrerPolicy="no-referrer"
            className="h-full min-h-[290px] w-full object-cover lg:min-h-[440px]"
          />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#142119]/75 via-[#142119]/25 to-transparent p-5 sm:p-6">
            <p className="text-xs font-medium text-[#FAFAF5]/95">
              Grow More. Earn More. Connect More.
            </p>
            <p className="mt-0.5 text-[11px] text-[#FAFAF5]/80">
              Coconut intercropping · Boac, Marinduque
            </p>
          </div>
        </div>
      </div>
    </div>
  </section>
);
