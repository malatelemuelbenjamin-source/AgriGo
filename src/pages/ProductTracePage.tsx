import React, { useEffect, useState } from 'react';
import { doc, getDoc } from 'firebase/firestore';
import {
  ArrowLeft,
  CalendarDays,
  Check,
  Copy,
  MapPin,
  Printer,
  ShieldCheck,
  Sprout,
  Store,
  Truck,
} from 'lucide-react';
import { db } from '../lib/firebase';
import {
  formatPHP,
  HARVEST_META,
  normalizeVerificationStatus,
} from '../lib/constants';
import type { FarmProfile, HarvestStatus, Product, PublicProfile } from '../lib/types';
import { ErrorState, LoadingState } from '../components/shared/States';
import { ResilientImage, VerificationText } from '../components/ui/Primitives';

export const ProductTracePage: React.FC<{
  productId: string;
  onNavigate: (path: string) => void;
}> = ({ productId, onNavigate }) => {
  const [product, setProduct] = useState<Product | null>(null);
  const [seller, setSeller] = useState<PublicProfile | null>(null);
  const [farm, setFarm] = useState<FarmProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const loadTrace = async () => {
    setLoading(true);
    setError(null);
    try {
      const prodSnap = await getDoc(doc(db, 'products', productId));
      if (!prodSnap.exists()) {
        setProduct(null);
        return;
      }
      const pData = { id: prodSnap.id, ...(prodSnap.data() as Omit<Product, 'id'>) };
      setProduct(pData);
      const [sSnap, fSnap] = await Promise.all([
        getDoc(doc(db, 'publicProfiles', pData.sellerId)).catch(() => null),
        getDoc(doc(db, 'farms', `farm_${pData.sellerId}`)).catch(() => null),
      ]);
      setSeller(sSnap && sSnap.exists() ? (sSnap.data() as PublicProfile) : null);
      setFarm(
        fSnap && fSnap.exists()
          ? ({ id: fSnap.id, ...(fSnap.data() as Omit<FarmProfile, 'id'>) } as FarmProfile)
          : null
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load product origin details right now.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTrace();
  }, [productId]);

  const copyTraceUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-[960px] px-5 py-14 sm:px-6">
        <LoadingState label="Verifying farm-to-table origin record..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-[960px] px-5 py-14 sm:px-6">
        <ErrorState message={error} onRetry={loadTrace} />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-[960px] px-5 py-16 text-center sm:px-6">
        <h1 className="font-display text-2xl font-bold text-[#111E15]">
          Traceability record not found
        </h1>
        <p className="mt-2 text-sm text-[#4B5D51]">
          This listing may have been removed or is not publicly active.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/marketplace')}
          className="mt-6 rounded-xl bg-[#15803D] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#14532D]"
        >
          Back to Marketplace
        </button>
      </div>
    );
  }

  const traceCode = `TRC-${product.id.slice(-8).toUpperCase()}`;
  const isVerified =
    normalizeVerificationStatus(seller?.verificationStatus) === 'verified' ||
    Boolean(product.sellerVerified);
  const rawHs = (product.harvestType || product.harvestStatus || 'available_now') as HarvestStatus;
  const hsMeta = HARVEST_META[rawHs] || HARVEST_META.available_now;
  const displayUnit =
    (product.unit === 'other' || String(product.unit) === 'custom') && product.customUnit
      ? product.customUnit
      : product.unit;
  const farmName = farm?.farmName || seller?.farmName || product.farmName || 'Local AgriGo Farm';
  const originLocation = [
    farm?.barangay || seller?.barangay || product.barangay,
    farm?.municipality || seller?.municipality || product.municipality || 'Marinduque',
    farm?.province || seller?.province || product.province || 'Marinduque',
  ]
    .filter(Boolean)
    .join(', ');
  const methods = (farm?.farmingMethods?.length ? farm.farmingMethods : seller?.farmingMethods) || [];
  const yearsExp = farm?.yearsExperience ?? seller?.farmingYears;

  const stages = [
    {
      step: '01',
      title: 'Farm Origin',
      icon: Sprout,
      summary: farmName,
      detail: `${originLocation}${yearsExp ? ` · ${yearsExp} years farming experience` : ''}`,
    },
    {
      step: '02',
      title: 'Growing Method & Verification',
      icon: ShieldCheck,
      summary: isVerified ? 'Admin-Verified Grower' : 'Registered Local Grower',
      detail:
        methods.length > 0
          ? `Methods: ${methods.join(', ')}`
          : 'Direct listing published under the grower’s AgriGo profile.',
    },
    {
      step: '03',
      title: 'Harvest & Freshness',
      icon: CalendarDays,
      summary: hsMeta.shortLabel || 'Available Now',
      detail: product.harvestDate
        ? `Target/Harvest date: ${product.harvestDate}${product.condition ? ` · ${product.condition}` : ''}`
        : product.condition || 'Listed directly by the grower upon readiness.',
    },
    {
      step: '04',
      title: 'Direct Farm-to-Buyer Fulfillment',
      icon: Truck,
      summary: 'Zero Intermediary Markup',
      detail: 'Fulfilled directly via local AgriGo rider delivery or farm pickup.',
    },
  ];

  return (
    <div className="bg-[#F7FAF7]">
      <div className="mx-auto max-w-[960px] px-5 py-10 sm:px-6 md:py-14">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <button
            type="button"
            onClick={() => onNavigate(`/product/${product.id}`)}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4B5D51] hover:text-[#15803D]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to product
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={copyTraceUrl}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#CBD7CE] bg-white px-3.5 text-xs font-semibold text-[#111E15] hover:border-[#15803D]"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-[#15803D]" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied link' : 'Copy trace link'}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#15803D] px-3.5 text-xs font-semibold text-white hover:bg-[#14532D]"
            >
              <Printer className="h-3.5 w-3.5" />
              Print origin card
            </button>
          </div>
        </div>

        <article className="overflow-hidden rounded-3xl border border-[#E2EAE4] bg-white shadow-[0_18px_46px_-28px_rgba(17,30,21,0.18)]">
          {/* Header Banner */}
          <div className="border-b border-[#E2EAE4] bg-gradient-to-r from-[#ECFDF5] via-white to-[#F0F6F1] p-6 sm:p-8">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
              <div className="h-24 w-24 shrink-0 overflow-hidden rounded-2xl border border-[#E2EAE4] bg-[#F7FAF7]">
                <ResilientImage
                  mediaId={product.mainImageId || product.imageIds?.[0]}
                  alt={product.title}
                  aspectClass="h-24 w-24"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#15803D] px-3 py-0.5 font-mono text-[11px] font-semibold text-white">
                    {traceCode}
                  </span>
                  <VerificationText status={isVerified ? 'verified' : 'unverified'} />
                </div>
                <h1 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-[#111E15] sm:text-3xl">
                  {product.title}
                </h1>
                <p className="mt-1 flex flex-wrap items-center gap-3 text-sm text-[#4B5D51]">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-[#15803D]" />
                    {originLocation}
                  </span>
                  <span className="font-mono font-bold text-[#15803D]">
                    {formatPHP(product.price)} / {displayUnit}
                  </span>
                </p>
              </div>
            </div>
          </div>

          {/* 4-Stage Farm-to-Table Timeline */}
          <div className="p-6 sm:p-8">
            <h2 className="font-display text-lg font-bold text-[#111E15]">
              Farm-to-Table Origin Timeline
            </h2>
            <p className="mt-1 text-xs text-[#64766A]">
              Live record linked directly to this AgriGo product and its registered grower profile.
            </p>

            <ol className="mt-6 space-y-4">
              {stages.map((s) => (
                <li
                  key={s.step}
                  className="flex items-start gap-4 rounded-2xl border border-[#E2EAE4] bg-[#F7FAF7] p-4"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#15803D] shadow-sm">
                    <s.icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] font-semibold text-[#15803D]">
                        STEP {s.step}
                      </span>
                      <span className="text-xs font-medium text-[#64766A]">· {s.title}</span>
                    </div>
                    <p className="mt-0.5 text-sm font-bold text-[#111E15]">{s.summary}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#4B5D51]">{s.detail}</p>
                  </div>
                </li>
              ))}
            </ol>

            {/* Footer Actions */}
            <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2EAE4] pt-6 print:hidden">
              <p className="text-xs text-[#64766A]">
                Verify this listing programmatically via{' '}
                <code className="rounded bg-[#F0F6F1] px-1.5 py-0.5 font-mono text-[11px] text-[#15803D]">
                  GET /api/public/v1/trace/{product.id}
                </code>
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate(`/store/${product.sellerId}`)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#CBD7CE] bg-white px-4 text-xs font-semibold text-[#111E15] hover:border-[#15803D]"
                >
                  <Store className="h-3.5 w-3.5 text-[#15803D]" />
                  Visit Farm Storefront
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate(`/product/${product.id}`)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#15803D] px-4 text-xs font-semibold text-white hover:bg-[#14532D]"
                >
                  Order Directly
                </button>
              </div>
            </div>
          </div>
        </article>
      </div>
    </div>
  );
};
