import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Coins,
  FileText,
  Megaphone,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { revenueApi } from '../lib/revenueApi';
import { formatPHP } from '../lib/constants';
import { EmptyState } from '../components/ui/Primitives';

type AdminRevTab = 'overview' | 'config' | 'tiers' | 'verifications' | 'promotions' | 'ledger';

interface AdminOverview {
  totals: Record<string, number>;
  separatedFlows: {
    note: string;
    farmerGrossSales: number;
    riderDeliveryFees: number;
  };
  byMunicipality: Record<string, number>;
  byPeriod: Record<string, number>;
  pendingCounts: {
    subscriptions: number;
    featuredPlacements: number;
    adCampaigns: number;
  };
  config: Record<string, unknown>;
  tiers: Array<Record<string, unknown>>;
  paymentStatus: { notice: string; onlineGatewayReady: boolean };
  subscriptions: Array<Record<string, unknown>>;
  featuredPlacements: Array<Record<string, unknown>>;
  adCampaigns: Array<Record<string, unknown>>;
  ledger: Array<Record<string, unknown>>;
  auditLogs: Array<Record<string, unknown>>;
}

export const AdminRevenuePage: React.FC<{ onNavigate: (path: string) => void }> = ({ onNavigate }) => {
  const { isAdmin } = useAuth();
  const [tab, setTab] = useState<AdminRevTab>('overview');
  const [ov, setOv] = useState<AdminOverview | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [cfgForm, setCfgForm] = useState<Record<string, unknown>>({});
  const [refInputs, setRefInputs] = useState<Record<string, string>>({});

  const load = async () => {
    if (!isAdmin) return;
    setLoading(true);
    setErr(null);
    try {
      const data = (await revenueApi.getAdminOverview()) as unknown as AdminOverview;
      setOv(data);
      setCfgForm(data.config || {});
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to load revenue console.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [isAdmin]);

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-[900px] px-5 py-12">
        <EmptyState
          title="Administrator access required"
          description="Only authorized AgriGo administrators can access platform revenue analytics, pricing configuration, and billing verification."
          actionLabel="Back to Dashboard"
          onAction={() => onNavigate('/dashboard')}
        />
      </div>
    );
  }

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy('cfg');
    setMsg(null);
    setErr(null);
    try {
      await revenueApi.saveAdminConfig(cfgForm);
      setMsg('Monetization configuration saved and synced with order commission settings.');
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to save config.');
    } finally {
      setBusy(null);
    }
  };

  const handleVerifySub = async (subId: string) => {
    const paymentReference = (refInputs[subId] || '').trim();
    if (!paymentReference) {
      setErr('Enter a verified payment reference number before activating.');
      return;
    }
    setBusy(subId);
    setMsg(null);
    setErr(null);
    try {
      await revenueApi.verifySubscription(subId, { paymentReference });
      setMsg('Subscription payment verified and activated.');
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to verify subscription.');
    } finally {
      setBusy(null);
    }
  };

  const handleRefundSub = async (subId: string) => {
    setBusy(subId);
    setMsg(null);
    setErr(null);
    try {
      await revenueApi.refundSubscription(subId, { note: 'Admin-issued subscription refund.' });
      setMsg('Subscription refunded with compensating ledger entry.');
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to refund subscription.');
    } finally {
      setBusy(null);
    }
  };

  const handleMaintenance = async () => {
    setBusy('maint');
    setMsg(null);
    setErr(null);
    try {
      const res = await revenueApi.runMaintenance();
      setMsg(`Maintenance complete: checked ${res.checked}, moved ${res.movedToGrace} to grace period, expired ${res.movedToExpired}.`);
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Maintenance failed.');
    } finally {
      setBusy(null);
    }
  };

  const handleReviewPlacement = async (id: string, decision: string) => {
    setBusy(id);
    setMsg(null);
    setErr(null);
    try {
      await revenueApi.reviewFeatured(id, { decision, paymentReference: refInputs[id] || '' });
      setMsg(`Featured placement marked ${decision}.`);
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Review failed.');
    } finally {
      setBusy(null);
    }
  };

  const handleReviewAd = async (id: string, decision: string) => {
    setBusy(id);
    setMsg(null);
    setErr(null);
    try {
      await revenueApi.reviewAd(id, { decision, paymentReference: refInputs[id] || '' });
      setMsg(`Ad campaign marked ${decision}.`);
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Review failed.');
    } finally {
      setBusy(null);
    }
  };

  const totals = ov?.totals ?? {};

  return (
    <div className="mx-auto max-w-[1200px] space-y-6 px-5 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E0E5DC] pb-5">
        <div>
          <button
            type="button"
            onClick={() => onNavigate('/dashboard')}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#14532D] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Admin Console
          </button>
          <h1 className="text-3xl font-semibold tracking-tight text-[#142119]">
            Platform Revenue &amp; Monetization Console
          </h1>
          <p className="mt-1 text-sm text-[#4E5D53]">
            Calculated strictly from live Firestore ledger records. Farmer gross sales and rider delivery earnings are tracked separately.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E0E5DC] bg-white px-3 py-2 text-xs font-medium text-[#142119] hover:bg-[#F3F4EE]"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {msg && (
        <div className="rounded-lg border border-[#14532D]/25 bg-[#ECFDF3] px-4 py-2.5 text-sm text-[#14532D]">{msg}</div>
      )}
      {err && (
        <div className="rounded-lg border border-[#9B2C2C]/25 bg-[#FFF5F5] px-4 py-2.5 text-sm text-[#9B2C2C]">{err}</div>
      )}

      <div className="flex flex-wrap gap-2 border-b border-[#E0E5DC] pb-3">
        {[
          { id: 'overview' as AdminRevTab, label: 'Revenue Overview', icon: Coins },
          { id: 'config' as AdminRevTab, label: 'Config & Fees', icon: Settings },
          { id: 'tiers' as AdminRevTab, label: 'Subscription Tiers', icon: Sparkles },
          { id: 'verifications' as AdminRevTab, label: `Verifications (${ov?.pendingCounts?.subscriptions ?? 0})`, icon: CheckCircle2 },
          { id: 'promotions' as AdminRevTab, label: `Featured & Ads (${(ov?.pendingCounts?.featuredPlacements ?? 0) + (ov?.pendingCounts?.adCampaigns ?? 0)})`, icon: Megaphone },
          { id: 'ledger' as AdminRevTab, label: 'Ledger & Audit Logs', icon: FileText },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium ${
              tab === t.id ? 'bg-[#14532D] text-white' : 'border border-[#E0E5DC] bg-white text-[#4E5D53] hover:bg-[#F3F4EE]'
            }`}
          >
            <t.icon className="h-3.5 w-3.5" />
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && ov && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Total Platform Revenue', val: totals.totalPlatformRevenue },
              { label: 'Marketplace Commissions', val: totals.marketplaceCommissions },
              { label: 'Subscription Revenue', val: totals.subscriptionRevenue },
              { label: 'Featured & Ad Revenue', val: (totals.featuredListingRevenue || 0) + (totals.advertisingRevenue || 0) },
            ].map((k) => (
              <div key={k.label} className="rounded-xl border border-[#E0E5DC] bg-white p-5">
                <p className="text-xs font-medium text-[#4E5D53]">{k.label}</p>
                <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#142119]">
                  {formatPHP(k.val || 0)}
                </p>
              </div>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-[#E0E5DC] bg-white p-5">
              <p className="text-xs font-medium text-[#4E5D53]">Logistics Service Fee Revenue</p>
              <p className="mt-2 font-mono text-xl font-semibold tabular-nums text-[#142119]">
                {formatPHP(totals.logisticsServiceRevenue || 0)}
              </p>
            </div>
            <div className="rounded-xl border border-[#E0E5DC] bg-white p-5">
              <p className="text-xs font-medium text-[#4E5D53]">Refunds &amp; Adjustments</p>
              <p className="mt-2 font-mono text-xl font-semibold tabular-nums text-[#9B2C2C]">
                {formatPHP(totals.refundsAndAdjustments || 0)}
              </p>
            </div>
            <div className="rounded-xl border border-[#14532D]/20 bg-[#ECFDF3] p-5">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-[#14532D]">
                <ShieldCheck className="h-4 w-4" /> Strictly Excluded Flows
              </p>
              <p className="mt-2 text-xs text-[#142119]">
                Farmer Gross Sales: <span className="font-mono font-semibold">{formatPHP(ov.separatedFlows.farmerGrossSales)}</span>
              </p>
              <p className="mt-1 text-xs text-[#142119]">
                Rider Delivery Earnings: <span className="font-mono font-semibold">{formatPHP(ov.separatedFlows.riderDeliveryFees)}</span>
              </p>
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <div className="rounded-2xl border border-[#E0E5DC] bg-white p-5">
              <h2 className="text-sm font-semibold text-[#142119]">Revenue by Municipality</h2>
              {Object.keys(ov.byMunicipality).length === 0 ? (
                <p className="mt-3 text-xs text-[#4E5D53]">No ledger entries recorded yet.</p>
              ) : (
                <ul className="mt-3 divide-y divide-[#E0E5DC] text-xs">
                  {Object.entries(ov.byMunicipality).map(([m, v]) => (
                    <li key={m} className="flex justify-between py-2">
                      <span>{m}</span>
                      <span className="font-mono font-semibold tabular-nums">{formatPHP(v)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="rounded-2xl border border-[#E0E5DC] bg-white p-5">
              <h2 className="text-sm font-semibold text-[#142119]">Revenue by Period (YYYY-MM)</h2>
              {Object.keys(ov.byPeriod).length === 0 ? (
                <p className="mt-3 text-xs text-[#4E5D53]">No ledger entries recorded yet.</p>
              ) : (
                <ul className="mt-3 divide-y divide-[#E0E5DC] text-xs">
                  {Object.entries(ov.byPeriod).map(([p, v]) => (
                    <li key={p} className="flex justify-between py-2">
                      <span className="font-mono">{p}</span>
                      <span className="font-mono font-semibold tabular-nums">{formatPHP(v)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === 'config' && (
        <form onSubmit={handleSaveConfig} className="max-w-2xl space-y-4 rounded-2xl border border-[#E0E5DC] bg-white p-6">
          <h2 className="text-base font-semibold text-[#142119]">Commission &amp; Platform Fee Configuration</h2>
          <p className="text-xs text-[#4E5D53]">
            Saving commission rate updates both Phase 8 monetizationConfig and Phase 4 settings/platform atomically.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs">
              <span className="font-medium text-[#142119]">Marketplace Commission (%)</span>
              <input
                type="number"
                step="0.1"
                min="0"
                max="25"
                value={Number(cfgForm.commissionRatePct ?? 5)}
                onChange={(e) => setCfgForm({ ...cfgForm, commissionRatePct: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 font-mono text-sm"
              />
            </label>
            <label className="block text-xs">
              <span className="font-medium text-[#142119]">Subscription Grace Period (days)</span>
              <input
                type="number"
                min="0"
                max="30"
                value={Number(cfgForm.gracePeriodDays ?? 7)}
                onChange={(e) => setCfgForm({ ...cfgForm, gracePeriodDays: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 font-mono text-sm"
              />
            </label>
            <label className="block text-xs">
              <span className="font-medium text-[#142119]">Featured Product Price (₱)</span>
              <input
                type="number"
                min="0"
                value={Number(cfgForm.featuredProductPrice ?? 0)}
                onChange={(e) => setCfgForm({ ...cfgForm, featuredProductPrice: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 font-mono text-sm"
              />
            </label>
            <label className="block text-xs">
              <span className="font-medium text-[#142119]">Featured Farm Price (₱)</span>
              <input
                type="number"
                min="0"
                value={Number(cfgForm.featuredFarmPrice ?? 0)}
                onChange={(e) => setCfgForm({ ...cfgForm, featuredFarmPrice: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 font-mono text-sm"
              />
            </label>
            <label className="block text-xs">
              <span className="font-medium text-[#142119]">Default Ad Campaign Price (₱)</span>
              <input
                type="number"
                min="0"
                value={Number(cfgForm.adDefaultPrice ?? 0)}
                onChange={(e) => setCfgForm({ ...cfgForm, adDefaultPrice: Number(e.target.value) })}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 font-mono text-sm"
              />
            </label>
          </div>
          <div className="space-y-3 border-t border-[#E0E5DC] pt-4">
            <label className="flex items-center gap-2 text-xs font-medium text-[#142119]">
              <input
                type="checkbox"
                checked={Boolean(cfgForm.logisticsPlatformFeeEnabled)}
                onChange={(e) => setCfgForm({ ...cfgForm, logisticsPlatformFeeEnabled: e.target.checked })}
              />
              Enable optional platform logistics service fee (never reduces rider payouts)
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs">
                <span className="font-medium text-[#142119]">Flat Fee (₱)</span>
                <input
                  type="number"
                  min="0"
                  value={Number(cfgForm.logisticsPlatformFeeFlat ?? 0)}
                  onChange={(e) => setCfgForm({ ...cfgForm, logisticsPlatformFeeFlat: Number(e.target.value) })}
                  className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 font-mono text-sm"
                />
              </label>
              <label className="block text-xs">
                <span className="font-medium text-[#142119]">Percentage of Delivery Fee (%)</span>
                <input
                  type="number"
                  min="0"
                  max="30"
                  value={Number(cfgForm.logisticsPlatformFeePct ?? 0)}
                  onChange={(e) => setCfgForm({ ...cfgForm, logisticsPlatformFeePct: Number(e.target.value) })}
                  className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 font-mono text-sm"
                />
              </label>
            </div>
          </div>
          <button
            type="submit"
            disabled={busy === 'cfg'}
            className="rounded-lg bg-[#14532D] px-5 py-2.5 text-xs font-medium text-white hover:bg-[#0F3F22] disabled:opacity-60"
          >
            {busy === 'cfg' ? 'Saving...' : 'Save Configuration'}
          </button>
        </form>
      )}

      {tab === 'tiers' && ov && (
        <div className="grid gap-4 md:grid-cols-3">
          {ov.tiers.map((t) => (
            <div key={String(t.id)} className="rounded-2xl border border-[#E0E5DC] bg-white p-5">
              <h3 className="text-base font-semibold text-[#142119]">{String(t.name)}</h3>
              <p className="mt-1 font-mono text-xl font-semibold text-[#14532D]">
                {formatPHP(Number(t.price || 0))} / {String(t.billingPeriod)}
              </p>
              <p className="mt-2 text-xs text-[#4E5D53]">{String(t.description)}</p>
              <p className="mt-3 text-[11px] font-mono text-[#4E5D53]">
                AI daily limit: {String((t.limits as Record<string, unknown>)?.aiDailyLimit ?? 80)} · Max listings: {String((t.limits as Record<string, unknown>)?.maxListings ?? 25)}
              </p>
            </div>
          ))}
        </div>
      )}

      {tab === 'verifications' && ov && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleMaintenance}
              disabled={busy === 'maint'}
              className="rounded-lg border border-[#14532D] px-3.5 py-2 text-xs font-medium text-[#14532D] hover:bg-[#ECFDF3]"
            >
              Run Expiration &amp; Grace Sweep
            </button>
          </div>
          <div className="rounded-2xl border border-[#E0E5DC] bg-white p-6">
            <h2 className="text-base font-semibold text-[#142119]">Subscriptions ({ov.subscriptions.length})</h2>
            {ov.subscriptions.length === 0 ? (
              <p className="mt-3 text-sm text-[#4E5D53]">No subscription records yet.</p>
            ) : (
              <ul className="mt-4 divide-y divide-[#E0E5DC] text-xs">
                {ov.subscriptions.map((s) => {
                  const id = String(s.id);
                  return (
                    <li key={id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <div>
                        <p className="font-semibold text-[#142119]">{String(s.ownerName)} — {String(s.tierName)}</p>
                        <p className="text-[#4E5D53]">{formatPHP(Number(s.price || 0))} · Status: <span className="capitalize font-medium">{String(s.status).replace(/_/g, ' ')}</span></p>
                      </div>
                      <div className="flex items-center gap-2">
                        {String(s.status) === 'pending_payment' && (
                          <>
                            <input
                              type="text"
                              placeholder="Verified ref #"
                              value={refInputs[id] || ''}
                              onChange={(e) => setRefInputs({ ...refInputs, [id]: e.target.value })}
                              className="w-32 rounded border border-[#E0E5DC] px-2 py-1 text-xs"
                            />
                            <button
                              type="button"
                              disabled={busy === id}
                              onClick={() => handleVerifySub(id)}
                              className="rounded bg-[#14532D] px-3 py-1 text-white"
                            >
                              Verify &amp; Activate
                            </button>
                          </>
                        )}
                        {String(s.status) === 'active' && (
                          <button
                            type="button"
                            disabled={busy === id}
                            onClick={() => handleRefundSub(id)}
                            className="rounded border border-[#9B2C2C] px-3 py-1 text-[#9B2C2C]"
                          >
                            Refund
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}

      {tab === 'promotions' && ov && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-[#E0E5DC] bg-white p-6">
            <h2 className="text-base font-semibold text-[#142119]">Featured Placements ({ov.featuredPlacements.length})</h2>
            <ul className="mt-4 divide-y divide-[#E0E5DC] text-xs">
              {ov.featuredPlacements.map((p) => {
                const id = String(p.id);
                return (
                  <li key={id} className="space-y-2 py-3">
                    <div className="flex justify-between">
                      <span className="font-semibold">{String(p.targetTitle)} ({String(p.type)})</span>
                      <span className="font-mono">{formatPHP(Number(p.price || 0))} · {String(p.status)}</span>
                    </div>
                    {String(p.status) === 'pending_review' && (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder="Payment ref #"
                          value={refInputs[id] || ''}
                          onChange={(e) => setRefInputs({ ...refInputs, [id]: e.target.value })}
                          className="flex-1 rounded border border-[#E0E5DC] px-2 py-1"
                        />
                        <button type="button" onClick={() => handleReviewPlacement(id, 'approve')} className="rounded bg-[#14532D] px-2.5 py-1 text-white">Approve</button>
                        <button type="button" onClick={() => handleReviewPlacement(id, 'reject')} className="rounded border border-[#9B2C2C] px-2.5 py-1 text-[#9B2C2C]">Reject</button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="rounded-2xl border border-[#E0E5DC] bg-white p-6">
            <h2 className="text-base font-semibold text-[#142119]">Sponsored Ad Campaigns ({ov.adCampaigns.length})</h2>
            <ul className="mt-4 divide-y divide-[#E0E5DC] text-xs">
              {ov.adCampaigns.map((a) => {
                const id = String(a.id);
                return (
                  <li key={id} className="space-y-2 py-3">
                    <div className="flex justify-between">
                      <span className="font-semibold">{String(a.title)} — {String(a.businessName)}</span>
                      <span className="font-mono">{formatPHP(Number(a.budget || 0))} · {String(a.status)}</span>
                    </div>
                    <p className="text-[#4E5D53]">Views: {Number(a.impressions || 0)} · Clicks: {Number(a.clicks || 0)}</p>
                    {String(a.status) === 'pending_review' && (
                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder="Payment ref #"
                          value={refInputs[id] || ''}
                          onChange={(e) => setRefInputs({ ...refInputs, [id]: e.target.value })}
                          className="flex-1 rounded border border-[#E0E5DC] px-2 py-1"
                        />
                        <button type="button" onClick={() => handleReviewAd(id, 'approve')} className="rounded bg-[#14532D] px-2.5 py-1 text-white">Approve</button>
                        <button type="button" onClick={() => handleReviewAd(id, 'reject')} className="rounded border border-[#9B2C2C] px-2.5 py-1 text-[#9B2C2C]">Reject</button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}

      {tab === 'ledger' && ov && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-[#E0E5DC] bg-white p-6">
            <h2 className="text-base font-semibold text-[#142119]">Immutable Revenue Ledger ({ov.ledger.length})</h2>
            <ul className="mt-4 divide-y divide-[#E0E5DC] text-xs">
              {ov.ledger.map((e) => (
                <li key={String(e.id)} className="flex justify-between gap-3 py-2.5">
                  <div>
                    <p className="font-semibold capitalize">{String(e.sourceType).replace(/_/g, ' ')}</p>
                    <p className="text-[#4E5D53]">{String(e.note)}</p>
                  </div>
                  <span className={`font-mono font-semibold tabular-nums ${Number(e.amount) < 0 ? 'text-[#9B2C2C]' : 'text-[#14532D]'}`}>
                    {Number(e.amount) < 0 ? '' : '+'}{formatPHP(Number(e.amount || 0))}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-[#E0E5DC] bg-white p-6">
            <h2 className="text-base font-semibold text-[#142119]">Revenue Audit Logs ({ov.auditLogs.length})</h2>
            <ul className="mt-4 divide-y divide-[#E0E5DC] text-xs">
              {ov.auditLogs.map((l) => (
                <li key={String(l.id)} className="py-2.5">
                  <p className="font-semibold text-[#142119]">{String(l.action)}</p>
                  <p className="text-[#4E5D53]">{String(l.note)}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
};
