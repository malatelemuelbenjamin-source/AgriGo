import React, { useEffect, useState } from 'react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import {
  BadgeCheck,
  Building2,
  Megaphone,
  Receipt,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db } from '../lib/firebase';
import { revenueApi } from '../lib/revenueApi';
import { formatPHP, MARINDUQUE_MUNICIPALITIES } from '../lib/constants';
import { EmptyState } from './ui/Primitives';

type FinanceTab = 'overview' | 'subscriptions' | 'featured' | 'ads' | 'ledger';

interface DashboardData {
  entitlements?: {
    tierId: string;
    tierName: string;
    status: string;
    expiresAt: string | null;
    inGracePeriod: boolean;
    limits: Record<string, unknown>;
  };
  config?: {
    commissionRatePct: number;
    logisticsPlatformFeeEnabled: boolean;
    logisticsPlatformFeeFlat: number;
    logisticsPlatformFeePct: number;
    featuredProductPrice: number;
    featuredFarmPrice: number;
    featuredDefaultDays: number;
    adDefaultPrice: number;
    adDefaultDays: number;
  };
  tiers?: Array<{
    id: string;
    name: string;
    description: string;
    price: number;
    billingPeriod: string;
    durationDays: number;
    active: boolean;
    isBaselineFree?: boolean;
    features: string[];
  }>;
  paymentStatus?: {
    onlineGatewayReady: boolean;
    notice: string;
  };
  summary?: {
    grossMarketplaceSales: number;
    completedOrderCount: number;
    commissionDeductions: number;
    riderDeliveryCharges: number;
    refunds: number;
    netSellerProceeds: number;
    subscriptionCharges: number;
    promotionExpenses: number;
  };
  commissions?: Array<Record<string, unknown>>;
  subscriptions?: Array<Record<string, unknown>>;
  featuredPlacements?: Array<Record<string, unknown>>;
  adCampaigns?: Array<Record<string, unknown>>;
  ledger?: Array<Record<string, unknown>>;
}

