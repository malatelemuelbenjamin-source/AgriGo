import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  Clock,
  MapPin,
  Navigation,
  PackageCheck,
  ShieldAlert,
  Truck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { formatPHP } from '../lib/constants';
import {
  fetchDeliveryTracking,
  reportDeliveryDispute,
  updateDeliveryStatusApi,
} from '../lib/logisticsApi';
import type {
  Delivery,
  DeliveryEvidence,
  DeliveryStatusHistory,
  RiderLocation,
} from '../lib/types';
import { Modal } from '../components/ui/Primitives';
import { EmptyState, ErrorState, LoadingState } from '../components/shared/States';

const LIFECYCLE_ORDER = [
  { key: 'awaiting_assignment', label: 'Awaiting Rider' },
  { key: 'assigned', label: 'Assigned' },
  { key: 'rider_accepted', label: 'Rider Accepted' },
  { key: 'going_to_pickup', label: 'Heading to Pickup' },
  { key: 'arrived_at_pickup', label: 'At Pickup' },
  { key: 'picked_up', label: 'Picked Up' },
  { key: 'in_transit', label: 'In Transit' },
  { key: 'arrived_at_destination', label: 'At Destination' },
  { key: 'delivered', label: 'Delivered' },
];

function formatTs(value: unknown): string {
  if (!value) return '—';
  if (typeof value === 'string') {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? value : d.toLocaleString('en-PH');
  }
  if (typeof value === 'number') {
    return new Date(value).toLocaleString('en-PH');
  }
  if (typeof value === 'object' && value !== null) {
    const rec = value as { toDate?: () => Date; _seconds?: number; seconds?: number };
    if (typeof rec.toDate === 'function') return rec.toDate().toLocaleString('en-PH');
    if (typeof rec._seconds === 'number') return new Date(rec._seconds * 1000).toLocaleString('en-PH');
    if (typeof rec.seconds === 'number') return new Date(rec.seconds * 1000).toLocaleString('en-PH');
  }
  return '—';
}

