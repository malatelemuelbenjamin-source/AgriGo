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
  Sprout,
  Store,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatDate, normalizeVerificationStatus, ROLE_META } from '../lib/constants';
import type { FarmProfile, Product, PublicProfile } from '../lib/types';
import { ProductCard } from '../components/shared/Cards';
import { EmptyState, ErrorState, LoadingState } from '../components/shared/States';
import { Modal, ResilientImage, VerificationText } from '../components/ui/Primitives';

export const FarmerPublicProfilePage: React.FC<{
  farmerUid: string;
  onNavigate: (path: string) => void;
  onViewMarketplace: (sellerId: string) => void;
}> = ({ farmerUid, onNavigate, onViewMarketplace }) => {
  const { firebaseUser, publicProfile: viewerProfile } = useAuth();
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [farm, setFarm] = useState<FarmProfile | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [lightboxMediaId, setLightboxMediaId] = useState<string | null>(null);
  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [inquiryMsg, setInquiryMsg] = useState('');
  const [sendingInquiry, setSendingInquiry] = useState(false);
  const [inquiryStatus, setInquiryStatus] = useState<string | null>(null);
  const [inquiryError, setInquiryError] = useState<string | null>(null);

  const loadProfile = async () => {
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
            where('status', '==', 'active'),
            limit(24)
          )
        ).catch(() => null),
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
        prodSnap
          ? prodSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }))
          : []
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load farmer profile.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, [farmerUid]);

  const handleSendInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      onNavigate('/login');
      return;
    }
    const trimmed = inquiryMsg.trim();
    if (trimmed.length < 5) {
      setInquiryError('Please write a short inquiry (at least 5 characters).');
      return;
    }
    setSendingInquiry(true);
    setInquiryError(null);
    setInquiryStatus(null);
    try {
      const senderName = viewerProfile?.displayName || firebaseUser.displayName || 'AgriGo Buyer';
      await addDoc(collection(db, 'notifications'), {
        recipientId: farmerUid,
        title: `New inquiry from ${senderName}`.slice(0, 140),
        message: trimmed.slice(0, 500),
        kind: 'system',
        read: false,
        createdAt: serverTimestamp(),
      });
      setInquiryMsg('');
      setInquiryStatus('Your inquiry has been delivered to this farmer inside AgriGo.');
    } catch (err) {
      setInquiryError(err instanceof Error ? err.message : 'Unable to send inquiry right now.');
      try {
        handleFirestoreError(err, OperationType.CREATE, 'notifications');
      } catch {
        // Error context logged; already surfaced to user via inquiryError.
      }
    } finally {
      setSendingInquiry(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-[1200px] px-5 py-12 sm:px-6">
        <LoadingState label="Loading farmer profile..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-[1200px] px-5 py-12 sm:px-6">
        <ErrorState message={error} onRetry={loadProfile} />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="mx-auto max-w-[1200px] px-5 py-12 sm:px-6">
        <EmptyState
          title="Farmer profile not found"
          description="This profile may not exist yet or is currently unavailable."
          actionLabel="Back to Farmers Directory"
          onAction={() => onNavigate('/farmers')}
        />
      </div>
    );
  }

  const farmName = farm?.farmName || profile.farmName || profile.displayName;
  const description = farm?.description || profile.bio || '';
  const locationParts = [
    farm?.barangay || profile.barangay,
    farm?.municipality || profile.municipality,
    farm?.province || profile.province,
  ].filter(Boolean);
  const primaryCrops = farm?.primaryCrops?.length ? farm.primaryCrops : profile.primaryCrops || [];
  const secondaryCrops = farm?.secondaryCrops?.length
    ? farm.secondaryCrops
    : profile.secondaryCrops || [];
  const agProducts = farm?.agriculturalProducts?.length
    ? farm.agriculturalProducts
    : profile.agriculturalProducts || [];
  const farmingMethods = farm?.farmingMethods?.length
    ? farm.farmingMethods
    : profile.farmingMethods || [];
  const harvestPeriods = farm?.expectedHarvestPeriods?.length
    ? farm.expectedHarvestPeriods
    : profile.expectedHarvestPeriods || [];
  const primaryActivities = farm?.primaryActivities?.length
    ? farm.primaryActivities
    : profile.primaryActivities || [];
  const yearsExp = farm?.yearsExperience ?? profile.farmingYears;
  const galleryIds = farm?.galleryIds?.length ? farm.galleryIds : profile.farmGalleryIds || [];
  const coverId = farm?.coverMediaId || profile.coverMediaId;
  const sizeText =
    farm?.farmSize && farm.farmSize > 0
      ? `${farm.farmSize} ${farm.sizeUnit === 'sqm' ? 'sqm' : 'ha'}`
      : profile.farmSizeHa && profile.farmSizeHa > 0
      ? `${profile.farmSizeHa} ha`
      : null;

  return (
    <div className="mx-auto max-w-[1200px] space-y-8 px-5 py-8 sm:px-6 md:py-10">
      <button
        type="button"
        onClick={() => onNavigate('/farmers')}
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#4E5D53] hover:text-[#14532D]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Farmers
      </button>

      {/* Cover & Header */}
      <div className="overflow-hidden rounded-2xl border border-[#E0E5DC] bg-white">
        <ResilientImage
          mediaId={coverId}
          alt={`${farmName} cover photograph`}
          aspectClass="h-52 sm:h-72 w-full"
        />

        <div className="flex flex-col gap-6 p-6 md:flex-row md:items-end md:justify-between">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
            <div className="-mt-16 h-24 w-24 shrink-0 overflow-hidden rounded-2xl border-4 border-white bg-[#ECFDF3] shadow-sm sm:h-28 sm:w-28">
              <ResilientImage
                mediaId={profile.avatarMediaId}
                alt={profile.displayName}
                aspectClass="h-full w-full"
              />
            </div>

            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#4E5D53]">
                <span>{ROLE_META[profile.role]?.label || 'Farmer'}</span>
                <span>·</span>
                <VerificationText status={normalizeVerificationStatus(profile.verificationStatus)} />
              </div>
              <h1 className="text-2xl font-semibold tracking-tight text-[#142119] sm:text-3xl">
                {farmName}
              </h1>
              <p className="text-sm font-medium text-[#4E5D53]">{profile.displayName}</p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-[#4E5D53]">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-[#795548]" />
                  {locationParts.length ? locationParts.join(', ') : 'Marinduque, Philippines'}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-[#795548]" />
                  Joined {formatDate(profile.createdAt)}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onViewMarketplace(farmerUid)}
              className="inline-flex items-center gap-2 rounded-lg border border-[#E0E5DC] bg-white px-4 py-2.5 text-sm font-medium text-[#142119] hover:bg-[#FAFAF5]"
            >
              <Store className="h-4 w-4 text-[#14532D]" />
              Browse Products
            </button>
            <button
              type="button"
              onClick={() => {
                setInquiryStatus(null);
                setInquiryError(null);
                setInquiryOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-[#14532D] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#0F3F22]"
            >
              <MessageSquare className="h-4 w-4" />
              Send Inquiry
            </button>
          </div>
        </div>
      </div>

      {/* Farm Details Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <div className="rounded-2xl border border-[#E0E5DC] bg-white p-6">
            <h2 className="text-lg font-semibold text-[#142119]">About the Farm</h2>
            <p className="mt-3 text-sm leading-relaxed text-[#4E5D53]">
              {description ||
                'This farmer has not added a farm introduction yet. You can send an inquiry directly to ask about crops and harvest schedules.'}
            </p>
            {farm?.productionInfo && (
              <p className="mt-3 border-t border-[#E0E5DC] pt-3 text-sm leading-relaxed text-[#4E5D53]">
                {farm.productionInfo}
              </p>
            )}
          </div>

          {/* Crops & Practices */}
          <div className="rounded-2xl border border-[#E0E5DC] bg-white p-6 space-y-5">
            <h2 className="text-lg font-semibold text-[#142119]">Crops &amp; Agricultural Details</h2>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <p className="text-xs font-medium text-[#795548]">Primary crops</p>
                <p className="mt-1 text-sm text-[#142119]">
                  {primaryCrops.length ? primaryCrops.join(' · ') : 'Not listed yet'}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-[#795548]">Secondary / intercrops</p>
                <p className="mt-1 text-sm text-[#142119]">
                  {secondaryCrops.length ? secondaryCrops.join(' · ') : 'Not listed yet'}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-[#795548]">Agricultural products</p>
                <p className="mt-1 text-sm text-[#142119]">
                  {agProducts.length ? agProducts.join(' · ') : 'See live listings below'}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-[#795548]">Farming methods</p>
                <p className="mt-1 text-sm text-[#142119]">
                  {farmingMethods.length ? farmingMethods.join(' · ') : 'Not specified'}
                </p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-xs font-medium text-[#795548]">Expected harvest periods</p>
                <p className="mt-1 text-sm text-[#142119]">
                  {harvestPeriods.length ? harvestPeriods.join(' · ') : 'Ask farmer via inquiry'}
                </p>
              </div>
            </div>
          </div>

          {/* Farm Gallery */}
          <div className="rounded-2xl border border-[#E0E5DC] bg-white p-6">
            <h2 className="text-lg font-semibold text-[#142119]">Farm Photo Gallery</h2>
            {galleryIds.length === 0 ? (
              <p className="mt-3 text-sm text-[#4E5D53]">No farm gallery photographs uploaded yet.</p>
            ) : (
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {galleryIds.map((id) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setLightboxMediaId(id)}
                    className="overflow-hidden rounded-xl border border-[#E0E5DC] text-left transition-transform hover:scale-[1.01]"
                  >
                    <ResilientImage
                      mediaId={id}
                      alt={`${farmName} photo`}
                      aspectClass="aspect-[4/3]"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Side Summary Card */}
        <aside className="space-y-4 lg:col-span-4">
          <div className="rounded-2xl border border-[#E0E5DC] bg-white p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#142119]">Farm Snapshot</h2>
            <dl className="divide-y divide-[#E0E5DC] text-sm">
              <div className="flex justify-between py-2.5">
                <dt className="text-[#4E5D53]">Experience</dt>
                <dd className="font-mono font-medium text-[#142119] tabular-nums">
                  {yearsExp != null && yearsExp > 0 ? `${yearsExp} yrs` : '—'}
                </dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-[#4E5D53]">Farm size</dt>
                <dd className="font-mono font-medium text-[#142119] tabular-nums">
                  {sizeText || '—'}
                </dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-[#4E5D53]">Arrangement</dt>
                <dd className="font-medium text-[#142119]">
                  {farm?.landOwnership || profile.landTenure || '—'}
                </dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-[#4E5D53]">Active listings</dt>
                <dd className="font-mono font-medium text-[#142119] tabular-nums">
                  {products.length}
                </dd>
              </div>
            </dl>
            {primaryActivities.length > 0 && (
              <div className="border-t border-[#E0E5DC] pt-3">
                <p className="text-xs font-medium text-[#795548]">Activities</p>
                <p className="mt-1 text-xs leading-relaxed text-[#4E5D53]">
                  {primaryActivities.join(' · ')}
                </p>
              </div>
            )}
            <div className="rounded-xl bg-[#FAFAF5] p-3.5 text-xs leading-relaxed text-[#4E5D53]">
              <Sprout className="mb-1 h-4 w-4 text-[#14532D]" />
              For privacy protection, personal phone numbers, email addresses, and street addresses
              are never shown publicly. Use <strong className="text-[#142119]">Send Inquiry</strong>{' '}
              to connect safely.
            </div>
          </div>
        </aside>
      </div>

      {/* Live Products */}
      <div className="space-y-4">
        <h2 className="text-2xl font-semibold tracking-tight text-[#142119]">
          Available Products ({products.length})
        </h2>
        {products.length === 0 ? (
          <EmptyState
            title="No active products listed yet"
            description="This farmer has no active marketplace listings right now. Check back soon or send an inquiry."
          />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} onClick={() => onViewMarketplace(farmerUid)} />
            ))}
          </div>
        )}
      </div>

      {/* Lightbox Modal */}
      {lightboxMediaId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#142119]/80 p-4"
          onClick={() => setLightboxMediaId(null)}
        >
          <button
            type="button"
            aria-label="Close gallery preview"
            onClick={() => setLightboxMediaId(null)}
            className="absolute top-5 right-5 rounded-lg bg-white/90 p-2 text-[#142119]"
          >
            <X className="h-5 w-5" />
          </button>
          <div className="w-full max-w-3xl overflow-hidden rounded-2xl bg-white" onClick={(e) => e.stopPropagation()}>
            <ResilientImage mediaId={lightboxMediaId} alt={farmName} aspectClass="aspect-[16/10]" />
          </div>
        </div>
      )}

      {/* Safe Inquiry Modal (does NOT expose private PII) */}
      <Modal
        open={inquiryOpen}
        title={`Send an inquiry to ${farmName}`}
        onClose={() => setInquiryOpen(false)}
        maxWidthClass="max-w-lg"
      >
        {!firebaseUser ? (
          <div className="space-y-4">
            <p className="text-sm text-[#4E5D53]">
              Please sign in first to send a protected message to this farmer inside AgriGo. Private
              phone numbers and emails are never exposed publicly.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('/login')}
              className="rounded-lg bg-[#14532D] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0F3F22]"
            >
              Sign in to Send Inquiry
            </button>
          </div>
        ) : (
          <form onSubmit={handleSendInquiry} className="space-y-4">
            <p className="text-xs leading-relaxed text-[#4E5D53]">
              Your inquiry is delivered as an in-app notification to the farmer. Do not share
              sensitive financial information in initial inquiries.
            </p>
            <textarea
              rows={4}
              required
              value={inquiryMsg}
              onChange={(e) => setInquiryMsg(e.target.value)}
              placeholder="Ask about crop availability, bulk pricing, pickup schedule, or harvest dates..."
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
                className="rounded-lg border border-[#E0E5DC] px-4 py-2 text-sm text-[#142119]"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={sendingInquiry}
                className="rounded-lg bg-[#14532D] px-5 py-2 text-sm font-medium text-white hover:bg-[#0F3F22] disabled:opacity-60"
              >
                {sendingInquiry ? 'Sending...' : 'Send Inquiry'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
