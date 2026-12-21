import React, { useEffect, useState } from 'react';
import {
  collection,
  getDocs,
  limit,
  query,
  where,
} from 'firebase/firestore';
import { ArrowRight, MapPin, Navigation, ShieldCheck, Truck, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db } from '../lib/firebase';
import { formatDate, formatPHP } from '../lib/constants';
import {
  acceptDeliveryOffer,
  fetchAvailableDeliveryOffers,
  shareConsentedRiderLocation,
  type RedactedOffer,
} from '../lib/logisticsApi';
import type { Delivery } from '../lib/types';
import { EmptyState } from './ui/Primitives';

export const DeliveryView: React.FC<{
  onSignIn: () => void;
  onNavigate?: (path: string) => void;
}> = ({ onSignIn, onNavigate }) => {
  const { firebaseUser, publicProfile, isAdmin, settings } = useAuth();
  const [offers, setOffers] = useState<RedactedOffer[]>([]);
  const [myDeliveries, setMyDeliveries] = useState<Delivery[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadDeliveries = async () => {
    if (!firebaseUser) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErr(null);
    try {
      const [riderSnap, buyerSnap, sellerSnap] = await Promise.all([
        getDocs(query(collection(db, 'deliveries'), where('riderId', '==', firebaseUser.uid), limit(50))),
        getDocs(query(collection(db, 'deliveries'), where('buyerId', '==', firebaseUser.uid), limit(50))),
        getDocs(query(collection(db, 'deliveries'), where('sellerId', '==', firebaseUser.uid), limit(50))),
      ]);
      const map = new Map<string, Delivery>();
      [...riderSnap.docs, ...buyerSnap.docs, ...sellerSnap.docs].forEach((d) => {
        map.set(d.id, { id: d.id, ...(d.data() as Omit<Delivery, 'id'>) });
      });
      setMyDeliveries(Array.from(map.values()));

      // Fetch redacted open offers via trusted server endpoint (approved riders & admins only)
      try {
        const res = await fetchAvailableDeliveryOffers();
        setOffers(res.offers || []);
      } catch {
        setOffers([]);
      }
    } catch (e) {
      console.error('Deliveries load error:', e);
      setErr('Unable to load deliveries right now.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDeliveries();
  }, [firebaseUser?.uid]);

  if (!firebaseUser || !publicProfile) {
    return (
      <EmptyState
        title="Sign in to coordinate deliveries"
        description="Track your AgriGo orders, apply as a verified Marinduque rider, or manage delivery dispatches securely."
        actionLabel="Sign in with Google"
        onAction={onSignIn}
      />
    );
  }

  const handleAcceptOffer = async (offer: RedactedOffer) => {
    setBusyId(offer.id);
    setErr(null);
    setMsg(null);
    try {
      await acceptDeliveryOffer(offer.id);
      setMsg(`Accepted delivery ${offer.deliveryRefCode || offer.orderCode}.`);
      await loadDeliveries();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to accept delivery offer.');
    } finally {
      setBusyId(null);
    }
  };

  const handleShareGps = async (d: Delivery) => {
    if (!navigator.geolocation) {
      setErr('Geolocation is not supported by this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        setBusyId(d.id);
        setErr(null);
        setMsg(null);
        try {
          await shareConsentedRiderLocation(d.id, {
            consent: true,
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracyMeters: pos.coords.accuracy,
          });
          setMsg(`Shared consented GPS pin for ${d.deliveryRefCode || d.orderCode}.`);
          await loadDeliveries();
        } catch (e) {
          setErr(e instanceof Error ? e.message : 'Unable to share GPS pin.');
        } finally {
          setBusyId(null);
        }
      },
      () => {
        setErr('Location permission declined. No coordinates were recorded.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#E0E5DC] pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-[#142119]">
            Delivery &amp; Logistics
          </h1>
          <p className="mt-1 text-sm text-[#4E5D53]">
            Configured base fees: {formatPHP(settings.baseDeliveryFee)} same municipality ·{' '}
            {formatPHP(settings.crossMunicipalityFee)} cross-municipality. Final fees are verified server-side.
          </p>
        </div>
        {onNavigate && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigate('/rider/register')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E0E5DC] bg-white px-3.5 py-2 text-xs font-medium text-[#142119] hover:bg-[#FAFAF5]"
            >
              <UserPlus className="h-3.5 w-3.5 text-[#14532D]" />
              Rider Registration
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/rider/dashboard')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#0F3F22]"
            >
              <Truck className="h-3.5 w-3.5" />
              Rider Dashboard
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => onNavigate('/admin/logistics')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#14532D]/30 bg-[#ECFDF3] px-3.5 py-2 text-xs font-medium text-[#14532D] hover:bg-[#DCFCE7]"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Admin Logistics
              </button>
            )}
          </div>
        )}
      </div>

      {msg && (
        <div className="rounded-xl border border-[#14532D]/25 bg-[#ECFDF3] px-4 py-2.5 text-sm text-[#14532D]">
          {msg}
        </div>
      )}
      {err && (
        <div className="rounded-xl border border-[#9B2C2C]/30 bg-[#FFF5F5] px-4 py-2.5 text-sm text-[#9B2C2C]">
          {err}
        </div>
      )}

      {/* Redacted Offers (Approved Riders / Admin) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-[#142119]">
            Available Delivery Offers ({offers.length})
          </h2>
          <span className="text-xs text-[#4E5D53]">
            Buyer contact &amp; exact address remain hidden until accepted
          </span>
        </div>
        {loading ? (
          <div className="h-28 animate-pulse rounded-xl bg-[#ECFDF3]" />
        ) : offers.length === 0 ? (
          <p className="rounded-xl border border-[#E0E5DC] bg-white p-6 text-sm text-[#4E5D53]">
            No delivery offers available for your account right now. Only administrator-approved
            riders can view and accept unassigned delivery offers.
          </p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {offers.map((offer) => (
              <div key={offer.id} className="rounded-xl border border-[#E0E5DC] bg-white p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-xs text-[#4E5D53]">
                      {offer.deliveryRefCode} · {offer.orderCode}
                    </p>
                    <p className="mt-1 text-sm font-medium text-[#142119]">
                      {offer.pickupLocationGeneral} → {offer.destinationGeneral}
                    </p>
                  </div>
                  <p className="font-mono text-base font-semibold text-[#14532D] tabular-nums">
                    {formatPHP(offer.fee)}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyId === offer.id}
                  onClick={() => handleAcceptOffer(offer)}
                  className="mt-4 rounded-lg bg-[#14532D] px-4 py-2 text-xs font-medium text-white hover:bg-[#0F3F22] disabled:opacity-50"
                >
                  {busyId === offer.id ? 'Accepting...' : 'Accept Delivery Offer'}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Active & Past Deliveries */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-[#142119]">
          My Active &amp; Completed Deliveries ({myDeliveries.length})
        </h2>
        {myDeliveries.length === 0 ? (
          <EmptyState
            title="No deliveries linked to your account yet"
            description="Orders you placed for delivery, seller dispatches, or jobs you accepted as an approved rider appear here."
          />
        ) : (
          <div className="space-y-4">
            {myDeliveries.map((d) => (
              <div key={d.id} className="rounded-xl border border-[#E0E5DC] bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="font-mono text-xs text-[#4E5D53]">
                      {d.deliveryRefCode || d.orderCode} · {formatDate(d.createdAt)} ·{' '}
                      <span className="font-semibold capitalize text-[#14532D]">
                        {d.status.replace(/_/g, ' ')}
                      </span>
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-sm text-[#142119]">
                      <MapPin className="h-3.5 w-3.5 text-[#14532D]" />
                      {d.pickupLocation} → {d.destination}
                    </p>
                    {d.riderName && (
                      <p className="mt-1 text-xs text-[#4E5D53]">Rider: {d.riderName}</p>
                    )}
                    {d.gpsConsent && d.lastLat != null && d.lastLng != null && (
                      <p className="mt-1 font-mono text-[11px] text-[#14532D]">
                        Last consented GPS pin: {d.lastLat.toFixed(5)}, {d.lastLng.toFixed(5)}
                      </p>
                    )}
                  </div>
                  <p className="font-mono text-base font-semibold text-[#142119] tabular-nums">
                    {formatPHP(d.fee)}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap gap-2 border-t border-[#E0E5DC] pt-3">
                  {onNavigate && (
                    <button
                      type="button"
                      onClick={() => onNavigate(`/delivery/${d.id}`)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#0F3F22]"
                    >
                      Open Tracking
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {d.riderId === firebaseUser.uid &&
                    !['delivered', 'cancelled', 'returned', 'failed_delivery'].includes(d.status) && (
                      <button
                        type="button"
                        disabled={busyId === d.id}
                        onClick={() => handleShareGps(d)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#E0E5DC] px-3 py-1.5 text-xs font-medium text-[#142119] hover:bg-[#FAFAF5]"
                      >
                        <Navigation className="h-3.5 w-3.5 text-[#14532D]" />
                        Share Consented GPS
                      </button>
                    )}
                  {onNavigate && d.riderId === firebaseUser.uid && (
                    <button
                      type="button"
                      onClick={() => onNavigate('/rider/dashboard')}
                      className="rounded-lg border border-[#14532D]/30 px-3 py-1.5 text-xs font-medium text-[#14532D]"
                    >
                      Manage in Rider Dashboard
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
