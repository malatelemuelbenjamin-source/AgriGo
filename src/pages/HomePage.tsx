import React, { useEffect, useState } from 'react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { ArrowRight } from 'lucide-react';
import { db } from '../lib/firebase';
import {
  INTERCROPPING_IMAGE,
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

const PHASE_1_CATEGORY_IDS: ProductCategory[] = [
  'coconut',
  'fruits',
  'vegetables',
  'rice_grains',
  'root_crops',
  'livestock',
  'poultry_eggs',
  'fish_seafood',
];

export const HomePage: React.FC<{
  onNavigate: (path: string, category?: ProductCategory) => void;
}> = ({ onNavigate }) => {
  const [farmers, setFarmers] = useState<PublicProfile[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadFeatured = async () => {
    setLoading(true);
    setError(null);
    try {
      const [fSnap, pSnap] = await Promise.all([
        getDocs(query(collection(db, 'publicProfiles'), where('role', '==', 'farmer'), limit(3))),
        getDocs(query(collection(db, 'products'), where('status', '==', 'active'), limit(3))),
      ]);
      setFarmers(fSnap.docs.map((d) => d.data() as PublicProfile));
      setProducts(pSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) })));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load featured listings right now.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFeatured();
  }, []);

  const categories = PHASE_1_CATEGORY_IDS.map((id) =>
    PRODUCT_CATEGORIES.find((c) => c.id === id)!
  ).filter(Boolean);

  return (
    <div>
      {/* Hero Section */}
      <HeroSection
        onJoinFarmer={() => onNavigate('/register')}
        onExploreMarketplace={() => onNavigate('/marketplace')}
      />

      {/* Agricultural Categories (8 cards) */}
      <section className="border-t border-[#E0E5DC] bg-white py-16 md:py-20">
        <div className="mx-auto max-w-[1200px] px-5 sm:px-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-3xl font-semibold tracking-tight text-[#142119]">
                Agricultural categories
              </h2>
              <p className="mt-2 max-w-xl text-sm text-[#4E5D53]">
                Explore fresh farm harvests and local produce categories from Marinduque and across
                the Philippines.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/marketplace')}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#14532D] hover:underline whitespace-nowrap"
            >
              Browse marketplace
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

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
        </div>
      </section>

      {/* How AgriGo Works */}
      <section className="mx-auto max-w-[1200px] px-5 py-16 sm:px-6 md:py-20">
        <div className="max-w-2xl">
          <h2 className="text-3xl font-semibold tracking-tight text-[#142119]">
            How AgriGo works
          </h2>
          <p className="mt-2 text-sm text-[#4E5D53]">
            Three straightforward steps built for everyday farmers, households, and buyers.
          </p>
        </div>

        <div className="mt-10 grid gap-6 md:grid-cols-3">
          <FeatureCard
            step="Step 01"
            title="Farmers register and showcase their farms"
            description="Create a free digital farm profile with your municipality, barangay, crops, and farm background."
          />
          <FeatureCard
            step="Step 02"
            title="Buyers discover agricultural products"
            description="Shop fresh local produce by category and location directly from registered growers."
          />
          <FeatureCard
            step="Step 03"
            title="Farmers connect with buyers and grow their businesses"
            description="Build lasting local buyer relationships while strengthening crop planning and farm income."
          />
        </div>
      </section>

      {/* Farmer Empowerment Section */}
      <section className="border-t border-[#E0E5DC] bg-white py-16 md:py-20">
        <div className="mx-auto grid max-w-[1200px] items-stretch gap-10 px-5 sm:px-6 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <div className="h-full overflow-hidden rounded-2xl border border-[#E0E5DC] bg-[#ECFDF3]">
              <img
                src={INTERCROPPING_IMAGE}
                alt="Coconut trees intercropped with banana, taro, ginger, and vegetables in the Philippines"
                referrerPolicy="no-referrer"
                className="h-full min-h-[280px] w-full object-cover"
              />
            </div>
          </div>

          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="text-xs font-medium text-[#795548]">Farmer Empowerment</p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-[#14532D] sm:text-4xl">
              Your Farm. Your Business. Your Future.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[#4E5D53]">
              AgriGo is designed to be more than a buying and selling page—it gives growers a
              practical foundation to modernize, diversify, and market directly with confidence.
            </p>
            <ul className="mt-6 grid gap-3 border-t border-[#E0E5DC] pt-6 text-sm text-[#142119] sm:grid-cols-2">
              <li>Digital farm profiles</li>
              <li>Agricultural product marketing</li>
              <li>Crop diversification education</li>
              <li>Multi-cropping education</li>
              <li className="sm:col-span-2">Agricultural entrepreneurship</li>
            </ul>
            <div className="mt-8 flex flex-wrap gap-3">
              <PrimaryButton onClick={() => onNavigate('/register')}>Join as Farmer</PrimaryButton>
              <SecondaryButton onClick={() => onNavigate('/about')}>Learn About AgriGo</SecondaryButton>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Farmers & Products (Database-ready, zero fabricated data) */}
      <section className="mx-auto max-w-[1200px] space-y-14 px-5 py-16 sm:px-6 md:py-20">
        {error && <ErrorState message={error} onRetry={loadFeatured} />}

        <div>
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-[#142119]">
                Featured farmers
              </h2>
              <p className="mt-1 text-xs text-[#4E5D53]">
                Live registered profiles from Firestore. No fabricated identities or testimonials.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/farmers')}
              className="text-sm font-medium text-[#14532D] hover:underline whitespace-nowrap"
            >
              View all farmers
            </button>
          </div>
          <div className="mt-6">
            {loading ? (
              <LoadingState label="Loading registered farmers..." />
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
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-[#142119]">
                Featured agricultural products
              </h2>
              <p className="mt-1 text-xs text-[#4E5D53]">
                Database-connected product grid ready for live harvests. No fake statistics shown.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/marketplace')}
              className="text-sm font-medium text-[#14532D] hover:underline whitespace-nowrap"
            >
              Explore marketplace
            </button>
          </div>
          <div className="mt-6">
            {loading ? (
              <LoadingState label="Loading marketplace products..." />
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
      </section>
    </div>
  );
};
