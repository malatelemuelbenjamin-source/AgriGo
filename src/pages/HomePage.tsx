import React, { useEffect, useState } from 'react';
import { collection, getCountFromServer, getDocs, limit, query, where } from 'firebase/firestore';
import { ArrowRight, Bot, Layers, Sprout, Store, Truck, Users } from 'lucide-react';
import { db } from '../lib/firebase';
import {
  COMMUNITY_IMAGE,
  COOP_ORG_TYPES,
  INTERCROPPING_IMAGE,
  LANDSCAPE_IMAGE,
  MARINDUQUE_MUNICIPALITIES,
  PRODUCT_CATEGORIES,
} from '../lib/constants';
import type { Product, ProductCategory, PublicProfile } from '../lib/types';
import { HeroSection } from '../components/shared/HeroSection';
import {
  CategoryCard,
  FarmerCard,
  FeatureCard,
  ProductCard,
} from '../components/shared/Cards';
import { EmptyState, ErrorState, LoadingState } from '../components/shared/States';
import { PrimaryButton, SecondaryButton } from '../components/shared/Buttons';
import { SectionHeader } from '../components/ui/Primitives';
import {
  AnimatedCounter,
  EcosystemExplorer,
  ParallaxMedia,
  Reveal,
} from '../components/shared/MotionPrimitives';

const LANDING_CATEGORY_IDS: ProductCategory[] = [
  'coconut',
  'fruits',
  'vegetables',
  'rice_grains',
  'root_crops',
  'poultry_eggs',
  'livestock',
  'fish_seafood',
];

