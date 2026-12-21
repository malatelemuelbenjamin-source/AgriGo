import React from 'react';
import { LANDSCAPE_IMAGE, ROLE_META } from '../lib/constants';
import type { UserRole } from '../lib/types';
import { FeatureCard } from '../components/shared/Cards';
import { PrimaryButton, SecondaryButton } from '../components/shared/Buttons';
import { SectionHeader } from '../components/ui/Primitives';
import { ParallaxMedia, Reveal } from '../components/shared/MotionPrimitives';

export const AboutPage: React.FC<{ onNavigate: (path: string) => void }> = ({ onNavigate }) => (
  <div className="agrigo-enter mx-auto max-w-[1200px] space-y-16 px-5 py-14 sm:px-6 md:py-20">
    <div className="grid items-stretch gap-10 lg:grid-cols-12">
      <Reveal variant="left" className="flex flex-col justify-center lg:col-span-6">
        <p className="text-xs font-semibold text-[#15803D]">About AgriGo</p>
        <h1 className="mt-3 font-display text-4xl font-extrabold tracking-tight text-[#111E15] sm:text-5xl">
          Grow More. Earn More. Connect More.
        </h1>
        <p className="mt-5 text-sm leading-relaxed text-[#4B5D51] sm:text-base">
          AgriGo is an agricultural technology ecosystem launching in Marinduque, Philippines with
          the long-term vision of connecting rural growers and buyers nationwide. We focus on
          practical, mobile-friendly tools that strengthen direct market access, crop
          diversification, and agricultural entrepreneurship.
        </p>
        <p className="mt-3 text-sm leading-relaxed text-[#4B5D51]">
          We operate transparently: no fabricated farmers, no fake sales statistics, and no
          unverified government affiliation claims. Basic farmer registration remains free.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <PrimaryButton onClick={() => onNavigate('/register')}>Join AgriGo</PrimaryButton>
          <SecondaryButton onClick={() => onNavigate('/marketplace')}>
            Explore Marketplace
          </SecondaryButton>
        </div>
      </Reveal>

      <Reveal variant="right" delay={100} className="lg:col-span-6">
        <ParallaxMedia
          src={LANDSCAPE_IMAGE}
          alt="Agricultural landscape in Marinduque, Philippines"
          strength={18}
          className="h-full min-h-[280px] rounded-3xl border border-[#E2EAE4] bg-[#F0F6F1] shadow-[0_20px_48px_-28px_rgba(21,128,61,0.2)]"
        />
      </Reveal>
    </div>

    <div className="border-t border-[#E2EAE4] pt-14">
      <Reveal>
        <SectionHeader
          kicker="Ecosystem participation"
          title="Roles across the ecosystem"
          description="Every role has clear responsibilities and data boundaries enforced across the platform."
        />
      </Reveal>
      <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {(Object.keys(ROLE_META) as UserRole[]).map((role, idx) => (
          <Reveal key={role} delay={(idx % 3) * 80}>
            <FeatureCard
              step={`0${idx + 1}`}
              title={ROLE_META[role].label}
              description={ROLE_META[role].description}
            />
          </Reveal>
        ))}
        <Reveal delay={160}>
          <FeatureCard
            step={`0${Object.keys(ROLE_META).length + 1}`}
            title="Administrator"
            description="Protected platform governance role for manual verification review, policy enforcement, and ecosystem configuration. Cannot be self-assigned."
          />
        </Reveal>
      </div>
    </div>
  </div>
);