export const RevenueView: React.FC<{ onSignIn: () => void }> = ({ onSignIn }) => {
  const { firebaseUser, settings } = useAuth();
  const [tab, setTab] = useState<FinanceTab>('overview');
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [sampleOrder, setSampleOrder] = useState(1000);

  // Owned products & farms for featured placement application
  const [myProducts, setMyProducts] = useState<Array<{ id: string; title: string }>>([]);
  const [myFarms, setMyFarms] = useState<Array<{ id: string; farmName: string }>>([]);
  const [featType, setFeatType] = useState<'product' | 'farm'>('product');
  const [featTargetId, setFeatTargetId] = useState('');
  const [featRef, setFeatRef] = useState('');

  // Ad campaign form
  const [adForm, setAdForm] = useState({
    businessName: '',
    title: '',
    description: '',
    category: 'seeds_inputs',
    municipality: 'Boac',
    targetUrl: '',
    paymentReference: '',
  });

  const loadAll = async () => {
    setLoading(true);
    setErr(null);
    try {
      if (!firebaseUser) {
        const pub = await revenueApi.getConfig();
        setData({
          config: pub.config as DashboardData['config'],
          tiers: pub.tiers as DashboardData['tiers'],
          paymentStatus: pub.paymentStatus as DashboardData['paymentStatus'],
        });
        return;
      }
      const dash = (await revenueApi.getFarmerDashboard()) as DashboardData;
      setData(dash);

      const [pSnap, fSnap] = await Promise.all([
        getDocs(query(collection(db, 'products'), where('sellerId', '==', firebaseUser.uid), limit(50))).catch(() => null),
        getDocs(query(collection(db, 'farms'), where('ownerId', '==', firebaseUser.uid), limit(20))).catch(() => null),
      ]);
      const prods = pSnap ? pSnap.docs.map((d) => ({ id: d.id, title: String(d.data().title || d.id) })) : [];
      const farms = fSnap ? fSnap.docs.map((d) => ({ id: d.id, farmName: String(d.data().farmName || d.id) })) : [];
      setMyProducts(prods);
      setMyFarms(farms);
      if (!featTargetId) {
        setFeatTargetId(prods[0]?.id || farms[0]?.id || '');
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Unable to load revenue details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [firebaseUser]);

  const commRate = data?.config?.commissionRatePct ?? settings.commissionRatePct;
  const sampleFee = Number(((sampleOrder * commRate) / 100).toFixed(2));
  const sampleProceeds = Number((sampleOrder - sampleFee).toFixed(2));

  const handleRequestSub = async (tierId: string, tierName: string) => {
    if (!firebaseUser) {
      onSignIn();
      return;
    }
    setBusy(tierId);
    setMsg(null);
    setErr(null);
    try {
      const res = await revenueApi.requestSubscription({
        tierId,
        paymentEvidenceNote: `Requested ${tierName} via AgriGo Farmer Finance Dashboard.`,
        idempotencyKey: `req_${tierId}_${Date.now()}`,
      });
      setMsg(String(res.message || `Request submitted for ${tierName}.`));
      await loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not submit subscription request.');
    } finally {
      setBusy(null);
    }
  };

  const handleCancelSub = async (subId: string) => {
    setBusy(subId);
    setMsg(null);
    setErr(null);
    try {
      await revenueApi.cancelSubscription(subId, 'Cancelled by subscriber from dashboard.');
      setMsg('Subscription cancelled. Your account remains on Free Farmer with no further billing.');
      await loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to cancel subscription.');
    } finally {
      setBusy(null);
    }
  };

  const handleApplyFeatured = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      onSignIn();
      return;
    }
    if (!featTargetId) {
      setErr('Please choose a product or farm to promote.');
      return;
    }
    setBusy('featured');
    setMsg(null);
    setErr(null);
    try {
      await revenueApi.applyFeatured({
        type: featType,
        targetId: featTargetId,
        durationDays: data?.config?.featuredDefaultDays || 30,
        paymentReference: featRef,
        idempotencyKey: `feat_${featTargetId}_${Date.now()}`,
      });
      setFeatRef('');
      setMsg('Featured placement application submitted for admin verification. It will only activate after approval.');
      await loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not submit featured placement.');
    } finally {
      setBusy(null);
    }
  };

  const handleSubmitAd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      onSignIn();
      return;
    }
    setBusy('ad');
    setMsg(null);
    setErr(null);
    try {
      await revenueApi.createAdCampaign({
        ...adForm,
        durationDays: data?.config?.adDefaultDays || 30,
        budget: data?.config?.adDefaultPrice || 0,
      });
      setAdForm({
        businessName: '',
        title: '',
        description: '',
        category: 'seeds_inputs',
        municipality: 'Boac',
        targetUrl: '',
        paymentReference: '',
      });
      setMsg('Sponsored advertisement submitted for admin review. Approved ads are visibly labeled as sponsored.');
      await loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not submit advertisement.');
    } finally {
      setBusy(null);
    }
  };

  const summary = data?.summary;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E0E5DC] pb-5">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-[#142119]">
            Farmer Financial Dashboard &amp; Monetization
          </h1>
          <p className="mt-1 text-sm text-[#4E5D53]">
            Transparent separation between gross sales, platform commissions, rider delivery earnings, refunds, and your net proceeds.
          </p>
        </div>
        <button
          type="button"
          onClick={loadAll}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#E0E5DC] bg-white px-3 py-2 text-xs font-medium text-[#142119] hover:bg-[#F3F4EE] disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Honest Payment Notice */}
      <div className="flex items-start gap-3 rounded-xl border border-[#14532D]/20 bg-[#ECFDF3] p-4 text-xs text-[#14532D]">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
        <div>
          <p className="font-semibold">Payment &amp; Billing Mode: Offline &amp; Admin-Confirmed</p>
          <p className="mt-0.5 leading-relaxed">
            {data?.paymentStatus?.notice ||
              'Cash on Delivery, agreed offline payments, and admin-confirmed billing are active. No live online payment gateway is connected and card details are never stored.'}
          </p>
        </div>
      </div>

      {msg && (
        <div className="rounded-lg border border-[#14532D]/25 bg-[#ECFDF3] px-4 py-2.5 text-sm text-[#14532D]">
          {msg}
        </div>
      )}
      {err && (
        <div className="rounded-lg border border-[#9B2C2C]/25 bg-[#FFF5F5] px-4 py-2.5 text-sm text-[#9B2C2C]">
          {err}
        </div>
      )}

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-2 border-b border-[#E0E5DC] pb-3">
        {[
          { id: 'overview' as FinanceTab, label: 'Earnings Overview', icon: Wallet },
          { id: 'subscriptions' as FinanceTab, label: 'Subscriptions', icon: Sparkles },
          { id: 'featured' as FinanceTab, label: 'Featured Promotions', icon: TrendingUp },
          { id: 'ads' as FinanceTab, label: 'Sponsored Ads', icon: Megaphone },
          { id: 'ledger' as FinanceTab, label: 'Ledger & History', icon: Receipt },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
              tab === item.id
                ? 'bg-[#14532D] text-white'
                : 'border border-[#E0E5DC] bg-white text-[#4E5D53] hover:bg-[#F3F4EE]'
            }`}
          >
            <item.icon className="h-3.5 w-3.5" />
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="space-y-6">
          {!firebaseUser ? (
            <EmptyState
              title="Sign in to view your authoritative earnings breakdown"
              description="Seller sales, commissions, refunds, net proceeds, and subscription status are strictly private to your account."
              actionLabel="Sign in"
              onAction={onSignIn}
            />
          ) : (
            <>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { label: 'Gross Marketplace Sales', value: formatPHP(summary?.grossMarketplaceSales ?? 0), sub: `${summary?.completedOrderCount ?? 0} completed orders` },
                  { label: `Platform Commission (${commRate}%)`, value: `- ${formatPHP(summary?.commissionDeductions ?? 0)}`, sub: 'Deducted once per completed order' },
                  { label: 'Refunds & Adjustments', value: `- ${formatPHP(summary?.refunds ?? 0)}`, sub: 'Verified refund records' },
                  { label: 'Net Seller Proceeds', value: formatPHP(summary?.netSellerProceeds ?? 0), sub: 'Excludes rider delivery fees' },
                ].map((card) => (
                  <div key={card.label} className="rounded-xl border border-[#E0E5DC] bg-white p-5">
                    <p className="text-xs font-medium text-[#4E5D53]">{card.label}</p>
                    <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#142119]">
                      {card.value}
                    </p>
                    <p className="mt-1 text-[11px] text-[#4E5D53]">{card.sub}</p>
                  </div>
                ))}
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-[#E0E5DC] bg-white p-5">
                  <p className="text-xs font-medium text-[#4E5D53]">Rider Delivery Charges (Separate)</p>
                  <p className="mt-2 font-mono text-xl font-semibold tabular-nums text-[#142119]">
                    {formatPHP(summary?.riderDeliveryCharges ?? 0)}
                  </p>
                  <p className="mt-1 text-[11px] text-[#4E5D53]">Kept separate from farmer proceeds &amp; platform commission.</p>
                </div>
                <div className="rounded-xl border border-[#E0E5DC] bg-white p-5">
                  <p className="text-xs font-medium text-[#4E5D53]">Subscription Charges</p>
                  <p className="mt-2 font-mono text-xl font-semibold tabular-nums text-[#142119]">
                    {formatPHP(summary?.subscriptionCharges ?? 0)}
                  </p>
                  <p className="mt-1 text-[11px] text-[#4E5D53]">
                    Current Tier: <span className="font-semibold text-[#14532D]">{data?.entitlements?.tierName || 'Free Farmer'}</span>
                  </p>
                </div>
                <div className="rounded-xl border border-[#E0E5DC] bg-white p-5">
                  <p className="text-xs font-medium text-[#4E5D53]">Promotion &amp; Ad Expenses</p>
                  <p className="mt-2 font-mono text-xl font-semibold tabular-nums text-[#142119]">
                    {formatPHP(summary?.promotionExpenses ?? 0)}
                  </p>
                  <p className="mt-1 text-[11px] text-[#4E5D53]">Verified featured listings &amp; approved ad campaigns.</p>
                </div>
              </div>
            </>
          )}

          {/* Commission Estimator */}
          <div className="grid gap-6 rounded-2xl border border-[#E0E5DC] bg-white p-6 md:grid-cols-12">
            <div className="md:col-span-6">
              <h2 className="text-lg font-semibold text-[#142119]">Commission breakdown calculator</h2>
              <p className="mt-1 text-xs text-[#4E5D53]">
                Preview how AgriGo separates product sales, configured commission ({commRate}%), and seller net proceeds.
              </p>
              <label className="mt-4 block">
                <span className="text-xs font-medium text-[#142119]">Example completed order subtotal (₱)</span>
                <input
                  type="number"
                  min="0"
                  value={sampleOrder}
                  onChange={(e) => setSampleOrder(Math.max(0, Number(e.target.value)))}
                  className="mt-1.5 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 font-mono text-sm tabular-nums"
                />
              </label>
            </div>
            <div className="flex flex-col justify-center space-y-2 border-t border-[#E0E5DC] pt-4 text-sm md:col-span-6 md:border-t-0 md:border-l md:pt-0 md:pl-6">
              <div className="flex justify-between">
                <span className="text-[#4E5D53]">Gross product subtotal</span>
                <span className="font-mono tabular-nums text-[#142119]">{formatPHP(sampleOrder)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#4E5D53]">Platform commission ({commRate}%)</span>
                <span className="font-mono tabular-nums text-[#B45309]">- {formatPHP(sampleFee)}</span>
              </div>
              <div className="flex justify-between border-t border-[#E0E5DC] pt-2 font-semibold">
                <span className="text-[#142119]">Farmer net proceeds</span>
                <span className="font-mono tabular-nums text-[#14532D]">{formatPHP(sampleProceeds)}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'subscriptions' && (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-3">
            {(data?.tiers ?? []).map((tier) => {
              const isCurrent = data?.entitlements?.tierId === tier.id;
              return (
                <div
                  key={tier.id}
                  className={`flex flex-col rounded-2xl border p-5 ${
                    isCurrent ? 'border-[#14532D] bg-[#ECFDF3]/40' : 'border-[#E0E5DC] bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-lg font-semibold text-[#142119]">{tier.name}</h3>
                    {isCurrent && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-[#14532D] px-2 py-0.5 text-[11px] font-medium text-white">
                        <BadgeCheck className="h-3 w-3" /> Active
                      </span>
                    )}
                  </div>
                  <p className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#14532D]">
                    {tier.price === 0 ? (tier.isBaselineFree ? 'FREE' : 'Pending Admin Price') : formatPHP(tier.price)}
                    {tier.price > 0 && <span className="text-xs font-normal text-[#4E5D53]"> / {tier.billingPeriod}</span>}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-[#4E5D53]">{tier.description}</p>
                  <ul className="mt-4 flex-1 space-y-1.5 text-xs text-[#142119]">
                    {tier.features.map((f) => (
                      <li key={f} className="flex items-start gap-2">
                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#14532D]" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                  {!tier.isBaselineFree && tier.active && !isCurrent && (
                    <button
                      type="button"
                      disabled={busy === tier.id}
                      onClick={() => handleRequestSub(tier.id, tier.name)}
                      className="mt-5 rounded-lg bg-[#14532D] py-2 text-xs font-medium text-white hover:bg-[#0F3F22] disabled:opacity-60"
                    >
                      {busy === tier.id ? 'Submitting...' : 'Request Offline Activation'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {firebaseUser && (data?.subscriptions?.length ?? 0) > 0 && (
            <div className="rounded-2xl border border-[#E0E5DC] bg-white p-5">
              <h2 className="text-base font-semibold text-[#142119]">My Subscription Records</h2>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E0E5DC] text-[#4E5D53]">
                    <tr>
                      <th className="py-2 pr-3 font-medium">Tier</th>
                      <th className="py-2 pr-3 font-medium">Price</th>
                      <th className="py-2 pr-3 font-medium">Status</th>
                      <th className="py-2 pr-3 font-medium">Expires</th>
                      <th className="py-2 text-right font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E0E5DC]">
                    {(data?.subscriptions ?? []).map((s) => (
                      <tr key={String(s.id)}>
                        <td className="py-2.5 pr-3 font-medium text-[#142119]">{String(s.tierName)}</td>
                        <td className="py-2.5 pr-3 font-mono tabular-nums">{formatPHP(Number(s.price || 0))}</td>
                        <td className="py-2.5 pr-3 capitalize">{String(s.status).replace(/_/g, ' ')}</td>
                        <td className="py-2.5 pr-3 font-mono">{s.expiresAt ? String(s.expiresAt).slice(0, 10) : '—'}</td>
                        <td className="py-2.5 text-right">
                          {['pending_payment', 'active', 'grace_period'].includes(String(s.status)) && (
                            <button
                              type="button"
                              disabled={busy === String(s.id)}
                              onClick={() => handleCancelSub(String(s.id))}
                              className="text-[#9B2C2C] hover:underline disabled:opacity-60"
                            >
                              Cancel
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'featured' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form onSubmit={handleApplyFeatured} className="space-y-4 rounded-2xl border border-[#E0E5DC] bg-white p-6 lg:col-span-5">
            <div className="flex items-center gap-2">
              <Building2 className="h-5 w-5 text-[#14532D]" />
              <h2 className="text-base font-semibold text-[#142119]">Apply for Featured Placement</h2>
            </div>
            <p className="text-xs text-[#4E5D53]">
              Sponsored placements activate only after admin review and payment confirmation. All featured items are clearly labeled &ldquo;Sponsored&rdquo;.
            </p>
            <div className="flex gap-2">
              {(['product', 'farm'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setFeatType(t);
                    setFeatTargetId(t === 'product' ? myProducts[0]?.id || '' : myFarms[0]?.id || '');
                  }}
                  className={`flex-1 rounded-lg border py-2 text-xs font-medium capitalize ${
                    featType === t ? 'border-[#14532D] bg-[#ECFDF3] text-[#14532D]' : 'border-[#E0E5DC] text-[#4E5D53]'
                  }`}
                >
                  Featured {t}
                </button>
              ))}
            </div>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Select {featType}</span>
              <select
                value={featTargetId}
                onChange={(e) => setFeatTargetId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              >
                <option value="">Choose...</option>
                {featType === 'product'
                  ? myProducts.map((p) => (
                      <option key={p.id} value={p.id}>{p.title}</option>
                    ))
                  : myFarms.map((f) => (
                      <option key={f.id} value={f.id}>{f.farmName}</option>
                    ))}
              </select>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-[#142119]">Offline payment reference (optional)</span>
              <input
                type="text"
                value={featRef}
                onChange={(e) => setFeatRef(e.target.value)}
                placeholder="e.g., GCash / bank ref no."
                className="mt-1 w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
              />
            </label>
            <p className="text-xs text-[#4E5D53]">
              Configured fee:{' '}
              <span className="font-mono font-semibold text-[#142119]">
                {formatPHP(
                  featType === 'farm'
                    ? data?.config?.featuredFarmPrice ?? 0
                    : data?.config?.featuredProductPrice ?? 0
                )}
              </span>{' '}
              for {data?.config?.featuredDefaultDays ?? 30} days.
            </p>
            <button
              type="submit"
              disabled={busy === 'featured' || !firebaseUser}
              className="w-full rounded-lg bg-[#14532D] py-2.5 text-xs font-medium text-white hover:bg-[#0F3F22] disabled:opacity-60"
            >
              {busy === 'featured' ? 'Submitting...' : 'Submit for Admin Approval'}
            </button>
          </form>

          <div className="rounded-2xl border border-[#E0E5DC] bg-white p-6 lg:col-span-7">
            <h2 className="text-base font-semibold text-[#142119]">My Promotion History</h2>
            {(data?.featuredPlacements?.length ?? 0) === 0 ? (
              <p className="mt-3 text-sm text-[#4E5D53]">No featured placement requests submitted yet.</p>
            ) : (
              <ul className="mt-4 divide-y divide-[#E0E5DC] text-xs">
                {(data?.featuredPlacements ?? []).map((p) => (
                  <li key={String(p.id)} className="flex items-center justify-between gap-3 py-3">
                    <div>
                      <p className="font-semibold text-[#142119]">{String(p.targetTitle)}</p>
                      <p className="text-[#4E5D53] capitalize">{String(p.type)} · {String(p.durationDays)} days</p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono tabular-nums">{formatPHP(Number(p.price || 0))}</p>
                      <p className="capitalize text-[#14532D]">{String(p.status).replace(/_/g, ' ')}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {tab === 'ads' && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form onSubmit={handleSubmitAd} className="space-y-3.5 rounded-2xl border border-[#E0E5DC] bg-white p-6 lg:col-span-5">
            <h2 className="text-base font-semibold text-[#142119]">Submit Sponsored Advertisement</h2>
            <p className="text-xs text-[#4E5D53]">
              Reviewed by admins to prevent misleading claims. All active ads carry a visible &ldquo;Sponsored Advertisement&rdquo; label.
            </p>
            <input
              type="text"
              required
              placeholder="Business / Cooperative name"
              value={adForm.businessName}
              onChange={(e) => setAdForm({ ...adForm, businessName: e.target.value })}
              className="w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
            />
            <input
              type="text"
              required
              placeholder="Campaign headline"
              value={adForm.title}
              onChange={(e) => setAdForm({ ...adForm, title: e.target.value })}
              className="w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
            />
            <textarea
              required
              rows={3}
              placeholder="Factual description of seeds, tools, or agricultural service..."
              value={adForm.description}
              onChange={(e) => setAdForm({ ...adForm, description: e.target.value })}
              className="w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={adForm.category}
                onChange={(e) => setAdForm({ ...adForm, category: e.target.value })}
                className="rounded-lg border border-[#E0E5DC] px-2.5 py-2 text-xs"
              >
                <option value="seeds_inputs">Seeds &amp; Inputs</option>
                <option value="equipment_tools">Equipment &amp; Tools</option>
                <option value="training_events">Training &amp; Events</option>
                <option value="cooperative_services">Cooperative Services</option>
                <option value="agritech">AgriTech</option>
                <option value="local_business">Local Business</option>
              </select>
              <select
                value={adForm.municipality}
                onChange={(e) => setAdForm({ ...adForm, municipality: e.target.value })}
                className="rounded-lg border border-[#E0E5DC] px-2.5 py-2 text-xs"
              >
                <option value="All Marinduque">All Marinduque</option>
                {MARINDUQUE_MUNICIPALITIES.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </select>
            </div>
            <input
              type="text"
              placeholder="Target link (optional https:// or /marketplace)"
              value={adForm.targetUrl}
              onChange={(e) => setAdForm({ ...adForm, targetUrl: e.target.value })}
              className="w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Offline payment reference (optional)"
              value={adForm.paymentReference}
              onChange={(e) => setAdForm({ ...adForm, paymentReference: e.target.value })}
              className="w-full rounded-lg border border-[#E0E5DC] px-3 py-2 text-sm"
            />
            <button
              type="submit"
              disabled={busy === 'ad' || !firebaseUser}
              className="w-full rounded-lg bg-[#14532D] py-2.5 text-xs font-medium text-white hover:bg-[#0F3F22] disabled:opacity-60"
            >
              {busy === 'ad' ? 'Submitting...' : 'Submit Ad for Review'}
            </button>
          </form>

          <div className="rounded-2xl border border-[#E0E5DC] bg-white p-6 lg:col-span-7">
            <h2 className="text-base font-semibold text-[#142119]">My Ad Campaigns</h2>
            {(data?.adCampaigns?.length ?? 0) === 0 ? (
              <p className="mt-3 text-sm text-[#4E5D53]">No sponsored ad campaigns submitted yet.</p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E0E5DC] text-[#4E5D53]">
                    <tr>
                      <th className="py-2 pr-3 font-medium">Campaign</th>
                      <th className="py-2 pr-3 text-right font-medium">Budget</th>
                      <th className="py-2 pr-3 text-right font-medium">Views / Clicks</th>
                      <th className="py-2 text-right font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E0E5DC]">
                    {(data?.adCampaigns ?? []).map((a) => (
                      <tr key={String(a.id)}>
                        <td className="py-2.5 pr-3">
                          <p className="font-semibold text-[#142119]">{String(a.title)}</p>
                          <p className="text-[#4E5D53]">{String(a.businessName)}</p>
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums">{formatPHP(Number(a.budget || 0))}</td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                          {Number(a.impressions || 0)} / {Number(a.clicks || 0)}
                        </td>
                        <td className="py-2.5 text-right capitalize text-[#14532D]">
                          {String(a.status).replace(/_/g, ' ')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'ledger' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-[#E0E5DC] bg-white p-6">
            <h2 className="text-base font-semibold text-[#142119]">Commission Statements ({data?.commissions?.length ?? 0})</h2>
            {(data?.commissions?.length ?? 0) === 0 ? (
              <p className="mt-3 text-sm text-[#4E5D53]">No completed order commissions recorded yet.</p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E0E5DC] text-[#4E5D53]">
                    <tr>
                      <th className="py-2 pr-2 font-medium">Order</th>
                      <th className="py-2 pr-2 text-right font-medium">Gross</th>
                      <th className="py-2 pr-2 text-right font-medium">Fee</th>
                      <th className="py-2 text-right font-medium">Net</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E0E5DC]">
                    {(data?.commissions ?? []).map((c) => (
                      <tr key={String(c.id)}>
                        <td className="py-2 pr-2 font-mono">{String(c.orderCode)}</td>
                        <td className="py-2 pr-2 text-right font-mono tabular-nums">{formatPHP(Number(c.grossAmount || 0))}</td>
                        <td className="py-2 pr-2 text-right font-mono tabular-nums text-[#B45309]">{formatPHP(Number(c.commissionAmount || 0))}</td>
                        <td className="py-2 text-right font-mono tabular-nums text-[#14532D]">{formatPHP(Number(c.farmerProceeds || 0))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[#E0E5DC] bg-white p-6">
            <h2 className="text-base font-semibold text-[#142119]">Immutable Revenue Ledger ({data?.ledger?.length ?? 0})</h2>
            {(data?.ledger?.length ?? 0) === 0 ? (
              <p className="mt-3 text-sm text-[#4E5D53]">No ledger entries linked to your account yet.</p>
            ) : (
              <ul className="mt-4 divide-y divide-[#E0E5DC] text-xs">
                {(data?.ledger ?? []).map((e) => (
                  <li key={String(e.id)} className="flex items-start justify-between gap-3 py-2.5">
                    <div>
                      <p className="font-medium capitalize text-[#142119]">{String(e.sourceType).replace(/_/g, ' ')}</p>
                      <p className="text-[#4E5D53]">{String(e.note)}</p>
                    </div>
                    <span className={`font-mono font-semibold tabular-nums ${Number(e.amount) < 0 ? 'text-[#9B2C2C]' : 'text-[#14532D]'}`}>
                      {Number(e.amount) < 0 ? '' : '+'}{formatPHP(Number(e.amount || 0))}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