export const HomePage: React.FC<{
  onNavigate: (path: string, category?: ProductCategory) => void;
}> = ({ onNavigate }) => {
  const [farmers, setFarmers] = useState<PublicProfile[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [sellerListingCounts, setSellerListingCounts] = useState<Map<string, number>>(new Map());
  const [stats, setStats] = useState<{
    farmers: number | null;
    products: number | null;
    orgs: number | null;
  }>({ farmers: null, products: null, orgs: null });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadFeatured = async () => {
    setLoading(true);
    setError(null);
    try {
      const [fSnap, pSnap, fCount, pCount, oCount] = await Promise.all([
        getDocs(
          query(
            collection(db, 'publicProfiles'),
            where('role', 'in', ['farmer', 'seller', 'cooperative']),
            limit(40)
          )
        ),
        getDocs(query(collection(db, 'products'), where('status', '==', 'active'), limit(40))),
        getCountFromServer(query(collection(db, 'publicProfiles'), where('role', '==', 'farmer'))).catch(() => null),
        getCountFromServer(query(collection(db, 'products'), where('status', '==', 'active'))).catch(() => null),
        getCountFromServer(query(collection(db, 'cooperatives'), where('orgType', 'in', [...COOP_ORG_TYPES]))).catch(() => null),
      ]);

      const rawProducts = pSnap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Product, 'id'>),
      }));
      const countMap = new Map<string, number>();
      for (const p of rawProducts) {
        if (p.sellerId) countMap.set(p.sellerId, (countMap.get(p.sellerId) ?? 0) + 1);
      }
      setSellerListingCounts(countMap);

      // Fresh on the Market: prioritize available_now, then newest createdAt
      const freshProducts = [...rawProducts]
        .sort((a, b) => {
          const aNow = (a.harvestType || a.harvestStatus) === 'available_now' ? 1 : 0;
          const bNow = (b.harvestType || b.harvestStatus) === 'available_now' ? 1 : 0;
          if (aNow !== bNow) return bNow - aNow;
          return (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0);
        })
        .slice(0, 6);

      // Featured Sellers: prioritize featured === true, then verified, then active listing count & profile completion
      const featuredSellers = fSnap.docs
        .map((d) => d.data() as PublicProfile)
        .sort((a, b) => {
          const af = a.featured ? 1 : 0;
          const bf = b.featured ? 1 : 0;
          if (af !== bf) return bf - af;
          const av = a.verificationStatus === 'verified' ? 1 : 0;
          const bv = b.verificationStatus === 'verified' ? 1 : 0;
          if (av !== bv) return bv - av;
          const ac = countMap.get(a.uid) ?? 0;
          const bc = countMap.get(b.uid) ?? 0;
          if (ac !== bc) return bc - ac;
          return (b.profileCompletion ?? 0) - (a.profileCompletion ?? 0);
        })
        .slice(0, 6);

      setFarmers(featuredSellers);
      setProducts(freshProducts);
      setStats({
        farmers: fCount ? fCount.data().count : 0,
        products: pCount ? pCount.data().count : 0,
        orgs: oCount ? oCount.data().count : 0,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load live platform data right now.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFeatured();
  }, []);

  const categories = LANDING_CATEGORY_IDS.map((id) =>
    PRODUCT_CATEGORIES.find((c) => c.id === id)!
  ).filter(Boolean);

  return (
    <div>
      {/* 1. Cinematic Full-Bleed Hero */}
      <HeroSection
        onJoinFarmer={() => onNavigate('/register')}
        onExploreMarketplace={() => onNavigate('/marketplace')}
      />

      {/* 2. Live Verified Platform Figures (strictly real Firestore counts with count-up) */}
      <section id="agrigo-metrics" className="scroll-mt-16 border-b border-[#E2EAE4] bg-white">
        <div className="mx-auto grid max-w-[1200px] grid-cols-2 divide-y divide-[#E2EAE4] px-5 sm:px-6 lg:grid-cols-4 lg:divide-x lg:divide-y-0">
          {[
            {
              label: 'Registered farmers',
              value: stats.farmers,
              sub: 'Live Firestore directory',
            },
            {
              label: 'Active listings',
              value: stats.products,
              sub: 'Real farm inventory',
            },
            {
              label: 'Cooperatives & orgs',
              value: stats.orgs,
              sub: 'Registered community groups',
            },
            {
              label: 'Marinduque hubs',
              value: MARINDUQUE_MUNICIPALITIES.length,
              sub: 'Boac to Torrijos',
            },
          ].map((item, idx) => (
            <Reveal key={item.label} delay={idx * 80} className="px-4 py-7 lg:px-7">
              <p className="font-mono text-3xl font-bold tracking-tight text-[#15803D] sm:text-4xl">
                {loading && item.value === null ? (
                  <span className="agrigo-skeleton inline-block h-8 w-16 rounded align-middle" />
                ) : (
                  <AnimatedCounter value={item.value} />
                )}
              </p>
              <p className="mt-1.5 text-sm font-bold text-[#111E15]">{item.label}</p>
              <p className="mt-0.5 text-xs text-[#64766A]">{item.sub}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* 3. Agricultural Categories (8 visual slots with staggered reveal) */}
      <section className="mx-auto max-w-[1200px] px-5 py-16 sm:px-6 md:py-24">
        <Reveal>
          <SectionHeader
            kicker="Direct Marketplace"
            title="Explore fresh Philippine harvests"
            description="Source coconuts, grains, fresh produce, native eggs, and coastal harvests directly from local growers."
            action={
              <button
                type="button"
                onClick={() => onNavigate('/marketplace')}
                className="group inline-flex items-center gap-1.5 text-sm font-semibold text-[#15803D] hover:underline whitespace-nowrap"
              >
                Browse all categories
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
              </button>
            }
          />
        </Reveal>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map((cat, idx) => (
            <Reveal key={cat.id} variant="scale" delay={(idx % 4) * 70}>
              <CategoryCard
                id={cat.id}
                title={cat.shortLabel}
                subtitle={cat.label}
                image={cat.image}
                onSelect={(id) => onNavigate('/marketplace', id)}
              />
            </Reveal>
          ))}
        </div>
      </section>

      {/* 3B. Fresh on the Market & Featured Sellers (Agmula-style live showcase) */}
      <section className="border-t border-[#E2EAE4] bg-white py-16 md:py-20">
        <div className="mx-auto max-w-[1200px] space-y-16 px-5 sm:px-6">
          {error && <ErrorState message={error} onRetry={loadFeatured} />}

          {/* Fresh on the Market */}
          <div>
            <Reveal>
              <SectionHeader
                kicker="Just Harvested"
                title="Fresh on the market"
                description="Newest direct-from-farm listings synced live from registered growers—zero middleman markups."
                action={
                  <div className="flex items-center gap-4">
                    <button
                      type="button"
                      onClick={() => onNavigate('/prices')}
                      className="text-sm font-medium text-[#4B5D51] hover:text-[#15803D] hover:underline whitespace-nowrap"
                    >
                      Live prices
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('/marketplace')}
                      className="group inline-flex items-center gap-1 text-sm font-semibold text-[#15803D] hover:underline whitespace-nowrap"
                    >
                      Shop all
                      <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                    </button>
                  </div>
                }
              />
            </Reveal>
            <div className="mt-7">
              {loading ? (
                <LoadingState label="Loading fresh produce..." cards={3} />
              ) : products.length === 0 ? (
                <EmptyState
                  title="No fresh listings published yet"
                  description="As farmers list harvests on AgriGo, the freshest produce appears right here automatically."
                  actionLabel="Open Marketplace"
                  onAction={() => onNavigate('/marketplace')}
                />
              ) : (
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {products.map((p, idx) => (
                    <Reveal key={p.id} variant="scale" delay={(idx % 3) * 80}>
                      <ProductCard
                        product={p}
                        onClick={() => onNavigate(`/product/${p.id}`)}
                      />
                    </Reveal>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Featured Sellers */}
          <div>
            <Reveal>
              <SectionHeader
                kicker="Verified & Featured"
                title="Featured sellers"
                description="Featured and verified local farms, sellers, and cooperatives directly on AgriGo."
                action={
                  <button
                    type="button"
                    onClick={() => onNavigate('/farmers')}
                    className="group inline-flex items-center gap-1 text-sm font-semibold text-[#15803D] hover:underline whitespace-nowrap"
                  >
                    View all sellers
                    <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </button>
                }
              />
            </Reveal>
            <div className="mt-7">
              {loading ? (
                <LoadingState label="Loading featured sellers..." cards={3} />
              ) : farmers.length === 0 ? (
                <EmptyState
                  title="No featured sellers registered yet"
                  description="Once local farmers and cooperatives create storefronts on AgriGo, featured sellers appear here automatically."
                  actionLabel="Register Your Farm"
                  onAction={() => onNavigate('/register')}
                />
              ) : (
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {farmers.map((f, idx) => (
                    <Reveal key={f.uid} variant="scale" delay={(idx % 3) * 80}>
                      <FarmerCard
                        farmer={f}
                        listingCount={sellerListingCounts.get(f.uid) ?? 0}
                        onClick={() => onNavigate(`/store/${f.uid}`)}
                      />
                    </Reveal>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Interactive Agricultural Ecosystem Visualization */}
      <section className="border-y border-[#E2EAE4] bg-[#F0F6F1]/70 py-16 md:py-24">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-6">
          <Reveal>
            <SectionHeader
              kicker="Interactive Ecosystem"
              title="Six participants. One connected network."
              description="Hover or tap any participant to see how AgriGo links farms, buyers, cooperatives, organizations, delivery riders, and public institutions."
            />
          </Reveal>
          <Reveal variant="scale" delay={120} className="mt-12">
            <EcosystemExplorer onNavigate={onNavigate} />
          </Reveal>
        </div>
      </section>

      {/* 5. Varied Editorial Feature Bento (7 distinct module highlights) */}
      <section className="bg-white py-16 md:py-24">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-6">
          <Reveal>
            <SectionHeader
              kicker="Platform Capabilities"
              title="Built for every stage of Philippine farming"
              description="Practical digital tools designed for real rural workflows—combining marketplace access, farm records, AI assistance, and local coordination."
            />
          </Reveal>

          <div className="mt-12 grid gap-5 lg:grid-cols-12">
            {/* Marquee 1: Farm Management & Intercropping */}
            <Reveal variant="left" className="lg:col-span-7">
              <button
                type="button"
                onClick={() => onNavigate('/dashboard/farm-management')}
                className="agrigo-card-lift group flex h-full w-full flex-col overflow-hidden rounded-2xl border border-[#E2EAE4] bg-[#F7FAF7] text-left hover:border-[#15803D]/45"
              >
                <ParallaxMedia
                  src={INTERCROPPING_IMAGE}
                  alt="Intercropped coconut plantation with cacao, banana, and root crops"
                  strength={20}
                  className="aspect-[16/9] w-full bg-[#ECFDF5]"
                  imgClassName="transition-transform duration-700 ease-out group-hover:scale-[1.13]"
                />
                <div className="flex flex-1 flex-col p-6 sm:p-8">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#15803D]">
                    <Sprout className="h-4 w-4 text-[#15803D]" />
                    <span>Farm Management</span>
                  </div>
                  <h3 className="mt-2.5 text-2xl font-bold text-[#111E15] transition-colors group-hover:text-[#15803D]">
                    Your farm. Your crops. Clearer decisions.
                  </h3>
                  <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#4B5D51]">
                    Plan plots, track expenses and harvests, monitor profit margins, and maintain a
                    private digital logbook built for Marinduque smallholders.
                  </p>
                  <span className="mt-auto inline-flex items-center gap-1.5 pt-5 text-sm font-semibold text-[#15803D]">
                    Open Farm Planner
                    <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </span>
                </div>
              </button>
            </Reveal>

            {/* Stacked Right Pair: AI Assistant + Multi-Cropping Planner */}
            <div className="flex flex-col gap-5 lg:col-span-5">
              <Reveal variant="right" delay={80} className="flex-1">
                <button
                  type="button"
                  onClick={() => onNavigate('/dashboard/ai-assistant')}
                  className="agrigo-card-lift group flex h-full w-full flex-col justify-between rounded-2xl border border-[#15803D]/20 bg-gradient-to-br from-[#15803D] to-[#14532D] p-6 text-left text-white hover:border-[#22C55E]/70 sm:p-7"
                >
                  <div>
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#FCD34D]">
                      <Bot className="h-4 w-4" />
                      <span>AI Agricultural Assistant</span>
                    </div>
                    <h3 className="mt-3 text-2xl font-bold leading-snug text-white">
                      Practical guidance, grounded in knowledge
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#DCFCE7]">
                      Ask in Filipino or English about crop suitability, coconut care, or leaf
                      symptoms and attach field photos for preliminary observations.
                    </p>
                  </div>
                  <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#FCD34D]">
                    Launch AI Assistant
                    <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-1" />
                  </span>
                </button>
              </Reveal>

              <Reveal variant="right" delay={160}>
                <button
                  type="button"
                  onClick={() => onNavigate('/dashboard/farm-management/coconut-guide')}
                  className="agrigo-card-lift group flex w-full flex-col rounded-2xl border border-[#E2EAE4] bg-[#F7FAF7] p-6 text-left hover:border-[#15803D]/45"
                >
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#15803D]">
                    <Layers className="h-4 w-4 text-[#15803D]" />
                    <span>Multi-Cropping Planner</span>
                  </div>
                  <h3 className="mt-2.5 text-lg font-bold text-[#111E15] group-hover:text-[#15803D]">
                    Coconut intercropping guide &amp; schedules
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#4B5D51]">
                    Step-by-step planting patterns for banana, root crops, and vegetables under
                    coconut canopy.
                  </p>
                </button>
              </Reveal>
            </div>

            {/* Bottom Asymmetric Row: Marketplace + Delivery + Community */}
            <Reveal delay={60} className="lg:col-span-4">
              <button
                type="button"
                onClick={() => onNavigate('/marketplace')}
                className="agrigo-card-lift group flex h-full w-full flex-col rounded-2xl border border-[#E2EAE4] bg-white p-6 text-left hover:border-[#15803D]/45"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#ECFDF5] text-[#15803D] transition-transform duration-300 group-hover:scale-105">
                  <Store className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-lg font-bold text-[#111E15] group-hover:text-[#15803D]">
                  Agricultural Marketplace
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#4B5D51]">
                  Direct storefronts with server-verified stock reservation, transparent pricing, and
                  real harvest windows.
                </p>
                <span className="mt-auto inline-flex items-center gap-1.5 pt-4 text-xs font-semibold text-[#15803D]">
                  Shop fresh harvests <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                </span>
              </button>
            </Reveal>

            <Reveal delay={140} className="lg:col-span-4">
              <button
                type="button"
                onClick={() => onNavigate('/rider/register')}
                className="agrigo-card-lift group flex h-full w-full flex-col rounded-2xl border border-[#E2EAE4] bg-white p-6 text-left hover:border-[#15803D]/45"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFFBEB] text-[#B45309] transition-transform duration-300 group-hover:scale-105">
                  <Truck className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-lg font-bold text-[#111E15] group-hover:text-[#15803D]">
                  Delivery &amp; Logistics
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#4B5D51]">
                  Verified local riders, clear municipality fees, pickup confirmation, and
                  consent-based route tracking.
                </p>
                <span className="mt-auto inline-flex items-center gap-1.5 pt-4 text-xs font-semibold text-[#15803D]">
                  Explore logistics <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                </span>
              </button>
            </Reveal>

            <Reveal delay={220} className="lg:col-span-4">
              <button
                type="button"
                onClick={() => onNavigate('/organizations')}
                className="agrigo-card-lift group flex h-full w-full flex-col overflow-hidden rounded-2xl border border-[#E2EAE4] bg-white text-left hover:border-[#15803D]/45"
              >
                <div className="aspect-[16/7] w-full overflow-hidden bg-[#F0F6F1]">
                  <img
                    src={LANDSCAPE_IMAGE}
                    alt="Green agricultural hills across Marinduque"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.06]"
                  />
                </div>
                <div className="flex flex-1 flex-col p-6">
                  <h3 className="text-lg font-bold text-[#111E15] group-hover:text-[#15803D]">
                    Community &amp; Cooperatives
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#4B5D51]">
                    Peer Q&amp;A, cooperative member directories, and local agricultural training
                    schedules.
                  </p>
                </div>
              </button>
            </Reveal>
          </div>

          {/* 3-Step Animated Editorial Process */}
          <div className="relative mt-20">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 right-0 left-0 hidden h-[1px] bg-[#E2EAE4] md:block"
            >
              <div className="h-full w-full bg-gradient-to-r from-[#15803D] via-[#22C55E] to-[#F59E0B] opacity-60" />
            </div>
            <div className="grid gap-8 md:grid-cols-3">
              <Reveal delay={0}>
                <FeatureCard
                  step="01"
                  title="Register your farm profile"
                  description="Create a free digital farm presence with your municipality, barangay, crops, and verification request."
                />
              </Reveal>
              <Reveal delay={120}>
                <FeatureCard
                  step="02"
                  title="List harvests and plan plots"
                  description="Publish confirmed or upcoming harvests while organizing multi-cropping schedules and farm expenses."
                />
              </Reveal>
              <Reveal delay={240}>
                <FeatureCard
                  step="03"
                  title="Connect with buyers and coops"
                  description="Receive orders directly, coordinate deliveries, and participate in local farmer communities and programs."
                />
              </Reveal>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Vibrant Green Community, Cooperatives & Government Portal Band */}
      <section className="overflow-hidden bg-gradient-to-br from-[#14532D] via-[#166534] to-[#15803D] py-16 text-white md:py-24">
        <div className="mx-auto grid max-w-[1200px] items-center gap-10 px-5 sm:px-6 lg:grid-cols-12">
          <Reveal variant="left" className="lg:col-span-5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#FCD34D]">
              <Users className="h-4 w-4" />
              <span>Communities &amp; Organizations</span>
            </div>
            <h2 className="mt-3 text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl">
              Stronger together across every barangay.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[#DCFCE7]">
              Join farmer discussions, cooperative directories, training events, and an independent
              government-facing information portal with strict privacy protections.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate('/community')}
                className="group inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-[#15803D] shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#F7FAF7] active:scale-[0.985] whitespace-nowrap"
              >
                Open Community
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/organizations')}
                className="inline-flex min-h-[42px] items-center rounded-xl border border-white/35 px-5 py-2.5 text-sm font-semibold text-white transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/10 active:scale-[0.985] whitespace-nowrap"
              >
                View Cooperatives
              </button>
            </div>
            <p className="mt-5 text-[11px] text-[#BBF7D0]">
              AgriGo is an independent platform and does not claim official government endorsement
              without formal authorization.
            </p>
          </Reveal>

          <Reveal variant="right" delay={100} className="lg:col-span-7">
            <ParallaxMedia
              src={COMMUNITY_IMAGE}
              alt="Filipino farmers and cooperative members inspecting harvested coconuts and fresh vegetables together"
              strength={22}
              className="aspect-[16/10] w-full rounded-3xl border border-white/20 shadow-2xl"
            />
          </Reveal>
        </div>
      </section>

      {/* 7. Conversion Band */}
      <section className="mx-auto max-w-[1200px] px-5 py-16 sm:px-6 md:py-24">
        {/* Clean Modern Conversion Band */}
        <Reveal variant="scale">
          <div className="rounded-3xl border border-[#D8E8DC] bg-gradient-to-br from-[#F0F9F2] via-white to-[#ECFDF5] px-6 py-14 text-center shadow-[0_22px_50px_-34px_rgba(21,128,61,0.2)] sm:px-10">
            <p className="text-xs font-semibold tracking-wide text-[#15803D]">
              Get Started Free
            </p>
            <h2 className="mx-auto mt-2.5 max-w-xl text-3xl font-bold tracking-tight text-[#111E15] sm:text-4xl">
              Ready to bring your farm online?
            </h2>
            <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-[#4B5D51] sm:text-base">
              Create a free AgriGo profile to publish harvests, manage multi-cropping plans, and
              reach buyers directly across Marinduque and beyond.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <PrimaryButton onClick={() => onNavigate('/register')}>
                Create Free Account
                <ArrowRight className="h-4 w-4" />
              </PrimaryButton>
              <SecondaryButton onClick={() => onNavigate('/about')}>
                Learn About AgriGo
              </SecondaryButton>
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  );
};
