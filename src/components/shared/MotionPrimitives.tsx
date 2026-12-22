import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Landmark,
  ShoppingBag,
  Sprout,
  Truck,
  Users,
} from 'lucide-react';
import { AgriGoLogo } from '../ui/Primitives';

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  return reduced;
}

export const Reveal: React.FC<{
  children: React.ReactNode;
  variant?: 'up' | 'left' | 'right' | 'scale';
  delay?: number;
  className?: string;
  threshold?: number;
}> = ({ children, variant = 'up', delay = 0, className = '', threshold = 0.14 }) => {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold, rootMargin: '0px 0px -36px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold]);

  const variantClass =
    variant === 'left'
      ? 'agrigo-reveal-left'
      : variant === 'right'
      ? 'agrigo-reveal-right'
      : variant === 'scale'
      ? 'agrigo-reveal-scale'
      : 'agrigo-reveal';

  return (
    <div
      ref={ref}
      className={`${variantClass} ${visible ? 'is-visible' : ''} ${className}`}
      style={delay > 0 ? { transitionDelay: `${delay}ms` } : undefined}
    >
      {children}
    </div>
  );
};

export const AnimatedCounter: React.FC<{
  value: number | null;
  duration?: number;
  suffix?: string;
  className?: string;
}> = ({ value, duration = 900, suffix = '', className = '' }) => {
  const ref = useRef<HTMLSpanElement>(null);
  const reduced = usePrefersReducedMotion();
  const [inView, setInView] = useState(false);
  const [display, setDisplay] = useState<number>(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          obs.disconnect();
        }
      },
      { threshold: 0.35 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (value === null || !inView) return;
    if (reduced || value === 0) {
      setDisplay(value);
      return;
    }
    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 4);
      setDisplay(Math.round(value * eased));
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [value, inView, reduced, duration]);

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {value === null ? '—' : `${display.toLocaleString('en-PH')}${suffix}`}
    </span>
  );
};

export const ScrollProgressBar: React.FC = () => {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    let rafId = 0;
    const update = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const pct = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      setProgress(pct);
    };
    const onScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute right-0 bottom-0 left-0 h-[2px] overflow-hidden bg-transparent"
    >
      <div
        className="h-full w-full origin-left bg-gradient-to-r from-[#15803D] via-[#22C55E] to-[#F59E0B]"
        style={{ transform: `scaleX(${progress})` }}
      />
    </div>
  );
};

