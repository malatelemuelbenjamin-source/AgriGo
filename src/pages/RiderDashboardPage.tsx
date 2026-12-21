import React, { useCallback, useEffect, useState } from 'react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import {
  CheckCircle2,
  ExternalLink,
  MapPin,
  Navigation,
  RefreshCw,
  Upload,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db } from '../lib/firebase';
import { formatDate, formatPHP } from '../lib/constants';
import { compressImageFile } from '../lib/media';
import {
  acceptDeliveryOffer,
  fetchAvailableDeliveryOffers,
  fetchMyRiderEarnings,
  fetchMyRiderState,
  rejectDeliveryOffer,
  setRiderAvailability,
  shareConsentedRiderLocation,
  updateDeliveryStatusApi,
  type RedactedOffer,
} from '../lib/logisticsApi';
import type {
  Delivery,
  DeliveryStatus,
  RiderApplication,
  RiderAvailabilityStatus,
  RiderEarning,
  RiderPayout,
  RiderProfile,
} from '../lib/types';
import { EmptyState, Modal } from '../components/ui/Primitives';

const STATUS_ACTIONS: Record<string, { next: DeliveryStatus; label: string; needsProof?: boolean; needsReason?: boolean }[]> = {
  assigned: [{ next: 'rider_accepted', label: 'Accept Assignment' }],
  accepted: [{ next: 'going_to_pickup', label: 'Going to Pickup' }],
  rider_accepted: [{ next: 'going_to_pickup', label: 'Going to Pickup' }],
  going_to_pickup: [{ next: 'arrived_at_pickup', label: 'Arrived at Pickup' }],
  arrived_at_pickup: [{ next: 'picked_up', label: 'Confirm Pickup', needsProof: true }],
  picked_up: [{ next: 'in_transit', label: 'Start Transit' }],
  in_transit: [
    { next: 'arrived_at_destination', label: 'Arrived at Destination' },
    { next: 'failed_delivery', label: 'Mark Failed', needsReason: true },
  ],
  arrived_at_destination: [
    { next: 'delivered', label: 'Confirm Delivered', needsProof: true },
    { next: 'failed_delivery', label: 'Mark Failed', needsReason: true },
  ],
  failed_delivery: [{ next: 'returned', label: 'Return to Seller', needsReason: true }],
};

