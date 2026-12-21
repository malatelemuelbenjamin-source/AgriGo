import React, { useEffect, useMemo, useState } from 'react';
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
import { ArrowLeft, MapPin, MessageSquare, Search, UserCircle2, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { normalizeVerificationStatus, PRODUCT_CATEGORIES } from '../lib/constants';
import type { FarmProfile, Product, ProductCategory, PublicProfile } from '../lib/types';
import { ProductCard } from '../components/shared/Cards';
import { EmptyState, ErrorState, LoadingState } from '../components/shared/States';
import { Modal, ResilientImage, VerificationText } from '../components/ui/Primitives';

export const FarmerStorefrontPage: React.FC<{
  farmerUid: string;
  onNavigate: (path: string) => void;
}> = ({ farmerUid, onNavigate }) => {
  const { firebaseUser, publicProfile: viewerProfile } = useAuth();
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [farm, setFarm] = useState<FarmProfile | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ProductCategory | 'all'>('all');
  const [lightboxId, setLightboxId] = useState<string | null>(null);

  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [inquiryMsg, setInquiryMsg] = useState('');
  const [sending, setSending] = useState(false);
  const [inquiryStatus, setInquiryStatus] = useState<string | null>(null);
  const [inquiryError, setInquiryError] = useState<string | null>(null);

  const loadStorefront = async () => {
    setLoading(true);
    setError(null);
    try {
      const [pubSnap, farmSnap, prodSnap] = await Promise.all([
        getDoc(doc(db, 'publicProfiles', farmerUid)),
        getDoc(doc(db, 'farms', `farm_${farmerUid}`)).catch(() => null),
        getDocs(
          query(
            collection(db, 'products'),
            where('sellerId', '==', farmerUid),
            where('status', 'in', ['active', 'sold_out']),
            limit(60)
          )
        ),
      ]);

      if (!pubSnap.exists()) {
        setProfile(null);
        setFarm(null);
        setProducts([]);
        return;
      }

      setProfile(pubSnap.data() as PublicProfile);
      setFarm(
        farmSnap && farmSnap.exists()
          ? ({ id: farmSnap.id, ...(farmSnap.data() as Omit<FarmProfile, 'id'>) } as FarmProfile)
          : null
      );
      setProducts(
        prodSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }))
          .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load storefront.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStorefront();
  }, [farmerUid]);

  const availableCategories = useMemo(() => {
    const set = new Set<ProductCategory>(products.map((p) => p.category));
    return PRODUCT_CATEGORIES.filter((c) => set.has(c.id));
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return products.filter((p) => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (q) {
        const hay = `${p.title} ${p.description || ''} ${p.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, searchTerm, categoryFilter]);

  const handleSendInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      onNavigate('/login');
      return;
    }
    if (inquiryMsg.trim().length < 5) {
      setInquiryError('Please write a short inquiry message (at least 5 characters).');
      return;
    }
    setSending(true);
    setInquiryError(null);
    setInquiryStatus(null);
    try {
      const senderName = viewerProfile?.displayName || firebaseUser.displayName || 'AgriGo Buyer';
      await addDoc(collection(db, 'notifications'), {
        recipientId: farmerUid,
        title: `Storefront inquiry from ${senderName}`.slice(0, 140),
        message: inquiryMsg.trim().slice(0, 500),
        kind: 'system',
        read: false,
        createdAt: serverTimestamp(),
      });
      setInquiryMsg('');
      setInquiryStatus('Inquiry delivered safely to this farmer via AgriGo notifications.');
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
        <LoadingState label="Loading farmer storefront..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-[1200px] px-5 py-12 sm:px-6">
        <ErrorState message={error} onRetry={loadStorefront} />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-[1200px] px-5 py-12 sm:px-6">
        <EmptyState
          title="Storefront not found"
          description="This farmer storefront does not exist or is currently unavailable."
          actionLabel="Explore Marketplace"
          onAction={() => onNavigate('/marketplace')}
        />
      </div>
    );
  }

  const farmName = farm?.farmName || profile.farmName || profile.displayName;
  const description = farm?.description || profile.bio || '';
  const locationText = [
    farm?.barangay || profile.barangay,
    farm?.municipality || profile.municipality,
    farm?.province || profile.province,
  ]
    .filter(Boolean)
    .join(', ');
  const isVerified = normalizeVerificationStatus(profile.verificationStatus) === 'verified';
  const galleryIds = farm?.galleryIds?.length ? farm.galleryIds : profile.farmGalleryIds || [];
  const isOwner = firebaseUser?.uid === farmerUid;

  return (
    <div className="mx-auto max-w-[1200px] space-y-8 px-5 py-8 sm:px-6 md:py-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onNavigate('/marketplace')}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4E5D53] hover:text-[#14532D]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Marketplace
        </button>
        {isOwner && (
          <button
            type="button"
            onClick={() => onNavigate('/dashboard/products')}
            className="rounded-lg bg-[#14532D] px-4 py-2 text-xs font-medium text-white hover:bg-[#0F3F22]"
          >
            Manage My Products
          </button>
        )}
      </div>

      {/* Storefront Banner */}
      <div className="overflow-hidden rounded-2xl border border-[#E0E5DC] bg-white">
        <ResilientImage
          mediaId={farm?.coverMediaId || profile.coverMediaId}
          alt={`${farmName} cover photo`}
          aspectClass="h-48 sm:h-64 w-full"
        />
        <div className="flex flex-col gap-5 p-6 md:flex-row md:items-end md:justify-between">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <div className="-mt-16 h-24 w-24 shrink-0 overflow-hidden rounded-2xl border-4 border-white bg-[#ECFDF3] shadow-sm">
              <ResilientImage
                mediaId={profile.avatarMediaId}
                alt={profile.displayName}
                aspectClass="h-full w-full"
              />
            </div>
            <div>
              <VerificationText status={normalizeVerificationStatus(profile.verificationStatus)} />
              <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#142119] sm:text-3xl">
                {farmName}
              </h1>
              <p className="text-sm text-[#4E5D53]">{profile.displayName}</p>
              <p className="mt-1 flex items-center gap-1 text-xs text-[#4E5D53]">
                <MapPin className="h-3.5 w-3.5 text-[#795548]" />
                {locationText || 'Marinduque, Philippines'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate(`/farmers/${farmerUid}`)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E0E5DC] bg-white px-4 py-2 text-sm font-medium text-[#142119] hover:bg-[#FAFAF5]"
            >
              <UserCircle2 className="h-4 w-4 text-[#14532D]" />
              Farmer Profile
            </button>
            <button
              type="button"
              onClick={() => {
                setInquiryStatus(null);
                setInquiryError(null);
                setInquiryOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-4 py-2 text-sm font-medium text-white hover:bg-[#0F3F22]"
            >
              <MessageSquare className="h-4 w-4" />
              Send Inquiry
            </button>
          </div>
        </div>

        {description && (
          <div className="border-t border-[#E0E5DC] px-6 py-4 text-sm leading-relaxed text-[#4E5D53]">
            {description}
          </div>
        )}
      </div>

      {/* Storefront Search & Category Filter */}
      <div className="space-y-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <h2 className="text-2xl font-semibold tracking-tight text-[#142119]">
            Storefront Products{' '}
            <span className="font-mono text-base font-normal text-[#4E5D53] tabular-nums">
              ({filteredProducts.length})
            </span>
          </h2>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-[#4E5D53]" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search this storefront..."
              className="w-full rounded-lg border border-[#E0E5DC] bg-white py-2 pr-3 pl-9 text-sm"
            />
          </div>
        </div>

        {availableCategories.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                categoryFilter === 'all'
                  ? 'bg-[#14532D] text-white'
                  : 'border border-[#E0E5DC] bg-white text-[#4E5D53]'
              }`}
            >
              All ({products.length})
            </button>
            {availableCategories.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCategoryFilter(c.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                  categoryFilter === c.id
                    ? 'bg-[#14532D] text-white'
                    : 'border border-[#E0E5DC] bg-white text-[#4E5D53]'
                }`}
              >
                {c.shortLabel}
              </button>
            ))}
          </div>
        )}

        {filteredProducts.length === 0 ? (
          <EmptyState
            title="No published products in this view"
            description="This farmer has no matching active listings right now. Check back soon or send an inquiry."
          />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProducts.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                verifiedSeller={isVerified}
                onClick={() => onNavigate(`/product/${p.id}`)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Farm Photo Gallery */}
      {galleryIds.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-[#142119]">Farm Photo Gallery</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {galleryIds.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setLightboxId(id)}
                className="overflow-hidden rounded-xl border border-[#E0E5DC]"
              >
                <ResilientImage mediaId={id} alt={`${farmName} photo`} aspectClass="aspect-[4/3]" />
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Lightbox */}
      {lightboxId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#142119]/80 p-4"
          onClick={() => setLightboxId(null)}
        >
          <button
            type="button"
            aria-label="Close preview"
            onClick={() => setLightboxId(null)}
            className="absolute top-5 right-5 rounded-lg bg-white/90 p-2 text-[#142119]"
          >
            <X className="h-5 w-5" />
          </button>
          <div className="w-full max-w-3xl overflow-hidden rounded-2xl bg-white" onClick={(e) => e.stopPropagation()}>
            <ResilientImage mediaId={lightboxId} alt={farmName} aspectClass="aspect-[16/10]" />
          </div>
        </div>
      )}

      {/* Safe Inquiry Modal */}
      <Modal
        open={inquiryOpen}
        title={`Inquire with ${farmName}`}
        onClose={() => setInquiryOpen(false)}
        maxWidthClass="max-w-lg"
      >
        {!firebaseUser ? (
          <div className="space-y-4">
            <p className="text-sm text-[#4E5D53]">
              Sign in first to send a protected inquiry. Private phone numbers and emails are never
              displayed publicly.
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
              Your message is delivered securely through AgriGo in-app notifications without
              exposing private contact details.
            </p>
            <textarea
              rows={4}
              required
              value={inquiryMsg}
              onChange={(e) => setInquiryMsg(e.target.value)}
              placeholder="Ask about available harvest quantities, wholesale options, or pickup schedule..."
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