export const ParallaxMedia: React.FC<{
  src: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  strength?: number;
  children?: React.ReactNode;
}> = ({ src, alt, className = '', imgClassName = '', strength = 24, children }) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    if (reduced) {
      setOffset(0);
      return;
    }
    let rafId = 0;
    const update = () => {
      const el = wrapperRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      const center = rect.top + rect.height / 2;
      const ratio = (center - vh / 2) / vh;
      const clamped = Math.max(-1, Math.min(1, ratio));
      const scale = window.innerWidth < 768 ? 0.45 : 1;
      setOffset(clamped * strength * scale);
    };
    const onScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
    };
  }, [reduced, strength]);

  return (
    <div ref={wrapperRef} className={`relative overflow-hidden ${className}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        className={`h-full w-full object-cover will-change-transform ${imgClassName}`}
        style={
          reduced
            ? undefined
            : { transform: `translate3d(0, ${offset.toFixed(1)}px, 0) scale(1.09)` }
        }
      />
      {children}
    </div>
  );
};

interface EcosystemParticipant {
  id: string;
  label: string;
  shortLabel: string;
  tagline: string;
  description: string;
  capabilities: string[];
  route: string;
  cta: string;
  icon: React.ComponentType<{ className?: string }>;
  cx: number;
  cy: number;
  note?: string;
}

const ECOSYSTEM_NODES: EcosystemParticipant[] = [
  {
    id: 'farmers',
    label: 'Farmers',
    shortLabel: 'Farmers',
    tagline: 'Direct digital farms & harvests',
    description:
      'Smallholder growers publish confirmed or upcoming harvests, organize coconut intercropping plans, log expenses, and track real net proceeds.',
    capabilities: [
      'Free verified farmer storefront',
      'Multi-cropping & harvest calendar',
      'AI agronomic guidance & photo checks',
    ],
    route: '/farmers',
    cta: 'Explore Farmer Directory',
    icon: Sprout,
    cx: 260,
    cy: 78,
  },
  {
    id: 'buyers',
    label: 'Buyers',
    shortLabel: 'Buyers',
    tagline: 'Fresh local sourcing',
    description:
      'Households, markets, and local businesses discover authentic harvests directly from growers with clear stock status and transparent order tracking.',
    capabilities: [
      'Category & municipality filters',
      'Atomic server-checked checkout',
      'Direct pickup or rider delivery',
    ],
    route: '/marketplace',
    cta: 'Browse Marketplace',
    icon: ShoppingBag,
    cx: 438,
    cy: 168,
  },
  {
    id: 'cooperatives',
    label: 'Cooperatives',
    shortLabel: 'Coops',
    tagline: 'Collective strength across barangays',
    description:
      'Farmer cooperatives organize verified members, coordinate group harvests, and share agricultural training opportunities across municipalities.',
    capabilities: [
      'Member directory & approvals',
      'Training & seminar publishing',
      'Shared crop & community updates',
    ],
    route: '/organizations',
    cta: 'View Cooperatives',
    icon: Users,
    cx: 438,
    cy: 342,
  },
  {
    id: 'institutions',
    label: 'Agricultural Institutions',
    shortLabel: 'Institutions',
    tagline: 'Public advisories & coordination',
    description:
      'An independent information portal where formally authorized offices can publish factual advisories and view aggregated, privacy-masked participation trends.',
    capabilities: [
      'Verified public advisory feed',
      'Privacy-masked municipality metrics',
      'Manual office verification queue',
    ],
    route: '/government',
    cta: 'Open Public Portal',
    icon: Landmark,
    cx: 260,
    cy: 428,
    note: 'AgriGo operates independently and never claims official government endorsement without documented authorization.',
  },
  {
    id: 'riders',
    label: 'Delivery Riders',
    shortLabel: 'Riders',
    tagline: 'Reliable local logistics',
    description:
      'Approved local riders connect farms to buyers across Marinduque municipalities with transparent delivery fees and consent-based tracking.',
    capabilities: [
      'Manual rider verification workflow',
      'Confirmed delivery & proof capture',
      'Clear per-delivery earnings ledger',
    ],
    route: '/rider/register',
    cta: 'Become a Rider',
    icon: Truck,
    cx: 82,
    cy: 342,
  },
  {
    id: 'organizations',
    label: 'Organizations',
    shortLabel: 'Orgs',
    tagline: 'Knowledge & community growth',
    description:
      'Associations and partner groups run farmer education events, post peer discussions, and share field-tested agricultural resources.',
    capabilities: [
      'Community Q&A and events hub',
      'Assistance info transparency',
      'Moderated farmer group spaces',
    ],
    route: '/community',
    cta: 'Join Community',
    icon: Building2,
    cx: 82,
    cy: 168,
  },
];

export const EcosystemExplorer: React.FC<{
  onNavigate: (path: string) => void;
}> = ({ onNavigate }) => {
  const [activeId, setActiveId] = useState<string>('farmers');
  const active = ECOSYSTEM_NODES.find((n) => n.id === activeId) || ECOSYSTEM_NODES[0];
  const ActiveIcon = active.icon;

  const hubX = 260;
  const hubY = 252;

  return (
    <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
      {/* Interactive Orbital Network Visualization */}
      <div className="lg:col-span-6">
        <div className="relative mx-auto aspect-[520/504] w-full max-w-[520px] rounded-3xl border border-[#E2EAE4] bg-gradient-to-b from-white via-[#F7FAF7] to-[#ECFDF5] p-3 shadow-[0_20px_50px_-34px_rgba(21,128,61,0.24)]">
          <svg
            viewBox="0 0 520 504"
            className="h-full w-full"
            role="img"
            aria-label="Interactive AgriGo agricultural ecosystem diagram"
          >
            {/* Subtle concentric rings */}
            <circle cx={hubX} cy={hubY} r="176" fill="none" stroke="#DCE7DF" strokeWidth="1" strokeDasharray="4 6" />
            <circle cx={hubX} cy={hubY} r="112" fill="none" stroke="#CEE0D3" strokeWidth="1" opacity="0.85" />

            {/* Outer ring links between adjacent participants */}
            {ECOSYSTEM_NODES.map((node, i) => {
              const next = ECOSYSTEM_NODES[(i + 1) % ECOSYSTEM_NODES.length];
              const isRelated = activeId === node.id || activeId === next.id;
              return (
                <line
                  key={`ring-${node.id}`}
                  x1={node.cx}
                  y1={node.cy}
                  x2={next.cx}
                  y2={next.cy}
                  stroke={isRelated ? '#22C55E' : '#DCE7DF'}
                  strokeWidth={isRelated ? 1.75 : 1}
                  strokeOpacity={isRelated ? 0.7 : 0.7}
                  className="transition-all duration-300"
                />
              );
            })}

            {/* Spoke lines connecting participants to AgriGo hub */}
            {ECOSYSTEM_NODES.map((node) => {
              const isActive = activeId === node.id;
              return (
                <g key={`spoke-${node.id}`}>
                  <line
                    x1={hubX}
                    y1={hubY}
                    x2={node.cx}
                    y2={node.cy}
                    stroke={isActive ? '#15803D' : '#CBD7CE'}
                    strokeWidth={isActive ? 2.5 : 1.25}
                    className="transition-all duration-300"
                  />
                  {isActive && (
                    <line
                      x1={hubX}
                      y1={hubY}
                      x2={node.cx}
                      y2={node.cy}
                      stroke="#F59E0B"
                      strokeWidth="2.2"
                      className="agrigo-dash-flow"
                    />
                  )}
                </g>
              );
            })}
          </svg>

          {/* Central AgriGo Hub */}
          <div
            className="pointer-events-none absolute top-1/2 left-1/2 flex h-[86px] w-[86px] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-2xl border border-[#15803D]/20 bg-[#15803D] text-white shadow-[0_14px_30px_-10px_rgba(21,128,61,0.5)] sm:h-[96px] sm:w-[96px]"
          >
            <AgriGoLogo className="h-10 w-10" />
            <span className="mt-1 font-display text-xs font-bold tracking-tight">AgriGo</span>
          </div>

          {/* Interactive Participant Nodes (HTML buttons for full accessibility) */}
          {ECOSYSTEM_NODES.map((node) => {
            const Icon = node.icon;
            const isActive = activeId === node.id;
            const leftPct = (node.cx / 520) * 100;
            const topPct = (node.cy / 504) * 100;

            return (
              <button
                key={node.id}
                type="button"
                onClick={() => setActiveId(node.id)}
                onMouseEnter={() => setActiveId(node.id)}
                onFocus={() => setActiveId(node.id)}
                aria-pressed={isActive}
                style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                className={`group absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1 rounded-xl border px-2.5 py-2 transition-all duration-300 sm:min-w-[88px] sm:px-3 sm:py-2.5 ${
                  isActive
                    ? 'z-20 scale-[1.08] border-[#15803D] bg-[#15803D] text-white shadow-[0_12px_28px_-10px_rgba(21,128,61,0.5)]'
                    : 'z-10 border-[#CBD7CE] bg-white text-[#111E15] shadow-xs hover:border-[#15803D]/50 hover:bg-[#ECFDF5]'
                }`}
              >
                <Icon
                  className={`h-4 w-4 sm:h-5 sm:w-5 transition-colors ${
                    isActive ? 'text-[#FCD34D]' : 'text-[#15803D]'
                  }`}
                />
                <span className="text-[10px] font-semibold leading-tight whitespace-nowrap sm:text-[11px]">
                  {node.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive Detail Panel + Tap Selector */}
      <div className="lg:col-span-6">
        <div className="mb-5 flex flex-wrap gap-2" role="tablist" aria-label="Ecosystem participants">
          {ECOSYSTEM_NODES.map((node) => {
            const isActive = activeId === node.id;
            return (
              <button
                key={node.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveId(node.id)}
                className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all duration-200 whitespace-nowrap ${
                  isActive
                    ? 'border-[#15803D] bg-[#15803D] text-white shadow-xs'
                    : 'border-[#E2EAE4] bg-white text-[#4B5D51] hover:border-[#15803D]/40 hover:text-[#15803D]'
                }`}
              >
                {node.label}
              </button>
            );
          })}
        </div>

        <div
          key={active.id}
          className="agrigo-enter rounded-2xl border border-[#E2EAE4] bg-white p-6 shadow-[0_18px_40px_-28px_rgba(17,30,21,0.18)] sm:p-8"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#ECFDF5] text-[#15803D]">
              <ActiveIcon className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs font-semibold text-[#15803D]">
                {active.tagline}
              </p>
              <h3 className="font-display text-2xl font-bold tracking-tight text-[#111E15]">
                {active.label}
              </h3>
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-[#4B5D51] sm:text-[15px]">
            {active.description}
          </p>

          <ul className="mt-5 space-y-2.5 border-t border-[#E2EAE4] pt-5">
            {active.capabilities.map((cap) => (
              <li key={cap} className="flex items-center gap-2.5 text-sm text-[#111E15]">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#22C55E]" />
                {cap}
              </li>
            ))}
          </ul>

          {active.note && (
            <p className="mt-4 rounded-xl bg-[#FFFBEB] px-3.5 py-2.5 text-[11px] leading-relaxed text-[#92400E]">
              {active.note}
            </p>
          )}

          <button
            type="button"
            onClick={() => onNavigate(active.route)}
            className="group mt-6 inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#15803D] px-5 py-2.5 text-sm font-semibold text-white transition-all duration-200 hover:bg-[#14532D] active:scale-[0.985]"
          >
            {active.cta}
            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
          </button>
        </div>
      </div>
    </div>
  );
};
