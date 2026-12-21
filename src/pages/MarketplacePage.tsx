import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  getDocs,
  limit,
  query,
  where,
} from 'firebase/firestore';
import {
  Filter,
  RotateCcw,
  Search,
  Sprout,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db } from '../lib/firebase';
import {
  LANDSCAPE_IMAGE,
  MARINDUQUE_MUNICIPALITIES,
  normalizeVerificationStatus,
  PRODUCT_CATEGORIES,
  PUBLIC_USER_ROLES,
} from '../lib/constants';
import type { HarvestStatus, Product, ProductCategory, PublicProfile } from '../lib/types';
import { CategoryCard, FarmerCard, ProductCard } from '../components/shared/Cards';
import { EmptyState, ErrorState, LoadingState } from '../components/shared/States';

const PAGE_SIZE = 12;

export const MarketplacePage: React.FC<{
  initialCategory?: ProductCategory | 'all';
  onNavigate: (path: string) => void;
}> = ({ initialCategory = 'all', onNavigate }) => {
  const { publicProfile } = useAuth();
  const catalogRef = useRef<HTMLElement>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [sellers, setSellers] = useState<PublicProfile[]>([]);
  const [verifiedMap, setVerifiedMap] = useState<Map<string, boolean>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [category, setCategory] = useState<ProductCategory | 'all'>(initialCategory);
  const [municipality, setMunicipality] = useState('all');
  const [barangay, setBarangay] = useState('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'active' | 'sold_out'>('all');
  const [harvestFilter, setHarvestFilter] = useState<HarvestStatus | 'all'>('all');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [sortBy, setSortBy] = useState<
    'newest' | 'price_asc' | 'price_desc' | 'name' | 'upcoming_harvest'
  >('newest');
  const [showFilters, setShowFilters] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  useEffect(() => {
    setCategory(initialCategory);
  }, [initialCategory]);

  const loadMarketplace = async () => {
    setLoading(true);
    setError(null);
    try {
      const [prodSnap, profSnap] = await Promise.all([
        getDocs(
          query(
            collection(db, 'products'),
            where('status', 'in', ['active', 'sold_out']),
            limit(120)
          )
        ),
        getDocs(query(collection(db, 'publicProfiles'), where('role', 'in', [...PUBLIC_USER_ROLES]), limit(120))).catch(() => null),
      ]);

      setProducts(
        prodSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }))
      );
      if (profSnap) {
        const list = profSnap.docs.map((d) => d.data() as PublicProfile);
        setSellers(list);
        const map = new Map<string, boolean>();
        list.forEach((p) => {
          map.set(p.uid, normalizeVerificationStatus(p.verificationStatus) === 'verified');
        });
        setVerifiedMap(map);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load published marketplace products.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMarketplace();
  }, []);

  const resetFilters = () => {
    setSearchTerm('');
    setCategory('all');
    setMunicipality('all');
    setBarangay('');
    setMinPrice('');
    setMaxPrice('');
    setAvailabilityFilter('all');
    setHarvestFilter('all');
    setVerifiedOnly(false);
    setSortBy('newest');
    setVisibleCount(PAGE_SIZE);
  };

  const hasActiveFilters =
    searchTerm.trim() !== '' ||
    category !== 'all' ||
    municipality !== 'all' ||
    barangay.trim() !== '' ||
    minPrice !== '' ||
    maxPrice !== '' ||
    availabilityFilter !== 'all' ||
    harvestFilter !== 'all' ||
    verifiedOnly;

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const brgyQ = barangay.trim().toLowerCase();
    const minP = minPrice !== '' ? Number(minPrice) : null;
    const maxP = maxPrice !== '' ? Number(maxPrice) : null;

    return products
      .filter((p) => {
        if (category !== 'all' && p.category !== category) return false;
        if (municipality !== 'all' && p.municipality !== municipality) return false;
        if (brgyQ && !(p.barangay || '').toLowerCase().includes(brgyQ)) return false;
        if (minP !== null && !Number.isNaN(minP) && p.price < minP) return false;
        if (maxP !== null && !Number.isNaN(maxP) && p.price > maxP) return false;
        if (availabilityFilter !== 'all' && p.status !== availabilityFilter) return false;
        const hType = p.harvestType || p.harvestStatus;
        if (harvestFilter !== 'all' && hType !== harvestFilter) return false;
        const isVer = Boolean(verifiedMap.get(p.sellerId) ?? p.sellerVerified);
        if (verifiedOnly && !isVer) return false;

        if (q) {
          const catLabel =
            PRODUCT_CATEGORIES.find((c) => c.id === p.category)?.label || p.category;
          const hay = `${p.title} ${p.description || ''} ${catLabel} ${p.sellerName || ''} ${
            p.farmName || ''
          } ${p.municipality || ''} ${p.barangay || ''} ${p.province || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'price_asc') return a.price - b.price;
        if (sortBy === 'price_desc') return b.price - a.price;
        if (sortBy === 'name') return a.title.localeCompare(b.title);
        if (sortBy === 'upcoming_harvest') {
          const da = a.harvestDate ? new Date(a.harvestDate).getTime() : Number.MAX_SAFE_INTEGER;
          const dbTime = b.harvestDate ? new Date(b.harvestDate).getTime() : Number.MAX_SAFE_INTEGER;
          return da - dbTime;
        }
        return (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0);
      });
  }, [
    products,
    searchTerm,
    category,
    municipality,
    barangay,
    minPrice,
    maxPrice,
    availabilityFilter,
    harvestFilter,
    verifiedOnly,
    sortBy,
    verifiedMap,
  ]);

  // Real Firestore collections (only shown when unfiltered and real products exist)
  const collections = useMemo(() => {
    const active = products.filter((p) => p.status === 'active');
    const featured = active.filter((p) => p.featured).slice(0, 6);
    const availableNow = active
      .filter((p) => (p.harvestType || p.harvestStatus) === 'available_now')
      .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
    const upcomingHarvest = active
      .filter((p) => {
        const t = p.harvestType || p.harvestStatus;
        return t === 'pre_harvest' || t === 'ready_to_harvest';
      })
      .sort((a, b) => {
        const da = a.harvestDate ? new Date(a.harvestDate).getTime() : Number.MAX_SAFE_INTEGER;
        const dbTime = b.harvestDate ? new Date(b.harvestDate).getTime() : Number.MAX_SAFE_INTEGER;
        return da - dbTime;
      });
    const nearYou = publicProfile?.municipality
      ? active.filter((p) => p.municipality === publicProfile.municipality).slice(0, 6)
      : [];
    const recentlyAdded = [...active]
      .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0))
      .slice(0, 6);

    return {
      featured,
      freshHarvest: availableNow.slice(0, 6),
      availableNow: availableNow.slice(0, 6),
      upcomingHarvest: upcomingHarvest.slice(0, 6),
      nearYou,
      recentlyAdded,
    };
  }, [products, publicProfile?.municipality]);

  const featuredSellers = useMemo(() => {
    const countMap = new Map<string, number>();
    for (const p of products) {
      if (p.status === 'active' && p.sellerId) {
        countMap.set(p.sellerId, (countMap.get(p.sellerId) ?? 0) + 1);
      }
    }
    return sellers
      .filter((s) => s.role === 'farmer' || s.role === 'seller' || s.role === 'cooperative')
      .sort((a, b) => {
        const af = a.featured ? 1 : 0;
        const bf = b.featured ? 1 : 0;
        if (af !== bf) return bf - af;
        const av = a.verificationStatus === 'verified' ? 1 : 0;
        const bv = b.verificationStatus === 'verified' ? 1 : 0;
        if (av !== bv) return bv - av;
        return (countMap.get(b.uid) ?? 0) - (countMap.get(a.uid) ?? 0);
      })
      .slice(0, 3)
      .map((seller) => ({ seller, listingCount: countMap.get(seller.uid) ?? 0 }));
  }, [sellers, products]);

  const scrollToCatalog = () => {
    catalogRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const renderCollectionRow = (
    title: string,
    subtitle: string,
    items: Product[],
    onSeeAll?: () => void
  ) => {
    if (items.length === 0) return null;
    return (
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-[#142119]">{title}</h2>
            <p className="mt-0.5 text-xs text-[#4E5D53]">{subtitle}</p>
          </div>
          {onSeeAll && (
            <button
              type="button"
              onClick={onSeeAll}
              className="text-xs font-medium text-[#14532D] hover:underline"
            >
              View all in catalog
            </button>
          )}
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              verifiedSeller={verifiedMap.get(p.sellerId)}
              onClick={() => onNavigate(`/product/${p.id}`)}
            />
          ))}
        </div>
      </section>
    );
  };

  const paginated = filteredProducts.slice(0, visibleCount);

  return (
    <div className="space-y-12 pb-16">
      {/* A. Marketplace Hero Banner */}
      <section className="relative overflow-hidden border-b border-[#E2EAE4] bg-gradient-to-br from-white via-[#F5FBF6] to-[#EAF5ED]">
        <img
          src={LANDSCAPE_IMAGE}
          alt="Fresh harvests and farms in Marinduque, Philippines"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-[0.07]"
        />
        <div className="relative mx-auto max-w-[1200px] px-5 py-12 sm:px-6 md:py-16">
          <div className="agrigo-enter max-w-2xl">
            <p className="text-xs font-semibold tracking-wide text-[#15803D]">
              AgriGo Agricultural Marketplace
            </p>
            <h1 className="mt-2.5 font-display text-3xl font-extrabold tracking-[-0.03em] text-[#111E15] sm:text-5xl">
              Fresh From Our Farms, Straight to You.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-[#4B5D51] sm:text-base">
              Discover agricultural products from local Filipino farmers and support their growing
              businesses. Browse real published harvests and connect directly with growers.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={scrollToCatalog}
                className="rounded-xl bg-[#15803D] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_10px_22px_-10px_rgba(21,128,61,0.55)] transition-all hover:-translate-y-0.5 hover:bg-[#14532D]"
              >
                Explore Products
              </button>
              <button
                type="button"
                onClick={() =>
                  onNavigate(publicProfile ? '/dashboard/products' : '/register')
                }
                className="rounded-xl border border-[#CBD7CE] bg-white px-5 py-2.5 text-sm font-semibold text-[#111E15] transition-all hover:-translate-y-0.5 hover:border-[#15803D]/50 hover:bg-[#F7FAF7]"
              >
                Become a Seller
              </button>
            </div>
          </div>

          {/* B. Marketplace Search Bar */}
          <div className="mt-8 flex max-w-3xl flex-col gap-2 rounded-2xl border border-[#E2EAE4] bg-white p-2 shadow-[0_14px_34px_-18px_rgba(17,30,21,0.18)] sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-3 left-3.5 h-4 w-4 text-[#64766A]" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setVisibleCount(PAGE_SIZE);
                }}
                placeholder="Search products, categories, farmer names, farm names, or locations..."
                className="w-full rounded-xl py-2.5 pr-4 pl-10 text-sm text-[#111E15] placeholder:text-[#77887C] focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={scrollToCatalog}
              className="rounded-xl bg-[#15803D] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#14532D] whitespace-nowrap"
            >
              Search Listings
            </button>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1200px] space-y-14 px-5 sm:px-6">
        {/* C. 12 Category Navigation Cards */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-[#142119]">
                Browse by category
              </h2>
              <p className="mt-1 text-xs text-[#4E5D53]">
                Explore all 12 agricultural product categories available across AgriGo.
              </p>
            </div>
            {category !== 'all' && (
              <button
                type="button"
                onClick={() => setCategory('all')}
                className="text-xs font-medium text-[#14532D] hover:underline"
              >
                Show all categories
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {PRODUCT_CATEGORIES.map((cat) => (
              <CategoryCard
                key={cat.id}
                id={cat.id}
                title={cat.shortLabel}
                subtitle={cat.label}
                image={cat.image}
                active={category === cat.id}
                onSelect={(id) => {
                  setCategory(id === category ? 'all' : id);
                  setVisibleCount(PAGE_SIZE);
                  scrollToCatalog();
                }}
              />
            ))}
          </div>
        </section>

        {/* D. Curated Real Firestore Collections */}
        {!loading && !error && featuredSellers.length > 0 && !hasActiveFilters && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-[#111E15]">
                  Featured Sellers
                </h2>
                <p className="mt-1 text-sm text-[#4B5D51]">
                  Featured and verified local growers &amp; cooperatives selling directly on AgriGo.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/farmers')}
                className="text-xs font-semibold text-[#15803D] hover:underline"
              >
                View all sellers →
              </button>
            </div>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {featuredSellers.map(({ seller, listingCount }) => (
                <FarmerCard
                  key={seller.uid}
                  farmer={seller}
                  listingCount={listingCount}
                  onClick={() => onNavigate(`/store/${seller.uid}`)}
                />
              ))}
            </div>
          </section>
        )}

        {!loading && !error && products.length > 0 && !hasActiveFilters && (
          <div className="space-y-12">
            {renderCollectionRow(
              'Featured Products',
              'Highlighted published listings from registered growers.',
              collections.featured
            )}
            {renderCollectionRow(
              'Fresh on the Market',
              'Newest confirmed harvests ready for direct order right now.',
              collections.freshHarvest,
              () => {
                setHarvestFilter('available_now');
                scrollToCatalog();
              }
            )}
            {renderCollectionRow(
              'Available Now',
              'Confirmed stock ready for buyer inquiries and pickup coordination.',
              collections.availableNow,
              () => {
                setHarvestFilter('available_now');
                scrollToCatalog();
              }
            )}
            {renderCollectionRow(
              'Upcoming Harvest',
              'Pre-harvest and ready-to-harvest listings with estimated quantities and dates.',
              collections.upcomingHarvest,
              () => {
                setHarvestFilter('pre_harvest');
                scrollToCatalog();
              }
            )}
            {publicProfile?.municipality &&
              renderCollectionRow(
                `Products Near You (${publicProfile.municipality})`,
                'Published listings from your municipality.',
                collections.nearYou,
                () => {
                  setMunicipality(publicProfile.municipality || 'all');
                  scrollToCatalog();
                }
              )}
            {renderCollectionRow(
              'Recently Added',
              'Newest listings published directly by local farmers.',
              collections.recentlyAdded
            )}
          </div>
        )}

        {/* E. Full Filterable Catalog */}
        <section ref={catalogRef} className="space-y-5 scroll-mt-20">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E0E5DC] pb-4">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-[#142119]">
                All Marketplace Listings{' '}
                <span className="font-mono text-base font-normal text-[#4E5D53] tabular-nums">
                  ({filteredProducts.length})
                </span>
              </h2>
              <p className="mt-0.5 text-xs text-[#4E5D53]">
                Showing real published products only. Draft and archived items stay private.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowFilters((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E0E5DC] bg-white px-3.5 py-2 text-xs font-medium text-[#142119] hover:bg-[#FAFAF5]"
              >
                <Filter className="h-3.5 w-3.5 text-[#14532D]" />
                {showFilters ? 'Hide Filters' : 'Filters'}
              </button>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                className="rounded-lg border border-[#E0E5DC] bg-white px-3 py-2 text-xs font-medium text-[#142119]"
              >
                <option value="newest">Sort: Newest</option>
                <option value="price_asc">Price: Lowest to Highest</option>
                <option value="price_desc">Price: Highest to Lowest</option>
                <option value="name">Product Name (A–Z)</option>
                <option value="upcoming_harvest">Upcoming Harvest</option>
              </select>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#795548]/30 bg-[#F5F0EB] px-3 py-2 text-xs font-medium text-[#795548]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </button>
              )}
            </div>
          </div>

          <div className={`agrigo-collapse ${showFilters ? 'is-open' : ''}`}>
            <div>
              <div className="grid gap-3 rounded-2xl border border-[#E0E5DC] bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
              <label className="block">
                <span className="text-[11px] font-medium text-[#4E5D53]">Category</span>
                <select
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value as ProductCategory | 'all');
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-xs"
                >
                  <option value="all">All 12 categories</option>
                  {PRODUCT_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>{c.label}</option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-[11px] font-medium text-[#4E5D53]">Municipality</span>
                <select
                  value={municipality}
                  onChange={(e) => {
                    setMunicipality(e.target.value);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-xs"
                >
                  <option value="all">All municipalities</option>
                  {MARINDUQUE_MUNICIPALITIES.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="text-[11px] font-medium text-[#4E5D53]">Barangay</span>
                <input
                  type="text"
                  value={barangay}
                  onChange={(e) => {
                    setBarangay(e.target.value);
                    setVisibleCount(PAGE_SIZE);
                  }}
                  placeholder="Filter by barangay..."
                  className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-xs"
                />
              </label>

              <label className="block">
                <span className="text-[11px] font-medium text-[#4E5D53]">Harvest type</span>
                <select
                  value={harvestFilter}
                  onChange={(e) => {
                    setHarvestFilter(e.target.value as HarvestStatus | 'all');
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-xs"
                >
                  <option value="all">All harvest types</option>
                  <option value="available_now">Available Now (Confirmed)</option>
                  <option value="ready_to_harvest">Ready to Harvest (Est.)</option>
                  <option value="pre_harvest">Pre-Harvest (Est.)</option>
                </select>
              </label>

              <label className="block">
                <span className="text-[11px] font-medium text-[#4E5D53]">Min price (₱)</span>
                <input
                  type="number"
                  min="0"
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                  placeholder="0"
                  className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-xs tabular-nums"
                />
              </label>

              <label className="block">
                <span className="text-[11px] font-medium text-[#4E5D53]">Max price (₱)</span>
                <input
                  type="number"
                  min="0"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  placeholder="Any"
                  className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-xs tabular-nums"
                />
              </label>

              <label className="block">
                <span className="text-[11px] font-medium text-[#4E5D53]">Availability</span>
                <select
                  value={availabilityFilter}
                  onChange={(e) =>
                    setAvailabilityFilter(e.target.value as 'all' | 'active' | 'sold_out')
                  }
                  className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-xs"
                >
                  <option value="all">All published</option>
                  <option value="active">Active listings only</option>
                  <option value="sold_out">Sold out</option>
                </select>
              </label>

              <label className="flex items-center gap-2 pt-5 text-xs text-[#142119]">
                <input
                  type="checkbox"
                  checked={verifiedOnly}
                  onChange={(e) => setVerifiedOnly(e.target.checked)}
                  className="h-4 w-4 accent-[#14532D]"
                />
                Verified farmers only
              </label>
              </div>
            </div>
          </div>

          {error && <ErrorState message={error} onRetry={loadMarketplace} />}

          {loading ? (
            <LoadingState cards={6} />
          ) : paginated.length === 0 ? (
            <div className="rounded-2xl border border-[#E0E5DC] bg-white px-6 py-14 text-center">
              <Sprout className="mx-auto h-10 w-10 text-[#14532D] opacity-70" />
              <h3 className="mt-3 text-lg font-semibold text-[#142119]">
                {hasActiveFilters
                  ? 'No products match your current filters'
                  : 'Be the first farmer to publish on AgriGo'}
              </h3>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-[#4E5D53]">
                {hasActiveFilters
                  ? 'Try adjusting or resetting your filters to browse more local harvests.'
                  : 'AgriGo displays only real published listings from verified local growers. Add your first harvest today.'}
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="rounded-lg border border-[#E0E5DC] px-4 py-2 text-sm font-medium text-[#142119] hover:bg-[#FAFAF5]"
                  >
                    Reset Filters
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    onNavigate(publicProfile ? '/dashboard/products' : '/register')
                  }
                  className="rounded-lg bg-[#14532D] px-5 py-2 text-sm font-medium text-white hover:bg-[#0F3F22]"
                >
                  Publish a Product
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {paginated.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    verifiedSeller={verifiedMap.get(product.sellerId)}
                    onClick={() => onNavigate(`/product/${product.id}`)}
                  />
                ))}
              </div>

              {filteredProducts.length > visibleCount && (
                <div className="pt-4 text-center">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                    className="rounded-lg border border-[#E0E5DC] bg-white px-6 py-2.5 text-sm font-medium text-[#14532D] hover:bg-[#ECFDF3]"
                  >
                    Load more products ({filteredProducts.length - visibleCount} remaining)
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
};
