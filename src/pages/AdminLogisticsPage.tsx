import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Coins,
  Eye,
  MapPin,
  ShieldCheck,
  Truck,
  Users,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { formatPHP, MARINDUQUE_MUNICIPALITIES } from '../lib/constants';
import {
  adminAssignRider,
  adminConfirmPayout,
  adminReviewRider,
  adminSaveFeeRules,
  fetchAdminLogisticsOverview,
} from '../lib/logisticsApi';
import type {
  Delivery,
  DeliveryFeeRule,
  MunicipalityRule,
  RiderApplication,
  RiderEarning,
  RiderPayout,
  RiderProfile,
  VehicleCategory,
} from '../lib/types';
import { Modal } from '../components/ui/Primitives';
import { EmptyState, ErrorState, LoadingState } from '../components/shared/States';

type AdminTab = 'riders' | 'deliveries' | 'analytics' | 'fees' | 'payouts';

const VEHICLE_CATEGORIES: VehicleCategory[] = [
  'motorcycle',
  'tricycle',
  'bicycle',
  'multicab',
  'pickup',
  'van',
  'other',
];

function labelize(s: string): string {
  return s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export const AdminLogisticsPage: React.FC<{
  onNavigate: (path: string) => void;
}> = ({ onNavigate }) => {
  const { firebaseUser, isAdmin } = useAuth();
  const [tab, setTab] = useState<AdminTab>('riders');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [applications, setApplications] = useState<RiderApplication[]>([]);
  const [riders, setRiders] = useState<RiderProfile[]>([]);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [earnings, setEarnings] = useState<RiderEarning[]>([]);
  const [payouts, setPayouts] = useState<RiderPayout[]>([]);
  const [feeConfig, setFeeConfig] = useState<DeliveryFeeRule | null>(null);
  const [analytics, setAnalytics] = useState<{
    totalDeliveries: number;
    awaitingAssignment: number;
    activeDeliveries: number;
    completedDeliveries: number;
    failedDeliveries: number;
    cancelledOrReturned: number;
    averageDurationMinutes: number | null;
    volumeByMunicipality: Record<string, number>;
  } | null>(null);

  // Rider review modal
  const [selectedApp, setSelectedApp] = useState<RiderApplication | null>(null);
  const [reviewNote, setReviewNote] = useState('');

  // Delivery assign state
  const [assignRiderMap, setAssignRiderMap] = useState<Record<string, string>>({});
  const [assignNoteMap, setAssignNoteMap] = useState<Record<string, string>>({});

  // Fee editor state
  const [feeDraft, setFeeDraft] = useState<{
    sameMunicipalityBaseFee: number;
    crossMunicipalityBaseFee: number;
    fragileHandlingFee: number;
    bulkyHandlingFee: number;
    vehicleSurcharges: Record<VehicleCategory, number>;
    municipalityCoverage: Record<string, MunicipalityRule>;
    pairOverridesText: string;
    changeNote: string;
  } | null>(null);

  // Payout editor state
  const [payoutSelections, setPayoutSelections] = useState<Record<string, boolean>>({});
  const [payoutRef, setPayoutRef] = useState('');
  const [payoutNote, setPayoutNote] = useState('');

  const loadAll = async () => {
    if (!isAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAdminLogisticsOverview();
      setApplications(data.applications || []);
      setRiders(data.riders || []);
      setDeliveries(data.deliveries || []);
      setEarnings(data.earnings || []);
      setPayouts(data.payouts || []);
      setFeeConfig(data.feeConfig || null);
      setAnalytics(data.analytics || null);

      if (data.feeConfig) {
        const pairLines = Object.entries(data.feeConfig.pairOverrides || {})
          .map(([k, v]) => `${k}=${v}`)
          .join('\n');
        const coverage: Record<string, MunicipalityRule> = {};
        for (const m of MARINDUQUE_MUNICIPALITIES) {
          coverage[m] = data.feeConfig.municipalityCoverage?.[m] || {
            municipality: m,
            enabled: true,
            zone: m,
            baseFee: data.feeConfig.sameMunicipalityBaseFee ?? 40,
            crossFee: data.feeConfig.crossMunicipalityBaseFee ?? 75,
            specialHandlingNote: '',
          };
        }
        const surcharges = {} as Record<VehicleCategory, number>;
        for (const v of VEHICLE_CATEGORIES) {
          surcharges[v] = Number(data.feeConfig.vehicleSurcharges?.[v] ?? 0);
        }
        setFeeDraft({
          sameMunicipalityBaseFee: Number(data.feeConfig.sameMunicipalityBaseFee ?? 40),
          crossMunicipalityBaseFee: Number(data.feeConfig.crossMunicipalityBaseFee ?? 75),
          fragileHandlingFee: Number(data.feeConfig.fragileHandlingFee ?? 0),
          bulkyHandlingFee: Number(data.feeConfig.bulkyHandlingFee ?? 0),
          vehicleSurcharges: surcharges,
          municipalityCoverage: coverage,
          pairOverridesText: pairLines,
          changeNote: '',
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load logistics admin overview.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [isAdmin, firebaseUser?.uid]);

  const approvedRiders = useMemo(
    () => riders.filter((r) => r.verificationStatus === 'approved' && r.availabilityStatus !== 'suspended'),
    [riders]
  );

  const pendingByRider = useMemo(() => {
    const map = new Map<string, { riderId: string; riderName: string; items: RiderEarning[]; total: number }>();
    for (const e of earnings) {
      if (e.status !== 'pending') continue;
      const riderName = riders.find((r) => r.userId === e.riderId)?.fullName || e.riderId;
      const existing = map.get(e.riderId);
      if (existing) {
        existing.items.push(e);
        existing.total += Number(e.netAmount || 0);
      } else {
        map.set(e.riderId, { riderId: e.riderId, riderName, items: [e], total: Number(e.netAmount || 0) });
      }
    }
    return Array.from(map.values());
  }, [earnings, riders]);

  if (!firebaseUser || !isAdmin) {
    return (
      <div className="mx-auto max-w-[900px] px-5 py-16">
        <EmptyState
          title="Administrator access required"
          description="Logistics administration, rider document review, fee rules, and payouts are restricted to AgriGo administrators."
          actionLabel="Back to Home"
          onAction={() => onNavigate('/')}
        />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-[1200px] px-5 py-12">
        <LoadingState label="Loading logistics control center..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="mx-auto max-w-[1000px] px-5 py-12">
        <ErrorState message={error} onRetry={loadAll} />
      </div>
    );
  }

  const handleReview = async (
    uid: string,
    status: 'under_review' | 'approved' | 'rejected' | 'suspended',
    notes: string
  ) => {
    setBusy(true);
    setMsg(null);
    setError(null);
    try {
      await adminReviewRider(uid, status, notes.trim() || `Marked as ${labelize(status)}.`);
      setSelectedApp(null);
      setReviewNote('');
      setMsg(`Rider status updated to ${labelize(status)}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to review rider.');
    } finally {
      setBusy(false);
    }
  };

  const handleAssign = async (deliveryId: string) => {
    const riderId = assignRiderMap[deliveryId];
    if (!riderId) {
      setError('Select an approved rider first.');
      return;
    }
    setBusy(true);
    setMsg(null);
    setError(null);
    try {
      await adminAssignRider(deliveryId, riderId, assignNoteMap[deliveryId] || '');
      setMsg('Rider assigned successfully.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to assign rider.');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveFees = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!feeDraft) return;
    setBusy(true);
    setMsg(null);
    setError(null);
    try {
      const pairOverrides: Record<string, number> = {};
      for (const line of feeDraft.pairOverridesText.split('\n')) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        const [k, v] = trimmed.split('=');
        const num = Number(v);
        if (k && Number.isFinite(num) && num >= 0) {
          pairOverrides[k.trim()] = num;
        }
      }
      await adminSaveFeeRules({
        sameMunicipalityBaseFee: Number(feeDraft.sameMunicipalityBaseFee),
        crossMunicipalityBaseFee: Number(feeDraft.crossMunicipalityBaseFee),
        fragileHandlingFee: Number(feeDraft.fragileHandlingFee),
        bulkyHandlingFee: Number(feeDraft.bulkyHandlingFee),
        vehicleSurcharges: feeDraft.vehicleSurcharges,
        municipalityCoverage: feeDraft.municipalityCoverage,
        pairOverrides,
        changeNote: feeDraft.changeNote.trim() || 'Updated Marinduque delivery fee rules.',
      });
      setMsg('Delivery fee rules and Marinduque coverage saved.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save fee rules.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmPayout = async (riderId: string, allItems: RiderEarning[]) => {
    const chosenIds = allItems.filter((it) => payoutSelections[it.id]).map((it) => it.id);
    const targetIds = chosenIds.length > 0 ? chosenIds : allItems.map((it) => it.id);
    if (!payoutRef.trim()) {
      setError('Enter a payout reference number (e.g., cash voucher or transfer ref).');
      return;
    }
    setBusy(true);
    setMsg(null);
    setError(null);
    try {
      await adminConfirmPayout({
        riderId,
        earningIds: targetIds,
        reference: payoutRef.trim(),
        note: payoutNote.trim(),
      });
      setPayoutRef('');
      setPayoutNote('');
      setPayoutSelections({});
      setMsg('Rider payout confirmed and locked idempotently.');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to confirm payout.');
    } finally {
      setBusy(false);
    }
  };

  const tabs: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'riders', label: `Riders (${applications.length})`, icon: Users },
    { id: 'deliveries', label: `Deliveries (${deliveries.length})`, icon: Truck },
    { id: 'analytics', label: 'Analytics & Coverage', icon: BarChart3 },
    { id: 'fees', label: 'Fee Admin', icon: Coins },
    { id: 'payouts', label: `Payouts (${pendingByRider.length})`, icon: Wallet },
  ];

  return (
    <div className="mx-auto max-w-[1220px] space-y-6 px-5 py-10 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E0E5DC] pb-5">
        <div>
          <button
            type="button"
            onClick={() => onNavigate('/dashboard')}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#14532D] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Dashboard
          </button>
          <h1 className="flex items-center gap-2 text-3xl font-semibold tracking-tight text-[#142119]">
            <ShieldCheck className="h-7 w-7 text-[#14532D]" />
            Logistics Control Center
          </h1>
          <p className="mt-1 text-sm text-[#4E5D53]">
            Review rider applications, assign deliveries, manage Marinduque coverage and fee rules,
            and confirm rider payouts.
          </p>
        </div>
        <button
          type="button"
          onClick={loadAll}
          className="rounded-lg border border-[#E0E5DC] bg-white px-4 py-2 text-xs font-medium text-[#142119] hover:bg-[#FAFAF5]"
        >
          Refresh Data
        </button>
      </div>

      {msg && (
        <div className="rounded-xl border border-[#14532D]/25 bg-[#ECFDF3] px-4 py-3 text-sm text-[#14532D]">
          {msg}
        </div>
      )}
      {error && (
        <div className="rounded-xl border border-[#9B2C2C]/30 bg-[#FFF5F5] px-4 py-3 text-sm text-[#9B2C2C]">
          {error}
        </div>
      )}

      {/* KPI Strip */}
      {analytics && (
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-xl border border-[#E0E5DC] bg-white p-4">
            <p className="text-[11px] text-[#4E5D53]">Total Deliveries</p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">{analytics.totalDeliveries}</p>
          </div>
          <div className="rounded-xl border border-[#E0E5DC] bg-[#FEFCE8] p-4">
            <p className="text-[11px] text-[#713F12]">Awaiting Rider</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-[#713F12] tabular-nums">{analytics.awaitingAssignment}</p>
          </div>
          <div className="rounded-xl border border-[#E0E5DC] bg-white p-4">
            <p className="text-[11px] text-[#4E5D53]">Active</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-[#14532D] tabular-nums">{analytics.activeDeliveries}</p>
          </div>
          <div className="rounded-xl border border-[#E0E5DC] bg-[#ECFDF3] p-4">
            <p className="text-[11px] text-[#14532D]">Completed</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-[#14532D] tabular-nums">{analytics.completedDeliveries}</p>
          </div>
          <div className="rounded-xl border border-[#E0E5DC] bg-[#FFF5F5] p-4">
            <p className="text-[11px] text-[#9B2C2C]">Failed / Returned</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-[#9B2C2C] tabular-nums">
              {analytics.failedDeliveries + analytics.cancelledOrReturned}
            </p>
          </div>
          <div className="rounded-xl border border-[#E0E5DC] bg-white p-4">
            <p className="text-[11px] text-[#4E5D53]">Avg Duration</p>
            <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
              {analytics.averageDurationMinutes != null ? `${analytics.averageDurationMinutes}m` : '—'}
            </p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#E0E5DC] pb-3">
        {tabs.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition-colors ${
                active
                  ? 'bg-[#14532D] text-white'
                  : 'border border-[#E0E5DC] bg-white text-[#4E5D53] hover:text-[#142119]'
              }`}
            >
              <t.icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: RIDER MANAGEMENT */}
      {tab === 'riders' && (
        <div className="space-y-6">
          <section className="rounded-2xl border border-[#E0E5DC] bg-white p-6 space-y-4">
            <h2 className="text-lg font-semibold text-[#142119]">Rider Applications</h2>
            {applications.length === 0 ? (
              <p className="text-sm text-[#4E5D53]">No rider applications submitted yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E0E5DC] text-[#4E5D53]">
                    <tr>
                      <th className="py-2 pr-3 font-medium">Applicant</th>
                      <th className="py-2 pr-3 font-medium">Municipality</th>
                      <th className="py-2 pr-3 font-medium">Vehicle</th>
                      <th className="py-2 pr-3 font-medium">Status</th>
                      <th className="py-2 text-right font-medium">Review</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E0E5DC]">
                    {applications.map((app) => (
                      <tr key={app.id}>
                        <td className="py-3 pr-3">
                          <p className="font-semibold text-[#142119]">{app.fullName}</p>
                          <p className="text-[#4E5D53]">{app.contactNumber} · {app.email}</p>
                        </td>
                        <td className="py-3 pr-3">{app.municipality}</td>
                        <td className="py-3 pr-3 capitalize">{labelize(app.vehicleType)}</td>
                        <td className="py-3 pr-3 font-mono font-semibold text-[#14532D]">
                          {labelize(app.status)}
                        </td>
                        <td className="py-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedApp(app);
                              setReviewNote(app.reviewNotes || '');
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#14532D]/30 px-3 py-1.5 font-medium text-[#14532D] hover:bg-[#ECFDF3]"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Inspect &amp; Decide
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-[#E0E5DC] bg-white p-6 space-y-4">
            <h2 className="text-lg font-semibold text-[#142119]">Rider Profiles ({riders.length})</h2>
            {riders.length === 0 ? (
              <p className="text-sm text-[#4E5D53]">No active rider profiles yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E0E5DC] text-[#4E5D53]">
                    <tr>
                      <th className="py-2 pr-3 font-medium">Rider</th>
                      <th className="py-2 pr-3 font-medium">Municipality</th>
                      <th className="py-2 pr-3 font-medium">Vehicle</th>
                      <th className="py-2 pr-3 font-medium">Verification</th>
                      <th className="py-2 pr-3 font-medium">Availability</th>
                      <th className="py-2 pr-3 text-right font-medium">Active / Done</th>
                      <th className="py-2 text-right font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E0E5DC]">
                    {riders.map((r) => (
                      <tr key={r.userId}>
                        <td className="py-3 pr-3 font-semibold text-[#142119]">{r.fullName}</td>
                        <td className="py-3 pr-3">{r.municipality}</td>
                        <td className="py-3 pr-3 capitalize">{labelize(r.vehicleType)}</td>
                        <td className="py-3 pr-3 font-mono">{labelize(r.verificationStatus)}</td>
                        <td className="py-3 pr-3 font-mono">{labelize(r.availabilityStatus)}</td>
                        <td className="py-3 pr-3 text-right font-mono tabular-nums">
                          {r.activeDeliveryCount || 0} / {r.completedDeliveryCount || 0}
                        </td>
                        <td className="py-3 text-right">
                          {r.verificationStatus === 'approved' ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleReview(r.userId, 'suspended', 'Suspended by administrator.')}
                              className="rounded border border-[#9B2C2C]/35 px-2.5 py-1 text-[#9B2C2C] hover:bg-[#FFF5F5]"
                            >
                              Suspend
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleReview(r.userId, 'approved', 'Re-approved by administrator.')}
                              className="rounded bg-[#14532D] px-2.5 py-1 text-white"
                            >
                              Approve
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: DELIVERY MANAGEMENT */}
      {tab === 'deliveries' && (
        <section className="rounded-2xl border border-[#E0E5DC] bg-white p-6 space-y-4">
          <h2 className="text-lg font-semibold text-[#142119]">All Deliveries &amp; Assignments</h2>
          {deliveries.length === 0 ? (
            <p className="text-sm text-[#4E5D53]">No delivery records found yet.</p>
          ) : (
            <div className="space-y-3">
              {deliveries.map((d) => {
                const canAssign = !['delivered', 'cancelled', 'returned'].includes(d.status);
                return (
                  <div key={d.id} className="rounded-xl border border-[#E0E5DC] p-4 space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-mono text-xs text-[#4E5D53]">
                          {d.deliveryRefCode || d.id} · Order {d.orderCode} ·{' '}
                          <span className="font-semibold text-[#14532D]">{labelize(d.status)}</span>
                        </p>
                        <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-[#142119]">
                          <MapPin className="h-3.5 w-3.5 text-[#14532D]" />
                          {d.pickupLocation} → {d.destination}
                        </p>
                        <p className="mt-0.5 text-xs text-[#4E5D53]">
                          Rider: {d.riderName || 'Unassigned'} · Fee:{' '}
                          <span className="font-mono tabular-nums">{formatPHP(d.fee)}</span>
                        </p>
                        {d.disputeReason && (
                          <p className="mt-1 text-xs font-medium text-[#9A3412]">
                            Dispute: {d.disputeReason}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onNavigate(`/delivery/${d.id}`)}
                        className="rounded-lg border border-[#14532D]/30 px-3 py-1.5 text-xs font-medium text-[#14532D] hover:bg-[#ECFDF3]"
                      >
                        Track / Inspect
                      </button>
                    </div>
                    {canAssign && (
                      <div className="flex flex-wrap items-center gap-2 border-t border-[#E0E5DC] pt-3">
                        <select
                          value={assignRiderMap[d.id] || ''}
                          onChange={(e) => setAssignRiderMap((p) => ({ ...p, [d.id]: e.target.value }))}
                          className="rounded-lg border border-[#E0E5DC] px-3 py-1.5 text-xs"
                        >
                          <option value="">Select approved rider...</option>
                          {approvedRiders.map((r) => (
                            <option key={r.userId} value={r.userId}>
                              {r.fullName} ({r.municipality} · {labelize(r.vehicleType)} · {labelize(r.availabilityStatus)})
                            </option>
                          ))}
                        </select>
                        <input
                          type="text"
                          value={assignNoteMap[d.id] || ''}
                          onChange={(e) => setAssignNoteMap((p) => ({ ...p, [d.id]: e.target.value }))}
                          placeholder="Assignment note (optional)"
                          className="rounded-lg border border-[#E0E5DC] px-3 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleAssign(d.id)}
                          className="rounded-lg bg-[#14532D] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#0F3F22] disabled:opacity-50"
                        >
                          {d.riderId ? 'Reassign Rider' : 'Assign Rider'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* TAB 3: ANALYTICS & MARINDUQUE COVERAGE */}
      {tab === 'analytics' && feeDraft && analytics && (
        <div className="space-y-6">
          <section className="rounded-2xl border border-[#E0E5DC] bg-white p-6 space-y-4">
            <h2 className="text-lg font-semibold text-[#142119]">
              Delivery Volume by Marinduque Municipality
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {MARINDUQUE_MUNICIPALITIES.map((m) => (
                <div key={m} className="flex items-center justify-between rounded-xl border border-[#E0E5DC] bg-[#FAFAF5] p-4">
                  <span className="text-sm font-medium text-[#142119]">{m}</span>
                  <span className="font-mono text-xl font-semibold text-[#14532D] tabular-nums">
                    {analytics.volumeByMunicipality[m] || 0}
                  </span>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-2xl border border-[#E0E5DC] bg-white p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-[#142119]">Marinduque Service Coverage</h2>
                <p className="text-xs text-[#4E5D53]">
                  Paused municipalities are blocked from new delivery checkout server-side.
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleSaveFees()}
                className="rounded-lg bg-[#14532D] px-4 py-2 text-xs font-medium text-white hover:bg-[#0F3F22] disabled:opacity-50"
              >
                Save Coverage Rules
              </button>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {MARINDUQUE_MUNICIPALITIES.map((m) => {
                const rule = feeDraft.municipalityCoverage[m];
                return (
                  <div key={m} className="rounded-xl border border-[#E0E5DC] p-4 space-y-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-[#142119]">{m}</span>
                      <label className="inline-flex cursor-pointer items-center gap-2 font-medium">
                        <input
                          type="checkbox"
                          checked={rule.enabled}
                          onChange={(e) =>
                            setFeeDraft({
                              ...feeDraft,
                              municipalityCoverage: {
                                ...feeDraft.municipalityCoverage,
                                [m]: { ...rule, enabled: e.target.checked },
                              },
                            })
                          }
                        />
                        {rule.enabled ? 'Enabled' : 'Paused'}
                      </label>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="block">
                        <span className="text-[#4E5D53]">Same-town fee (₱)</span>
                        <input
                          type="number"
                          min="0"
                          value={rule.baseFee}
                          onChange={(e) =>
                            setFeeDraft({
                              ...feeDraft,
                              municipalityCoverage: {
                                ...feeDraft.municipalityCoverage,
                                [m]: { ...rule, baseFee: Number(e.target.value) },
                              },
                            })
                          }
                          className="mt-1 w-full rounded border border-[#E0E5DC] px-2 py-1.5 tabular-nums"
                        />
                      </label>
                      <label className="block">
                        <span className="text-[#4E5D53]">Cross-town fee (₱)</span>
                        <input
                          type="number"
                          min="0"
                          value={rule.crossFee}
                          onChange={(e) =>
                            setFeeDraft({
                              ...feeDraft,
                              municipalityCoverage: {
                                ...feeDraft.municipalityCoverage,
                                [m]: { ...rule, crossFee: Number(e.target.value) },
                              },
                            })
                          }
                          className="mt-1 w-full rounded border border-[#E0E5DC] px-2 py-1.5 tabular-nums"
                        />
                      </label>
                    </div>
                    <input
                      type="text"
                      value={rule.specialHandlingNote || ''}
                      onChange={(e) =>
                        setFeeDraft({
                          ...feeDraft,
                          municipalityCoverage: {
                            ...feeDraft.municipalityCoverage,
                            [m]: { ...rule, specialHandlingNote: e.target.value },
                          },
                        })
                      }
                      placeholder="Zone / remote barangay handling note..."
                      className="w-full rounded border border-[#E0E5DC] px-2 py-1.5"
                    />
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* TAB 4: FEE ADMINISTRATION */}
      {tab === 'fees' && feeDraft && (
        <form onSubmit={handleSaveFees} className="space-y-6 rounded-2xl border border-[#E0E5DC] bg-white p-6">
          <div>
            <h2 className="text-lg font-semibold text-[#142119]">Delivery Fee Configuration</h2>
            <p className="text-xs text-[#4E5D53]">
              Configured platform delivery rates — not official government transport tariffs. Applied
              authoritatively during server checkout.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 text-xs">
            <label className="block">
              <span className="font-medium">Default Same-Municipality Fee (₱)</span>
              <input
                type="number"
                min="0"
                value={feeDraft.sameMunicipalityBaseFee}
                onChange={(e) => setFeeDraft({ ...feeDraft, sameMunicipalityBaseFee: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm tabular-nums"
              />
            </label>
            <label className="block">
              <span className="font-medium">Default Cross-Municipality Fee (₱)</span>
              <input
                type="number"
                min="0"
                value={feeDraft.crossMunicipalityBaseFee}
                onChange={(e) => setFeeDraft({ ...feeDraft, crossMunicipalityBaseFee: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm tabular-nums"
              />
            </label>
            <label className="block">
              <span className="font-medium">Fragile Handling Fee (₱)</span>
              <input
                type="number"
                min="0"
                value={feeDraft.fragileHandlingFee}
                onChange={(e) => setFeeDraft({ ...feeDraft, fragileHandlingFee: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm tabular-nums"
              />
            </label>
            <label className="block">
              <span className="font-medium">Bulky Handling Fee (₱)</span>
              <input
                type="number"
                min="0"
                value={feeDraft.bulkyHandlingFee}
                onChange={(e) => setFeeDraft({ ...feeDraft, bulkyHandlingFee: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm tabular-nums"
              />
            </label>
          </div>

          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-[#142119]">Vehicle Surcharges (₱)</h3>
            <div className="grid gap-3 sm:grid-cols-4 lg:grid-cols-7 text-xs">
              {VEHICLE_CATEGORIES.map((v) => (
                <label key={v} className="block">
                  <span className="capitalize text-[#4E5D53]">{labelize(v)}</span>
                  <input
                    type="number"
                    min="0"
                    value={feeDraft.vehicleSurcharges[v]}
                    onChange={(e) =>
                      setFeeDraft({
                        ...feeDraft,
                        vehicleSurcharges: {
                          ...feeDraft.vehicleSurcharges,
                          [v]: Number(e.target.value),
                        },
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-2.5 py-1.5 text-sm tabular-nums"
                  />
                </label>
              ))}
            </div>
          </div>

          <label className="block text-xs">
            <span className="font-medium text-[#142119]">
              Municipality Pair Overrides (one per line: e.g. <code className="font-mono">Boac-&gt;Torrijos=110</code>)
            </span>
            <textarea
              rows={3}
              value={feeDraft.pairOverridesText}
              onChange={(e) => setFeeDraft({ ...feeDraft, pairOverridesText: e.target.value })}
              placeholder="Boac->Torrijos=110"
              className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 font-mono text-xs"
            />
          </label>

          <label className="block text-xs">
            <span className="font-medium text-[#142119]">Audit Change Note</span>
            <input
              type="text"
              value={feeDraft.changeNote}
              onChange={(e) => setFeeDraft({ ...feeDraft, changeNote: e.target.value })}
              placeholder="Reason for updating delivery fee schedule..."
              className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
            />
          </label>

          <button
            type="submit"
            disabled={busy}
            className="rounded-lg bg-[#14532D] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0F3F22] disabled:opacity-50"
          >
            {busy ? 'Saving...' : 'Save Fee Rules'}
          </button>

          {feeConfig?.changeHistory && feeConfig.changeHistory.length > 0 && (
            <div className="border-t border-[#E0E5DC] pt-4">
              <h3 className="text-xs font-semibold text-[#142119]">Recent Fee Rule Changes</h3>
              <ul className="mt-2 divide-y divide-[#E0E5DC] text-xs">
                {feeConfig.changeHistory.slice(0, 10).map((ch, i) => (
                  <li key={i} className="flex flex-wrap justify-between gap-2 py-2">
                    <span className="text-[#142119]">{ch.note}</span>
                    <span className="font-mono text-[11px] text-[#4E5D53]">{ch.at}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </form>
      )}

      {/* TAB 5: RIDER PAYOUTS */}
      {tab === 'payouts' && (
        <div className="space-y-6">
          <section className="rounded-2xl border border-[#E0E5DC] bg-white p-6 space-y-4">
            <h2 className="text-lg font-semibold text-[#142119]">Pending Rider Earnings</h2>
            {pendingByRider.length === 0 ? (
              <p className="text-sm text-[#4E5D53]">No pending rider payouts right now.</p>
            ) : (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    value={payoutRef}
                    onChange={(e) => setPayoutRef(e.target.value)}
                    placeholder="Payout reference # (required to confirm)"
                    className="rounded-lg border border-[#E0E5DC] px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    value={payoutNote}
                    onChange={(e) => setPayoutNote(e.target.value)}
                    placeholder="Optional payout note (e.g. cash handover)"
                    className="rounded-lg border border-[#E0E5DC] px-3 py-2 text-xs"
                  />
                </div>
                {pendingByRider.map((group) => (
                  <div key={group.riderId} className="rounded-xl border border-[#E0E5DC] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-[#142119]">{group.riderName}</p>
                        <p className="text-xs text-[#4E5D53]">
                          {group.items.length} completed delivery earning(s)
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-lg font-semibold text-[#14532D] tabular-nums">
                          {formatPHP(group.total)}
                        </span>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleConfirmPayout(group.riderId, group.items)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#0F3F22] disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Confirm Payout
                        </button>
                      </div>
                    </div>
                    <ul className="divide-y divide-[#E0E5DC] text-xs">
                      {group.items.map((e) => (
                        <li key={e.id} className="flex items-center justify-between py-2">
                          <label className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={Boolean(payoutSelections[e.id])}
                              onChange={(ev) =>
                                setPayoutSelections((prev) => ({
                                  ...prev,
                                  [e.id]: ev.target.checked,
                                }))
                              }
                            />
                            <span className="font-mono">{e.orderCode}</span>
                            <span className="text-[#4E5D53]">({e.earnedAt?.slice(0, 10) || '—'})</span>
                          </label>
                          <span className="font-mono font-semibold tabular-nums">
                            {formatPHP(e.netAmount)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-[#E0E5DC] bg-white p-6 space-y-4">
            <h2 className="text-lg font-semibold text-[#142119]">Confirmed Payout History ({payouts.length})</h2>
            {payouts.length === 0 ? (
              <p className="text-sm text-[#4E5D53]">No confirmed payouts recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E0E5DC] text-[#4E5D53]">
                    <tr>
                      <th className="py-2 pr-3 font-medium">Reference</th>
                      <th className="py-2 pr-3 font-medium">Rider</th>
                      <th className="py-2 pr-3 font-medium">Deliveries</th>
                      <th className="py-2 pr-3 font-medium">Paid At</th>
                      <th className="py-2 text-right font-medium">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E0E5DC]">
                    {payouts.map((p) => (
                      <tr key={p.id}>
                        <td className="py-2.5 pr-3 font-mono">{p.reference}</td>
                        <td className="py-2.5 pr-3 font-medium">{p.riderName}</td>
                        <td className="py-2.5 pr-3 font-mono tabular-nums">{p.earningIds.length}</td>
                        <td className="py-2.5 pr-3 font-mono">{p.paidAt?.slice(0, 10) || '—'}</td>
                        <td className="py-2.5 text-right font-mono font-semibold text-[#14532D] tabular-nums">
                          {formatPHP(p.amount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Inspect Private Rider Application Modal */}
      <Modal
        open={Boolean(selectedApp)}
        title={`Rider Application — ${selectedApp?.fullName || ''}`}
        onClose={() => setSelectedApp(null)}
      >
        {selectedApp && (
          <div className="space-y-4 text-xs">
            <dl className="grid grid-cols-2 gap-3 rounded-xl bg-[#FAFAF5] p-3">
              <div>
                <dt className="text-[#4E5D53]">Status</dt>
                <dd className="font-mono font-semibold text-[#14532D]">{labelize(selectedApp.status)}</dd>
              </div>
              <div>
                <dt className="text-[#4E5D53]">Municipality</dt>
                <dd className="font-medium text-[#142119]">{selectedApp.municipality}</dd>
              </div>
              <div>
                <dt className="text-[#4E5D53]">Contact</dt>
                <dd className="font-mono">{selectedApp.contactNumber}</dd>
              </div>
              <div>
                <dt className="text-[#4E5D53]">Vehicle</dt>
                <dd className="capitalize">{labelize(selectedApp.vehicleType)}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-[#4E5D53]">Address</dt>
                <dd>{selectedApp.completeAddress}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-[#4E5D53]">Vehicle Details</dt>
                <dd>{selectedApp.vehicleDescription} {selectedApp.vehicleRegistration ? `(${selectedApp.vehicleRegistration})` : ''}</dd>
              </div>
            </dl>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <p className="font-semibold text-[#142119]">Profile Photo</p>
                {selectedApp.profilePhotoDataUrl ? (
                  <img src={selectedApp.profilePhotoDataUrl} alt="Rider profile" className="aspect-square w-full rounded-lg border border-[#E0E5DC] object-cover" />
                ) : (
                  <div className="flex aspect-square items-center justify-center rounded-lg border border-[#E0E5DC] bg-[#FAFAF5] text-[#4E5D53]">Not provided</div>
                )}
              </div>
              <div className="space-y-1">
                <p className="font-semibold text-[#142119]">Valid ID (Private)</p>
                {selectedApp.validIdDataUrl ? (
                  <img src={selectedApp.validIdDataUrl} alt="Rider ID" className="aspect-square w-full rounded-lg border border-[#E0E5DC] object-cover" />
                ) : (
                  <div className="flex aspect-square items-center justify-center rounded-lg border border-[#E0E5DC] bg-[#FAFAF5] text-[#4E5D53]">Not provided</div>
                )}
              </div>
              <div className="space-y-1">
                <p className="font-semibold text-[#142119]">Extra Document</p>
                {selectedApp.additionalDocDataUrl ? (
                  <img src={selectedApp.additionalDocDataUrl} alt="Additional doc" className="aspect-square w-full rounded-lg border border-[#E0E5DC] object-cover" />
                ) : (
                  <div className="flex aspect-square items-center justify-center rounded-lg border border-[#E0E5DC] bg-[#FAFAF5] text-[#4E5D53]">None</div>
                )}
              </div>
            </div>

            <label className="block">
              <span className="font-medium text-[#142119]">Review Notes</span>
              <textarea
                rows={2}
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                placeholder="Document verification notes or rejection reason..."
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>

            <div className="flex flex-wrap justify-end gap-2 border-t border-[#E0E5DC] pt-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => handleReview(selectedApp.userId, 'under_review', reviewNote)}
                className="rounded-lg border border-[#E0E5DC] px-3 py-2 font-medium"
              >
                Under Review
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleReview(selectedApp.userId, 'rejected', reviewNote)}
                className="rounded-lg border border-[#9B2C2C]/35 px-3 py-2 font-medium text-[#9B2C2C]"
              >
                Reject
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleReview(selectedApp.userId, 'suspended', reviewNote)}
                className="rounded-lg border border-[#9A3412]/35 px-3 py-2 font-medium text-[#9A3412]"
              >
                Suspend
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleReview(selectedApp.userId, 'approved', reviewNote)}
                className="rounded-lg bg-[#14532D] px-4 py-2 font-medium text-white"
              >
                Approve Rider
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
