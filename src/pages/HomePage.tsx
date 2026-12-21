import React, { useEffect, useState } from 'react';
import { collection, getCountFromServer, getDocs, limit, query, where } from 'firebase/firestore';
import { ArrowRight, Bot, Sprout, Store, Truck, Users } from 'lucide-react';
import { db } from '../lib/firebase';
import {
  COMMUNITY_IMAGE,
  COOP_ORG_TYPES,
  INTERCROPPING_IMAGE,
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
        getDocs(query(collection(db, 'publicProfiles'), where('role', '==', 'farmer'), limit(3))),
        getDocs(query(collection(db, 'products'), where('status', '==', 'active'), limit(3))),
        getCountFromServer(query(collection(db, 'publicProfiles'), where('role', '==', 'farmer'))).catch(() => null),
        getCountFromServer(query(collection(db, 'products'), where('status', '==', 'active'))).catch(() => null),
        getCountFromServer(query(collection(db, 'cooperatives'), where('orgType', 'in', [...COOP_ORG_TYPES]))).catch(() => null),
      ]);
      setFarmers(fSnap.docs.map((d) => d.data() as PublicProfile));
      setProducts(pSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) })));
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
    <div className="agrigo-enter">
      {/* 1. Flagship Hero */}
      <HeroSection
        onJoinFarmer={() => onNavigate('/register')}
        onExploreMarketplace={() => onNavigate('/marketplace')}
      />

      {/* 2. Live Verified Platform Figures (strictly real Firestore counts) */}
      <section className="border-y border-[#E0E5DC] bg-white">
        <div className="mx-auto grid max-w-[1200px] grid-cols-2 divide-y divide-[#E0E5DC] px-5 sm:px-6 lg:grid-cols-4 lg:divide-x lg:divide-y-0">
          {[
            {
              label: 'Registered farmers',
              value: stats.farmers === null ? '—' : stats.farmers.toLocaleString('en-PH'),
              sub: 'Live verified directory',
            },
            {
              label: 'Active listings',
              value: stats.products === null ? '—' : stats.products.toLocaleString('en-PH'),
              sub: 'Real farm inventory',
            },
            {
              label: 'Cooperatives & orgs',
              value: stats.orgs === null ? '—' : stats.orgs.toLocaleString('en-PH'),
              sub: 'Registered community groups',
            },
            {
              label: 'Marinduque hubs',
              value: String(MARINDUQUE_MUNICIPALITIES.length),
              sub: 'Boac to Torrijos',
            },
          ].map((item) => (
            <div key={item.label} className="px-4 py-6 lg:px-7">
              <p className="font-mono text-2xl font-semibold tracking-tight text-[#14532D] tabular-nums sm:text-3xl">
                {item.value}
              </p>
              <p className="mt-1 text-sm font-medium text-[#142119]">{item.label}</p>
              <p className="mt-0.5 text-xs text-[#68756C]">{item.sub}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 3. Agricultural Categories (8 visual slots) */}
      <section className="mx-auto max-w-[1200px] px-5 py-16 sm:px-6 md:py-20">
        <SectionHeader
          kicker="Direct Marketplace"
          title="Explore fresh Philippine harvests"
          description="Source coconuts, grains, fresh produce, native eggs, and coastal harvests directly from local growers."
          action={
            <button
              type="button"
              onClick={() => onNavigate('/marketplace')}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#14532D] hover:underline whitespace-nowrap"
            >
              Browse all categories
              <ArrowRight className="h-4 w-4" />
            </button>
          }
        />

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {categories.map((cat) => (
            <CategoryCard
              key={cat.id}
              id={cat.id}
              title={cat.shortLabel}
              subtitle={cat.label}
              image={cat.image}
              onSelect={(id) => onNavigate('/marketplace', id)}
            />
          ))}
        </div>
      </section>

      {/* 4. Asymmetric Ecosystem Capabilities Bento */}
      <section className="border-t border-[#E0E5DC] bg-white py-16 md:py-20">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-6">
          <SectionHeader
            kicker="One Intelligent Ecosystem"
            title="Built for every stage of Philippine farming"
            description="Practical digital tools designed for growers, buyers, delivery riders, cooperatives, and agricultural offices."
          />

          <div className="mt-10 grid gap-5 lg:grid-cols-12">
            {/* Marquee Feature: Farm Management & Intercropping */}
            <button
              type="button"
              onClick={() => onNavigate('/dashboard/farm-management')}
              className="group relative flex flex-col overflow-hidden rounded-2xl border border-[#E0E5DC] bg-[#FAFAF5] text-left transition-all duration-150 hover:border-[#14532D]/40 lg:col-span-7"
            >
              <div className="aspect-[16/9] w-full overflow-hidden bg-[#ECFDF3]">
                <img
                  src={INTERCROPPING_IMAGE}
                  alt="Intercropped coconut plantation with cacao, banana, and root crops"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </div>
              <div className="p-6 sm:p-7">
                <div className="flex items-center gap-2 text-xs font-medium text-[#795548]">
                  <Sprout className="h-4 w-4 text-[#14532D]" />
                  <span>Farm Management & Multi-Cropping</span>
                </div>
                <h3 className="mt-2.5 text-2xl font-semibold text-[#142119] group-hover:text-[#14532D]">
                  Your farm. Your crops. Clearer decisions.
                </h3>
                <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#4E5D53]">
                  Plan coconut intercropping, track farm expenses and harvests, review profit
                  margins, and keep a digital activity logbook tailored for Marinduque growers.
                </p>
                <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-[#14532D]">
                  Open Farm Planner
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
            </button>

            {/* Stacked Secondary Modules */}
            <div className="flex flex-col gap-5 lg:col-span-5">
              <button
                type="button"
                onClick={() => onNavigate('/dashboard/ai-assistant')}
                className="group flex flex-1 flex-col justify-between rounded-2xl border border-[#E0E5DC] bg-[#FAFAF5] p-6 text-left transition-all duration-150 hover:border-[#14532D]/40"
              >
                <div>
                  <div className="flex items-center gap-2 text-xs font-medium text-[#14532D]">
                    <Bot className="h-4 w-4" />
                    <span>AI Agricultural Assistant</span>
                  </div>
                  <h3 className="mt-2.5 text-xl font-semibold text-[#142119] group-hover:text-[#14532D]">
                    Practical guidance, grounded in knowledge
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#4E5D53]">
                    Ask crop diversification, coconut care, or pest questions and upload field photos
                    for preliminary observations—with transparent limitations.
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#14532D]">
                  Open AI Assistant <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </button>

              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                <button
                  type="button"
                  onClick={() => onNavigate('/marketplace')}
                  className="group rounded-2xl border border-[#E0E5DC] bg-white p-5 text-left transition-all duration-150 hover:border-[#14532D]/40"
                >
                  <Store className="h-5 w-5 text-[#14532D]" />
                  <h3 className="mt-3 text-base font-semibold text-[#142119] group-hover:text-[#14532D]">
                    Direct Trade
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#4E5D53]">
                    Atomic checkout, stock control, and verified farmer storefronts.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => onNavigate('/rider/register')}
                  className="group rounded-2xl border border-[#E0E5DC] bg-white p-5 text-left transition-all duration-150 hover:border-[#14532D]/40"
                >
                  <Truck className="h-5 w-5 text-[#795548]" />
                  <h3 className="mt-3 text-base font-semibold text-[#142119] group-hover:text-[#14532D]">
                    Local Logistics
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#4E5D53]">
                    Transparent delivery fees and consent-based municipality tracking.
                  </p>
                </button>
              </div>
            </div>
          </div>

          {/* 3-Step Editorial Process */}
          <div className="mt-16 grid gap-8 md:grid-cols-3">
            <FeatureCard
              step="01"
              title="Register your farm profile"
              description="Create a free digital farm presence with your municipality, barangay, crops, and verification request."
            />
            <FeatureCard
              step="02"
              title="List harvests and plan plots"
              description="Publish confirmed or upcoming harvests while organizing multi-cropping schedules and farm expenses."
            />
            <FeatureCard
              step="03"
              title="Connect with buyers and coops"
              description="Receive orders directly, coordinate deliveries, and participate in local farmer communities and programs."
            />
          </div>
        </div>
      </section>

      {/* 5. Deep Forest Community, Cooperatives & Government Portal Band */}
      <section className="bg-[#14532D] py-16 text-[#FAFAF5] md:py-20">
        <div className="mx-auto grid max-w-[1200px] items-center gap-10 px-5 sm:px-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <div className="flex items-center gap-2 text-xs font-medium text-[#EAB308]">
              <Users className="h-4 w-4" />
              <span>Communities & Organizations</span>
            </div>
            <h2 className="mt-3 text-3xl font-semibold leading-tight tracking-tight text-white sm:text-4xl">
              Stronger together across every barangay.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[#E2ECE5]">
              Join farmer discussions, cooperative directories, training events, and an independent
              government-facing information portal with strict privacy protections.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => onNavigate('/community')}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#FAFAF5] px-5 py-2.5 text-sm font-medium text-[#14532D] transition-colors hover:bg-white whitespace-nowrap"
              >
                Open Community
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/organizations')}
                className="inline-flex min-h-[42px] items-center rounded-lg border border-white/30 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white/10 whitespace-nowrap"
              >
                View Cooperatives
              </button>
            </div>
            <p className="mt-5 text-[11px] text-[#C8DACD]">
              AgriGo is an independent platform and does not claim official government endorsement
              without formal authorization.
            </p>
          </div>

          <div className="lg:col-span-7">
            <div className="overflow-hidden rounded-2xl border border-white/15">
              <img
                src={COMMUNITY_IMAGE}
                alt="Filipino farmers and cooperative members inspecting harvested coconuts and fresh vegetables together"
                referrerPolicy="no-referrer"
                className="aspect-[16/10] w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 6. Live Featured Farmers & Products (strictly real Firestore data) */}
      <section className="mx-auto max-w-[1200px] space-y-16 px-5 py-16 sm:px-6 md:py-20">
        {error && <ErrorState message={error} onRetry={loadFeatured} />}

        <div>
          <SectionHeader
            kicker="Live Directory"
            title="Featured farmers"
            description="Registered farm profiles pulled live from Firestore—zero fabricated identities."
            action={
              <button
                type="button"
                onClick={() => onNavigate('/farmers')}
                className="text-sm font-medium text-[#14532D] hover:underline whitespace-nowrap"
              >
                View all farmers
              </button>
            }
          />
          <div className="mt-7">
            {loading ? (
              <LoadingState label="Loading registered farmers..." cards={3} />
            ) : farmers.length === 0 ? (
              <EmptyState
                title="No registered farmers published yet"
                description="Once real farmers create profiles on AgriGo, featured storefronts appear here automatically."
                actionLabel="Register Your Farm"
                onAction={() => onNavigate('/register')}
              />
            ) : (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {farmers.map((f) => (
                  <FarmerCard key={f.uid} farmer={f} onClick={() => onNavigate(`/farmers/${f.uid}`)} />
                ))}
              </div>
            )}
          </div>
        </div>

        <div>
          <SectionHeader
            kicker="Fresh Inventory"
            title="Featured agricultural products"
            description="Confirmed and upcoming harvest listings synced directly from registered sellers."
            action={
              <button
                type="button"
                onClick={() => onNavigate('/marketplace')}
                className="text-sm font-medium text-[#14532D] hover:underline whitespace-nowrap"
              >
                Explore marketplace
              </button>
            }
          />
          <div className="mt-7">
            {loading ? (
              <LoadingState label="Loading marketplace products..." cards={3} />
            ) : products.length === 0 ? (
              <EmptyState
                title="No live products listed yet"
                description="Farmers and sellers can list real harvests directly inside the marketplace once signed in."
                actionLabel="Open Marketplace"
                onAction={() => onNavigate('/marketplace')}
              />
            ) : (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {products.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    onClick={() => onNavigate(`/product/${p.id}`)}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Quiet Editorial Conversion Band */}
        <div className="rounded-2xl border border-[#E0E5DC] bg-white px-6 py-12 text-center sm:px-10">
          <p className="text-xs font-semibold tracking-wide text-[#795548]">Get Started Free</p>
          <h2 className="mx-auto mt-2.5 max-w-xl text-3xl font-semibold tracking-tight text-[#14532D]">
            Ready to bring your farm online?
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-[#4E5D53]">
            Create a free AgriGo profile to publish harvests, manage multi-cropping plans, and reach
            buyers directly across Marinduque and beyond.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <PrimaryButton onClick={() => onNavigate('/register')}>
              Create Free Account
              <ArrowRight className="h-4 w-4" />
            </PrimaryButton>
            <SecondaryButton onClick={() => onNavigate('/about')}>Learn About AgriGo</SecondaryButton>
          </div>
        </div>
      </section>
    </div>
  );
};
