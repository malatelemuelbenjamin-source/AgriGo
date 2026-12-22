import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  where,
} from 'firebase/firestore';
import {
  BookOpen,
  Calculator,
  Calendar,
  ClipboardList,
  FileBarChart2,
  Layers,
  LayoutDashboard,
  Printer,
  Sprout,
  Wallet,
  Wheat,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { db } from '../lib/firebase';
import { formatDate, formatPHP } from '../lib/constants';
import { EXPENSE_CATEGORIES } from '../lib/farmData';
import type {
  CropCalendarEvent,
  FarmActivity,
  FarmExpense,
  FarmLearningProgress,
  FarmPlan,
  FarmProfile,
  HarvestRecord,
  Order,
  Product,
} from '../lib/types';
import { EmptyState } from './ui/Primitives';
import { CropPlannerPanel } from './farm/CropPlannerPanel';
import { MultiCroppingPanel } from './farm/MultiCroppingPanel';
import { CropCalendarPanel } from './farm/CropCalendarPanel';
import { FarmExpensesPanel } from './farm/FarmExpensesPanel';
import { HarvestRecordsPanel } from './farm/HarvestRecordsPanel';
import { ProfitCalculatorPanel } from './farm/ProfitCalculatorPanel';
import { FarmActivityLogPanel } from './farm/FarmActivityLogPanel';
import { KnowledgeCenterPanel } from './farm/KnowledgeCenterPanel';

type FarmTab =
  | 'overview'
  | 'planner'
  | 'multicrop'
  | 'calendar'
  | 'expenses'
  | 'harvests'
  | 'calculator'
  | 'activities'
  | 'reports'
  | 'library';

interface Props {
  onSignIn: () => void;
  onNavigate?: (path: string) => void;
}

export const FarmManagerView: React.FC<Props> = ({ onSignIn, onNavigate }) => {
  const { firebaseUser, publicProfile, isAdmin, settings } = useAuth();
  const [tab, setTab] = useState<FarmTab>('overview');
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  const [farm, setFarm] = useState<FarmProfile | null>(null);
  const [plans, setPlans] = useState<FarmPlan[]>([]);
  const [expenses, setExpenses] = useState<FarmExpense[]>([]);
  const [harvests, setHarvests] = useState<HarvestRecord[]>([]);
  const [events, setEvents] = useState<CropCalendarEvent[]>([]);
  const [activities, setActivities] = useState<FarmActivity[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [progress, setProgress] = useState<FarmLearningProgress | null>(null);

  const canManageFarm = useMemo(() => {
    if (isAdmin) return true;
    const role = publicProfile?.role;
    return role === 'farmer' || role === 'seller' || role === 'cooperative' || role === 'organization';
  }, [isAdmin, publicProfile?.role]);

  const showNotice = useCallback((msg: string) => {
    setNotice(msg);
    setTimeout(() => {
      setNotice((cur) => (cur === msg ? null : cur));
    }, 5000);
  }, []);

  const loadData = useCallback(async () => {
    if (!firebaseUser) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const uid = firebaseUser.uid;
    try {
      const [
        farmSnap,
        planSnap,
        expSnap,
        harvSnap,
        evtSnap,
        actSnap,
        prodSnap,
        ordSnap,
        progSnap,
      ] = await Promise.all([
        getDocs(query(collection(db, 'farms'), where('ownerId', '==', uid), limit(1))).catch(() => null),
        canManageFarm
          ? getDocs(query(collection(db, 'farmPlans'), where('ownerId', '==', uid), limit(100))).catch(() => null)
          : Promise.resolve(null),
        canManageFarm
          ? getDocs(query(collection(db, 'farmExpenses'), where('ownerId', '==', uid), limit(200))).catch(() => null)
          : Promise.resolve(null),
        canManageFarm
          ? getDocs(query(collection(db, 'harvestRecords'), where('ownerId', '==', uid), limit(120))).catch(() => null)
          : Promise.resolve(null),
        canManageFarm
          ? getDocs(query(collection(db, 'cropCalendarEvents'), where('ownerId', '==', uid), limit(150))).catch(() => null)
          : Promise.resolve(null),
        canManageFarm
          ? getDocs(query(collection(db, 'farmActivities'), where('ownerId', '==', uid), limit(150))).catch(() => null)
          : Promise.resolve(null),
        canManageFarm
          ? getDocs(query(collection(db, 'products'), where('sellerId', '==', uid), limit(100))).catch(() => null)
          : Promise.resolve(null),
        canManageFarm
          ? getDocs(query(collection(db, 'orders'), where('sellerId', '==', uid), limit(150))).catch(() => null)
          : Promise.resolve(null),
        getDoc(doc(db, 'farmLearningProgress', uid)).catch(() => null),
      ]);

      if (farmSnap && !farmSnap.empty) {
        const d = farmSnap.docs[0];
        setFarm({ id: d.id, ...(d.data() as Omit<FarmProfile, 'id'>) });
      } else {
        setFarm(null);
      }
      setPlans(planSnap ? planSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FarmPlan, 'id'>) })) : []);
      setExpenses(expSnap ? expSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FarmExpense, 'id'>) })) : []);
      setHarvests(harvSnap ? harvSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<HarvestRecord, 'id'>) })) : []);
      setEvents(evtSnap ? evtSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CropCalendarEvent, 'id'>) })) : []);
      setActivities(actSnap ? actSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<FarmActivity, 'id'>) })) : []);
      setProducts(prodSnap ? prodSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) })) : []);
      setOrders(ordSnap ? ordSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) })) : []);
      if (progSnap && progSnap.exists()) {
        setProgress(progSnap.data() as FarmLearningProgress);
      } else {
        setProgress(null);
      }
    } catch (err) {
      console.error('Farm management load error:', err);
    } finally {
      setLoading(false);
    }
  }, [firebaseUser, canManageFarm]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // 7 real KPIs computed strictly from Firestore records
  const kpis = useMemo(() => {
    const activeStatuses = new Set(['planned', 'land_preparation', 'planted', 'growing', 'flowering', 'fruiting', 'ready_for_harvest']);
    const activePlans = plans.filter((p) => activeStatuses.has(p.status));
    const totalPlantedAreaSqm = activePlans.reduce((s, p) => s + (p.areaSqm || 0), 0);
    const today = new Date().toISOString().slice(0, 10);
    const upcomingHarvests =
      plans.filter((p) => activeStatuses.has(p.status) && p.expectedHarvestDate >= today).length +
      harvests.filter((h) => h.status === 'scheduled' || h.status === 'harvesting').length;
    const completedHarvests = harvests.filter(
      (h) => h.status === 'harvested' || h.status === 'completed'
    ).length;
    const recordedExpenses = expenses
      .filter((e) => e.entryType === 'expense')
      .reduce((s, e) => s + (e.amount || 0), 0);

    // Estimated crop revenue: conservative sum from harvests having price & estimatedQty (or actual if no order)
    const estimatedCropRevenue = harvests.reduce((s, h) => {
      if (!h.actualSellingPrice) return s;
      const qty = h.estimatedQty || h.actualQty || 0;
      return s + qty * h.actualSellingPrice;
    }, 0);

    const completedOrders = orders.filter((o) => o.status === 'completed');
    const orderSales = completedOrders.reduce((s, o) => s + (o.subtotal || 0), 0);
    const offlineSales = expenses
      .filter((e) => e.entryType === 'harvest_income')
      .reduce((s, e) => s + (e.amount || 0), 0);
    const actualRecordedSales = orderSales + offlineSales;

    return {
      totalPlantedAreaSqm,
      activePlansCount: activePlans.length,
      upcomingHarvests,
      completedHarvests,
      recordedExpenses,
      estimatedCropRevenue,
      actualRecordedSales,
      completedOrders,
    };
  }, [plans, harvests, expenses, orders]);

  const totalFarmAreaSqm = useMemo(() => {
    const raw = farm?.farmSize ?? publicProfile?.farmSizeHa ?? 0;
    const unit = farm?.sizeUnit ?? publicProfile?.sizeUnit ?? 'hectares';
    if (!raw || raw <= 0) return 0;
    return unit === 'hectares' ? raw * 10000 : raw;
  }, [farm, publicProfile]);

  const expenseByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of expenses.filter((x) => x.entryType === 'expense')) {
      map.set(e.category, (map.get(e.category) || 0) + (e.amount || 0));
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [expenses]);

  const goCoconutGuide = () => {
    if (onNavigate) onNavigate('/dashboard/farm-management/coconut-guide');
  };

  if (!firebaseUser) {
    return (
      <EmptyState
        title="Sign in to open Farm Management"
        description="Plan crops, intercropping layouts, farm calendars, expenses, harvests, activities, and bilingual coconut guides privately in your AgriGo account."
        actionLabel="Sign in"
        onAction={onSignIn}
      />
    );
  }

  const navItems: { id: FarmTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'planner', label: 'Crop Planner', icon: Sprout },
    { id: 'multicrop', label: 'Multi-Cropping', icon: Layers },
    { id: 'calendar', label: 'Calendar', icon: Calendar },
    { id: 'expenses', label: 'Expenses', icon: Wallet },
    { id: 'harvests', label: 'Harvests', icon: Wheat },
    { id: 'calculator', label: 'Profit Calc', icon: Calculator },
    { id: 'activities', label: 'Activities', icon: ClipboardList },
    { id: 'reports', label: 'Reports', icon: FileBarChart2 },
    { id: 'library', label: 'Knowledge Center', icon: BookOpen },
  ];

  // If buyer account, keep learning center & coconut guide accessible while explaining private farm records require farmer/seller role
  if (!canManageFarm) {
    return (
      <div className="space-y-6">
        <div className="border-b border-[#E0E5DC] pb-5">
          <p className="text-xs text-[#4E5D53]">AgriGo Learning &amp; Farm Tools</p>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-[#142119] sm:text-3xl">
            Agricultural Knowledge Center
          </h1>
          <p className="mt-1 text-sm text-[#4E5D53]">
            Your account role is <span className="font-medium capitalize text-[#142119]">{publicProfile?.role || 'buyer'}</span>.
            Private crop planning, expense tracking, and harvest management are reserved for registered farmer, seller, cooperative, and organization accounts.
          </p>
        </div>
        <KnowledgeCenterPanel
          uid={firebaseUser.uid}
          progress={progress}
          onChanged={loadData}
          onNotice={showNotice}
          onOpenCoconutGuide={goCoconutGuide}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#E0E5DC] pb-5 sm:flex-row sm:items-end print:border-b-2">
        <div>
          <p className="text-xs text-[#4E5D53]">
            {farm?.farmName || publicProfile?.farmName || 'My Farm'} ·{' '}
            {[farm?.barangay || publicProfile?.barangay, farm?.municipality || publicProfile?.municipality, 'Marinduque']
              .filter(Boolean)
              .join(', ')}
          </p>
          <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-[#142119] sm:text-3xl">
            Farm Management &amp; Crop Diversification
          </h1>
        </div>
        <button
          type="button"
          onClick={goCoconutGuide}
          className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-[#14532D] px-4 py-2 text-xs font-medium text-white hover:bg-[#0F3F22] whitespace-nowrap print:hidden"
        >
          <BookOpen className="h-3.5 w-3.5" />
          Coconut Guide (12 Modules)
        </button>
      </div>

      {notice && (
        <div className="rounded-lg border border-[#22C55E]/40 bg-[#ECFDF3] px-4 py-2 text-xs text-[#14532D] print:hidden">
          {notice}
        </div>
      )}

      {/* Horizontal Tab Strip */}
      <div className="flex gap-1 overflow-x-auto border-b border-[#E0E5DC] pb-2 print:hidden">
        {navItems.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors ${
                active
                  ? 'bg-[#14532D] text-white'
                  : 'text-[#4E5D53] hover:bg-[#F3F4EE] hover:text-[#142119]'
              }`}
            >
              <item.icon className="h-3.5 w-3.5" />
              {item.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl bg-[#ECFDF3]" />
          ))}
        </div>
      ) : (
        <>
          {tab === 'overview' && (
            <div className="space-y-6">
              {/* Farm Profile Card */}
              <div className="rounded-2xl border border-[#E0E5DC] bg-white p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-xs text-[#14532D]">My Farm Profile Summary</p>
                    <h2 className="mt-0.5 text-xl font-semibold text-[#142119]">
                      {farm?.farmName || publicProfile?.farmName || 'Unnamed Farm (update in Farm Profile)'}
                    </h2>
                    <p className="mt-1 text-xs text-[#4E5D53]">
                      {[farm?.barangay || publicProfile?.barangay, farm?.municipality || publicProfile?.municipality, farm?.province || publicProfile?.province || 'Marinduque']
                        .filter(Boolean)
                        .join(', ')}
                      {' · '}
                      Total area:{' '}
                      <span className="font-mono tabular-nums text-[#142119]">
                        {totalFarmAreaSqm > 0
                          ? `${(totalFarmAreaSqm / 10000).toFixed(2)} ha (${totalFarmAreaSqm.toLocaleString()} sq.m)`
                          : 'Not set'}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate?.('/dashboard')}
                    className="rounded-lg border border-[#E0E5DC] px-3 py-1.5 text-xs font-medium text-[#14532D] hover:bg-[#ECFDF3]"
                  >
                    Edit Farm Profile
                  </button>
                </div>

                <dl className="mt-4 grid gap-4 border-t border-[#E0E5DC] pt-4 text-xs sm:grid-cols-3">
                  <div>
                    <dt className="text-[#4E5D53]">Primary crops</dt>
                    <dd className="mt-0.5 font-medium text-[#142119]">
                      {(farm?.primaryCrops || publicProfile?.primaryCrops || []).join(', ') || 'Not specified'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#4E5D53]">Secondary / intercrops</dt>
                    <dd className="mt-0.5 font-medium text-[#142119]">
                      {(farm?.secondaryCrops || publicProfile?.secondaryCrops || []).join(', ') || 'Not specified'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-[#4E5D53]">Activity log entries</dt>
                    <dd className="mt-0.5 font-mono tabular-nums text-[#142119]">
                      {activities.length} logged · {(progress?.completedModuleIds || []).length}/12 guide modules done
                    </dd>
                  </div>
                </dl>
              </div>

              {/* 7 Real KPIs */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-[#E0E5DC] bg-white p-5">
                  <p className="text-xs text-[#4E5D53]">Total planted area</p>
                  <p className="mt-1 font-mono text-2xl font-semibold text-[#142119] tabular-nums">
                    {kpis.totalPlantedAreaSqm.toLocaleString()}
                    <span className="ml-1 text-xs font-normal text-[#4E5D53]">sq.m</span>
                  </p>
                </div>
                <div className="rounded-xl border border-[#E0E5DC] bg-white p-5">
                  <p className="text-xs text-[#4E5D53]">Active crop plans</p>
                  <p className="mt-1 font-mono text-2xl font-semibold text-[#14532D] tabular-nums">
                    {kpis.activePlansCount}
                  </p>
                </div>
                <div className="rounded-xl border border-[#E0E5DC] bg-white p-5">
                  <p className="text-xs text-[#4E5D53]">Upcoming harvests</p>
                  <p className="mt-1 font-mono text-2xl font-semibold text-[#713F12] tabular-nums">
                    {kpis.upcomingHarvests}
                  </p>
                </div>
                <div className="rounded-xl border border-[#E0E5DC] bg-white p-5">
                  <p className="text-xs text-[#4E5D53]">Completed harvests</p>
                  <p className="mt-1 font-mono text-2xl font-semibold text-[#14532D] tabular-nums">
                    {kpis.completedHarvests}
                  </p>
                </div>
                <div className="rounded-xl border border-[#E0E5DC] bg-white p-5">
                  <p className="text-xs text-[#4E5D53]">Recorded expenses</p>
                  <p className="mt-1 font-mono text-2xl font-semibold text-[#795548] tabular-nums">
                    {formatPHP(kpis.recordedExpenses)}
                  </p>
                </div>
                <div className="rounded-xl border border-[#E0E5DC] bg-white p-5">
                  <p className="text-xs text-[#4E5D53]">Estimated crop revenue</p>
                  <p className="mt-1 font-mono text-2xl font-semibold text-[#4E5D53] tabular-nums">
                    {formatPHP(kpis.estimatedCropRevenue)}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#4E5D53]">From priced harvest estimates</p>
                </div>
                <div className="rounded-xl border border-[#BBF7D0] bg-[#ECFDF3] p-5 sm:col-span-2">
                  <p className="text-xs text-[#14532D]">Actual recorded sales</p>
                  <p className="mt-1 font-mono text-2xl font-semibold text-[#14532D] tabular-nums">
                    {formatPHP(kpis.actualRecordedSales)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#4E5D53]">
                    Strictly completed AgriGo marketplace orders plus logged offline harvest income.
                  </p>
                </div>
              </div>

              {/* Quick section launchers */}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  { id: 'planner' as FarmTab, title: 'Crop Planner', desc: 'Track planting dates, growth stages, and rotations.' },
                  { id: 'multicrop' as FarmTab, title: 'Multi-Cropping Planner', desc: 'Allocate land safely and review companion guides.' },
                  { id: 'expenses' as FarmTab, title: 'Expense Tracker', desc: 'Log seeds, labor, receipts, and monthly totals.' },
                  { id: 'harvests' as FarmTab, title: 'Harvest Records', desc: 'Separate estimated, actual, listed, and sold qty.' },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className="rounded-xl border border-[#E0E5DC] bg-white p-4 text-left hover:bg-[#FAFAF5]"
                  >
                    <p className="text-sm font-semibold text-[#142119]">{item.title}</p>
                    <p className="mt-1 text-xs text-[#4E5D53]">{item.desc}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {tab === 'planner' && (
            <CropPlannerPanel uid={firebaseUser.uid} plans={plans} onChanged={loadData} onNotice={showNotice} />
          )}

          {tab === 'multicrop' && (
            <MultiCroppingPanel
              uid={firebaseUser.uid}
              farm={farm}
              plans={plans}
              onChanged={loadData}
              onNotice={showNotice}
            />
          )}

          {tab === 'calendar' && (
            <CropCalendarPanel
              uid={firebaseUser.uid}
              plans={plans}
              harvests={harvests}
              events={events}
              onChanged={loadData}
              onNotice={showNotice}
            />
          )}

          {tab === 'expenses' && (
            <FarmExpensesPanel uid={firebaseUser.uid} expenses={expenses} onChanged={loadData} onNotice={showNotice} />
          )}

          {tab === 'harvests' && (
            <HarvestRecordsPanel
              uid={firebaseUser.uid}
              harvests={harvests}
              plans={plans}
              products={products}
              onChanged={loadData}
              onNotice={showNotice}
              onNavigate={onNavigate}
            />
          )}

          {tab === 'calculator' && (
            <ProfitCalculatorPanel
              expenses={expenses}
              harvests={harvests}
              completedOrders={kpis.completedOrders}
              commissionRatePct={settings.commissionRatePct}
            />
          )}

          {tab === 'activities' && (
            <FarmActivityLogPanel uid={firebaseUser.uid} activities={activities} onChanged={loadData} onNotice={showNotice} />
          )}

          {tab === 'reports' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-[#142119]">Printable Farm Operations Report</h2>
                  <p className="text-xs text-[#4E5D53]">
                    Report generated on {formatDate(new Date().toISOString().slice(0, 10))} from your saved farm records.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E0E5DC] bg-white px-4 py-2 text-xs font-medium text-[#142119] hover:bg-[#FAFAF5] print:hidden"
                >
                  <Printer className="h-3.5 w-3.5 text-[#14532D]" />
                  Print Report
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-xl border border-[#E0E5DC] bg-white p-5">
                  <p className="text-xs text-[#4E5D53]">Actual recorded sales</p>
                  <p className="mt-1 font-mono text-2xl font-semibold text-[#14532D] tabular-nums">
                    {formatPHP(kpis.actualRecordedSales)}
                  </p>
                </div>
                <div className="rounded-xl border border-[#E0E5DC] bg-white p-5">
                  <p className="text-xs text-[#4E5D53]">Recorded expenses</p>
                  <p className="mt-1 font-mono text-2xl font-semibold text-[#795548] tabular-nums">
                    {formatPHP(kpis.recordedExpenses)}
                  </p>
                </div>
                <div className="rounded-xl border border-[#E0E5DC] bg-white p-5">
                  <p className="text-xs text-[#4E5D53]">Net recorded balance</p>
                  <p
                    className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
                      kpis.actualRecordedSales - kpis.recordedExpenses >= 0 ? 'text-[#14532D]' : 'text-[#9B2C2C]'
                    }`}
                  >
                    {formatPHP(kpis.actualRecordedSales - kpis.recordedExpenses)}
                  </p>
                </div>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <div className="rounded-2xl border border-[#E0E5DC] bg-white p-5">
                  <h3 className="text-sm font-semibold text-[#142119]">Expenses by category</h3>
                  {expenseByCategory.length === 0 ? (
                    <p className="mt-3 text-xs text-[#4E5D53]">No expense records yet.</p>
                  ) : (
                    <table className="mt-3 w-full text-left text-xs">
                      <tbody className="divide-y divide-[#E0E5DC]">
                        {expenseByCategory.map(([cat, sum]) => (
                          <tr key={cat}>
                            <td className="py-2 text-[#142119]">
                              {EXPENSE_CATEGORIES.find((c) => c.id === cat)?.label || cat}
                            </td>
                            <td className="py-2 text-right font-mono tabular-nums text-[#795548]">
                              {formatPHP(sum)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>

                <div className="rounded-2xl border border-[#E0E5DC] bg-white p-5">
                  <h3 className="text-sm font-semibold text-[#142119]">Active &amp; Recent Crop Plans</h3>
                  {plans.length === 0 ? (
                    <p className="mt-3 text-xs text-[#4E5D53]">No crop plans recorded yet.</p>
                  ) : (
                    <table className="mt-3 w-full text-left text-xs">
                      <tbody className="divide-y divide-[#E0E5DC]">
                        {plans.slice(0, 10).map((p) => (
                          <tr key={p.id}>
                            <td className="py-2 text-[#142119]">
                              {p.plotName} · {p.crop}
                            </td>
                            <td className="py-2 text-right capitalize text-[#4E5D53]">
                              {p.status.replace(/_/g, ' ')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'library' && (
            <KnowledgeCenterPanel
              uid={firebaseUser.uid}
              progress={progress}
              onChanged={loadData}
              onNotice={showNotice}
              onOpenCoconutGuide={goCoconutGuide}
            />
          )}
        </>
      )}
    </div>
  );
};
