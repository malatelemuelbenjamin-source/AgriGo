import React, { useEffect, useState } from 'react';
import { ArrowRight, MapPin } from 'lucide-react';
import { HERO_IMAGE, INTERCROPPING_IMAGE } from '../../lib/constants';
import { PWAInstallButton } from '../ui/Primitives';
import { usePrefersReducedMotion } from './MotionPrimitives';

interface HeroSectionProps {
  onJoinFarmer: () => void;
  onExploreMarketplace: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  onJoinFarmer,
  onExploreMarketplace,
}) => {
  const reduced = usePrefersReducedMotion();
  const [scrollY, setScrollY] = useState(0);

  useEffect(() => {
    if (reduced) {
      setScrollY(0);
      return;
    }
    let rafId = 0;
    const onScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        setScrollY(Math.min(480, window.scrollY));
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
    };
  }, [reduced]);

  const isMobileParallax = typeof window !== 'undefined' && window.innerWidth < 768;
  const mediaShift = reduced ? 0 : scrollY * (isMobileParallax ? 0.12 : 0.24);
  const floatShift = reduced ? 0 : scrollY * -0.08;

  return (
    <section className="relative overflow-hidden border-b border-[#E2EAE4] bg-gradient-to-br from-white via-[#F5FBF6] to-[#EAF5ED] py-12 sm:py-16 lg:py-20">
      {/* Subtle organic botanical radial accents (clean & restrained) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full bg-[#22C55E]/10 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -left-24 h-80 w-80 rounded-full bg-[#F59E0B]/8 blur-3xl"
      />

      <div className="relative z-10 mx-auto grid w-full max-w-[1200px] items-center gap-10 px-5 sm:px-6 lg:grid-cols-12 lg:gap-12">
        {/* Left Copy Column */}
        <div className="lg:col-span-6">
          <p
            className="agrigo-hero-fade inline-flex items-center gap-2 text-xs font-semibold text-[#15803D]"
            style={{ animationDelay: '100ms' }}
          >
            <MapPin className="h-3.5 w-3.5 shrink-0" />
            Marinduque, Philippines · Built for nationwide growth
          </p>

          <h1 className="mt-4 font-display text-[2.25rem] font-extrabold leading-[1.08] tracking-[-0.03em] text-[#111E15] sm:text-5xl lg:text-[3.4rem]">
            <span className="agrigo-hero-mask block">
              <span className="agrigo-hero-line block" style={{ animationDelay: '180ms' }}>
                Growing Philippine
              </span>
            </span>
            <span className="agrigo-hero-mask block">
              <span className="agrigo-hero-line block" style={{ animationDelay: '280ms' }}>
                Agriculture Through
              </span>
            </span>
            <span className="agrigo-hero-mask block">
              <span
                className="agrigo-hero-line block text-[#15803D]"
                style={{ animationDelay: '380ms' }}
              >
                Technology.
              </span>
            </span>
          </h1>

          <p
            className="agrigo-hero-fade mt-5 max-w-lg text-base leading-relaxed text-[#4B5D51] sm:text-[1.05rem]"
            style={{ animationDelay: '480ms' }}
          >
            Connecting farmers, buyers, cooperatives and agricultural communities through one
            intelligent agricultural ecosystem.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onJoinFarmer}
              style={{ animationDelay: '580ms' }}
              className="agrigo-hero-pop group inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#15803D] px-6 py-3 text-sm font-semibold text-white shadow-[0_12px_26px_-10px_rgba(21,128,61,0.55)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#14532D] active:scale-[0.985] whitespace-nowrap"
            >
              Register Your Farm
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
            </button>
            <button
              type="button"
              onClick={onExploreMarketplace}
              style={{ animationDelay: '660ms' }}
              className="agrigo-hero-fade inline-flex min-h-[48px] items-center justify-center rounded-xl border border-[#CBD7CE] bg-white px-6 py-3 text-sm font-semibold text-[#111E15] shadow-[0_2px_10px_-6px_rgba(17,30,21,0.12)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#15803D]/50 hover:bg-[#F7FAF7] active:scale-[0.985] whitespace-nowrap"
            >
              Explore Marketplace
            </button>
            <div className="agrigo-hero-fade" style={{ animationDelay: '740ms' }}>
              <PWAInstallButton />
            </div>
          </div>

          <p
            className="agrigo-hero-fade mt-6 text-xs text-[#64766A]"
            style={{ animationDelay: '820ms' }}
          >
            Free farmer registration · Direct farm-to-buyer commerce · Mobile-first PWA
          </p>
        </div>

        {/* Right Clean Showcase Visual Column */}
        <div className="relative lg:col-span-6">
          <div
            className="will-change-transform"
            style={
              reduced ? undefined : { transform: `translate3d(0, ${(mediaShift * 0.25).toFixed(1)}px, 0)` }
            }
          >
            <div className="agrigo-hero-fade overflow-hidden rounded-3xl border border-[#E2EAE4] bg-white p-2.5 shadow-[0_26px_60px_-28px_rgba(20,83,45,0.24)]" style={{ animationDelay: '240ms' }}>
              <div className="aspect-[16/11] w-full overflow-hidden rounded-2xl bg-[#ECFDF5]">
                <img
                  src={HERO_IMAGE}
                  alt="Filipino smallholder farmer inspecting freshly harvested coconuts with a tablet inside an intercropped plantation in Marinduque"
                  referrerPolicy="no-referrer"
                  className="agrigo-hero-media h-full w-full object-cover object-[center_28%]"
                />
              </div>
            </div>
          </div>

          {/* Compact Foreground Intercropping Feature Card */}
          <div
            className="mt-4 will-change-transform sm:mt-0 sm:absolute sm:-bottom-5 sm:-left-5 sm:max-w-[270px] lg:-left-8"
            style={
              reduced ? undefined : { transform: `translate3d(0, ${(floatShift * 0.5).toFixed(1)}px, 0)` }
            }
          >
            <div className="agrigo-hero-fade" style={{ animationDelay: '520ms' }}>
              <div className="agrigo-float-gentle flex items-center gap-3 rounded-2xl border border-[#E2EAE4] bg-white p-3 shadow-[0_18px_40px_-18px_rgba(17,30,21,0.22)] sm:flex-col sm:items-stretch sm:gap-2.5">
                <div className="h-16 w-20 shrink-0 overflow-hidden rounded-xl sm:aspect-[16/9] sm:h-auto sm:w-full">
                  <img
                    src={INTERCROPPING_IMAGE}
                    alt="Diversified coconut intercropping beds in Marinduque"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-700 hover:scale-105"
                  />
                </div>
                <div className="min-w-0 sm:px-0.5 sm:pb-0.5">
                  <p className="text-[11px] font-semibold text-[#15803D]">
                    Field Focus · Marinduque
                  </p>
                  <p className="mt-0.5 text-xs font-bold leading-snug text-[#111E15]">
                    Grow More. Earn More. Connect More.
                  </p>
                  <p className="mt-0.5 hidden text-[11px] leading-relaxed text-[#4B5D51] sm:block">
                    Built around coconut intercropping, direct market access, and transparent local trade.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Subtle Scroll Anchor */}
      <a
        href="#agrigo-metrics"
        aria-label="Scroll to explore AgriGo"
        style={{ animationDelay: '900ms' }}
        className="agrigo-hero-fade sr-only"
      >
        Scroll
      </a>
    </section>
  );
};
