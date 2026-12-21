import React, { useEffect, useMemo, useState } from 'react';
import { collection, doc, getDoc, getDocs, limit, query, where } from 'firebase/firestore';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowRight,
  Bot,
  Camera,
  CheckCircle2,
  Circle,
  ExternalLink,
  Package,
  Plus,
  Sprout,
  Store,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db } from '../lib/firebase';
import {
  formatDate,
  formatPHP,
  getProfileCompletionDetails,
  normalizeVerificationStatus,
  ORDER_STATUS_LABEL,
  VERIFICATION_STATUS_META,
} from '../lib/constants';
import type {
  AppView,
  FarmerVerification,
  FarmPlan,
  Order,
  Product,
  ProfileSection,
} from '../lib/types';
import { EmptyState, ResilientImage, VerificationText } from './ui/Primitives';

export const DashboardView: React.FC<{
  onNavigate: (view: AppView, section?: ProfileSection) => void;
  onViewPublicProfile?: (uid: string) => void;
  onViewStorefront?: (uid: string) => void;
  onSignIn: () => void;
}> = ({ onNavigate, onViewPublicProfile, onViewStorefront, onSignIn }) => {
  const { firebaseUser, publicProfile, privateProfile, settings } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [sellerOrders, setSellerOrders] = useState<Order[]>([]);
  const [buyerOrders, setBuyerOrders] = useState<Order[]>([]);
  const [farmPlans, setFarmPlans] = useState<FarmPlan[]>([]);
  const [verificationDoc, setVerificationDoc] = useState<FarmerVerification | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!firebaseUser) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const uid = firebaseUser.uid;
    Promise.all([
      getDocs(query(collection(db, 'products'), where('sellerId', '==', uid), limit(100))).catch(() => null),
      getDocs(query(collection(db, 'orders'), where('sellerId', '==', uid), limit(100))).catch(() => null),
      getDocs(query(collection(db, 'orders'), where('buyerId', '==', uid), limit(100))).catch(() => null),
      getDocs(query(collection(db, 'farmPlans'), where('ownerId', '==', uid), limit(50))).catch(() => null),
      getDoc(doc(db, 'farmerVerifications', `ver_${uid}`)).catch(() => null),
    ])
      .then(([pSnap, sSnap, bSnap, fSnap, vSnap]) => {
        if (pSnap) setProducts(pSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) })));
        if (sSnap) setSellerOrders(sSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) })));
        if (bSnap) setBuyerOrders(bSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) })));
        if (fSnap) setFarmPlans(fSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FarmPlan, 'id'>) })));
        if (vSnap && vSnap.exists()) {
          setVerificationDoc({
            id: vSnap.id,
            ...(vSnap.data() as Omit<FarmerVerification, 'id'>),
          });
        }
      })
      .catch((err) => console.error('Dashboard load error:', err))
      .finally(() => setLoading(false));
  }, [firebaseUser]);

  const completion = useMemo(() => {
    if (!publicProfile) return { percent: 0, checklist: [] };
    return getProfileCompletionDetails(publicProfile);
  }, [publicProfile]);

  const metrics = useMemo(() => {
    const publishedListings = products.filter(
      (p) => p.status === 'active' || p.status === 'sold_out'
    ).length;
    const activeListings = products.filter((p) => p.status === 'active').length;
    const draftListings = products.filter((p) => p.status === 'draft').length;
    const archivedListings = products.filter((p) => p.status === 'archived').length;
    const confirmedStockUnits = products
      .filter((p) => p.status === 'active' && p.harvestStatus === 'available_now')
      .reduce((acc, p) => acc + (p.availableQty || 0), 0);
    const estimatedUpcomingUnits = products
      .filter((p) => p.status === 'active' && p.harvestStatus !== 'available_now')
      .reduce((acc, p) => acc + (p.availableQty || 0), 0);
    const upcomingHarvestListings = products.filter(
      (p) => p.status !== 'archived' && p.harvestStatus !== 'available_now'
    ).length;
    const upcomingHarvests =
      upcomingHarvestListings + farmPlans.filter((f) => f.status !== 'harvested').length;
    const completedSeller = sellerOrders.filter((o) => o.status === 'completed');
    const totalSales = completedSeller.reduce((acc, o) => acc + (o.subtotal || 0), 0);
    const estimatedEarnings = completedSeller.reduce(
      (acc, o) => acc + (o.farmerProceeds ?? o.subtotal * (1 - settings.commissionRatePct / 100)),
      0
    );
    return {
      totalProducts: products.length,
      publishedListings,
      activeListings,
      draftListings,
      archivedListings,
      confirmedStockUnits,
      estimatedUpcomingUnits,
      upcomingHarvestListings,
      upcomingHarvests,
      completedOrders: completedSeller.length,
      totalSales,
      estimatedEarnings,
    };
  }, [products, sellerOrders, farmPlans, settings.commissionRatePct]);

  const chartData = useMemo(() => {
    const map = new Map<string, { label: string; sales: number; earnings: number }>();
    sellerOrders
      .filter((o) => o.status === 'completed')
      .forEach((o) => {
        const dt = o.createdAt?.toDate?.();
        const key = dt
          ? dt.toLocaleDateString('en-PH', { month: 'short', year: '2-digit' })
          : 'Recent';
        const cur = map.get(key) || { label: key, sales: 0, earnings: 0 };
        cur.sales += o.subtotal || 0;
        cur.earnings +=
          o.farmerProceeds ?? (o.subtotal || 0) * (1 - settings.commissionRatePct / 100);
        map.set(key, cur);
      });
    return Array.from(map.values());
  }, [sellerOrders, settings.commissionRatePct]);

  if (!firebaseUser || !publicProfile) {
    return (
      <EmptyState
        title="Sign in to view your AgriGo dashboard"
        description="Track your real product listings, orders, upcoming harvests, farm profile, and earnings with live database records."
        actionLabel="Sign in with Google"
        onAction={onSignIn}
      />
    );
  }

  const normalizedVerStatus = normalizeVerificationStatus(
    verificationDoc?.applicationStatus || publicProfile.verificationStatus
  );
  const missingItems = completion.checklist.filter((c) => !c.done);

  return (
    <div className="space-y-8">
      {/* Welcome Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#E0E5DC] pb-5 sm:flex-row sm:items-center">
        <div className="flex items-center gap-4">
          <div className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl border border-[#E0E5DC] bg-[#ECFDF3]">
            <ResilientImage
              mediaId={publicProfile.avatarMediaId}
              alt={publicProfile.displayName}
              aspectClass="h-14 w-14"
            />
          </div>
          <div>
            <p className="text-xs text-[#4E5D53]">
              {publicProfile.farmName || 'Digital Farm'} ·{' '}
              {[publicProfile.barangay, publicProfile.municipality].filter(Boolean).join(', ') ||
                'Marinduque'}
            </p>
            <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-[#142119] sm:text-3xl">
              Welcome back, {publicProfile.displayName.split(' ')[0]}
            </h1>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <VerificationText status={normalizedVerStatus} />
          {onViewPublicProfile && (
            <button
              type="button"
              onClick={() => onViewPublicProfile(firebaseUser.uid)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E0E5DC] bg-white px-3.5 py-2 text-xs font-medium text-[#142119] hover:bg-[#FAFAF5] whitespace-nowrap"
            >
              <ExternalLink className="h-3.5 w-3.5 text-[#14532D]" />
              View Public Profile
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('marketplace')}
            className="rounded-lg bg-[#14532D] px-4 py-2 text-xs font-medium text-white hover:bg-[#0F3F22] whitespace-nowrap"
          >
            Open Marketplace
          </button>
        </div>
      </div>

      {/* Profile Completion + Farm Overview + Account Status */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#E0E5DC] bg-white p-6 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-[#142119]">Profile Completion</h2>
            <span className="font-mono text-lg font-semibold text-[#14532D] tabular-nums">
              {completion.percent}%
            </span>
          </div>
          <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#E6ECE2]">
            <div
              className="agrigo-progress-fill h-full rounded-full bg-gradient-to-r from-[#14532D] to-[#22C55E] transition-all duration-500"
              style={{ width: `${completion.percent}%` }}
            />
          </div>
          <p className="mt-2 text-xs text-[#4E5D53]">
            {missingItems.length === 0
              ? 'Your profile checklist is complete.'
              : `${missingItems.length} item${missingItems.length > 1 ? 's' : ''} left to complete your farm identity:`}
          </p>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2">
            {completion.checklist.slice(0, 8).map((item) => (
              <li key={item.key}>
                <button
                  type="button"
                  onClick={() => onNavigate('profile', item.section)}
                  className="flex items-center gap-2 text-left text-xs text-[#4E5D53] hover:text-[#14532D]"
                >
                  {item.done ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#14532D]" />
                  ) : (
                    <Circle className="h-3.5 w-3.5 shrink-0 text-[#A3B0A5]" />
                  )}
                  <span className={item.done ? 'line-through opacity-75' : 'font-medium text-[#142119]'}>
                    {item.label}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-[#E0E5DC] bg-white p-6 lg:col-span-4">
          <div className="flex items-center gap-2">
            <Sprout className="h-4 w-4 text-[#14532D]" />
            <h2 className="text-base font-semibold text-[#142119]">Farm Overview</h2>
          </div>
          <dl className="mt-4 divide-y divide-[#E0E5DC] text-xs">
            <div className="flex justify-between py-2">
              <dt className="text-[#4E5D53]">Farm name</dt>
              <dd className="font-medium text-[#142119] truncate max-w-[170px]">
                {publicProfile.farmName || 'Not set yet'}
              </dd>
            </div>
            <div className="flex justify-between py-2">
              <dt className="text-[#4E5D53]">Farm size</dt>
              <dd className="font-mono font-medium text-[#142119] tabular-nums">
                {publicProfile.farmSizeHa && publicProfile.farmSizeHa > 0
                  ? `${publicProfile.farmSizeHa} ha`
                  : '—'}
              </dd>
            </div>
            <div className="flex justify-between py-2">
              <dt className="text-[#4E5D53]">Primary crops</dt>
              <dd className="font-medium text-[#142119] truncate max-w-[170px]">
                {publicProfile.primaryCrops?.length
                  ? publicProfile.primaryCrops.slice(0, 3).join(', ')
                  : 'Not added'}
              </dd>
            </div>
            <div className="flex justify-between py-2">
              <dt className="text-[#4E5D53]">Gallery photos</dt>
              <dd className="font-mono font-medium text-[#142119] tabular-nums">
                {publicProfile.farmGalleryIds?.length || 0} / 12
              </dd>
            </div>
          </dl>
        </div>

        <div className="rounded-2xl border border-[#E0E5DC] bg-white p-6 lg:col-span-3">
          <div className="flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-[#14532D]" />
            <h2 className="text-base font-semibold text-[#142119]">Account Status</h2>
          </div>
          <dl className="mt-4 divide-y divide-[#E0E5DC] text-xs">
            <div className="flex justify-between py-2">
              <dt className="text-[#4E5D53]">Status</dt>
              <dd className="font-medium capitalize text-[#14532D]">
                {privateProfile?.accountStatus || 'active'}
              </dd>
            </div>
            <div className="flex justify-between py-2">
              <dt className="text-[#4E5D53]">Verification</dt>
              <dd className="font-medium text-[#142119]">
                {VERIFICATION_STATUS_META[normalizedVerStatus].label}
              </dd>
            </div>
            <div className="flex justify-between py-2">
              <dt className="text-[#4E5D53]">Joined</dt>
              <dd className="text-[#142119]">{formatDate(publicProfile.createdAt)}</dd>
            </div>
          </dl>
          <button
            type="button"
            onClick={() => onNavigate('profile', 'verification')}
            className="mt-4 w-full rounded-lg border border-[#E0E5DC] py-2 text-xs font-medium text-[#14532D] hover:bg-[#ECFDF3]"
          >
            {normalizedVerStatus === 'verified' ? 'View Verification' : 'Manage Verification'}
          </button>
        </div>
      </div>

      {/* Live KPI Cards */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="agrigo-skeleton h-28 rounded-xl border border-[#E0E5DC]" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="agrigo-card-lift agrigo-enter rounded-xl border border-[#E0E5DC] bg-white p-5 hover:border-[#14532D]/35" style={{ animationDelay: '0ms' }}>
            <p className="text-xs text-[#4E5D53]">Total / Active listings</p>
            <p className="mt-2 font-mono text-2xl font-semibold text-[#142119] tabular-nums">
              {metrics.totalProducts} / {metrics.activeListings}
            </p>
            <p className="mt-1 text-xs text-[#4E5D53]">Upcoming harvests: {metrics.upcomingHarvests}</p>
          </div>
          <div className="agrigo-card-lift agrigo-enter rounded-xl border border-[#E0E5DC] bg-white p-5 hover:border-[#14532D]/35" style={{ animationDelay: '70ms' }}>
            <p className="text-xs text-[#4E5D53]">Completed sales orders</p>
            <p className="mt-2 font-mono text-2xl font-semibold text-[#142119] tabular-nums">
              {metrics.completedOrders}
            </p>
            <p className="mt-1 text-xs text-[#4E5D53]">Buyer orders placed: {buyerOrders.length}</p>
          </div>
          <div className="agrigo-card-lift agrigo-enter rounded-xl border border-[#E0E5DC] bg-white p-5 hover:border-[#14532D]/35" style={{ animationDelay: '140ms' }}>
            <p className="text-xs text-[#4E5D53]">Gross completed sales</p>
            <p className="mt-2 font-mono text-2xl font-semibold text-[#142119] tabular-nums">
              {formatPHP(metrics.totalSales)}
            </p>
            <p className="mt-1 text-xs text-[#4E5D53]">
              Est. net after {settings.commissionRatePct}% fee: {formatPHP(metrics.estimatedEarnings)}
            </p>
          </div>
          <div className="agrigo-card-lift agrigo-enter rounded-xl border border-[#E0E5DC] bg-white p-5 hover:border-[#14532D]/35" style={{ animationDelay: '210ms' }}>
            <p className="text-xs text-[#4E5D53]">Active crop plans</p>
            <p className="mt-2 font-mono text-2xl font-semibold text-[#142119] tabular-nums">
              {farmPlans.length}
            </p>
            <button
              type="button"
              onClick={() => onNavigate('farm_manager')}
              className="mt-1 text-xs font-medium text-[#14532D] hover:underline"
            >
              Open planner
            </button>
          </div>
        </div>
      )}

      {/* Product Management Summary */}
      <div className="rounded-2xl border border-[#E0E5DC] bg-white p-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold text-[#142119]">
              <Package className="h-4 w-4 text-[#14532D]" />
              Product Management Summary
            </h2>
            <p className="mt-0.5 text-xs text-[#4E5D53]">
              Live listing counts from your farm catalog. Confirmed stock is separated from estimated upcoming harvest quantities.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {onViewStorefront && (
              <button
                type="button"
                onClick={() => onViewStorefront(firebaseUser.uid)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E0E5DC] bg-white px-3.5 py-2 text-xs font-medium text-[#142119] hover:bg-[#FAFAF5] whitespace-nowrap"
              >
                <Store className="h-3.5 w-3.5 text-[#14532D]" />
                View Storefront
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('my_products')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#0F3F22] whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Manage Products
            </button>
          </div>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="rounded-xl bg-[#FAFAF5] p-4">
            <p className="text-[11px] text-[#4E5D53]">Published</p>
            <p className="mt-1 font-mono text-xl font-semibold text-[#142119] tabular-nums">
              {metrics.publishedListings}
            </p>
          </div>
          <div className="rounded-xl bg-[#ECFDF3] p-4">
            <p className="text-[11px] text-[#14532D]">Active</p>
            <p className="mt-1 font-mono text-xl font-semibold text-[#14532D] tabular-nums">
              {metrics.activeListings}
            </p>
          </div>
          <div className="rounded-xl bg-[#FAFAF5] p-4">
            <p className="text-[11px] text-[#4E5D53]">Draft</p>
            <p className="mt-1 font-mono text-xl font-semibold text-[#142119] tabular-nums">
              {metrics.draftListings}
            </p>
          </div>
          <div className="rounded-xl bg-[#FAFAF5] p-4">
            <p className="text-[11px] text-[#4E5D53]">Archived</p>
            <p className="mt-1 font-mono text-xl font-semibold text-[#4E5D53] tabular-nums">
              {metrics.archivedListings}
            </p>
          </div>
          <div className="rounded-xl border border-[#BBF7D0] bg-white p-4">
            <p className="text-[11px] text-[#14532D]">Confirmed Stock</p>
            <p className="mt-1 font-mono text-xl font-semibold text-[#14532D] tabular-nums">
              {metrics.confirmedStockUnits}
            </p>
            <p className="mt-0.5 text-[10px] text-[#4E5D53]">Units available now</p>
          </div>
          <div className="rounded-xl border border-[#FDE047] bg-[#FEFCE8] p-4">
            <p className="text-[11px] text-[#422006]">Upcoming Harvest</p>
            <p className="mt-1 font-mono text-xl font-semibold text-[#422006] tabular-nums">
              {metrics.upcomingHarvestListings}
            </p>
            <p className="mt-0.5 text-[10px] text-[#713F12]">
              Est. {metrics.estimatedUpcomingUnits} units
            </p>
          </div>
        </div>
      </div>

      {/* Real Sales Chart + Quick Actions */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#E0E5DC] bg-white p-6 lg:col-span-8">
          <h2 className="text-lg font-semibold text-[#142119]">Completed sales &amp; net proceeds</h2>
          <p className="mt-1 text-xs text-[#4E5D53]">
            Derived strictly from confirmed completed orders in Firestore. No simulated data.
          </p>
          {chartData.length === 0 ? (
            <div className="mt-6 rounded-xl bg-[#FAFAF5] px-6 py-10 text-center text-sm text-[#4E5D53]">
              No completed sales yet. Complete your farm profile and list a product to start
              tracking real sales here.
            </div>
          ) : (
            <div className="mt-6 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E0E5DC" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#4E5D53' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#4E5D53' }} />
                  <Tooltip formatter={(val) => formatPHP(Number(val ?? 0))} />
                  <Bar dataKey="sales" name="Gross Sales" fill="#BBF7D0" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="earnings" name="Farmer Proceeds" fill="#14532D" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="space-y-2.5 rounded-2xl border border-[#E0E5DC] bg-white p-6 lg:col-span-4">
          <h2 className="mb-3 text-lg font-semibold text-[#142119]">Quick actions</h2>
          <button
            type="button"
            onClick={() => onNavigate('my_products')}
            className="flex w-full items-center justify-between rounded-lg bg-[#14532D] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#0F3F22]"
          >
            <span className="inline-flex items-center gap-2">
              <Plus className="h-4 w-4" />
              Add New Product
            </span>
            <ArrowRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('my_products')}
            className="flex w-full items-center justify-between rounded-lg border border-[#E0E5DC] px-4 py-2.5 text-sm font-medium text-[#142119] hover:bg-[#FAFAF5]"
          >
            <span>Manage Products</span>
            <ArrowRight className="h-4 w-4 text-[#14532D]" />
          </button>
          {onViewStorefront && (
            <button
              type="button"
              onClick={() => onViewStorefront(firebaseUser.uid)}
              className="flex w-full items-center justify-between rounded-lg border border-[#E0E5DC] px-4 py-2.5 text-sm font-medium text-[#14532D] hover:bg-[#ECFDF3]"
            >
              <span className="inline-flex items-center gap-2">
                <Store className="h-4 w-4" />
                View Storefront
              </span>
              <ExternalLink className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('my_products')}
            className="flex w-full items-center justify-between rounded-lg border border-[#E0E5DC] px-4 py-2.5 text-sm font-medium text-[#142119] hover:bg-[#FAFAF5]"
          >
            <span>Update Harvest Information</span>
            <ArrowRight className="h-4 w-4 text-[#14532D]" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('profile', 'personal')}
            className="flex w-full items-center justify-between rounded-lg border border-[#E0E5DC] px-4 py-2.5 text-sm font-medium text-[#142119] hover:bg-[#FAFAF5]"
          >
            <span>Edit My Profile</span>
            <ArrowRight className="h-4 w-4 text-[#14532D]" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('profile', 'farm')}
            className="flex w-full items-center justify-between rounded-lg border border-[#E0E5DC] px-4 py-2.5 text-sm font-medium text-[#142119] hover:bg-[#FAFAF5]"
          >
            <span>Manage My Farm</span>
            <ArrowRight className="h-4 w-4 text-[#14532D]" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('assistant')}
            className="flex w-full items-center justify-between rounded-lg border border-[#E0E5DC] px-4 py-2.5 text-sm font-medium text-[#142119] hover:bg-[#FAFAF5]"
          >
            <span className="inline-flex items-center gap-2">
              <Bot className="h-4 w-4 text-[#14532D]" />
              AI Agricultural Assistant
            </span>
            <ArrowRight className="h-4 w-4 text-[#14532D]" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('farm_manager')}
            className="flex w-full items-center justify-between rounded-lg border border-[#E0E5DC] px-4 py-2.5 text-sm font-medium text-[#142119] hover:bg-[#FAFAF5]"
          >
            <span className="inline-flex items-center gap-2">
              <Sprout className="h-4 w-4 text-[#14532D]" />
              Farm &amp; Guides
            </span>
            <ArrowRight className="h-4 w-4 text-[#14532D]" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('community')}
            className="flex w-full items-center justify-between rounded-lg border border-[#E0E5DC] px-4 py-2.5 text-sm font-medium text-[#142119] hover:bg-[#FAFAF5]"
          >
            <span className="inline-flex items-center gap-2">
              <Users className="h-4 w-4 text-[#14532D]" />
              Community Hub
            </span>
            <ArrowRight className="h-4 w-4 text-[#14532D]" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('revenue')}
            className="flex w-full items-center justify-between rounded-lg border border-[#E0E5DC] px-4 py-2.5 text-sm font-medium text-[#142119] hover:bg-[#FAFAF5]"
          >
            <span className="inline-flex items-center gap-2">
              <Wallet className="h-4 w-4 text-[#14532D]" />
              Pricing &amp; Fees
            </span>
            <ArrowRight className="h-4 w-4 text-[#14532D]" />
          </button>
          <button
            type="button"
            onClick={() => onNavigate('profile', 'photos')}
            className="flex w-full items-center justify-between rounded-lg border border-[#E0E5DC] px-4 py-2.5 text-sm font-medium text-[#142119] hover:bg-[#FAFAF5]"
          >
            <span className="inline-flex items-center gap-2">
              <Camera className="h-4 w-4 text-[#14532D]" />
              Upload Farm Photos
            </span>
            <ArrowRight className="h-4 w-4 text-[#14532D]" />
          </button>
          {onViewPublicProfile && (
            <button
              type="button"
              onClick={() => onViewPublicProfile(firebaseUser.uid)}
              className="flex w-full items-center justify-between rounded-lg border border-[#E0E5DC] px-4 py-2.5 text-sm font-medium text-[#14532D] hover:bg-[#ECFDF3]"
            >
              <span>View Public Profile</span>
              <ExternalLink className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Recent Orders Table */}
      <div className="rounded-2xl border border-[#E0E5DC] bg-white p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-[#142119]">Recent activity</h2>
          <button
            type="button"
            onClick={() => onNavigate('orders')}
            className="text-xs font-medium text-[#14532D] hover:underline"
          >
            View all orders
          </button>
        </div>
        {[...sellerOrders, ...buyerOrders].length === 0 ? (
          <p className="mt-4 text-sm text-[#4E5D53]">No orders recorded yet.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E0E5DC] text-xs text-[#4E5D53]">
                <tr>
                  <th className="py-2 pr-4 font-medium">Order</th>
                  <th className="py-2 pr-4 font-medium">Product</th>
                  <th className="py-2 pr-4 font-medium">Status</th>
                  <th className="py-2 pr-4 font-medium">Date</th>
                  <th className="py-2 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E0E5DC]">
                {[...sellerOrders, ...buyerOrders]
                  .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0))
                  .slice(0, 6)
                  .map((o) => (
                    <tr key={o.id}>
                      <td className="py-3 pr-4 font-mono text-xs text-[#142119]">{o.orderCode}</td>
                      <td className="py-3 pr-4 text-[#142119]">{o.productTitle}</td>
                      <td className="py-3 pr-4 text-xs text-[#4E5D53]">{ORDER_STATUS_LABEL[o.status]}</td>
                      <td className="py-3 pr-4 text-xs text-[#4E5D53]">{formatDate(o.createdAt)}</td>
                      <td className="py-3 text-right font-mono text-xs font-medium text-[#142119] tabular-nums">
                        {formatPHP(o.totalAmount)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