export const RiderDashboardPage: React.FC<{ onNavigate: (path: string) => void }> = ({ onNavigate }) => {
  const { firebaseUser } = useAuth();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [application, setApplication] = useState<RiderApplication | null>(null);
  const [profile, setProfile] = useState<RiderProfile | null>(null);
  const [offers, setOffers] = useState<RedactedOffer[]>([]);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [earnings, setEarnings] = useState<RiderEarning[]>([]);
  const [payouts, setPayouts] = useState<RiderPayout[]>([]);
  const [earnSummary, setEarnSummary] = useState({
    completedDeliveries: 0,
    grossEarnings: 0,
    adjustments: 0,
    pendingPayouts: 0,
    confirmedPayouts: 0,
  });

  // Modals
  const [rejectTarget, setRejectTarget] = useState<Delivery | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [actionModal, setActionModal] = useState<{
    delivery: Delivery;
    next: DeliveryStatus;
    label: string;
    needsProof?: boolean;
    needsReason?: boolean;
  } | null>(null);
  const [actionNote, setActionNote] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState('');

  const loadAll = useCallback(async () => {
    if (!firebaseUser) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErr(null);
    try {
      const state = await fetchMyRiderState();
      setApplication(state.application);
      setProfile(state.profile);

      const dSnap = await getDocs(
        query(collection(db, 'deliveries'), where('riderId', '==', firebaseUser.uid), limit(100))
      ).catch(() => null);
      setDeliveries(
        dSnap
          ? dSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Delivery, 'id'>) }))
          : []
      );

      if (state.profile?.verificationStatus === 'approved' && state.profile.availabilityStatus !== 'suspended') {
        const [offRes, earnRes] = await Promise.all([
          fetchAvailableDeliveryOffers().catch(() => ({ offers: [] })),
          fetchMyRiderEarnings().catch(() => ({
            earnings: [],
            payouts: [],
            summary: { completedDeliveries: 0, grossEarnings: 0, adjustments: 0, pendingPayouts: 0, confirmedPayouts: 0 },
          })),
        ]);
        setOffers(offRes.offers);
        setEarnings(earnRes.earnings);
        setPayouts(earnRes.payouts);
        setEarnSummary(earnRes.summary);
      } else {
        setOffers([]);
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to load rider dashboard.');
    } finally {
      setLoading(false);
    }
  }, [firebaseUser]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleAvailability = async (next: Exclude<RiderAvailabilityStatus, 'suspended'>) => {
    setBusy(true);
    setErr(null);
    try {
      await setRiderAvailability(next);
      setMsg(`Availability updated to ${next}.`);
      await loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to update availability.');
    } finally {
      setBusy(false);
    }
  };

  const handleAcceptOffer = async (deliveryId: string) => {
    setBusy(true);
    setErr(null);
    try {
      await acceptDeliveryOffer(deliveryId);
      setMsg('Delivery assignment accepted atomically.');
      await loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Offer is no longer available.');
      await loadAll();
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmReject = async () => {
    if (!rejectTarget) return;
    setBusy(true);
    setErr(null);
    try {
      await rejectDeliveryOffer(rejectTarget.id, rejectReason);
      setRejectTarget(null);
      setRejectReason('');
      setMsg('Assignment declined and returned to queue.');
      await loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to reject delivery.');
    } finally {
      setBusy(false);
    }
  };

  const handleRunStatus = async (
    deliveryId: string,
    status: DeliveryStatus,
    note = '',
    recName = '',
    photo = ''
  ) => {
    setBusy(true);
    setErr(null);
    try {
      await updateDeliveryStatusApi(deliveryId, {
        status,
        note,
        recipientName: recName,
        photoDataUrl: photo || undefined,
      });
      setActionModal(null);
      setActionNote('');
      setRecipientName('');
      setPhotoDataUrl('');
      setMsg(`Delivery status updated to ${status.replace(/_/g, ' ')}.`);
      await loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to update delivery status.');
    } finally {
      setBusy(false);
    }
  };

  const handleShareLocation = (d: Delivery) => {
    if (!navigator.geolocation) {
      setErr('Device geolocation is not available in this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        setBusy(true);
        try {
          await shareConsentedRiderLocation(d.id, {
            consent: true,
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            accuracyMeters: pos.coords.accuracy,
          });
          setMsg(`Consented GPS location recorded for ${d.orderCode}.`);
          await loadAll();
        } catch (e) {
          setErr(e instanceof Error ? e.message : 'Unable to share location.');
        } finally {
          setBusy(false);
        }
      },
      () => {
        setErr('Location permission declined. No coordinates were recorded.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  if (!firebaseUser) {
    return (
      <div className="mx-auto max-w-[900px] px-5 py-16">
        <EmptyState
          title="Sign in to access Rider Dashboard"
          description="Approved AgriGo riders can manage availability, accept delivery offers, upload proof photos, and track confirmed earnings."
          actionLabel="Sign in"
          onAction={() => onNavigate('/login')}
        />
      </div>
    );
  }

  const isApproved = profile?.verificationStatus === 'approved' && profile.availabilityStatus !== 'suspended';
  const assignedPending = deliveries.filter((d) => ['assigned', 'accepted', 'rider_accepted', 'going_to_pickup', 'arrived_at_pickup'].includes(d.status));
  const activeTransit = deliveries.filter((d) => ['picked_up', 'in_transit', 'arrived_at_destination'].includes(d.status));
  const completed = deliveries.filter((d) => d.status === 'delivered');
  const cancelled = deliveries.filter((d) => ['cancelled', 'returned', 'failed_delivery'].includes(d.status));

  return (
    <div className="mx-auto max-w-[1150px] space-y-6 px-5 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E0E5DC] pb-5">
        <div>
          <p className="text-xs text-[#4E5D53]">
            {profile?.municipality || application?.municipality || 'Marinduque'} ·{' '}
            <span className="capitalize">{profile?.vehicleType || application?.vehicleType || 'Rider'}</span>
          </p>
          <h1 className="mt-0.5 text-3xl font-semibold tracking-tight text-[#142119]">
            Rider Dashboard
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={loadAll}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E0E5DC] bg-white px-3 py-2 text-xs font-medium text-[#142119]"
          >
            <RefreshCw className="h-3.5 w-3.5 text-[#14532D]" />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/rider/register')}
            className="rounded-lg border border-[#E0E5DC] bg-white px-3 py-2 text-xs font-medium text-[#14532D]"
          >
            Rider Application &amp; Profile
          </button>
        </div>
      </div>

      {err && <div className="rounded-xl border border-[#9B2C2C]/30 bg-[#FFF5F5] px-4 py-3 text-sm text-[#9B2C2C]">{err}</div>}
      {msg && <div className="rounded-xl border border-[#22C55E]/40 bg-[#ECFDF3] px-4 py-3 text-sm text-[#14532D]">{msg}</div>}

      {loading ? (
        <div className="h-44 animate-pulse rounded-2xl bg-[#ECFDF3]" />
      ) : !isApproved ? (
        <EmptyState
          title={
            profile?.availabilityStatus === 'suspended'
              ? 'Rider account suspended'
              : application
              ? `Application status: ${application.status.replace(/_/g, ' ')}`
              : 'Apply to become an AgriGo Rider'
          }
          description="Only administrator-approved delivery riders can set availability, view eligible delivery offers, accept assignments, and earn delivery fees."
          actionLabel="Open Rider Registration"
          onAction={() => onNavigate('/rider/register')}
        />
      ) : (
        <>
          {/* Rider Status & Availability */}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E0E5DC] bg-white p-5">
            <div>
              <p className="text-xs text-[#4E5D53]">Verification Status</p>
              <p className="mt-0.5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#14532D]">
                <CheckCircle2 className="h-4 w-4" />
                Approved Rider · {profile.fullName}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#4E5D53]">Availability:</span>
              {(['online', 'busy', 'offline'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  disabled={busy}
                  onClick={() => handleAvailability(st)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize ${
                    profile.availabilityStatus === st
                      ? 'bg-[#14532D] text-white'
                      : 'border border-[#E0E5DC] bg-[#FAFAF5] text-[#4E5D53]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {/* KPIs */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <div className="rounded-xl border border-[#E0E5DC] bg-white p-4">
              <p className="text-[11px] text-[#4E5D53]">Pending Pickups</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#142119] tabular-nums">{assignedPending.length}</p>
            </div>
            <div className="rounded-xl border border-[#E0E5DC] bg-white p-4">
              <p className="text-[11px] text-[#4E5D53]">Active Transit</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#14532D] tabular-nums">{activeTransit.length}</p>
            </div>
            <div className="rounded-xl border border-[#E0E5DC] bg-white p-4">
              <p className="text-[11px] text-[#4E5D53]">Completed</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#14532D] tabular-nums">{completed.length}</p>
            </div>
            <div className="rounded-xl border border-[#E0E5DC] bg-white p-4">
              <p className="text-[11px] text-[#4E5D53]">Pending Payouts</p>
              <p className="mt-1 font-mono text-xl font-semibold text-[#795548] tabular-nums">{formatPHP(earnSummary.pendingPayouts)}</p>
            </div>
            <div className="rounded-xl border border-[#BBF7D0] bg-[#ECFDF3] p-4">
              <p className="text-[11px] text-[#14532D]">Confirmed Payouts</p>
              <p className="mt-1 font-mono text-xl font-semibold text-[#14532D] tabular-nums">{formatPHP(earnSummary.confirmedPayouts)}</p>
            </div>
          </div>

          {/* Privacy-safe Available Offers */}
          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-[#142119]">
              Available Delivery Offers ({offers.length})
            </h2>
            <p className="text-xs text-[#4E5D53]">
              Buyer names, phone numbers, and exact street addresses stay hidden until you accept an assignment.
            </p>
            {offers.length === 0 ? (
              <div className="rounded-xl border border-[#E0E5DC] bg-white p-5 text-xs text-[#4E5D53]">
                No open delivery offers right now.
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {offers.map((o) => (
                  <div key={o.id} className="rounded-xl border border-[#E0E5DC] bg-white p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-mono text-xs text-[#4E5D53]">{o.deliveryRefCode} · {o.orderCode}</p>
                        <p className="mt-1 text-sm font-medium text-[#142119]">
                          {o.pickupLocationGeneral} → {o.destinationGeneral}
                        </p>
                      </div>
                      <p className="font-mono text-base font-semibold text-[#14532D] tabular-nums">
                        {formatPHP(o.fee)}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleAcceptOffer(o.id)}
                      className="mt-4 rounded-lg bg-[#14532D] px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
                    >
                      Accept Delivery Offer
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* My Assigned & Active Deliveries */}
          <section className="space-y-3">
            <h2 className="text-lg font-semibold text-[#142119]">
              My Deliveries ({deliveries.length}) · Cancelled/Failed ({cancelled.length})
            </h2>
            {deliveries.length === 0 ? (
              <div className="rounded-xl border border-[#E0E5DC] bg-white p-5 text-xs text-[#4E5D53]">
                No deliveries assigned yet.
              </div>
            ) : (
              <div className="space-y-4">
                {deliveries.map((d) => {
                  const actions = STATUS_ACTIONS[d.status] || [];
                  const canReject = ['assigned', 'rider_accepted', 'going_to_pickup'].includes(d.status);
                  const canShareGps = ['rider_accepted', 'going_to_pickup', 'arrived_at_pickup', 'picked_up', 'in_transit', 'arrived_at_destination'].includes(d.status);
                  return (
                    <div key={d.id} className="rounded-xl border border-[#E0E5DC] bg-white p-5">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <p className="font-mono text-xs text-[#4E5D53]">
                            {d.deliveryRefCode || d.id} · {d.orderCode} ·{' '}
                            <span className="font-semibold capitalize text-[#14532D]">{d.status.replace(/_/g, ' ')}</span>
                          </p>
                          <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-[#142119]">
                            <MapPin className="h-3.5 w-3.5 text-[#14532D]" />
                            {d.pickupLocation} → {d.destination}
                          </p>
                          {d.buyerName && (
                            <p className="mt-1 text-xs text-[#4E5D53]">
                              Recipient: {d.buyerName} {d.buyerPhone ? `· ${d.buyerPhone}` : ''}
                            </p>
                          )}
                        </div>
                        <div className="text-right">
                          <p className="font-mono text-base font-semibold text-[#142119] tabular-nums">{formatPHP(d.fee)}</p>
                          <button
                            type="button"
                            onClick={() => onNavigate(`/delivery/${d.id}`)}
                            className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-[#14532D] hover:underline"
                          >
                            Tracking View <ExternalLink className="h-3 w-3" />
                          </button>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap gap-2 border-t border-[#E0E5DC] pt-3">
                        {actions.map((act) => (
                          <button
                            key={act.next}
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              if (act.needsProof || act.needsReason) {
                                setActionModal({ delivery: d, ...act });
                                setActionNote('');
                                setRecipientName('');
                                setPhotoDataUrl('');
                              } else {
                                handleRunStatus(d.id, act.next);
                              }
                            }}
                            className={`rounded-lg px-3.5 py-1.5 text-xs font-medium ${
                              act.next === 'failed_delivery' || act.next === 'returned'
                                ? 'border border-[#9B2C2C]/40 text-[#9B2C2C]'
                                : 'bg-[#14532D] text-white'
                            }`}
                          >
                            {act.label}
                          </button>
                        ))}
                        {canShareGps && profile.availabilityStatus !== 'offline' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleShareLocation(d)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E0E5DC] px-3 py-1.5 text-xs font-medium text-[#142119]"
                          >
                            <Navigation className="h-3.5 w-3.5 text-[#14532D]" />
                            Share GPS (Consent)
                          </button>
                        )}
                        {canReject && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              setRejectTarget(d);
                              setRejectReason('');
                            }}
                            className="rounded-lg border border-[#E0E5DC] px-3 py-1.5 text-xs text-[#795548]"
                          >
                            Decline w/ Reason
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Earnings & Payouts Ledger */}
          <section className="rounded-2xl border border-[#E0E5DC] bg-white p-6 space-y-4">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-[#142119]">
              <Wallet className="h-4 w-4 text-[#14532D]" />
              Delivery Earnings &amp; Payouts
            </h2>
            <p className="text-xs text-[#4E5D53]">
              Read-only ledger verified on the server. Payout confirmations are recorded strictly by AgriGo administrators.
            </p>
            {earnings.length === 0 ? (
              <p className="text-xs text-[#4E5D53]">Complete a delivery to see recorded earnings here.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E0E5DC] text-[#4E5D53]">
                    <tr>
                      <th className="py-2 pr-4 font-medium">Order</th>
                      <th className="py-2 pr-4 font-medium">Date</th>
                      <th className="py-2 pr-4 font-medium">Status</th>
                      <th className="py-2 text-right font-medium">Net Fee</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E0E5DC]">
                    {earnings.map((e) => (
                      <tr key={e.id}>
                        <td className="py-2.5 pr-4 font-mono">{e.orderCode}</td>
                        <td className="py-2.5 pr-4 text-[#4E5D53]">{formatDate(e.earnedAt)}</td>
                        <td className="py-2.5 pr-4 capitalize text-[#14532D]">{e.status}</td>
                        <td className="py-2.5 text-right font-mono tabular-nums">{formatPHP(e.netAmount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {payouts.length > 0 && (
              <div className="border-t border-[#E0E5DC] pt-3 text-xs text-[#4E5D53]">
                <p className="font-semibold text-[#142119] mb-2">Confirmed Payouts ({payouts.length})</p>
                <ul className="space-y-1">
                  {payouts.map((p) => (
                    <li key={p.id} className="flex justify-between">
                      <span>Ref: {p.reference} · {formatDate(p.paidAt)}</span>
                      <span className="font-mono tabular-nums text-[#14532D]">{formatPHP(p.amount)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        </>
      )}

      {/* Reject Modal */}
      <Modal open={Boolean(rejectTarget)} title="Decline Delivery Assignment" onClose={() => setRejectTarget(null)}>
        <div className="space-y-4">
          <textarea
            rows={3}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Reason for declining (e.g., vehicle issue, weather, schedule conflict)..."
            className="w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setRejectTarget(null)} className="rounded-lg border border-[#E0E5DC] px-4 py-2 text-xs">Cancel</button>
            <button type="button" disabled={busy} onClick={handleConfirmReject} className="rounded-lg bg-[#795548] px-4 py-2 text-xs font-medium text-white">Confirm Decline</button>
          </div>
        </div>
      </Modal>

      {/* Evidence / Reason Transition Modal */}
      <Modal open={Boolean(actionModal)} title={actionModal?.label || 'Update Delivery'} onClose={() => setActionModal(null)}>
        {actionModal && (
          <div className="space-y-4">
            {actionModal.next === 'delivered' && (
              <label className="block">
                <span className="text-xs font-medium text-[#142119]">Recipient name (optional)</span>
                <input
                  type="text"
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
                />
              </label>
            )}
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">
                {actionModal.needsReason ? 'Required reason *' : 'Notes (optional)'}
              </span>
              <textarea
                rows={2}
                value={actionNote}
                onChange={(e) => setActionNote(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>
            {actionModal.needsProof && (
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#E0E5DC] px-4 py-2 text-xs">
                <Upload className="h-4 w-4 text-[#14532D]" />
                {photoDataUrl ? 'Photo attached (replace)' : 'Attach proof photo (private)'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const res = await compressImageFile(f, 960, 0.72);
                    setPhotoDataUrl(res.dataUrl);
                  }}
                />
              </label>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setActionModal(null)} className="rounded-lg border border-[#E0E5DC] px-4 py-2 text-xs">Cancel</button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleRunStatus(actionModal.delivery.id, actionModal.next, actionNote, recipientName, photoDataUrl)}
                className="rounded-lg bg-[#14532D] px-4 py-2 text-xs font-medium text-white"
              >
                Confirm
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
