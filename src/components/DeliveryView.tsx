import React, { useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { MapPin, Navigation, Upload } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db, handleFirestoreError, OperationType, safeId } from '../lib/firebase';
import { formatDate, formatPHP } from '../lib/constants';
import { uploadMediaAsset } from '../lib/media';
import type { Delivery } from '../lib/types';
import { EmptyState, Modal, ResilientImage } from './ui/Primitives';

export const DeliveryView: React.FC<{ onSignIn: () => void }> = ({ onSignIn }) => {
  const { firebaseUser, publicProfile, isAdmin, settings } = useAuth();
  const [openDeliveries, setOpenDeliveries] = useState<Delivery[]>([]);
  const [myDeliveries, setMyDeliveries] = useState<Delivery[]>([]);
  const [loading, setLoading] = useState(true);
  const [proofTarget, setProofTarget] = useState<Delivery | null>(null);
  const [proofNote, setProofNote] = useState('');
  const [proofMediaId, setProofMediaId] = useState<string | undefined>();
  const [uploading, setUploading] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const loadDeliveries = async () => {
    if (!firebaseUser) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [openSnap, riderSnap, buyerSnap, sellerSnap] = await Promise.all([
        getDocs(query(collection(db, 'deliveries'), where('status', '==', 'open'), limit(50))),
        getDocs(query(collection(db, 'deliveries'), where('riderId', '==', firebaseUser.uid), limit(50))),
        getDocs(query(collection(db, 'deliveries'), where('buyerId', '==', firebaseUser.uid), limit(50))),
        getDocs(query(collection(db, 'deliveries'), where('sellerId', '==', firebaseUser.uid), limit(50))),
      ]);
      setOpenDeliveries(openSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Delivery, 'id'>) })));
      const map = new Map<string, Delivery>();
      [...riderSnap.docs, ...buyerSnap.docs, ...sellerSnap.docs].forEach((d) => {
        map.set(d.id, { id: d.id, ...(d.data() as Omit<Delivery, 'id'>) });
      });
      setMyDeliveries(Array.from(map.values()));
    } catch (err) {
      console.error('Deliveries load error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDeliveries();
  }, [firebaseUser]);

  if (!firebaseUser || !publicProfile) {
    return (
      <EmptyState
        title="Sign in to coordinate deliveries"
        description="Riders can accept Marinduque delivery jobs, share optional consented GPS pings, and upload proof of delivery."
        actionLabel="Sign in with Google"
        onAction={onSignIn}
      />
    );
  }

  const acceptJob = async (d: Delivery) => {
    try {
      await updateDoc(doc(db, 'deliveries', d.id), {
        riderId: firebaseUser.uid,
        riderName: publicProfile.displayName.slice(0, 120),
        status: 'accepted',
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'notifications', safeId('ntf')), {
        recipientId: d.buyerId,
        title: `Rider assigned to ${d.orderCode}`,
        message: `${publicProfile.displayName} accepted your delivery request.`,
        kind: 'delivery',
        read: false,
        createdAt: serverTimestamp(),
      });
      setMsg(`Accepted delivery for ${d.orderCode}.`);
      await loadDeliveries();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `deliveries/${d.id}`);
    }
  };

  const shareGpsLocation = async (d: Delivery) => {
    if (!navigator.geolocation) {
      setMsg('Geolocation is not supported by this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        await updateDoc(doc(db, 'deliveries', d.id), {
          gpsConsent: true,
          lastLat: pos.coords.latitude,
          lastLng: pos.coords.longitude,
          lastGpsAt: new Date().toISOString(),
          updatedAt: serverTimestamp(),
        });
        setMsg(`Updated consented GPS coordinates for ${d.orderCode}.`);
        await loadDeliveries();
      },
      () => {
        setMsg('Location permission declined. No coordinates were recorded.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const completeDelivery = async () => {
    if (!proofTarget) return;
    try {
      await updateDoc(doc(db, 'deliveries', proofTarget.id), {
        status: 'delivered',
        proofNote: proofNote.trim().slice(0, 400),
        ...(proofMediaId ? { proofMediaId } : {}),
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'notifications', safeId('ntf')), {
        recipientId: proofTarget.buyerId,
        title: `Delivered ${proofTarget.orderCode}`,
        message: proofNote.trim() || 'Rider uploaded delivery confirmation.',
        kind: 'delivery',
        read: false,
        createdAt: serverTimestamp(),
      });
      setProofTarget(null);
      setProofNote('');
      setProofMediaId(undefined);
      setMsg('Delivery marked complete with proof recorded.');
      await loadDeliveries();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `deliveries/${proofTarget.id}`);
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#E0E6E1] pb-5 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-[#142119]">
            Delivery & Logistics
          </h1>
          <p className="mt-1 text-sm text-[#526056]">
            Standard fees: {formatPHP(settings.baseDeliveryFee)} within same municipality ·{' '}
            {formatPHP(settings.crossMunicipalityFee)} cross-municipality.
          </p>
        </div>
        <span className="text-xs text-[#526056]">
          Live GPS is optional and shared only with rider consent.
        </span>
      </div>

      {msg && (
        <div className="rounded-lg border border-[#1B4D3E]/20 bg-[#EAF1EE] px-4 py-2.5 text-sm text-[#1B4D3E]">
          {msg}
        </div>
      )}

      {/* Open requests */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-[#142119]">
          Open Delivery Requests ({openDeliveries.length})
        </h2>
        {loading ? (
          <div className="h-32 animate-pulse rounded-xl bg-[#EAF1EE]" />
        ) : openDeliveries.length === 0 ? (
          <p className="rounded-xl border border-[#E0E6E1] bg-white p-6 text-sm text-[#526056]">
            No open delivery requests right now. New delivery orders appear here automatically after checkout.
          </p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {openDeliveries.map((d) => (
              <div key={d.id} className="rounded-xl border border-[#E0E6E1] bg-white p-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-xs text-[#526056]">{d.orderCode}</p>
                    <p className="mt-1 text-sm font-medium text-[#142119]">Pickup: {d.pickupLocation}</p>
                    <p className="mt-0.5 text-xs text-[#526056]">Drop-off: {d.destination}</p>
                  </div>
                  <p className="font-mono text-base font-semibold text-[#1B4D3E] tabular-nums">
                    {formatPHP(d.fee)}
                  </p>
                </div>
                {(publicProfile.role === 'rider' || isAdmin) && (
                  <button
                    type="button"
                    onClick={() => acceptJob(d)}
                    className="mt-4 rounded-lg bg-[#1B4D3E] px-4 py-2 text-xs font-medium text-white hover:bg-[#13382D]"
                  >
                    Accept Delivery Job
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Active & Past Deliveries */}
      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-[#142119]">
          My Active & Completed Deliveries ({myDeliveries.length})
        </h2>
        {myDeliveries.length === 0 ? (
          <EmptyState
            title="No assigned deliveries yet"
            description="Orders you placed for delivery or jobs you accepted as a rider appear here."
          />
        ) : (
          <div className="space-y-4">
            {myDeliveries.map((d) => (
              <div key={d.id} className="rounded-xl border border-[#E0E6E1] bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="font-mono text-xs text-[#526056]">
                      {d.orderCode} · {formatDate(d.createdAt)} · Status:{' '}
                      <span className="font-semibold capitalize text-[#1B4D3E]">{d.status.replace('_', ' ')}</span>
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-sm text-[#142119]">
                      <MapPin className="h-3.5 w-3.5 text-[#1B4D3E]" />
                      {d.pickupLocation} → {d.destination}
                    </p>
                    {d.riderName && (
                      <p className="mt-1 text-xs text-[#526056]">Rider: {d.riderName}</p>
                    )}
                    {d.gpsConsent && d.lastLat != null && d.lastLng != null && (
                      <p className="mt-1 font-mono text-[11px] text-[#1B4D3E]">
                        Last consented GPS pin: {d.lastLat.toFixed(5)}, {d.lastLng.toFixed(5)}
                      </p>
                    )}
                  </div>
                  <p className="font-mono text-base font-semibold text-[#142119] tabular-nums">
                    {formatPHP(d.fee)}
                  </p>
                </div>

                {d.proofMediaId && (
                  <div className="mt-3 max-w-xs overflow-hidden rounded-lg border border-[#E0E6E1]">
                    <ResilientImage mediaId={d.proofMediaId} alt="Proof of delivery" aspectClass="aspect-[4/3]" />
                  </div>
                )}
                {d.proofNote && (
                  <p className="mt-2 text-xs text-[#526056]">Proof note: {d.proofNote}</p>
                )}

                {d.riderId === firebaseUser.uid && d.status !== 'delivered' && d.status !== 'cancelled' && (
                  <div className="mt-4 flex flex-wrap gap-2 border-t border-[#E0E6E1] pt-3">
                    {d.status === 'accepted' && (
                      <button
                        type="button"
                        onClick={async () => {
                          await updateDoc(doc(db, 'deliveries', d.id), {
                            status: 'picked_up',
                            updatedAt: serverTimestamp(),
                          });
                          await loadDeliveries();
                        }}
                        className="rounded-lg bg-[#1B4D3E] px-3 py-1.5 text-xs font-medium text-white"
                      >
                        Confirm Pickup
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => shareGpsLocation(d)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E0E6E1] px-3 py-1.5 text-xs font-medium text-[#142119] hover:bg-[#F2F5F2]"
                    >
                      <Navigation className="h-3.5 w-3.5 text-[#1B4D3E]" />
                      Share Current GPS (Consent)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProofTarget(d);
                        setProofNote('');
                        setProofMediaId(undefined);
                      }}
                      className="rounded-lg border border-[#1B4D3E] px-3 py-1.5 text-xs font-medium text-[#1B4D3E]"
                    >
                      Upload Proof & Complete
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <Modal
        open={Boolean(proofTarget)}
        title={`Proof of Delivery — ${proofTarget?.orderCode}`}
        onClose={() => setProofTarget(null)}
      >
        <div className="space-y-4">
          <textarea
            rows={2}
            value={proofNote}
            onChange={(e) => setProofNote(e.target.value)}
            placeholder="Received by whom / drop-off note..."
            className="w-full rounded-lg border border-[#E0E6E1] px-3 py-2 text-sm"
          />
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#E0E6E1] px-4 py-2 text-xs font-medium text-[#142119]">
            <Upload className="h-4 w-4 text-[#1B4D3E]" />
            {uploading ? 'Uploading photo...' : proofMediaId ? 'Photo uploaded (replace)' : 'Upload handoff photo (optional)'}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                setUploading(true);
                try {
                  const id = await uploadMediaAsset(firebaseUser.uid, file, 'delivery_proof', proofTarget?.orderCode);
                  setProofMediaId(id);
                } finally {
                  setUploading(false);
                }
              }}
            />
          </label>
          <div className="flex justify-end gap-3 border-t border-[#E0E6E1] pt-3">
            <button type="button" onClick={() => setProofTarget(null)} className="rounded-lg border border-[#E0E6E1] px-4 py-2 text-sm">Cancel</button>
            <button type="button" onClick={completeDelivery} className="rounded-lg bg-[#1B4D3E] px-5 py-2 text-sm font-medium text-white">Confirm Delivered</button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
