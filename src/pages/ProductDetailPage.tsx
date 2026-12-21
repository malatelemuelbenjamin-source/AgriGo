import React, { useEffect, useState } from 'react';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  where,
} from 'firebase/firestore';
import {
  ArrowLeft,
  Calendar,
  MapPin,
  MessageSquare,
  ShieldCheck,
  ShoppingBag,
  Store,
  UserCircle2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  formatDate,
  formatPHP,
  HARVEST_META,
  normalizeVerificationStatus,
  PRODUCT_CATEGORIES,
} from '../lib/constants';
import type { Product, PublicProfile } from '../lib/types';
import { ProductCard } from '../components/shared/Cards';
import { EmptyState, ErrorState, LoadingState } from '../components/shared/States';
import { Modal, ResilientImage, VerificationText } from '../components/ui/Primitives';

export const ProductDetailPage: React.FC<{
  productId: string;
  onNavigate: (path: string) => void;
}> = ({ productId, onNavigate }) => {
  const { firebaseUser, publicProfile: viewerProfile, addToCart } = useAuth();
  const [product, setProduct] = useState<Product | null>(null);
  const [seller, setSeller] = useState<PublicProfile | null>(null);
  const [otherProducts, setOtherProducts] = useState<Product[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [orderQty, setOrderQty] = useState(1);
  const [cartAdded, setCartAdded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [inquiryMsg, setInquiryMsg] = useState('');
  const [sending, setSending] = useState(false);
  const [inquiryStatus, setInquiryStatus] = useState<string | null>(null);
  const [inquiryError, setInquiryError] = useState<string | null>(null);

  const loadProduct = async () => {
    setLoading(true);
    setError(null);
    setActiveIdx(0);
    try {
      const prodSnap = await getDoc(doc(db, 'products', productId));
      if (!prodSnap.exists()) {
        setProduct(null);
        return;
      }
      const prodData = { id: prodSnap.id, ...(prodSnap.data() as Omit<Product, 'id'>) };
      setProduct(prodData);

      const [sellerSnap, othersSnap] = await Promise.all([
        getDoc(doc(db, 'publicProfiles', prodData.sellerId)).catch(() => null),
        getDocs(
          query(
            collection(db, 'products'),
            where('sellerId', '==', prodData.sellerId),
            where('status', 'in', ['active', 'sold_out']),
            limit(6)
          )
        ).catch(() => null),
      ]);

      setSeller(sellerSnap && sellerSnap.exists() ? (sellerSnap.data() as PublicProfile) : null);
      setOtherProducts(
        othersSnap
          ? othersSnap.docs
              .map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }))
              .filter((p) => p.id !== prodData.id)
              .slice(0, 3)
          : []
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'This product may be unpublished or restricted.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProduct();
  }, [productId]);

  const handleSendInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product) return;
    if (!firebaseUser) {
      onNavigate('/login');
      return;
    }
    if (inquiryMsg.trim().length < 5) {
      setInquiryError('Please enter a short inquiry message (at least 5 characters).');
      return;
    }
    setSending(true);
    setInquiryError(null);
    setInquiryStatus(null);
    try {
      const senderName = viewerProfile?.displayName || firebaseUser.displayName || 'AgriGo Buyer';
      await addDoc(collection(db, 'notifications'), {
        recipientId: product.sellerId,
        title: `Product inquiry: ${product.title}`.slice(0, 140),
        message: `${senderName}: ${inquiryMsg.trim()}`.slice(0, 500),
        kind: 'system',
        read: false,
        createdAt: serverTimestamp(),
      });
      setInquiryMsg('');
      setInquiryStatus('Your inquiry has been sent to the farmer inside AgriGo.');
    } catch (err) {
      setInquiryError(err instanceof Error ? err.message : 'Unable to send inquiry.');
      try {
        handleFirestoreError(err, OperationType.CREATE, 'notifications');
      } catch {
        // Error context logged; already surfaced to user via inquiryError.
      }
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-[1200px] px-5 py-12 sm:px-6">
        <LoadingState label="Loading product details..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-[1200px] px-5 py-12 sm:px-6">
        <ErrorState message={error} onRetry={loadProduct} />
      </div>
    );
  }

  if (!product) {
    return (
      <div className="mx-auto max-w-[1200px] px-5 py-12 sm:px-6">
        <EmptyState
          title="Product not found"
          description="This listing may have been archived, removed, or saved as a private draft."
          actionLabel="Back to Marketplace"
          onAction={() => onNavigate('/marketplace')}
        />
      </div>
    );
  }

  const images =
    product.imageIds && product.imageIds.length > 0
      ? product.mainImageId && product.imageIds.includes(product.mainImageId)
        ? [product.mainImageId, ...product.imageIds.filter((id) => id !== product.mainImageId)]
        : product.imageIds
      : product.mainImageId
      ? [product.mainImageId]
      : [];

  const activeMediaId = images[activeIdx] || null;
  const harvestType = product.harvestType || product.harvestStatus || 'available_now';
  const hMeta = HARVEST_META[harvestType];
  const displayUnit =
    product.unit === 'other' && product.customUnit ? product.customUnit : product.unit;
  const catMeta = PRODUCT_CATEGORIES.find((c) => c.id === product.category);
  const sellerVerified = seller
    ? normalizeVerificationStatus(seller.verificationStatus) === 'verified'
    : Boolean(product.sellerVerified);

  return (
    <div className="mx-auto max-w-[1200px] space-y-10 px-5 py-8 sm:px-6 md:py-10">
      <button
        type="button"
        onClick={() => onNavigate('/marketplace')}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4E5D53] hover:text-[#14532D]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Marketplace
      </button>

      <div className="grid gap-8 lg:grid-cols-12">
        {/* Gallery */}
        <div className="space-y-3 lg:col-span-6">
          <div
            key={activeMediaId || 'empty'}
            className="agrigo-enter overflow-hidden rounded-2xl border border-[#E0E5DC] bg-white shadow-xs"
          >
            <ResilientImage
              mediaId={activeMediaId}
              allowCategoryFallback={false}
              alt={product.title}
              aspectClass="aspect-[4/3]"
              className="[&_img]:transition-transform [&_img]:duration-500 [&_img]:ease-[cubic-bezier(0.16,1,0.3,1)] hover:[&_img]:scale-[1.04]"
            />
          </div>
          {images.length > 1 && (
            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {images.map((id, i) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveIdx(i)}
                  className={`h-16 w-20 shrink-0 overflow-hidden rounded-xl border transition-all duration-200 ${
                    i === activeIdx
                      ? 'scale-[1.03] border-[#14532D] ring-2 ring-[#14532D]/30 shadow-xs'
                      : 'border-[#E0E5DC] opacity-75 hover:opacity-100 hover:border-[#14532D]/45'
                  }`}
                >
                  <ResilientImage
                    mediaId={id}
                    allowCategoryFallback={false}
                    alt={`${product.title} thumbnail ${i + 1}`}
                    aspectClass="h-full w-full"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details */}
        <div className="space-y-6 lg:col-span-6">
          <div className="rounded-2xl border border-[#E0E5DC] bg-white p-6 space-y-5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span
                className={`inline-flex rounded-md border px-2.5 py-0.5 font-medium ${hMeta.badgeTone}`}
              >
                {hMeta.shortLabel}
              </span>
              <span className="text-[#4E5D53]">{catMeta?.label || product.category}</span>
              {product.status === 'sold_out' && (
                <span className="font-semibold text-[#9B2C2C]">· Sold out</span>
              )}
              {product.status === 'draft' && (
                <span className="font-semibold text-[#795548]">· Draft (Owner preview)</span>
              )}
              {product.status === 'archived' && (
                <span className="font-semibold text-[#795548]">· Archived (Hidden)</span>
              )}
            </div>

            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-[#142119] sm:text-3xl">
                {product.title}
              </h1>
              <div className="mt-3 flex items-baseline gap-2">
                <p className="font-mono text-3xl font-semibold text-[#14532D] tabular-nums">
                  {formatPHP(product.price)}
                </p>
                <span className="text-sm text-[#4E5D53]">/ {displayUnit}</span>
                <span className="ml-auto text-xs font-medium text-[#795548]">
                  {hMeta.priceQualifier}
                </span>
              </div>
            </div>

            <p className="text-sm leading-relaxed text-[#4E5D53]">
              {product.description || 'No additional description provided by the farmer.'}
            </p>

            <dl className="divide-y divide-[#E0E5DC] border-t border-[#E0E5DC] text-sm">
              <div className="flex justify-between py-2.5">
                <dt className="text-[#4E5D53]">{hMeta.stockQualifier}</dt>
                <dd className="font-mono font-medium text-[#142119] tabular-nums">
                  {product.availableQty} {displayUnit}
                </dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-[#4E5D53]">Minimum order</dt>
                <dd className="font-mono font-medium text-[#142119] tabular-nums">
                  {product.minOrderQty} {displayUnit}
                </dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-[#4E5D53]">Location</dt>
                <dd className="inline-flex items-center gap-1 text-[#142119]">
                  <MapPin className="h-3.5 w-3.5 text-[#795548]" />
                  {[product.barangay, product.municipality, product.province]
                    .filter(Boolean)
                    .join(', ') || 'Marinduque'}
                </dd>
              </div>
              {product.harvestDate && (
                <div className="flex justify-between py-2.5">
                  <dt className="text-[#4E5D53]">
                    {harvestType === 'available_now' ? 'Harvest date' : 'Expected harvest date'}
                  </dt>
                  <dd className="inline-flex items-center gap-1 text-[#142119]">
                    <Calendar className="h-3.5 w-3.5 text-[#795548]" />
                    {formatDate(product.harvestDate)}
                  </dd>
                </div>
              )}
              {product.condition && (
                <div className="flex justify-between py-2.5">
                  <dt className="text-[#4E5D53]">Condition</dt>
                  <dd className="text-[#142119]">{product.condition}</dd>
                </div>
              )}
            </dl>

            <div className="rounded-xl bg-[#FAFAF5] p-3.5 text-xs leading-relaxed text-[#4E5D53]">
              <strong className="text-[#142119]">{hMeta.shortLabel}:</strong> {hMeta.description}
              {harvestType !== 'available_now' && (
                <>
                  <br />
                  Upcoming harvest items cannot be added to checkout until confirmed available. Use{' '}
                  <strong className="text-[#142119]">Send Inquiry</strong> to coordinate directly with the farmer.
                </>
              )}
            </div>

            {product.status === 'active' &&
              harvestType === 'available_now' &&
              product.availableQty >= product.minOrderQty &&
              firebaseUser?.uid !== product.sellerId && (
                <div className="space-y-2.5 rounded-xl border border-[#14532D]/20 bg-[#ECFDF3]/50 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <label className="text-xs font-medium text-[#142119]">
                      Quantity ({displayUnit})
                    </label>
                    <input
                      type="number"
                      min={product.minOrderQty}
                      max={product.availableQty}
                      step={1}
                      value={Math.max(product.minOrderQty, Math.min(product.availableQty, orderQty))}
                      onChange={(e) => setOrderQty(Number(e.target.value) || product.minOrderQty)}
                      className="w-24 rounded-lg border border-[#E0E5DC] bg-white px-3 py-1.5 text-right font-mono text-sm tabular-nums"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const clamped = Math.max(
                        product.minOrderQty,
                        Math.min(product.availableQty, Math.round(orderQty) || product.minOrderQty)
                      );
                      addToCart({
                        productId: product.id,
                        title: product.title,
                        unit: displayUnit,
                        price: product.price,
                        quantity: clamped,
                        minOrderQty: product.minOrderQty,
                        availableQty: product.availableQty,
                        sellerId: product.sellerId,
                        sellerName: seller?.displayName || product.sellerName || 'Farmer',
                        farmName: seller?.farmName || product.farmName,
                        municipality: product.municipality || 'Boac',
                        category: product.category,
                        harvestStatus: harvestType,
                        availabilityStatus: product.availabilityStatus,
                        imageId: product.mainImageId || product.imageIds?.[0],
                      });
                      setCartAdded(true);
                    }}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#14532D] px-5 py-3 text-sm font-medium text-white hover:bg-[#0F3F22]"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    Add to Cart — {formatPHP(product.price * Math.max(product.minOrderQty, Math.min(product.availableQty, orderQty)))}
                  </button>
                  {cartAdded && (
                    <div className="flex items-center justify-between text-xs text-[#14532D]">
                      <span>Added to cart!</span>
                      <button
                        type="button"
                        onClick={() => onNavigate('/cart')}
                        className="font-semibold underline"
                      >
                        Go to Cart
                      </button>
                    </div>
                  )}
                </div>
              )}

            <button
              type="button"
              onClick={() => {
                setInquiryStatus(null);
                setInquiryError(null);
                setInquiryOpen(true);
              }}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#14532D]/30 bg-white px-5 py-2.5 text-sm font-medium text-[#14532D] hover:bg-[#ECFDF3]"
            >
              <MessageSquare className="h-4 w-4" />
              Send Inquiry to Farmer
            </button>

            <button
              type="button"
              onClick={() => onNavigate(`/trace/${product.id}`)}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#E2EAE4] bg-[#F7FAF7] px-5 py-2.5 text-xs font-semibold text-[#15803D] transition-colors hover:border-[#15803D] hover:bg-[#ECFDF5]"
            >
              <ShieldCheck className="h-4 w-4" />
              Trace Farm-to-Table Origin
            </button>
          </div>

          {/* Grower Card */}
          <div className="rounded-2xl border border-[#E0E5DC] bg-white p-5">
            <div className="flex flex-wrap items-center gap-4">
              <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-[#E0E5DC] bg-[#ECFDF3]">
                <ResilientImage
                  mediaId={seller?.avatarMediaId}
                  alt={seller?.displayName || product.sellerName || 'Farmer'}
                  aspectClass="h-14 w-14"
                />
              </div>
              <div className="min-w-0 flex-1">
                <VerificationText
                  status={
                    seller ? normalizeVerificationStatus(seller.verificationStatus) : 'not_applied'
                  }
                />
                <p className="truncate text-base font-semibold text-[#142119]">
                  {seller?.farmName || product.farmName || product.sellerName}
                </p>
                <p className="text-xs text-[#4E5D53]">
                  {seller?.displayName || product.sellerName}
                </p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onNavigate(`/store/${product.sellerId}`)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#E0E5DC] px-3 py-2 text-xs font-medium text-[#14532D] hover:bg-[#ECFDF3]"
              >
                <Store className="h-3.5 w-3.5" />
                Visit Storefront
              </button>
              <button
                type="button"
                onClick={() => onNavigate(`/farmers/${product.sellerId}`)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#E0E5DC] px-3 py-2 text-xs font-medium text-[#142119] hover:bg-[#FAFAF5]"
              >
                <UserCircle2 className="h-3.5 w-3.5" />
                Farmer Profile
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Other Products from Same Farmer */}
      {otherProducts.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-2xl font-semibold tracking-tight text-[#142119]">
            More from {seller?.farmName || product.farmName || product.sellerName}
          </h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {otherProducts.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                verifiedSeller={sellerVerified}
                onClick={() => onNavigate(`/product/${p.id}`)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Safe Inquiry Modal */}
      <Modal
        open={inquiryOpen}
        title={`Ask about ${product.title}`}
        onClose={() => setInquiryOpen(false)}
        maxWidthClass="max-w-lg"
      >
        {!firebaseUser ? (
          <div className="space-y-4">
            <p className="text-sm text-[#4E5D53]">
              Sign in to send a protected inquiry to this farmer. Private contact details remain
              hidden until agreed.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('/login')}
              className="rounded-lg bg-[#14532D] px-5 py-2.5 text-sm font-medium text-white"
            >
              Sign in to Send Inquiry
            </button>
          </div>
        ) : (
          <form onSubmit={handleSendInquiry} className="space-y-4">
            <p className="text-xs text-[#4E5D53]">
              Delivered through AgriGo notifications. Online checkout and payment processing are
              not enabled in Phase 3.
            </p>
            <textarea
              rows={4}
              required
              value={inquiryMsg}
              onChange={(e) => setInquiryMsg(e.target.value)}
              placeholder={`Hi, I would like to ask about ${product.title} (availability, quantity, pickup)...`}
              className="w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
            />
            {inquiryStatus && (
              <p className="rounded-lg bg-[#ECFDF3] px-3 py-2 text-xs font-medium text-[#14532D]">
                {inquiryStatus}
              </p>
            )}
            {inquiryError && (
              <p className="rounded-lg bg-[#FFF5F5] px-3 py-2 text-xs font-medium text-[#9B2C2C]">
                {inquiryError}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setInquiryOpen(false)}
                className="rounded-lg border border-[#E0E5DC] px-4 py-2 text-sm text-[#4E5D53]"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={sending}
                className="rounded-lg bg-[#14532D] px-5 py-2 text-sm font-medium text-white disabled:opacity-60"
              >
                {sending ? 'Sending...' : 'Send Inquiry'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
