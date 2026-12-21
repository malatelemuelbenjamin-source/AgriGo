import React, { useEffect, useMemo, useState } from 'react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import {
  ArrowRight,
  Code2,
  MapPin,
  RefreshCw,
  Search,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { db } from '../lib/firebase';
import {
  formatPHP,
  MARINDUQUE_MUNICIPALITIES,
  PRODUCT_CATEGORIES,
} from '../lib/constants';
import type { Product, ProductCategory } from '../lib/types';
import { ErrorState, LoadingState } from '../components/shared/States';
import { EmptyState } from '../components/ui/Primitives';

interface PriceRow {
  key: string;
  produce: string;
  category: ProductCategory;
  categoryLabel: string;
  unit: string;
  minPrice: number;
  avgPrice: number;
  maxPrice: number;
  listingCount: number;
  farmCount: number;
  readyNowCount: number;
  upcomingCount: number;
  municipalities: string[];
  sampleProductId: string;
}

export const MarketPricesPage: React.FC<{
  onNavigate: (path: string, category?: ProductCategory) => void;
}> = ({ onNavigate }) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [category, setCategory] = useState<ProductCategory | 'all'>('all');
  const [municipality, setMunicipality] = useState('all');
  const [harvestFilter, setHarvestFilter] = useState<'all' | 'available_now' | 'upcoming'>('all');
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const loadLivePrices = async () => {
    setLoading(true);
    setError(null);
    try {
      const snap = await getDocs(
        query(collection(db, 'products'), where('status', 'in', ['active', 'sold_out']), limit(250))
      );
      setProducts(
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }))
      );
      setLastUpdated(new Date());
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load live marketplace prices right now.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLivePrices();
  }, []);

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return products.filter((p) => {
      if (!(typeof p.price === 'number' && p.price > 0)) return false;
      if (category !== 'all' && p.category !== category) return false;
      if (municipality !== 'all' && p.municipality !== municipality) return false;
      if (harvestFilter === 'available_now' && p.harvestStatus !== 'available_now') return false;
      if (harvestFilter === 'upcoming' && p.harvestStatus === 'available_now') return false;
      if (q) {
        const hay = `${p.title} ${p.category} ${p.municipality || ''} ${p.farmName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, category, municipality, harvestFilter, searchTerm]);

  const rows: PriceRow[] = useMemo(() => {
    const map = new Map<
      string,
      {
        produce: string;
        category: ProductCategory;
        unit: string;
        prices: number[];
        sellerIds: Set<string>;
        municipalities: Set<string>;
        readyNowCount: number;
        upcomingCount: number;
        sampleProductId: string;
      }
    >();

    for (const p of filteredProducts) {
      const unit =
        (p.unit === 'other' || String(p.unit) === 'custom') && p.customUnit?.trim()
          ? p.customUnit.trim()
          : p.unit || 'kg';
      const title = p.title.trim().replace(/\s+/g, ' ');
      const key = `${title.toLowerCase()}__${p.category}__${unit.toLowerCase()}`;
      let entry = map.get(key);
      if (!entry) {
        entry = {
          produce: title,
          category: p.category,
          unit,
          prices: [],
          sellerIds: new Set<string>(),
          municipalities: new Set<string>(),
          readyNowCount: 0,
          upcomingCount: 0,
          sampleProductId: p.id,
        };
        map.set(key, entry);
      }
      entry.prices.push(p.price);
      if (p.sellerId) entry.sellerIds.add(p.sellerId);
      if (p.municipality) entry.municipalities.add(p.municipality);
      if (p.harvestStatus === 'available_now') entry.readyNowCount += 1;
      else entry.upcomingCount += 1;
    }

    return Array.from(map.entries())
      .map(([key, e]) => {
        const sorted = [...e.prices].sort((a, b) => a - b);
        const avg = sorted.reduce((acc, n) => acc + n, 0) / sorted.length;
        const catMeta = PRODUCT_CATEGORIES.find((c) => c.id === e.category);
        return {
          key,
          produce: e.produce,
          category: e.category,
          categoryLabel: catMeta?.label || e.category,
          unit: e.unit,
          minPrice: sorted[0],
          avgPrice: avg,
          maxPrice: sorted[sorted.length - 1],
          listingCount: sorted.length,
          farmCount: e.sellerIds.size,
          readyNowCount: e.readyNowCount,
          upcomingCount: e.upcomingCount,
          municipalities: Array.from(e.municipalities).sort(),
          sampleProductId: e.sampleProductId,
        };
      })
      .sort((a, b) => b.listingCount - a.listingCount || a.produce.localeCompare(b.produce));
  }, [filteredProducts]);

  const chartData = useMemo(
    () =>
      rows.slice(0, 8).map((r) => ({
        name: r.produce.length > 16 ? `${r.produce.slice(0, 15)}…` : r.produce,
        Low: Math.round(r.minPrice * 100) / 100,
        Average: Math.round(r.avgPrice * 100) / 100,
        High: Math.round(r.maxPrice * 100) / 100,
      })),
    [rows]
  );

  const summary = useMemo(() => {
    const readyNow = filteredProducts.filter((p) => p.harvestStatus === 'available_now').length;
    const municipalities = new Set(
      filteredProducts.map((p) => p.municipality).filter(Boolean)
    );
    const categories = new Set(filteredProducts.map((p) => p.category));
    return {
      totalListings: filteredProducts.length,
      trackedItems: rows.length,
      categoriesCount: categories.size,
      municipalitiesCount: municipalities.size,
      readyNow,
    };
  }, [filteredProducts, rows]);

  return (
    <div className="bg-[#F7FAF7]">
      {/* Bright Agmula-style Hero */}
      <section className="border-b border-[#E2EAE4] bg-gradient-to-b from-white to-[#F0F6F1]">
        <div className="mx-auto max-w-[1200px] px-5 py-12 sm:px-6 md:py-16">
          <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#BBF7D0] bg-[#ECFDF5] px-3.5 py-1 text-xs font-semibold text-[#15803D]">
                <TrendingUp className="h-3.5 w-3.5" />
                Live Direct-From-Farm Pricing
              </div>
              <h1 className="mt-4 font-display text-3xl font-extrabold tracking-tight text-[#111E15] sm:text-4xl lg:text-5xl">
                Real-Time Market Prices
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-[#4B5D51] sm:text-base">
                Transparent farm-gate prices across Marinduque calculated directly from live
                farmer listings on AgriGo—no middlemen, no hidden markups, and no estimated filler
                data.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={loadLivePrices}
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#CBD7CE] bg-white px-4 text-xs font-semibold text-[#111E15] transition-colors hover:border-[#15803D] hover:text-[#15803D]"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                Refresh Prices
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/developers')}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#15803D] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#14532D]"
              >
                <Code2 className="h-3.5 w-3.5" />
                Price Feed API
              </button>
            </div>
          </div>

          {/* Search & Filters Card */}
          <div className="mt-8 rounded-2xl border border-[#E2EAE4] bg-white p-4 shadow-[0_14px_34px_-24px_rgba(17,30,21,0.18)]">
            <div className="grid gap-3 md:grid-cols-12">
              <div className="relative md:col-span-5">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#64766A]" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search crop, vegetable, seafood, or farm..."
                  className="h-11 w-full rounded-xl border border-[#CBD7CE] bg-[#F7FAF7] pr-3.5 pl-10 text-sm text-[#111E15] placeholder:text-[#64766A] focus:border-[#15803D] focus:bg-white focus:outline-none"
                />
              </div>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ProductCategory | 'all')}
                aria-label="Filter by category"
                className="h-11 rounded-xl border border-[#CBD7CE] bg-white px-3 text-sm text-[#111E15] md:col-span-3"
              >
                <option value="all">All categories</option>
                {PRODUCT_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
              <select
                value={municipality}
                onChange={(e) => setMunicipality(e.target.value)}
                aria-label="Filter by municipality"
                className="h-11 rounded-xl border border-[#CBD7CE] bg-white px-3 text-sm text-[#111E15] md:col-span-2"
              >
                <option value="all">All towns</option>
                {MARINDUQUE_MUNICIPALITIES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <select
                value={harvestFilter}
                onChange={(e) =>
                  setHarvestFilter(e.target.value as 'all' | 'available_now' | 'upcoming')
                }
                aria-label="Filter by harvest readiness"
                className="h-11 rounded-xl border border-[#CBD7CE] bg-white px-3 text-sm text-[#111E15] md:col-span-2"
              >
                <option value="all">All readiness</option>
                <option value="available_now">Available now</option>
                <option value="upcoming">Upcoming / Pre-order</option>
              </select>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1200px] space-y-8 px-5 py-10 sm:px-6">
        {/* Live KPI Strip */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'Listings Tracked', value: summary.totalListings },
            { label: 'Produce Entries', value: summary.trackedItems },
            { label: 'Ready-Now Supply', value: summary.readyNow },
            { label: 'Active Municipalities', value: summary.municipalitiesCount },
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-[#E2EAE4] bg-white p-5 shadow-[0_8px_24px_-20px_rgba(17,30,21,0.14)]"
            >
              <p className="text-xs font-medium text-[#64766A]">{stat.label}</p>
              <p className="mt-1.5 font-mono text-3xl font-bold text-[#111E15] tabular-nums">
                {loading ? '—' : stat.value}
              </p>
            </div>
          ))}
        </div>

        {loading && <LoadingState label="Computing live prices from local farm listings..." />}
        {!loading && error && <ErrorState message={error} onRetry={loadLivePrices} />}

        {!loading && !error && rows.length === 0 && (
          <EmptyState
            title="No matching market listings yet"
            description="As farmers publish produce on AgriGo, their live prices automatically appear here with zero middleman markups or placeholder figures."
            actionLabel="Explore Marketplace"
            onAction={() => onNavigate('/marketplace')}
          />
        )}

        {!loading && !error && rows.length > 0 && (
          <>
            {/* Price Comparison Chart */}
            {chartData.length > 0 && (
              <div className="rounded-2xl border border-[#E2EAE4] bg-white p-6 shadow-[0_10px_28px_-22px_rgba(17,30,21,0.14)]">
                <div className="mb-5 flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#111E15]">
                      Farm-Gate Price Range (PHP)
                    </h2>
                    <p className="text-xs text-[#64766A]">
                      Lowest, average, and highest listed price across top active items.
                    </p>
                  </div>
                  {lastUpdated && (
                    <span className="font-mono text-[11px] text-[#64766A]">
                      Updated {lastUpdated.toLocaleTimeString()}
                    </span>
                  )}
                </div>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2EAE4" vertical={false} />
                      <XAxis
                        dataKey="name"
                        tick={{ fontSize: 11, fill: '#4B5D51' }}
                        axisLine={{ stroke: '#E2EAE4' }}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: '#4B5D51' }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v) => `₱${v}`}
                      />
                      <Tooltip
                        formatter={(val: unknown) => formatPHP(Number(val) || 0)}
                        contentStyle={{
                          borderRadius: '12px',
                          border: '1px solid #E2EAE4',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="Low" fill="#86EFAC" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="Average" fill="#15803D" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="High" fill="#14532D" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}

            {/* Market Price Table */}
            <div className="overflow-hidden rounded-2xl border border-[#E2EAE4] bg-white shadow-[0_10px_28px_-22px_rgba(17,30,21,0.14)]">
              <div className="border-b border-[#E2EAE4] px-5 py-4">
                <h2 className="font-display text-lg font-bold text-[#111E15]">
                  Live Produce Price Index
                </h2>
                <p className="mt-0.5 text-xs text-[#64766A]">
                  Showing {rows.length} produce group{rows.length === 1 ? '' : 's'} aggregated from{' '}
                  {filteredProducts.length} real farmer listing{filteredProducts.length === 1 ? '' : 's'}.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[#E2EAE4] bg-[#F7FAF7] text-[11px] font-semibold tracking-wide text-[#4B5D51] uppercase">
                    <tr>
                      <th className="px-5 py-3">Produce</th>
                      <th className="px-4 py-3">Unit</th>
                      <th className="px-4 py-3 text-right">Low</th>
                      <th className="px-4 py-3 text-right">Avg</th>
                      <th className="px-4 py-3 text-right">High</th>
                      <th className="px-4 py-3">Origin</th>
                      <th className="px-4 py-3 text-center">Supply</th>
                      <th className="px-5 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2EAE4]">
                    {rows.map((r) => (
                      <tr key={r.key} className="transition-colors hover:bg-[#F7FAF7]">
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-[#111E15]">{r.produce}</p>
                          <p className="text-xs text-[#64766A]">{r.categoryLabel}</p>
                        </td>
                        <td className="px-4 py-3.5 font-mono text-xs text-[#4B5D51]">
                          per {r.unit}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-xs text-[#4B5D51] tabular-nums">
                          {formatPHP(r.minPrice)}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-sm font-bold text-[#15803D] tabular-nums">
                          {formatPHP(r.avgPrice)}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono text-xs text-[#4B5D51] tabular-nums">
                          {formatPHP(r.maxPrice)}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-[#4B5D51]">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-[#15803D]" />
                            {r.municipalities.slice(0, 2).join(', ') || 'Marinduque'}
                            {r.municipalities.length > 2
                              ? ` +${r.municipalities.length - 2}`
                              : ''}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <span className="inline-flex rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-semibold text-[#15803D]">
                            {r.listingCount} {r.listingCount === 1 ? 'offer' : 'offers'}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onNavigate(`/trace/${r.sampleProductId}`)}
                              className="text-xs font-medium text-[#4B5D51] underline-offset-2 hover:text-[#15803D] hover:underline"
                            >
                              Trace
                            </button>
                            <button
                              type="button"
                              onClick={() => onNavigate('/marketplace', r.category)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#CBD7CE] bg-white px-2.5 py-1 text-xs font-semibold text-[#15803D] hover:border-[#15803D] hover:bg-[#ECFDF5]"
                            >
                              Shop
                              <ArrowRight className="h-3 w-3" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