function statusLabel(status: string): string {
  return status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export const DeliveryTrackingPage: React.FC<{
  deliveryId: string;
  onNavigate: (path: string) => void;
}> = ({ deliveryId, onNavigate }) => {
  const { firebaseUser, isAdmin } = useAuth();
  const [delivery, setDelivery] = useState<Delivery | null>(null);
  const [history, setHistory] = useState<DeliveryStatusHistory[]>([]);
  const [evidence, setEvidence] = useState<DeliveryEvidence[]>([]);
  const [location, setLocation] = useState<RiderLocation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [actionErr, setActionErr] = useState<string | null>(null);

  const [disputeOpen, setDisputeOpen] = useState(false);
  const [disputeReason, setDisputeReason] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [recipientName, setRecipientName] = useState('');
  const [confirmNote, setConfirmNote] = useState('');

  const loadTracking = async () => {
    if (!firebaseUser) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await fetchDeliveryTracking(deliveryId);
      setDelivery(data.delivery);
      setHistory(data.history || []);
      setEvidence(data.evidence || []);
      setLocation(data.location || null);
      setRecipientName(data.delivery.buyerName || '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load delivery tracking.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTracking();
  }, [deliveryId, firebaseUser?.uid]);

  if (!firebaseUser) {
    return (
      <div className="mx-auto max-w-[900px] px-5 py-16">
        <EmptyState
          title="Sign in to track deliveries"
          description="Delivery details, evidence photos, and consented location pins are restricted to authorized participants."
          actionLabel="Sign in"
          onAction={() => onNavigate('/login')}
        />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-[1050px] px-5 py-12">
        <LoadingState label="Loading delivery tracking..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-[900px] px-5 py-12">
        <ErrorState message={error} onRetry={loadTracking} />
      </div>
    );
  }

  if (!delivery) {
    return (
      <div className="mx-auto max-w-[900px] px-5 py-16">
        <EmptyState
          title="Delivery not found"
          description="This delivery record does not exist or you are not authorized to view it."
          actionLabel="Back to Orders"
          onAction={() => onNavigate('/orders')}
        />
      </div>
    );
  }

  const isBuyer = delivery.buyerId === firebaseUser.uid;
  const isSeller = delivery.sellerId === firebaseUser.uid;
  const isRider = delivery.riderId === firebaseUser.uid;
  const currentIdx = LIFECYCLE_ORDER.findIndex((s) => s.key === delivery.status);
  const isTerminalProblem =
    delivery.status === 'failed_delivery' ||
    delivery.status === 'cancelled' ||
    delivery.status === 'returned';

  const handleConfirmDelivered = async () => {
    setBusy(true);
    setActionErr(null);
    setMsg(null);
    try {
      await updateDeliveryStatusApi(delivery.id, {
        status: 'delivered',
        recipientName: recipientName.trim() || delivery.buyerName || 'Recipient',
        note: confirmNote.trim() || 'Buyer confirmed receipt of delivery.',
      });
      setConfirmOpen(false);
      setConfirmNote('');
      setMsg('Delivery confirmed as completed.');
      await loadTracking();
    } catch (err) {
      setActionErr(err instanceof Error ? err.message : 'Unable to confirm delivery.');
    } finally {
      setBusy(false);
    }
  };

  const handleFileDispute = async () => {
    setBusy(true);
    setActionErr(null);
    setMsg(null);
    try {
      await reportDeliveryDispute(delivery.id, disputeReason.trim());
      setDisputeOpen(false);
      setDisputeReason('');
      setMsg('Delivery dispute submitted to AgriGo administrators for review.');
      await loadTracking();
    } catch (err) {
      setActionErr(err instanceof Error ? err.message : 'Unable to submit dispute.');
    } finally {
      setBusy(false);
    }
  };

  const hasConsentedGps = Boolean(
    location &&
      location.consented &&
      typeof location.lat === 'number' &&
      typeof location.lng === 'number'
  );

  return (
    <div className="mx-auto max-w-[1050px] space-y-6 px-5 py-10 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E0E5DC] pb-5">
        <div>
          <button
            type="button"
            onClick={() => onNavigate(isRider ? '/rider/dashboard' : `/orders/${delivery.orderId}`)}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#14532D] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {isRider ? 'Back to Rider Dashboard' : 'Back to Order'}
          </button>
          <div className="flex flex-wrap items-baseline gap-3">
            <h1 className="font-mono text-2xl font-semibold text-[#142119] sm:text-3xl">
              {delivery.deliveryRefCode || delivery.id}
            </h1>
            <span className="font-mono text-xs font-semibold uppercase tracking-wide text-[#14532D]">
              {statusLabel(delivery.status)}
            </span>
          </div>
          <p className="mt-1 text-xs text-[#4E5D53]">
            Order <span className="font-mono">{delivery.orderCode}</span> · Last updated{' '}
            {formatTs(delivery.updatedAt)}
          </p>
        </div>

        <div className="text-right">
          <p className="text-xs text-[#4E5D53]">Delivery Fee</p>
          <p className="font-mono text-2xl font-semibold text-[#14532D] tabular-nums">
            {formatPHP(delivery.fee)}
          </p>
          <button
            type="button"
            onClick={loadTracking}
            className="mt-1 text-xs font-medium text-[#14532D] hover:underline"
          >
            Refresh status
          </button>
        </div>
      </div>

      {msg && (
        <div className="rounded-xl border border-[#14532D]/25 bg-[#ECFDF3] px-4 py-3 text-sm text-[#14532D]">
          {msg}
        </div>
      )}
      {actionErr && (
        <div className="rounded-xl border border-[#9B2C2C]/30 bg-[#FFF5F5] px-4 py-3 text-sm text-[#9B2C2C]">
          {actionErr}
        </div>
      )}

      {/* Progress Tracker */}
      <section className="rounded-2xl border border-[#E0E5DC] bg-white p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-base font-semibold text-[#142119]">
            <Truck className="h-4 w-4 text-[#14532D]" />
            Delivery Progress
          </h2>
          {delivery.disputeReason && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#9A3412]">
              <ShieldAlert className="h-3.5 w-3.5" />
              Dispute logged
            </span>
          )}
        </div>

        {isTerminalProblem ? (
          <div className="flex items-start gap-3 rounded-xl border border-[#9B2C2C]/25 bg-[#FFF5F5] p-4 text-sm text-[#9B2C2C]">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="font-semibold">Status: {statusLabel(delivery.status)}</p>
              <p className="mt-1 text-xs">
                {delivery.failedReason || delivery.returnNote || 'See timeline history below for details.'}
              </p>
            </div>
          </div>
        ) : (
          <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {LIFECYCLE_ORDER.map((step, idx) => {
              const reached = currentIdx >= idx;
              const current = currentIdx === idx;
              return (
                <li
                  key={step.key}
                  className={`rounded-xl border px-3 py-2.5 text-xs font-medium ${
                    current
                      ? 'border-[#14532D] bg-[#14532D] text-white'
                      : reached
                      ? 'border-[#14532D]/30 bg-[#ECFDF3] text-[#14532D]'
                      : 'border-[#E0E5DC] bg-[#FAFAF5] text-[#4E5D53]'
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    {reached ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <Clock className="h-3.5 w-3.5 shrink-0 opacity-60" />
                    )}
                    <span>{step.label}</span>
                  </span>
                </li>
              );
            })}
          </ol>
        )}

        <div className="flex flex-wrap gap-2 border-t border-[#E0E5DC] pt-4">
          {isBuyer && delivery.status === 'arrived_at_destination' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => setConfirmOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-4 py-2 text-xs font-medium text-white hover:bg-[#0F3F22] disabled:opacity-50"
            >
              <PackageCheck className="h-4 w-4" />
              Confirm Delivery Received
            </button>
          )}
          {(isBuyer || isSeller || isRider || isAdmin) &&
            !['cancelled', 'returned'].includes(delivery.status) && (
              <button
                type="button"
                disabled={busy}
                onClick={() => setDisputeOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#9A3412]/35 px-4 py-2 text-xs font-medium text-[#9A3412] hover:bg-[#FFF7ED]"
              >
                <ShieldAlert className="h-4 w-4" />
                Escalate Dispute
              </button>
            )}
          <button
            type="button"
            onClick={() => onNavigate(`/orders/${delivery.orderId}`)}
            className="rounded-lg border border-[#E0E5DC] px-4 py-2 text-xs font-medium text-[#142119] hover:bg-[#FAFAF5]"
          >
            View Order Record
          </button>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Route & Rider Info */}
        <section className="space-y-4 rounded-2xl border border-[#E0E5DC] bg-white p-6 lg:col-span-6">
          <h2 className="flex items-center gap-2 text-base font-semibold text-[#142119]">
            <MapPin className="h-4 w-4 text-[#14532D]" />
            Route &amp; Assigned Rider
          </h2>
          <dl className="space-y-3 text-xs">
            <div>
              <dt className="text-[#4E5D53]">Pickup Location</dt>
              <dd className="mt-0.5 font-medium text-[#142119]">{delivery.pickupLocation}</dd>
            </div>
            <div>
              <dt className="text-[#4E5D53]">Destination</dt>
              <dd className="mt-0.5 font-medium text-[#142119]">{delivery.destination}</dd>
            </div>
            <div className="grid grid-cols-2 gap-3 border-t border-[#E0E5DC] pt-3">
              <div>
                <dt className="text-[#4E5D53]">Assigned Rider</dt>
                <dd className="mt-0.5 font-semibold text-[#142119]">
                  {delivery.riderName || 'Pending assignment'}
                </dd>
              </div>
              <div>
                <dt className="text-[#4E5D53]">Vehicle Type</dt>
                <dd className="mt-0.5 capitalize text-[#142119]">
                  {delivery.vehicleType ? String(delivery.vehicleType).replace(/_/g, ' ') : '—'}
                </dd>
              </div>
            </div>
            {delivery.recipientName && (
              <div>
                <dt className="text-[#4E5D53]">Received By</dt>
                <dd className="mt-0.5 font-medium text-[#142119]">{delivery.recipientName}</dd>
              </div>
            )}
            {delivery.disputeReason && (
              <div className="rounded-xl border border-[#9A3412]/25 bg-[#FFF7ED] p-3 text-[#9A3412]">
                <p className="font-semibold">Dispute Note</p>
                <p className="mt-0.5">{delivery.disputeReason}</p>
              </div>
            )}
          </dl>
        </section>

        {/* Consented GPS Tracking */}
        <section className="space-y-4 rounded-2xl border border-[#E0E5DC] bg-white p-6 lg:col-span-6">
          <h2 className="flex items-center gap-2 text-base font-semibold text-[#142119]">
            <Navigation className="h-4 w-4 text-[#14532D]" />
            Location Updates
          </h2>
          {hasConsentedGps && location ? (
            <div className="space-y-3 rounded-xl border border-[#14532D]/25 bg-[#ECFDF3] p-4 text-xs">
              <p className="font-semibold text-[#14532D]">
                Consented GPS pin recorded by rider
              </p>
              <p className="font-mono text-sm font-semibold text-[#142119] tabular-nums">
                {location.lat.toFixed(6)}, {location.lng.toFixed(6)}
              </p>
              <div className="flex flex-wrap gap-x-4 gap-y-1 text-[#4E5D53]">
                <span>Recorded: {formatTs(location.updatedAtIso || location.updatedAt)}</span>
                {typeof location.accuracyMeters === 'number' && (
                  <span>Accuracy: ±{Math.round(location.accuracyMeters)}m</span>
                )}
              </div>
              <p className="text-[11px] text-[#4E5D53]">
                Only the latest consented pin recorded while the rider was online and assigned to
                this delivery is shown. No simulated movement is displayed.
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-[#E0E5DC] bg-[#FAFAF5] p-4 text-xs leading-relaxed text-[#4E5D53]">
              <p className="font-semibold text-[#142119]">Status-based tracking active</p>
              <p className="mt-1">
                The rider has not shared a live consented GPS pin for this delivery. AgriGo never
                fabricates map coordinates or offline positions; rely on the verified status
                timeline and proof photos below.
              </p>
            </div>
          )}
        </section>
      </div>

      {/* Private Proof / Evidence Gallery */}
      <section className="rounded-2xl border border-[#E0E5DC] bg-white p-6 space-y-4">
        <h2 className="flex items-center gap-2 text-base font-semibold text-[#142119]">
          <Camera className="h-4 w-4 text-[#14532D]" />
          Pickup &amp; Delivery Evidence ({evidence.length})
        </h2>
        {evidence.length === 0 ? (
          <p className="text-xs text-[#4E5D53]">
            No pickup or delivery verification photos have been uploaded yet.
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {evidence.map((ev) => (
              <div key={ev.id} className="overflow-hidden rounded-xl border border-[#E0E5DC] bg-[#FAFAF5]">
                {ev.photoDataUrl ? (
                  <img
                    src={ev.photoDataUrl}
                    alt={`${ev.kind} verification`}
                    className="aspect-[4/3] w-full object-cover"
                  />
                ) : (
                  <div className="flex aspect-[4/3] items-center justify-center text-xs text-[#4E5D53]">
                    No photo attached
                  </div>
                )}
                <div className="space-y-1 p-3 text-xs">
                  <p className="font-semibold capitalize text-[#142119]">
                    {ev.kind} Verification
                  </p>
                  {ev.recipientName && (
                    <p className="text-[#4E5D53]">Recipient: {ev.recipientName}</p>
                  )}
                  {ev.note && <p className="text-[#4E5D53]">{ev.note}</p>}
                  <p className="font-mono text-[11px] text-[#4E5D53]">
                    {formatTs(ev.capturedAt || ev.createdAt)} · {ev.actorRole}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Immutable Status History */}
      <section className="rounded-2xl border border-[#E0E5DC] bg-white p-6 space-y-4">
        <h2 className="text-base font-semibold text-[#142119]">
          Status History ({history.length})
        </h2>
        {history.length === 0 ? (
          <p className="text-xs text-[#4E5D53]">No status transitions recorded yet.</p>
        ) : (
          <ol className="divide-y divide-[#E0E5DC]">
            {history.map((h) => (
              <li key={h.id} className="flex flex-wrap items-start justify-between gap-2 py-3 text-xs">
                <div>
                  <p className="font-semibold text-[#142119]">
                    {statusLabel(h.fromStatus || 'created')} →{' '}
                    <span className="text-[#14532D]">{statusLabel(h.toStatus)}</span>
                  </p>
                  {h.note && <p className="mt-0.5 text-[#4E5D53]">{h.note}</p>}
                </div>
                <div className="text-right text-[11px] text-[#4E5D53]">
                  <p className="capitalize">{h.actorRole}</p>
                  <p className="font-mono tabular-nums">{formatTs(h.at || h.createdAt)}</p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>

      {/* Buyer Confirm Modal */}
      <Modal open={confirmOpen} title="Confirm Delivery Received" onClose={() => setConfirmOpen(false)}>
        <div className="space-y-4">
          <p className="text-xs text-[#4E5D53]">
            Confirm that you received your order in good condition. This completes the delivery and
            records the rider's earning for administrator payout review.
          </p>
          <label className="block">
            <span className="text-xs font-medium text-[#142119]">Recipient name</span>
            <input
              type="text"
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
            />
          </label>
          <label className="block">
            <span className="text-xs font-medium text-[#142119]">Confirmation note (optional)</span>
            <textarea
              rows={2}
              value={confirmNote}
              onChange={(e) => setConfirmNote(e.target.value)}
              placeholder="Items received complete and fresh."
              className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
            />
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmOpen(false)}
              className="rounded-lg border border-[#E0E5DC] px-4 py-2 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleConfirmDelivered}
              className="rounded-lg bg-[#14532D] px-5 py-2 text-xs font-medium text-white disabled:opacity-50"
            >
              {busy ? 'Saving...' : 'Confirm Delivered'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Dispute Modal */}
      <Modal open={disputeOpen} title="Escalate Delivery Dispute" onClose={() => setDisputeOpen(false)}>
        <div className="space-y-4">
          <p className="text-xs text-[#4E5D53]">
            Describe the issue (missing item, damaged produce, wrong drop-off, delay, or rider
            misconduct). AgriGo administrators will review the timeline and evidence.
          </p>
          <label className="block">
            <span className="text-xs font-medium text-[#142119]">Reason *</span>
            <textarea
              rows={3}
              value={disputeReason}
              onChange={(e) => setDisputeReason(e.target.value)}
              placeholder="Provide specific details..."
              className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
            />
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDisputeOpen(false)}
              className="rounded-lg border border-[#E0E5DC] px-4 py-2 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busy || disputeReason.trim().length < 5}
              onClick={handleFileDispute}
              className="rounded-lg bg-[#9A3412] px-5 py-2 text-xs font-medium text-white disabled:opacity-50"
            >
              {busy ? 'Submitting...' : 'Submit Dispute'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
